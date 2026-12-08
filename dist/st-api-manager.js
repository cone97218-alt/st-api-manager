/* ST API Manager | build 86311537d1 | 2026-12-08T06:21:41.911Z */
(function () {
'use strict';
const BUILD_HASH = "86311537d1";
const BUILD_TIME = "2026-12-08T06:21:41.911Z";
// ===== MODULE: constants.js =====
/* ============================================================
 * 常量与供应商元数据
 * 所有数据都来自 SillyTavern 1.19.1 源码（openai.js / secrets.js）
 * ============================================================ */

const APP = {
    id: 'st-api-manager',
    name: 'API 管理器',
    short: 'API',
    version: '1.1.2',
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
        key: 'custom', label: '自定义', group: '通用',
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
        key: 'claude', label: 'Claude', group: '官方',
        secret: 'api_key_claude', modelField: 'claude_model', modelSelect: '#model_claude_select',
        url: null, proxy: true, probe: false,
        hint: '官方接口不支持自动列模型，测试需发一条真实消息',
    },
    {
        key: 'makersuite', label: 'Gemini', group: '官方',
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
        key: 'xai', label: 'xAI', group: '官方',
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
        key: 'siliconflow', label: 'SiliconFlow', group: '第三方',
        secret: 'api_key_siliconflow', modelField: 'siliconflow_model', modelSelect: '#model_siliconflow_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'moonshot', label: 'Moonshot', group: '第三方',
        secret: 'api_key_moonshot', modelField: 'moonshot_model', modelSelect: '#model_moonshot_select',
        url: null, proxy: true, probe: true,
    },
    {
        key: 'zai', label: 'Z.AI', group: '第三方',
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
    version: 3,
    channels: [],
    activeChannelId: '',
    settings: {
        uiEnabled: true,      // 界面优化：开=接管，关=还原原生
        statsEnabled: true,   // 只读用量统计
        autoApply: true,      // 启动时把当前渠道写回原生设置
    },
    stats: {
        days: {},        // 'YYYY-MM-DD' -> { requests, prompt, completion, cost, byModel: {}, byChannel: {} }
        recent: [],      // 最近请求环形缓冲
        totals: { requests: 0, prompt: 0, completion: 0, cost: 0 },
    },
    prices: {},          // 用户自定义模型价格 { modelSubstring: {in,out} }
    logs: [],            // 面板内操作日志（最多 60 条）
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
    // 只接受已知设置项，避免旧版本的键残留
    const settings = {};
    for (const key of Object.keys(base.settings)) {
        settings[key] = raw.settings && raw.settings[key] !== undefined ? raw.settings[key] : base.settings[key];
    }
    out.settings = settings;
    // v3 迁移：旧版本可能把「界面优化」关掉且界面上没有回路，这里强制重新接管一次
    if ((Number(raw.version) || 0) < 3) settings.uiEnabled = true;
    out.stats = Object.assign(base.stats, raw.stats || {});
    out.prices = Object.assign({}, raw.prices || {});
    out.channels = Array.isArray(raw.channels) ? raw.channels.map(normalizeChannel).filter(Boolean) : [];
    out.logs = Array.isArray(raw.logs) ? raw.logs.slice(0, 60) : [];
    out.activeChannelId = typeof raw.activeChannelId === 'string' ? raw.activeChannelId : '';
    out.version = base.version;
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
    // 故障转移已暂停（与其它扩展功能重叠，后续合并），保留占位避免调用方报错
}

function markChannelCooldown(channelId, reason) {
    const ch = getChannel(channelId);
    if (!ch) return;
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
    if (s.logs.length > 60) s.logs.length = 60;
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
 * 原生适配层
 * 1) 把渠道写进 ST 自己的 oai_settings —— 其它插件读到的仍是原生配置
 * 2) 接管界面时，把原生设置区的所有兄弟节点隐藏（节点保留，原生代码仍可用）
 * ============================================================ */

const NATIVE_LOCK_CLASS = 'stam-native-hidden';

function nativeApiRoot() {
    return $('#rm_api_block');
}

/** 原生设置区的所有子节点（排除我们自己的面板） */
function nativeChildren() {
    const root = nativeApiRoot();
    if (!root) return [];
    return Array.prototype.slice.call(root.children).filter(function (node) {
        return node.id !== APP.PANEL_ID;
    });
}

/** 隐藏原生设置区；面板不在页面上时自动还原，避免用户失去入口 */
function hideNativeSettings() {
    const root = nativeApiRoot();
    if (!root) return;
    const mounted = !!root.querySelector('#' + APP.PANEL_ID);
    const nodes = nativeChildren();
    for (let i = 0; i < nodes.length; i++) {
        nodes[i].classList.toggle(NATIVE_LOCK_CLASS, mounted);
    }
}

/** 还原原生界面（控制台应急出口） */
function revealNativeSettings() {
    const nodes = nativeChildren();
    for (let i = 0; i < nodes.length; i++) nodes[i].classList.remove(NATIVE_LOCK_CLASS);
    return true;
}

/** 确保酒馆处于「聊天补全」模式 */
function ensureChatCompletionMode() {
    const select = $('#main_api');
    if (!select || select.value === 'openai') return true;
    select.value = 'openai';
    triggerNativeChange('#main_api');
    return true;
}

/** 触发原生控件 change，让 ST 自己的联动逻辑跑起来 */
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

/** 把原生控件同步成我们写入的值（不触发 change，避免副作用） */
function syncNativeDom(channel) {
    const provider = PROVIDER_MAP[channel.provider];
    if (!provider) return;
    const s = chatSettings();
    try {
        const source = $('#chat_completion_source');
        if (source && source.value !== channel.provider) source.value = channel.provider;
        if (provider.modelSelect && channel.model) {
            const model = $(provider.modelSelect);
            if (model) model.value = channel.model;
        }
        if (!s) return;
        const proxy = $('#openai_reverse_proxy');
        if (proxy) proxy.value = s.reverse_proxy || '';
        const custom = $('#custom_api_url_text');
        if (custom) custom.value = s.custom_url || '';
        const password = $('#openai_proxy_access_key');
        if (password) password.value = s.proxy_password || '';
    } catch (e) {
        console.warn('[ST-API] 同步原生控件失败', e);
    }
}

/**
 * 应用渠道到酒馆原生设置。
 * @returns {{ok:boolean, error?:string}}
 */
function applyChannel(channel) {
    if (!channel) return { ok: false, error: '渠道不存在' };
    const provider = PROVIDER_MAP[channel.provider];
    if (!provider) return { ok: false, error: '未知供应商' };
    const s = chatSettings();
    if (!s) return { ok: false, error: '酒馆设置尚未就绪' };

    ensureChatCompletionMode();
    const key = resolveActiveKey(channel);
    const prevSource = s.chat_completion_source;

    s.chat_completion_source = channel.provider;
    if (channel.model) s[provider.modelField] = channel.model;

    if (provider.url) s[provider.url.field] = channel.baseUrl || '';
    if (provider.key === 'custom' && channel.baseUrl) s.custom_url = channel.baseUrl;

    if (provider.proxy && channel.keyMode === 'proxy') {
        s.reverse_proxy = channel.baseUrl || '';
        s.proxy_password = (key && key.value) || '';
    } else if (provider.proxy) {
        // 服务端密钥模式下，酒馆会用「代理密码」覆盖服务端密钥，因此必须清空
        s.reverse_proxy = '';
        s.proxy_password = '';
    }

    if (channel.extra && typeof channel.extra === 'object') {
        for (const field of Object.keys(channel.extra)) {
            if (field !== 'chat_completion_source') s[field] = channel.extra[field];
        }
    }

    try {
        const c = ctx();
        if (c && typeof c.saveSettingsDebounced === 'function') c.saveSettingsDebounced();
    } catch (e) { }

    syncNativeDom(channel);
    if (prevSource !== channel.provider) triggerNativeChange('#chat_completion_source');
    return { ok: true };
}

/** 当前原生配置快照 */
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

/** 原生配置是否与某个渠道一致 */
function nativeMatches(channel) {
    const snap = readNativeSnapshot();
    if (!snap || !channel) return false;
    if (snap.provider !== channel.provider) return false;
    const provider = PROVIDER_MAP[channel.provider];
    if (provider && channel.model && snap.model !== channel.model) return false;
    if (channel.baseUrl && snap.baseUrl && trimUrl(snap.baseUrl) !== trimUrl(channel.baseUrl)) return false;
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


// ===== MODULE: meter.js =====
/* ============================================================
 * 只读用量统计
 * 仅旁路读取生成响应里的 usage，不修改请求、不重试、不改变响应内容。
 * （故障转移/密钥轮换已暂停：与另一个扩展功能重叠，后续合并）
 * ============================================================ */

const GEN_URL = '/api/backends/chat-completions/generate';
const meterState = { installed: false };

function installMeter() {
    const win = hostWin();
    if (meterState.installed || win[APP.SYM_FETCH]) return;
    const original = win.fetch;
    win[APP.SYM_FETCH] = original;
    meterState.installed = true;

    win.fetch = function (input, init) {
        const promise = original.apply(this, arguments);
        try {
            if (!getState().settings.statsEnabled) return promise;
            const url = typeof input === 'string' ? input : (input && input.url) || '';
            if (url.indexOf(GEN_URL) === -1 || !init || typeof init.body !== 'string') return promise;
            return promise.then(function (response) {
                try {
                    return meterResponse(response, init.body) || response;
                } catch (e) {
                    return response;
                }
            });
        } catch (e) {
            return promise;
        }
    };
}

function uninstallMeter() {
    const win = hostWin();
    const original = win[APP.SYM_FETCH];
    if (original) {
        win.fetch = original;
        try { delete win[APP.SYM_FETCH]; } catch (e) { }
    }
    meterState.installed = false;
}

function meterResponse(response, rawBody) {
    if (!response || !response.ok) return;
    let body;
    try {
        body = JSON.parse(rawBody);
    } catch (e) {
        return;
    }

    const meta = {
        model: body.model || '',
        channelId: (getActiveChannel() || {}).id || '',
        channelName: (getActiveChannel() || {}).name || '',
        promptGuess: estimateTokens(collectPromptText(body)),
    };

    if (body.stream === true) {
        if (!response.body || typeof response.body.tee !== 'function') return;
        let pair;
        try {
            pair = response.body.tee();
        } catch (e) {
            return;
        }
        meterStream(pair[1], meta).catch(function () { });
        try {
            // 把内容原样交还调用方，只替换 body 的可读流
            return new Response(pair[0], {
                status: response.status,
                statusText: response.statusText,
                headers: response.headers,
            });
        } catch (e) {
            return;
        }
    }

    response.clone().json().then(function (data) {
        const usage = extractUsage(data) || {
            prompt: meta.promptGuess,
            completion: estimateTokens(collectCompletionText(data)),
        };
        finishUsage(meta, usage);
    }).catch(function () { });
}

async function meterStream(stream, meta) {
    const reader = stream.getReader();
    const Decoder = hostWin().TextDecoder || TextDecoder;
    const decoder = new Decoder();
    let buffer = '';
    let text = '';
    let usage = null;

    try {
        while (true) {
            const chunk = await reader.read();
            if (chunk.done) break;
            buffer += decoder.decode(chunk.value, { stream: true });
            let index;
            while ((index = buffer.indexOf('\n')) !== -1) {
                const line = buffer.slice(0, index).trim();
                buffer = buffer.slice(index + 1);
                if (line.indexOf('data:') !== 0) continue;
                const raw = line.slice(5).trim();
                if (!raw || raw === '[DONE]') continue;
                try {
                    const parsed = JSON.parse(raw);
                    const found = extractUsage(parsed);
                    if (found) usage = found;
                    const delta = parsed && parsed.choices && parsed.choices[0] && parsed.choices[0].delta;
                    if (delta && typeof delta.content === 'string') text += delta.content;
                    if (delta && typeof delta.reasoning_content === 'string') text += delta.reasoning_content;
                } catch (e) { /* 非 JSON 行 */ }
            }
        }
    } catch (e) { /* 用户中断 */ }

    finishUsage(meta, usage || { prompt: meta.promptGuess, completion: estimateTokens(text) });
}

function finishUsage(meta, usage) {
    const entry = {
        ts: Date.now(),
        model: meta.model || 'unknown',
        channelId: meta.channelId || '',
        channelName: meta.channelName || '',
        prompt: usage.prompt,
        completion: usage.completion,
        cost: computeCost(meta.model, usage.prompt, usage.completion, getState().prices),
    };
    recordUsage(entry);
    notifyStats(entry);
}

function collectPromptText(body) {
    const messages = body && body.messages;
    if (!Array.isArray(messages)) return '';
    let out = '';
    for (const message of messages) {
        if (!message) continue;
        if (typeof message.content === 'string') out += message.content + '\n';
        else if (Array.isArray(message.content)) {
            for (const part of message.content) {
                if (part && part.type === 'text') out += part.text + '\n';
            }
        }
    }
    return out;
}

function collectCompletionText(data) {
    const choice = data && data.choices && data.choices[0];
    if (!choice) return '';
    return (choice.message && choice.message.content) || choice.text || '';
}


// ===== MODULE: ui-styles.js =====
/* ============================================================
 * 样式：紧凑、图标优先、跟随酒馆主题
 * ============================================================ */

const STYLE_TEXT = `
.stam-native-hidden{display:none !important}
.stam-panel{display:flex;flex-direction:column;gap:8px;color:inherit;font-size:.95em;line-height:1.45}
.stam-panel *{box-sizing:border-box}

.stam-hd{display:flex;align-items:center;gap:8px;min-width:0}
.stam-hd-main{flex:1;min-width:0}
.stam-hd-title{font-weight:600;font-size:1em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-hd-sub{font-size:.75em;opacity:.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-hd-actions{display:flex;gap:4px;flex:0 0 auto}

.stam-icon{width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));border-radius:8px;background:transparent;
  color:inherit;cursor:pointer;padding:0;transition:background .12s,border-color .12s,opacity .12s}
.stam-icon:hover{background:rgba(127,127,127,.16)}
.stam-icon:active{transform:scale(.96)}
.stam-icon[disabled]{opacity:.4;cursor:default}
.stam-icon.stam-accent{border-color:var(--SmartThemeUnderlineColor,#5f9bff);color:var(--SmartThemeUnderlineColor,#8db6ff)}

.stam-dot{width:8px;height:8px;border-radius:50%;flex:0 0 auto;background:#8a8a8a}
.stam-dot.ok{background:#4ec97a}
.stam-dot.warn{background:#e8b13d}
.stam-dot.bad{background:#e05a5a}

.stam-tabs{display:flex;gap:2px;border-bottom:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.14))}
.stam-tab{flex:1;padding:6px 4px;font-size:.86em;text-align:center;color:inherit;background:none;border:0;
  border-bottom:2px solid transparent;opacity:.6;cursor:pointer}
.stam-tab.on{opacity:1;border-bottom-color:var(--SmartThemeUnderlineColor,#5f9bff)}

.stam-body{display:flex;flex-direction:column;gap:6px;min-height:40px}

.stam-item{display:flex;align-items:center;gap:8px;padding:7px 8px;cursor:pointer;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.13));border-radius:9px}
.stam-item:hover{background:rgba(127,127,127,.1)}
.stam-item.on{border-color:var(--SmartThemeUnderlineColor,#5f9bff);background:color-mix(in srgb,var(--SmartThemeUnderlineColor,#5f9bff) 12%,transparent)}
.stam-item-main{flex:1;min-width:0}
.stam-item-title{font-size:.92em;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-item-sub{font-size:.74em;opacity:.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-item-actions{display:flex;gap:4px;flex:0 0 auto}

.stam-empty{opacity:.55;font-size:.85em;text-align:center;padding:16px 0}

.stam-stats{display:flex;gap:6px}
.stam-stat{flex:1;text-align:center;padding:8px 2px;border-radius:9px;background:rgba(127,127,127,.1);min-width:0}
.stam-stat b{display:block;font-size:.98em;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-stat span{font-size:.72em;opacity:.6}

.stam-bars{display:flex;align-items:flex-end;gap:3px;height:56px;padding:0 1px}
.stam-bar{flex:1;display:flex;flex-direction:column;justify-content:flex-end;gap:3px;min-width:0}
.stam-bar i{display:block;width:100%;border-radius:3px 3px 0 0;background:var(--SmartThemeUnderlineColor,#5f9bff);opacity:.7;min-height:2px}
.stam-bar span{font-size:.62em;opacity:.5;text-align:center;white-space:nowrap}

.stam-list{display:flex;flex-direction:column;gap:3px;font-size:.78em;max-height:150px;overflow:auto}
.stam-list-row{display:flex;gap:8px;align-items:baseline;opacity:.8}
.stam-list-row b{font-weight:500;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-list-row span{opacity:.65;flex:0 0 auto}

.stam-row{display:flex;align-items:center;gap:8px;justify-content:space-between;min-height:34px}
.stam-row > span{font-size:.9em}
.stam-actions{display:flex;gap:6px;flex-wrap:wrap}

.stam-switch{position:relative;width:36px;height:20px;border-radius:999px;background:rgba(127,127,127,.35);cursor:pointer;flex:0 0 auto;transition:background .15s}
.stam-switch::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}
.stam-switch.on{background:var(--SmartThemeUnderlineColor,#5f9bff)}
.stam-switch.on::after{transform:translateX(16px)}

.stam-sep{height:1px;background:var(--SmartThemeBorderColor,rgba(255,255,255,.12));margin:2px 0}

.stam-mask{position:fixed;inset:0;z-index:30000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:10px}
.stam-modal{width:min(520px,100%);max-height:88vh;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:14px;
  border-radius:14px;background:var(--SmartThemeBlurTintColor,#202024);
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));color:var(--SmartThemeBodyColor,#ddd)}
.stam-modal-hd{display:flex;align-items:center;gap:8px}
.stam-modal-hd b{flex:1;font-size:1em;font-weight:600}
.stam-field{display:flex;flex-direction:column;gap:4px}
.stam-field label{font-size:.76em;opacity:.65}

.stam-input,.stam-select,.stam-textarea{width:100%;padding:7px 9px;font-size:.9em;color:inherit;
  border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));border-radius:8px;
  background:rgba(0,0,0,.22);outline:none}
.stam-input:focus,.stam-select:focus,.stam-textarea:focus{border-color:var(--SmartThemeUnderlineColor,#5f9bff)}
.stam-textarea{min-height:64px;resize:vertical;font-family:ui-monospace,Consolas,monospace;font-size:.82em}
.stam-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}

.stam-seg{display:flex;border:1px solid var(--SmartThemeBorderColor,rgba(255,255,255,.18));border-radius:8px;overflow:hidden}
.stam-seg button{flex:1;padding:6px 4px;font-size:.82em;color:inherit;background:none;border:0;cursor:pointer;opacity:.65}
.stam-seg button.on{opacity:1;background:color-mix(in srgb,var(--SmartThemeUnderlineColor,#5f9bff) 22%,transparent)}

.stam-key{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(127,127,127,.1)}
.stam-key-main{flex:1;min-width:0}
.stam-key-title{font-size:.86em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-key-sub{font-size:.72em;opacity:.5;font-family:ui-monospace,Consolas,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stam-key.off{opacity:.45}

.stam-toast-host{position:fixed;right:12px;bottom:12px;z-index:31000;display:flex;flex-direction:column;gap:6px;pointer-events:none}
.stam-toast{max-width:280px;padding:7px 11px;border-radius:9px;font-size:.85em;color:#eee;
  background:rgba(24,24,28,.95);border:1px solid rgba(255,255,255,.16);box-shadow:0 6px 20px rgba(0,0,0,.4)}
.stam-toast.error{border-color:#a54b4b}
.stam-toast.success{border-color:#3f7a56}

@media (max-width:520px){
  .stam-panel{font-size:1em}
  .stam-hd-sub{display:none}
  .stam-icon{width:34px;height:34px}
  .stam-tab{padding:8px 4px}
  .stam-modal{width:100%;max-height:92vh;padding:12px}
  .stam-toast{max-width:70vw}
}
`;

function injectStyles() {
    const doc = hostDoc();
    let node = doc.getElementById(APP.STYLE_ID);
    if (!node) {
        node = doc.createElement('style');
        node.id = APP.STYLE_ID;
        doc.head.appendChild(node);
    }
    node.textContent = STYLE_TEXT;
}


// ===== MODULE: ui-panel.js =====
/* ============================================================
 * 主面板
 * 结构只建一次，之后只做局部更新；抽屉没打开时不做任何 DOM 工作。
 * ============================================================ */

const ui = { tab: 'channels', mounted: false, dirty: true, busy: '', frame: 0, lastError: '' };
let els = null;

function raf(fn) {
    const win = hostWin();
    if (win.requestAnimationFrame) return win.requestAnimationFrame(fn);
    return setTimeout(fn, 16);
}

function isDrawerOpen() {
    const root = nativeApiRoot();
    if (!root) return false;
    if (root.classList.contains('openDrawer')) return true;
    const drawer = root.closest('.drawer');
    if (drawer && drawer.classList.contains('openDrawer')) return true;
    return root.getBoundingClientRect().height > 0;
}

/* ---------------- 挂载 ---------------- */

function mountPanel() {
    try {
        const root = nativeApiRoot();
        if (!root) {
            ui.lastError = '找不到 #rm_api_block';
            return false;
        }
        let panel = root.querySelector('#' + APP.PANEL_ID);
        // 旧版本残留的面板结构对不上，直接重建，避免缺节点导致渲染中断
        if (panel && !panel.querySelector('[data-role="body"]')) {
            panel.parentNode.removeChild(panel);
            panel = null;
        }
        if (!panel) {
            panel = buildSkeleton();
            root.insertBefore(panel, root.firstChild);
        }
        els = {
            root: panel,
            dot: panel.querySelector('[data-role="dot"]'),
            title: panel.querySelector('[data-role="title"]'),
            sub: panel.querySelector('[data-role="sub"]'),
            body: panel.querySelector('[data-role="body"]'),
        };
        if (!els.body) {
            ui.lastError = '面板骨架缺少 body 节点';
            if (panel.parentNode) panel.parentNode.removeChild(panel);
            els = null;
            ui.mounted = false;
            revealNativeSettings();
            return false;
        }
        ui.mounted = true;
        ui.lastError = '';
        hideNativeSettings();
        try {
            renderAll(true);
        } catch (err) {
            // 渲染出错也要留住面板，并把原因写进面板里，方便用户截图反馈
            ui.lastError = (err && err.message) || String(err);
            console.error('[ST-API] 渲染失败', err);
            try {
                els.body.textContent = '';
                els.body.appendChild(el('div', { class: 'stam-empty', text: '渲染出错：' + ui.lastError }));
            } catch (e) { }
        }
        return true;
    } catch (err) {
        ui.lastError = (err && err.message) || String(err);
        console.error('[ST-API] 挂载失败', err);
        revealNativeSettings();
        return false;
    }
}

function unmountPanel() {
    const root = nativeApiRoot();
    if (!root) return;
    const panel = root.querySelector('#' + APP.PANEL_ID);
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    els = null;
    ui.mounted = false;
    hideNativeSettings();
}

function buildSkeleton() {
    // 静态模板：不含任何用户数据，几乎不会抛异常
    const panel = el('div', { id: APP.PANEL_ID, class: 'stam-panel' });
    panel.innerHTML = [
        '<div class="stam-hd">',
        '  <span class="stam-dot" data-role="dot"></span>',
        '  <div class="stam-hd-main">',
        '    <div class="stam-hd-title" data-role="title">API 管理器</div>',
        '    <div class="stam-hd-sub" data-role="sub"></div>',
        '  </div>',
        '  <div class="stam-hd-actions">',
        '    <button type="button" class="stam-icon" title="测试当前渠道" data-action="test"><i class="fa-solid fa-plug"></i></button>',
        '    <button type="button" class="stam-icon stam-accent" title="新建渠道" data-action="new"><i class="fa-solid fa-plus"></i></button>',
        '  </div>',
        '</div>',
        '<div class="stam-tabs">',
        '  <button type="button" class="stam-tab on" data-action="tab" data-tab="channels">渠道</button>',
        '  <button type="button" class="stam-tab" data-action="tab" data-tab="usage">用量</button>',
        '  <button type="button" class="stam-tab" data-action="tab" data-tab="settings">设置</button>',
        '</div>',
        '<div class="stam-body" data-role="body"></div>',
    ].join('');
    panel.addEventListener('click', onPanelClick);
    return panel;
}

/* ---------------- 事件 ---------------- */

const actions = {
    tab: function (node) {
        const tab = node.dataset.tab;
        if (!tab || tab === ui.tab) return;
        ui.tab = tab;
        renderBody();
        syncTabs();
    },
    new: function () { openChannelEditor(null); },
    edit: function (node) { openChannelEditor(getChannel(node.dataset.id)); },
    toggle: function (node) {
        const channel = getChannel(node.dataset.id);
        if (!channel) return;
        channel.enabled = !channel.enabled;
        saveState(true);
        renderBody();
    },
    test: function (node) { testChannel(node.dataset.id || (getActiveChannel() || {}).id); },
    switch: function (node) { switchToChannel(getChannel(node.dataset.id)); },
    'toggle-ui': function () { toggleUi(); },
    'toggle-stats': function () {
        const settings = getState().settings;
        settings.statsEnabled = !settings.statsEnabled;
        saveState(true);
        renderBody();
    },
    export: exportFlow,
    import: openImportDialog,
    update: checkForUpdate,
    prices: openPriceDialog,
    clear: function () {
        openConfirm('清空用量数据？', function () {
            getState().stats = deepClone(DEFAULT_STATE.stats);
            saveState(true);
            renderBody();
            toast('已清空', 'success');
        });
    },
};

function onPanelClick(event) {
    const node = event.target.closest('[data-action]');
    if (!node || !els || !els.root.contains(node)) return;
    const handler = actions[node.dataset.action];
    if (!handler) return;
    event.preventDefault();
    event.stopPropagation();
    handler(node);
}

function syncTabs() {
    if (!els) return;
    const tabs = els.root.querySelectorAll('.stam-tab');
    for (let i = 0; i < tabs.length; i++) {
        tabs[i].classList.toggle('on', tabs[i].dataset.tab === ui.tab);
    }
}

/* ---------------- 渲染 ---------------- */

function renderAll(force) {
    if (!ui.mounted || !els) return;
    patchHeader();
    renderBody(force);
    syncTabs();
    ui.dirty = false;
}

function renderPanel() {
    renderAll(true);
}

function patchHeader() {
    if (!els || !els.dot || !els.title) return;
    const channel = getActiveChannel();
    els.dot.className = 'stam-dot ' + (channel ? statusClass(channel) : '');
    els.title.textContent = channel ? channel.name : 'API 管理器';
    if (!els.sub) return;
    if (!channel) {
        els.sub.textContent = '尚未配置渠道';
        return;
    }
    const provider = PROVIDER_MAP[channel.provider];
    const parts = [];
    if (channel.model) parts.push(channel.model);
    if (provider) parts.push(provider.label);
    els.sub.textContent = parts.join(' · ');
}

function statusClass(channel) {
    if (channel.lastError) return 'bad';
    if (channel.lastOkAt) return 'ok';
    if (channel.latency) return 'warn';
    return '';
}

/**
 * 渲染当前页签。
 * @param {boolean} force 为 true 时忽略「抽屉是否打开」，用于首次挂载，
 *   避免抽屉开关事件没抓到时留下一个空面板。
 */
function renderBody(force) {
    if (!els || !els.body) return;
    const body = els.body;
    if (!force && !isDrawerOpen()) {
        ui.dirty = true;
        return;
    }
    body.textContent = '';
    if (ui.tab === 'usage') body.appendChild(buildUsage());
    else if (ui.tab === 'settings') body.appendChild(buildSettings());
    else body.appendChild(buildChannels());
    ui.dirty = false;
}

/* ---------------- 渠道页 ---------------- */

function buildChannels() {
    const wrap = el('div', { class: 'stam-body' });
    const channels = getChannels();
    const activeId = getState().activeChannelId;

    if (!channels.length) {
        wrap.appendChild(el('div', { class: 'stam-empty', text: '还没有渠道' }));
        wrap.appendChild(el('div', { class: 'stam-actions' }, [
            el('button', { class: 'stam-icon stam-accent', type: 'button', dataset: { action: 'new' }, title: '新建渠道' }, [
                el('i', { class: 'fa-solid fa-plus' }),
            ]),
            el('button', { class: 'stam-icon', type: 'button', dataset: { action: 'import' }, title: '导入配置' }, [
                el('i', { class: 'fa-solid fa-file-import' }),
            ]),
        ]));
        return wrap;
    }

    for (const channel of channels) {
        const provider = PROVIDER_MAP[channel.provider];
        const sub = [provider ? provider.label : channel.provider, channel.model, shortHost(channel.baseUrl)]
            .filter(Boolean).join(' · ');
        wrap.appendChild(el('div', {
            class: 'stam-item' + (channel.id === activeId ? ' on' : ''),
            dataset: { action: 'switch', id: channel.id },
            title: '切换到该渠道',
        }, [
            el('span', { class: 'stam-dot ' + statusClass(channel) }),
            el('div', { class: 'stam-item-main' }, [
                el('div', { class: 'stam-item-title', text: channel.name }),
                el('div', { class: 'stam-item-sub', text: sub }),
            ]),
            el('div', { class: 'stam-item-actions' }, [
                el('button', {
                    class: 'stam-icon' + (channel.enabled ? '' : ' off'),
                    type: 'button',
                    title: channel.enabled ? '停用' : '启用',
                    dataset: { action: 'toggle', id: channel.id },
                }, [el('i', { class: 'fa-solid fa-power-off' })]),
                el('button', {
                    class: 'stam-icon', type: 'button', title: '编辑',
                    dataset: { action: 'edit', id: channel.id },
                }, [el('i', { class: 'fa-solid fa-pen' })]),
            ]),
        ]));
    }

    wrap.appendChild(el('div', { class: 'stam-actions' }, [
        el('button', { class: 'stam-icon', type: 'button', title: '导出配置', dataset: { action: 'export' } }, [
            el('i', { class: 'fa-solid fa-file-export' }),
        ]),
        el('button', { class: 'stam-icon', type: 'button', title: '导入配置', dataset: { action: 'import' } }, [
            el('i', { class: 'fa-solid fa-file-import' }),
        ]),
    ]));
    return wrap;
}

function shortHost(url) {
    if (!url) return '';
    try {
        return new URL(url).host;
    } catch (e) {
        return truncate(url, 20);
    }
}

function switchToChannel(channel) {
    if (!channel) return;
    const result = applyChannel(channel);
    if (!result.ok) {
        toast(result.error, 'error');
        return;
    }
    setActiveChannel(channel.id);
    patchHeader();
    renderBody();
    toast('已切换：' + channel.name, 'success');
}

/* ---------------- 用量页 ---------------- */

function buildUsage() {
    const stats = getState().stats;
    const days = summarizeDays(stats, 7);
    const today = days[days.length - 1] || { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const totals = stats.totals || { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const max = Math.max.apply(null, days.map(function (d) { return d.requests; }).concat([1]));
    const wrap = el('div', { class: 'stam-body' });

    wrap.appendChild(el('div', { class: 'stam-stats' }, [
        statBlock(fmtNum(today.requests), '今日次数'),
        statBlock(fmtNum((today.prompt + today.completion) / 1000) + 'k', '今日 Token'),
        statBlock(fmtCost(today.cost), '今日花费'),
    ]));

    wrap.appendChild(el('div', { class: 'stam-bars' }, days.map(function (day) {
        return el('div', { class: 'stam-bar', title: day.key + ' · ' + day.requests + ' 次 · ' + fmtCost(day.cost) }, [
            el('i', { style: { height: Math.max(2, Math.round((day.requests / max) * 46)) + 'px' } }),
            el('span', { text: day.label }),
        ]);
    })));

    const rows = (stats.recent || []).slice(0, 12);
    if (rows.length) {
        wrap.appendChild(el('div', { class: 'stam-list' }, rows.map(function (row) {
            return el('div', { class: 'stam-list-row' }, [
                el('b', { text: row.model || '未知模型' }),
                el('span', { text: (row.prompt || 0) + '+' + (row.completion || 0) }),
                el('span', { text: fmtCost(row.cost) }),
                el('span', { text: fmtAgo(row.ts) }),
            ]);
        })));
    } else {
        wrap.appendChild(el('div', { class: 'stam-empty', text: '还没有记录' }));
    }

    wrap.appendChild(el('div', { class: 'stam-row' }, [
        el('span', { text: '累计 ' + fmtNum(totals.requests) + ' 次 · ' + fmtCost(totals.cost) }),
        el('div', { class: 'stam-hd-actions' }, [
            el('button', { class: 'stam-icon', type: 'button', title: '价格表', dataset: { action: 'prices' } }, [
                el('i', { class: 'fa-solid fa-tags' }),
            ]),
            el('button', { class: 'stam-icon', type: 'button', title: '清空', dataset: { action: 'clear' } }, [
                el('i', { class: 'fa-solid fa-trash' }),
            ]),
        ]),
    ]));
    return wrap;
}

function statBlock(value, label) {
    return el('div', { class: 'stam-stat' }, [
        el('b', { text: value }),
        el('span', { text: label }),
    ]);
}

/* ---------------- 设置页 ---------------- */

function buildSettings() {
    const settings = getState().settings;
    const wrap = el('div', { class: 'stam-body' });

    wrap.appendChild(switchRow('界面优化', settings.uiEnabled, 'toggle-ui', '关闭后恢复酒馆原生 API 界面'));
    wrap.appendChild(switchRow('用量统计', settings.statsEnabled, 'toggle-stats', '记录 token 与费用'));

    wrap.appendChild(el('div', { class: 'stam-sep' }));

    wrap.appendChild(el('div', { class: 'stam-actions' }, [
        el('button', { class: 'stam-icon', type: 'button', title: '导出', dataset: { action: 'export' } }, [
            el('i', { class: 'fa-solid fa-file-export' }),
        ]),
        el('button', { class: 'stam-icon', type: 'button', title: '导入', dataset: { action: 'import' } }, [
            el('i', { class: 'fa-solid fa-file-import' }),
        ]),
        el('button', { class: 'stam-icon', type: 'button', title: '检查更新', dataset: { action: 'update' } }, [
            el('i', { class: 'fa-solid fa-rotate' }),
        ]),
    ]));

    wrap.appendChild(el('div', { class: 'stam-row' }, [
        el('span', { text: '版本 ' + APP.version + ' · ' + (typeof BUILD_HASH === 'string' ? BUILD_HASH : '') }),
    ]));
    return wrap;
}

function switchRow(label, checked, action, title) {
    return el('div', {
        class: 'stam-row',
        title: title || label,
        style: { cursor: 'pointer' },
        dataset: { action: action },
    }, [
        el('span', { text: label }),
        el('div', { class: 'stam-switch' + (checked ? ' on' : '') }),
    ]);
}

function toggleUi() {
    const settings = getState().settings;
    settings.uiEnabled = !settings.uiEnabled;
    saveState(true);
    if (settings.uiEnabled) {
        mountPanel();
        toast('已开启界面优化', 'success');
    } else {
        unmountPanel();
        toast('已恢复原生界面', 'success');
    }
}

/* ---------------- 状态刷新（供外部调用） ---------------- */

let statsTimer = 0;

function notifyStats() {
    if (!ui.mounted || ui.tab !== 'usage' || !isDrawerOpen()) return;
    clearTimeout(statsTimer);
    statsTimer = setTimeout(function () {
        if (ui.tab === 'usage') renderBody();
    }, 400);
}

function notifyChannels() {
    if (!ui.mounted) return;
    if (!isDrawerOpen()) {
        ui.dirty = true;
        return;
    }
    if (ui.frame) return;
    ui.frame = raf(function () {
        ui.frame = 0;
        patchHeader();
        renderBody();
    });
}

/** 抽屉打开时补渲染 */
function onDrawerOpened() {
    if (!ui.mounted) return;
    renderAll();
}

/* ---------------- 测试 ---------------- */

async function testChannel(id) {
    const channel = id ? getChannel(id) : getActiveChannel();
    if (!channel) {
        toast('先选择渠道', 'warning');
        return;
    }
    if (ui.busy) return;
    ui.busy = channel.id;

    const result = await probeChannel(channel, resolveActiveKey(channel));
    ui.busy = '';

    if (!result.ok) {
        toast('连接失败：' + result.error, 'error');
        channel.lastError = result.error;
        saveState();
        notifyChannels();
        return;
    }

    channel.lastOkAt = Date.now();
    channel.lastError = '';
    channel.latency = result.latency;
    if (result.models && result.models.length) {
        channel.models = result.models.slice(0, 3000);
        channel.modelsAt = Date.now();
        if (!channel.model) channel.model = result.models[0];
    }
    saveState();
    notifyChannels();
    toast('连接正常 ' + fmtMs(result.latency) +
        (result.models && result.models.length ? ' · ' + result.models.length + ' 个模型' : ''), 'success');
}

/* ---------------- 更新 ---------------- */

async function checkForUpdate() {
    const reload = hostWin().STAPIHotReload || window.STAPIHotReload;
    if (typeof reload !== 'function') {
        toast('当前是本地版本，无更新通道', 'info');
        return;
    }
    toast('正在检查更新…', 'info');
    const result = await reload();
    if (!result || result.status === 'error') {
        toast('检查失败，请稍后再试', 'error');
    } else if (result.status === 'up-to-date') {
        toast('已是最新版本', 'success');
    } else if (result.status === 'updated') {
        toast('已更新到 ' + (result.hash || '最新版'), 'success');
    }
}

/* ---------------- 导入导出 ---------------- */

async function exportFlow() {
    const json = exportConfig();
    const ok = await copyText(json);
    if (ok) {
        toast('配置已复制', 'success');
        return;
    }
    openTextDialog('导出配置', json);
}

function openImportDialog() {
    openTextDialog('导入配置', '', function (text) {
        const result = importConfig(text);
        if (result.error) {
            toast(result.error, 'error');
            return false;
        }
        notifyChannels();
        toast('新增 ' + result.added + ' 条', 'success');
        return true;
    });
}


// ===== MODULE: ui-editor.js =====
/* ============================================================
 * 弹层：渠道编辑 / 价格表 / 导入导出 / 确认
 * ============================================================ */

let openModals = [];

function openModal(children, options) {
    const opts = options || {};
    const mask = el('div', { class: 'stam-mask' });
    const modal = el('div', { class: 'stam-modal' }, children);
    mask.appendChild(modal);
    mask.addEventListener('mousedown', function (event) {
        if (event.target === mask && opts.dismissable !== false) closeModal(mask);
    });
    hostDoc().body.appendChild(mask);
    openModals.push(mask);

    const onKey = function (event) {
        if (event.key === 'Escape') closeModal(mask);
    };
    hostDoc().addEventListener('keydown', onKey);
    mask.__onKey = onKey;
    return mask;
}

function closeModal(mask) {
    const target = mask || openModals[openModals.length - 1];
    if (!target) return;
    if (target.__onKey) hostDoc().removeEventListener('keydown', target.__onKey);
    if (target.parentNode) target.parentNode.removeChild(target);
    openModals = openModals.filter(function (item) { return item !== target; });
}

function modalHeader(title, mask) {
    return el('div', { class: 'stam-modal-hd' }, [
        el('b', { text: title }),
        el('button', {
            class: 'stam-icon', type: 'button', title: '关闭',
            onclick: function () { closeModal(mask); },
        }, [el('i', { class: 'fa-solid fa-xmark' })]),
    ]);
}

function iconBtn(icon, title, onClick, accent) {
    return el('button', {
        class: 'stam-icon' + (accent ? ' stam-accent' : ''),
        type: 'button',
        title: title,
        onclick: onClick,
    }, [el('i', { class: 'fa-solid fa-' + icon })]);
}

function fieldRow(label, control) {
    return el('div', { class: 'stam-field' }, [
        el('label', { text: label }),
        control,
    ]);
}

function textField(value, placeholder, onInput, type) {
    return el('input', {
        class: 'stam-input',
        type: type || 'text',
        value: value || '',
        placeholder: placeholder || '',
        autocomplete: 'off',
        oninput: function (event) { onInput(event.target.value); },
    });
}

/* ---------------- 渠道编辑 ---------------- */

function openChannelEditor(channel) {
    const isNew = !channel;
    const draft = channel ? deepClone(channel) : createChannel('custom');
    if (!draft) return;

    const mask = openModal([]);
    const modal = mask.querySelector('.stam-modal');

    function close() { closeModal(mask); }

    function commit() {
        if (draft.__extraText !== undefined) {
            const text = String(draft.__extraText || '').trim();
            if (!text) draft.extra = {};
            else {
                try {
                    draft.extra = JSON.parse(text);
                } catch (e) {
                    toast('额外字段不是合法 JSON', 'warning');
                }
            }
            delete draft.__extraText;
        }
        delete draft.__advanced;
    }

    function redraw() {
        const scroll = modal.scrollTop;
        commit();
        modal.textContent = '';
        modal.appendChild(modalHeader(isNew ? '新建渠道' : '编辑渠道', mask));

        const provider = PROVIDER_MAP[draft.provider];

        modal.appendChild(fieldRow('供应商', providerSelect(draft.provider, function (key) {
            draft.provider = key;
            const next = PROVIDER_MAP[key];
            draft.keyMode = next && next.proxy ? 'proxy' : 'secret';
            redraw();
        })));

        modal.appendChild(fieldRow('名称', textField(draft.name, (provider && provider.label) || '', function (value) {
            draft.name = value;
        })));

        if (provider && (provider.url || provider.proxy)) {
            const urlField = provider.url || { label: '地址', placeholder: 'https://example.com/v1' };
            modal.appendChild(fieldRow(urlField.label, textField(draft.baseUrl, urlField.placeholder, function (value) {
                draft.baseUrl = value.trim();
            })));
        }

        modal.appendChild(fieldRow('模型', modelField(draft, redraw)));

        if (provider && provider.proxy) {
            modal.appendChild(el('div', { class: 'stam-seg' }, [
                el('button', {
                    type: 'button',
                    class: draft.keyMode === 'proxy' ? '' : 'on',
                    text: '服务端',
                    onclick: function () { draft.keyMode = 'secret'; redraw(); },
                }),
                el('button', {
                    type: 'button',
                    class: draft.keyMode === 'proxy' ? 'on' : '',
                    text: '本地',
                    onclick: function () { draft.keyMode = 'proxy'; redraw(); },
                }),
            ]));
        } else {
            draft.keyMode = 'secret';
        }

        modal.appendChild(draft.keyMode === 'proxy' ? localKeyList(draft, redraw) : serverKeyList(draft, redraw));

        modal.appendChild(el('div', { class: 'stam-row' }, [
            el('span', { text: '高级' }),
            iconBtn(draft.__advanced ? 'chevron-up' : 'chevron-down', '高级参数', function () {
                draft.__advanced = !draft.__advanced;
                redraw();
            }),
        ]));

        if (draft.__advanced) {
            modal.appendChild(fieldRow('优先级', el('input', {
                class: 'stam-input', type: 'number', value: String(draft.priority || 0),
                oninput: function (event) { draft.priority = Number(event.target.value) || 0; },
            })));
            modal.appendChild(fieldRow('额外字段', el('textarea', {
                class: 'stam-textarea',
                placeholder: '{ "vertexai_region": "us-central1" }',
                value: extraText(draft.extra),
                oninput: function (event) { draft.__extraText = event.target.value; },
            })));
        }

        modal.appendChild(el('div', { class: 'stam-row' }, [
            !isNew ? iconBtn('trash', '删除渠道', function () {
                openConfirm('删除「' + draft.name + '」？', function () {
                    removeChannel(draft.id);
                    close();
                    notifyChannels();
                });
            }) : el('span'),
            el('div', { class: 'stam-hd-actions' }, [
                iconBtn('plug', '测试', async function () {
                    commit();
                    const result = await probeChannel(draft, resolveActiveKey(draft));
                    if (!result.ok) {
                        toast(result.error, 'error');
                        return;
                    }
                    if (result.models && result.models.length) {
                        draft.models = result.models;
                        draft.modelsAt = Date.now();
                        if (!draft.model) draft.model = result.models[0];
                        redraw();
                    }
                    toast('连接正常 ' + fmtMs(result.latency), 'success');
                }),
                iconBtn('floppy-disk', '保存', function () {
                    commit();
                    if (!draft.name) draft.name = (PROVIDER_MAP[draft.provider] || {}).label || '未命名';
                    const saved = upsertChannel(draft);
                    if (saved) {
                        applyChannel(saved);
                        setActiveChannel(saved.id);
                    }
                    close();
                    notifyChannels();
                }, true),
            ]),
        ]));

        modal.scrollTop = scroll;
    }

    redraw();
}

function extraText(extra) {
    try {
        return extra && Object.keys(extra).length ? JSON.stringify(extra, null, 2) : '';
    } catch (e) {
        return '';
    }
}

function providerSelect(current, onChange) {
    const groups = {};
    for (const provider of PROVIDERS) {
        (groups[provider.group] || (groups[provider.group] = [])).push(provider);
    }
    const select = el('select', { class: 'stam-select' });
    for (const name of Object.keys(groups)) {
        const group = el('optgroup', { label: name });
        for (const provider of groups[name]) {
            group.appendChild(el('option', {
                value: provider.key,
                text: provider.label,
                selected: provider.key === current,
            }));
        }
        select.appendChild(group);
    }
    select.value = current;
    select.addEventListener('change', function () { onChange(select.value); });
    return select;
}

function modelField(draft, redraw) {
    const listId = 'stam-models-' + draft.id;
    const input = el('input', {
        class: 'stam-input',
        value: draft.model || '',
        placeholder: '模型名',
        list: listId,
        autocomplete: 'off',
        oninput: function (event) { draft.model = event.target.value.trim(); },
    });
    const list = el('datalist', { id: listId });
    for (const model of (draft.models || [])) list.appendChild(el('option', { value: model }));

    return el('div', { class: 'stam-actions', style: { flexWrap: 'nowrap' } }, [
        input,
        list,
        iconBtn('rotate', '拉取模型', async function () {
            const result = await probeChannel(draft, resolveActiveKey(draft));
            if (!result.ok) {
                toast(result.error, 'error');
                return;
            }
            if (!result.models.length) {
                toast('该接口不返回模型列表', 'warning');
                return;
            }
            draft.models = result.models;
            draft.modelsAt = Date.now();
            if (!draft.model) draft.model = result.models[0];
            toast('获取 ' + result.models.length + ' 个模型', 'success');
            redraw();
        }),
    ]);
}

/* ---------------- 密钥 ---------------- */

function localKeyList(draft, redraw) {
    const wrap = el('div', { class: 'stam-body' });
    for (const key of draft.keys) {
        wrap.appendChild(el('div', { class: 'stam-key' + (key.enabled === false ? ' off' : '') }, [
            el('div', { class: 'stam-key-main' }, [
                el('div', { class: 'stam-key-title', text: key.label || '未命名' }),
                el('div', { class: 'stam-key-sub', text: maskKeyValue(key.value) }),
            ]),
            iconBtn(key.enabled === false ? 'toggle-off' : 'toggle-on', '启用/停用', function () {
                key.enabled = key.enabled === false;
                redraw();
            }),
            iconBtn('trash', '删除', function () {
                draft.keys = draft.keys.filter(function (item) { return item.id !== key.id; });
                redraw();
            }),
        ]));
    }

    const value = el('textarea', {
        class: 'stam-textarea',
        placeholder: '粘贴密钥，每行一个',
        oninput: function (event) { wrap.__value = event.target.value; },
    });
    const label = el('input', {
        class: 'stam-input', placeholder: '备注', autocomplete: 'off',
        oninput: function (event) { wrap.__label = event.target.value; },
    });

    wrap.appendChild(label);
    wrap.appendChild(value);
    wrap.appendChild(el('div', { class: 'stam-actions' }, [
        iconBtn('plus', '添加', function () {
            const lines = String(wrap.__value || '').split(/\r?\n/).map(function (line) {
                return line.trim();
            }).filter(Boolean);
            if (!lines.length) return;
            for (const line of lines) {
                draft.keys.push({
                    id: shortId('k'),
                    label: String(wrap.__label || '').trim(),
                    value: line,
                    enabled: true,
                    failCount: 0,
                    cooldownUntil: 0,
                });
            }
            redraw();
        }, true),
    ]));
    return wrap;
}

function maskKeyValue(value) {
    const text = String(value || '');
    if (!text) return '—';
    if (text.length <= 10) return '已设置';
    return text.slice(0, 5) + '…' + text.slice(-4);
}

function serverKeyList(draft, redraw) {
    const provider = PROVIDER_MAP[draft.provider];
    const wrap = el('div', { class: 'stam-body' });
    const listHost = el('div', { class: 'stam-body' }, [
        el('div', { class: 'stam-empty', text: '读取中' }),
    ]);
    wrap.appendChild(listHost);

    if (!provider || !provider.secret) {
        listHost.textContent = '';
        listHost.appendChild(el('div', { class: 'stam-empty', text: '该供应商不支持服务端密钥' }));
        return wrap;
    }

    const input = el('input', {
        class: 'stam-input', type: 'password', placeholder: '新密钥', autocomplete: 'off',
        oninput: function (event) { wrap.__secret = event.target.value; },
    });

    wrap.appendChild(el('div', { class: 'stam-actions', style: { flexWrap: 'nowrap' } }, [
        input,
        iconBtn('plus', '添加到服务端', async function () {
            const value = String(wrap.__secret || '').trim();
            if (!value) return;
            const id = await addSecret(provider.secret, value, '');
            if (!id) {
                toast('保存失败', 'error');
                return;
            }
            input.value = '';
            wrap.__secret = '';
            refresh();
        }, true),
    ]));

    async function refresh() {
        const list = await listSecrets(provider.secret);
        listHost.textContent = '';
        if (!list) {
            listHost.appendChild(el('div', { class: 'stam-empty', text: '读取失败' }));
            return;
        }
        if (!list.length) {
            listHost.appendChild(el('div', { class: 'stam-empty', text: '还没有密钥' }));
            return;
        }
        for (const item of list) {
            listHost.appendChild(el('div', { class: 'stam-key' + (item.active ? '' : ' off') }, [
                el('div', { class: 'stam-key-main' }, [
                    el('div', { class: 'stam-key-title', text: item.label || '未命名' }),
                    el('div', { class: 'stam-key-sub', text: String(item.value || '') }),
                ]),
                !item.active ? iconBtn('check', '设为当前', async function () {
                    await activateSecret(provider.secret, item.id);
                    refresh();
                }) : null,
                iconBtn('trash', '删除', function () {
                    openConfirm('删除该密钥？', async function () {
                        await removeSecret(provider.secret, item.id);
                        refresh();
                    });
                }),
            ]));
        }
    }

    refresh();
    return wrap;
}

/* ---------------- 价格表 ---------------- */

function openPriceDialog() {
    const mask = openModal([]);
    const modal = mask.querySelector('.stam-modal');
    const prices = Object.assign({}, DEFAULT_PRICES, getState().prices);

    function persist() {
        const state = getState();
        for (const model of Object.keys(prices)) state.prices[model] = prices[model];
        saveState();
    }

    modal.appendChild(modalHeader('价格表', mask));
    modal.appendChild(el('div', { class: 'stam-body' }, Object.keys(prices).map(function (model) {
        return el('div', { class: 'stam-actions', style: { flexWrap: 'nowrap', alignItems: 'center' } }, [
            el('span', {
                text: model,
                style: { flex: '1', fontSize: '.82em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
            }),
            el('input', {
                class: 'stam-input', type: 'number', step: '0.01', value: String(prices[model].in),
                style: { width: '66px' },
                onchange: function (event) { prices[model].in = Number(event.target.value) || 0; persist(); },
            }),
            el('input', {
                class: 'stam-input', type: 'number', step: '0.01', value: String(prices[model].out),
                style: { width: '66px' },
                onchange: function (event) { prices[model].out = Number(event.target.value) || 0; persist(); },
            }),
        ]);
    })));
}

/* ---------------- 通用 ---------------- */

function openConfirm(message, onConfirm) {
    const mask = openModal([
        el('div', { class: 'stam-modal-hd' }, [el('b', { text: message })]),
        el('div', { class: 'stam-row' }, [
            el('span'),
            el('div', { class: 'stam-hd-actions' }, [
                iconBtn('xmark', '取消', function () { closeModal(mask); }),
                iconBtn('check', '确定', function () {
                    closeModal(mask);
                    if (typeof onConfirm === 'function') onConfirm();
                }, true),
            ]),
        ]),
    ]);
}

function openTextDialog(title, text, onConfirm) {
    const area = el('textarea', {
        class: 'stam-textarea',
        style: { minHeight: '160px' },
        value: text || '',
        readonly: !onConfirm,
    });

    const mask = openModal([
        modalHeader(title, null),
        area,
        el('div', { class: 'stam-row' }, [
            onConfirm ? iconBtn('paste', '粘贴', async function () {
                try {
                    const value = await navigator.clipboard.readText();
                    if (value) area.value = value;
                } catch (e) {
                    toast('无法读取剪贴板', 'warning');
                }
            }) : el('span'),
            el('div', { class: 'stam-hd-actions' }, [
                iconBtn('check', '确定', function () {
                    if (onConfirm && onConfirm(area.value) === false) return;
                    closeModal(mask);
                }, true),
            ]),
        ]),
    ]);

    const closeBtn = mask.querySelector('.stam-modal-hd .stam-icon');
    if (closeBtn) closeBtn.onclick = function () { closeModal(mask); };

    setTimeout(function () {
        try { area.focus(); area.select(); } catch (e) { }
    }, 30);
}


// ===== MODULE: index.js =====
/* ============================================================
 * 启动与对外接口
 * ============================================================ */

let drawerObserver = null;
let nativeObserver = null;
let wandMenuNode = null;
let booting = false;

function boot() {
    if (booting) return;
    booting = true;

    console.info('[ST-API] 启动 ' + APP.version + ' #' + (typeof BUILD_HASH === 'string' ? BUILD_HASH : ''));
    injectStyles();
    installMeter();

    waitFor(function () { return !!nativeApiRoot(); }, 30000, 150).then(function (ready) {
        booting = false;
        if (!ready) {
            console.error('[ST-API] 未找到 #rm_api_block，脚本未启用');
            toast('未找到酒馆 API 设置区，脚本未生效', 'error');
            return;
        }
        try {
            if (getState().settings.uiEnabled) {
                const mounted = mountPanel();
                if (!mounted) {
                    console.error('[ST-API] 面板挂载失败，已还原原生界面');
                    toast('API 管理器挂载失败，请查看控制台', 'error');
                }
            } else {
                revealNativeSettings();
            }
            ensureActiveChannelApplied();
            watchDrawer();
            watchNativeChildren();
            addWandMenuItem();
        } catch (e) {
            console.error('[ST-API] 初始化界面失败', e);
            revealNativeSettings();
            toast('API 管理器初始化出错，请查看控制台', 'error');
        }
        exposeAPI();
        console.info('[ST-API] 就绪，面板=' + !!$('#' + APP.PANEL_ID));
    });
}

/** 启动时把当前渠道写回原生设置 */
function ensureActiveChannelApplied() {
    if (!getState().settings.autoApply) return;
    const channel = getActiveChannel();
    if (!channel) return;
    if (nativeMatches(channel)) return;
    applyChannel(channel);
}

/** 抽屉打开时才渲染，关闭时不做任何 DOM 工作 */
function watchDrawer() {
    const root = nativeApiRoot();
    if (!root || drawerObserver) return;
    const Observer = hostWin().MutationObserver;
    if (!Observer) return;

    const targets = [root];
    const wrapper = root.closest('.drawer');
    if (wrapper && wrapper !== root) targets.push(wrapper);
    const button = hostDoc().getElementById('sys-settings-button');
    if (button && targets.indexOf(button) === -1) targets.push(button);

    drawerObserver = new Observer(function () {
        if (!ui.mounted) return;
        if (isDrawerOpen() && ui.dirty) onDrawerOpened();
    });
    for (const target of targets) {
        drawerObserver.observe(target, { attributes: true, attributeFilter: ['class'] });
    }

    // 兜底：抽屉动画结束后补一次渲染（class 可能加在别的节点上）
    const toggle = hostDoc().querySelector('#sys-settings-button .drawer-toggle');
    if (toggle) {
        toggle.addEventListener('click', function () {
            setTimeout(function () {
                if (ui.mounted && ui.dirty && isDrawerOpen()) onDrawerOpened();
            }, 320);
        });
    }
}

/** 酒馆自己往原生区插入新节点时，同样隐藏掉 */
function watchNativeChildren() {
    const root = nativeApiRoot();
    if (!root || nativeObserver) return;
    const Observer = hostWin().MutationObserver;
    if (!Observer) return;
    nativeObserver = new Observer(function (records) {
        if (!ui.mounted || !getState().settings.uiEnabled) return;
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (node.nodeType !== 1 || node.id === APP.PANEL_ID) continue;
                node.classList.add(NATIVE_LOCK_CLASS);
            }
        }
    });
    nativeObserver.observe(root, { childList: true });
}

/** 魔棒菜单入口：也是「界面优化被关掉后」唯一的回路 */
function addWandMenuItem() {
    const doc = hostDoc();
    const menu = doc.getElementById('extensionsMenu');
    if (!menu || wandMenuNode) return;
    wandMenuNode = el('div', {
        class: 'list-group-item flex-container flexGap5 interactable',
        tabindex: '0',
        title: '打开 API 管理器',
        onclick: function () {
            const settings = getState().settings;
            if (!settings.uiEnabled) {
                settings.uiEnabled = true;
                saveState(true);
            }
            const toggle = doc.querySelector('#sys-settings-button .drawer-toggle');
            if (toggle) toggle.click();
            setTimeout(function () {
                if (!ui.mounted) mountPanel();
                renderPanel();
            }, 260);
        },
    }, [
        el('div', { class: 'fa-solid fa-plug fa-fw extensionsMenuExtensionButton' }),
        el('span', { text: 'API 管理器' }),
    ]);
    menu.appendChild(wandMenuNode);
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
            const channel = getChannel(id) || getChannels().find(function (item) { return item.name === id; });
            if (!channel) return { ok: false, error: '渠道不存在' };
            switchToChannel(channel);
            return { ok: true };
        },
        createChannel: function (providerKey) { return createChannel(providerKey); },
        saveChannel: function (channel) { return upsertChannel(channel); },
        removeChannel: function (id) { removeChannel(id); notifyChannels(); },
        openEditor: function (id) { openChannelEditor(id ? getChannel(id) : null); },

        probe: function (id) {
            const channel = getChannel(id) || getActiveChannel();
            if (!channel) return Promise.resolve({ ok: false, error: '没有渠道' });
            return probeChannel(channel, resolveActiveKey(channel));
        },

        exportConfig: exportConfig,
        importConfig: importConfig,
        resetStats: function () {
            getState().stats = deepClone(DEFAULT_STATE.stats);
            saveState(true);
            notifyStats();
        },

        setUiEnabled: function (enabled) {
            const settings = getState().settings;
            if (settings.uiEnabled === !!enabled) return;
            toggleUi();
        },
        revealNative: function () { return revealNativeSettings(); },
        remount: function () { return mountPanel(); },
        checkUpdate: function () {
            const reload = hostWin().STAPIHotReload;
            return typeof reload === 'function' ? reload() : Promise.resolve({ status: 'local' });
        },

        native: {
            get settings() { return chatSettings(); },
            get context() { return ctx(); },
            headers: apiHeaders,
            applyChannel: applyChannel,
        },

        on: function (name, handler) {
            const listener = function (event) { handler(event.detail); };
            hostDoc().addEventListener('stam:' + name, listener);
            return function () { hostDoc().removeEventListener('stam:' + name, listener); };
        },

        /** 排查用：把当前状态打印到控制台并返回 */
        diagnose: function () {
            const root = nativeApiRoot();
            const panel = root && root.querySelector('#' + APP.PANEL_ID);
            const info = {
                version: APP.version,
                build: typeof BUILD_HASH === 'string' ? BUILD_HASH : '',
                hostIsParent: hostWin() !== window,
                hasContext: !!ctx(),
                rootFound: !!root,
                panelMounted: !!panel,
                drawerOpen: isDrawerOpen(),
                uiEnabled: getState().settings.uiEnabled,
                lastError: ui.lastError || '',
                channels: getChannels().length,
                nativeChildren: root ? Array.prototype.slice.call(root.children).map(function (node) {
                    return {
                        id: node.id || '(no-id)',
                        cls: String(node.className || '').slice(0, 60),
                        hidden: node.classList.contains(NATIVE_LOCK_CLASS),
                    };
                }) : [],
            };
            console.log('[ST-API] diagnose', info);
            return info;
        },

        /** 强制接管并挂载（界面优化被关掉时的回路） */
        show: function () {
            const settings = getState().settings;
            settings.uiEnabled = true;
            saveState(true);
            const ok = mountPanel();
            return { ok: ok, error: ui.lastError || '' };
        },
    };
    win.STAPIManager = api;
    try { window.STAPIManager = api; } catch (e) { }
}

/* ---------------- 清理 ---------------- */

function cleanup() {
    try { uninstallMeter(); } catch (e) { }
    try { if (drawerObserver) drawerObserver.disconnect(); } catch (e) { }
    try { if (nativeObserver) nativeObserver.disconnect(); } catch (e) { }
    drawerObserver = null;
    nativeObserver = null;
    try { unmountPanel(); } catch (e) { }
    try { while (openModals.length) closeModal(openModals[0]); } catch (e) { }
    try {
        if (wandMenuNode && wandMenuNode.parentNode) wandMenuNode.parentNode.removeChild(wandMenuNode);
    } catch (e) { }
    wandMenuNode = null;
    try {
        const style = hostDoc().getElementById(APP.STYLE_ID);
        if (style && style.parentNode) style.parentNode.removeChild(style);
    } catch (e) { }
    try { revealNativeSettings(); } catch (e) { }
    ui.mounted = false;
    booting = false;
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

    console.log('[ST-API] API 管理器 ' + APP.version + ' 已加载');
})();


})();
