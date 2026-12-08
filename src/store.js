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
