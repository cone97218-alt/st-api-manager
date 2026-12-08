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
