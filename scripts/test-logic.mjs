/**
 * 纯逻辑单元测试（不需要浏览器 / 不需要依赖）
 * 运行：node scripts/test-logic.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const code = ['src/constants.js', 'src/logic.js']
    .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'))
    .join('\n');

const sandbox = { console, Math, Date, JSON, Number, String, Object, Array, Set, Promise };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(
    code + '\n;globalThis.__exports = { classifyFailure, pickNextKey, backoffDelay, dayKey, priceFor, computeCost, extractUsage, estimateTokens, accumulateStats, summarizeDays, FAILURE, DEFAULT_STATE };',
    sandbox,
);

const {
    classifyFailure, pickNextKey, backoffDelay, dayKey, priceFor, computeCost,
    extractUsage, estimateTokens, accumulateStats, summarizeDays, FAILURE, DEFAULT_STATE,
} = sandbox.__exports;

const results = [];
function check(name, fn) {
    try {
        fn();
        results.push({ name, ok: true });
    } catch (err) {
        results.push({ name, ok: false, error: err && err.message });
    }
}
function eq(a, b, msg) {
    const sa = JSON.stringify(a);
    const sb = JSON.stringify(b);
    if (sa !== sb) throw new Error((msg || '值不相等') + '：' + sa + ' ≠ ' + sb);
}
function ok(v, msg) {
    if (!v) throw new Error(msg || '应为真');
}

check('401 → 密钥类错误，可重试', () => {
    const r = classifyFailure(401, '');
    eq(r.kind, FAILURE.KEY);
    ok(r.retry);
});

check('403 → 密钥类错误', () => eq(classifyFailure(403, '').kind, FAILURE.KEY));

check('402 → 余额不足', () => eq(classifyFailure(402, '').kind, FAILURE.KEY));

check('429 普通限流 → 限流类', () => eq(classifyFailure(429, 'rate limit').kind, FAILURE.RATE));

check('429 + 额度文案 → 密钥类', () => {
    eq(classifyFailure(429, '{"error":{"message":"insufficient quota"}}').kind, FAILURE.KEY);
    eq(classifyFailure(429, '当前额度已用尽').kind, FAILURE.KEY);
});

check('400 参数错误 → 不重试', () => {
    const r = classifyFailure(400, 'invalid temperature');
    eq(r.kind, FAILURE.OTHER);
    eq(r.retry, false);
});

check('400 含 key 字样 → 密钥类可重试', () => {
    const r = classifyFailure(400, '{"error":{"message":"invalid api key"}}');
    eq(r.kind, FAILURE.KEY);
    ok(r.retry);
});

check('404 → 不重试', () => eq(classifyFailure(404, '').retry, false));

check('5xx → 服务端错误，可重试', () => {
    const r = classifyFailure(502, 'bad gateway');
    eq(r.kind, FAILURE.SERVER);
    ok(r.retry);
});

check('网络错误（status 0）→ 服务端错误', () => eq(classifyFailure(0, '').kind, FAILURE.SERVER));

check('pickNextKey 跳过冷却、停用与已试', () => {
    const now = 1000000;
    const keys = [
        { id: 'a', cooldownUntil: now + 1000 },
        { id: 'b' },
        { id: 'c', enabled: false },
    ];
    eq(pickNextKey(keys, new Set(), now).id, 'b');
    eq(pickNextKey(keys, new Set(['b']), now), null);
});

check('pickNextKey 全部冷却时返回 null（交给换渠道）', () => {
    const now = 1000000;
    const keys = [{ id: 'a', cooldownUntil: now + 1000 }, { id: 'b', cooldownUntil: now + 2000 }];
    eq(pickNextKey(keys, new Set(), now), null);
});

check('backoffDelay 遵守 Retry-After 且有上限', () => {
    eq(backoffDelay(1, 800, 3), 3000);
    ok(backoffDelay(10, 800, 0) <= 8000);
    ok(backoffDelay(1, 800, 0) >= 500);
});

check('dayKey 生成 YYYY-MM-DD', () => {
    const k = dayKey(new Date(2026, 0, 5).getTime());
    eq(k, '2026-01-05');
});

check('priceFor 精确 / 包含 / 缺失', () => {
    eq(priceFor('gpt-4o', {}), { in: 2.5, out: 10 });
    eq(priceFor('openai/gpt-4o-2024', {}), { in: 2.5, out: 10 });
    eq(priceFor('mystery-model', {}), { in: 0, out: 0 });
});

check('priceFor 用户覆盖优先于内置', () => {
    eq(priceFor('deepseek-chat', { 'deepseek-chat': { in: 1, out: 2 } }), { in: 1, out: 2 });
});

check('computeCost 按百万 token 计费', () => {
    const c = computeCost('gpt-4o', 1000000, 1000000, {});
    eq(c, 12.5);
});

check('extractUsage 兼容多种字段名', () => {
    eq(extractUsage({ usage: { prompt_tokens: 5, completion_tokens: 7 } }), { prompt: 5, completion: 7 });
    eq(extractUsage({ usage: { input_tokens: 5, output_tokens: 7 } }), { prompt: 5, completion: 7 });
    eq(extractUsage({ usage: { promptTokenCount: 5, candidatesTokenCount: 7 } }), { prompt: 5, completion: 7 });
    eq(extractUsage({}), null);
});

check('estimateTokens 中文近似 1 字 ≈ 0.9', () => {
    const t = estimateTokens('你好世界你好世界');
    ok(t >= 7 && t <= 9, '实际 ' + t);
});

check('accumulateStats 累加并按天分桶', () => {
    const stats = { days: {}, recent: [], totals: { requests: 0, prompt: 0, completion: 0, cost: 0 } };
    accumulateStats(stats, { ts: Date.now(), model: 'm1', channelId: 'c1', prompt: 10, completion: 5, cost: 0.001 });
    accumulateStats(stats, { ts: Date.now(), model: 'm1', channelId: 'c1', prompt: 20, completion: 10, cost: 0.002 });
    eq(stats.totals.requests, 2);
    eq(stats.totals.prompt, 30);
    eq(stats.recent.length, 2);
    const bucket = stats.days[dayKey(Date.now())];
    eq(bucket.byModel.m1, 2);
});

check('recent 环形缓冲上限 200', () => {
    const stats = { days: {}, recent: [], totals: { requests: 0, prompt: 0, completion: 0, cost: 0 } };
    for (let i = 0; i < 250; i++) {
        accumulateStats(stats, { ts: Date.now(), model: 'm', channelId: 'c', prompt: 1, completion: 1, cost: 0 });
    }
    eq(stats.recent.length, 200);
});

check('summarizeDays 返回 N 天且按时间升序', () => {
    const stats = { days: {}, recent: [], totals: {} };
    accumulateStats(stats, { ts: Date.now(), model: 'm', channelId: 'c', prompt: 3, completion: 4, cost: 0.1 });
    const days = summarizeDays(stats, 7);
    eq(days.length, 7);
    eq(days[6].requests, 1);
    eq(days[6].prompt, 3);
});

check('DEFAULT_STATE 结构完整', () => {
    ok(Array.isArray(DEFAULT_STATE.channels));
    ok(typeof DEFAULT_STATE.settings === 'object');
    ok(DEFAULT_STATE.settings.uiEnabled === true);
    ok(DEFAULT_STATE.settings.statsEnabled === true);
    ok(typeof DEFAULT_STATE.stats === 'object');
    ok(DEFAULT_STATE.version >= 2);
});

let failed = 0;
for (const r of results) {
    if (r.ok) console.log('  ok   ' + r.name);
    else {
        failed++;
        console.log('  FAIL ' + r.name + ' -> ' + r.error);
    }
}
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);
