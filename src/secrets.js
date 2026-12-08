/* ============================================================
 * 服务端密钥（secrets.json）读写封装
 * 与 ST 原生「管理 API 密钥」完全共用同一份数据，互相可见
 * ============================================================ */

async function secretFetch(path, body) {
    const res = await hostWin().fetch(path, {
        method: 'POST',
        headers: apiHeaders(),
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
    });
    return res;
}

/** 读取全部密钥状态：{ api_key_openai: [{id,label,value,active}] } */
async function readSecrets() {
    try {
        const res = await secretFetch('/api/secrets/read');
        if (!res.ok) return null;
        return await res.json();
    } catch (e) {
        console.warn('[ST-API] 读取密钥失败', e);
        return null;
    }
}

/** 列出某个密钥名下的所有条目（不会暴露明文） */
async function listSecrets(secretKey) {
    const all = await readSecrets();
    if (!all) return null;
    const list = all[secretKey];
    return Array.isArray(list) ? list : [];
}

async function addSecret(secretKey, value, label) {
    try {
        const res = await secretFetch('/api/secrets/write', { key: secretKey, value: value, label: label || '' });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.id ? data.id : null;
    } catch (e) {
        console.warn('[ST-API] 写入密钥失败', e);
        return null;
    }
}

async function removeSecret(secretKey, id) {
    try {
        const res = await secretFetch('/api/secrets/delete', { key: secretKey, id: id });
        return res.ok;
    } catch (e) {
        return false;
    }
}

/** 把某个密钥设为该供应商的当前激活密钥（服务端切换，下一次请求即生效） */
async function activateSecret(secretKey, id) {
    try {
        const res = await secretFetch('/api/secrets/rotate', { key: secretKey, id: id });
        return res.ok;
    } catch (e) {
        return false;
    }
}

async function renameSecret(secretKey, id, label) {
    try {
        const res = await secretFetch('/api/secrets/rename', { key: secretKey, id: id, label: label });
        return res.ok;
    } catch (e) {
        return false;
    }
}

function findActiveSecret(list) {
    if (!Array.isArray(list)) return null;
    return list.find(function (item) { return item && item.active; }) || null;
}
