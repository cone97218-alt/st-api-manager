# SillyTavern 1.19.1 生成请求链路与无侵入劫持点

> 目标：为「酒馆助手（Tavern Helper / JS-Slash-Runner）单文件脚本」或第三方扩展提供可直接落地的事实依据。
> 全部结论均给出源码行号；无法确认的地方显式标注「未确认」。

---

## 0. 行号基准与素材说明

| 文件 | 角色 | 行数 | 说明 |
|---|---|---|---|
| `public_script.js` | ST 主脚本（`public/script.js` 的 ESM bundle），导出 `Generate`、`getRequestHeaders`、`sendGenerationRequest` 等 | 12599 | 本地 `st-ref\` 副本，行号即引用行号 |
| `public_scripts_openai.js` | Chat Completion 全流程（`public/scripts/openai.js`，ESM，直接由页面 import） | 7396 | 与 repo 同 tag 源文件逐字节一致（仅 BOM 差异），行号即引用行号 |
| `public_scripts_textgen-models.js` | Text Completion 模型列表解析与 `<select>` 回填 | 1529 | 同上 |
| `public_scripts_secrets.js` | 密钥读写、多 key 轮转、`/secret-id` 斜杠命令 | 1293 | 同上 |
| `public_index.html` | 页面骨架，只加载 `<script type="module" src="script.js">` | 8231 | `public_index.html:8218` |

**† 标记说明**：以下文件**不在** `st-ref\` 中，但属于同一 release tag（commit `82b64a4`，`package.json` version 1.19.1），行号取自 `st-src` 的 git blob，用于补齐链路中缺失的一环。凡带 † 的引用请在实现前按本地实际安装版本再核对一次：

- `public/scripts/events.js` †（`event_types` 常量所在）
- `public/scripts/st-context.js` †（`getContext()` 构造处）
- `public/scripts/textgen-settings.js` †（Text Completion 请求体构造与流式 fetch）
- `public/scripts/custom-request.js` †（`ChatCompletionService` / `TextCompletionService`）
- `public/scripts/extensions/shared.js` †（`ConnectionManagerRequestService`）
- `public/scripts/keyboard.js` †（Enter 触发发送按钮 click）
- `src/endpoints/backends/chat-completions.js` †、`src/endpoints/secrets.js` †（服务端行为佐证）

引用格式统一为 `文件名:行号`。

---

## 1. 请求入口：从「用户点发送」到「网络请求发出」

### 1.1 共同上游（两种 API 共用）

| # | 环节 | 函数签名 / 语句 | 位置 |
|---|---|---|---|
| 1 | 点击发送按钮 | `$('#send_but').on('click', async () => { await userInputGenerateMutex.update(); })` | `public_script.js:11159-11162` |
| 2 | Enter 键 | 聚焦控件上 Enter → `target.click()`（即等价于点 `#send_but`） | `keyboard.js:209-230` † |
| 3 | 互斥包装 | `new SimpleMutex(sendTextareaMessage)` | `public_script.js:11159` |
| 4 | 发送主函数 | `export async function sendTextareaMessage()` | `public_script.js:1732` |
| 5 | 决定生成类型 | `generateType`（`normal` / `continue`，`continue_on_send`） | `public_script.js:1744-1758` |
| 6 | 进入生成 | `let generation = await Generate(generateType);` | `public_script.js:1764` |
| 7 | 生成主函数 | `export async function Generate(type, { automatic_trigger, force_name2, quiet_prompt, quietToLoud, skipWIAN, force_chid, signal, quietImage, quietName, jsonSchema = null, depth = 0 } = {}, dryRun = false)` | `public_script.js:4290` |

`Generate()` 内部的关键节点（两条链共用）：

| 节点 | 位置 | 备注 |
|---|---|---|
| `GENERATION_STARTED` 发射 | `public_script.js:4299` | **每次生成必发**，可在此改 settings |
| 重建 `abortController` | `public_script.js:4302-4304` | 传了 `signal` 则复用 |
| `GENERATION_AFTER_COMMANDS` | `public_script.js:4321` | 斜杠命令处理之后 |
| `pingServer()` | `public_script.js:4336`（定义 675） | 服务器不可达直接 toastr+throw |
| 群聊分支 | `public_script.js:4350-4378` → `generateGroupWrapper` | 不进入本链路 |
| 组装 prompt（text） | `getTextGenGenerationData(...)` | `public_script.js:5275` |
| 组装 messages（chat） | `prepareOpenAIMessages({...})` | `public_script.js:5285`，定义 `public_scripts_openai.js:1542` |
| `GENERATE_AFTER_DATA` | `public_script.js:5318` | 发出前最后一个「业务级」事件；chat 的 `generate_data.prompt` 就是消息数组 |
| 收尾/发请求 | `finishGenerating()` | `public_script.js:5329-5451` |
| 流式分支 | `streamingProcessor = new StreamingProcessor(...)` → `sendStreamingRequest(type, generate_data, { jsonSchema })` | `public_script.js:5385-5393` |
| 非流式分支 | `return await sendGenerationRequest(type, generate_data, { jsonSchema })` | `public_script.js:5449` |
| 成功处理 | `async function onSuccess(data)` | `public_script.js:5461` |
| 失败处理 | `function onError(exception)` | `public_script.js:5590` |

### 1.2 Chat Completion 链（`main_api === 'openai'`）

```
#send_but click                      public_script.js:11160
  → sendTextareaMessage()            public_script.js:1732
    → Generate(type, opts)           public_script.js:4290
      → prepareOpenAIMessages()      public_script.js:5285 / openai.js:1542
      → GENERATE_AFTER_DATA          public_script.js:5318
      → finishGenerating()           public_script.js:5329
        generate_data = { prompt: <ChatCompletionMessage[]> }   public_script.js:5303
        ├─ 流式：sendStreamingRequest(type, data, opts)          public_script.js:6147
        │        case 'openai' → sendOpenAIRequest(type, data.prompt, streamingProcessor.abortController.signal, opts)
        │                                                        public_script.js:6153-6154
        └─ 非流式：sendGenerationRequest(type, data, opts)       public_script.js:6116
                 main_api==='openai' → sendOpenAIRequest(type, data.prompt, abortController.signal, opts)
                                                              public_script.js:6117-6118
                                                   ↓
sendOpenAIRequest(type, messages, signal, { jsonSchema = null } = {})   openai.js:3138
  → getChatCompletionModel(oai_settings)                                openai.js:3144 / 定义 1722
  → createGenerationParameters(oai_settings, model, type, messages, {jsonSchema})  openai.js:3145 / 定义 2691
  → eventSource.emit(CHAT_COMPLETION_SETTINGS_READY, generate_data)      openai.js:3146
  → fetch('/api/backends/chat-completions/generate', {...})              openai.js:3148-3154
```

要点：

- `sendOpenAIRequest` **没有** `export` 之外的额外包装，它就是唯一出口；它是 module 内 `async function` 但被 `export {}` 列出（`openai.js:86-98`），即「ESM 导出、非 window 全局」。
- `sendStreamingRequest` / `sendGenerationRequest` 是 `public_script.js` 的 export（`6147` / `6116`），是两条 API 的**合流点**。
- `sendStreamingRequest` 会在入口检查 `abortController?.signal?.aborted`（`public_script.js:6148-6150`）。

### 1.3 Text Completion 链（`main_api === 'textgenerationwebui'`）

```
Generate()                                  public_script.js:4290
  → generate_data = await getTextGenGenerationData(finalPrompt, maxLength, isImpersonate, isContinue, cfgValues, type)
                                            public_script.js:5275
      → createTextGenGenerationData(...)    textgen-settings.js:1587 †
      → eventSource.emit(TEXT_COMPLETION_SETTINGS_READY, params)   textgen-settings.js:1847 †
  → GENERATE_AFTER_DATA                     public_script.js:5318
  ├─ 流式：sendStreamingRequest             public_script.js:6147
  │        case 'textgenerationwebui' → generateTextGenWithStreaming(data, streamingProcessor.abortController.signal)
  │                                          public_script.js:6155-6156
  │            → fetch('/api/backends/text-completions/generate')   textgen-settings.js:1292 †
  └─ 非流式：sendGenerationRequest          public_script.js:6116
           → fetch(getGenerateUrl('textgenerationwebui'), {...})    public_script.js:6125
             getGenerateUrl → '/api/backends/text-completions/generate'  public_script.js:6172 / 6179
```

### 1.4 旁路入口（脚本/扩展可直接调用，不经过聊天 UI）

| 入口 | 签名 | 位置 | 用途 |
|---|---|---|---|
| `generateRawData` | `export async function generateRawData({ prompt, api, instructOverride, quietToLoud, systemPrompt, responseLength, prefill, jsonSchema })` | `public_script.js:4000` | 一次性取原始响应，**自带独立 AbortController**（4005），并注册 `GENERATION_STOPPED` 钩子（4018）；内部同样走 `sendOpenAIRequest('quiet', ...)`（4077）或裸 fetch（4080） |
| `generateRaw` | `export async function generateRaw({...})` | `public_script.js:4122` | 上一个的文本封装 |
| `sendGenerationRequest` | `export async function sendGenerationRequest(type, data, options = {})` | `public_script.js:6116` | 非流式统一入口 |
| `sendStreamingRequest` | `export async function sendStreamingRequest(type, data, options = {})` | `public_script.js:6147` | 流式统一入口 |
| `testApiConnection` | `async function testApiConnection()` | `openai.js:6172` | 点「Test Message」时跑一次 `sendOpenAIRequest('quiet', [{role:'user',content:'Hi'}], new AbortController().signal)`（6180） |
| `ChatCompletionService.sendRequest` | `static async sendRequest(data, extractData = true, signal = null)` | `custom-request.js:462` † | 直接 POST 同一端点，payload 自定，不读 `oai_settings` |
| `ConnectionManagerRequestService.sendRequest` | `static async sendRequest(profileId, prompt, maxTokens, custom, overridePayload)` | `extensions/shared.js:423` † | 按 connection profile 发请求（含 `secret-id`） |

---

## 2. 网络层

### 2.1 最终端点

| 用途 | URL | 方法与调用点 |
|---|---|---|
| Chat Completion 生成 | `/api/backends/chat-completions/generate` | POST，`openai.js:3148-3154`；同样字符串见 `custom-request.js:463` † |
| Chat Completion 状态/模型 | `/api/backends/chat-completions/status` | POST，`openai.js:4542-4548` |
| Chat Completion logit bias | `/api/backends/chat-completions/bias?model=<tokenizerModel>` | 裸 fetch，`openai.js:3406` |
| Chat Completion 服务端处理 | `/api/backends/chat-completions/process` | 服务端路由 `chat-completions.js:2979` † |
| Text Completion 生成 | `/api/backends/text-completions/generate` | POST，`public_script.js:6179`（getGenerateUrl）、`public_script.js:6125`（非流式）、`textgen-settings.js:1292` †（流式） |
| Text Completion 状态/模型 | `/api/backends/text-completions/status` | POST，`textgen-settings.js:659-687` † |
| Text Completion 模型属性 | `/api/backends/text-completions/props` | POST，`textgen-settings.js:753` † |
| Ollama / Tabby 下载 | `/api/backends/text-completions/ollama/download`、`/tabby/download` | `textgen-models.js:1231`、`1301` |
| 其他后端（非本次重点） | `/api/backends/kobold/generate`、`/api/backends/koboldhorde/generate`、`/api/novelai/generate` | `public_script.js:6175-6181` |

`getGenerateUrl(api)` 是 Text/Kobold/Novel 的 URL 分发函数（`public_script.js:6172-6185`），**Chat Completion 不经过它**，URL 硬编码在 `openai.js:3148`。

### 2.2 请求头

唯一来源：

```js
export function getRequestHeaders({ omitContentType = false } = {}) {   // public_script.js:647
    const headers = {
        'Content-Type': 'application/json',
        'X-CSRF-Token': token,
    };
    ...
}
```

- `token` 来自 `GET /csrf-token`（`public_script.js:696-698`，存于 module 级 `export let token` 637）。
- jQuery 全局 `$.ajaxPrefilter` 也会补 `X-CSRF-Token`（`public_script.js:667-669`），但 fetch 路径必须显式调用 `getRequestHeaders()`。
- Chat 侧调用点：`openai.js:3152`、`4544`、`3407`、`custom-request.js:465` †。
- Text 侧调用点：`public_script.js:6127`、`textgen-settings.js:681 / 755 / 1294` †。
- **不存在**其它自定义头（如 `Authorization`）；API Key 全部在服务端 `secrets.json`，浏览器只发 `secret_id`（可选）或 `reverse_proxy` + `proxy_password`。

### 2.3 Chat Completion 请求体字段（`generate_data`）

固定字段（`openai.js:2803-2828`）：

| 字段 | 来源 | 行 |
|---|---|---|
| `type` | `Generate` 的 type | 2804 |
| `messages` | `prepareOpenAIMessages` 产物 | 2805 |
| `model` | `getChatCompletionModel(settings)` | 2806 |
| `temperature` | `settings.temp_openai` | 2807 |
| `frequency_penalty` | `freq_pen_openai` | 2808 |
| `presence_penalty` | `pres_pen_openai` | 2809 |
| `top_p` | `top_p_openai` | 2810 |
| `max_tokens` | `openai_max_tokens` | 2811 |
| `stream` | `stream_openai && type !== 'quiet' && !isO1 && !isWorkersAIJsonMode` | 2785 / 2812 |
| `logit_bias` | 计算或 `undefined` | 2790-2801 / 2813 |
| `stop` | `getCustomStoppingStrings(openai_max_stop_strings)` | 2814 |
| `chat_completion_source` | ★ 供应商选择器 | 2815 |
| `n` | 多 swipe 时 | 2816 |
| `user_name` / `char_name` / `group_names` | | 2817-2819 |
| `include_reasoning` | `show_thoughts` | 2820 |
| `reasoning_effort` | `getReasoningEffort` | 2821 |
| `enable_web_search` | | 2822 |
| `request_images` / `request_image_resolution` / `request_image_aspect_ratio` | | 2823-2825 |
| `custom_prompt_post_processing` | | 2826 |
| `verbosity` | `getVerbosity` | 2827 |

条件字段（按来源追加/删除）：

| 字段 | 触发来源 | 行 |
|---|---|---|
| `azure_base_url` / `azure_deployment_name` / `azure_api_version` | AZURE_OPENAI | 2831-2833 |
| `reverse_proxy` / `proxy_password` | 有 `settings.reverse_proxy` 且来源支持代理 | 2849-2853 |
| `logprobs` | `power_user.request_token_probabilities` | 2857-2859 |
| `top_k` / `use_sysprompt` / `assistant_prefill` | CLAUDE | 2873-2881 |
| `top_k` / `min_p` / `repetition_penalty` / `top_a` / `use_fallback` / `provider` / `quantizations` / `allow_fallbacks` / `middleout` | OPENROUTER | 2885-2893 |
| `nanogpt_provider` / `nanogpt_payg_override` | NANOGPT | 2897-2898 |
| `chat_id` | FIREWORKS | 2902 |
| `vertexai_auth_mode` / `vertexai_region` / `vertexai_express_project_id` | VERTEXAI | 2911-2913 |
| `safe_prompt` | MISTRALAI | 2918 |
| **`custom_url`** / **`custom_include_body`** / **`custom_exclude_body`** / **`custom_include_headers`** | CUSTOM | 2923-2926 |
| `zai_endpoint` | ZAI | 2996 |
| `pollinations_endpoint` | POLLINATIONS | 3002 |
| `siliconflow_endpoint` | SILICONFLOW | 3006 |
| `minimax_endpoint` | MINIMAX | 3010 |
| `workers_ai_account_id` | WORKERS_AI | 3018 |
| `seed` | 各支持来源 | 3021 / 3047 |
| `max_completion_tokens` | o1/o3/o4/gpt-5/gpt-6 系 | 3052 / 3075 / 3098 |
| `json_schema` | 结构化输出 | 3122-3124 |
| `tools` / `tool_choice` | `ToolManager.registerFunctionToolsOpenAI(generate_data)` | 2840-2842 |
| **`secret_id`** | ★ **ST 前端从不发送**；服务端按 `request.body.secret_id` 选 key（`chat-completions.js:1789` 等 †）；`ConnectionManagerRequestService` 会传（`shared.js:450` †） | — |

被 `delete` 的字段（说明"字段存在与否随模型变化"）：`stop`、`logit_bias`、`logprobs`、`top_logprobs`、`n`、`temperature`、`top_p`、`frequency_penalty`、`presence_penalty`、`max_tokens`、`tools`、`tool_choice`（`openai.js:2845-2869`、`3050-3120`）。

### 2.4 Text Completion 请求体字段

构造于 `createTextGenGenerationData(settings, model, finalPrompt, maxTokens, isImpersonate, isContinue, cfgValues, type)`（`textgen-settings.js:1587-1842` †），流式时再补 `stream = true`（`textgen-settings.js:1290` †）。

关键字段（完整列表见 1600-1841）：

- 核心：`prompt`（1601）、`model`（1602）、`max_new_tokens` / `max_tokens`（1603-1604）、`api_type`（1656）、**`api_server`**（1657，来自 `getTextGenServer()`）、`stream`（1290）
- 采样：`temperature` `top_p` `typical_p` `typical` `min_p` `top_k` `top_a` `tfs` `skew` `repetition_penalty` `frequency_penalty` `presence_penalty` `rep_pen` `rep_pen_range` `smoothing_factor` `smoothing_curve` `mirostat_*` `xtc_threshold` `xtc_probability` `nsigma` `top_n_sigma` `min_keep` `adaptive_target` `adaptive_decay`
- 长度/停止：`truncation_length`、`stopping_strings`、`stop`、`min_length`、`min_tokens`、`max_tokens_second`、`ban_eos_token`、`skip_special_tokens`
- 结构：`json_schema`（1692）、`grammar` / `grammar_string`、`logit_bias`（1806）、`banned_strings`、`custom_token_bans`
- 多 swipe：`n`（1705 / 1784）
- 调试：`parseSequenceBreakers`（函数，1666）

`getTextGenServer(type)` 决定 `api_server`（`textgen-settings.js:351-369` †）：内置来源返回常量（FEATHERLESS/MANCER/TOGETHERAI/INFERMATICAI/DREAMGEN/OPENROUTER），其余返回 `textgenerationwebui_settings.server_urls[type]`（367）——**用户可填任意 URL**。

### 2.5 关键事实：密钥不在前端

浏览器侧请求体**永远不包含 API Key**（除 `reverse_proxy` 场景下的 `proxy_password`，`openai.js:2852`）。服务端按 `chat_completion_source` / `api_type` + 可选 `secret_id` 从 `secrets.json` 读取（`chat-completions.js:1789` 等 †）。这决定了第 7 节所有方案的能力边界。

---

## 3. 错误与重试

### 3.1 错误产生点

| 场景 | 位置 | 行为 |
|---|---|---|
| Chat 非 2xx | `openai.js:3156-3159` | `tryParseStreamingError(response, await response.text())` 先尝试解析并 toastr；然后 `throw new Error('Got response status ' + status)` |
| Chat 2xx 但 `data.error` | `openai.js:3196-3200` | `getChatCompletionErrorMessage()` → `toastr.error(message, 'API returned an error')` → `throw new Error(message)` |
| Chat 配额 | `openai.js:1694-1699` | `data.quota_error` → 弹窗 `quotaError` 模板，然后 `throw new Error(data)` |
| Chat 内容审核 | `openai.js:1708-1715` | 仅当 `error.message` 含 `requires moderation` 时 `toastr.info`（不是 error），随后仍走 `data.error` 分支 |
| Chat 流中错误块 | `openai.js:3174` → `tryParseStreamingError` | 每条 SSE 解析前检查；toastr 于 `openai.js:1663` |
| Chat 状态检查失败 | `openai.js:4550-4552`、`4565-4570` | `throw statusText` / catch 后 `setOnlineStatus('no_connection')` |
| Text 非 2xx（非流式） | `public_script.js:6133-6135` | `throw await response.json()`（抛的是**对象**，不是 Error） |
| Text 非 2xx（流式） | `textgen-settings.js:1301-1304` † | 同 Chat：`tryParseStreamingError` + `throw new Error('Got response status ...')` |
| Text 2xx 但 `data.error` | `public_script.js:5471-5478`（`onSuccess` 内） | `toastr.error(data.response, 'API Error')` → `throw new Error(data.response)` |
| 服务器不可达 | `public_script.js:4336-4342` | `toastr.error('Verify that the server is running...', 'ST Server cannot be reached')` |
| 最终兜底 | `public_script.js:5590-5600`（`onError`） | 仅当 `exception?.error?.message` 是字符串时 `toastr.error(..., 'Text generation error')`；随后 `unblockGeneration(type)`、`streamingProcessor = null`、**重新抛出** |
| 流中异常（读流失败/JSON 坏） | `public_script.js:3900-3907` | `console.error` + `onErrorStreaming()`（3820）→ **静默**，无 toastr，返回已收到的部分文本 |

### 3.2 toastr 报错归属（谁负责弹提示）

- 统一点：`public_script.js:5593`（`onError`）、`openai.js:3198`、`openai.js:1663`、`public_script.js:5475`、`public_script.js:4340`、`public_script.js:8113`（设置保存失败）。
- 全库**没有**集中式错误分类器；没有基于 `response.status` 的分支（全仓 `response.status` 仅 `openai.js:3158` / `4551` 两处字符串拼接，`grep` 结论）。

### 3.3 429 / 401 / 网络错误 / 内容审核 的现状

| 类别 | 现有识别 | 可被脚本使用的信号 |
|---|---|---|
| 429 | ❌ 无专门处理，只表现为 `Error('Got response status 429')` 或上游 JSON 的 message | 包装 `fetch` 读 `response.status`；或改 `sendOpenAIRequest` |
| 401 / 403 | ❌ 无专门处理（`secrets.js` 里 403 只用于 `/api/secrets/view`，`public_scripts_secrets.js:314-316`） | 同上 |
| 网络错误（断网/DNS/超时） | ❌ 无专门处理，`fetch` 直接 reject；`Generate` 前置只有 `pingServer()` | `catch` 中判断 `TypeError` / `AbortError` |
| 内容审核 | ⚠️ 仅 `openai.js:1708-1713` 的 `requires moderation` 提示 | 解析 `data.error.message` / `data.error.metadata` |
| 配额 | ✅ `data.quota_error`（`openai.js:1694`） | 同上 |

### 3.4 是否存在自动重试

**没有。** 全仓 `retry|retries|attempt` 命中仅：

- `public_script.js:8058-8066`：`saveSettings` 的 `MAX_RETRIES = 3`（与生成无关，等 `TempResponseLength` 恢复）；
- `public_script.js:7923`：设置加载失败提示文案。

生成链路（`sendOpenAIRequest` / `sendGenerationRequest` / `generateTextGenWithStreaming`）**一次失败即结束**，无任何退避、无 key 轮换、无供应商 fallback。

### 3.5 最合适的重试插入点（候选）

| 候选 | 位置 | 能拿到的上下文 | 改动方式 | 评价 |
|---|---|---|---|---|
| **A. 包装 `window.fetch`** | 全局，匹配 `openai.js:3148` / `public_script.js:6179` / `textgen-settings.js:1292` † 三个 URL | 完整 `body` 字符串、`headers`、`signal` | 零改 ST 源码 | 不用改文件、升级最稳；但流式响应已开始消费后无法透明重放；需自行解析 SSE |
| **B. 补丁 `sendOpenAIRequest`** | `openai.js:3138-3211` | `type`、`messages`、`signal`、`jsonSchema`、`generate_data` | 需改写模块（ST 无 hook） | 上下文最全，可按 key 重发；但 ESM 导出不可外部改写（见 §6） |
| **C. 补丁 `sendStreamingRequest` / `sendGenerationRequest`** | `public_script.js:6147` / `6116` | `type`、`data`（即 `generate_data`）、`signal` 在内部取 | 同上 | 两条 API 合流点，一处覆盖；但拿不到 `messages` 以外的 prompt 细节 |
| **D. `finishGenerating` 内重试** | `public_script.js:5329-5451` | `type`、`generate_data`、`streamingProcessor`、`jsonSchema` | 需改源码 | 最贴近 UI 生命周期，可清理半截消息；但 `streamingProcessor` 已在 5387 创建，重试需重建 |
| **E. `generateRawData` 自行重试** | `public_script.js:4000` | 自己构造 `prompt` / `api` | 完全外部调用 | 无侵入最佳，但**不参与**正常聊天链路（需自己拼 prompt、自己落库） |
| **F. 用 `ChatCompletionService.sendRequest`** | `custom-request.js:462` † | 自定 payload（含 `model` / `chat_completion_source` / `secret_id` / `reverse_proxy`） | 完全外部调用 | 可做「多 key / 多供应商」独立通道，且**同一端点、同一密钥体系** |

### 3.6 重试必须保留的上下文与三个坑

必须保留：`messages`（或 `data.prompt`）、`type`、`jsonSchema`、`stream` 标志、原始 `generate_data` 的其余字段、**未被 abort 的 `AbortSignal`**（不能用已 abort 的 signal 重试）、`settings` 快照（重试期间用户可能改设置）。

三个坑（源码依据）：

1. **流式错误被吞掉**：`StreamingProcessor.generate()` 的 `catch`（`public_script.js:3900-3907`）不会向上抛，`onErrorStreaming()`（3820）也不 toastr。所以「失败自动换 key」若只监听 `onError`/`catch`，**漏掉流中断场景**；需要额外判断 `streamingProcessor.isFinished`（`public_script.js:5408`）。
2. **半截消息已落库**：流式在发请求**之前**就创建了消息（`public_script.js:5387` 构造 → `3861` `onStartStreaming` 创建 message），重试前需 `deleteLastMessage()`（`public_script.js:5414` 有先例）。
3. **两套 AbortController**：停止按钮 abort 的是全局 `abortController`（`public_script.js:5613-5614`），而流式 fetch 用的是 `streamingProcessor.abortController.signal`（`public_script.js:3567`、`6154`）。自定义重试逻辑必须同时尊重两者，否则「停止」会失效。

---

## 4. 模型列表

### 4.1 Chat Completion：状态检查即模型拉取

| 步骤 | 位置 |
|---|---|
| 入口（点 Connect / 切换来源） | `async function onConnectButtonClick(e)` → `await getStatusOpen()`，`openai.js:6036-6098`（调用在 6097） |
| 状态+模型请求 | `async function getStatusOpen()`，`openai.js:4459` |
| 请求 | `fetch('/api/backends/chat-completions/status', { method:'POST', headers:getRequestHeaders(), body: JSON.stringify(data), signal: abortStatusCheck.signal })`，`openai.js:4542-4548` |
| 响应解析 | `if ('data' in responseData && Array.isArray(responseData.data)) saveModelList(responseData.data);`，`openai.js:4556-4558` |
| 回填 | `function saveModelList(data)`，`openai.js:2025-2407` |

`saveModelList` 内部按 `oai_settings.chat_completion_source` 分支，把 `{id, name}` 变成 `<option>` 并 `.val(current).trigger('change')`。典型片段：

```js
$('#model_openrouter_select').append($('<option>', { value: model.id, text: model.name }));  // 2044
$('#model_openrouter_select').val(oai_settings.openrouter_model).trigger('change');           // 2048
```

覆盖的 `<select>`：`#model_openrouter_select`(2031)、`#openai_external_category`(2052)、`.model_custom_select`(2068)、`#model_aimlapi_select`(2087)、`#model_mistralai_select`(2111)、`#model_electronhub_select`(2128)、`#model_chutes_select`(2155)、`#model_nanogpt_select`(2181)、`#model_deepseek_select`(2206)、`#model_pollinations_select`(2220)、`#model_google_select`/`#google_other_models`(2235-2267)、`#model_groq_select`(2271)、`#model_siliconflow_select`(2289)、`#model_fireworks_select`(2307)、`#model_workers_ai_select`(2326)、`#model_cometapi_select`(2344)、`#azure_openai_model`(2370)、`#model_xai_select`(2377)、`#model_moonshot_select`(2395)。

### 4.2 Text Completion：状态检查即模型拉取

| 步骤 | 位置 |
|---|---|
| 入口 | `async function getStatusTextgen()`，`textgen-settings.js:659` † |
| 请求 | `const url = '/api/backends/text-completions/status'`（660），`fetch(url, { method:'POST', headers:getRequestHeaders(), body: JSON.stringify({ api_server: endpoint, api_type: textgenerationwebui_settings.type }), signal: abortStatusCheck.signal })`（679-687） |
| 分发 | 691-729，按 `type` 调用对应 `load*Models(data?.data)` |
| 各 loader | `textgen-models.js`：`loadOllamaModels` 484、`loadTabbyModels` 504、`loadLlamaCppModels` 528、`loadTogetherAIModels` 552、`loadInfermaticAIModels` 580、`loadGenericModels` 607、`loadDreamGenModels` 647、`loadMancerModels` 673、`loadOpenRouterModels` 696、`loadVllmModels` 723、`loadAphroditeModels` 745、`loadFeatherlessModels` 768 |
| 回填模式 | 例：`loadTabbyModels` 519-525 `for (const model of tabbyModels) { ... $('<option>', { value: model.id, text: model.id }) }` |

额外的模型相关请求：`/api/openrouter/models/providers`（`textgen-models.js:385`）、`/api/nanogpt/models/providers`（`textgen-models.js:433`），以及 Featherless 官方 API（`983-990`，直连第三方域名）。

### 4.3 前端缓存位置

**没有任何 localStorage / sessionStorage 持久化缓存。** 全部是 module 级内存变量：

| 缓存 | 位置 | 生命周期 |
|---|---|---|
| Chat：`export let model_list = []` | `openai.js:175` | 页面生命周期，切换来源会被覆盖（2026） |
| Text：`mancerModels` / `togetherModels` / `infermaticAIModels` / `dreamGenModels` / `vllmModels` / `aphroditeModels` / `featherlessModels` / `tabbyModels` / `llamacppModels` / `openRouterModels` | `textgen-models.js:12-21` | 同上 |
| 分页大小（唯一存储） | `accountStorage.getItem(storageKey)`，`textgen-models.js:796` / `871` | 与模型列表本身无关 |

> 结论：脚本若想拿模型列表，**只能重发 `/status`**（带自己的 headers 与 body），或读 DOM 中的 `<option>`。`getContext()` 里没有 `model_list`。

### 4.4 哪些后端**无法**动态拉模型（只能手填）

Chat Completion（`getStatusOpen` 的 `noValidateSources`，`openai.js:4460-4473`，命中即直接 return，**不发请求**）：

| 来源 | 常量位置 | 说明 |
|---|---|---|
| `claude` | `openai.js:4461` | 手填/静态 |
| `ai21` | 4462 | |
| `vertexai` | 4463 | 静态 `<select>` |
| `perplexity` | 4464 | |
| `zai` | 4465 | 虽然后端有 `#model_zai_select`（6157），但状态检查被跳过 |
| `minimax` | 4466 | 同上 |

其它限制：

- `custom`：URL 非法则直接返回不请求（`openai.js:4475-4479`）→ 只要 URL 合法**可以**拉到（服务端 `chat-completions.js:1800-1804` †）。
- `azure_openai`：`azure_base_url` 非法则返回（4481-4485）。
- `makersuite`：静态 HTML 选项 + 动态「Other」分组混合（`openai.js:2233-2268`），**半动态**。
- `cometapi`：服务端 status 直接 `throw new Error('This provider is temporarily disabled.')`（`chat-completions.js:1847` †）→ 实际等同手填。

Text Completion：

- `OLLAMA` / `TABBY` / `LLAMACPP` / `KOBOLDCPP` 等取决于本地服务是否实现 `/v1/models`；`GENERIC` 与 `OOBA` 在开启 `bypass_status_check` 时**完全跳过**（`textgen-settings.js:673-676` †）。
- `generic_model` 本身就是自由文本，只能手填。

### 4.5 回填 `<select>` 的统一模式（供脚本复用）

```js
const $sel = $('#model_xxx_select').empty();
model_list.forEach(m => $sel.append($('<option>', { value: m.id, text: m.name || m.id })));
$sel.val(currentModel).trigger('change');   // 触发 CHATCOMPLETION_MODEL_CHANGED（openai.js:6017）
```

注意：`saveModelList` 在部分分支会**直接改写 `oai_settings.*_model`**（如 2104、2146、2199、2264、2282、2300、2319、2337），即模型列表刷新可能「顺带」改配置——这也是脚本改配置时要避开的副作用。

---

## 5. 事件系统

### 5.1 `event_types` 常量（原文，`events.js:3-111` †）

与生成相关：

| 常量 | 字符串值 | 行 |
|---|---|---|
| `GENERATION_AFTER_COMMANDS` | `'GENERATION_AFTER_COMMANDS'`（大写，历史遗留） | 22 |
| `GENERATION_STARTED` | `'generation_started'` | 23 |
| `GENERATION_STOPPED` | `'generation_stopped'` | 24 |
| `GENERATION_ENDED` | `'generation_ended'` | 25 |
| `GENERATE_BEFORE_COMBINE_PROMPTS` | `'generate_before_combine_prompts'` | 56 |
| `GENERATE_AFTER_COMBINE_PROMPTS` | `'generate_after_combine_prompts'` | 57 |
| `GENERATE_AFTER_DATA` | `'generate_after_data'` | 58 |
| `CHAT_COMPLETION_SETTINGS_READY` | `'chat_completion_settings_ready'` | 64 |
| `TEXT_COMPLETION_SETTINGS_READY` | `'text_completion_settings_ready'` | 63 |
| `CHAT_COMPLETION_PROMPT_READY` | `'chat_completion_prompt_ready'` | 65 |
| `STREAM_TOKEN_RECEIVED` | `'stream_token_received'` | 74 |
| `SMOOTH_STREAM_TOKEN_RECEIVED` | `'stream_token_received'`（同值，已废弃） | 73 |
| `MESSAGE_SENT` / `MESSAGE_RECEIVED` | `'message_sent'` / `'message_received'` | 8-9 |

与连接/设置相关：

| 常量 | 字符串值 | 行 |
|---|---|---|
| `CHATCOMPLETION_SOURCE_CHANGED` | `'chatcompletion_source_changed'` | 35 |
| `CHATCOMPLETION_MODEL_CHANGED` | `'chatcompletion_model_changed'` | 36 |
| `OAI_PRESET_CHANGED_BEFORE` | `'oai_preset_changed_before'` | 37 |
| `OAI_PRESET_CHANGED_AFTER` | `'oai_preset_changed_after'` | 38 |
| `MAIN_API_CHANGED` | `'main_api_changed'` | 96 |
| `ONLINE_STATUS_CHANGED` | `'online_status_changed'` | 79 |
| `SETTINGS_LOADED` / `SETTINGS_UPDATED` | `'settings_loaded'` / `'settings_updated'` | 29-30 |
| `SETTINGS_LOADED_BEFORE` / `SETTINGS_LOADED_AFTER` | `'settings_loaded_before'` / `'settings_loaded_after'` | 33-34 |
| `CONNECTION_PROFILE_LOADED` / `_CREATED` / `_UPDATED` / `_DELETED` | `'connection_profile_loaded'` 等 | 81-84 |
| `SECRET_WRITTEN` / `SECRET_ROTATED` / `SECRET_DELETED` / `SECRET_EDITED` | `'secret_written'` 等 | 88-91 |
| `PRESET_CHANGED` / `PRESET_DELETED` / `PRESET_RENAMED` | `'preset_changed'` 等 | 92-94 |

`export const eventSource = new EventEmitter([event_types.APP_READY, event_types.APP_INITIALIZED]);`（`events.js:113` †）。

### 5.2 生成生命周期实际发射点

| 事件 | 发射位置 | 载荷 |
|---|---|---|
| `GENERATION_STARTED` | `public_script.js:4299` | `(type, {automatic_trigger, force_name2, quiet_prompt, quietToLoud, skipWIAN, force_chid, signal, quietImage}, dryRun)` |
| `GENERATION_AFTER_COMMANDS` | `public_script.js:4321` | 同上 |
| `GENERATE_BEFORE_COMBINE_PROMPTS` | `public_script.js:5234` | `data`（含 `combinedPrompt` 可覆盖） |
| `GENERATE_AFTER_COMBINE_PROMPTS` | `public_script.js:5243` | `{ prompt, dryRun }`（可改 `prompt`） |
| `CHAT_COMPLETION_PROMPT_READY` | `openai.js:1619`、`public_script.js:4037` | `{ chat, dryRun }`（可改 `chat`） |
| `GENERATE_AFTER_DATA` | `public_script.js:5318` | `(generate_data, dryRun)`，chat 时 `generate_data.prompt` 是 messages 数组 |
| `CHAT_COMPLETION_SETTINGS_READY` | `openai.js:3146` | `generate_data`（**最终 body，发出前**） |
| `TEXT_COMPLETION_SETTINGS_READY` | `textgen-settings.js:1847` † | `params`（最终 body） |
| `STREAM_TOKEN_RECEIVED` | `public_script.js:3895` | `text` |
| `GENERATION_STOPPED` | `public_script.js:5618` | 无载荷 |
| `GENERATION_ENDED` | `public_script.js:3536` | `chat.length` |
| `CHATCOMPLETION_MODEL_CHANGED` | `openai.js:6017` | 新 model |
| `CHATCOMPLETION_SOURCE_CHANGED` | `openai.js:6976` | 新 source |
| `OAI_PRESET_CHANGED_BEFORE` | `openai.js:5034` | preset 对象 |
| `MAIN_API_CHANGED` | `public_script.js:11750` | `{ apiId }` |
| `ONLINE_STATUS_CHANGED` | `public_script.js:7156` | `online_status` |
| `SETTINGS_UPDATED` | `public_script.js:8110` | 无载荷 |

### 5.3 `getContext()` 中与 API 有关的字段（`st-context.js:115-309` †）

| 字段 | 行 | 指向 |
|---|---|---|
| `getRequestHeaders` | 129 | `public_script.js:647` |
| `eventSource` | 138 | `events.js:113` |
| `eventTypes` | 139 | `event_types` |
| `generate` | 143 | `Generate`（`public_script.js:4290`） |
| `sendStreamingRequest` | 144 | `public_script.js:6147` |
| `sendGenerationRequest` | 145 | `public_script.js:6116` |
| `stopGeneration` | 146 | `public_script.js:5607` |
| `mainApi` | 200 | `main_api` 的**值快照**（字符串，非引用） |
| **`chatCompletionSettings`** | 227 | `oai_settings`（`openai.js:520` 的同一对象） |
| **`textCompletionSettings`** | 228 | `textgenerationwebui_settings`（`textgen-settings.js` 的同一对象） |
| `powerUserSettings` | 229 | `power_user` |
| `getTextGenServer` | 286 | `textgen-settings.js:351` † |
| `getChatCompletionModel` | 289 | `openai.js:1722` |
| `ChatCompletionService` | 292 | `custom-request.js:421` † |
| `TextCompletionService` | 293 | `custom-request.js:79` † |
| `ConnectionManagerRequestService` | 294 | `extensions/shared.js:392` † |
| `generateRaw` / `generateRawData` | 205-206 | `public_script.js:4122 / 4000` |
| `executeSlashCommandsWithOptions` | 171 | 可执行 `/secret-id` |
| `extensionSettings` | 201 | 扩展设置存储 |
| `event_types`（蛇形兼容别名） | 223 | 同 `eventTypes` |

`getContext()` 每次调用返回**新对象**，但字段值多为原对象引用（`maxContext` 是 `Number(max_context)` 快照，134）。

---

## 6. 全局可达性（决定「无侵入」能做到哪一步）

### 6.1 证据链

1. `public_index.html:8218` 只加载 `<script type="module" src="script.js">`，页面内联脚本（8219-8228）只处理 CSS 变量，**不向 window 挂任何业务对象**。
2. `public_script.js:271`：`import { getContext } from './scripts/st-context.js';`
3. `public_script.js:292-296`：**唯一**的全局挂载点

```js
// API OBJECT FOR EXTERNAL WIRING
globalThis.SillyTavern = {
    libs,
    getContext,
};
```

4. 其余全部是 ESM 导出：`export function getRequestHeaders(...)`（`public_script.js:647`）、`export async function Generate(...)`（`4290`）、`export async function sendGenerationRequest`（`6116`）、`export async function sendStreamingRequest`（`6147`）、`export { oai_settings, sendOpenAIRequest, ... }`（`openai.js:86-98`）。
5. 全仓 `window.X =` / `globalThis.X =` 仅 `public_script.js:293` 一处（`grep` 结论）；`globalThis.CSSAnimation`（10216）是读不是写。

### 6.2 直接回答

| 符号 | 扩展/酒馆助手脚本能否直接拿到 | 依据 |
|---|---|---|
| `oai_settings` | ❌ `window.oai_settings` 不存在 | 只在 `openai.js:520` 定义并 ESM 导出（86-98），页面无全局 |
| `sendOpenAIRequest` | ❌ 连 `getContext()` 里也没有 | `openai.js:93` 仅 ESM 导出；`st-context.js` 未收录 |
| `getRequestHeaders` | ❌ 全局没有，但 ✅ `SillyTavern.getContext().getRequestHeaders` 有 | `public_script.js:647` + `st-context.js:129` † |
| `eventSource` / `event_types` | ❌ 全局没有，✅ `getContext().eventSource` / `.eventTypes` | `public_script.js:278` import；`st-context.js:138-139` † |
| `Generate` | ❌ 全局没有，✅ `getContext().generate` | `st-context.js:143` † |

> 结论：**页面 window 作用域里只有 `SillyTavern`（= `{ libs, getContext }`）**。任何第三方脚本必须通过 `SillyTavern.getContext()` 取能力，或直接操作 DOM / 包装 `fetch`。

### 6.3 等价物映射（`SillyTavern.getContext()`）

| 想要 | 用 |
|---|---|
| `oai_settings` | `chatCompletionSettings`（同一对象引用，**可写**，写后调 `saveSettingsDebounced()`） |
| `textgenerationwebui_settings` | `textCompletionSettings`（同上） |
| `getRequestHeaders()` | `getRequestHeaders()` |
| `Generate(...)` | `generate(...)`（签名一致，`st-context.js:143`） |
| `sendOpenAIRequest` | ❌ 无；最近替代：`ChatCompletionService.sendRequest/processRequest`（`custom-request.js:462/544` †）或 `sendStreamingRequest` + 自建 `generate_data` |
| 保存设置 | `saveSettingsDebounced()`（`public_script.js:470` → `saveSettings` 8051 → `POST /api/settings/save` 8103，`oai_settings` 在 payload 8090） |
| 切 key | `executeSlashCommandsWithOptions('/secret-id <id>')`（命令注册 `public_scripts_secrets.js:767-799`）或直接 `POST /api/secrets/rotate`（`459-476`） |
| 读所有 key 的 id/label/active | `POST /api/secrets/read`（`public_scripts_secrets.js:411-426`），返回 `{ [key]: [{id, value(掩码), label, active}] }`（服务端 `secrets.js:343-368` †） |

### 6.4 环境注意（酒馆助手 / 扩展）

- 扩展若通过 `getContext()` 拿到的是**同一批对象引用**，因此「改 `chatCompletionSettings.model` 再 `saveSettingsDebounced()`」会立刻影响所有读取该对象的插件 —— 这正是 §7 中低侵入方案要规避的。
- 酒馆助手若在 **iframe** 内执行，`SillyTavern` 可能位于 `window.parent` / `window.top`；同源可直接取，否则不可达（**未逐版本确认**，请实测）。
- **无法**从外部改写 ESM 导出绑定（例如给 `sendOpenAIRequest` 重新赋值）：ESM 具名导出是只读 live binding，`import * as m` 后 `m.sendOpenAIRequest = ...` 在严格模式下抛 `TypeError`。所以「monkey-patch 函数」只能作用于 `window.*`（如 `fetch`）或原型方法。

---

## 7. 可劫持点清单（侵入性从小到大）

> 评估维度：
> ① 失败自动换 key ② 多供应商切换 ③ 不影响其他插件读原生配置 ④ 升级稳定性 ⑤ 能否纯前端单文件实现

### S1. 纯只读监听（`eventSource.on` + 读 `chatCompletionSettings`）

- 挂载：`getContext().eventSource.on(eventTypes.GENERATION_STARTED, ...)`（发点 `public_script.js:4299`）、`CHAT_COMPLETION_SETTINGS_READY`（`openai.js:3146`）、`TEXT_COMPLETION_SETTINGS_READY`（`textgen-settings.js:1847` †）。
- 能力：①②❌（只能观察，不能改）；③✅；④✅（事件名 5 年未变，`events.js:22-25`）；⑤✅。
- 用途：做「请求日志/用量统计/失败检测」的地基。

### S2. 事件内**就地**改 `generate_data`（不改全局 settings）

- 挂载：`eventSource.on(eventTypes.CHAT_COMPLETION_SETTINGS_READY, (data) => { data.model = ...; data.chat_completion_source = ...; })`。监听器同步执行（`emit` 为 `await`，`openai.js:3146`），改的是**即将发出的 body**。
- 对 Text：`TEXT_COMPLETION_SETTINGS_READY`（`params`，`textgen-settings.js:1847` †）。
- 能力：①部分（可换 `secret_id` 字段！见 S5）、②✅（同一个请求内改 `chat_completion_source` + `model`）、③✅（`oai_settings` 不变）、④✅、⑤✅。
- 限制：只能改**一次**请求；UI 上显示仍是原配置（用户会困惑）；`GENERATE_AFTER_DATA`（5318）更早，但那时 chat 的 `generate_data.prompt` 还是 messages 数组、尚未走 `createGenerationParameters`，改了 `model` 也没用（model 在 `openai.js:3144` 才读）。

### S3. 直接改写 `chatCompletionSettings` 字段 + `saveSettingsDebounced()`

- 位置：`getContext().chatCompletionSettings.xxx = ...`（`st-context.js:227` †）→ `saveSettingsDebounced()`（`public_script.js:470`，落盘 `saveSettings` 8051 → `/api/settings/save` 8103）。
- 能力：①✅（可在失败后改 `chat_completion_source`，但需重发生成）、②✅、③❌（所有插件读到的是同一对象，且 `openai.js` 会在 `CHATCOMPLETION_SOURCE_CHANGED` 时重建 UI，`6976`）、④⚠️（字段名随版本增删，`settingsToUpdate` `openai.js:305` 是权威清单）、⑤✅。
- 已知副作用：`onConnectButtonClick`/`getStatusOpen` 会**回写** `oai_settings.*_model`（`openai.js:2104` 等）；`bind_preset_to_connection`（`openai.js:516`）会在连接切换时应用 preset，见 `onSettingsPresetChange`（`5020`）。脚本改动可能被 preset 覆盖。

### S4. `GENERATE_AFTER_DATA` 改写最终 body

- 位置：`public_script.js:5318`。Chat 下 `generate_data = { prompt: messages }`（5303），可改 `messages`；Text 下是完整 textgen 参数。
- 能力：①❌（此时还不知道结果）、②✅（改 `api_server`/`model`/`chat_completion_source` 无效——chat 的 source/model 是在 `sendOpenAIRequest` 内部重新读 `oai_settings` 的，`openai.js:3144-3145`）、③✅、④✅、⑤✅。
- 结论：**对 Chat Completion 基本无用**（只能改 messages），对 Text Completion 有用（`generate_data` 就是最终 body）。

### S5. 多 key：`/api/secrets/rotate` 或 `/secret-id` 斜杠命令

- 原生能力（1.19.1 已支持一个服务多把 key，`secrets.js:343-368` †、`public_scripts_secrets.js:411-426`）：
  - 列 key：`POST /api/secrets/read` → `secret_state[key] = [{id,label,active,maskedValue}]`
  - 切 key：`POST /api/secrets/rotate {key,id}`（`public_scripts_secrets.js:459-476`）
  - 斜杠命令：`/secret-id`（别名 `/secret-rotate`，`public_scripts_secrets.js:767-799`），可从脚本 `executeSlashCommandsWithOptions('/secret-id <id>')`
- 能力：①✅（失败后切下一把，再重发）、②❌（同 source 内轮换）、③⚠️（**全局 active key 变了**，其他插件的下一次请求也会用新 key；但配置文件 `oai_settings` 未被改）、④✅（官方 API）、⑤✅。
- 限制：切 key 后不会自动重发；`rotateSecret` 会触发 `$('#main_api').trigger('change')`（470）→ 触发重连/状态检查，有副作用。

### S6. `fetch` 层代理 + `secret_id` 重放（**推荐主线**）

- 原理：包装 `window.fetch`，拦截 `openai.js:3148` 与 `public_script.js:6179` / `textgen-settings.js:1292` † 这三个 URL；失败（非 2xx / 网络异常）时读 `init.body` 的 JSON，换成下一把 key 的 `secret_id`（或换 `chat_completion_source` + `model`）后 `fetch` 重放。
- 服务端已支持 `secret_id` 选 key：`chat-completions.js:1789`、`1793`、`1798`、`1802` 等（†，逐来源 `readSecret(..., request.body.secret_id)`）。
- 能力：①✅（**最干净**：不改 `oai_settings`、不改全局 active key，只用本请求的 `secret_id`）、②✅（同一 payload 里换 `chat_completion_source`/`model`/`reverse_proxy`/`custom_url`）、③✅、④⚠️（URL 与 body 协议稳定，但 `secret_id` 属半公开约定，需版本回归测试）、⑤✅。
- 限制：**流式响应一旦开始消费就无法透明重放**（SSE 已渲染）；只能对「请求阶段失败」（401/429/5xx/DNS）重试。流中断需配合 S7/S1 判断 `streamingProcessor.isFinished`（`public_script.js:5408`）。

### S7. 自建「调度层」：`ChatCompletionService.sendRequest` / `ConnectionManagerRequestService`

- 位置：`custom-request.js:462` †、`custom-request.js:544` †（`processRequest`）、`extensions/shared.js:423` †（按 connection profile，含 `secret-id`，`450`）。
- 能力：①✅✅（自己写循环，key 与供应商都自选）、②✅✅（`profileId` 即一套完整「URL+key+model+preset」）、③✅（完全不碰 `oai_settings`）、④⚠️（`sendRequest` 签名稳定，`profile` 字段随 Connection Manager 演进）、⑤✅（都在 `getContext()` 里）。
- 限制：**绕开**了 `Generate` 的 prompt 组装与 `saveReply` 落库，需要自己拼 messages、自己处理流式 UI；不适合「接管用户正常点发送」，适合「第二通道」。

### S8. 客户端 Sidecar 代理（自建端点）

- 做法：本地起一个 HTTP 服务做 key 池/多供应商路由，然后：
  - Chat：把 `oai_settings.reverse_proxy`（`openai.js:537-563` 会弹安全确认）或 `chat_completion_source = 'custom'` + `custom_url`（`openai.js:2923`）指向 sidecar；
  - Text：把 `textgenerationwebui_settings.server_urls[type]` / `api_server`（`textgen-settings.js:1657` †）指向 sidecar。
- 能力：①✅✅（服务端做重试最自由，包括流式）、②✅✅、③❌（必须改 ST 配置，且 `reverse_proxy` 有弹窗、`proxy_password` 会随请求发出 `openai.js:2852`）、④✅（只依赖 URL/字段，不依赖内部函数）、⑤❌（需要用户装服务）。
- 适合：重度用户、离线部署；不适合「零配置单文件脚本」。

### S9. 改 ST 源码 / 注入自定义模块

- 唯一能让「自动换 key 重试」发生在 `sendOpenAIRequest` 内部（`openai.js:3138-3211`）的方法。
- 能力：全 ✅，但 ④❌（每次升级要重打补丁），⑤❌。**不推荐**作为产品方案。

### 7.1 评估矩阵

| 方案 | ①失败自动换 key | ②多供应商 | ③不污染原生配置 | ④升级稳定性 | ⑤纯前端单文件 |
|---|---|---|---|---|---|
| S1 只读监听 | ❌ | ❌ | ✅ | ✅✅ | ✅ |
| S2 事件内改 body | ⚠️（仅 `secret_id`） | ✅ | ✅ | ✅ | ✅ |
| S3 改 settings + save | ✅（需重发） | ✅ | ❌ | ⚠️ | ✅ |
| S4 `GENERATE_AFTER_DATA` | ❌ | ⚠️（仅 Text） | ✅ | ✅ | ✅ |
| S5 `/secrets/rotate` | ✅ | ❌ | ⚠️（全局 active） | ✅ | ✅ |
| **S6 fetch 代理 + `secret_id`** | ✅✅ | ✅✅ | ✅ | ⚠️ | ✅ |
| S7 Service 自建调度 | ✅✅ | ✅✅ | ✅ | ⚠️ | ✅ |
| S8 Sidecar 代理 | ✅✅ | ✅✅ | ❌ | ✅ | ❌ |
| S9 改源码 | ✅✅ | ✅✅ | ✅ | ❌ | ❌ |

### 7.2 推荐结论

1. **主线：S6（`fetch` 包装 + `secret_id` 重放）**。理由：唯一能同时满足「失败自动换 key」「多供应商」「不动 `oai_settings`」「单文件」的方案；服务端已原生支持 `secret_id`（`chat-completions.js:1789` 等 †），无需改 ST。
2. **补强：S5** 提供 key 池管理 UI（读 `/api/secrets/read` 拿 `id/label/active`，必要时 `/api/secrets/rotate` 把用户选定的 key 设为全局 active），**S2** 用于「本次请求临时切模型/来源」。
3. **仅当需要「流式中途失败也自动恢复」时**，才升级到 **S8 sidecar**（服务端可无感重放），或退而用 **S7** 在应用层整段重生成。
4. **不要用 S3 作为主要手段**：`saveSettingsDebounced()` 是全局写，会覆盖 preset 绑定（`openai.js:5020`、516），并且会被 `saveModelList` 的回写（`2104` 等）干扰；也不要用 S9。
5. **务必实现的护栏**（对应 §3.6）：只对「请求阶段失败」重试；尊重 `streamingProcessor.abortController.signal`（`public_script.js:6154`）与全局 `abortController`（`5613`）；重试前若已创建消息要 `deleteLastMessage()`（先例 `5414`）；每次重试重建 `AbortSignal`（`openai.js:3139-3142` 的默认 signal 逻辑可参考）。

---

## 8. 未确认项

1. `src/endpoints/backends/text-completions.js` 是否同样接受 `secret_id`（Chat 侧已确认；Text 侧仅见 `shared.js:477` † 传递）——**未确认**。
2. 酒馆助手 iframe 环境下 `SillyTavern` 的确切可达路径（`window.parent.SillyTavern` vs 直接 `window.SillyTavern`）——**未确认**，取决于 JS-Slash-Runner 的注入上下文。
3. `events.js` / `st-context.js` / `textgen-settings.js` 等文件不在 `st-ref` 副本内，本报告行号取自同 tag 的 git blob；若用户实际安装的是 patch 版本，需二次核对。
4. `openai.js` 的 `#model_zai_select` / `#model_minimax_select` 在 `getStatusOpen` 中被跳过（4460-4473），但 UI 仍存在选择框；其选项来源（静态 HTML 还是别处回填）**未确认**。
5. ST 是否在服务端对 429 做任何自动重试（`src/endpoints/backends/chat-completions.js` 中未见 retry 相关代码，但未逐行通读 2995 行）——**未确认**，倾向「无」。
