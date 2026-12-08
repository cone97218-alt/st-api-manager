# API 管理器

SillyTavern / 酒馆助手（Tavern Helper）脚本：接管原生 API 设置页，统一管理渠道、密钥与模型。

> 当前版本：**1.1.0** · 故障转移与密钥轮换**已暂停**（与另一个扩展功能重叠，后续合并）

---

## 功能

| | |
| --- | --- |
| 渠道 | 供应商 + 地址 + 模型 + 密钥，一套配置一个渠道，点一下切换 |
| 密钥 | 服务端存储（与原生「管理 API 密钥」共用）或本地代理密码 |
| 模型 | 一键拉取列表，也可手填 |
| 测试 | 连通性测试、延迟、可用模型数 |
| 用量 | 按次记录 token 与估算费用，7 日柱状图 |
| 配置 | 导出 / 导入 JSON |
| 界面 | 可开关：关闭即还原酒馆原生 API 界面 |

---

## 安装

**热更新（推荐）**

把 [loader.js](loader.js) 全部内容粘贴进 酒馆助手 → 全局脚本，启用即可。之后每次 `git push` 自动更新，面板「设置 → 检查更新」也可手动拉取。

**本地文件**

复制 [dist/st-api-manager.js](dist/st-api-manager.js) 粘贴进全局脚本。

仓库：`https://github.com/cone97218-alt/st-api-manager`

---

## 使用

1. 打开顶栏插头图标，进入 API 抽屉。
2. 右上角 `+` 新建渠道。
3. 选供应商；中转站选「自定义」并填地址。
4. 填模型，或点拉取图标从列表里选。
5. 加密钥（粘贴后点 `+`）。
6. 保存。

切换渠道：点列表里的行。停用：行内的电源图标。

---

## 密钥存在哪

| 模式 | 位置 | 适用 |
| --- | --- | --- |
| 服务端 | 酒馆 `secrets.json`，浏览器看不到明文 | 官方供应商、自定义源 |
| 本地 | 浏览器 localStorage，作为代理密码发送 | 官方供应商 + 自建反代 |

自定义源（中转站）只能用服务端模式：酒馆只从 `api_key_custom` 读取密钥。
服务端模式下不走反代地址：酒馆会用代理密码覆盖服务端密钥，所以切到服务端模式时会自动清空反代。

---

## 与其它插件的关系

- 渠道配置写进 `SillyTavern.getContext().chatCompletionSettings`，**其它插件读到的就是原生配置**，无需适配。
- 只在 `fetch` 上做**只读**旁路来统计用量：不改请求体、不改响应、不重试。
- 用量统计可在设置里关闭，关闭后拦截器立即退出，零开销。

---

## 性能

- 面板结构只建一次，之后只更新变化的部分，不再整块重建。
- 抽屉没打开时不做任何 DOM 工作，打开时才渲染。
- 事件用一次委托处理，不给每个按钮单独绑监听。
- 统计走 `Response.clone()` / `tee()`，逐块解析，不缓存全文。
- 状态写盘 400ms 合并，`pagehide` 强制落盘。
- 日志与请求记录均为环形缓冲，最多 60 / 200 条。

---

## 对外接口

```js
STAPIManager.getActiveChannel();
STAPIManager.getChannels();
STAPIManager.switchChannel(id);
STAPIManager.probe(id);          // 测试 + 拉模型
STAPIManager.stats();
STAPIManager.exportConfig();
STAPIManager.setUiEnabled(false); // 还原原生界面
STAPIManager.revealNative();      // 控制台应急出口
STAPIManager.checkUpdate();
STAPIManager.on('usage', fn);
```

---

## 已知限制

- 只管聊天补全；文本补全、NovelAI、Horde 仍走原生。
- 流式中途断流不补发，避免回复重复。
- Claude、Vertex、Z.AI、Perplexity、MiniMax、AI21 不返回模型列表，需手填。
- 用量在供应商不返回 `usage` 时为估算值。
- 导出文件含密钥明文。

---

## 开发

```bash
node scripts/test-logic.mjs   # 纯逻辑（23 项）
node scripts/build.mjs        # 构建 + 校验
```

UI 冒烟测试：用 Chrome/Edge 打开 `test/harness.html`，输出 `RESULT_JSON`（20 项，覆盖面板挂载、原生遮挡、用量页、界面开关、只读统计、热重载幂等）。

样式预览：`test/preview.html`（内置假数据）。

```
src/
  constants.js  供应商表、默认状态
  logic.js      纯函数：失败分类、价格、用量累加
  util.js       DOM / 格式化 / 存储
  host.js       宿主窗口、getContext、toast
  secrets.js    /api/secrets/*
  store.js      状态、渠道、密钥池、导入导出
  native.js     写 oai_settings、遮挡原生界面
  probe.js      /status 探测、测试消息
  meter.js      只读用量统计
  ui-styles.js  样式
  ui-panel.js   主面板
  ui-editor.js  弹层
  index.js      启动与接口
```
