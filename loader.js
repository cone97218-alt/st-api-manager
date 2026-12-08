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

    function sha() {
        return fetchText('https://api.github.com/repos/' + REPO + '/commits/' + BRANCH, 4000)
            .then(function (t) { return JSON.parse(t).sha || ''; })
            .catch(function () { return ''; });
    }

    // 同一文件的多源地址：优先 SHA 固定（绕过 CDN 分支缓存），再按分支 + 时间戳
    function urlsFor(file, shaValue, stamp) {
        var q = '?t=' + stamp;
        var list = [];
        if (shaValue) {
            list.push('https://fastly.jsdelivr.net/gh/' + REPO + '@' + shaValue + '/' + file);
            list.push('https://gcore.jsdelivr.net/gh/' + REPO + '@' + shaValue + '/' + file);
            list.push('https://cdn.jsdelivr.net/gh/' + REPO + '@' + shaValue + '/' + file);
        }
        list.push('https://raw.githubusercontent.com/' + REPO + '/' + BRANCH + '/' + file + q);
        list.push('https://cdn.statically.io/gh/' + REPO + '/' + BRANCH + '/' + file + q);
        list.push('https://raw.githack.com/' + REPO + '/' + BRANCH + '/' + file + q);
        list.push('https://cdn.jsdelivr.net/gh/' + REPO + '@' + BRANCH + '/' + file + q);
        return list;
    }

    // 顺序尝试，返回第一个通过校验的响应（避免拿到 CDN 的旧缓存）
    function firstValid(urls, timeoutMs, validate) {
        return new Promise(function (resolve, reject) {
            var index = 0;
            var errors = [];
            function next() {
                if (index >= urls.length) {
                    reject(new Error(errors.join(' | ') || 'all-sources-failed'));
                    return;
                }
                var url = urls[index++];
                fetchText(url, timeoutMs).then(function (text) {
                    var ok = false;
                    try { ok = validate(text); } catch (e) { ok = false; }
                    if (ok) resolve({ text: text, url: url });
                    else { errors.push('stale@' + url); next(); }
                }, function (err) {
                    errors.push(((err && err.message) || 'error') + '@' + url);
                    next();
                });
            }
            next();
        });
    }

    // 让 jsDelivr 主动刷新分支缓存（不阻塞主流程）
    function purgeBranchCache() {
        try {
            fetchText('https://purge.jsdelivr.net/gh/' + REPO + '@' + BRANCH + '/' + BUNDLE_PATH, 3000)
                .catch(function () { });
        } catch (e) { }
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
        var stamp = Date.now();

        return readCache().then(function (cached) {
            return sha().then(function (s) {
                return firstValid(urlsFor(VERSION_PATH, s, stamp), 8000, function (text) {
                    try { return !!JSON.parse(text).buildHash; } catch (e) { return false; }
                }).then(function (hit) {
                    var meta = JSON.parse(hit.text);
                    var remote = String(meta.buildHash || '');
                    var localHash = (cached && cached.hash) || '';

                    if (!force && remote && remote === localHash) {
                        return { status: 'up-to-date', hash: remote, source: hit.url };
                    }

                    // 校验脚本确实是对应构建：版本号必须出现在脚本内容里
                    function validator(code) {
                        if (!code || code.length < 500) return false;
                        if (code.indexOf('ST API Manager') === -1) return false;
                        return remote ? code.indexOf(remote) !== -1 : true;
                    }

                    return firstValid(urlsFor(BUNDLE_PATH, s, stamp), 12000, validator)
                        .catch(function (err) {
                            console.warn('[ST-API] 首轮拉取失败，刷新 CDN 缓存后重试:', err && err.message);
                            purgeBranchCache();
                            return firstValid(urlsFor(BUNDLE_PATH, '', Date.now()), 12000, validator);
                        })
                        .then(function (bundleHit) {
                            run(bundleHit.text);
                            return writeCache(bundleHit.text, remote).then(function () {
                                console.info('[ST-API] 已更新到 ' + (remote || 'latest') + ' ← ' + bundleHit.url);
                                return { status: 'updated', hash: remote, source: bundleHit.url };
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
