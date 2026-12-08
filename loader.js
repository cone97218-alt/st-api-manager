/* ST API Manager - 热更新加载器（酒馆助手 / Tavern Helper 全局脚本）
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
