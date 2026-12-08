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
