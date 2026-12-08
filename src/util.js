/* ============================================================
 * 通用工具：DOM、格式化、存储、节流
 * ============================================================ */

/** HTML 转义（所有拼接进 innerHTML 的动态文本都必须过这里） */
function esc(value) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** 创建元素：el('div', {class:'x', onclick:fn}, [children...]) */
function el(tag, props, children) {
    const node = hostDoc().createElement(tag);
    if (props) {
        for (const key of Object.keys(props)) {
            const val = props[key];
            if (val === undefined || val === null || val === false) continue;
            if (key === 'class' || key === 'className') node.className = val;
            else if (key === 'text') node.textContent = val;
            else if (key === 'html') node.innerHTML = val;
            else if (key === 'style' && typeof val === 'object') Object.assign(node.style, val);
            else if (key.indexOf('on') === 0 && typeof val === 'function') node.addEventListener(key.slice(2), val);
            else if (key === 'dataset' && typeof val === 'object') Object.assign(node.dataset, val);
            else if (key in node && key !== 'list') {
                try { node[key] = val; } catch (e) { node.setAttribute(key, val); }
            } else node.setAttribute(key, val);
        }
    }
    if (children) {
        const list = Array.isArray(children) ? children : [children];
        for (const child of list) {
            if (child === null || child === undefined || child === false) continue;
            node.appendChild(typeof child === 'string' ? hostDoc().createTextNode(child) : child);
        }
    }
    return node;
}

function $(sel, root) {
    return (root || hostDoc()).querySelector(sel);
}

function $$(sel, root) {
    return Array.prototype.slice.call((root || hostDoc()).querySelectorAll(sel));
}

/** 数字美化：1234 -> 1,234；12345 -> 1.2万 */
function fmtNum(n) {
    const num = Number(n) || 0;
    if (Math.abs(num) >= 1e8) return (num / 1e8).toFixed(2) + ' 亿';
    if (Math.abs(num) >= 1e4) return (num / 1e4).toFixed(1) + ' 万';
    return num.toLocaleString('zh-CN');
}

/** 费用美化 */
function fmtCost(v) {
    const num = Number(v) || 0;
    if (num === 0) return '$0';
    if (num < 0.01) return '$' + num.toFixed(4);
    if (num < 1) return '$' + num.toFixed(3);
    return '$' + num.toFixed(2);
}

/** 时间美化：刚刚 / 5 分钟前 / 14:32 */
function fmtAgo(ts) {
    if (!ts) return '从未';
    const diff = Date.now() - ts;
    if (diff < 60e3) return '刚刚';
    if (diff < 3600e3) return Math.floor(diff / 60e3) + ' 分钟前';
    if (diff < 86400e3) return Math.floor(diff / 3600e3) + ' 小时前';
    const d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

/** 毫秒美化 */
function fmtMs(ms) {
    const n = Number(ms) || 0;
    if (n <= 0) return '--';
    if (n < 1000) return n + 'ms';
    return (n / 1000).toFixed(n < 10000 ? 1 : 0) + 's';
}

function debounce(fn, wait) {
    let timer = 0;
    return function () {
        const args = arguments;
        const self = this;
        clearTimeout(timer);
        timer = setTimeout(function () { fn.apply(self, args); }, wait);
    };
}

function throttle(fn, wait) {
    let last = 0;
    let timer = 0;
    return function () {
        const args = arguments;
        const self = this;
        const now = Date.now();
        const rest = wait - (now - last);
        if (rest <= 0) {
            clearTimeout(timer);
            timer = 0;
            last = now;
            fn.apply(self, args);
        } else if (!timer) {
            timer = setTimeout(function () {
                last = Date.now();
                timer = 0;
                fn.apply(self, args);
            }, rest);
        }
    };
}

function deepClone(obj) {
    try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return null; }
}

function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
}

/** 安全读取 localStorage JSON */
function readLS(key, fallback) {
    try {
        const raw = hostWin().localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch (e) {
        return fallback;
    }
}

function writeLS(key, value) {
    try {
        hostWin().localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (e) {
        console.warn('[ST-API] 写入本地存储失败（可能已满）', e);
        return false;
    }
}

/** 截断文本 */
function truncate(text, len) {
    const s = String(text || '');
    return s.length > len ? s.slice(0, len) + '…' : s;
}

/** 规范化 URL，用于比较（去掉尾部斜杠、统一小写主机名） */
function trimUrl(url) {
    return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

/** 复制到剪贴板（带降级） */
async function copyText(text) {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch (e) { /* 继续降级 */ }
    try {
        const d = hostDoc();
        const ta = d.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        d.body.appendChild(ta);
        ta.select();
        const ok = d.execCommand('copy');
        d.body.removeChild(ta);
        return ok;
    } catch (e) {
        return false;
    }
}
