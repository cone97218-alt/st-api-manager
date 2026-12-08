/* ============================================================
 * 原生接口适配层：把渠道配置写进 ST 自己的 oai_settings，
 * 因此其它插件/脚本读取到的仍然是「酒馆原生配置」，无需任何适配
 * ============================================================ */

const NATIVE_LOCK_CLASS = 'stam-native-locked';

function nativeApiRoot() {
    return $('#rm_api_block');
}

/** 原生设置容器（我们要把它藏起来） */
function nativeSettingsContainer() {
    const root = nativeApiRoot();
    if (!root) return null;
    const kids = Array.prototype.slice.call(root.children);
    for (const node of kids) {
        if (node.id === APP.PANEL_ID) continue;
        if (node.classList && node.classList.contains('flex-container')) return node;
    }
    return null;
}

/** 确保酒馆处于「聊天补全」模式 */
function ensureChatCompletionMode() {
    const select = $('#main_api');
    if (!select) return false;
    if (select.value === 'openai') return true;
    select.value = 'openai';
    try {
        select.dispatchEvent(new (hostWin().Event)('change', { bubbles: true }));
    } catch (e) {
        try { if (hostWin().jQuery) hostWin().jQuery(select).trigger('change'); } catch (e2) { }
    }
    return true;
}

/** 把原生下拉/输入框的值同步成我们写入的值（不触发原生 change，避免副作用） */
function syncNativeDom(channel) {
    const provider = PROVIDER_MAP[channel.provider];
    if (!provider) return;
    const s = chatSettings();
    try {
        const sourceSel = $('#chat_completion_source');
        if (sourceSel && sourceSel.value !== channel.provider) sourceSel.value = channel.provider;
        if (provider.modelSelect) {
            const node = $(provider.modelSelect);
            if (node && channel.model) node.value = channel.model;
        }
        if (s) {
            const rp = $('#openai_reverse_proxy');
            if (rp) rp.value = s.reverse_proxy || '';
            const cUrl = $('#custom_api_url_text');
            if (cUrl) cUrl.value = s.custom_url || '';
            const pkey = $('#openai_proxy_access_key');
            if (pkey) pkey.value = s.proxy_password || '';
        }
    } catch (e) {
        console.warn('[ST-API] 同步原生控件失败', e);
    }
}

/** 触发原生控件 change（让 ST 自己的联动逻辑跑起来） */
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

/**
 * 应用渠道到酒馆原生设置。
 * @param {object} channel
 * @param {object} [key] 指定密钥（默认取当前应使用的密钥）
 * @returns {{ok:boolean, error?:string}}
 */
function applyChannel(channel, key) {
    if (!channel) return { ok: false, error: '渠道不存在' };
    const provider = PROVIDER_MAP[channel.provider];
    if (!provider) return { ok: false, error: '未知的供应商' };
    const s = chatSettings();
    if (!s) return { ok: false, error: '读不到酒馆设置（页面可能还没加载完）' };

    ensureChatCompletionMode();
    const activeKey = key || resolveActiveKey(channel);
    const prevSource = s.chat_completion_source;

    // 1) 供应商与模型
    s.chat_completion_source = channel.provider;
    if (channel.model) s[provider.modelField] = channel.model;

    // 2) 地址
    if (provider.url) {
        s[provider.url.field] = channel.baseUrl || '';
    }
    if (provider.key === 'custom' && channel.baseUrl) {
        s.custom_url = channel.baseUrl;
    }
    if (provider.proxy && channel.keyMode === 'proxy') {
        s.reverse_proxy = channel.baseUrl || '';
        s.proxy_password = (activeKey && activeKey.value) || '';
    } else if (provider.proxy) {
        // 服务端密钥模式下，酒馆会用“代理密码”覆盖服务端密钥，
        // 所以这里必须显式清掉反代，否则请求会带着旧密码发出去
        s.reverse_proxy = '';
        s.proxy_password = '';
    }

    // 3) 额外字段（高级用户手填的 JSON，例如 vertexai_region）
    if (channel.extra && typeof channel.extra === 'object') {
        for (const k of Object.keys(channel.extra)) {
            if (k === 'chat_completion_source') continue;
            s[k] = channel.extra[k];
        }
    }

    // 4) 保存 + 同步界面
    try {
        const c = ctx();
        if (c && typeof c.saveSettingsDebounced === 'function') c.saveSettingsDebounced();
    } catch (e) { }
    syncNativeDom(channel);
    if (prevSource !== channel.provider) triggerNativeChange('#chat_completion_source');
    return { ok: true };
}

/** 读取当前原生配置（用于判断是否被外部改过） */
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

/** 当前原生配置是否与某个渠道一致 */
function nativeMatches(channel) {
    const snap = readNativeSnapshot();
    if (!snap || !channel) return false;
    if (snap.provider !== channel.provider) return false;
    const provider = PROVIDER_MAP[channel.provider];
    if (provider && channel.model && snap.model !== channel.model) return false;
    if (channel.baseUrl && snap.baseUrl) {
        if (trimUrl(snap.baseUrl) !== trimUrl(channel.baseUrl)) return false;
    }
    return true;
}

/**
 * 隐藏原生设置区。
 * 只在「我们的面板确实挂在页面上」时才隐藏 —— 万一面板挂载失败，
 * 必须把原生界面还回去，否则用户会失去改 API 的入口。
 * 节点本身保留在 DOM 里（原生代码仍在 querySelector 它们），
 * 但视觉与交互上完全消失，且没有任何界面开关能让它回来。
 */
function hideNativeSettings(hidden) {
    const root = nativeApiRoot();
    if (!root) return;
    const container = nativeSettingsContainer();
    const panelMounted = !!root.querySelector('#' + APP.PANEL_ID);
    const hide = hidden !== false && panelMounted;
    if (container) {
        if (hide) container.classList.add(NATIVE_LOCK_CLASS);
        else container.classList.remove(NATIVE_LOCK_CLASS);
    }
    const title = root.querySelector('#title_api');
    if (title) title.textContent = hide ? 'API 管理器' : 'API';
}

/** 应急出口：把原生界面还原（只暴露在控制台，界面上没有入口） */
function revealNativeSettings() {
    const root = nativeApiRoot();
    if (!root) return false;
    const container = nativeSettingsContainer();
    if (container) container.classList.remove(NATIVE_LOCK_CLASS);
    const title = root.querySelector('#title_api');
    if (title) title.textContent = 'API';
    return true;
}

