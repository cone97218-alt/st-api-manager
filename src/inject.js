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
