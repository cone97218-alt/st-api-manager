/* ============================================================
 * 弹层：渠道编辑 / 价格表 / 导入导出 / 确认
 * ============================================================ */

let openModals = [];

function openModal(children, options) {
    const opts = options || {};
    const mask = el('div', { class: 'stam-mask' });
    const modal = el('div', { class: 'stam-modal' }, children);
    mask.appendChild(modal);
    mask.addEventListener('mousedown', function (event) {
        if (event.target === mask && opts.dismissable !== false) closeModal(mask);
    });
    hostDoc().body.appendChild(mask);
    openModals.push(mask);

    const onKey = function (event) {
        if (event.key === 'Escape') closeModal(mask);
    };
    hostDoc().addEventListener('keydown', onKey);
    mask.__onKey = onKey;
    return mask;
}

function closeModal(mask) {
    const target = mask || openModals[openModals.length - 1];
    if (!target) return;
    if (target.__onKey) hostDoc().removeEventListener('keydown', target.__onKey);
    if (target.parentNode) target.parentNode.removeChild(target);
    openModals = openModals.filter(function (item) { return item !== target; });
}

function modalHeader(title, mask) {
    return el('div', { class: 'stam-modal-hd' }, [
        el('b', { text: title }),
        el('button', {
            class: 'stam-icon', type: 'button', title: '关闭',
            onclick: function () { closeModal(mask); },
        }, [el('i', { class: 'fa-solid fa-xmark' })]),
    ]);
}

function iconBtn(icon, title, onClick, accent) {
    return el('button', {
        class: 'stam-icon' + (accent ? ' stam-accent' : ''),
        type: 'button',
        title: title,
        onclick: onClick,
    }, [el('i', { class: 'fa-solid fa-' + icon })]);
}

function fieldRow(label, control) {
    return el('div', { class: 'stam-field' }, [
        el('label', { text: label }),
        control,
    ]);
}

function textField(value, placeholder, onInput, type) {
    return el('input', {
        class: 'stam-input',
        type: type || 'text',
        value: value || '',
        placeholder: placeholder || '',
        autocomplete: 'off',
        oninput: function (event) { onInput(event.target.value); },
    });
}

/* ---------------- 渠道编辑 ---------------- */

function openChannelEditor(channel) {
    const isNew = !channel;
    const draft = channel ? deepClone(channel) : createChannel('custom');
    if (!draft) return;

    const mask = openModal([]);
    const modal = mask.querySelector('.stam-modal');

    function close() { closeModal(mask); }

    function commit() {
        if (draft.__extraText !== undefined) {
            const text = String(draft.__extraText || '').trim();
            if (!text) draft.extra = {};
            else {
                try {
                    draft.extra = JSON.parse(text);
                } catch (e) {
                    toast('额外字段不是合法 JSON', 'warning');
                }
            }
            delete draft.__extraText;
        }
        delete draft.__advanced;
    }

    function redraw() {
        const scroll = modal.scrollTop;
        commit();
        modal.textContent = '';
        modal.appendChild(modalHeader(isNew ? '新建渠道' : '编辑渠道', mask));

        const provider = PROVIDER_MAP[draft.provider];

        modal.appendChild(fieldRow('供应商', providerSelect(draft.provider, function (key) {
            draft.provider = key;
            const next = PROVIDER_MAP[key];
            draft.keyMode = next && next.proxy ? 'proxy' : 'secret';
            redraw();
        })));

        modal.appendChild(fieldRow('名称', textField(draft.name, (provider && provider.label) || '', function (value) {
            draft.name = value;
        })));

        if (provider && (provider.url || provider.proxy)) {
            const urlField = provider.url || { label: '地址', placeholder: 'https://example.com/v1' };
            modal.appendChild(fieldRow(urlField.label, textField(draft.baseUrl, urlField.placeholder, function (value) {
                draft.baseUrl = value.trim();
            })));
        }

        modal.appendChild(fieldRow('模型', modelField(draft, redraw)));

        if (provider && provider.proxy) {
            modal.appendChild(el('div', { class: 'stam-seg' }, [
                el('button', {
                    type: 'button',
                    class: draft.keyMode === 'proxy' ? '' : 'on',
                    text: '服务端',
                    onclick: function () { draft.keyMode = 'secret'; redraw(); },
                }),
                el('button', {
                    type: 'button',
                    class: draft.keyMode === 'proxy' ? 'on' : '',
                    text: '本地',
                    onclick: function () { draft.keyMode = 'proxy'; redraw(); },
                }),
            ]));
        } else {
            draft.keyMode = 'secret';
        }

        modal.appendChild(draft.keyMode === 'proxy' ? localKeyList(draft, redraw) : serverKeyList(draft, redraw));

        modal.appendChild(el('div', { class: 'stam-row' }, [
            el('span', { text: '高级' }),
            iconBtn(draft.__advanced ? 'chevron-up' : 'chevron-down', '高级参数', function () {
                draft.__advanced = !draft.__advanced;
                redraw();
            }),
        ]));

        if (draft.__advanced) {
            modal.appendChild(fieldRow('优先级', el('input', {
                class: 'stam-input', type: 'number', value: String(draft.priority || 0),
                oninput: function (event) { draft.priority = Number(event.target.value) || 0; },
            })));
            modal.appendChild(fieldRow('额外字段', el('textarea', {
                class: 'stam-textarea',
                placeholder: '{ "vertexai_region": "us-central1" }',
                value: extraText(draft.extra),
                oninput: function (event) { draft.__extraText = event.target.value; },
            })));
        }

        modal.appendChild(el('div', { class: 'stam-row' }, [
            !isNew ? iconBtn('trash', '删除渠道', function () {
                openConfirm('删除「' + draft.name + '」？', function () {
                    removeChannel(draft.id);
                    close();
                    notifyChannels();
                });
            }) : el('span'),
            el('div', { class: 'stam-hd-actions' }, [
                iconBtn('plug', '测试', async function () {
                    commit();
                    const result = await probeChannel(draft, resolveActiveKey(draft));
                    if (!result.ok) {
                        toast(result.error, 'error');
                        return;
                    }
                    if (result.models && result.models.length) {
                        draft.models = result.models;
                        draft.modelsAt = Date.now();
                        if (!draft.model) draft.model = result.models[0];
                        redraw();
                    }
                    toast('连接正常 ' + fmtMs(result.latency), 'success');
                }),
                iconBtn('floppy-disk', '保存', function () {
                    commit();
                    if (!draft.name) draft.name = (PROVIDER_MAP[draft.provider] || {}).label || '未命名';
                    const saved = upsertChannel(draft);
                    if (saved) {
                        applyChannel(saved);
                        setActiveChannel(saved.id);
                    }
                    close();
                    notifyChannels();
                }, true),
            ]),
        ]));

        modal.scrollTop = scroll;
    }

    redraw();
}

function extraText(extra) {
    try {
        return extra && Object.keys(extra).length ? JSON.stringify(extra, null, 2) : '';
    } catch (e) {
        return '';
    }
}

function providerSelect(current, onChange) {
    const groups = {};
    for (const provider of PROVIDERS) {
        (groups[provider.group] || (groups[provider.group] = [])).push(provider);
    }
    const select = el('select', { class: 'stam-select' });
    for (const name of Object.keys(groups)) {
        const group = el('optgroup', { label: name });
        for (const provider of groups[name]) {
            group.appendChild(el('option', {
                value: provider.key,
                text: provider.label,
                selected: provider.key === current,
            }));
        }
        select.appendChild(group);
    }
    select.value = current;
    select.addEventListener('change', function () { onChange(select.value); });
    return select;
}

function modelField(draft, redraw) {
    const listId = 'stam-models-' + draft.id;
    const input = el('input', {
        class: 'stam-input',
        value: draft.model || '',
        placeholder: '模型名',
        list: listId,
        autocomplete: 'off',
        oninput: function (event) { draft.model = event.target.value.trim(); },
    });
    const list = el('datalist', { id: listId });
    for (const model of (draft.models || [])) list.appendChild(el('option', { value: model }));

    return el('div', { class: 'stam-actions', style: { flexWrap: 'nowrap' } }, [
        input,
        list,
        iconBtn('rotate', '拉取模型', async function () {
            const result = await probeChannel(draft, resolveActiveKey(draft));
            if (!result.ok) {
                toast(result.error, 'error');
                return;
            }
            if (!result.models.length) {
                toast('该接口不返回模型列表', 'warning');
                return;
            }
            draft.models = result.models;
            draft.modelsAt = Date.now();
            if (!draft.model) draft.model = result.models[0];
            toast('获取 ' + result.models.length + ' 个模型', 'success');
            redraw();
        }),
    ]);
}

/* ---------------- 密钥 ---------------- */

function localKeyList(draft, redraw) {
    const wrap = el('div', { class: 'stam-body' });
    for (const key of draft.keys) {
        wrap.appendChild(el('div', { class: 'stam-key' + (key.enabled === false ? ' off' : '') }, [
            el('div', { class: 'stam-key-main' }, [
                el('div', { class: 'stam-key-title', text: key.label || '未命名' }),
                el('div', { class: 'stam-key-sub', text: maskKeyValue(key.value) }),
            ]),
            iconBtn(key.enabled === false ? 'toggle-off' : 'toggle-on', '启用/停用', function () {
                key.enabled = key.enabled === false;
                redraw();
            }),
            iconBtn('trash', '删除', function () {
                draft.keys = draft.keys.filter(function (item) { return item.id !== key.id; });
                redraw();
            }),
        ]));
    }

    const value = el('textarea', {
        class: 'stam-textarea',
        placeholder: '粘贴密钥，每行一个',
        oninput: function (event) { wrap.__value = event.target.value; },
    });
    const label = el('input', {
        class: 'stam-input', placeholder: '备注', autocomplete: 'off',
        oninput: function (event) { wrap.__label = event.target.value; },
    });

    wrap.appendChild(label);
    wrap.appendChild(value);
    wrap.appendChild(el('div', { class: 'stam-actions' }, [
        iconBtn('plus', '添加', function () {
            const lines = String(wrap.__value || '').split(/\r?\n/).map(function (line) {
                return line.trim();
            }).filter(Boolean);
            if (!lines.length) return;
            for (const line of lines) {
                draft.keys.push({
                    id: shortId('k'),
                    label: String(wrap.__label || '').trim(),
                    value: line,
                    enabled: true,
                    failCount: 0,
                    cooldownUntil: 0,
                });
            }
            redraw();
        }, true),
    ]));
    return wrap;
}

function maskKeyValue(value) {
    const text = String(value || '');
    if (!text) return '—';
    if (text.length <= 10) return '已设置';
    return text.slice(0, 5) + '…' + text.slice(-4);
}

function serverKeyList(draft, redraw) {
    const provider = PROVIDER_MAP[draft.provider];
    const wrap = el('div', { class: 'stam-body' });
    const listHost = el('div', { class: 'stam-body' }, [
        el('div', { class: 'stam-empty', text: '读取中' }),
    ]);
    wrap.appendChild(listHost);

    if (!provider || !provider.secret) {
        listHost.textContent = '';
        listHost.appendChild(el('div', { class: 'stam-empty', text: '该供应商不支持服务端密钥' }));
        return wrap;
    }

    const input = el('input', {
        class: 'stam-input', type: 'password', placeholder: '新密钥', autocomplete: 'off',
        oninput: function (event) { wrap.__secret = event.target.value; },
    });

    wrap.appendChild(el('div', { class: 'stam-actions', style: { flexWrap: 'nowrap' } }, [
        input,
        iconBtn('plus', '添加到服务端', async function () {
            const value = String(wrap.__secret || '').trim();
            if (!value) return;
            const id = await addSecret(provider.secret, value, '');
            if (!id) {
                toast('保存失败', 'error');
                return;
            }
            input.value = '';
            wrap.__secret = '';
            refresh();
        }, true),
    ]));

    async function refresh() {
        const list = await listSecrets(provider.secret);
        listHost.textContent = '';
        if (!list) {
            listHost.appendChild(el('div', { class: 'stam-empty', text: '读取失败' }));
            return;
        }
        if (!list.length) {
            listHost.appendChild(el('div', { class: 'stam-empty', text: '还没有密钥' }));
            return;
        }
        for (const item of list) {
            listHost.appendChild(el('div', { class: 'stam-key' + (item.active ? '' : ' off') }, [
                el('div', { class: 'stam-key-main' }, [
                    el('div', { class: 'stam-key-title', text: item.label || '未命名' }),
                    el('div', { class: 'stam-key-sub', text: String(item.value || '') }),
                ]),
                !item.active ? iconBtn('check', '设为当前', async function () {
                    await activateSecret(provider.secret, item.id);
                    refresh();
                }) : null,
                iconBtn('trash', '删除', function () {
                    openConfirm('删除该密钥？', async function () {
                        await removeSecret(provider.secret, item.id);
                        refresh();
                    });
                }),
            ]));
        }
    }

    refresh();
    return wrap;
}

/* ---------------- 价格表 ---------------- */

function openPriceDialog() {
    const mask = openModal([]);
    const modal = mask.querySelector('.stam-modal');
    const prices = Object.assign({}, DEFAULT_PRICES, getState().prices);

    function persist() {
        const state = getState();
        for (const model of Object.keys(prices)) state.prices[model] = prices[model];
        saveState();
    }

    modal.appendChild(modalHeader('价格表', mask));
    modal.appendChild(el('div', { class: 'stam-body' }, Object.keys(prices).map(function (model) {
        return el('div', { class: 'stam-actions', style: { flexWrap: 'nowrap', alignItems: 'center' } }, [
            el('span', {
                text: model,
                style: { flex: '1', fontSize: '.82em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
            }),
            el('input', {
                class: 'stam-input', type: 'number', step: '0.01', value: String(prices[model].in),
                style: { width: '66px' },
                onchange: function (event) { prices[model].in = Number(event.target.value) || 0; persist(); },
            }),
            el('input', {
                class: 'stam-input', type: 'number', step: '0.01', value: String(prices[model].out),
                style: { width: '66px' },
                onchange: function (event) { prices[model].out = Number(event.target.value) || 0; persist(); },
            }),
        ]);
    })));
}

/* ---------------- 通用 ---------------- */

function openConfirm(message, onConfirm) {
    const mask = openModal([
        el('div', { class: 'stam-modal-hd' }, [el('b', { text: message })]),
        el('div', { class: 'stam-row' }, [
            el('span'),
            el('div', { class: 'stam-hd-actions' }, [
                iconBtn('xmark', '取消', function () { closeModal(mask); }),
                iconBtn('check', '确定', function () {
                    closeModal(mask);
                    if (typeof onConfirm === 'function') onConfirm();
                }, true),
            ]),
        ]),
    ]);
}

function openTextDialog(title, text, onConfirm) {
    const area = el('textarea', {
        class: 'stam-textarea',
        style: { minHeight: '160px' },
        value: text || '',
        readonly: !onConfirm,
    });

    const mask = openModal([
        modalHeader(title, null),
        area,
        el('div', { class: 'stam-row' }, [
            onConfirm ? iconBtn('paste', '粘贴', async function () {
                try {
                    const value = await navigator.clipboard.readText();
                    if (value) area.value = value;
                } catch (e) {
                    toast('无法读取剪贴板', 'warning');
                }
            }) : el('span'),
            el('div', { class: 'stam-hd-actions' }, [
                iconBtn('check', '确定', function () {
                    if (onConfirm && onConfirm(area.value) === false) return;
                    closeModal(mask);
                }, true),
            ]),
        ]),
    ]);

    const closeBtn = mask.querySelector('.stam-modal-hd .stam-icon');
    if (closeBtn) closeBtn.onclick = function () { closeModal(mask); };

    setTimeout(function () {
        try { area.focus(); area.select(); } catch (e) { }
    }, 30);
}
