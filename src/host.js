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
