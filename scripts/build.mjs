import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

// 拼接顺序即依赖顺序：后写的模块可以调用前面的函数（全部为函数声明/变量提升友好写法）
const MODULE_ORDER = [
    'constants.js',
    'logic.js',
    'util.js',
    'host.js',
    'secrets.js',
    'store.js',
    'native.js',
    'probe.js',
    'meter.js',
    'ui-styles.js',
    'ui-panel.js',
    'ui-editor.js',
    'index.js',
];

fs.mkdirSync(DIST, { recursive: true });

const parts = MODULE_ORDER.map((file) => {
    const full = path.join(SRC, file);
    if (!fs.existsSync(full)) throw new Error(`缺少源文件: ${file}`);
    return `// ===== MODULE: ${file} =====\n${fs.readFileSync(full, 'utf8')}\n`;
});

const raw = parts.join('\n');
const buildHash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 10);
const buildTime = new Date().toISOString();

const bundle = `/* ST API Manager | build ${buildHash} | ${buildTime} */
(function () {
'use strict';
const BUILD_HASH = ${JSON.stringify(buildHash)};
const BUILD_TIME = ${JSON.stringify(buildTime)};
${raw}
})();
`;

const bundlePath = path.join(DIST, 'st-api-manager.js');
fs.writeFileSync(bundlePath, bundle, 'utf8');

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
fs.writeFileSync(
    path.join(DIST, 'version.json'),
    JSON.stringify({ version: pkg.version, buildHash, buildTime, bundle: 'dist/st-api-manager.js' }, null, 2) + '\n',
    'utf8',
);

// 语法校验
try {
    execFileSync(process.execPath, ['--check', bundlePath], { stdio: 'inherit' });
} catch {
    console.error('[build] 语法校验失败');
    process.exit(1);
}

// 规范校验：禁止原生弹窗、彩色 emoji、以及未包裹的 await 顶层代码
const badDialogs = bundle.match(/\b(?:window|host|globalThis)?\.?(?:confirm|prompt)\s*\(/g) || [];
if (badDialogs.length) {
    console.error('[build] 禁止使用原生 confirm/prompt:', badDialogs.slice(0, 3));
    process.exit(1);
}
if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(bundle)) {
    console.error('[build] 禁止在脚本中使用彩色 emoji');
    process.exit(1);
}

const loader = buildLoader();
fs.writeFileSync(path.join(ROOT, 'loader.js'), loader, 'utf8');

console.log(`[build] OK hash=${buildHash} bundle=${(bundle.length / 1024).toFixed(1)}KB`);

function buildLoader() {
    return `/* ST API Manager - 热更新加载器（酒馆助手 / Tavern Helper 全局脚本）
 * 用法：把本文件全部内容粘贴进「酒馆助手 → 全局脚本」并启用，之后自动热更新。
 * 仓库：https://github.com/cone97218-alt/st-api-manager
 */
(function () {
    'use strict';
    var REPO = 'cone97218-alt/st-api-manager';
    var BRANCH = 'main';
    var BUNDLE_PATH = 'dist/st-api-manager.js';
    var VERSION_PATH = 'dist/version.json';
    var DB_NAME = 'st_api_manager_cache';
    var STORE = 'scripts';
    var KEY_BUNDLE = 'bundle_v1';
    var LS_HASH = 'st_api_manager_hash_v1';
    var RT = Symbol.for('st-api-manager-runtime');

    var host = (window.parent && window.parent !== window) ? window.parent : window;

    function openDB() {
        return new Promise(function (resolve, reject) {
            if (!host.indexedDB) { reject(new Error('no-indexeddb')); return; }
            var req = host.indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = function () {
                var db = req.result;
                if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
            };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error || new Error('idb-open')); };
        });
    }

    function readCache() {
        return openDB().then(function (db) {
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(STORE, 'readonly');
                    var rq = tx.objectStore(STORE).get(KEY_BUNDLE);
                    rq.onsuccess = function () { resolve(rq.result || null); };
                    rq.onerror = function () { resolve(null); };
                } catch (e) { resolve(null); }
            });
        }).catch(function () { return null; });
    }

    function writeCache(code, hash) {
        return openDB().then(function (db) {
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(STORE, 'readwrite');
                    tx.objectStore(STORE).put({ code: code, hash: hash }, KEY_BUNDLE);
                    tx.oncomplete = function () { resolve(); };
                    tx.onerror = function () { resolve(); };
                } catch (e) { resolve(); }
            });
        }).catch(function () { }).then(function () {
            try { if (hash) host.localStorage.setItem(LS_HASH, hash); } catch (e) { }
        });
    }

    function fetchText(url, timeoutMs) {
        return new Promise(function (resolve, reject) {
            var settled = false;
            var timer = setTimeout(function () {
                if (settled) return;
                settled = true;
                reject(new Error('timeout'));
            }, timeoutMs);
            var f = (typeof host.fetch === 'function' ? host.fetch.bind(host) : fetch.bind(window));
            f(url, { cache: 'no-store' }).then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.text();
            }).then(function (txt) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve(txt);
            }).catch(function (err) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                reject(err);
            });
        });
    }

    function raceFirst(urls, timeoutMs) {
        return new Promise(function (resolve, reject) {
            var left = urls.length;
            var errs = [];
            if (!left) { reject(new Error('no-url')); return; }
            urls.forEach(function (u) {
                fetchText(u, timeoutMs).then(resolve, function (e) {
                    errs.push(e && e.message);
                    left--;
                    if (left === 0) reject(new Error(errs.join(' | ')));
                });
            });
        });
    }

    function sha() {
        return fetchText('https://api.github.com/repos/' + REPO + '/commits/' + BRANCH, 4000)
            .then(function (t) { return JSON.parse(t).sha || ''; })
            .catch(function () { return ''; });
    }

    function src(shaValue) {
        var list = [];
        if (shaValue) {
            list.push('https://fastly.jsdelivr.net/gh/' + REPO + '@' + shaValue + '/' + BUNDLE_PATH);
            list.push('https://cdn.jsdelivr.net/gh/' + REPO + '@' + shaValue + '/' + BUNDLE_PATH);
        }
        list.push('https://raw.githubusercontent.com/' + REPO + '/' + BRANCH + '/' + BUNDLE_PATH + '?t=' + Date.now());
        return list;
    }

    function vSrc(shaValue) {
        var t = '?t=' + Date.now();
        var list = [];
        if (shaValue) {
            list.push('https://fastly.jsdelivr.net/gh/' + REPO + '@' + shaValue + '/' + VERSION_PATH);
            list.push('https://cdn.jsdelivr.net/gh/' + REPO + '@' + shaValue + '/' + VERSION_PATH);
        }
        list.push('https://raw.githubusercontent.com/' + REPO + '/' + BRANCH + '/' + VERSION_PATH + t);
        return list;
    }

    function run(code) {
        if (typeof host[RT] === 'function') {
            try { host[RT](); } catch (e) { console.warn('[ST-API] 旧实例清理失败', e); }
        }
        (new Function(code))();
    }

    var busy = false;
    function check(force) {
        if (busy) return Promise.resolve({ status: 'busy' });
        busy = true;
        return readCache().then(function (cached) {
            return sha().then(function (s) {
                return raceFirst(vSrc(s), 8000).then(function (raw) {
                    var meta = JSON.parse(raw);
                    var remote = String(meta.buildHash || '');
                    var localHash = (cached && cached.hash) || '';
                    if (!force && remote && remote === localHash) {
                        return { status: 'up-to-date', hash: remote };
                    }
                    return raceFirst(src(s), 12000).then(function (code) {
                        if (!code || code.length < 500 || code.indexOf('ST API Manager') === -1) {
                            throw new Error('远端脚本校验失败');
                        }
                        run(code);
                        return writeCache(code, remote).then(function () {
                            return { status: 'updated', hash: remote };
                        });
                    });
                });
            });
        }).catch(function (err) {
            console.warn('[ST-API] 更新检查失败:', err && err.message);
            return { status: 'error', error: err };
        }).then(function (res) {
            busy = false;
            return res;
        });
    }

    host.STAPIHotReload = function () { return check(true); };

    readCache().then(function (cached) {
        if (cached && cached.code) {
            try { run(cached.code); } catch (e) {
                console.error('[ST-API] 缓存版本启动失败，重新拉取', e);
                check(true);
                return;
            }
            check(false);
        } else {
            check(true).then(function (r) {
                if (r.status === 'error') {
                    console.error('[ST-API] 首次加载失败，请确认仓库已推送 dist/st-api-manager.js');
                }
            });
        }
    });
})();
`;
}
