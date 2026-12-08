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
