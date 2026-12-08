/* ============================================================
 * 弹层：渠道编辑器 / 文本导入导出 / 密钥管理
 * ============================================================ */

let openModals = [];

function openModal(inner, options) {
    const opts = options || {};
    const mask = el('div', { class: 'stam-modal-mask' });
    const modal = el('div', { class: 'stam-modal' }, inner);
    mask.appendChild(modal);
    mask.addEventListener('mousedown', function (e) {
        if (e.target === mask && opts.dismissable !== false) closeModal(mask);
    });
    hostDoc().body.appendChild(mask);
    openModals.push(mask);

    // Esc 关闭
    function onKey(e) {
        if (e.key === 'Escape') {
            closeModal(mask);
            hostDoc().removeEventListener('keydown', onKey);
        }
    }
    hostDoc().addEventListener('keydown', onKey);
    mask.__onKey = onKey;
    return mask;
}

function closeModal(mask) {
    const target = mask || openModals[openModals.length - 1];
    if (!target) return;
    if (target.__onKey) hostDoc().removeEventListener('keydown', target.__onKey);
    if (target.parentNode) target.parentNode.removeChild(target);
    openModals = openModals.filter(function (m) { return m !== target; });
}

function modalHead(title, onClose) {
    return el('div', { class: 'stam-modal-head' }, [
        el('h4', { text: title }),
        el('div', { class: 'stam-spacer' }),
        el('button', { class: 'stam-btn stam-sm stam-ghost', text: '关闭', onclick: onClose || function () { closeModal(); } }),
    ]);
}

/* ---------------- 渠道编辑器 ---------------- */

function openChannelEditor(channel) {
    const isNew = !channel;
    const draft = channel ? deepClone(channel) : createChannel('custom');
    if (!draft) return;

    const body = el('div', { class: 'stam-col', style: { gap: '10px' } });
    const mask = openModal([], { dismissable: false });
    const modal = mask.querySelector('.stam-modal');

    function close() { closeModal(mask); }

    function redraw() {
        modal.textContent = '';
        modal.appendChild(modalHead(isNew ? '新建渠道' : '编辑渠道：' + draft.name, close));
        const inner = el('div', { class: 'stam-col', style: { gap: '10px' } });

        // 基本
        inner.appendChild(el('div', { class: 'stam-grid2' }, [
            field('渠道名称', textInput(draft.name, '例如：中转 A / 官方 Claude', function (v) {
                draft.name = v;
            })),
            field('供应商', providerSelect(draft.provider, function (key) {
                draft.provider = key;
                const p = PROVIDER_MAP[key];
                draft.keyMode = p && p.proxy ? 'proxy' : 'secret';
                if (p && p.hint) toast(p.hint, 'info');
                redraw();
            })),
        ]));

        const provider = PROVIDER_MAP[draft.provider];

        // 地址
        if (provider && (provider.url || provider.proxy)) {
            const needUrl = provider.url || (provider.keyMode !== 'secret');
            inner.appendChild(field(
                provider.url ? provider.url.label : '反代地址（可选）',
                el('input', {
                    class: 'stam-input',
                    placeholder: (provider.url && provider.url.placeholder) || 'https://your-proxy.example.com/v1',
                    value: draft.baseUrl || '',
                    oninput: function (e) { draft.baseUrl = e.target.value.trim(); },
                }),
            ));
            if (provider.key === 'custom') {
                inner.appendChild(el('div', { class: 'stam-tiny', text: '自定义源：地址填到酒馆的「自定义端点」，密钥必须保存到酒馆服务端（下方「服务端密钥」）。' }));
            }
        }

        // 模型
        inner.appendChild(field('模型', modelPicker(draft, redraw)));

        // 密钥
        inner.appendChild(keySection(draft, redraw));

        // 高级
        inner.appendChild(el('div', { class: 'stam-card' }, [
            el('div', { class: 'stam-row', style: { justifyContent: 'space-between' } }, [
                el('b', { text: '优先级与高级参数' }),
                el('button', {
                    class: 'stam-btn stam-sm stam-ghost',
                    text: draft.__advOpen ? '收起' : '展开',
                    onclick: function () { draft.__advOpen = !draft.__advOpen; redraw(); },
                }),
            ]),
            draft.__advOpen ? el('div', { class: 'stam-col', style: { gap: '6px' } }, [
                field('优先级（数字越大越优先被选中）', el('input', {
                    class: 'stam-input', type: 'number', value: String(draft.priority || 0),
                    oninput: function (e) { draft.priority = Number(e.target.value) || 0; },
                })),
                field('额外请求字段（JSON，可留空）', el('textarea', {
                    class: 'stam-textarea',
                    placeholder: '{ "vertexai_region": "us-central1" }',
                    value: (function () {
                        try { return Object.keys(draft.extra || {}).length ? JSON.stringify(draft.extra, null, 2) : ''; } catch (e) { return ''; }
                    })(),
                    oninput: function (e) { draft.__extraText = e.target.value; },
                })),
                el('div', { class: 'stam-tiny', text: '这里的字段会被写进酒馆原生设置，也会随故障转移一起切换。' }),
            ]) : null,
        ]));

        inner.appendChild(el('div', { class: 'stam-row', style: { justifyContent: 'space-between' } }, [
            el('div', { class: 'stam-row' }, [
                el('button', {
                    class: 'stam-btn stam-sm',
                    text: '测试连接',
                    onclick: async function (ev) {
                        const btn = ev.currentTarget;
                        btn.disabled = true;
                        btn.textContent = '测试中...';
                        try {
                            commitDraft();
                            const res = await probeChannel(draft, resolveActiveKey(draft));
                            if (res.ok) {
                                toast('连接成功（' + fmtMs(res.latency) + '）' + (res.models.length ? '，' + res.models.length + ' 个模型' : ''), 'success');
                                if (res.models.length) {
                                    draft.models = res.models;
                                    draft.modelsAt = Date.now();
                                    if (!draft.model) draft.model = res.models[0];
                                    redraw();
                                }
                            } else {
                                toast('连接失败：' + res.error, 'error');
                            }
                        } finally {
                            btn.disabled = false;
                            btn.textContent = '测试连接';
                        }
                    },
                }),
                el('button', {
                    class: 'stam-btn stam-sm',
                    text: '测试消息',
                    title: '真正发一条极短消息，验证模型可用',
                    onclick: async function (ev) {
                        const btn = ev.currentTarget;
                        btn.disabled = true;
                        btn.textContent = '发送中...';
                        try {
                            commitDraft();
                            const res = await testMessage(draft, resolveActiveKey(draft));
                            toast(res.ok ? '模型可用，返回：' + (res.text || '(空)') : '失败：' + res.error, res.ok ? 'success' : 'error');
                        } finally {
                            btn.disabled = false;
                            btn.textContent = '测试消息';
                        }
                    },
                }),
            ]),
            el('div', { class: 'stam-row' }, [
                !isNew ? el('button', {
                    class: 'stam-btn stam-sm stam-danger',
                    text: '删除渠道',
                    onclick: function () {
                        openConfirm('删除渠道「' + draft.name + '」？', function () {
                            removeChannel(draft.id);
                            close();
                            renderPanel();
                            toast('已删除', 'success');
                        });
                    },
                }) : null,
                el('button', {
                    class: 'stam-btn stam-primary',
                    text: isNew ? '创建' : '保存',
                    onclick: function () {
                        commitDraft();
                        if (!draft.name) draft.name = (PROVIDER_MAP[draft.provider] || {}).label || '未命名渠道';
                        const saved = upsertChannel(draft);
                        if (saved && (isNew || getState().activeChannelId === saved.id)) {
                            applyChannel(saved);
                            setActiveChannel(saved.id);
                        }
                        close();
                        renderPanel();
                        toast(isNew ? '渠道已创建并启用' : '已保存', 'success');
                    },
                }),
            ]),
        ]));

        modal.appendChild(inner);
    }

    function commitDraft() {
        if (draft.__extraText !== undefined) {
            const text = String(draft.__extraText || '').trim();
            if (!text) draft.extra = {};
            else {
                try {
                    draft.extra = JSON.parse(text);
                } catch (e) {
                    toast('额外字段不是合法 JSON，已忽略', 'warning');
                }
            }
            delete draft.__extraText;
        }
        delete draft.__advOpen;
    }

    redraw();
}

function textInput(value, placeholder, onChange) {
    return el('input', {
        class: 'stam-input',
        value: value || '',
        placeholder: placeholder || '',
        oninput: function (e) { onChange(e.target.value); },
    });
}

function providerSelect(current, onChange) {
    const groups = {};
    for (const p of PROVIDERS) {
        (groups[p.group] || (groups[p.group] = [])).push(p);
    }
    const select = el('select', { class: 'stam-select' });
    for (const groupName of Object.keys(groups)) {
        const og = el('optgroup', { label: groupName });
        for (const p of groups[groupName]) {
            og.appendChild(el('option', { value: p.key, text: p.label, selected: p.key === current }));
        }
        select.appendChild(og);
    }
    select.value = current;
    select.addEventListener('change', function () { onChange(select.value); });
    return select;
}

function modelPicker(draft, redraw) {
    const wrap = el('div', { class: 'stam-col', style: { gap: '6px' } });
    const listId = 'stam-models-' + draft.id;

    const input = el('input', {
        class: 'stam-input',
        value: draft.model || '',
        placeholder: '手动输入模型名，或点「拉取模型」',
        list: listId,
        oninput: function (e) { draft.model = e.target.value.trim(); },
    });
    const datalist = el('datalist', { id: listId });
    for (const m of (draft.models || [])) datalist.appendChild(el('option', { value: m }));

    wrap.appendChild(input);
    wrap.appendChild(datalist);
    wrap.appendChild(el('div', { class: 'stam-row' }, [
        el('button', {
            class: 'stam-btn stam-sm',
            text: '拉取模型',
            onclick: async function (ev) {
                const btn = ev.currentTarget;
                btn.disabled = true;
                btn.textContent = '拉取中...';
                try {
                    const res = await probeChannel(draft, resolveActiveKey(draft));
                    if (!res.ok) {
                        toast('拉取失败：' + res.error, 'error');
                        return;
                    }
                    if (!res.models.length) {
                        toast('该供应商不返回模型列表，请手动填写（可参考供应商文档）', 'warning');
                        return;
                    }
                    draft.models = res.models;
                    draft.modelsAt = Date.now();
                    if (!draft.model) draft.model = res.models[0];
                    toast('已获取 ' + res.models.length + ' 个模型', 'success');
                    redraw();
                } finally {
                    btn.disabled = false;
                    btn.textContent = '拉取模型';
                }
            },
        }),
        el('span', { class: 'stam-tiny', text: draft.models && draft.models.length ? ('已缓存 ' + draft.models.length + ' 个 · ' + fmtAgo(draft.modelsAt)) : '还没有缓存模型列表' }),
    ]));
    return wrap;
}

function keySection(draft, redraw) {
    const provider = PROVIDER_MAP[draft.provider];
    const card = el('div', { class: 'stam-card' });
    card.appendChild(el('div', { class: 'stam-row' }, [
        el('b', { text: '密钥池' }),
        el('div', { class: 'stam-spacer' }),
        el('span', { class: 'stam-chip', text: draft.keyMode === 'proxy' ? '本地存储' : '酒馆服务端' }),
    ]));

    if (!provider) return card;

    if (provider.key === 'custom' || !provider.proxy) {
        draft.keyMode = 'secret';
    }

    if (provider.proxy) {
        card.appendChild(el('div', { class: 'stam-row' }, [
            el('button', {
                class: 'stam-btn stam-sm' + (draft.keyMode !== 'proxy' ? ' stam-primary' : ''),
                text: '服务端密钥（推荐）',
                title: '密钥保存在酒馆服务端 secrets.json，与原生「管理 API 密钥」共用',
                onclick: function () { draft.keyMode = 'secret'; redraw(); },
            }),
            el('button', {
                class: 'stam-btn stam-sm' + (draft.keyMode === 'proxy' ? ' stam-primary' : ''),
                text: '本地代理密码',
                title: '密钥作为代理密码随请求发送，适合「官方供应商 + 自建反代」的玩法',
                onclick: function () { draft.keyMode = 'proxy'; redraw(); },
            }),
        ]));
    }

    if (draft.keyMode === 'proxy') {
        card.appendChild(el('div', { class: 'stam-muted', text: '密钥以「代理密码」的方式随请求发送，支持任意第三方地址；密钥保存在本机浏览器里。' }));
        card.appendChild(proxyKeyList(draft, redraw));
    } else {
        card.appendChild(el('div', { class: 'stam-muted', text: '密钥保存在酒馆服务端（secrets.json），与原生「管理 API 密钥」是同一份数据，不会出现在浏览器里。' }));
        if (provider.proxy) {
            card.appendChild(el('div', { class: 'stam-tiny', text: '注意：服务端密钥模式下不经过反代地址 —— 酒馆会用「代理密码」覆盖服务端密钥，所以上面的地址会被忽略。' }));
        }
        card.appendChild(secretKeyList(draft, redraw));
    }
    return card;
}

function proxyKeyList(draft, redraw) {
    const wrap = el('div', { class: 'stam-col', style: { gap: '6px' } });
    if (!draft.keys.length) {
        wrap.appendChild(el('div', { class: 'stam-tiny', text: '还没有密钥。可以在下面粘贴多个，每行一个。' }));
    }
    for (const key of draft.keys) {
        wrap.appendChild(el('div', { class: 'stam-key' }, [
            el('div', {
                class: 'stam-switch' + (key.enabled !== false ? ' stam-on' : ''),
                onclick: function () {
                    key.enabled = key.enabled === false;
                    redraw();
                },
            }),
            el('div', { class: 'stam-col', style: { minWidth: '0' } }, [
                el('div', { text: key.label || maskKeyLocal(key.value), style: { fontSize: '.88em' } }),
                el('div', { class: 'stam-tiny', text: maskKeyLocal(key.value) + (key.cooldownUntil > Date.now() ? ' · 冷却中' : '') }),
            ]),
            el('button', {
                class: 'stam-btn stam-sm stam-ghost',
                text: '删除',
                onclick: function () {
                    draft.keys = draft.keys.filter(function (k) { return k.id !== key.id; });
                    redraw();
                },
            }),
        ]));
    }

    const labelInput = el('input', { class: 'stam-input', placeholder: '备注（可空），例如：号池 1 号' });
    const valueInput = el('textarea', {
        class: 'stam-textarea',
        placeholder: '粘贴密钥，每行一个（sk-xxx）',
        style: { minHeight: '54px' },
    });
    wrap.appendChild(el('div', { class: 'stam-col', style: { gap: '4px' } }, [
        labelInput,
        valueInput,
        el('button', {
            class: 'stam-btn stam-sm stam-primary',
            text: '添加密钥',
            onclick: function () {
                const lines = String(valueInput.value || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
                if (!lines.length) { toast('请先粘贴密钥', 'warning'); return; }
                for (const line of lines) {
                    draft.keys.push({
                        id: shortId('k'),
                        label: labelInput.value || '',
                        value: line,
                        enabled: true,
                        failCount: 0,
                        cooldownUntil: 0,
                    });
                }
                valueInput.value = '';
                labelInput.value = '';
                toast('已添加 ' + lines.length + ' 个密钥（保存后生效）', 'success');
                redraw();
            },
        }),
    ]));
    return wrap;
}

function maskKeyLocal(value) {
    const s = String(value || '');
    if (!s) return '（空）';
    if (s.length <= 10) return '已设置';
    return s.slice(0, 6) + '…' + s.slice(-4);
}

function secretKeyList(draft, redraw) {
    const provider = PROVIDER_MAP[draft.provider];
    const wrap = el('div', { class: 'stam-col', style: { gap: '6px' } });
    const listHost = el('div', { class: 'stam-col', style: { gap: '6px' } }, [
        el('div', { class: 'stam-tiny', text: '读取中...' }),
    ]);
    wrap.appendChild(listHost);

    const valueInput = el('input', {
        class: 'stam-input',
        type: 'password',
        placeholder: '粘贴新的 ' + (provider ? provider.label : '') + ' 密钥，回车保存',
        autocomplete: 'off',
    });
    const labelInput = el('input', { class: 'stam-input', placeholder: '备注（可空），例如：主号 / 备用' });
    const addBtn = el('button', {
        class: 'stam-btn stam-sm stam-primary',
        text: '添加到服务端',
        onclick: async function () {
            const value = String(valueInput.value || '').trim();
            if (!value) { toast('请先填写密钥', 'warning'); return; }
            addBtn.disabled = true;
            const id = await addSecret(provider.secret, value, String(labelInput.value || '').trim());
            addBtn.disabled = false;
            if (!id) {
                toast('保存失败（服务端拒绝）', 'error');
                return;
            }
            valueInput.value = '';
            labelInput.value = '';
            toast('已保存到酒馆服务端', 'success');
            refreshSecretList();
        },
    });
    wrap.appendChild(el('div', { class: 'stam-col', style: { gap: '4px' } }, [labelInput, valueInput, addBtn]));

    async function refreshSecretList() {
        listHost.textContent = '';
        if (!provider || !provider.secret) {
            listHost.appendChild(el('div', { class: 'stam-tiny', text: '该供应商不支持服务端密钥。' }));
            return;
        }
        const list = await listSecrets(provider.secret);
        if (!list) {
            listHost.appendChild(el('div', { class: 'stam-tiny', text: '读取失败，请检查酒馆是否正常运行。' }));
            return;
        }
        if (!list.length) {
            listHost.appendChild(el('div', { class: 'stam-tiny', text: '服务端还没有保存任何密钥。' }));
            return;
        }
        for (const item of list) {
            listHost.appendChild(el('div', { class: 'stam-key' + (item.active ? '' : ' stam-dead') }, [
                el('div', { class: 'stam-dot ' + (item.active ? 'stam-ok' : 'stam-idle'), title: item.active ? '当前激活' : '未激活' }),
                el('div', { class: 'stam-col', style: { minWidth: '0' } }, [
                    el('div', { text: (item.label || '未命名') + (item.active ? '（当前使用）' : ''), style: { fontSize: '.88em' } }),
                    el('div', { class: 'stam-tiny', text: String(item.value || '') }),
                ]),
                el('div', { class: 'stam-row stam-tight' }, [
                    !item.active ? el('button', {
                        class: 'stam-btn stam-sm',
                        text: '启用',
                        onclick: async function () {
                            const ok = await activateSecret(provider.secret, item.id);
                            toast(ok ? '已切换激活密钥' : '切换失败', ok ? 'success' : 'error');
                            refreshSecretList();
                        },
                    }) : null,
                    el('button', {
                        class: 'stam-btn stam-sm stam-ghost',
                        text: '删除',
                        onclick: function () {
                            openConfirm('删除这个服务端密钥？', async function () {
                                const ok = await removeSecret(provider.secret, item.id);
                                toast(ok ? '已删除' : '删除失败', ok ? 'success' : 'error');
                                refreshSecretList();
                            });
                        },
                    }),
                ]),
            ]));
        }
    }

    refreshSecretList();
    return wrap;
}

/* ---------------- 通用对话框 ---------------- */

function openConfirm(message, onYes) {
    const mask = openModal([
        el('div', { class: 'stam-modal-head' }, [el('h4', { text: '请确认' })]),
        el('div', { class: 'stam-muted', text: message }),
        el('div', { class: 'stam-modal-foot' }, [
            el('button', { class: 'stam-btn', text: '取消', onclick: function () { closeModal(mask); } }),
            el('button', {
                class: 'stam-btn stam-primary', text: '确定',
                onclick: function () {
                    closeModal(mask);
                    if (typeof onYes === 'function') onYes();
                },
            }),
        ]),
    ]);
}

function openTextDialog(title, text, onConfirm) {
    const area = el('textarea', {
        class: 'stam-textarea',
        style: { minHeight: '180px' },
        value: text || '',
        readonly: !onConfirm,
    });
    const mask = openModal([
        el('div', { class: 'stam-modal-head' }, [
            el('h4', { text: title }),
            el('div', { class: 'stam-spacer' }),
            onConfirm ? el('button', {
                class: 'stam-btn stam-sm', text: '从剪贴板粘贴',
                onclick: async function () {
                    try {
                        const txt = await navigator.clipboard.readText();
                        if (txt) area.value = txt;
                    } catch (e) {
                        toast('读取剪贴板被浏览器拒绝，请手动粘贴', 'warning');
                    }
                },
            }) : null,
        ]),
        area,
        el('div', { class: 'stam-modal-foot' }, [
            el('button', { class: 'stam-btn', text: '关闭', onclick: function () { closeModal(mask); } }),
            onConfirm ? el('button', {
                class: 'stam-btn stam-primary', text: '导入',
                onclick: function () {
                    const ok = onConfirm(area.value);
                    if (ok !== false) closeModal(mask);
                },
            }) : null,
        ]),
    ]);
    setTimeout(function () {
        try { area.focus(); area.select(); } catch (e) { }
    }, 30);
}
