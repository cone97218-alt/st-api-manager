# 设计说明（为什么这么实现）

## 1. 三个硬约束

1. **单文件脚本**：酒馆助手全局脚本里粘贴一段代码就要能用，不能有构建期依赖（
   `dist/st-api-manager.js` 是纯 IIFE，无 import、无外部资源）。
2. **不能要求别的插件适配**：这是用户最核心的诉求。
3. **不能把酒馆改坏**：原生代码随时会 `querySelector` 这些控件，删节点就报错。

## 2. 因此选了两条「寄生」路线

### 2.1 配置层：写原生对象，而不是另建一套

```js
const s = SillyTavern.getContext().chatCompletionSettings; // 就是 oai_settings 本体
s.chat_completion_source = channel.provider;
s[provider.modelField]   = channel.model;
s.custom_url             = channel.baseUrl;
ctx.saveSettingsDebounced();
```

- `getContext()` 暴露的 `chatCompletionSettings` 与模块内的 `oai_settings` 是**同一对象引用**（`st-context.js:227`），所以写它就是写原生设置。
- 其它插件读 `getContext().chatCompletionSettings`、或者原生代码自己组装请求，看到的都是「当前渠道」。
- 不额外维护一份配置，也就不会出现「两边不一致」。

### 2.2 请求层：包 `window.fetch`

所有生成请求最终都落到一个硬编码端点：

```js
fetch('/api/backends/chat-completions/generate', {...})   // openai.js:3149
```

包住它就能覆盖**所有调用方**（原生、扩展、`ChatCompletionService`、别的脚本），且调用方无感。

## 3. 轮换为什么用 `secret_id`

服务端读密钥时是：

```js
readSecret(dirs, SECRET_KEYS.CLAUDE, request.body.secret_id)
```

（`src/endpoints/backends/chat-completions.js` 里 20+ 处，逐供应商）

于是重试时只要给 body 加一个 `secret_id`，就能「这一次请求用另一把钥匙」，而**不动全局激活密钥**。

对比另外两种做法：

| 做法 | 问题 |
| --- | --- |
| `POST /api/secrets/rotate` 切全局 active | 改的是全局状态，可能影响并发的其它请求；也是跨标签页共享的 |
| 前端直接持有明文 key 发请求 | 酒馆根本不接受（key 从不进请求体），除非自建代理 |

## 4. 跨供应商切换怎么保证不炸

失败切换时改写 body 的这些字段：

```
chat_completion_source  ← 新渠道的供应商
model                   ← 新渠道的模型
custom_url / reverse_proxy / proxy_password / secret_id
```

并**清掉上一个供应商特有的字段**（`azure_*`、`vertexai_region`、`*_endpoint`、`custom_include_headers` …），
否则后端可能拿残留字段去用，出现莫名其妙的 400。

成功后调用 `applyChannel()` 把新渠道固化进原生设置 —— 下一次请求不必再走切换逻辑。

## 5. 只在「HTTP 层失败」时重试

- 流式请求一旦开始吐字，重试会导致**同一段回复出现两遍**（酒馆的消息在请求前就创建了，`script.js:5387`）。
- 所以重试条件严格限定为：`!response.ok` 或 `fetch` 抛网络错误。
- 流式中途的错误由酒馆自己处理（它本来就有「停止/重试」按钮）。

## 6. 用量统计的实现

| 场景 | 做法 | 代价 |
| --- | --- | --- |
| 非流式 | `response.clone().json()` 读 `usage` | 一次内存拷贝 |
| 流式 | `response.body.tee()`，旁路分支逐行解析 SSE | 一个读得很快的分支，不缓存全文 |
| 没有 `usage` | 按文本估算（中文 0.9 token/字，英文 4 字符/token） | 纯 CPU，O(n) |

费用 = `prompt/1e6*单价_in + completion/1e6*单价_out`，单价按「模型名包含匹配」查表（先内置表，再用户覆盖）。

## 7. 性能优化清单（已实现）

| # | 优化 | 效果 |
| --- | --- | --- |
| 1 | 拦截器快路径：URL 前缀 + 方法 + body 类型三重判断 | 非生成请求零解析、零拷贝 |
| 2 | 统计可开关，关闭时完全不 clone/tee | 关掉就是 0 额外开销 |
| 3 | 面板惰性渲染：只在抽屉打开时渲染 | 不占用启动时间 |
| 4 | `notifyUI` 60ms 合并 + `requestAnimationFrame` 合并 MutationObserver | 连续事件只重绘一次 |
| 5 | 无定时器轮询 | 空闲时 0 CPU |
| 6 | 状态写盘 400ms 合并，`pagehide` 强刷 | 减少 localStorage 同步写 |
| 7 | 模型列表缓存 24h，`<datalist>` 而非上千 `<option>` | 切渠道不重复请求、不卡 UI |
| 8 | 日志 120 条 / 请求 200 条 / 统计 90 天环形裁剪 | 防止 localStorage 爆 5MB |
| 9 | 只用原生 DOM API，不引入 jQuery/框架 | 与酒馆脚本体积、执行时机都不冲突 |
| 10 | 单例 + 热重载清理（`Symbol.for` 运行时句柄） | 反复热更新不会叠加事件监听或面板 |

## 8. 数据结构

```js
state = {
  version: 1,
  channels: [{
    id, name, enabled, provider,        // provider 见 PROVIDERS
    baseUrl,                            // custom_url / reverse_proxy
    model, models[], modelsAt,          // 模型与缓存时间
    keyMode: 'secret' | 'proxy',
    keys: [{ id, label, value, enabled, cooldownUntil, failCount,
             lastUsedAt, lastOkAt }],   // 仅 proxy 模式使用
    extra: {},                          // 额外写进 oai_settings 的字段
    priority, stats: {ok, fail},
    lastError, cooldownUntil, lastOkAt, latency
  }],
  activeChannelId,
  settings: { enabled, failover, maxAttempts, retryDelayMs,
              keyCooldownMs, channelCooldownMs, toastOnFailover,
              statsEnabled, autoApply, keepNativeVisible },
  stats: { days, recent, totals },
  prices: { 'model-key': { in, out } },
  logs: []
}
```

存储键：`localStorage['st_api_manager_state_v1']`（唯一一个键）。

## 9. 模块划分

```
constants.js   供应商表、默认设置、失败分类常量
logic.js       纯函数：失败分类、选 key、退避、价格、用量累加（可单测）
util.js        DOM/格式化/存储/节流
host.js        找到主窗口、getContext、toastr、事件
secrets.js     /api/secrets/* 封装
store.js       状态、渠道、密钥池、统计、导入导出
native.js      写 oai_settings、隐藏原生面板、状态徽标
probe.js       /status 探测、测试消息
inject.js      fetch 拦截 + 故障转移 + 用量旁路
ui-styles.js   样式（复用酒馆主题变量）
ui-panel.js    主面板（渠道/用量/设置三个页签）
ui-editor.js   渠道编辑器、密钥池、弹层
index.js       启动、热重载清理、对外接口
```

## 10. 已知风险

| 风险 | 缓解 |
| --- | --- |
| 酒馆改版导致选择器失效 | 全部用「找不到就跳过」，最坏情况是面板不显示，原生界面照常可用 |
| 未来版本不支持 `secret_id` | 失败时退回 `pickNextChannel()` 换渠道；仍在原路径上 |
| 写 `oai_settings` 与酒馆 preset 机制打架 | 只写「连接类」字段（供应商/模型/地址/密钥），不碰 prompt/preset 字段 |
| 用户同时开多个标签页 | 状态各存各的 localStorage；密钥轮换用 `secret_id` 不影响服务端全局状态 |
| 导出文件泄露密钥 | README 与导出按钮均有明示 |
