# 设计说明

## 1. 三条硬约束

1. **单文件**：粘贴进酒馆助手就能跑，无构建期依赖。
2. **不要求其它插件适配**：配置必须落在酒馆自己的对象上。
3. **不能把酒馆改坏**：原生代码随时会 `querySelector` 那些控件，删节点就报错。

## 2. 配置层：写原生对象

```js
const s = SillyTavern.getContext().chatCompletionSettings; // 就是 oai_settings
s.chat_completion_source = channel.provider;
s[provider.modelField] = channel.model;
ctx.saveSettingsDebounced();
```

`getContext()` 暴露的 `chatCompletionSettings` 与模块内 `oai_settings` 是同一引用，所以其它插件读到的是同一份配置，不需要适配。

只写「连接类」字段（供应商、模型、地址、密钥），不碰 prompt / preset 相关字段，避免和酒馆的预设机制打架。

## 3. 界面层：遮挡而不是删除

- 面板插在 `#rm_api_block` 的最前面；
- 其余所有子节点加 `.stam-native-hidden`（`display:none !important`）；
- 节点仍在 DOM 里，任何 `querySelector('#main_api')`、`$('#chat_completion_source')` 依然有效；
- `MutationObserver` 监听子节点新增，酒馆自己插进来的区块也会被隐藏；
- 面板渲染失败时立刻还原原生界面（`hideNativeSettings()` 只在面板确实挂载时才隐藏）。

`changeMainAPI()` 会把 `#openai_api` 设成 `display:block`，所以隐藏必须压在外层兄弟节点上，用 `!important`。

## 4. 请求层：只读旁路

```js
win.fetch = function (input, init) {
  const p = original.apply(this, arguments);
  // 仅当 URL 命中生成接口、body 是字符串、统计开关打开时
  return p.then((res) => meterResponse(res, init.body) || res);
};
```

- **不改请求体**、不改响应内容、不重试、不切 key；
- 非流式：`res.clone().json()` 读 `usage`；
- 流式：`res.body.tee()`，旁路逐行解析 SSE，另一支原样返回；
- 统计关掉时整段逻辑直接跳过，等于没装。

故障转移 / 密钥轮换曾经在这里做过，已按需求移除（与另一个扩展重叠，后续合并）。

## 5. 渲染策略

| 做法 | 原因 |
| --- | --- |
| 骨架只建一次，`patchHeader()` + `renderBody()` 分开 | 避免每次事件重建整个面板 |
| 抽屉未打开时只置 `dirty`，不碰 DOM | 生成过程中零渲染开销 |
| 抽屉 class 变化时补渲染 | 打开才计算 |
| 事件委托一次 | 不为每个按钮绑监听 |
| 统计事件 400ms 合并 | 连续请求不会反复重绘 |
| 模型用 `<datalist>` | 上千个 `<option>` 会卡 |

## 6. 数据结构

```js
state = {
  version: 2,
  channels: [{
    id, name, enabled, provider,
    baseUrl, model, models[], modelsAt,
    keyMode: 'secret' | 'proxy',
    keys: [{ id, label, value, enabled, cooldownUntil, failCount, lastOkAt }],
    extra: {}, priority, lastError, latency, lastOkAt
  }],
  activeChannelId,
  settings: { uiEnabled, statsEnabled, autoApply },
  stats: { days, recent, totals },
  prices: {}, logs: []
}
```

存储：`localStorage['st_api_manager_state_v1']`。

## 7. 模块

```
constants.js  供应商表、默认状态
logic.js      纯函数：失败分类、价格、用量累加（可单测）
util.js       DOM / 格式化 / 存储 / 节流
host.js       宿主窗口、getContext、toast
secrets.js    /api/secrets/*
store.js      状态、渠道、密钥池、导入导出
native.js     写 oai_settings、遮挡原生界面
probe.js      /status 探测、测试消息
meter.js      只读用量统计
ui-styles.js  样式
ui-panel.js   主面板
ui-editor.js  弹层
index.js      启动、观察器、对外接口
```

## 8. 已知风险

| 风险 | 缓解 |
| --- | --- |
| 酒馆改版导致选择器失效 | 全部「找不到就跳过」，最坏是面板不显示，原生界面照常可用 |
| 与其它扩展同时包 `fetch` | 只读透传，不改变请求与响应；卸载时精确还原 |
| 写 `oai_settings` 与预设冲突 | 只写连接类字段 |
| 导出泄露密钥 | 界面与文档均提示 |
