/* ============================================================
 * 主面板
 * 结构只建一次，之后只做局部更新；抽屉没打开时不做任何 DOM 工作。
 * ============================================================ */

const ui = { tab: 'channels', mounted: false, dirty: true, busy: '', frame: 0, lastError: '' };
let els = null;

function raf(fn) {
    const win = hostWin();
    if (win.requestAnimationFrame) return win.requestAnimationFrame(fn);
    return setTimeout(fn, 16);
}

function isDrawerOpen() {
    const root = nativeApiRoot();
    if (!root) return false;
    if (root.classList.contains('openDrawer')) return true;
    const drawer = root.closest('.drawer');
    if (drawer && drawer.classList.contains('openDrawer')) return true;
    return root.getBoundingClientRect().height > 0;
}

/* ---------------- 挂载 ---------------- */

function mountPanel() {
    try {
        const root = nativeApiRoot();
        if (!root) {
            ui.lastError = '找不到 #rm_api_block';
            return false;
        }
        let panel = root.querySelector('#' + APP.PANEL_ID);
        // 旧版本残留的面板结构对不上，直接重建，避免缺节点导致渲染中断
        if (panel && !panel.querySelector('[data-role="body"]')) {
            panel.parentNode.removeChild(panel);
            panel = null;
        }
        if (!panel) {
            panel = buildSkeleton();
            root.insertBefore(panel, root.firstChild);
        }
        els = {
            root: panel,
            dot: panel.querySelector('[data-role="dot"]'),
            title: panel.querySelector('[data-role="title"]'),
            sub: panel.querySelector('[data-role="sub"]'),
            body: panel.querySelector('[data-role="body"]'),
        };
        if (!els.body) {
            ui.lastError = '面板骨架缺少 body 节点';
            if (panel.parentNode) panel.parentNode.removeChild(panel);
            els = null;
            ui.mounted = false;
            revealNativeSettings();
            return false;
        }
        ui.mounted = true;
        ui.lastError = '';
        hideNativeSettings();
        try {
            renderAll(true);
        } catch (err) {
            // 渲染出错也要留住面板，并把原因写进面板里，方便用户截图反馈
            ui.lastError = (err && err.message) || String(err);
            console.error('[ST-API] 渲染失败', err);
            try {
                els.body.textContent = '';
                els.body.appendChild(el('div', { class: 'stam-empty', text: '渲染出错：' + ui.lastError }));
            } catch (e) { }
        }
        return true;
    } catch (err) {
        ui.lastError = (err && err.message) || String(err);
        console.error('[ST-API] 挂载失败', err);
        revealNativeSettings();
        return false;
    }
}

function unmountPanel() {
    const root = nativeApiRoot();
    if (!root) return;
    const panel = root.querySelector('#' + APP.PANEL_ID);
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    els = null;
    ui.mounted = false;
    hideNativeSettings();
}

function buildSkeleton() {
    // 静态模板：不含任何用户数据，几乎不会抛异常
    const panel = el('div', { id: APP.PANEL_ID, class: 'stam-panel' });
    panel.innerHTML = [
        '<div class="stam-hd">',
        '  <span class="stam-dot" data-role="dot"></span>',
        '  <div class="stam-hd-main">',
        '    <div class="stam-hd-title" data-role="title">API 管理器</div>',
        '    <div class="stam-hd-sub" data-role="sub"></div>',
        '  </div>',
        '  <div class="stam-hd-actions">',
        '    <button type="button" class="stam-icon" title="测试当前渠道" data-action="test"><i class="fa-solid fa-plug"></i></button>',
        '    <button type="button" class="stam-icon stam-accent" title="新建渠道" data-action="new"><i class="fa-solid fa-plus"></i></button>',
        '  </div>',
        '</div>',
        '<div class="stam-tabs">',
        '  <button type="button" class="stam-tab on" data-action="tab" data-tab="channels">渠道</button>',
        '  <button type="button" class="stam-tab" data-action="tab" data-tab="usage">用量</button>',
        '  <button type="button" class="stam-tab" data-action="tab" data-tab="settings">设置</button>',
        '</div>',
        '<div class="stam-body" data-role="body"></div>',
    ].join('');
    panel.addEventListener('click', onPanelClick);
    return panel;
}

/* ---------------- 事件 ---------------- */

const actions = {
    tab: function (node) {
        const tab = node.dataset.tab;
        if (!tab || tab === ui.tab) return;
        ui.tab = tab;
        renderBody();
        syncTabs();
    },
    new: function () { openChannelEditor(null); },
    edit: function (node) { openChannelEditor(getChannel(node.dataset.id)); },
    toggle: function (node) {
        const channel = getChannel(node.dataset.id);
        if (!channel) return;
        channel.enabled = !channel.enabled;
        saveState(true);
        renderBody();
    },
    test: function (node) { testChannel(node.dataset.id || (getActiveChannel() || {}).id); },
    switch: function (node) { switchToChannel(getChannel(node.dataset.id)); },
    'toggle-ui': function () { toggleUi(); },
    'toggle-stats': function () {
        const settings = getState().settings;
        settings.statsEnabled = !settings.statsEnabled;
        saveState(true);
        renderBody();
    },
    export: exportFlow,
    import: openImportDialog,
    update: checkForUpdate,
    prices: openPriceDialog,
    clear: function () {
        openConfirm('清空用量数据？', function () {
            getState().stats = deepClone(DEFAULT_STATE.stats);
            saveState(true);
            renderBody();
            toast('已清空', 'success');
        });
    },
};

function onPanelClick(event) {
    const node = event.target.closest('[data-action]');
    if (!node || !els || !els.root.contains(node)) return;
    const handler = actions[node.dataset.action];
    if (!handler) return;
    event.preventDefault();
    event.stopPropagation();
    handler(node);
}

function syncTabs() {
    if (!els) return;
    const tabs = els.root.querySelectorAll('.stam-tab');
    for (let i = 0; i < tabs.length; i++) {
        tabs[i].classList.toggle('on', tabs[i].dataset.tab === ui.tab);
    }
}

/* ---------------- 渲染 ---------------- */

function renderAll(force) {
    if (!ui.mounted || !els) return;
    patchHeader();
    renderBody(force);
    syncTabs();
    ui.dirty = false;
}

function renderPanel() {
    renderAll(true);
}

function patchHeader() {
    if (!els || !els.dot || !els.title) return;
    const channel = getActiveChannel();
    els.dot.className = 'stam-dot ' + (channel ? statusClass(channel) : '');
    els.title.textContent = channel ? channel.name : 'API 管理器';
    if (!els.sub) return;
    if (!channel) {
        els.sub.textContent = '尚未配置渠道';
        return;
    }
    const provider = PROVIDER_MAP[channel.provider];
    const parts = [];
    if (channel.model) parts.push(channel.model);
    if (provider) parts.push(provider.label);
    els.sub.textContent = parts.join(' · ');
}

function statusClass(channel) {
    if (channel.lastError) return 'bad';
    if (channel.lastOkAt) return 'ok';
    if (channel.latency) return 'warn';
    return '';
}

/**
 * 渲染当前页签。
 * @param {boolean} force 为 true 时忽略「抽屉是否打开」，用于首次挂载，
 *   避免抽屉开关事件没抓到时留下一个空面板。
 */
function renderBody(force) {
    if (!els || !els.body) return;
    const body = els.body;
    if (!force && !isDrawerOpen()) {
        ui.dirty = true;
        return;
    }
    body.textContent = '';
    if (ui.tab === 'usage') body.appendChild(buildUsage());
    else if (ui.tab === 'settings') body.appendChild(buildSettings());
    else body.appendChild(buildChannels());
    ui.dirty = false;
}

/* ---------------- 渠道页 ---------------- */

function buildChannels() {
    const wrap = el('div', { class: 'stam-body' });
    const channels = getChannels();
    const activeId = getState().activeChannelId;

    if (!channels.length) {
        wrap.appendChild(el('div', { class: 'stam-empty', text: '还没有渠道' }));
        wrap.appendChild(el('div', { class: 'stam-actions' }, [
            el('button', { class: 'stam-icon stam-accent', type: 'button', dataset: { action: 'new' }, title: '新建渠道' }, [
                el('i', { class: 'fa-solid fa-plus' }),
            ]),
            el('button', { class: 'stam-icon', type: 'button', dataset: { action: 'import' }, title: '导入配置' }, [
                el('i', { class: 'fa-solid fa-file-import' }),
            ]),
        ]));
        return wrap;
    }

    for (const channel of channels) {
        const provider = PROVIDER_MAP[channel.provider];
        const sub = [provider ? provider.label : channel.provider, channel.model, shortHost(channel.baseUrl)]
            .filter(Boolean).join(' · ');
        wrap.appendChild(el('div', {
            class: 'stam-item' + (channel.id === activeId ? ' on' : ''),
            dataset: { action: 'switch', id: channel.id },
            title: '切换到该渠道',
        }, [
            el('span', { class: 'stam-dot ' + statusClass(channel) }),
            el('div', { class: 'stam-item-main' }, [
                el('div', { class: 'stam-item-title', text: channel.name }),
                el('div', { class: 'stam-item-sub', text: sub }),
            ]),
            el('div', { class: 'stam-item-actions' }, [
                el('button', {
                    class: 'stam-icon' + (channel.enabled ? '' : ' off'),
                    type: 'button',
                    title: channel.enabled ? '停用' : '启用',
                    dataset: { action: 'toggle', id: channel.id },
                }, [el('i', { class: 'fa-solid fa-power-off' })]),
                el('button', {
                    class: 'stam-icon', type: 'button', title: '编辑',
                    dataset: { action: 'edit', id: channel.id },
                }, [el('i', { class: 'fa-solid fa-pen' })]),
            ]),
        ]));
    }

    wrap.appendChild(el('div', { class: 'stam-actions' }, [
        el('button', { class: 'stam-icon', type: 'button', title: '导出配置', dataset: { action: 'export' } }, [
            el('i', { class: 'fa-solid fa-file-export' }),
        ]),
        el('button', { class: 'stam-icon', type: 'button', title: '导入配置', dataset: { action: 'import' } }, [
            el('i', { class: 'fa-solid fa-file-import' }),
        ]),
    ]));
    return wrap;
}

function shortHost(url) {
    if (!url) return '';
    try {
        return new URL(url).host;
    } catch (e) {
        return truncate(url, 20);
    }
}

function switchToChannel(channel) {
    if (!channel) return;
    const result = applyChannel(channel);
    if (!result.ok) {
        toast(result.error, 'error');
        return;
    }
    setActiveChannel(channel.id);
    patchHeader();
    renderBody();
    toast('已切换：' + channel.name, 'success');
}

/* ---------------- 用量页 ---------------- */

function buildUsage() {
    const stats = getState().stats;
    const days = summarizeDays(stats, 7);
    const today = days[days.length - 1] || { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const totals = stats.totals || { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const max = Math.max.apply(null, days.map(function (d) { return d.requests; }).concat([1]));
    const wrap = el('div', { class: 'stam-body' });

    wrap.appendChild(el('div', { class: 'stam-stats' }, [
        statBlock(fmtNum(today.requests), '今日次数'),
        statBlock(fmtNum((today.prompt + today.completion) / 1000) + 'k', '今日 Token'),
        statBlock(fmtCost(today.cost), '今日花费'),
    ]));

    wrap.appendChild(el('div', { class: 'stam-bars' }, days.map(function (day) {
        return el('div', { class: 'stam-bar', title: day.key + ' · ' + day.requests + ' 次 · ' + fmtCost(day.cost) }, [
            el('i', { style: { height: Math.max(2, Math.round((day.requests / max) * 46)) + 'px' } }),
            el('span', { text: day.label }),
        ]);
    })));

    const rows = (stats.recent || []).slice(0, 12);
    if (rows.length) {
        wrap.appendChild(el('div', { class: 'stam-list' }, rows.map(function (row) {
            return el('div', { class: 'stam-list-row' }, [
                el('b', { text: row.model || '未知模型' }),
                el('span', { text: (row.prompt || 0) + '+' + (row.completion || 0) }),
                el('span', { text: fmtCost(row.cost) }),
                el('span', { text: fmtAgo(row.ts) }),
            ]);
        })));
    } else {
        wrap.appendChild(el('div', { class: 'stam-empty', text: '还没有记录' }));
    }

    wrap.appendChild(el('div', { class: 'stam-row' }, [
        el('span', { text: '累计 ' + fmtNum(totals.requests) + ' 次 · ' + fmtCost(totals.cost) }),
        el('div', { class: 'stam-hd-actions' }, [
            el('button', { class: 'stam-icon', type: 'button', title: '价格表', dataset: { action: 'prices' } }, [
                el('i', { class: 'fa-solid fa-tags' }),
            ]),
            el('button', { class: 'stam-icon', type: 'button', title: '清空', dataset: { action: 'clear' } }, [
                el('i', { class: 'fa-solid fa-trash' }),
            ]),
        ]),
    ]));
    return wrap;
}

function statBlock(value, label) {
    return el('div', { class: 'stam-stat' }, [
        el('b', { text: value }),
        el('span', { text: label }),
    ]);
}

/* ---------------- 设置页 ---------------- */

function buildSettings() {
    const settings = getState().settings;
    const wrap = el('div', { class: 'stam-body' });

    wrap.appendChild(switchRow('界面优化', settings.uiEnabled, 'toggle-ui', '关闭后恢复酒馆原生 API 界面'));
    wrap.appendChild(switchRow('用量统计', settings.statsEnabled, 'toggle-stats', '记录 token 与费用'));

    wrap.appendChild(el('div', { class: 'stam-sep' }));

    wrap.appendChild(el('div', { class: 'stam-actions' }, [
        el('button', { class: 'stam-icon', type: 'button', title: '导出', dataset: { action: 'export' } }, [
            el('i', { class: 'fa-solid fa-file-export' }),
        ]),
        el('button', { class: 'stam-icon', type: 'button', title: '导入', dataset: { action: 'import' } }, [
            el('i', { class: 'fa-solid fa-file-import' }),
        ]),
        el('button', { class: 'stam-icon', type: 'button', title: '检查更新', dataset: { action: 'update' } }, [
            el('i', { class: 'fa-solid fa-rotate' }),
        ]),
    ]));

    wrap.appendChild(el('div', { class: 'stam-row' }, [
        el('span', { text: '版本 ' + APP.version + ' · ' + (typeof BUILD_HASH === 'string' ? BUILD_HASH : '') }),
    ]));
    return wrap;
}

function switchRow(label, checked, action, title) {
    return el('div', {
        class: 'stam-row',
        title: title || label,
        style: { cursor: 'pointer' },
        dataset: { action: action },
    }, [
        el('span', { text: label }),
        el('div', { class: 'stam-switch' + (checked ? ' on' : '') }),
    ]);
}

function toggleUi() {
    const settings = getState().settings;
    settings.uiEnabled = !settings.uiEnabled;
    saveState(true);
    if (settings.uiEnabled) {
        mountPanel();
        toast('已开启界面优化', 'success');
    } else {
        unmountPanel();
        toast('已恢复原生界面', 'success');
    }
}

/* ---------------- 状态刷新（供外部调用） ---------------- */

let statsTimer = 0;

function notifyStats() {
    if (!ui.mounted || ui.tab !== 'usage' || !isDrawerOpen()) return;
    clearTimeout(statsTimer);
    statsTimer = setTimeout(function () {
        if (ui.tab === 'usage') renderBody();
    }, 400);
}

function notifyChannels() {
    if (!ui.mounted) return;
    if (!isDrawerOpen()) {
        ui.dirty = true;
        return;
    }
    if (ui.frame) return;
    ui.frame = raf(function () {
        ui.frame = 0;
        patchHeader();
        renderBody();
    });
}

/** 抽屉打开时补渲染 */
function onDrawerOpened() {
    if (!ui.mounted) return;
    renderAll();
}

/* ---------------- 测试 ---------------- */

async function testChannel(id) {
    const channel = id ? getChannel(id) : getActiveChannel();
    if (!channel) {
        toast('先选择渠道', 'warning');
        return;
    }
    if (ui.busy) return;
    ui.busy = channel.id;

    const result = await probeChannel(channel, resolveActiveKey(channel));
    ui.busy = '';

    if (!result.ok) {
        toast('连接失败：' + result.error, 'error');
        channel.lastError = result.error;
        saveState();
        notifyChannels();
        return;
    }

    channel.lastOkAt = Date.now();
    channel.lastError = '';
    channel.latency = result.latency;
    if (result.models && result.models.length) {
        channel.models = result.models.slice(0, 3000);
        channel.modelsAt = Date.now();
        if (!channel.model) channel.model = result.models[0];
    }
    saveState();
    notifyChannels();
    toast('连接正常 ' + fmtMs(result.latency) +
        (result.models && result.models.length ? ' · ' + result.models.length + ' 个模型' : ''), 'success');
}

/* ---------------- 更新 ---------------- */

async function checkForUpdate() {
    const reload = hostWin().STAPIHotReload || window.STAPIHotReload;
    if (typeof reload !== 'function') {
        toast('当前是本地版本，无更新通道', 'info');
        return;
    }
    toast('正在检查更新…', 'info');
    const result = await reload();
    if (!result || result.status === 'error') {
        toast('检查失败，请稍后再试', 'error');
    } else if (result.status === 'up-to-date') {
        toast('已是最新版本', 'success');
    } else if (result.status === 'updated') {
        toast('已更新到 ' + (result.hash || '最新版'), 'success');
    }
}

/* ---------------- 导入导出 ---------------- */

async function exportFlow() {
    const json = exportConfig();
    const ok = await copyText(json);
    if (ok) {
        toast('配置已复制', 'success');
        return;
    }
    openTextDialog('导出配置', json);
}

function openImportDialog() {
    openTextDialog('导入配置', '', function (text) {
        const result = importConfig(text);
        if (result.error) {
            toast(result.error, 'error');
            return false;
        }
        notifyChannels();
        toast('新增 ' + result.added + ' 条', 'success');
        return true;
    });
}
