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
