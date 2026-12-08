/* ST API Manager | build 06705eb5ec | 2026-12-08T05:12:46.183Z */
(function () {
'use strict';
const BUILD_HASH = "06705eb5ec";
const BUILD_TIME = "2026-12-08T05:12:46.183Z";
// ===== MODULE: constants.js =====
/* ============================================================
 * 常量与供应商元数据
 * 所有数据都来自 SillyTavern 1.19.1 源码（openai.js / secrets.js）
 * ============================================================ */

const APP = {
    id: 'st-api-manager',
    name: 'API 管理器',
    short: 'API',
    version: '1.0.0',
    // 本地存储键
    LS_STATE: 'st_api_manager_state_v1',
    LS_MIGRATED: 'st_api_manager_migrated_v1',
    // 运行时符号（热重载清理用）
    SYM_RUNTIME: Symbol.for('st-api-manager-runtime'),
    SYM_FETCH: Symbol.for('st-api-manager-fetch-original'),
    // 面板 DOM id
    PANEL_ID: 'stam-panel',
    STYLE_ID: 'stam-style',
    MODAL_ID: 'stam-modal',
    BADGE_ID: 'stam-badge',
};

/**
 * 聊天补全供应商表。
 * secret：服务端密钥名（SECRET_KEYS 中对应值），无则为 null（只能用代理密码式密钥）
 * modelField：oai_settings 中保存该供应商所选模型的字段名
 * url：{ field, label, placeholder } 该供应商的用户可填地址字段；null 表示地址不可改
 * proxy：是否支持 Reverse Proxy（决定了能否用「中转站」模式）
 * probe：连接测试 / 模型列表是否可用（走 /api/backends/chat-completions/status）
 */
const PROVIDERS = [
    {
        key: 'custom', label: '自定义（OpenAI 兼容）', group: '通用',
        secret: 'api_key_custom', modelField: 'custom_model', modelSelect: '#custom_model_id',
        url: { field: 'custom_url', label: 'API 地址', placeholder: 'https://api.example.com/v1' },
        proxy: true, probe: true, editableModels: true,
        hint: '中转站、自建 one-api / new-api 请选这个',
    },
    {
        key: 'openai', label: 'OpenAI', group: '官方',
        secret: 'api_key_openai', modelField: 'openai_model', modelSelect: '#model_openai_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'claude', label: 'Claude（Anthropic）', group: '官方',
        secret: 'api_key_claude', modelField: 'claude_model', modelSelect: '#model_claude_select',
        url: null, proxy: true, probe: false,
        hint: '官方接口不支持自动列模型，测试需发一条真实消息',
    },
    {
        key: 'makersuite', label: 'Google AI Studio（Gemini）', group: '官方',
        secret: 'api_key_makersuite', modelField: 'google_model', modelSelect: '#model_google_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'vertexai', label: 'Google Vertex AI', group: '官方',
        secret: 'api_key_vertexai', modelField: 'vertexai_model', modelSelect: '#model_vertexai_select',
        url: null, proxy: true, probe: false, editableModels: true,
    },
    {
        key: 'azure_openai', label: 'Azure OpenAI', group: '官方',
        secret: 'api_key_azure_openai', modelField: 'azure_openai_model', modelSelect: '#azure_openai_model',
        url: { field: 'azure_base_url', label: 'Azure 端点', placeholder: 'https://xxx.openai.azure.com/' },
        proxy: false, probe: true, editableModels: true,
    },
    {
        key: 'deepseek', label: 'DeepSeek', group: '第三方',
        secret: 'api_key_deepseek', modelField: 'deepseek_model', modelSelect: '#model_deepseek_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'openrouter', label: 'OpenRouter', group: '聚合',
        secret: 'api_key_openrouter', modelField: 'openrouter_model', modelSelect: '#model_openrouter_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'xai', label: 'xAI（Grok）', group: '官方',
        secret: 'api_key_xai', modelField: 'xai_model', modelSelect: '#model_xai_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'groq', label: 'Groq', group: '第三方',
        secret: 'api_key_groq', modelField: 'groq_model', modelSelect: '#model_groq_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'mistralai', label: 'MistralAI', group: '第三方',
        secret: 'api_key_mistralai', modelField: 'mistralai_model', modelSelect: '#model_mistralai_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'siliconflow', label: 'SiliconFlow（硅基流动）', group: '第三方',
        secret: 'api_key_siliconflow', modelField: 'siliconflow_model', modelSelect: '#model_siliconflow_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'moonshot', label: 'Moonshot AI（Kimi）', group: '第三方',
        secret: 'api_key_moonshot', modelField: 'moonshot_model', modelSelect: '#model_moonshot_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'zai', label: 'Z.AI（GLM）', group: '第三方',
        secret: 'api_key_zai', modelField: 'zai_model', modelSelect: '#model_zai_select',
        url: null, proxy: true, probe: false,
    },
    {
        key: 'fireworks', label: 'Fireworks AI', group: '第三方',
        secret: 'api_key_fireworks', modelField: 'fireworks_model', modelSelect: '#model_fireworks_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'chutes', label: 'Chutes', group: '第三方',
        secret: 'api_key_chutes', modelField: 'chutes_model', modelSelect: '#model_chutes_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'electronhub', label: 'Electron Hub', group: '第三方',
        secret: 'api_key_electronhub', modelField: 'electronhub_model', modelSelect: '#model_electronhub_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'nanogpt', label: 'NanoGPT', group: '第三方',
        secret: 'api_key_nanogpt', modelField: 'nanogpt_model', modelSelect: '#model_nanogpt_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'aimlapi', label: 'AI/ML API', group: '聚合',
        secret: 'api_key_aimlapi', modelField: 'aimlapi_model', modelSelect: '#model_aimlapi_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'pollinations', label: 'Pollinations', group: '第三方',
        secret: 'api_key_pollinations', modelField: 'pollinations_model', modelSelect: '#model_pollinations_select',
        url: null, proxy: false, probe: false, editableModels: true,
    },
    {
        key: 'cohere', label: 'Cohere', group: '第三方',
        secret: 'api_key_cohere', modelField: 'cohere_model', modelSelect: '#model_cohere_select',
        url: null, proxy: false, probe: true,
    },
    {
        key: 'perplexity', label: 'Perplexity', group: '第三方',
        secret: 'api_key_perplexity', modelField: 'perplexity_model', modelSelect: '#model_perplexity_select',
        url: null, proxy: true, probe: false,
    },
    {
        key: 'workers_ai', label: 'Cloudflare Workers AI', group: '第三方',
        secret: 'api_key_workers_ai', modelField: 'workers_ai_model', modelSelect: '#model_workers_ai_select',
        url: null, proxy: false, probe: true, editableModels: true,
    },
    {
        key: 'minimax', label: 'MiniMax', group: '第三方',
        secret: 'api_key_minimax', modelField: 'minimax_model', modelSelect: '#model_minimax_select',
        url: null, proxy: false, probe: false, editableModels: true,
    },
    {
        key: 'ai21', label: 'AI21', group: '第三方',
        secret: 'api_key_ai21', modelField: 'ai21_model', modelSelect: '#model_ai21_select',
        url: null, proxy: false, probe: false, editableModels: true,
    },
];

const PROVIDER_MAP = (() => {
    const map = {};
    for (let i = 0; i < PROVIDERS.length; i++) map[PROVIDERS[i].key] = PROVIDERS[i];
    return map;
})();

/** 常见模型的默认价格（美元 / 每百万 token），用户可在「用量」页修改 */
const DEFAULT_PRICES = {
    'gpt-5': { in: 1.25, out: 10 },
    'gpt-5-mini': { in: 0.25, out: 2 },
    'gpt-4o': { in: 2.5, out: 10 },
    'gpt-4o-mini': { in: 0.15, out: 0.6 },
    'claude-opus': { in: 15, out: 75 },
    'claude-sonnet': { in: 3, out: 15 },
    'claude-haiku': { in: 0.8, out: 4 },
    'gemini-2.5-pro': { in: 1.25, out: 10 },
    'gemini-2.5-flash': { in: 0.3, out: 2.5 },
    'deepseek-chat': { in: 0.27, out: 1.1 },
    'deepseek-reasoner': { in: 0.55, out: 2.19 },
    'glm-4': { in: 0.6, out: 0.6 },
    'kimi': { in: 0.6, out: 2.5 },
};

const DEFAULT_STATE = {
    version: 1,
    channels: [],
    activeChannelId: '',
    settings: {
        enabled: true,              // 接管原生面板
        failover: true,             // 失败自动切换
        rotateOn429: true,
        rotateOn401: true,
        rotateOn5xx: true,
        maxAttempts: 3,
        retryDelayMs: 800,
        keyCooldownMs: 60000,       // 失败的 key 冷却多久
        channelCooldownMs: 120000,  // 渠道整体失败后的冷却
        toastOnFailover: true,
        statsEnabled: true,
        autoApply: true,            // 启动时把当前渠道写回原生设置
    },
    stats: {
        days: {},        // 'YYYY-MM-DD' -> { requests, prompt, completion, cost, byModel: {}, byChannel: {} }
        recent: [],      // 最近请求环形缓冲
        totals: { requests: 0, prompt: 0, completion: 0, cost: 0 },
    },
    prices: {},          // 用户自定义模型价格 { modelSubstring: {in,out} }
    logs: [],            // 面板内操作/故障日志（最多 120 条）
};

// 失败归类：决定「换 key」还是「换渠道」
const FAILURE = {
    KEY: 'key',       // 401/403/额度耗尽 -> key 不可用
    RATE: 'rate',     // 429 -> 限流，短冷却
    SERVER: 'server', // 5xx / 网络错误 -> 供应商故障
    OTHER: 'other',   // 400 参数错误等 -> 不重试
};


// ===== MODULE: logic.js =====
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


// ===== MODULE: util.js =====
/* ============================================================
 * 通用工具：DOM、格式化、存储、节流
 * ============================================================ */

/** HTML 转义（所有拼接进 innerHTML 的动态文本都必须过这里） */
function esc(value) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** 创建元素：el('div', {class:'x', onclick:fn}, [children...]) */
function el(tag, props, children) {
    const node = hostDoc().createElement(tag);
    if (props) {
        for (const key of Object.keys(props)) {
            const val = props[key];
            if (val === undefined || val === null || val === false) continue;
            if (key === 'class' || key === 'className') node.className = val;
            else if (key === 'text') node.textContent = val;
            else if (key === 'html') node.innerHTML = val;
            else if (key === 'style' && typeof val === 'object') Object.assign(node.style, val);
            else if (key.indexOf('on') === 0 && typeof val === 'function') node.addEventListener(key.slice(2), val);
            else if (key === 'dataset' && typeof val === 'object') Object.assign(node.dataset, val);
            else if (key in node && key !== 'list') {
                try { node[key] = val; } catch (e) { node.setAttribute(key, val); }
            } else node.setAttribute(key, val);
        }
    }
    if (children) {
        const list = Array.isArray(children) ? children : [children];
        for (const child of list) {
            if (child === null || child === undefined || child === false) continue;
            node.appendChild(typeof child === 'string' ? hostDoc().createTextNode(child) : child);
        }
    }
    return node;
}

function $(sel, root) {
    return (root || hostDoc()).querySelector(sel);
}

function $$(sel, root) {
    return Array.prototype.slice.call((root || hostDoc()).querySelectorAll(sel));
}

/** 数字美化：1234 -> 1,234；12345 -> 1.2万 */
function fmtNum(n) {
    const num = Number(n) || 0;
    if (Math.abs(num) >= 1e8) return (num / 1e8).toFixed(2) + ' 亿';
    if (Math.abs(num) >= 1e4) return (num / 1e4).toFixed(1) + ' 万';
    return num.toLocaleString('zh-CN');
}

/** 费用美化 */
function fmtCost(v) {
    const num = Number(v) || 0;
    if (num === 0) return '$0';
    if (num < 0.01) return '$' + num.toFixed(4);
    if (num < 1) return '$' + num.toFixed(3);
    return '$' + num.toFixed(2);
}

/** 时间美化：刚刚 / 5 分钟前 / 14:32 */
function fmtAgo(ts) {
    if (!ts) return '从未';
    const diff = Date.now() - ts;
    if (diff < 60e3) return '刚刚';
    if (diff < 3600e3) return Math.floor(diff / 60e3) + ' 分钟前';
    if (diff < 86400e3) return Math.floor(diff / 3600e3) + ' 小时前';
    const d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

/** 毫秒美化 */
function fmtMs(ms) {
    const n = Number(ms) || 0;
    if (n <= 0) return '--';
    if (n < 1000) return n + 'ms';
    return (n / 1000).toFixed(n < 10000 ? 1 : 0) + 's';
}

function debounce(fn, wait) {
    let timer = 0;
    return function () {
        const args = arguments;
        const self = this;
        clearTimeout(timer);
        timer = setTimeout(function () { fn.apply(self, args); }, wait);
    };
}

function throttle(fn, wait) {
    let last = 0;
    let timer = 0;
    return function () {
        const args = arguments;
        const self = this;
        const now = Date.now();
        const rest = wait - (now - last);
        if (rest <= 0) {
            clearTimeout(timer);
            timer = 0;
            last = now;
            fn.apply(self, args);
        } else if (!timer) {
            timer = setTimeout(function () {
                last = Date.now();
                timer = 0;
                fn.apply(self, args);
            }, rest);
        }
    };
}

function deepClone(obj) {
    try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return null; }
}

function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
}

/** 安全读取 localStorage JSON */
function readLS(key, fallback) {
    try {
        const raw = hostWin().localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch (e) {
        return fallback;
    }
}

function writeLS(key, value) {
    try {
        hostWin().localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (e) {
        console.warn('[ST-API] 写入本地存储失败（可能已满）', e);
        return false;
    }
}

/** 截断文本 */
function truncate(text, len) {
    const s = String(text || '');
    return s.length > len ? s.slice(0, len) + '…' : s;
}

/** 规范化 URL，用于比较（去掉尾部斜杠、统一小写主机名） */
function trimUrl(url) {
    return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

/** 复制到剪贴板（带降级） */
async function copyText(text) {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch (e) { /* 继续降级 */ }
    try {
        const d = hostDoc();
        const ta = d.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        d.body.appendChild(ta);
        ta.select();
        const ok = d.execCommand('copy');
        d.body.removeChild(ta);
        return ok;
    } catch (e) {
        return false;
    }
}


// ===== MODULE: host.js =====
/* ============================================================
 * 宿主环境：找到 SillyTavern 主窗口、上下文、事件与请求头
 * ============================================================ */

let _hostCache = null;
let _ctxCache = null;

/** 找到真正的酒馆主窗口（酒馆助手脚本可能运行在 iframe 里） */
function hostWin() {
    if (_hostCache) return _hostCache;
    const candidates = [];
    try { if (window.parent && window.parent !== window) candidates.push(window.parent); } catch (e) { }
    try { if (window.top && window.top !== window) candidates.push(window.top); } catch (e) { }
    for (const win of candidates) {
        try {
            if (win.document && (win.document.querySelector('#chat') || win.document.querySelector('#rm_api_block'))) {
                _hostCache = win;
                return win;
            }
        } catch (e) { /* 跨域，跳过 */ }
    }
    _hostCache = window;
    return window;
}

function hostDoc() {
    return hostWin().document;
}

/** SillyTavern 暴露的上下文（getContext 的返回值） */
function ctx() {
    if (_ctxCache) return _ctxCache;
    const win = hostWin();
    try {
        if (win.SillyTavern && typeof win.SillyTavern.getContext === 'function') {
            _ctxCache = win.SillyTavern.getContext();
            return _ctxCache;
        }
    } catch (e) { }
    return null;
}

function refreshCtx() {
    _ctxCache = null;
    return ctx();
}

/** 酒馆设置对象引用（会随 getContext 刷新而更新） */
function chatSettings() {
    const c = ctx();
    if (c && c.chatCompletionSettings) return c.chatCompletionSettings;
    const win = hostWin();
    return win.oai_settings || null;
}

/** 带 CSRF 的请求头 */
function apiHeaders(extra) {
    const c = ctx();
    let headers = { 'Content-Type': 'application/json' };
    try {
        if (c && typeof c.getRequestHeaders === 'function') {
            headers = c.getRequestHeaders() || headers;
        }
    } catch (e) { }
    if (extra) Object.assign(headers, extra);
    return headers;
}

/** toast 提示（优先用酒馆原生 toastr） */
function toast(message, type, title) {
    const win = hostWin();
    const level = type === 'error' ? 'error' : type === 'warning' ? 'warning' : type === 'success' ? 'success' : 'info';
    try {
        if (win.toastr && typeof win.toastr[level] === 'function') {
            win.toastr[level](String(message), title || APP.name, { timeOut: level === 'error' ? 6000 : 3000 });
            return;
        }
    } catch (e) { }
    try {
        console.log('[ST-API] ' + (title || APP.name) + ': ' + message);
    } catch (e) { }
    showOwnToast(message, level);
}

let _ownToastHost = null;
let _ownToastTimer = 0;
function showOwnToast(message, level) {
    try {
        if (!_ownToastHost) {
            _ownToastHost = el('div', { class: 'stam-toast-host' });
            hostDoc().body.appendChild(_ownToastHost);
        }
        const item = el('div', { class: 'stam-toast stam-toast-' + level, text: String(message) });
        _ownToastHost.appendChild(item);
        clearTimeout(_ownToastTimer);
        _ownToastTimer = setTimeout(function () {
            if (item.parentNode) item.parentNode.removeChild(item);
        }, 4000);
    } catch (e) { }
}

/** 事件订阅，返回取消函数 */
function onEvent(name, handler) {
    const c = ctx();
    try {
        if (c && c.eventSource && typeof c.eventSource.on === 'function') {
            c.eventSource.on(name, handler);
            return function () {
                try { c.eventSource.removeListener(name, handler); } catch (e) { }
            };
        }
    } catch (e) { }
    return function () { };
}

function eventTypes() {
    const c = ctx();
    return (c && (c.eventTypes || c.event_types)) || {};
}

/** 轮询等待条件成立（用于等待酒馆 DOM 初始化） */
function waitFor(check, timeoutMs, intervalMs) {
    return new Promise(function (resolve) {
        const start = Date.now();
        const limit = timeoutMs || 15000;
        const step = intervalMs || 120;
        (function tick() {
            let ok = false;
            try { ok = !!check(); } catch (e) { ok = false; }
            if (ok) return resolve(true);
            if (Date.now() - start > limit) return resolve(false);
            setTimeout(tick, step);
        })();
    });
}

function isMobileUI() {
    try {
        const c = ctx();
        if (c && typeof c.isMobile === 'function') return c.isMobile();
    } catch (e) { }
    return false;
}


// ===== MODULE: secrets.js =====
/* ============================================================
 * 服务端密钥（secrets.json）读写封装
 * 与 ST 原生「管理 API 密钥」完全共用同一份数据，互相可见
 * ============================================================ */

async function secretFetch(path, body) {
    const res = await hostWin().fetch(path, {
        method: 'POST',
        headers: apiHeaders(),
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
    });
    return res;
}

/** 读取全部密钥状态：{ api_key_openai: [{id,label,value,active}] } */
async function readSecrets() {
    try {
        const res = await secretFetch('/api/secrets/read');
        if (!res.ok) return null;
        return await res.json();
    } catch (e) {
        console.warn('[ST-API] 读取密钥失败', e);
        return null;
    }
}

/** 列出某个密钥名下的所有条目（不会暴露明文） */
async function listSecrets(secretKey) {
    const all = await readSecrets();
    if (!all) return null;
    const list = all[secretKey];
    return Array.isArray(list) ? list : [];
}

async function addSecret(secretKey, value, label) {
    try {
        const res = await secretFetch('/api/secrets/write', { key: secretKey, value: value, label: label || '' });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.id ? data.id : null;
    } catch (e) {
        console.warn('[ST-API] 写入密钥失败', e);
        return null;
    }
}

async function removeSecret(secretKey, id) {
    try {
        const res = await secretFetch('/api/secrets/delete', { key: secretKey, id: id });
        return res.ok;
    } catch (e) {
        return false;
    }
}

/** 把某个密钥设为该供应商的当前激活密钥（服务端切换，下一次请求即生效） */
async function activateSecret(secretKey, id) {
    try {
        const res = await secretFetch('/api/secrets/rotate', { key: secretKey, id: id });
        return res.ok;
    } catch (e) {
        return false;
    }
}

async function renameSecret(secretKey, id, label) {
    try {
        const res = await secretFetch('/api/secrets/rename', { key: secretKey, id: id, label: label });
        return res.ok;
    } catch (e) {
        return false;
    }
}

function findActiveSecret(list) {
    if (!Array.isArray(list)) return null;
    return list.find(function (item) { return item && item.active; }) || null;
}


// ===== MODULE: store.js =====
/* ============================================================
 * 状态与持久化：渠道、密钥池、统计、日志
 * ============================================================ */

let STORE = null;
let saveTimer = 0;

function defaultState() {
    return deepClone(DEFAULT_STATE);
}

function getState() {
    if (STORE) return STORE;
    const raw = readLS(APP.LS_STATE, null);
    STORE = normalizeState(raw);
    return STORE;
}

function normalizeState(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== 'object') return base;
    const out = Object.assign(base, raw);
    out.settings = Object.assign(base.settings, raw.settings || {});
    out.stats = Object.assign(base.stats, raw.stats || {});
    out.prices = Object.assign({}, raw.prices || {});
    out.channels = Array.isArray(raw.channels) ? raw.channels.map(normalizeChannel).filter(Boolean) : [];
    out.logs = Array.isArray(raw.logs) ? raw.logs.slice(0, 120) : [];
    out.activeChannelId = typeof raw.activeChannelId === 'string' ? raw.activeChannelId : '';
    return out;
}

function normalizeChannel(ch) {
    if (!ch || typeof ch !== 'object' || !ch.provider) return null;
    const provider = PROVIDER_MAP[ch.provider];
    if (!provider) return null;
    return {
        id: ch.id || shortId('ch'),
        name: ch.name || provider.label,
        enabled: ch.enabled !== false,
        provider: ch.provider,
        baseUrl: ch.baseUrl || '',
        model: ch.model || '',
        models: Array.isArray(ch.models) ? ch.models.slice(0, 4000) : [],
        modelsAt: Number(ch.modelsAt) || 0,
        keyMode: ch.keyMode === 'secret' ? 'secret' : 'proxy',
        keys: Array.isArray(ch.keys) ? ch.keys.map(normalizeKey).filter(Boolean) : [],
        extra: ch.extra && typeof ch.extra === 'object' ? ch.extra : {},
        priority: Number(ch.priority) || 0,
        stats: { ok: Number((ch.stats || {}).ok) || 0, fail: Number((ch.stats || {}).fail) || 0 },
        lastError: ch.lastError || '',
        cooldownUntil: Number(ch.cooldownUntil) || 0,
        lastOkAt: Number(ch.lastOkAt) || 0,
        latency: Number(ch.latency) || 0,
        createdAt: Number(ch.createdAt) || Date.now(),
    };
}

function normalizeKey(k) {
    if (!k || typeof k !== 'object') return null;
    return {
        id: k.id || shortId('k'),
        label: k.label || '',
        value: typeof k.value === 'string' ? k.value : '',
        secretId: k.secretId || '',
        enabled: k.enabled !== false,
        cooldownUntil: Number(k.cooldownUntil) || 0,
        failCount: Number(k.failCount) || 0,
        lastUsedAt: Number(k.lastUsedAt) || 0,
        lastOkAt: Number(k.lastOkAt) || 0,
    };
}

function saveState(immediate) {
    clearTimeout(saveTimer);
    if (immediate) {
        writeLS(APP.LS_STATE, getState());
        return;
    }
    saveTimer = setTimeout(function () {
        writeLS(APP.LS_STATE, getState());
    }, 400);
}

function flushState() {
    clearTimeout(saveTimer);
    writeLS(APP.LS_STATE, getState());
}

/* ---------------- 渠道 ---------------- */

function getChannels() {
    return getState().channels;
}

function getChannel(id) {
    return getState().channels.find(function (c) { return c.id === id; }) || null;
}

function getActiveChannel() {
    const s = getState();
    return s.channels.find(function (c) { return c.id === s.activeChannelId; }) || null;
}

function upsertChannel(channel) {
    const s = getState();
    const normalized = normalizeChannel(channel);
    if (!normalized) return null;
    const idx = s.channels.findIndex(function (c) { return c.id === normalized.id; });
    if (idx >= 0) s.channels[idx] = Object.assign(s.channels[idx], normalized);
    else s.channels.push(normalized);
    saveState();
    return s.channels[idx >= 0 ? idx : s.channels.length - 1];
}

function removeChannel(id) {
    const s = getState();
    s.channels = s.channels.filter(function (c) { return c.id !== id; });
    if (s.activeChannelId === id) s.activeChannelId = '';
    saveState();
}

function createChannel(providerKey) {
    const provider = PROVIDER_MAP[providerKey] || PROVIDER_MAP.custom;
    return normalizeChannel({
        id: shortId('ch'),
        name: provider.label,
        provider: provider.key,
        keyMode: 'secret',
        keys: [],
        enabled: true,
        createdAt: Date.now(),
    });
}

function setActiveChannel(id) {
    const s = getState();
    s.activeChannelId = id || '';
    saveState(true);
}

/* ---------------- 密钥池 ---------------- */

function addKey(channelId, data) {
    const ch = getChannel(channelId);
    if (!ch) return null;
    const key = normalizeKey(Object.assign({ id: shortId('k') }, data));
    ch.keys.push(key);
    saveState();
    return key;
}

function removeKey(channelId, keyId) {
    const ch = getChannel(channelId);
    if (!ch) return;
    ch.keys = ch.keys.filter(function (k) { return k.id !== keyId; });
    saveState();
}

function updateKey(channelId, keyId, patch) {
    const ch = getChannel(channelId);
    if (!ch) return null;
    const key = ch.keys.find(function (k) { return k.id === keyId; });
    if (!key) return null;
    Object.assign(key, patch);
    saveState();
    return key;
}

/**
 * 取当前应该使用的密钥。
 * secret 模式下密钥在服务端，返回 {mode:'secret', secretId:'', ...}；
 * proxy 模式下返回本地 key 对象。
 */
function resolveActiveKey(channel) {
    if (!channel) return null;
    if (channel.keyMode === 'secret') {
        return { mode: 'secret', id: 'server', label: '服务端已保存密钥', value: '' };
    }
    const now = Date.now();
    const enabled = channel.keys.filter(function (k) { return k.enabled !== false; });
    if (!enabled.length) return { mode: 'proxy', id: 'empty', label: '（未配置密钥）', value: '' };
    const ready = enabled.filter(function (k) { return !k.cooldownUntil || k.cooldownUntil <= now; });
    const list = ready.length ? ready : enabled;
    return Object.assign({ mode: 'proxy' }, list[0]);
}

/* ---------------- 统计与日志 ---------------- */

function recordUsage(entry) {
    const s = getState();
    if (!s.settings.statsEnabled) return;
    accumulateStats(s.stats, entry);
    saveState();
}

function recordFailover(channelId, keyId, reason) {
    const ch = getChannel(channelId);
    if (!ch) return;
    ch.stats.fail = (ch.stats.fail || 0) + 1;
    ch.lastError = reason || '';
    if (keyId) {
        const key = ch.keys.find(function (k) { return k.id === keyId; });
        if (key) {
            key.failCount = (key.failCount || 0) + 1;
            key.cooldownUntil = Date.now() + (getState().settings.keyCooldownMs || 60000);
        }
    }
    saveState();
}

function markChannelCooldown(channelId, reason) {
    const ch = getChannel(channelId);
    if (!ch) return;
    ch.cooldownUntil = Date.now() + (getState().settings.channelCooldownMs || 120000);
    ch.lastError = reason || '';
    saveState();
}

function markChannelOk(channelId, latency) {
    const ch = getChannel(channelId);
    if (!ch) return;
    ch.stats.ok = (ch.stats.ok || 0) + 1;
    ch.lastOkAt = Date.now();
    ch.cooldownUntil = 0;
    ch.lastError = '';
    if (latency) ch.latency = Math.round(latency);
    saveState();
}

function addLog(message, level) {
    const s = getState();
    s.logs.unshift({ ts: Date.now(), msg: String(message), level: level || 'info' });
    if (s.logs.length > 120) s.logs.length = 120;
    saveState();
}

/* ---------------- 导入 / 导出 ---------------- */

function exportConfig() {
    const s = getState();
    return JSON.stringify({
        app: APP.id,
        version: s.version,
        exportedAt: new Date().toISOString(),
        settings: s.settings,
        channels: s.channels,
        activeChannelId: s.activeChannelId,
        prices: s.prices,
    }, null, 2);
}

/**
 * 导入配置。默认不覆盖已有渠道（按 name+provider 去重）。
 * @returns {{added:number, skipped:number, error?:string}}
 */
function importConfig(text) {
    let data = null;
    try {
        data = typeof text === 'string' ? JSON.parse(text) : text;
    } catch (e) {
        return { added: 0, skipped: 0, error: '不是合法的 JSON' };
    }
    if (!data || !Array.isArray(data.channels)) {
        return { added: 0, skipped: 0, error: '文件里没有 channels 字段' };
    }
    const s = getState();
    let added = 0;
    let skipped = 0;
    for (const raw of data.channels) {
        const ch = normalizeChannel(raw);
        if (!ch) { skipped++; continue; }
        const dup = s.channels.some(function (c) { return c.name === ch.name && c.provider === ch.provider; });
        if (dup) { skipped++; continue; }
        ch.id = shortId('ch');
        s.channels.push(ch);
        added++;
    }
    if (data.settings && typeof data.settings === 'object') {
        Object.assign(s.settings, data.settings);
    }
    if (data.prices && typeof data.prices === 'object') {
        Object.assign(s.prices, data.prices);
    }
    saveState(true);
    return { added, skipped, error: '' };
}


// ===== MODULE: native.js =====
/* ============================================================
 * 原生接口适配层：把渠道配置写进 ST 自己的 oai_settings，
 * 因此其它插件/脚本读取到的仍然是「酒馆原生配置」，无需任何适配
 * ============================================================ */

const NATIVE_LOCK_CLASS = 'stam-native-locked';

function nativeApiRoot() {
    return $('#rm_api_block');
}

/** 原生设置容器（我们要把它藏起来） */
function nativeSettingsContainer() {
    const root = nativeApiRoot();
    if (!root) return null;
    const kids = Array.prototype.slice.call(root.children);
    for (const node of kids) {
        if (node.id === APP.PANEL_ID) continue;
        if (node.classList && node.classList.contains('flex-container')) return node;
    }
    return null;
}

/** 确保酒馆处于「聊天补全」模式 */
function ensureChatCompletionMode() {
    const select = $('#main_api');
    if (!select) return false;
    if (select.value === 'openai') return true;
    select.value = 'openai';
    try {
        select.dispatchEvent(new (hostWin().Event)('change', { bubbles: true }));
    } catch (e) {
        try { if (hostWin().jQuery) hostWin().jQuery(select).trigger('change'); } catch (e2) { }
    }
    return true;
}

/** 把原生下拉/输入框的值同步成我们写入的值（不触发原生 change，避免副作用） */
function syncNativeDom(channel) {
    const provider = PROVIDER_MAP[channel.provider];
    if (!provider) return;
    const s = chatSettings();
    try {
        const sourceSel = $('#chat_completion_source');
        if (sourceSel && sourceSel.value !== channel.provider) sourceSel.value = channel.provider;
        if (provider.modelSelect) {
            const node = $(provider.modelSelect);
            if (node && channel.model) node.value = channel.model;
        }
        if (s) {
            const rp = $('#openai_reverse_proxy');
            if (rp) rp.value = s.reverse_proxy || '';
            const cUrl = $('#custom_api_url_text');
            if (cUrl) cUrl.value = s.custom_url || '';
            const pkey = $('#openai_proxy_access_key');
            if (pkey) pkey.value = s.proxy_password || '';
        }
    } catch (e) {
        console.warn('[ST-API] 同步原生控件失败', e);
    }
}

/** 触发原生控件 change（让 ST 自己的联动逻辑跑起来） */
function triggerNativeChange(selector) {
    const node = $(selector);
    if (!node) return;
    try {
        if (hostWin().jQuery) {
            hostWin().jQuery(node).trigger('change');
            return;
        }
    } catch (e) { }
    try {
        node.dispatchEvent(new (hostWin().Event)('change', { bubbles: true }));
    } catch (e) { }
}

/**
 * 应用渠道到酒馆原生设置。
 * @param {object} channel
 * @param {object} [key] 指定密钥（默认取当前应使用的密钥）
 * @returns {{ok:boolean, error?:string}}
 */
function applyChannel(channel, key) {
    if (!channel) return { ok: false, error: '渠道不存在' };
    const provider = PROVIDER_MAP[channel.provider];
    if (!provider) return { ok: false, error: '未知的供应商' };
    const s = chatSettings();
    if (!s) return { ok: false, error: '读不到酒馆设置（页面可能还没加载完）' };

    ensureChatCompletionMode();
    const activeKey = key || resolveActiveKey(channel);
    const prevSource = s.chat_completion_source;

    // 1) 供应商与模型
    s.chat_completion_source = channel.provider;
    if (channel.model) s[provider.modelField] = channel.model;

    // 2) 地址
    if (provider.url) {
        s[provider.url.field] = channel.baseUrl || '';
    }
    if (provider.key === 'custom' && channel.baseUrl) {
        s.custom_url = channel.baseUrl;
    }
    if (provider.proxy && channel.keyMode === 'proxy') {
        s.reverse_proxy = channel.baseUrl || '';
        s.proxy_password = (activeKey && activeKey.value) || '';
    } else if (provider.proxy) {
        // 服务端密钥模式下，酒馆会用“代理密码”覆盖服务端密钥，
        // 所以这里必须显式清掉反代，否则请求会带着旧密码发出去
        s.reverse_proxy = '';
        s.proxy_password = '';
    }

    // 3) 额外字段（高级用户手填的 JSON，例如 vertexai_region）
    if (channel.extra && typeof channel.extra === 'object') {
        for (const k of Object.keys(channel.extra)) {
            if (k === 'chat_completion_source') continue;
            s[k] = channel.extra[k];
        }
    }

    // 4) 保存 + 同步界面
    try {
        const c = ctx();
        if (c && typeof c.saveSettingsDebounced === 'function') c.saveSettingsDebounced();
    } catch (e) { }
    syncNativeDom(channel);
    if (prevSource !== channel.provider) triggerNativeChange('#chat_completion_source');
    return { ok: true };
}

/** 读取当前原生配置（用于判断是否被外部改过） */
function readNativeSnapshot() {
    const s = chatSettings();
    if (!s) return null;
    const provider = PROVIDER_MAP[s.chat_completion_source];
    return {
        provider: s.chat_completion_source || '',
        model: provider ? (s[provider.modelField] || '') : '',
        baseUrl: provider && provider.url ? (s[provider.url.field] || '') : (s.reverse_proxy || ''),
        proxyPassword: s.proxy_password || '',
    };
}

/** 当前原生配置是否与某个渠道一致 */
function nativeMatches(channel) {
    const snap = readNativeSnapshot();
    if (!snap || !channel) return false;
    if (snap.provider !== channel.provider) return false;
    const provider = PROVIDER_MAP[channel.provider];
    if (provider && channel.model && snap.model !== channel.model) return false;
    if (channel.baseUrl && snap.baseUrl) {
        if (trimUrl(snap.baseUrl) !== trimUrl(channel.baseUrl)) return false;
    }
    return true;
}

/**
 * 隐藏原生设置区。
 * 只在「我们的面板确实挂在页面上」时才隐藏 —— 万一面板挂载失败，
 * 必须把原生界面还回去，否则用户会失去改 API 的入口。
 * 节点本身保留在 DOM 里（原生代码仍在 querySelector 它们），
 * 但视觉与交互上完全消失，且没有任何界面开关能让它回来。
 */
function hideNativeSettings(hidden) {
    const root = nativeApiRoot();
    if (!root) return;
    const container = nativeSettingsContainer();
    const panelMounted = !!root.querySelector('#' + APP.PANEL_ID);
    const hide = hidden !== false && panelMounted;
    if (container) {
        if (hide) container.classList.add(NATIVE_LOCK_CLASS);
        else container.classList.remove(NATIVE_LOCK_CLASS);
    }
    const title = root.querySelector('#title_api');
    if (title) title.textContent = hide ? 'API 管理器' : 'API';
}

/** 应急出口：把原生界面还原（只暴露在控制台，界面上没有入口） */
function revealNativeSettings() {
    const root = nativeApiRoot();
    if (!root) return false;
    const container = nativeSettingsContainer();
    if (container) container.classList.remove(NATIVE_LOCK_CLASS);
    const title = root.querySelector('#title_api');
    if (title) title.textContent = 'API';
    return true;
}



// ===== MODULE: probe.js =====
/* ============================================================
 * 连通性探测：连接测试 / 模型列表 / 测试消息
 * 全部走 ST 自己的后端接口，不额外引入跨域问题
 * ============================================================ */

const PROBE_TIMEOUT = 20000;

function withTimeout(ms) {
    const AC = hostWin().AbortController || AbortController;
    const ac = new AC();
    const timer = setTimeout(function () { ac.abort(); }, ms || PROBE_TIMEOUT);
    return { signal: ac.signal, done: function () { clearTimeout(timer); } };
}

/** 构造 /api/backends/chat-completions/status 探测请求体 */
function buildProbeBody(channel, key) {
    const provider = PROVIDER_MAP[channel.provider];
    const body = {
        chat_completion_source: channel.provider,
        reverse_proxy: '',
        proxy_password: '',
    };
    if (provider && provider.url && channel.baseUrl) {
        body[provider.url.field] = channel.baseUrl;
    }
    if (provider && provider.proxy) {
        body.reverse_proxy = channel.baseUrl || '';
        if (channel.keyMode === 'proxy') body.proxy_password = (key && key.value) || '';
    }
    if (channel.provider === 'custom') {
        body.custom_url = channel.baseUrl || '';
        if (channel.extra && channel.extra.custom_include_headers) {
            body.custom_include_headers = channel.extra.custom_include_headers;
        }
    }
    if (channel.extra && typeof channel.extra === 'object') {
        for (const k of Object.keys(channel.extra)) {
            if (k in body) continue;
            if (k === 'chat_completion_source' || k === 'reverse_proxy' || k === 'proxy_password') continue;
            body[k] = channel.extra[k];
        }
    }
    if (key && key.mode === 'secret' && key.secretId) {
        body.secret_id = key.secretId;
    }
    return body;
}

/** 构造一次最小生成请求的 payload */
function buildTinyPayload(channel, key, prompt, maxTokens) {
    const provider = PROVIDER_MAP[channel.provider];
    const payload = {
        stream: false,
        messages: [{ role: 'user', content: prompt }],
        model: channel.model,
        chat_completion_source: channel.provider,
        max_tokens: maxTokens || 8,
        temperature: 0,
        use_sysprompt: true,
    };
    if (provider && provider.url) payload[provider.url.field] = channel.baseUrl || '';
    if (channel.provider === 'custom') payload.custom_url = channel.baseUrl || '';
    if (provider && provider.proxy) {
        payload.reverse_proxy = channel.baseUrl || '';
        if (channel.keyMode === 'proxy') payload.proxy_password = (key && key.value) || '';
    }
    if (key && key.mode === 'secret' && key.secretId) payload.secret_id = key.secretId;
    if (channel.extra && typeof channel.extra === 'object') {
        for (const k of Object.keys(channel.extra)) {
            if (k in payload) continue;
            if (k === 'chat_completion_source') continue;
            payload[k] = channel.extra[k];
        }
    }
    return payload;
}

/**
 * 探测渠道：一次请求同时完成「连接测试」与「模型列表拉取」。
 * 少数供应商（Claude / Vertex 等）没有模型列表接口，会退回「发一条极短消息」验证。
 * @returns {Promise<{ok:boolean, status:number, latency:number, models:string[], error:string, kind:string}>}
 */
async function probeChannel(channel, key) {
    const provider = PROVIDER_MAP[channel.provider];
    if (provider && provider.probe === false) {
        const r = await sendTiny(channel, key, 'ping', 4);
        return {
            ok: r.ok,
            status: r.ok ? 200 : 0,
            latency: r.latency,
            models: [],
            error: r.error,
            kind: r.ok ? '' : FAILURE.SERVER,
            noModelList: true,
        };
    }

    const started = Date.now();
    const guard = withTimeout(PROBE_TIMEOUT);
    try {
        const res = await hostWin().fetch('/api/backends/chat-completions/status', {
            method: 'POST',
            headers: apiHeaders(),
            body: JSON.stringify(buildProbeBody(channel, key)),
            cache: 'no-store',
            signal: guard.signal,
        });
        const latency = Date.now() - started;
        const text = await res.text();
        let data = null;
        try { data = JSON.parse(text); } catch (e) { data = null; }

        if (!res.ok) {
            const info = classifyFailure(res.status, text);
            return { ok: false, status: res.status, latency, models: [], error: info.reason, kind: info.kind };
        }
        if (data && data.error) {
            const info = classifyFailure(400, JSON.stringify(data.error));
            return { ok: false, status: res.status, latency, models: [], error: describeApiError(data.error), kind: info.kind };
        }

        const models = (data && Array.isArray(data.data) ? data.data : [])
            .map(function (m) { return typeof m === 'string' ? m : (m && (m.id || m.name)) || ''; })
            .filter(Boolean);

        return { ok: true, status: res.status, latency, models: models, error: '', kind: '', bypass: !!(data && data.bypass) };
    } catch (err) {
        const latency = Date.now() - started;
        const msg = err && err.name === 'AbortError'
            ? '连接超时（' + Math.round(PROBE_TIMEOUT / 1000) + ' 秒）'
            : (err && err.message) || '网络错误';
        return { ok: false, status: 0, latency, models: [], error: msg, kind: FAILURE.SERVER };
    } finally {
        guard.done();
    }
}

function describeApiError(err) {
    if (!err) return '未知错误';
    if (typeof err === 'string') return truncate(err, 200);
    const msg = err.message || err.detail || err.error || err.code;
    return truncate(typeof msg === 'string' ? msg : JSON.stringify(err), 200);
}

/** 发一条极短请求验证模型可用 */
async function sendTiny(channel, key, prompt, maxTokens) {
    const c = ctx();
    const svc = c && c.ChatCompletionService;
    if (!svc || typeof svc.sendRequest !== 'function') {
        return { ok: false, latency: 0, text: '', error: '当前酒馆版本缺少 ChatCompletionService，无法发测试消息' };
    }
    if (!channel.model) return { ok: false, latency: 0, text: '', error: '还没有选择模型' };

    const started = Date.now();
    const guard = withTimeout(45000);
    try {
        const data = svc.createRequestData(buildTinyPayload(channel, key, prompt, maxTokens));
        const result = await svc.sendRequest(data, true, guard.signal);
        return { ok: true, latency: Date.now() - started, text: (result && result.content) || '', error: '' };
    } catch (err) {
        return {
            ok: false,
            latency: Date.now() - started,
            text: '',
            error: truncate((err && err.message) || '请求失败', 200),
        };
    } finally {
        guard.done();
    }
}

/** 用户点「测试消息」：给一点输出，确认模型真的能用 */
function testMessage(channel, key) {
    return sendTiny(channel, key, '请只回复两个字：可用', 16).then(function (r) {
        return { ok: r.ok, latency: r.latency, text: truncate(r.text, 80), error: r.error };
    });
}

/** 探测后刷新渠道缓存与健康状态 */
function applyProbeResult(channel, result) {
    if (!channel) return;
    if (result.ok) {
        if (result.models && result.models.length) {
            channel.models = result.models.slice(0, 4000);
            channel.modelsAt = Date.now();
        }
        if (result.latency) channel.latency = result.latency;
        markChannelOk(channel.id, result.latency);
        if (!channel.model && result.models && result.models.length) {
            channel.model = result.models[0];
        }
        saveState();
    } else {
        channel.lastError = result.error || '';
        saveState();
    }
}


// ===== MODULE: inject.js =====
/* ============================================================
 * 请求拦截与故障转移
 * 在 window.fetch 层做透明代理：任何插件只要走酒馆原生的生成接口，
 * 都会自动获得「密钥轮换 / 渠道切换 / 用量统计」，不需要改一行代码。
 * ============================================================ */

const GEN_URLS = [
    '/api/backends/chat-completions/generate',
];

const fetchHookState = { installed: false };

function isGenerateUrl(url) {
    const s = String(url || '');
    for (let i = 0; i < GEN_URLS.length; i++) {
        if (s.indexOf(GEN_URLS[i]) !== -1) return true;
    }
    return false;
}

function installFetchHook() {
    const win = hostWin();
    if (fetchHookState.installed) return;
    const original = win[APP.SYM_FETCH] || win.fetch;
    win[APP.SYM_FETCH] = original;
    win.fetch = function (input, init) {
        try {
            if (!getState().settings.enabled) return original.apply(this, arguments);
            const url = typeof input === 'string' ? input : (input && input.url) || '';
            if (!isGenerateUrl(url) || !init || String(init.method || 'GET').toUpperCase() !== 'POST') {
                return original.apply(this, arguments);
            }
            if (typeof init.body !== 'string') return original.apply(this, arguments);
            return runWithFailover(original, win, input, init, url);
        } catch (e) {
            console.warn('[ST-API] 拦截器异常，回退原生请求', e);
            return original.apply(this, arguments);
        }
    };
    fetchHookState.installed = true;
}

function uninstallFetchHook() {
    const win = hostWin();
    const original = win[APP.SYM_FETCH];
    if (original) {
        win.fetch = original;
        try { delete win[APP.SYM_FETCH]; } catch (e) { }
    }
    fetchHookState.installed = false;
}

/** 从请求体反推它属于哪个渠道（用户可能手动在原生界面切过） */
function channelFromBody(body) {
    const channels = getChannels();
    const source = body.chat_completion_source;
    const model = body.model || '';
    const proxy = body.reverse_proxy || '';
    const customUrl = body.custom_url || '';

    for (const ch of channels) {
        if (ch.provider !== source) continue;
        if (ch.keyMode === 'proxy' && proxy && trimUrl(ch.baseUrl) !== trimUrl(proxy)) continue;
        if (ch.provider === 'custom' && customUrl && trimUrl(ch.baseUrl) !== trimUrl(customUrl)) continue;
        if (ch.model && model && ch.model !== model) continue;
        return ch;
    }
    const same = channels.filter(function (c) { return c.provider === source; });
    if (same.length) return same[0];

    return {
        id: '__native',
        name: '原生配置',
        provider: source || 'openai',
        model: model,
        baseUrl: proxy || customUrl,
        keyMode: 'secret',
        keys: [],
        enabled: true,
        virtual: true,
        stats: { ok: 0, fail: 0 },
    };
}

function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function abortError() {
    const err = new Error('Aborted');
    err.name = 'AbortError';
    return err;
}

/**
 * 主流程：发请求 -> 失败分析 -> 换 key / 换渠道 -> 重试
 */
async function runWithFailover(originalFetch, win, input, init, url) {
    const settings = getState().settings;
    let body;
    try {
        body = JSON.parse(init.body);
    } catch (e) {
        return originalFetch.call(win, input, init);
    }

    const started = Date.now();
    let channel = channelFromBody(body);
    const triedKeys = new Map();
    const triedChannels = new Set([channel.id]);
    let attempt = 0;
    let lastResp = null;
    let lastError = '';
    const maxAttempts = Math.max(1, Math.min(6, Number(settings.maxAttempts) || 3));

    while (attempt < maxAttempts) {
        attempt++;
        if (init.signal && init.signal.aborted) throw abortError();

        let key = resolveActiveKey(channel);
        let resp;
        try {
            resp = await originalFetch.call(win, input, Object.assign({}, init, { body: JSON.stringify(body) }));
        } catch (err) {
            if (err && err.name === 'AbortError') throw err;
            lastError = (err && err.message) || '网络错误';
            const next = await planNextHop(channel, key, { kind: FAILURE.SERVER, retry: true, reason: lastError }, triedKeys, triedChannels, body);
            if (!next) throw err;
            channel = next.channel;
            body = next.body;
            if (next.key) key = next.key;
            await sleep(backoffDelay(attempt, settings.retryDelayMs));
            continue;
        }

        if (resp.ok) {
            onSuccess(channel, key, body, attempt, Date.now() - started);
            return hookResponse(resp, channel, body);
        }

        let text = '';
        try { text = await resp.clone().text(); } catch (e) { text = ''; }
        const info = classifyFailure(resp.status, text);
        lastResp = resp;
        lastError = info.reason;

        recordFailure(channel, key, info);
        if (!info.retry || !settings.failover || attempt >= maxAttempts) break;

        const next = await planNextHop(channel, key, info, triedKeys, triedChannels, body);
        if (!next) break;

        if (settings.toastOnFailover) {
            toast(info.reason + '，自动切换：' + next.channel.name + (next.label ? ' / ' + next.label : ''), 'warning');
        }
        addLog('故障转移：' + info.reason + ' → ' + next.channel.name + (next.label ? ' / ' + next.label : ''), 'warn');

        channel = next.channel;
        body = next.body;
        if (next.key) key = next.key;
        await sleep(backoffDelay(attempt, settings.retryDelayMs));
    }

    if (lastResp) return lastResp;
    throw new Error(lastError || '请求失败');
}

/** 成功后的收尾：标记健康、持久化渠道 */
function onSuccess(channel, key, body, attempt, latency) {
    if (!channel || channel.virtual) return;
    markChannelOk(channel.id, latency);
    if (key && key.mode === 'proxy' && key.id && key.id !== 'server') {
        updateKey(channel.id, key.id, { lastOkAt: Date.now(), failCount: 0, cooldownUntil: 0 });
    }
    if (attempt > 1) {
        const state = getState();
        if (state.channels.some(function (c) { return c.id === channel.id; })) {
            state.activeChannelId = channel.id;
            applyChannel(channel);
            saveState(true);
            notifyUI('active-changed');
            emitHostEvent('failover', {
                channelId: channel.id,
                channelName: channel.name,
                model: channel.model,
                attempts: attempt,
            });
        }
    }
}

function recordFailure(channel, key, info) {
    if (!channel || channel.virtual) return;
    channel.stats = channel.stats || { ok: 0, fail: 0 };
    channel.stats.fail = (channel.stats.fail || 0) + 1;
    channel.lastError = info.reason;
    if (key && key.mode === 'proxy' && key.id && channel.keys) {
        const stored = channel.keys.find(function (k) { return k.id === key.id; });
        if (stored) {
            stored.failCount = (stored.failCount || 0) + 1;
            if (info.kind === FAILURE.KEY || info.kind === FAILURE.RATE) {
                stored.cooldownUntil = Date.now() + (getState().settings.keyCooldownMs || 60000);
            }
        }
    }
    if (info.kind === FAILURE.SERVER) {
        channel.cooldownUntil = Date.now() + (getState().settings.channelCooldownMs || 120000);
    }
    saveState();
}

/**
 * 计算下一跳：优先同渠道换 key，其次换渠道。
 * @returns {Promise<{channel:object, body:object, label?:string, key?:object}|null>}
 */
async function planNextHop(channel, key, info, triedKeys, triedChannels, body) {
    if (info.kind === FAILURE.KEY || info.kind === FAILURE.RATE) {
        const got = await rotateKey(channel, key, info, triedKeys);
        if (got) {
            return { channel, body: Object.assign({}, body, got.patch || {}), label: got.label, key: got.key };
        }
    }

    const next = pickNextChannel(triedChannels);
    if (next) {
        triedChannels.add(next.id);
        if (!triedKeys.has(next.id)) triedKeys.set(next.id, new Set());
        return { channel: next, body: buildBodyForChannel(next, body), label: next.model };
    }

    if (info.kind !== FAILURE.OTHER) {
        const got = await rotateKey(channel, key, info, triedKeys, true);
        if (got) {
            return { channel, body: Object.assign({}, body, got.patch || {}), label: got.label, key: got.key };
        }
    }
    return null;
}

/**
 * 换一个密钥。
 * 代理式：直接换请求体里的 proxy_password；
 * 服务端式：给本次请求带上 secret_id（不改全局激活密钥）。
 */
async function rotateKey(channel, key, info, triedKeys, force) {
    if (!channel || channel.virtual) return null;
    const tried = triedKeys.get(channel.id) || new Set();
    triedKeys.set(channel.id, tried);
    if (key && key.id) tried.add(key.id);
    else tried.add('server');

    if (channel.keyMode === 'proxy') {
        const now = Date.now();
        const pool = (channel.keys || []).filter(function (k) {
            return k.enabled !== false && k.value && !tried.has(k.id);
        });
        if (!pool.length) return null;
        const ready = pool.filter(function (k) { return !k.cooldownUntil || k.cooldownUntil <= now; });
        // 只有「纯限流」且是被迫复用（所有渠道都试过）时，才允许用冷却中的密钥再撞一次
        const pick = ready[0] || (force && info && info.kind === FAILURE.RATE ? pool[0] : null);
        if (!pick) return null;
        tried.add(pick.id);
        return {
            label: pick.label || maskKey(pick.value),
            patch: { proxy_password: pick.value, reverse_proxy: channel.baseUrl || '' },
            key: Object.assign({ mode: 'proxy' }, pick),
        };
    }

    const provider = PROVIDER_MAP[channel.provider];
    if (!provider || !provider.secret) return null;
    const list = await listSecrets(provider.secret);
    if (!list || !list.length) return null;
    const candidates = list.filter(function (item) {
        if (!item) return false;
        if (tried.has(item.id)) return false;
        // 服务端密钥没有本地冷却记录，这里只用「本次请求没试过的」来去重
        return true;
    });
    if (!candidates.length) return null;
    const pick = force ? candidates[candidates.length - 1] : candidates[0];
    tried.add(pick.id);
    return {
        label: pick.label || pick.value || '服务端密钥',
        patch: { secret_id: pick.id },
        key: { mode: 'secret', id: pick.id, label: pick.label || '' },
    };
}

/** 选下一个渠道：优先级高、未在冷却、未试过 */
function pickNextChannel(tried) {
    const now = Date.now();
    const list = getChannels().filter(function (c) {
        if (!c.enabled || tried.has(c.id)) return false;
        if (c.cooldownUntil && c.cooldownUntil > now) return false;
        return !!(c.model || (c.models && c.models.length));
    });
    if (!list.length) return null;
    list.sort(function (a, b) {
        if ((b.priority || 0) !== (a.priority || 0)) return (b.priority || 0) - (a.priority || 0);
        return (b.lastOkAt || 0) - (a.lastOkAt || 0);
    });
    return list[0];
}

/** 按目标渠道重写请求体（跨供应商也能工作） */
function buildBodyForChannel(channel, body) {
    const provider = PROVIDER_MAP[channel.provider];
    const out = Object.assign({}, body);
    const prevProvider = body.chat_completion_source;

    out.chat_completion_source = channel.provider;
    if (channel.model) out.model = channel.model;

    // 清掉上一个供应商特有的字段，避免后端误用
    if (prevProvider !== channel.provider) {
        delete out.custom_url;
        delete out.reverse_proxy;
        delete out.proxy_password;
        delete out.secret_id;
        delete out.azure_base_url;
        delete out.azure_deployment_name;
        delete out.azure_api_version;
        delete out.siliconflow_endpoint;
        delete out.minimax_endpoint;
        delete out.zai_endpoint;
        delete out.pollinations_endpoint;
        delete out.workers_ai_account_id;
        delete out.vertexai_region;
        delete out.custom_include_headers;
    }

    if (provider && provider.key === 'custom') {
        out.custom_url = channel.baseUrl || '';
    } else if (provider && provider.proxy) {
        out.reverse_proxy = channel.baseUrl || '';
        if (channel.keyMode === 'proxy') {
            const k = resolveActiveKey(channel);
            out.proxy_password = (k && k.value) || '';
        }
    } else if (provider && provider.url) {
        out[provider.url.field] = channel.baseUrl || '';
    }

    if (channel.extra && typeof channel.extra === 'object') {
        for (const k of Object.keys(channel.extra)) {
            if (k === 'chat_completion_source') continue;
            out[k] = channel.extra[k];
        }
    }
    return out;
}

function maskKey(value) {
    const s = String(value || '');
    if (!s) return '空';
    if (s.length <= 10) return '已设置';
    return s.slice(0, 6) + '...' + s.slice(-4);
}

/* ---------------- 响应包装：用量统计 ---------------- */

function hookResponse(resp, channel, body) {
    if (!getState().settings.statsEnabled) return resp;
    const isStream = body && body.stream === true;
    const meta = {
        model: (body && body.model) || '',
        channelName: channel && channel.name ? channel.name : '',
        channelId: channel && channel.id ? channel.id : '',
        promptGuess: estimateTokens(collectPromptText(body)),
    };

    if (isStream) return wrapStream(resp, meta);

    try {
        resp.clone().json().then(function (data) {
            const usage = extractUsage(data) || {
                prompt: meta.promptGuess,
                completion: estimateTokens(collectCompletionText(data)),
            };
            finishUsage(Object.assign({}, meta, { usage: usage, status: resp.status }));
        }).catch(function () { });
    } catch (e) { }
    return resp;
}

function wrapStream(resp, meta) {
    if (!resp.body || typeof resp.body.tee !== 'function') return resp;
    let pair;
    try {
        pair = resp.body.tee();
    } catch (e) {
        return resp;
    }
    meterStream(pair[1], meta).catch(function () { });
    try {
        return new Response(pair[0], {
            status: resp.status,
            statusText: resp.statusText,
            headers: resp.headers,
        });
    } catch (e) {
        return resp;
    }
}

async function meterStream(stream, meta) {
    const reader = stream.getReader();
    const DecoderCtor = hostWin().TextDecoder || TextDecoder;
    const decoder = new DecoderCtor();
    let buffer = '';
    let text = '';
    let usage = null;
    try {
        while (true) {
            const r = await reader.read();
            if (r.done) break;
            buffer += decoder.decode(r.value, { stream: true });
            let idx;
            while ((idx = buffer.indexOf('\n')) !== -1) {
                const line = buffer.slice(0, idx).trim();
                buffer = buffer.slice(idx + 1);
                if (line.indexOf('data:') !== 0) continue;
                const raw = line.slice(5).trim();
                if (!raw || raw === '[DONE]') continue;
                try {
                    const parsed = JSON.parse(raw);
                    const u = extractUsage(parsed);
                    if (u) usage = u;
                    const delta = parsed && parsed.choices && parsed.choices[0] && parsed.choices[0].delta;
                    if (delta && typeof delta.content === 'string') text += delta.content;
                    if (delta && typeof delta.reasoning_content === 'string') text += delta.reasoning_content;
                } catch (e) { /* 非 JSON 行 */ }
            }
        }
    } catch (e) { /* 用户中断 */ }
    finishUsage(Object.assign({}, meta, {
        usage: usage || { prompt: meta.promptGuess, completion: estimateTokens(text) },
        status: 200,
    }));
}

function finishUsage(info) {
    const cost = computeCost(info.model, info.usage.prompt, info.usage.completion, getState().prices);
    const entry = {
        ts: Date.now(),
        model: info.model || 'unknown',
        channelId: info.channelId || '',
        channelName: info.channelName || '',
        prompt: info.usage.prompt,
        completion: info.usage.completion,
        cost: cost,
        status: info.status,
        ok: true,
    };
    recordUsage(entry);
    emitHostEvent('usage', entry);
    notifyUI('usage');
}

function collectPromptText(body) {
    try {
        const msgs = body && body.messages;
        if (!Array.isArray(msgs)) return '';
        return msgs.map(function (m) {
            if (!m) return '';
            if (typeof m.content === 'string') return m.content;
            if (Array.isArray(m.content)) {
                return m.content.map(function (part) {
                    return part && part.type === 'text' ? part.text : '';
                }).join('');
            }
            return '';
        }).join('\n');
    } catch (e) {
        return '';
    }
}

function collectCompletionText(data) {
    try {
        const choice = data && data.choices && data.choices[0];
        if (!choice) return '';
        return (choice.message && choice.message.content) || choice.text || '';
    } catch (e) {
        return '';
    }
}


// ===== MODULE: ui-styles.js =====
/* ============================================================
 * 样式：尽量沿用酒馆主题变量，深浅色自动适配
 * ============================================================ */

const STYLE_TEXT = `
.stam-panel{display:flex;flex-direction:column;gap:10px;font-size:calc(var(--mainFontSize, 15px) * .95);color:var(--SmartThemeBodyColor,#ddd);}
.stam-panel *{box-sizing:border-box;}
.stam-hidden{display:none !important;}
.stam-native-locked{display:none !important;}

.stam-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.stam-head h3{margin:0;font-size:1.05em;font-weight:600;}
.stam-spacer{flex:1;}
.stam-muted{opacity:.65;font-size:.86em;line-height:1.5;}
.stam-tiny{font-size:.78em;opacity:.7;}

.stam-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:5px 10px;border-radius:8px;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));background:var(--SmartThemeBlurTintColor,rgba(255,255,255,.06));
  color:inherit;cursor:pointer;font-size:.9em;line-height:1.4;transition:background .15s,border-color .15s,transform .05s;white-space:nowrap;}
.stam-btn:hover{background:var(--SmartThemeQuoteColor,rgba(255,255,255,.12));}
.stam-btn:active{transform:scale(.97);}
.stam-btn[disabled]{opacity:.45;cursor:not-allowed;}
.stam-btn.stam-primary{border-color:var(--SmartThemeUnderlineColor,#6aa9ff);background:color-mix(in srgb,var(--SmartThemeUnderlineColor,#6aa9ff) 22%,transparent);}
.stam-btn.stam-danger{border-color:#d26060;color:#ffb3b3;}
.stam-btn.stam-ghost{background:transparent;border-color:transparent;padding:4px 6px;}
.stam-btn.stam-sm{padding:3px 7px;font-size:.82em;border-radius:6px;}

.stam-card{border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.14));border-radius:10px;
  background:var(--SmartThemeBlurTintColor,rgba(0,0,0,.16));padding:10px;display:flex;flex-direction:column;gap:8px;}
.stam-card.stam-active{border-color:var(--SmartThemeUnderlineColor,#6aa9ff);box-shadow:0 0 0 1px color-mix(in srgb,var(--SmartThemeUnderlineColor,#6aa9ff) 45%,transparent) inset;}

.stam-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.stam-row.stam-tight{gap:4px;}
.stam-col{display:flex;flex-direction:column;gap:4px;}

.stam-dot{width:8px;height:8px;border-radius:50%;flex:0 0 auto;background:#888;}
.stam-dot.stam-ok{background:#4ec97a;box-shadow:0 0 6px rgba(78,201,122,.7);}
.stam-dot.stam-warn{background:#e8b13d;}
.stam-dot.stam-bad{background:#e05a5a;}
.stam-dot.stam-idle{background:#888;}

.stam-chip{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:999px;font-size:.76em;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.16));background:rgba(127,127,127,.12);}
.stam-chip.stam-accent{border-color:var(--SmartThemeUnderlineColor,#6aa9ff);color:var(--SmartThemeUnderlineColor,#8db6ff);}

.stam-input,.stam-select,.stam-textarea{width:100%;padding:6px 8px;border-radius:7px;font-size:.9em;color:inherit;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));background:var(--black30a,rgba(0,0,0,.25));outline:none;}
.stam-input:focus,.stam-select:focus,.stam-textarea:focus{border-color:var(--SmartThemeUnderlineColor,#6aa9ff);}
.stam-textarea{min-height:68px;resize:vertical;font-family:ui-monospace,Consolas,monospace;}
.stam-field{display:flex;flex-direction:column;gap:3px;}
.stam-field > label{font-size:.82em;opacity:.8;}
.stam-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
@media (max-width:560px){.stam-grid2{grid-template-columns:1fr;}}

.stam-tabs{display:flex;gap:4px;border-bottom:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.14));flex-wrap:wrap;}
.stam-tab{padding:5px 9px;cursor:pointer;border-radius:8px 8px 0 0;font-size:.88em;opacity:.7;}
.stam-tab.stam-on{opacity:1;background:var(--SmartThemeBlurTintColor,rgba(255,255,255,.08));border-bottom:2px solid var(--SmartThemeUnderlineColor,#6aa9ff);}

.stam-ch{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;padding:7px 9px;border-radius:9px;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.12));cursor:pointer;}
.stam-ch:hover{background:rgba(127,127,127,.1);}
.stam-ch.stam-active{background:color-mix(in srgb,var(--SmartThemeUnderlineColor,#6aa9ff) 14%,transparent);border-color:var(--SmartThemeUnderlineColor,#6aa9ff);}
.stam-ch-name{font-weight:600;font-size:.95em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.stam-ch-meta{font-size:.76em;opacity:.65;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}

.stam-key{display:grid;grid-template-columns:auto 1fr auto;gap:6px;align-items:center;padding:5px 7px;border-radius:7px;background:rgba(127,127,127,.08);}
.stam-key.stam-dead{opacity:.55;}

.stam-switch{position:relative;width:34px;height:18px;border-radius:999px;background:rgba(127,127,127,.35);cursor:pointer;flex:0 0 auto;transition:background .15s;}
.stam-switch::after{content:'';position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:transform .15s;}
.stam-switch.stam-on{background:var(--SmartThemeUnderlineColor,#5f9bff);}
.stam-switch.stam-on::after{transform:translateX(16px);}

.stam-bars{display:flex;align-items:flex-end;gap:4px;height:64px;padding:4px 0;}
.stam-bar{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px;min-width:0;}
.stam-bar i{display:block;width:100%;border-radius:3px 3px 0 0;background:var(--SmartThemeUnderlineColor,#5f9bff);opacity:.75;min-height:2px;}
.stam-bar span{font-size:.62em;opacity:.6;white-space:nowrap;transform:scale(.9);}

.stam-kv{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:.85em;}
.stam-kv b{font-weight:500;opacity:.7;}

.stam-modal-mask{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:30000;display:flex;align-items:center;justify-content:center;padding:12px;}
.stam-modal{width:min(620px,100%);max-height:88vh;overflow:auto;border-radius:14px;padding:14px;
  background:var(--SmartThemeBlurTintColor,#1e1e22);border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));
  box-shadow:0 18px 50px rgba(0,0,0,.5);display:flex;flex-direction:column;gap:10px;color:var(--SmartThemeBodyColor,#ddd);}
.stam-modal-head{display:flex;align-items:center;gap:8px;}
.stam-modal-head h4{margin:0;font-size:1em;}
.stam-modal-foot{display:flex;justify-content:flex-end;gap:8px;padding-top:4px;}

.stam-toast-host{position:fixed;right:14px;bottom:14px;z-index:31000;display:flex;flex-direction:column;gap:6px;pointer-events:none;}
.stam-toast{max-width:320px;padding:7px 11px;border-radius:9px;font-size:.85em;background:rgba(20,20,24,.94);color:#eee;
  border:1px solid rgba(255,255,255,.16);box-shadow:0 6px 20px rgba(0,0,0,.4);animation:stam-in .18s ease-out;}
.stam-toast-error{border-color:#a54b4b;}
.stam-toast-warning{border-color:#a5843b;}
.stam-toast-success{border-color:#3f7a56;}
@keyframes stam-in{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}

.stam-log{max-height:150px;overflow:auto;font-size:.78em;font-family:ui-monospace,Consolas,monospace;
  background:rgba(0,0,0,.2);border-radius:7px;padding:6px;}
.stam-log div{padding:1px 0;opacity:.85;}
.stam-log div.stam-warn{color:#e8b13d;}
.stam-log div.stam-error{color:#e07a7a;}
`;

function injectStyles() {
    const doc = hostDoc();
    let node = doc.getElementById(APP.STYLE_ID);
    if (!node) {
        node = doc.createElement('style');
        node.id = APP.STYLE_ID;
        doc.head.appendChild(node);
    }
    if (node.textContent !== STYLE_TEXT) node.textContent = STYLE_TEXT;
}


// ===== MODULE: ui-panel.js =====
/* ============================================================
 * 主面板：接管酒馆「API」设置页
 * ============================================================ */

const uiState = {
    tab: 'channels',
    mounted: false,
    busy: new Set(),
    expandedPrices: false,
    logOpen: false,
};

let panelRenderTimer = 0;

function notifyUI(reason) {
    if (!uiState.mounted) return;
    clearTimeout(panelRenderTimer);
    panelRenderTimer = setTimeout(function () { renderPanel(); }, 60);
}

/* ---------------- 挂载 ---------------- */

function mountPanel() {
    const root = nativeApiRoot();
    if (!root) return false;
    let panel = root.querySelector('#' + APP.PANEL_ID);
    if (!panel) {
        panel = el('div', { id: APP.PANEL_ID, class: 'stam-panel' });
        root.insertBefore(panel, root.firstChild);
    }
    uiState.mounted = true;
    hideNativeSettings(true);
    try {
        renderPanel();
    } catch (err) {
        // 渲染失败就把原生界面还回去，绝不让用户失去入口
        console.error('[ST-API] 面板渲染失败，已还原原生设置', err);
        hideNativeSettings(false);
        throw err;
    }
    return true;
}

function unmountPanel() {
    const root = nativeApiRoot();
    if (!root) return;
    const panel = root.querySelector('#' + APP.PANEL_ID);
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    hideNativeSettings(false);
    uiState.mounted = false;
}

/* ---------------- 渲染 ---------------- */

function renderPanel() {
    const host = $('#' + APP.PANEL_ID);
    if (!host) return;
    const scrollTop = host.scrollTop;
    const frag = hostDoc().createDocumentFragment();

    frag.appendChild(renderHeader());

    const tabs = el('div', { class: 'stam-tabs' }, [
        tabBtn('channels', '渠道'),
        tabBtn('usage', '用量'),
        tabBtn('settings', '设置'),
    ]);
    frag.appendChild(tabs);

    if (uiState.tab === 'channels') frag.appendChild(renderChannelsTab());
    else if (uiState.tab === 'usage') frag.appendChild(renderUsageTab());
    else frag.appendChild(renderSettingsTab());

    host.textContent = '';
    host.appendChild(frag);
    host.scrollTop = scrollTop;
}

function tabBtn(key, label) {
    return el('div', {
        class: 'stam-tab' + (uiState.tab === key ? ' stam-on' : ''),
        text: label,
        onclick: function () {
            if (uiState.tab === key) return;
            uiState.tab = key;
            renderPanel();
        },
    });
}

function statusDotClass(channel) {
    if (!channel) return 'stam-dot stam-idle';
    const now = Date.now();
    if (channel.cooldownUntil && channel.cooldownUntil > now) return 'stam-dot stam-warn';
    if (channel.lastError) return 'stam-dot stam-bad';
    if (channel.lastOkAt) return 'stam-dot stam-ok';
    return 'stam-dot stam-idle';
}

function renderHeader() {
    const ch = getActiveChannel();
    const provider = ch ? PROVIDER_MAP[ch.provider] : null;

    const left = el('div', { class: 'stam-row stam-tight', style: { minWidth: '0' } });
    left.appendChild(el('div', { class: 'stam-dot ' + (ch ? statusDotClass(ch).replace('stam-dot ', '') : 'stam-idle') }));

    if (ch) {
        left.appendChild(el('div', { class: 'stam-ch-name', text: ch.name }));
        if (provider) left.appendChild(el('span', { class: 'stam-chip stam-accent', text: provider.label }));
        if (ch.model) left.appendChild(el('span', { class: 'stam-chip', text: ch.model }));
        left.appendChild(el('span', { class: 'stam-tiny', text: ch.latency ? fmtMs(ch.latency) : '未测速' }));
    } else {
        left.appendChild(el('div', { class: 'stam-ch-name', text: '还没有配置任何渠道' }));
    }

    const right = el('div', { class: 'stam-row stam-tight' }, [
        el('button', {
            class: 'stam-btn stam-sm',
            text: '测试',
            disabled: !ch,
            title: '向当前渠道发起连通性测试并拉取模型列表',
            onclick: function () { testChannelFlow(ch, this); },
        }),
        el('button', {
            class: 'stam-btn stam-sm',
            text: '新建渠道',
            onclick: function () { openChannelEditor(null); },
        }),
    ]);

    return el('div', { class: 'stam-head' }, [left, el('div', { class: 'stam-spacer' }), right]);
}

/* ---------------- 渠道页 ---------------- */

function renderChannelsTab() {
    const wrap = el('div', { class: 'stam-col', style: { gap: '8px' } });
    const channels = getChannels();
    const activeId = getState().activeChannelId;

    if (!channels.length) {
        wrap.appendChild(el('div', { class: 'stam-card' }, [
            el('div', { class: 'stam-ch-name', text: '开始配置你的第一条渠道' }),
            el('div', { class: 'stam-muted', text: '渠道 = 一个「供应商 + 地址 + 密钥池 + 模型」的组合。配置好之后，酒馆的所有请求都会自动使用它；其他插件读取到的仍然是酒馆原生设置。' }),
            el('div', { class: 'stam-row' }, [
                el('button', { class: 'stam-btn stam-primary', text: '新建渠道', onclick: function () { openChannelEditor(null); } }),
                el('button', { class: 'stam-btn', text: '导入配置', onclick: openImportDialog }),
            ]),
            el('div', { class: 'stam-muted', text: '提示：如果你只是想让多个密钥自动轮换，也可以先建一个渠道，把密钥逐个加进去。' }),
        ]));
    }

    for (const ch of channels) {
        wrap.appendChild(renderChannelCard(ch, ch.id === activeId));
    }

    if (channels.length) {
        wrap.appendChild(el('div', { class: 'stam-row' }, [
            el('button', { class: 'stam-btn stam-sm', text: '新建渠道', onclick: function () { openChannelEditor(null); } }),
            el('button', { class: 'stam-btn stam-sm', text: '导入', onclick: openImportDialog }),
            el('button', { class: 'stam-btn stam-sm', text: '导出', onclick: exportFlow }),
            el('div', { class: 'stam-spacer' }),
            el('span', { class: 'stam-tiny', text: channels.length + ' 条渠道' }),
        ]));
    }
    return wrap;
}

function renderChannelCard(ch, isActive) {
    const provider = PROVIDER_MAP[ch.provider] || { label: ch.provider };
    const keyCount = ch.keyMode === 'proxy' ? ch.keys.filter(function (k) { return k.enabled !== false; }).length : null;
    const busy = uiState.busy.has(ch.id);

    const title = el('div', { class: 'stam-ch-name', text: ch.name });
    const meta = el('div', { class: 'stam-ch-meta' }, [
        provider.label,
        ch.model ? ' · ' + ch.model : '',
        ch.baseUrl ? ' · ' + shortHost(ch.baseUrl) : '',
        keyCount !== null ? ' · ' + keyCount + ' 个密钥' : '',
        ch.latency ? ' · ' + fmtMs(ch.latency) : '',
    ]);

    const info = el('div', { class: 'stam-col', style: { minWidth: '0', gap: '2px' } }, [title, meta]);
    if (ch.lastError) {
        info.appendChild(el('div', { class: 'stam-tiny', style: { color: '#e08a8a' }, text: '上次失败：' + truncate(ch.lastError, 60) }));
    }

    const actions = el('div', { class: 'stam-row stam-tight' }, [
        el('button', {
            class: 'stam-btn stam-sm',
            text: busy ? '测试中' : '测试',
            disabled: busy,
            onclick: function (ev) { ev.stopPropagation(); testChannelFlow(ch, this); },
        }),
        el('button', {
            class: 'stam-btn stam-sm',
            text: '编辑',
            onclick: function (ev) { ev.stopPropagation(); openChannelEditor(ch); },
        }),
        el('div', {
            class: 'stam-switch' + (ch.enabled ? ' stam-on' : ''),
            title: ch.enabled ? '已启用（可参与故障转移）' : '已停用',
            onclick: function (ev) {
                ev.stopPropagation();
                ch.enabled = !ch.enabled;
                saveState(true);
                renderPanel();
            },
        }),
    ]);

    const card = el('div', {
        class: 'stam-ch' + (isActive ? ' stam-active' : ''),
        onclick: function () { switchToChannel(ch); },
        title: isActive ? '当前正在使用' : '点击切换到此渠道',
    }, [el('div', { class: 'stam-dot ' + statusDotClass(ch).replace('stam-dot ', '') }), info, actions]);

    return card;
}

function shortHost(url) {
    try {
        const u = new URL(url);
        return u.host;
    } catch (e) {
        return truncate(url, 24);
    }
}

/** 切换渠道：写入原生设置 + 设为当前 */
function switchToChannel(ch) {
    if (!ch) return;
    const res = applyChannel(ch);
    if (!res.ok) {
        toast(res.error, 'error');
        return;
    }
    setActiveChannel(ch.id);
    toast('已切换到「' + ch.name + '」', 'success');
    addLog('切换到渠道：' + ch.name, 'info');
    renderPanel();
}

/** 测试渠道：连通性 + 模型列表 */
async function testChannelFlow(ch, btn) {
    if (!ch || uiState.busy.has(ch.id)) return;
    uiState.busy.add(ch.id);
    if (btn) { btn.disabled = true; btn.textContent = '测试中'; }
    try {
        // 测试代理式渠道时，临时把它的密钥写进 oai_settings，测完恢复
        const before = chatSettings() ? {
            proxy_password: chatSettings().proxy_password,
            reverse_proxy: chatSettings().reverse_proxy,
        } : null;
        const key = resolveActiveKey(ch);
        if (ch.keyMode === 'proxy' && chatSettings()) {
            chatSettings().proxy_password = (key && key.value) || '';
            chatSettings().reverse_proxy = ch.baseUrl || '';
        }
        const result = await probeChannel(ch, key);
        if (before && chatSettings()) {
            chatSettings().proxy_password = before.proxy_password;
            chatSettings().reverse_proxy = before.reverse_proxy;
        }
        applyProbeResult(ch, result);
        if (result.ok) {
            toast('连接成功' + (result.latency ? '（' + fmtMs(result.latency) + '）' : '') +
                (result.models.length ? '，获取到 ' + result.models.length + ' 个模型' : ''), 'success');
            if (result.models.length && !ch.model) {
                openChannelEditor(ch);
            }
        } else {
            toast('连接失败：' + result.error, 'error');
            addLog('测试失败：' + ch.name + ' - ' + result.error, 'error');
        }
    } finally {
        uiState.busy.delete(ch.id);
        renderPanel();
    }
}

/* ---------------- 用量页 ---------------- */

function renderUsageTab() {
    const stats = getState().stats;
    const days = summarizeDays(stats, 7);
    const today = days[days.length - 1] || { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const total = stats.totals || { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const maxReq = Math.max.apply(null, days.map(function (d) { return d.requests; }).concat([1]));

    const cards = el('div', { class: 'stam-card' }, [
        el('div', { class: 'stam-row' }, [
            statBlock('今日请求', fmtNum(today.requests) + ' 次'),
            statBlock('今日 Token', fmtNum(today.prompt + today.completion)),
            statBlock('今日花费', fmtCost(today.cost)),
        ]),
        el('div', { class: 'stam-bars' }, days.map(function (d) {
            return el('div', { class: 'stam-bar', title: d.key + '：' + d.requests + ' 次 / ' + fmtCost(d.cost) }, [
                el('i', { style: { height: Math.max(2, Math.round((d.requests / maxReq) * 52)) + 'px' } }),
                el('span', { text: d.label }),
            ]);
        })),
        el('div', { class: 'stam-muted', text: '累计：' + fmtNum(total.requests) + ' 次请求 · ' + fmtNum(total.prompt + total.completion) + ' tokens · ' + fmtCost(total.cost) }),
    ]);

    const recent = el('div', { class: 'stam-card' }, [
        el('div', { class: 'stam-row' }, [
            el('b', { text: '最近请求' }),
            el('div', { class: 'stam-spacer' }),
            el('button', {
                class: 'stam-btn stam-sm stam-ghost', text: '清空',
                onclick: function () {
                    const s = getState();
                    s.stats = deepClone(DEFAULT_STATE.stats);
                    saveState(true);
                    renderPanel();
                    toast('用量记录已清空', 'success');
                },
            }),
        ]),
        (stats.recent || []).slice(0, 12).map(function (r) {
            return el('div', { class: 'stam-row stam-tight', style: { fontSize: '.8em' } }, [
                el('span', { class: 'stam-dot ' + (r.ok ? 'stam-ok' : 'stam-bad') }),
                el('span', { text: truncate(r.model || '未知模型', 28), style: { flex: '1' } }),
                el('span', { class: 'stam-tiny', text: (r.prompt || 0) + ' + ' + (r.completion || 0) }),
                el('span', { class: 'stam-tiny', text: fmtCost(r.cost) }),
                el('span', { class: 'stam-tiny', text: fmtAgo(r.ts) }),
            ]);
        }),
        (!stats.recent || !stats.recent.length) ? el('div', { class: 'stam-muted', text: '还没有请求记录。' }) : null,
    ]);

    const priceBox = el('div', { class: 'stam-card' }, [
        el('div', { class: 'stam-row' }, [
            el('b', { text: '价格表（美元 / 每百万 token）' }),
            el('div', { class: 'stam-spacer' }),
            el('button', {
                class: 'stam-btn stam-sm stam-ghost',
                text: uiState.expandedPrices ? '收起' : '展开',
                onclick: function () { uiState.expandedPrices = !uiState.expandedPrices; renderPanel(); },
            }),
        ]),
        el('div', { class: 'stam-muted', text: '用于估算花费。模型名按「包含匹配」，例如填 claude-sonnet 就匹配所有 claude-sonnet-* 模型。' }),
    ]);
    if (uiState.expandedPrices) {
        const prices = Object.assign({}, DEFAULT_PRICES, getState().prices);
        for (const model of Object.keys(prices)) {
            priceBox.appendChild(el('div', { class: 'stam-row stam-tight' }, [
                el('span', { text: model, style: { flex: '1', fontSize: '.85em' } }),
                numberInput(prices[model].in, '输入', function (v) {
                    setPrice(model, 'in', v);
                }),
                numberInput(prices[model].out, '输出', function (v) {
                    setPrice(model, 'out', v);
                }),
            ]));
        }
        priceBox.appendChild(el('div', { class: 'stam-row' }, [
            el('input', { class: 'stam-input', placeholder: '新增模型名（如 gpt-4.1）', id: 'stam-new-price-model' }),
            el('button', {
                class: 'stam-btn stam-sm', text: '添加',
                onclick: function () {
                    const input = $('#stam-new-price-model');
                    const name = input ? String(input.value || '').trim() : '';
                    if (!name) return;
                    setPrice(name, 'in', 1);
                    setPrice(name, 'out', 2);
                    renderPanel();
                },
            }),
        ]));
    }

    return el('div', { class: 'stam-col', style: { gap: '8px' } }, [cards, recent, priceBox]);
}

function statBlock(label, value) {
    return el('div', { class: 'stam-col', style: { flex: '1', minWidth: '80px' } }, [
        el('div', { class: 'stam-tiny', text: label }),
        el('div', { style: { fontWeight: '600', fontSize: '1.05em' }, text: value }),
    ]);
}

function numberInput(value, title, onChange) {
    const input = el('input', {
        class: 'stam-input',
        type: 'number',
        step: '0.01',
        value: String(value),
        title: title,
        style: { width: '72px', flex: '0 0 auto' },
    });
    input.addEventListener('change', function () {
        onChange(Number(input.value) || 0);
    });
    return input;
}

function setPrice(model, side, value) {
    const s = getState();
    const current = s.prices[model] || Object.assign({}, priceFor(model, s.prices));
    current[side] = value;
    s.prices[model] = current;
    saveState();
}

/* ---------------- 设置页 ---------------- */

function renderSettingsTab() {
    const settings = getState().settings;
    const wrap = el('div', { class: 'stam-col', style: { gap: '8px' } });

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('b', { text: '接管状态' }),
        el('div', { class: 'stam-muted', text: '本脚本已完全接管酒馆的 API 设置页：原生设置区被隐藏（节点仍保留在页面里，供其它插件读取），本面板就是唯一的 API 入口。' }),
        el('div', { class: 'stam-row' }, [
            el('button', { class: 'stam-btn stam-sm', text: '重新从原生读取', onclick: function () {
                refreshCtx();
                toast('已重新读取酒馆设置', 'success');
                renderPanel();
            } }),
            el('button', { class: 'stam-btn stam-sm stam-ghost', text: '重新接管界面', onclick: function () {
                mountPanel();
                toast('已重新接管', 'success');
            } }),
        ]),
    ]));

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('b', { text: '故障转移' }),
        switchRow('失败时自动切换', '密钥失效、限流、服务异常时自动换下一个密钥或渠道', settings.failover, function (v) {
            settings.failover = v; saveState(true);
        }),
        switchRow('401/403/额度耗尽 → 换密钥', '', settings.rotateOn401, function (v) { settings.rotateOn401 = v; saveState(true); }),
        switchRow('429 限流 → 换密钥', '', settings.rotateOn429, function (v) { settings.rotateOn429 = v; saveState(true); }),
        switchRow('5xx / 网络异常 → 换渠道', '', settings.rotateOn5xx, function (v) { settings.rotateOn5xx = v; saveState(true); }),
        switchRow('切换时弹提示', '', settings.toastOnFailover, function (v) { settings.toastOnFailover = v; saveState(true); }),
        el('div', { class: 'stam-grid2' }, [
            field('最多尝试次数', el('input', {
                class: 'stam-input', type: 'number', min: '1', max: '6', value: String(settings.maxAttempts),
                onchange: function (e) { settings.maxAttempts = clamp(Number(e.target.value) || 3, 1, 6); saveState(); },
            })),
            field('重试间隔（毫秒）', el('input', {
                class: 'stam-input', type: 'number', min: '200', max: '10000', step: '100', value: String(settings.retryDelayMs),
                onchange: function (e) { settings.retryDelayMs = clamp(Number(e.target.value) || 800, 200, 10000); saveState(); },
            })),
            field('密钥冷却（秒）', el('input', {
                class: 'stam-input', type: 'number', min: '5', max: '3600', value: String(Math.round((settings.keyCooldownMs || 60000) / 1000)),
                onchange: function (e) { settings.keyCooldownMs = clamp(Number(e.target.value) || 60, 5, 3600) * 1000; saveState(); },
            })),
            field('渠道冷却（秒）', el('input', {
                class: 'stam-input', type: 'number', min: '10', max: '7200', value: String(Math.round((settings.channelCooldownMs || 120000) / 1000)),
                onchange: function (e) { settings.channelCooldownMs = clamp(Number(e.target.value) || 120, 10, 7200) * 1000; saveState(); },
            })),
        ]),
    ]));

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('b', { text: '用量统计' }),
        switchRow('记录每次请求的 token 与费用', '关闭后不统计，零额外开销', settings.statsEnabled, function (v) {
            settings.statsEnabled = v; saveState(true);
        }),
    ]));

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('b', { text: '配置管理' }),
        el('div', { class: 'stam-row' }, [
            el('button', { class: 'stam-btn stam-sm', text: '导出配置', onclick: exportFlow }),
            el('button', { class: 'stam-btn stam-sm', text: '导入配置', onclick: openImportDialog }),
            el('button', { class: 'stam-btn stam-sm', text: '复制 JSON', onclick: async function () {
                const ok = await copyText(exportConfig());
                toast(ok ? '配置已复制到剪贴板' : '复制失败', ok ? 'success' : 'error');
            } }),
        ]),
        el('div', { class: 'stam-muted', text: '导出内容包含密钥明文，请勿随意分享。' }),
    ]));

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('div', { class: 'stam-row' }, [
            el('b', { text: '运行日志' }),
            el('div', { class: 'stam-spacer' }),
            el('button', {
                class: 'stam-btn stam-sm stam-ghost', text: uiState.logOpen ? '收起' : '展开',
                onclick: function () { uiState.logOpen = !uiState.logOpen; renderPanel(); },
            }),
        ]),
        uiState.logOpen ? el('div', { class: 'stam-log' }, (getState().logs || []).map(function (l) {
            return el('div', { class: l.level === 'error' ? 'stam-error' : l.level === 'warn' ? 'stam-warn' : '' }, [
                el('span', { text: new Date(l.ts).toLocaleTimeString('zh-CN') + '  ' }),
                el('span', { text: l.msg }),
            ]);
        })) : null,
        el('div', { class: 'stam-tiny', text: '版本 ' + APP.version + ' · 构建 ' + (typeof BUILD_HASH === 'string' ? BUILD_HASH : '') }),
    ]));

    return wrap;
}

function switchRow(label, desc, value, onChange) {
    const sw = el('div', {
        class: 'stam-switch' + (value ? ' stam-on' : ''),
        onclick: function () {
            const next = !sw.classList.contains('stam-on');
            sw.classList.toggle('stam-on', next);
            onChange(next);
        },
    });
    return el('div', { class: 'stam-row', style: { justifyContent: 'space-between' } }, [
        el('div', { class: 'stam-col', style: { flex: '1' } }, [
            el('div', { text: label }),
            desc ? el('div', { class: 'stam-tiny', text: desc }) : null,
        ]),
        sw,
    ]);
}

function field(label, control) {
    return el('div', { class: 'stam-field' }, [el('label', { text: label }), control]);
}

/* ---------------- 导入导出 ---------------- */

async function exportFlow() {
    const json = exportConfig();
    const ok = await copyText(json);
    if (!ok) {
        openTextDialog('导出配置', json);
        return;
    }
    toast('配置已复制到剪贴板（含密钥，请谨慎分享）', 'success');
    addLog('导出配置', 'info');
}

function openImportDialog() {
    openTextDialog('导入配置', '', function (text) {
        const res = importConfig(text);
        if (res.error) {
            toast('导入失败：' + res.error, 'error');
            return false;
        }
        toast('导入完成：新增 ' + res.added + ' 条，跳过 ' + res.skipped + ' 条', 'success');
        addLog('导入配置：新增 ' + res.added + ' 条', 'info');
        renderPanel();
        return true;
    });
}


// ===== MODULE: ui-editor.js =====
/* ============================================================
 * 弹层：渠道编辑器 / 文本导入导出 / 密钥管理
 * ============================================================ */

let openModals = [];

function openModal(inner, options) {
    const opts = options || {};
    const mask = el('div', { class: 'stam-modal-mask' });
    const modal = el('div', { class: 'stam-modal' }, inner);
    mask.appendChild(modal);
    mask.addEventListener('mousedown', function (e) {
        if (e.target === mask && opts.dismissable !== false) closeModal(mask);
    });
    hostDoc().body.appendChild(mask);
    openModals.push(mask);

    // Esc 关闭
    function onKey(e) {
        if (e.key === 'Escape') {
            closeModal(mask);
            hostDoc().removeEventListener('keydown', onKey);
        }
    }
    hostDoc().addEventListener('keydown', onKey);
    mask.__onKey = onKey;
    return mask;
}

function closeModal(mask) {
    const target = mask || openModals[openModals.length - 1];
    if (!target) return;
    if (target.__onKey) hostDoc().removeEventListener('keydown', target.__onKey);
    if (target.parentNode) target.parentNode.removeChild(target);
    openModals = openModals.filter(function (m) { return m !== target; });
}

function modalHead(title, onClose) {
    return el('div', { class: 'stam-modal-head' }, [
        el('h4', { text: title }),
        el('div', { class: 'stam-spacer' }),
        el('button', { class: 'stam-btn stam-sm stam-ghost', text: '关闭', onclick: onClose || function () { closeModal(); } }),
    ]);
}

/* ---------------- 渠道编辑器 ---------------- */

function openChannelEditor(channel) {
    const isNew = !channel;
    const draft = channel ? deepClone(channel) : createChannel('custom');
    if (!draft) return;

    const body = el('div', { class: 'stam-col', style: { gap: '10px' } });
    const mask = openModal([], { dismissable: false });
    const modal = mask.querySelector('.stam-modal');

    function close() { closeModal(mask); }

    function redraw() {
        modal.textContent = '';
        modal.appendChild(modalHead(isNew ? '新建渠道' : '编辑渠道：' + draft.name, close));
        const inner = el('div', { class: 'stam-col', style: { gap: '10px' } });

        // 基本
        inner.appendChild(el('div', { class: 'stam-grid2' }, [
            field('渠道名称', textInput(draft.name, '例如：中转 A / 官方 Claude', function (v) {
                draft.name = v;
            })),
            field('供应商', providerSelect(draft.provider, function (key) {
                draft.provider = key;
                const p = PROVIDER_MAP[key];
                draft.keyMode = p && p.proxy ? 'proxy' : 'secret';
                if (p && p.hint) toast(p.hint, 'info');
                redraw();
            })),
        ]));

        const provider = PROVIDER_MAP[draft.provider];

        // 地址
        if (provider && (provider.url || provider.proxy)) {
            const needUrl = provider.url || (provider.keyMode !== 'secret');
            inner.appendChild(field(
                provider.url ? provider.url.label : '反代地址（可选）',
                el('input', {
                    class: 'stam-input',
                    placeholder: (provider.url && provider.url.placeholder) || 'https://your-proxy.example.com/v1',
                    value: draft.baseUrl || '',
                    oninput: function (e) { draft.baseUrl = e.target.value.trim(); },
                }),
            ));
            if (provider.key === 'custom') {
                inner.appendChild(el('div', { class: 'stam-tiny', text: '自定义源：地址填到酒馆的「自定义端点」，密钥必须保存到酒馆服务端（下方「服务端密钥」）。' }));
            }
        }

        // 模型
        inner.appendChild(field('模型', modelPicker(draft, redraw)));

        // 密钥
        inner.appendChild(keySection(draft, redraw));

        // 高级
        inner.appendChild(el('div', { class: 'stam-card' }, [
            el('div', { class: 'stam-row', style: { justifyContent: 'space-between' } }, [
                el('b', { text: '优先级与高级参数' }),
                el('button', {
                    class: 'stam-btn stam-sm stam-ghost',
                    text: draft.__advOpen ? '收起' : '展开',
                    onclick: function () { draft.__advOpen = !draft.__advOpen; redraw(); },
                }),
            ]),
            draft.__advOpen ? el('div', { class: 'stam-col', style: { gap: '6px' } }, [
                field('优先级（数字越大越优先被选中）', el('input', {
                    class: 'stam-input', type: 'number', value: String(draft.priority || 0),
                    oninput: function (e) { draft.priority = Number(e.target.value) || 0; },
                })),
                field('额外请求字段（JSON，可留空）', el('textarea', {
                    class: 'stam-textarea',
                    placeholder: '{ "vertexai_region": "us-central1" }',
                    value: (function () {
                        try { return Object.keys(draft.extra || {}).length ? JSON.stringify(draft.extra, null, 2) : ''; } catch (e) { return ''; }
                    })(),
                    oninput: function (e) { draft.__extraText = e.target.value; },
                })),
                el('div', { class: 'stam-tiny', text: '这里的字段会被写进酒馆原生设置，也会随故障转移一起切换。' }),
            ]) : null,
        ]));

        inner.appendChild(el('div', { class: 'stam-row', style: { justifyContent: 'space-between' } }, [
            el('div', { class: 'stam-row' }, [
                el('button', {
                    class: 'stam-btn stam-sm',
                    text: '测试连接',
                    onclick: async function (ev) {
                        const btn = ev.currentTarget;
                        btn.disabled = true;
                        btn.textContent = '测试中...';
                        try {
                            commitDraft();
                            const res = await probeChannel(draft, resolveActiveKey(draft));
                            if (res.ok) {
                                toast('连接成功（' + fmtMs(res.latency) + '）' + (res.models.length ? '，' + res.models.length + ' 个模型' : ''), 'success');
                                if (res.models.length) {
                                    draft.models = res.models;
                                    draft.modelsAt = Date.now();
                                    if (!draft.model) draft.model = res.models[0];
                                    redraw();
                                }
                            } else {
                                toast('连接失败：' + res.error, 'error');
                            }
                        } finally {
                            btn.disabled = false;
                            btn.textContent = '测试连接';
                        }
                    },
                }),
                el('button', {
                    class: 'stam-btn stam-sm',
                    text: '测试消息',
                    title: '真正发一条极短消息，验证模型可用',
                    onclick: async function (ev) {
                        const btn = ev.currentTarget;
                        btn.disabled = true;
                        btn.textContent = '发送中...';
                        try {
                            commitDraft();
                            const res = await testMessage(draft, resolveActiveKey(draft));
                            toast(res.ok ? '模型可用，返回：' + (res.text || '(空)') : '失败：' + res.error, res.ok ? 'success' : 'error');
                        } finally {
                            btn.disabled = false;
                            btn.textContent = '测试消息';
                        }
                    },
                }),
            ]),
            el('div', { class: 'stam-row' }, [
                !isNew ? el('button', {
                    class: 'stam-btn stam-sm stam-danger',
                    text: '删除渠道',
                    onclick: function () {
                        openConfirm('删除渠道「' + draft.name + '」？', function () {
                            removeChannel(draft.id);
                            close();
                            renderPanel();
                            toast('已删除', 'success');
                        });
                    },
                }) : null,
                el('button', {
                    class: 'stam-btn stam-primary',
                    text: isNew ? '创建' : '保存',
                    onclick: function () {
                        commitDraft();
                        if (!draft.name) draft.name = (PROVIDER_MAP[draft.provider] || {}).label || '未命名渠道';
                        const saved = upsertChannel(draft);
                        if (saved && (isNew || getState().activeChannelId === saved.id)) {
                            applyChannel(saved);
                            setActiveChannel(saved.id);
                        }
                        close();
                        renderPanel();
                        toast(isNew ? '渠道已创建并启用' : '已保存', 'success');
                    },
                }),
            ]),
        ]));

        modal.appendChild(inner);
    }

    function commitDraft() {
        if (draft.__extraText !== undefined) {
            const text = String(draft.__extraText || '').trim();
            if (!text) draft.extra = {};
            else {
                try {
                    draft.extra = JSON.parse(text);
                } catch (e) {
                    toast('额外字段不是合法 JSON，已忽略', 'warning');
                }
            }
            delete draft.__extraText;
        }
        delete draft.__advOpen;
    }

    redraw();
}

function textInput(value, placeholder, onChange) {
    return el('input', {
        class: 'stam-input',
        value: value || '',
        placeholder: placeholder || '',
        oninput: function (e) { onChange(e.target.value); },
    });
}

function providerSelect(current, onChange) {
    const groups = {};
    for (const p of PROVIDERS) {
        (groups[p.group] || (groups[p.group] = [])).push(p);
    }
    const select = el('select', { class: 'stam-select' });
    for (const groupName of Object.keys(groups)) {
        const og = el('optgroup', { label: groupName });
        for (const p of groups[groupName]) {
            og.appendChild(el('option', { value: p.key, text: p.label, selected: p.key === current }));
        }
        select.appendChild(og);
    }
    select.value = current;
    select.addEventListener('change', function () { onChange(select.value); });
    return select;
}

function modelPicker(draft, redraw) {
    const wrap = el('div', { class: 'stam-col', style: { gap: '6px' } });
    const listId = 'stam-models-' + draft.id;

    const input = el('input', {
        class: 'stam-input',
        value: draft.model || '',
        placeholder: '手动输入模型名，或点「拉取模型」',
        list: listId,
        oninput: function (e) { draft.model = e.target.value.trim(); },
    });
    const datalist = el('datalist', { id: listId });
    for (const m of (draft.models || [])) datalist.appendChild(el('option', { value: m }));

    wrap.appendChild(input);
    wrap.appendChild(datalist);
    wrap.appendChild(el('div', { class: 'stam-row' }, [
        el('button', {
            class: 'stam-btn stam-sm',
            text: '拉取模型',
            onclick: async function (ev) {
                const btn = ev.currentTarget;
                btn.disabled = true;
                btn.textContent = '拉取中...';
                try {
                    const res = await probeChannel(draft, resolveActiveKey(draft));
                    if (!res.ok) {
                        toast('拉取失败：' + res.error, 'error');
                        return;
                    }
                    if (!res.models.length) {
                        toast('该供应商不返回模型列表，请手动填写（可参考供应商文档）', 'warning');
                        return;
                    }
                    draft.models = res.models;
                    draft.modelsAt = Date.now();
                    if (!draft.model) draft.model = res.models[0];
                    toast('已获取 ' + res.models.length + ' 个模型', 'success');
                    redraw();
                } finally {
                    btn.disabled = false;
                    btn.textContent = '拉取模型';
                }
            },
        }),
        el('span', { class: 'stam-tiny', text: draft.models && draft.models.length ? ('已缓存 ' + draft.models.length + ' 个 · ' + fmtAgo(draft.modelsAt)) : '还没有缓存模型列表' }),
    ]));
    return wrap;
}

function keySection(draft, redraw) {
    const provider = PROVIDER_MAP[draft.provider];
    const card = el('div', { class: 'stam-card' });
    card.appendChild(el('div', { class: 'stam-row' }, [
        el('b', { text: '密钥池' }),
        el('div', { class: 'stam-spacer' }),
        el('span', { class: 'stam-chip', text: draft.keyMode === 'proxy' ? '本地存储' : '酒馆服务端' }),
    ]));

    if (!provider) return card;

    if (provider.key === 'custom' || !provider.proxy) {
        draft.keyMode = 'secret';
    }

    if (provider.proxy) {
        card.appendChild(el('div', { class: 'stam-row' }, [
            el('button', {
                class: 'stam-btn stam-sm' + (draft.keyMode !== 'proxy' ? ' stam-primary' : ''),
                text: '服务端密钥（推荐）',
                title: '密钥保存在酒馆服务端 secrets.json，与原生「管理 API 密钥」共用',
                onclick: function () { draft.keyMode = 'secret'; redraw(); },
            }),
            el('button', {
                class: 'stam-btn stam-sm' + (draft.keyMode === 'proxy' ? ' stam-primary' : ''),
                text: '本地代理密码',
                title: '密钥作为代理密码随请求发送，适合「官方供应商 + 自建反代」的玩法',
                onclick: function () { draft.keyMode = 'proxy'; redraw(); },
            }),
        ]));
    }

    if (draft.keyMode === 'proxy') {
        card.appendChild(el('div', { class: 'stam-muted', text: '密钥以「代理密码」的方式随请求发送，支持任意第三方地址；密钥保存在本机浏览器里。' }));
        card.appendChild(proxyKeyList(draft, redraw));
    } else {
        card.appendChild(el('div', { class: 'stam-muted', text: '密钥保存在酒馆服务端（secrets.json），与原生「管理 API 密钥」是同一份数据，不会出现在浏览器里。' }));
        if (provider.proxy) {
            card.appendChild(el('div', { class: 'stam-tiny', text: '注意：服务端密钥模式下不经过反代地址 —— 酒馆会用「代理密码」覆盖服务端密钥，所以上面的地址会被忽略。' }));
        }
        card.appendChild(secretKeyList(draft, redraw));
    }
    return card;
}

function proxyKeyList(draft, redraw) {
    const wrap = el('div', { class: 'stam-col', style: { gap: '6px' } });
    if (!draft.keys.length) {
        wrap.appendChild(el('div', { class: 'stam-tiny', text: '还没有密钥。可以在下面粘贴多个，每行一个。' }));
    }
    for (const key of draft.keys) {
        wrap.appendChild(el('div', { class: 'stam-key' }, [
            el('div', {
                class: 'stam-switch' + (key.enabled !== false ? ' stam-on' : ''),
                onclick: function () {
                    key.enabled = key.enabled === false;
                    redraw();
                },
            }),
            el('div', { class: 'stam-col', style: { minWidth: '0' } }, [
                el('div', { text: key.label || maskKeyLocal(key.value), style: { fontSize: '.88em' } }),
                el('div', { class: 'stam-tiny', text: maskKeyLocal(key.value) + (key.cooldownUntil > Date.now() ? ' · 冷却中' : '') }),
            ]),
            el('button', {
                class: 'stam-btn stam-sm stam-ghost',
                text: '删除',
                onclick: function () {
                    draft.keys = draft.keys.filter(function (k) { return k.id !== key.id; });
                    redraw();
                },
            }),
        ]));
    }

    const labelInput = el('input', { class: 'stam-input', placeholder: '备注（可空），例如：号池 1 号' });
    const valueInput = el('textarea', {
        class: 'stam-textarea',
        placeholder: '粘贴密钥，每行一个（sk-xxx）',
        style: { minHeight: '54px' },
    });
    wrap.appendChild(el('div', { class: 'stam-col', style: { gap: '4px' } }, [
        labelInput,
        valueInput,
        el('button', {
            class: 'stam-btn stam-sm stam-primary',
            text: '添加密钥',
            onclick: function () {
                const lines = String(valueInput.value || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
                if (!lines.length) { toast('请先粘贴密钥', 'warning'); return; }
                for (const line of lines) {
                    draft.keys.push({
                        id: shortId('k'),
                        label: labelInput.value || '',
                        value: line,
                        enabled: true,
                        failCount: 0,
                        cooldownUntil: 0,
                    });
                }
                valueInput.value = '';
                labelInput.value = '';
                toast('已添加 ' + lines.length + ' 个密钥（保存后生效）', 'success');
                redraw();
            },
        }),
    ]));
    return wrap;
}

function maskKeyLocal(value) {
    const s = String(value || '');
    if (!s) return '（空）';
    if (s.length <= 10) return '已设置';
    return s.slice(0, 6) + '…' + s.slice(-4);
}

function secretKeyList(draft, redraw) {
    const provider = PROVIDER_MAP[draft.provider];
    const wrap = el('div', { class: 'stam-col', style: { gap: '6px' } });
    const listHost = el('div', { class: 'stam-col', style: { gap: '6px' } }, [
        el('div', { class: 'stam-tiny', text: '读取中...' }),
    ]);
    wrap.appendChild(listHost);

    const valueInput = el('input', {
        class: 'stam-input',
        type: 'password',
        placeholder: '粘贴新的 ' + (provider ? provider.label : '') + ' 密钥，回车保存',
        autocomplete: 'off',
    });
    const labelInput = el('input', { class: 'stam-input', placeholder: '备注（可空），例如：主号 / 备用' });
    const addBtn = el('button', {
        class: 'stam-btn stam-sm stam-primary',
        text: '添加到服务端',
        onclick: async function () {
            const value = String(valueInput.value || '').trim();
            if (!value) { toast('请先填写密钥', 'warning'); return; }
            addBtn.disabled = true;
            const id = await addSecret(provider.secret, value, String(labelInput.value || '').trim());
            addBtn.disabled = false;
            if (!id) {
                toast('保存失败（服务端拒绝）', 'error');
                return;
            }
            valueInput.value = '';
            labelInput.value = '';
            toast('已保存到酒馆服务端', 'success');
            refreshSecretList();
        },
    });
    wrap.appendChild(el('div', { class: 'stam-col', style: { gap: '4px' } }, [labelInput, valueInput, addBtn]));

    async function refreshSecretList() {
        listHost.textContent = '';
        if (!provider || !provider.secret) {
            listHost.appendChild(el('div', { class: 'stam-tiny', text: '该供应商不支持服务端密钥。' }));
            return;
        }
        const list = await listSecrets(provider.secret);
        if (!list) {
            listHost.appendChild(el('div', { class: 'stam-tiny', text: '读取失败，请检查酒馆是否正常运行。' }));
            return;
        }
        if (!list.length) {
            listHost.appendChild(el('div', { class: 'stam-tiny', text: '服务端还没有保存任何密钥。' }));
            return;
        }
        for (const item of list) {
            listHost.appendChild(el('div', { class: 'stam-key' + (item.active ? '' : ' stam-dead') }, [
                el('div', { class: 'stam-dot ' + (item.active ? 'stam-ok' : 'stam-idle'), title: item.active ? '当前激活' : '未激活' }),
                el('div', { class: 'stam-col', style: { minWidth: '0' } }, [
                    el('div', { text: (item.label || '未命名') + (item.active ? '（当前使用）' : ''), style: { fontSize: '.88em' } }),
                    el('div', { class: 'stam-tiny', text: String(item.value || '') }),
                ]),
                el('div', { class: 'stam-row stam-tight' }, [
                    !item.active ? el('button', {
                        class: 'stam-btn stam-sm',
                        text: '启用',
                        onclick: async function () {
                            const ok = await activateSecret(provider.secret, item.id);
                            toast(ok ? '已切换激活密钥' : '切换失败', ok ? 'success' : 'error');
                            refreshSecretList();
                        },
                    }) : null,
                    el('button', {
                        class: 'stam-btn stam-sm stam-ghost',
                        text: '删除',
                        onclick: function () {
                            openConfirm('删除这个服务端密钥？', async function () {
                                const ok = await removeSecret(provider.secret, item.id);
                                toast(ok ? '已删除' : '删除失败', ok ? 'success' : 'error');
                                refreshSecretList();
                            });
                        },
                    }),
                ]),
            ]));
        }
    }

    refreshSecretList();
    return wrap;
}

/* ---------------- 通用对话框 ---------------- */

function openConfirm(message, onYes) {
    const mask = openModal([
        el('div', { class: 'stam-modal-head' }, [el('h4', { text: '请确认' })]),
        el('div', { class: 'stam-muted', text: message }),
        el('div', { class: 'stam-modal-foot' }, [
            el('button', { class: 'stam-btn', text: '取消', onclick: function () { closeModal(mask); } }),
            el('button', {
                class: 'stam-btn stam-primary', text: '确定',
                onclick: function () {
                    closeModal(mask);
                    if (typeof onYes === 'function') onYes();
                },
            }),
        ]),
    ]);
}

function openTextDialog(title, text, onConfirm) {
    const area = el('textarea', {
        class: 'stam-textarea',
        style: { minHeight: '180px' },
        value: text || '',
        readonly: !onConfirm,
    });
    const mask = openModal([
        el('div', { class: 'stam-modal-head' }, [
            el('h4', { text: title }),
            el('div', { class: 'stam-spacer' }),
            onConfirm ? el('button', {
                class: 'stam-btn stam-sm', text: '从剪贴板粘贴',
                onclick: async function () {
                    try {
                        const txt = await navigator.clipboard.readText();
                        if (txt) area.value = txt;
                    } catch (e) {
                        toast('读取剪贴板被浏览器拒绝，请手动粘贴', 'warning');
                    }
                },
            }) : null,
        ]),
        area,
        el('div', { class: 'stam-modal-foot' }, [
            el('button', { class: 'stam-btn', text: '关闭', onclick: function () { closeModal(mask); } }),
            onConfirm ? el('button', {
                class: 'stam-btn stam-primary', text: '导入',
                onclick: function () {
                    const ok = onConfirm(area.value);
                    if (ok !== false) closeModal(mask);
                },
            }) : null,
        ]),
    ]);
    setTimeout(function () {
        try { area.focus(); area.select(); } catch (e) { }
    }, 30);
}


// ===== MODULE: index.js =====
/* ============================================================
 * 启动与对外接口
 * ============================================================ */

let bootObserver = null;
let wandMenuNode = null;
let isBooting = false;

function boot() {
    if (isBooting) return;
    isBooting = true;

    injectStyles();
    installFetchHook();

    waitFor(function () { return !!nativeApiRoot(); }, 30000, 150).then(function (ok) {
        if (!ok) {
            console.error('[ST-API] 等待酒馆 API 面板超时，插件未启用');
            isBooting = false;
            return;
        }
        try {
            mountPanel();
            ensureActiveChannelApplied();
            watchPanelExists();
            addWandMenuItem();
        } catch (e) {
            console.error('[ST-API] 挂载面板时出错', e);
        }
        exposeAPI();
        isBooting = false;
        addLog('API 管理器已启动（构建 ' + BUILD_HASH + '）', 'info');
    });
}

/** 启动时把当前渠道写回原生设置，保证刷新后状态一致 */
function ensureActiveChannelApplied() {
    const settings = getState().settings;
    if (settings.autoApply === false) return;
    const ch = getActiveChannel();
    if (!ch) return;
    if (nativeMatches(ch)) return;
    applyChannel(ch);
}

/** 原生面板被酒馆重绘时重新挂载 */
function watchPanelExists() {
    if (bootObserver) return;
    const root = nativeApiRoot();
    if (!root) return;
    const Observer = hostWin().MutationObserver;
    if (!Observer) return;
    let scheduled = false;
    const raf = hostWin().requestAnimationFrame || function (fn) { setTimeout(fn, 16); };
    bootObserver = new Observer(function () {
        if (scheduled) return;
        scheduled = true;
        raf(function () {
            scheduled = false;
            if (!uiState.mounted) return;
            if (!$('#' + APP.PANEL_ID) && nativeApiRoot()) renderPanel();
        });
    });
    try {
        bootObserver.observe(root, { childList: true });
    } catch (e) { }
}

/** 在魔棒扩展菜单里加一个入口 */
function addWandMenuItem() {
    const doc = hostDoc();
    const menu = doc.getElementById('extensionsMenu');
    if (!menu || wandMenuNode) return;
    wandMenuNode = el('div', {
        class: 'list-group-item flex-container flexGap5 interactable',
        tabindex: '0',
        title: '打开 API 管理器',
        onclick: function () {
            const toggle = doc.querySelector('#sys-settings-button .drawer-toggle');
            if (toggle) toggle.click();
            setTimeout(function () {
                const panel = $('#' + APP.PANEL_ID);
                if (panel && panel.scrollIntoView) {
                    try { panel.scrollIntoView({ block: 'start' }); } catch (e) { }
                }
                notifyUI('open');
            }, 260);
        },
    }, [
        el('div', { class: 'fa-solid fa-plug fa-fw extensionsMenuExtensionButton' }),
        el('span', { text: 'API 管理器' }),
    ]);
    menu.appendChild(wandMenuNode);
}

/* ---------------- 事件广播 ---------------- */

function emitHostEvent(name, detail) {
    try {
        const Ctor = hostWin().CustomEvent;
        if (!Ctor) return;
        hostDoc().dispatchEvent(new Ctor('stam:' + name, { detail: detail }));
    } catch (e) { }
}

/* ---------------- 对外接口 ---------------- */

function exposeAPI() {
    const win = hostWin();
    const api = {
        version: APP.version,
        build: typeof BUILD_HASH === 'string' ? BUILD_HASH : '',

        getState: function () { return deepClone(getState()); },
        getChannels: function () { return deepClone(getChannels()); },
        getActiveChannel: function () { return deepClone(getActiveChannel()); },
        getNativeConfig: function () { return readNativeSnapshot(); },
        stats: function () { return deepClone(getState().stats); },

        switchChannel: function (id) {
            const ch = getChannel(id) || getChannels().find(function (c) { return c.name === id; });
            if (!ch) return { ok: false, error: '渠道不存在' };
            switchToChannel(ch);
            return { ok: true, channel: deepClone(ch) };
        },
        createChannel: function (providerKey) { return createChannel(providerKey); },
        saveChannel: function (channel) { return upsertChannel(channel); },
        removeChannel: function (id) { removeChannel(id); renderPanel(); },
        openEditor: function (id) { openChannelEditor(id ? getChannel(id) : null); },

        probe: function (id) {
            const ch = getChannel(id) || getActiveChannel();
            if (!ch) return Promise.resolve({ ok: false, error: '没有渠道' });
            return probeChannel(ch, resolveActiveKey(ch)).then(function (r) {
                applyProbeResult(ch, r);
                renderPanel();
                return r;
            });
        },
        testMessage: function (id) {
            const ch = getChannel(id) || getActiveChannel();
            if (!ch) return Promise.resolve({ ok: false, error: '没有渠道' });
            return testMessage(ch, resolveActiveKey(ch));
        },

        listSecrets: function (providerKey) {
            const p = PROVIDER_MAP[providerKey];
            return p && p.secret ? listSecrets(p.secret) : Promise.resolve([]);
        },
        addSecret: function (providerKey, value, label) {
            const p = PROVIDER_MAP[providerKey];
            return p && p.secret ? addSecret(p.secret, value, label) : Promise.resolve(null);
        },

        exportConfig: exportConfig,
        importConfig: importConfig,
        resetStats: function () {
            const s = getState();
            s.stats = deepClone(DEFAULT_STATE.stats);
            saveState(true);
            renderPanel();
        },

        openPanel: function () {
            const toggle = hostDoc().querySelector('#sys-settings-button .drawer-toggle');
            if (toggle) toggle.click();
            setTimeout(function () { mountPanel(); }, 220);
        },
        refresh: function () { refreshCtx(); renderPanel(); },

        native: {
            get settings() { return chatSettings(); },
            get context() { return ctx(); },
            headers: apiHeaders,
            applyChannel: applyChannel,
        },

        // 应急出口（界面上没有入口，只在控制台用）
        revealNative: function () { return revealNativeSettings(); },
        remount: function () { mountPanel(); return true; },

        on: function (name, handler) {
            const fn = function (e) { handler(e.detail); };
            hostDoc().addEventListener('stam:' + name, fn);
            return function () { hostDoc().removeEventListener('stam:' + name, fn); };
        },
    };
    win.STAPIManager = api;
    try { window.STAPIManager = api; } catch (e) { }
}

/* ---------------- 清理 ---------------- */

function cleanup() {
    try { uninstallFetchHook(); } catch (e) { }
    try { if (bootObserver) bootObserver.disconnect(); } catch (e) { }
    bootObserver = null;
    try { unmountPanel(); } catch (e) { }
    try {
        while (openModals.length) closeModal(openModals[0]);
    } catch (e) { }
    try {
        if (wandMenuNode && wandMenuNode.parentNode) wandMenuNode.parentNode.removeChild(wandMenuNode);
    } catch (e) { }
    wandMenuNode = null;
    try {
        const style = hostDoc().getElementById(APP.STYLE_ID);
        if (style && style.parentNode) style.parentNode.removeChild(style);
    } catch (e) { }
    uiState.mounted = false;
    isBooting = false;
}

/* ---------------- 入口 ---------------- */

(function main() {
    const win = hostWin();
    if (typeof win[APP.SYM_RUNTIME] === 'function') {
        try { win[APP.SYM_RUNTIME](); } catch (e) { console.warn('[ST-API] 清理旧实例失败', e); }
    }
    win[APP.SYM_RUNTIME] = cleanup;

    if (hostDoc().readyState === 'loading') {
        hostDoc().addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    try {
        hostWin().addEventListener('pagehide', flushState);
        hostWin().addEventListener('beforeunload', flushState);
    } catch (e) { }

    console.log('%c[ST-API] API 管理器 %s 已加载', 'color:#6aa9ff', APP.version);
})();


})();
