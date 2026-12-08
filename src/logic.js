/* ============================================================
 * 纯逻辑层：不碰 DOM、不碰网络，方便单元测试
 * ============================================================ */

/**
 * 判断一次失败属于哪一类。
 * @param {number} status HTTP 状态码，0 表示网络层错误
 * @param {string} body 响应文本（可能为空）
 * @returns {{kind: string, retry: boolean, reason: string}}
 */
function classifyFailure(status, body) {
    const text = String(body || '').toLowerCase();

    if (status === 0) {
        return { kind: FAILURE.SERVER, retry: true, reason: '网络错误' };
    }
    if (status === 401 || status === 403) {
        return { kind: FAILURE.KEY, retry: true, reason: '密钥无效或无权限 (' + status + ')' };
    }
    if (status === 402) {
        return { kind: FAILURE.KEY, retry: true, reason: '余额不足 (402)' };
    }
    if (status === 429) {
        const quota = /quota|exceeded|insufficient|billing|欠费|额度/.test(text);
        return quota
            ? { kind: FAILURE.KEY, retry: true, reason: '额度耗尽 (429)' }
            : { kind: FAILURE.RATE, retry: true, reason: '触发限流 (429)' };
    }
    if (status === 404) {
        return { kind: FAILURE.OTHER, retry: false, reason: '接口地址或模型不存在 (404)' };
    }
    if (status === 400 || status === 422) {
        const keyish = /api.?key|unauthorized|invalid.?key|token.*invalid|认证|密钥/.test(text);
        if (keyish) return { kind: FAILURE.KEY, retry: true, reason: '密钥被拒绝 (' + status + ')' };
        const quota = /quota|exceeded|insufficient|billing|余额|额度/.test(text);
        if (quota) return { kind: FAILURE.KEY, retry: true, reason: '额度耗尽' };
        return { kind: FAILURE.OTHER, retry: false, reason: '请求参数被拒绝 (' + status + ')' };
    }
    if (status >= 500) {
        return { kind: FAILURE.SERVER, retry: true, reason: '供应商服务异常 (' + status + ')' };
    }
    return { kind: FAILURE.OTHER, retry: false, reason: '请求失败 (' + status + ')' };
}

/**
 * 从一组密钥里挑下一个可用项。
 * 规则：跳过停用、本轮已试过、以及仍在冷却中的；全部不可用时返回 null
 * （由调用方决定是换渠道还是等冷却）。
 * @param {Array<{id:string, enabled?:boolean, cooldownUntil?:number, failCount?:number}>} keys
 * @param {Set<string>} tried 本轮已尝试的 key id
 * @param {number} now 当前时间戳
 * @returns {object|null}
 */
function pickNextKey(keys, tried, now) {
    if (!Array.isArray(keys)) return null;
    const pool = keys.filter(function (k) {
        return k && k.enabled !== false && !tried.has(k.id) && (!k.cooldownUntil || k.cooldownUntil <= now);
    });
    if (!pool.length) return null;
    let best = pool[0];
    for (let i = 1; i < pool.length; i++) {
        if ((pool[i].failCount || 0) < (best.failCount || 0)) best = pool[i];
    }
    return best;
}

/** 指数退避，限制在 0.5s ~ 8s，并尊重 Retry-After */
function backoffDelay(attempt, baseMs, retryAfterSec) {
    if (retryAfterSec && retryAfterSec > 0) {
        return Math.min(30000, Math.max(500, retryAfterSec * 1000));
    }
    const base = Math.max(200, baseMs || 800);
    const delay = base * Math.pow(2, Math.max(0, attempt - 1));
    return Math.min(8000, Math.round(delay * (0.85 + Math.random() * 0.3)));
}

/** 本地日期键 YYYY-MM-DD */
function dayKey(ts) {
    const d = new Date(typeof ts === 'number' ? ts : Date.now());
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
}

/**
 * 按模型名匹配价格：先精确，再取最长的包含匹配，最后回退默认价。
 * @param {string} model
 * @param {Record<string,{in:number,out:number}>} userPrices
 */
function priceFor(model, userPrices) {
    const name = String(model || '').toLowerCase();
    const pool = Object.assign({}, DEFAULT_PRICES, userPrices || {});
    if (pool[name]) return pool[name];
    let best = null;
    let bestLen = 0;
    for (const key of Object.keys(pool)) {
        const k = key.toLowerCase();
        if (name.indexOf(k) !== -1 && k.length > bestLen) {
            best = pool[key];
            bestLen = k.length;
        }
    }
    return best || { in: 0, out: 0 };
}

/** 计算一次请求费用（美元） */
function computeCost(model, promptTokens, completionTokens, userPrices) {
    const p = priceFor(model, userPrices);
    const prompt = Number(promptTokens) || 0;
    const completion = Number(completionTokens) || 0;
    const cost = (prompt / 1e6) * (Number(p.in) || 0) + (completion / 1e6) * (Number(p.out) || 0);
    return Math.round(cost * 1e6) / 1e6;
}

/**
 * 从一条 SSE 数据里取出 usage（不同供应商字段位置不同）。
 * @param {any} parsed
 * @returns {{prompt:number, completion:number}|null}
 */
function extractUsage(parsed) {
    if (!parsed || typeof parsed !== 'object') return null;
    const u = parsed.usage || parsed.token_usage || (parsed.response && parsed.response.usage) || null;
    if (!u || typeof u !== 'object') return null;
    const prompt = Number(u.prompt_tokens ?? u.input_tokens ?? u.promptTokenCount ?? 0) || 0;
    const completion = Number(u.completion_tokens ?? u.output_tokens ?? u.candidatesTokenCount ?? 0) || 0;
    if (!prompt && !completion) return null;
    return { prompt, completion };
}

/**
 * 估算 token 数（没有 usage 时的兜底）：中文按 1 字 ≈ 0.9 token，英文按 4 字符 ≈ 1 token。
 * @param {string} text
 */
function estimateTokens(text) {
    const s = String(text || '');
    let cjk = 0;
    for (let i = 0; i < s.length; i++) {
        const code = s.charCodeAt(i);
        if (code >= 0x4e00 && code <= 0x9fff) cjk++;
    }
    const rest = s.length - cjk;
    return Math.round(cjk * 0.9 + rest / 4);
}

/** 合并一次用量到统计对象（就地修改） */
function accumulateStats(stats, entry) {
    if (!stats || !entry) return stats;
    const day = dayKey(entry.ts);
    if (!stats.days) stats.days = {};
    if (!stats.totals) stats.totals = { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const bucket = stats.days[day] || (stats.days[day] = { requests: 0, prompt: 0, completion: 0, cost: 0, byModel: {}, byChannel: {} });
    const prompt = Number(entry.prompt) || 0;
    const completion = Number(entry.completion) || 0;
    const cost = Number(entry.cost) || 0;

    bucket.requests += 1;
    bucket.prompt += prompt;
    bucket.completion += completion;
    bucket.cost += cost;
    bucket.byModel[entry.model] = (bucket.byModel[entry.model] || 0) + 1;
    bucket.byChannel[entry.channelId] = (bucket.byChannel[entry.channelId] || 0) + 1;

    stats.totals.requests += 1;
    stats.totals.prompt += prompt;
    stats.totals.completion += completion;
    stats.totals.cost += cost;

    if (!Array.isArray(stats.recent)) stats.recent = [];
    stats.recent.unshift({
        ts: entry.ts, model: entry.model, channelId: entry.channelId,
        channelName: entry.channelName || '', prompt, completion, cost,
        ok: entry.ok !== false, status: entry.status || 200,
    });
    if (stats.recent.length > 200) stats.recent.length = 200;

    // 只保留最近 90 天
    const keys = Object.keys(stats.days).sort();
    while (keys.length > 90) delete stats.days[keys.shift()];
    return stats;
}

/** 汇总最近 N 天 */
function summarizeDays(stats, n) {
    const out = [];
    const today = new Date();
    for (let i = n - 1; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
        const key = dayKey(d.getTime());
        const bucket = (stats.days && stats.days[key]) || null;
        out.push({
            key,
            label: (d.getMonth() + 1) + '/' + d.getDate(),
            requests: bucket ? bucket.requests : 0,
            prompt: bucket ? bucket.prompt : 0,
            completion: bucket ? bucket.completion : 0,
            cost: bucket ? bucket.cost : 0,
        });
    }
    return out;
}

/** 生成一个短 id */
function shortId(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
