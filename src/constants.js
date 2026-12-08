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
