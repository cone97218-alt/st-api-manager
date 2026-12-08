/* ============================================================
 * 主面板：接管酒馆「API」设置页
 * ============================================================ */

const uiState = {
    tab: 'channels',
    mounted: false,
    busy: new Set(),
    expandedPrices: false,
    logOpen: false,
};

let panelRenderTimer = 0;

function notifyUI(reason) {
    if (!uiState.mounted) return;
    clearTimeout(panelRenderTimer);
    panelRenderTimer = setTimeout(function () { renderPanel(); }, 60);
}

/* ---------------- 挂载 ---------------- */

function mountPanel() {
    const root = nativeApiRoot();
    if (!root) return false;
    let panel = root.querySelector('#' + APP.PANEL_ID);
    if (!panel) {
        panel = el('div', { id: APP.PANEL_ID, class: 'stam-panel' });
        root.insertBefore(panel, root.firstChild);
    }
    uiState.mounted = true;
    hideNativeSettings(true);
    try {
        renderPanel();
    } catch (err) {
        // 渲染失败就把原生界面还回去，绝不让用户失去入口
        console.error('[ST-API] 面板渲染失败，已还原原生设置', err);
        hideNativeSettings(false);
        throw err;
    }
    return true;
}

function unmountPanel() {
    const root = nativeApiRoot();
    if (!root) return;
    const panel = root.querySelector('#' + APP.PANEL_ID);
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    hideNativeSettings(false);
    uiState.mounted = false;
}

/* ---------------- 渲染 ---------------- */

function renderPanel() {
    const host = $('#' + APP.PANEL_ID);
    if (!host) return;
    const scrollTop = host.scrollTop;
    const frag = hostDoc().createDocumentFragment();

    frag.appendChild(renderHeader());

    const tabs = el('div', { class: 'stam-tabs' }, [
        tabBtn('channels', '渠道'),
        tabBtn('usage', '用量'),
        tabBtn('settings', '设置'),
    ]);
    frag.appendChild(tabs);

    if (uiState.tab === 'channels') frag.appendChild(renderChannelsTab());
    else if (uiState.tab === 'usage') frag.appendChild(renderUsageTab());
    else frag.appendChild(renderSettingsTab());

    host.textContent = '';
    host.appendChild(frag);
    host.scrollTop = scrollTop;
}

function tabBtn(key, label) {
    return el('div', {
        class: 'stam-tab' + (uiState.tab === key ? ' stam-on' : ''),
        text: label,
        onclick: function () {
            if (uiState.tab === key) return;
            uiState.tab = key;
            renderPanel();
        },
    });
}

function statusDotClass(channel) {
    if (!channel) return 'stam-dot stam-idle';
    const now = Date.now();
    if (channel.cooldownUntil && channel.cooldownUntil > now) return 'stam-dot stam-warn';
    if (channel.lastError) return 'stam-dot stam-bad';
    if (channel.lastOkAt) return 'stam-dot stam-ok';
    return 'stam-dot stam-idle';
}

function renderHeader() {
    const ch = getActiveChannel();
    const provider = ch ? PROVIDER_MAP[ch.provider] : null;

    const left = el('div', { class: 'stam-row stam-tight', style: { minWidth: '0' } });
    left.appendChild(el('div', { class: 'stam-dot ' + (ch ? statusDotClass(ch).replace('stam-dot ', '') : 'stam-idle') }));

    if (ch) {
        left.appendChild(el('div', { class: 'stam-ch-name', text: ch.name }));
        if (provider) left.appendChild(el('span', { class: 'stam-chip stam-accent', text: provider.label }));
        if (ch.model) left.appendChild(el('span', { class: 'stam-chip', text: ch.model }));
        left.appendChild(el('span', { class: 'stam-tiny', text: ch.latency ? fmtMs(ch.latency) : '未测速' }));
    } else {
        left.appendChild(el('div', { class: 'stam-ch-name', text: '还没有配置任何渠道' }));
    }

    const right = el('div', { class: 'stam-row stam-tight' }, [
        el('button', {
            class: 'stam-btn stam-sm',
            text: '测试',
            disabled: !ch,
            title: '向当前渠道发起连通性测试并拉取模型列表',
            onclick: function () { testChannelFlow(ch, this); },
        }),
        el('button', {
            class: 'stam-btn stam-sm',
            text: '新建渠道',
            onclick: function () { openChannelEditor(null); },
        }),
    ]);

    return el('div', { class: 'stam-head' }, [left, el('div', { class: 'stam-spacer' }), right]);
}

/* ---------------- 渠道页 ---------------- */

function renderChannelsTab() {
    const wrap = el('div', { class: 'stam-col', style: { gap: '8px' } });
    const channels = getChannels();
    const activeId = getState().activeChannelId;

    if (!channels.length) {
        wrap.appendChild(el('div', { class: 'stam-card' }, [
            el('div', { class: 'stam-ch-name', text: '开始配置你的第一条渠道' }),
            el('div', { class: 'stam-muted', text: '渠道 = 一个「供应商 + 地址 + 密钥池 + 模型」的组合。配置好之后，酒馆的所有请求都会自动使用它；其他插件读取到的仍然是酒馆原生设置。' }),
            el('div', { class: 'stam-row' }, [
                el('button', { class: 'stam-btn stam-primary', text: '新建渠道', onclick: function () { openChannelEditor(null); } }),
                el('button', { class: 'stam-btn', text: '导入配置', onclick: openImportDialog }),
            ]),
            el('div', { class: 'stam-muted', text: '提示：如果你只是想让多个密钥自动轮换，也可以先建一个渠道，把密钥逐个加进去。' }),
        ]));
    }

    for (const ch of channels) {
        wrap.appendChild(renderChannelCard(ch, ch.id === activeId));
    }

    if (channels.length) {
        wrap.appendChild(el('div', { class: 'stam-row' }, [
            el('button', { class: 'stam-btn stam-sm', text: '新建渠道', onclick: function () { openChannelEditor(null); } }),
            el('button', { class: 'stam-btn stam-sm', text: '导入', onclick: openImportDialog }),
            el('button', { class: 'stam-btn stam-sm', text: '导出', onclick: exportFlow }),
            el('div', { class: 'stam-spacer' }),
            el('span', { class: 'stam-tiny', text: channels.length + ' 条渠道' }),
        ]));
    }
    return wrap;
}

function renderChannelCard(ch, isActive) {
    const provider = PROVIDER_MAP[ch.provider] || { label: ch.provider };
    const keyCount = ch.keyMode === 'proxy' ? ch.keys.filter(function (k) { return k.enabled !== false; }).length : null;
    const busy = uiState.busy.has(ch.id);

    const title = el('div', { class: 'stam-ch-name', text: ch.name });
    const meta = el('div', { class: 'stam-ch-meta' }, [
        provider.label,
        ch.model ? ' · ' + ch.model : '',
        ch.baseUrl ? ' · ' + shortHost(ch.baseUrl) : '',
        keyCount !== null ? ' · ' + keyCount + ' 个密钥' : '',
        ch.latency ? ' · ' + fmtMs(ch.latency) : '',
    ]);

    const info = el('div', { class: 'stam-col', style: { minWidth: '0', gap: '2px' } }, [title, meta]);
    if (ch.lastError) {
        info.appendChild(el('div', { class: 'stam-tiny', style: { color: '#e08a8a' }, text: '上次失败：' + truncate(ch.lastError, 60) }));
    }

    const actions = el('div', { class: 'stam-row stam-tight' }, [
        el('button', {
            class: 'stam-btn stam-sm',
            text: busy ? '测试中' : '测试',
            disabled: busy,
            onclick: function (ev) { ev.stopPropagation(); testChannelFlow(ch, this); },
        }),
        el('button', {
            class: 'stam-btn stam-sm',
            text: '编辑',
            onclick: function (ev) { ev.stopPropagation(); openChannelEditor(ch); },
        }),
        el('div', {
            class: 'stam-switch' + (ch.enabled ? ' stam-on' : ''),
            title: ch.enabled ? '已启用（可参与故障转移）' : '已停用',
            onclick: function (ev) {
                ev.stopPropagation();
                ch.enabled = !ch.enabled;
                saveState(true);
                renderPanel();
            },
        }),
    ]);

    const card = el('div', {
        class: 'stam-ch' + (isActive ? ' stam-active' : ''),
        onclick: function () { switchToChannel(ch); },
        title: isActive ? '当前正在使用' : '点击切换到此渠道',
    }, [el('div', { class: 'stam-dot ' + statusDotClass(ch).replace('stam-dot ', '') }), info, actions]);

    return card;
}

function shortHost(url) {
    try {
        const u = new URL(url);
        return u.host;
    } catch (e) {
        return truncate(url, 24);
    }
}

/** 切换渠道：写入原生设置 + 设为当前 */
function switchToChannel(ch) {
    if (!ch) return;
    const res = applyChannel(ch);
    if (!res.ok) {
        toast(res.error, 'error');
        return;
    }
    setActiveChannel(ch.id);
    toast('已切换到「' + ch.name + '」', 'success');
    addLog('切换到渠道：' + ch.name, 'info');
    renderPanel();
}

/** 测试渠道：连通性 + 模型列表 */
async function testChannelFlow(ch, btn) {
    if (!ch || uiState.busy.has(ch.id)) return;
    uiState.busy.add(ch.id);
    if (btn) { btn.disabled = true; btn.textContent = '测试中'; }
    try {
        // 测试代理式渠道时，临时把它的密钥写进 oai_settings，测完恢复
        const before = chatSettings() ? {
            proxy_password: chatSettings().proxy_password,
            reverse_proxy: chatSettings().reverse_proxy,
        } : null;
        const key = resolveActiveKey(ch);
        if (ch.keyMode === 'proxy' && chatSettings()) {
            chatSettings().proxy_password = (key && key.value) || '';
            chatSettings().reverse_proxy = ch.baseUrl || '';
        }
        const result = await probeChannel(ch, key);
        if (before && chatSettings()) {
            chatSettings().proxy_password = before.proxy_password;
            chatSettings().reverse_proxy = before.reverse_proxy;
        }
        applyProbeResult(ch, result);
        if (result.ok) {
            toast('连接成功' + (result.latency ? '（' + fmtMs(result.latency) + '）' : '') +
                (result.models.length ? '，获取到 ' + result.models.length + ' 个模型' : ''), 'success');
            if (result.models.length && !ch.model) {
                openChannelEditor(ch);
            }
        } else {
            toast('连接失败：' + result.error, 'error');
            addLog('测试失败：' + ch.name + ' - ' + result.error, 'error');
        }
    } finally {
        uiState.busy.delete(ch.id);
        renderPanel();
    }
}

/* ---------------- 用量页 ---------------- */

function renderUsageTab() {
    const stats = getState().stats;
    const days = summarizeDays(stats, 7);
    const today = days[days.length - 1] || { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const total = stats.totals || { requests: 0, prompt: 0, completion: 0, cost: 0 };
    const maxReq = Math.max.apply(null, days.map(function (d) { return d.requests; }).concat([1]));

    const cards = el('div', { class: 'stam-card' }, [
        el('div', { class: 'stam-row' }, [
            statBlock('今日请求', fmtNum(today.requests) + ' 次'),
            statBlock('今日 Token', fmtNum(today.prompt + today.completion)),
            statBlock('今日花费', fmtCost(today.cost)),
        ]),
        el('div', { class: 'stam-bars' }, days.map(function (d) {
            return el('div', { class: 'stam-bar', title: d.key + '：' + d.requests + ' 次 / ' + fmtCost(d.cost) }, [
                el('i', { style: { height: Math.max(2, Math.round((d.requests / maxReq) * 52)) + 'px' } }),
                el('span', { text: d.label }),
            ]);
        })),
        el('div', { class: 'stam-muted', text: '累计：' + fmtNum(total.requests) + ' 次请求 · ' + fmtNum(total.prompt + total.completion) + ' tokens · ' + fmtCost(total.cost) }),
    ]);

    const recent = el('div', { class: 'stam-card' }, [
        el('div', { class: 'stam-row' }, [
            el('b', { text: '最近请求' }),
            el('div', { class: 'stam-spacer' }),
            el('button', {
                class: 'stam-btn stam-sm stam-ghost', text: '清空',
                onclick: function () {
                    const s = getState();
                    s.stats = deepClone(DEFAULT_STATE.stats);
                    saveState(true);
                    renderPanel();
                    toast('用量记录已清空', 'success');
                },
            }),
        ]),
        (stats.recent || []).slice(0, 12).map(function (r) {
            return el('div', { class: 'stam-row stam-tight', style: { fontSize: '.8em' } }, [
                el('span', { class: 'stam-dot ' + (r.ok ? 'stam-ok' : 'stam-bad') }),
                el('span', { text: truncate(r.model || '未知模型', 28), style: { flex: '1' } }),
                el('span', { class: 'stam-tiny', text: (r.prompt || 0) + ' + ' + (r.completion || 0) }),
                el('span', { class: 'stam-tiny', text: fmtCost(r.cost) }),
                el('span', { class: 'stam-tiny', text: fmtAgo(r.ts) }),
            ]);
        }),
        (!stats.recent || !stats.recent.length) ? el('div', { class: 'stam-muted', text: '还没有请求记录。' }) : null,
    ]);

    const priceBox = el('div', { class: 'stam-card' }, [
        el('div', { class: 'stam-row' }, [
            el('b', { text: '价格表（美元 / 每百万 token）' }),
            el('div', { class: 'stam-spacer' }),
            el('button', {
                class: 'stam-btn stam-sm stam-ghost',
                text: uiState.expandedPrices ? '收起' : '展开',
                onclick: function () { uiState.expandedPrices = !uiState.expandedPrices; renderPanel(); },
            }),
        ]),
        el('div', { class: 'stam-muted', text: '用于估算花费。模型名按「包含匹配」，例如填 claude-sonnet 就匹配所有 claude-sonnet-* 模型。' }),
    ]);
    if (uiState.expandedPrices) {
        const prices = Object.assign({}, DEFAULT_PRICES, getState().prices);
        for (const model of Object.keys(prices)) {
            priceBox.appendChild(el('div', { class: 'stam-row stam-tight' }, [
                el('span', { text: model, style: { flex: '1', fontSize: '.85em' } }),
                numberInput(prices[model].in, '输入', function (v) {
                    setPrice(model, 'in', v);
                }),
                numberInput(prices[model].out, '输出', function (v) {
                    setPrice(model, 'out', v);
                }),
            ]));
        }
        priceBox.appendChild(el('div', { class: 'stam-row' }, [
            el('input', { class: 'stam-input', placeholder: '新增模型名（如 gpt-4.1）', id: 'stam-new-price-model' }),
            el('button', {
                class: 'stam-btn stam-sm', text: '添加',
                onclick: function () {
                    const input = $('#stam-new-price-model');
                    const name = input ? String(input.value || '').trim() : '';
                    if (!name) return;
                    setPrice(name, 'in', 1);
                    setPrice(name, 'out', 2);
                    renderPanel();
                },
            }),
        ]));
    }

    return el('div', { class: 'stam-col', style: { gap: '8px' } }, [cards, recent, priceBox]);
}

function statBlock(label, value) {
    return el('div', { class: 'stam-col', style: { flex: '1', minWidth: '80px' } }, [
        el('div', { class: 'stam-tiny', text: label }),
        el('div', { style: { fontWeight: '600', fontSize: '1.05em' }, text: value }),
    ]);
}

function numberInput(value, title, onChange) {
    const input = el('input', {
        class: 'stam-input',
        type: 'number',
        step: '0.01',
        value: String(value),
        title: title,
        style: { width: '72px', flex: '0 0 auto' },
    });
    input.addEventListener('change', function () {
        onChange(Number(input.value) || 0);
    });
    return input;
}

function setPrice(model, side, value) {
    const s = getState();
    const current = s.prices[model] || Object.assign({}, priceFor(model, s.prices));
    current[side] = value;
    s.prices[model] = current;
    saveState();
}

/* ---------------- 设置页 ---------------- */

function renderSettingsTab() {
    const settings = getState().settings;
    const wrap = el('div', { class: 'stam-col', style: { gap: '8px' } });

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('b', { text: '接管状态' }),
        el('div', { class: 'stam-muted', text: '本脚本已完全接管酒馆的 API 设置页：原生设置区被隐藏（节点仍保留在页面里，供其它插件读取），本面板就是唯一的 API 入口。' }),
        el('div', { class: 'stam-row' }, [
            el('button', { class: 'stam-btn stam-sm', text: '重新从原生读取', onclick: function () {
                refreshCtx();
                toast('已重新读取酒馆设置', 'success');
                renderPanel();
            } }),
            el('button', { class: 'stam-btn stam-sm stam-ghost', text: '重新接管界面', onclick: function () {
                mountPanel();
                toast('已重新接管', 'success');
            } }),
        ]),
    ]));

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('b', { text: '故障转移' }),
        switchRow('失败时自动切换', '密钥失效、限流、服务异常时自动换下一个密钥或渠道', settings.failover, function (v) {
            settings.failover = v; saveState(true);
        }),
        switchRow('401/403/额度耗尽 → 换密钥', '', settings.rotateOn401, function (v) { settings.rotateOn401 = v; saveState(true); }),
        switchRow('429 限流 → 换密钥', '', settings.rotateOn429, function (v) { settings.rotateOn429 = v; saveState(true); }),
        switchRow('5xx / 网络异常 → 换渠道', '', settings.rotateOn5xx, function (v) { settings.rotateOn5xx = v; saveState(true); }),
        switchRow('切换时弹提示', '', settings.toastOnFailover, function (v) { settings.toastOnFailover = v; saveState(true); }),
        el('div', { class: 'stam-grid2' }, [
            field('最多尝试次数', el('input', {
                class: 'stam-input', type: 'number', min: '1', max: '6', value: String(settings.maxAttempts),
                onchange: function (e) { settings.maxAttempts = clamp(Number(e.target.value) || 3, 1, 6); saveState(); },
            })),
            field('重试间隔（毫秒）', el('input', {
                class: 'stam-input', type: 'number', min: '200', max: '10000', step: '100', value: String(settings.retryDelayMs),
                onchange: function (e) { settings.retryDelayMs = clamp(Number(e.target.value) || 800, 200, 10000); saveState(); },
            })),
            field('密钥冷却（秒）', el('input', {
                class: 'stam-input', type: 'number', min: '5', max: '3600', value: String(Math.round((settings.keyCooldownMs || 60000) / 1000)),
                onchange: function (e) { settings.keyCooldownMs = clamp(Number(e.target.value) || 60, 5, 3600) * 1000; saveState(); },
            })),
            field('渠道冷却（秒）', el('input', {
                class: 'stam-input', type: 'number', min: '10', max: '7200', value: String(Math.round((settings.channelCooldownMs || 120000) / 1000)),
                onchange: function (e) { settings.channelCooldownMs = clamp(Number(e.target.value) || 120, 10, 7200) * 1000; saveState(); },
            })),
        ]),
    ]));

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('b', { text: '用量统计' }),
        switchRow('记录每次请求的 token 与费用', '关闭后不统计，零额外开销', settings.statsEnabled, function (v) {
            settings.statsEnabled = v; saveState(true);
        }),
    ]));

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('b', { text: '配置管理' }),
        el('div', { class: 'stam-row' }, [
            el('button', { class: 'stam-btn stam-sm', text: '导出配置', onclick: exportFlow }),
            el('button', { class: 'stam-btn stam-sm', text: '导入配置', onclick: openImportDialog }),
            el('button', { class: 'stam-btn stam-sm', text: '复制 JSON', onclick: async function () {
                const ok = await copyText(exportConfig());
                toast(ok ? '配置已复制到剪贴板' : '复制失败', ok ? 'success' : 'error');
            } }),
        ]),
        el('div', { class: 'stam-muted', text: '导出内容包含密钥明文，请勿随意分享。' }),
    ]));

    wrap.appendChild(el('div', { class: 'stam-card' }, [
        el('div', { class: 'stam-row' }, [
            el('b', { text: '运行日志' }),
            el('div', { class: 'stam-spacer' }),
            el('button', {
                class: 'stam-btn stam-sm stam-ghost', text: uiState.logOpen ? '收起' : '展开',
                onclick: function () { uiState.logOpen = !uiState.logOpen; renderPanel(); },
            }),
        ]),
        uiState.logOpen ? el('div', { class: 'stam-log' }, (getState().logs || []).map(function (l) {
            return el('div', { class: l.level === 'error' ? 'stam-error' : l.level === 'warn' ? 'stam-warn' : '' }, [
                el('span', { text: new Date(l.ts).toLocaleTimeString('zh-CN') + '  ' }),
                el('span', { text: l.msg }),
            ]);
        })) : null,
        el('div', { class: 'stam-tiny', text: '版本 ' + APP.version + ' · 构建 ' + (typeof BUILD_HASH === 'string' ? BUILD_HASH : '') }),
    ]));

    return wrap;
}

function switchRow(label, desc, value, onChange) {
    const sw = el('div', {
        class: 'stam-switch' + (value ? ' stam-on' : ''),
        onclick: function () {
            const next = !sw.classList.contains('stam-on');
            sw.classList.toggle('stam-on', next);
            onChange(next);
        },
    });
    return el('div', { class: 'stam-row', style: { justifyContent: 'space-between' } }, [
        el('div', { class: 'stam-col', style: { flex: '1' } }, [
            el('div', { text: label }),
            desc ? el('div', { class: 'stam-tiny', text: desc }) : null,
        ]),
        sw,
    ]);
}

function field(label, control) {
    return el('div', { class: 'stam-field' }, [el('label', { text: label }), control]);
}

/* ---------------- 导入导出 ---------------- */

async function exportFlow() {
    const json = exportConfig();
    const ok = await copyText(json);
    if (!ok) {
        openTextDialog('导出配置', json);
        return;
    }
    toast('配置已复制到剪贴板（含密钥，请谨慎分享）', 'success');
    addLog('导出配置', 'info');
}

function openImportDialog() {
    openTextDialog('导入配置', '', function (text) {
        const res = importConfig(text);
        if (res.error) {
            toast('导入失败：' + res.error, 'error');
            return false;
        }
        toast('导入完成：新增 ' + res.added + ' 条，跳过 ' + res.skipped + ' 条', 'success');
        addLog('导入配置：新增 ' + res.added + ' 条', 'info');
        renderPanel();
        return true;
    });
}
