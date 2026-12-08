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
