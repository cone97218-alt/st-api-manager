# 原生 API 界面清单 → 本脚本的处理方式

> 依据 SillyTavern **1.19.1** 源码实读（`public/index.html`、`public/scripts/openai.js`、`secrets.js`、`textgen-models.js`），
> 逐条标注「原生功能 → 现在在哪里 / 是否保留」。完整行号见 `research/ui.md`。
>
> 注：从 v1.1.0 起，故障转移与密钥轮换暂停（与其它扩展重叠）；界面改为图标化紧凑版，原生设置区整块隐藏（可在设置里关闭「界面优化」还原）。

---

## 0. 先纠正一个常见误解

酒馆里其实有**两个**容易混淆的地方：

| 位置 | DOM | 作用 |
| --- | --- | --- |
| 顶栏 **API 插头图标** → 右侧抽屉 | `#rm_api_block`（`index.html:2286`） | **连哪个接口、用哪个模型、用哪把密钥** —— 本脚本接管的就是这里 |
| 左侧 **AI Response Configuration** | `#ai-config-button` → `#left-nav-panel` → `#openai_settings`（`index.html:68/72/1878`） | 温度、上下文、提示词、预设等**生成参数** —— 本脚本不碰，保持原样 |

不存在 `#ai-config-block` 这个节点。

---

## 1. 主 API 选择（`#main_api`，`index.html:2290`）

| 原生选项 | 本脚本处理 |
| --- | --- |
| **Chat Completion**（`openai`） | ✅ 全面接管：渠道、密钥池、模型、故障转移、用量 |
| Text Completion（`textgenerationwebui`） | ⭕ 不接管，仍用原生（设置页可一键「显示原生 API 设置」） |
| NovelAI / AI Horde / KoboldAI Classic | ⭕ 不接管，仍用原生 |

> 原因：文本补全有 14 种后端、参数差异极大，强行接管收益低、风险高。本脚本聚焦「聊天补全」这一条最常用的链路。

---

## 2. 聊天补全供应商（26 个）

原生：`#chat_completion_source` 下拉，26 个值（`openai.js:177-204`），每个供应商有独立容器（`index.html:3035-4012`），切换时由 `toggleChatCompletionForms()`（`openai.js:6100`）按 `[data-source]` 属性显隐。

本脚本：**全部收录进 `PROVIDERS` 表**（`src/constants.js`），每个供应商记录：

- 显示名与分组（官方 / 第三方 / 聚合 / 通用）
- 服务端密钥名（`api_key_openai`、`api_key_claude` …）
- 原生设置里的模型字段（`openai_model`、`claude_model` …）
- 是否支持反代（`proxySupportedSources`，`openai.js:2739`）
- 是否可拉模型列表（`noValidateSources`，`openai.js:4460`：claude / ai21 / vertexai / perplexity / zai / minimax 无列表）

| 原生能力 | 现在的位置 | 状态 |
| --- | --- | --- |
| 供应商下拉 | 渠道编辑器的「供应商」 | ✅ 覆盖（含全部 26 个，比原生少一个被注释的 `cometapi`） |
| 每个供应商的 key 输入框 | 密钥池（服务端模式） | ✅ 覆盖 |
| key 旁「管理 API 密钥」弹窗（多密钥 / Rotate / Rename / Delete / Copy） | 密钥池列表（启用 / 删除 / 添加），与原生共用 `secrets.json` | ✅ 覆盖（Rename/Copy 未做，可在原生界面操作） |
| 模型下拉（静态 optgroup） | 模型输入 + `datalist` + 「拉取模型」 | ✅ 覆盖（拉取走 `/api/backends/chat-completions/status`） |
| 各供应商专属字段（Azure 端点/部署/版本、Vertex region、SiliconFlow/MiniMax/Z.AI/Pollinations endpoint、Workers AI Account ID） | 渠道的「额外请求字段（JSON）」 | ✅ 覆盖（写成 `oai_settings` 的对应字段） |
| Connect 按钮 + 在线状态 | 「测试」按钮 + 顶栏状态点 | ✅ 覆盖 |
| Test Message 按钮（`testApiConnection`） | 编辑器里的「测试消息」 | ✅ 覆盖 |
| View hidden API keys 链接 | — | ❌ 未做（需要服务端 `allowKeysExposure: true`，多数人没开） |
| Bypass status check / Show external models / Model Sorting / Group by vendors / Prompt Post-Processing | 仍写原生控件 | ⭕ 保留原生（点「显示原生 API 设置」可改） |
| OpenRouter OAuth 授权 | — | ⭕ 保留原生 |
| Vertex 完整版（服务账号 JSON 校验） | — | ⭕ 保留原生 |
| Auto-connect to Last Server | 不需要 | ✅ 取代（启动自动应用当前渠道） |

---

## 3. Reverse Proxy 折叠区（`index.html:2955-3018`）

| 原生 | 本脚本 |
| --- | --- |
| Proxy Presets 下拉 + Save / Delete 按钮 | **渠道本身就是预设**：每个渠道一套地址，点一下切换；支持导出/导入 JSON |
| Proxy Name | 渠道名称 |
| Proxy Server URL（`reverse_proxy`） | 渠道的「地址」字段 |
| Proxy Password（`proxy_password`） | 「本地密钥」模式下的密钥池 |
| 三条隐私警告 | 在 README 与设置页以文字提示 |

> 原生「代理预设」和「渠道」是同一件事，两者整合后少一层概念。

---

## 4. 密钥机制（最容易搞错的地方）

| 事实 | 出处 | 本脚本如何利用 |
| --- | --- | --- |
| 密钥**只存在服务端** `secrets.json`，前端拿不到明文 | `secrets.js:411`（`/api/secrets/read` 返回 masked 元数据） | 服务端模式直接共用这份数据，浏览器里永远不出现明文 |
| `secret_state` 是**数组**：`{api_key_x:[{id,label,value,active}]}` | `secrets.js:338` + `/api/secrets/read` | 密钥池列表就是它 |
| 生成请求**不带 key**：`getRequestHeaders()` 只有 Content-Type + CSRF | `script.js:647` | 所以「换 key」必须在服务端完成 |
| **但**服务端支持请求体里的 `secret_id`，逐供应商生效 | `src/endpoints/backends/chat-completions.js:1789/1802/…` | ✅ **轮换主方案**：重试时带 `secret_id`，不改全局激活密钥、不影响并发请求 |
| `/status` 同样支持 `secret_id` | 同上 `1789-2020` | ✅ 「用指定密钥测速」无需切换全局状态 |
| `proxy_password` 不是 secret，存在 `oai_settings` 里，会进请求体 | `openai.js:2849-2852`、`6994` | ✅ 「本地密钥」模式据此实现轮换 |
| 自定义源（custom）不支持反代字段，只用 `api_key_custom` | `openai.js:6039-6066`、`2739` | 所以 custom 一律走服务端密钥 |
| 旧版「key 存 localStorage」路径 | 不存在 | — |

---

## 5. 状态检查与模型列表

| 原生 | 本脚本 |
| --- | --- |
| `getStatusOpen()` → `POST /api/backends/chat-completions/status` → `saveModelList()` | 同一个接口，一次请求同时拿到「是否连通 + 模型列表」 |
| 对 claude / ai21 / vertexai / perplexity / zai / minimax 跳过检查 | 这些供应商改为「发一条极短消息」验证 |
| 无「刷新模型列表」按钮（模型来自 status 响应） | 显式提供「拉取模型」按钮，结果缓存 24 小时 |
| 模型列表仅存内存，刷新页面即丢 | 存到本脚本状态里，切渠道不丢 |

---

## 6. 生成请求链路（故障转移的落点）

原生链路（`research/request.md` 有完整行号）：

```
#send_but → Generate() → finishGenerating()
   → sendStreamingRequest / sendGenerationRequest
      → sendOpenAIRequest(openai.js:3138)
         → createGenerationParameters()  ← 组装 body
         → fetch('/api/backends/chat-completions/generate')  ← openai.js:3149
```

关键事实：

- 端点是**硬编码**的，所有插件最终都走这一个 `fetch`；
- 原生**没有任何自动重试**，429/401/5xx 都只弹一句 `Got response status N`；
- 流式响应的中途异常会被 `StreamingProcessor` 的 catch 吞掉（`script.js:3900`），不会重试。

因此本脚本把代理层放在 **`window.fetch`**：

```
任何插件 → fetch(生成接口)
              ↓
      本脚本拦截：解析 body → 判断渠道 → 发请求
              ↓ 失败（401/403/429/402/5xx/网络）
      换密钥（secret_id / proxy_password）或换渠道（改写 body 的
      chat_completion_source / model / custom_url / reverse_proxy）
              ↓ 成功
      返回原样 Response（流式用 tee 旁路统计，不改变调用方行为）
```

这样「零适配」才成立：**插件不知道自己被代理了**。

---

## 7. 覆盖式改造的安全做法

原生代码大量 `querySelector` 这些 id，直接删除会真报错（例如删 `#main_api` 会让 `changeMainAPI()` 抛 `TypeError`，`script.js:7825`）。

本脚本采用「**隐藏不删除**」：

1. 在 `#rm_api_block` 顶部插入 `#stam-panel`；
2. 给原生那个 `.flex-container` 加 `.stam-native-locked`（`display:none !important`）；
3. 所有原生控件仍在 DOM 里，任何 `querySelector('#chat_completion_source')` 依然有效；
4. 因为 `changeMainAPI()` 会把 `#openai_api` 设成 `display:block`（`script.js:7829`），隐藏必须用 `!important` 压在外层容器上，而不是改子元素内联样式。

写设置时也走原生对象：

```js
const s = SillyTavern.getContext().chatCompletionSettings;  // 就是 oai_settings，同一引用
s.chat_completion_source = 'custom';
s.custom_model = 'gpt-4o-mini';
ctx.saveSettingsDebounced();
```

于是**其它插件读到的仍是酒馆原生配置**，不需要任何适配。

---

## 8. 这次没有搬过来的原生功能（以及为什么）

| 功能 | 原因 |
| --- | --- |
| Text Completion 的 14 种后端 | 参数模型完全不同，收益低；需要时一键显示原生界面 |
| OpenRouter OAuth / Vertex 服务账号 JSON | 低频、鉴权流程复杂，保留原生更稳 |
| 「查看隐藏密钥」 | 依赖服务端 `allowKeysExposure`，默认关闭 |
| 密钥 Rename / Copy ID | 原生弹窗已可做，避免重复实现 |
| 生成参数（温度、上下文、预设） | 本来就不在 API 页，属于左侧面板 |
