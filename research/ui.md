# SillyTavern 1.19.1 —「API 连接」界面 DOM 与密钥存取机制剖析

> 分析对象：`st-ref\` 本地副本（`package.json` version = **1.19.1**，SillyTavern）。
> 覆盖文件：`public_index.html`（8231 行）、`public_scripts_openai.js`（7396 行）、`public_scripts_secrets.js`（1293 行）、`public_script.js`（12599 行）、`public_scripts_textgen-settings.js`（1849 行）、`public_scripts_textgen-models.js`（1529 行）、`public_scripts_power-user.js`、`public_scripts_extensions_shared.js`。
> **未包含**：服务端 `src/endpoints/secrets.js`、`src/endpoints/settings.js`、`public/locales/zh-cn.json`。凡依赖这些文件才能确定的结论，正文标注「未确认」。
> 行号写法：`文件:行`，对应 `st-ref` 下真实文件名（`/` 已被替换为 `_`）。

---

## 0. 结论速览（先读这一段）

1. **API key 不在 localStorage，也不在 `oai_settings`。** 它由**服务端**持有（`data/<user>/secrets.json`，`SecretStateMap` 结构，见 `public_scripts_secrets.js:336` 的类型注释），前端只持有一份 **masked 元数据** `secret_state`（`public_scripts_secrets.js:338`）。
2. **前端不存在 `writeSettings`/`localStorage['oai_settings']` 这类旧版路径**。1.19.1 的全部设置（含 `oai_settings`、`textgenerationwebui_settings`、`power_user`、`proxies`）都通过 `POST /api/settings/save` 写进服务端 `settings.json`（`public_script.js:8069-8103`），读取用 `POST /api/settings/get`（`public_script.js:7914`）。
3. **生成请求不携带 API key。** `getRequestHeaders()` 只输出 `Content-Type` + `X-CSRF-Token`（`public_script.js:647-658`）；`/api/backends/chat-completions/generate` 的请求体里只有 source/URL/模型/代理等**配置**字段（`public_scripts_openai.js:2804-3050`），key 完全由服务端从 secrets 注入。
4. **唯一「会随请求体出门」的密码是 `proxy_password`**，而且它**不是 secret**：它存在 `oai_settings.proxy_password`（→ `settings.json` 明文），并作为 `generate_data.proxy_password` 发送（`public_scripts_openai.js:2849-2853`）。
5. **一键「保存/查看/清除」三连按钮在 1.19.1 并不存在。** 每个 key 输入框右侧只有 **一个钥匙图标** `<div class="manage-api-keys" data-key="...">`，点击打开「密钥管理器」弹窗（新增 / 轮换 / 重命名 / 删除 / 复制 / 复制 ID）。真正的落盘时机是 **点击 Connect**（`public_scripts_openai.js:6086`、`public_scripts_textgen-settings.js:1115`），写完后输入框被清空（`public_scripts_secrets.js:373`）。
6. **没有「刷新模型列表」按钮。** Chat Completion 的模型列表来自 Connect/状态检查响应的 `data` 数组 → `saveModelList()`（`public_scripts_openai.js:4556-4558`、`2025`）。全站唯一的 refresh 图标是 Horde 的 `#horde_refresh`（`public_index.html:2352`）。
7. **`#ai-config-block` 不存在。** 现存的对应容器是：右侧抽屉 `#sys-settings-button` → `#rm_api_block`（`public_index.html:2282-2289`），以及左侧「AI Response Configuration」`#ai-config-button` → `#left-nav-panel`（`public_index.html:68-72`，内含 `#openai_settings:1878`、`#openai_api-presets:172`）。另有功能无关的 `#advanced-ai-config-block`（`public_index.html:1005`，属于 Advanced Formatting）。
8. **覆盖式改造必须「隐藏而非删除」原生节点。** 原生代码大量使用**全局 `#id` 选择器**且不做 null 检查；删除 `#main_api` 或 `#settings_preset_openai` 会抛**真异常**（`public_script.js:7825-7831`、`public_scripts_openai.js:5026-5028` → `4274`/`4301`），其余多数为**静默失效**。详细清单见 §5.4。

---

## 1. 容器层级与控件清单

### 1.1 入口与容器

| 节点 ID | 角色 | 源码行 |
|---|---|---|
| `#sys-settings-button` | 「API 连接」抽屉根（`class="drawer"`） | `public_index.html:2282` |
| `#API-status-top` | 抽屉把手图标，`title="API Connections"`，`no_connection_text="No connection..."` | `public_index.html:2284` |
| `#rm_api_block` | **抽屉内容主体**（`drawer-content closedDrawer`），等价于任务书里的「ai-config-block」 | `public_index.html:2286` |
| `#title_api` | 标题 `API` | `public_index.html:2287` |
| `#main-API-selector-block` | 主 API 下拉的包裹层 | `public_index.html:2289` |
| `#openai_api` | Chat Completion 整块（`style="display:none"`） | `public_index.html:2918` |
| `#textgenerationwebui_api` | Text Completion 整块（`style="display:none"`） | `public_index.html:2426` |
| `#kobold_api` / `#kobold_horde` / `#novel_api` | 其余三个连接器区块 | `2366` / `2298` / `2386` |
| `#ai-config-button` → `#left-nav-panel` | 左侧「AI Response Configuration」面板（**不在** API 抽屉内） | `public_index.html:68` → `72` |

### 1.2 主 API 下拉 `#main_api`

| 项 | 值 |
|---|---|
| DOM id | `main_api`（`<select>`） |
| 可见文案 | `Text Completion` / `Chat Completion` / `NovelAI` / `AI Horde` / `KoboldAI Classic`（i18n key 与英文同形；值 `textgenerationwebui` / `openai` / `novel` / `koboldhorde` / `kobold`） |
| 写入字段 | 全局变量 `main_api`（`public_script.js:7861`），保存时进 `settings.main_api`（`public_script.js:8079`），**无 localStorage 键** |
| 绑定 | `$('#main_api').on('change')` → `changeMainAPI(); saveSettingsDebounced(); emit(MAIN_API_CHANGED)`（`public_script.js:11746-11751`） |
| 行号 | `public_index.html:2290-2296` |

### 1.3 Text Completion `#textgenerationwebui_api`（`public_index.html:2426-2917`）

高度模板化：`#textgen_type` 决定显示哪个 `[data-tg-type]` 分区。

| 控件 ID | 可见文案（EN / i18n 键） | 写入 | 行号 |
|---|---|---|---|
| `textgen_type` | 分区标题 `API Type`；选项 `Aphrodite` `DreamGen` `Featherless` `Generic (OpenAI-compatible) [LM Studio, LiteLLM, etc.]` `HuggingFace (Inference Endpoint)` `InfermaticAI` `KoboldCpp` `llama.cpp` `Mancer` `Ollama` `OpenRouter` `TabbyAPI` `Text Generation WebUI (oobabooga)` `TogetherAI` `vLLM` | `textgenerationwebui_settings.type`（`textgen-settings.js:919`） | `2430-2446` |
| `api_key_togetherai` | `TogetherAI API Key` | secret `api_key_togetherai` | `2451` |
| `api_key_openrouter-tg`（注意：**不是** `api_key_openrouter`） | `OpenRouter API Key` | secret `api_key_openrouter` | `2476` |
| `openrouter_model` / `openrouter_providers_text` / `openrouter_quantizations_text` / `openrouter_allow_fallbacks_textgenerationwebui` | `OpenRouter Model` / `Model Providers` / `Model Quantizations` / `Allow fallback providers` | `textgenerationwebui_settings.*` | `2484` / `2495` / `2504` / `2498` |
| `api_key_infermaticai` + `model_infermaticai_select` | `InfermaticAI API Key` / `InfermaticAI Model` | secret + `infermaticai_model` | `2520` / `2528` |
| `api_key_dreamgen` + `model_dreamgen_select` | `DreamGen API key` / `DreamGen Model` | secret + `dreamgen_model` | `2543` / `2551` |
| `api_key_mancer` + `mancer_model` | `Mancer API key` / `Mancer Model` | secret + `mancer_model` | `2568` / `2577` |
| `api_key_generic`、`generic_api_url_text`、`generic_model_textgenerationwebui`、`generic_model_fill`、`generic_model_select` | `Generic API Key` / URL / `Model ID (optional)` / 模型列表 | secret + `server_urls.generic` + `generic_model` | `2587` / `2597` / `2601` / `2602` / `2606` |
| `api_key_ooba`、`textgenerationwebui_api_url_text` | `Text Generation WebUI API Key` / URL | secret `api_key_ooba` | `2627` / `2637` |
| `api_key_featherless`、`featherless_model_search_bar`、`featherless_model_sort_order`、`featherless_model_pagination_container`、`featherless_model_grid_toggle`、`featherless_model` | 搜索/排序/分页/网格切换/隐藏 select | secret + `featherless_model` | `2649` / `2661` / `2662` / `2679` / `2680` / `2686` |
| `api_key_vllm`、`vllm_api_url_text`、`vllm_model` | `vLLM API Key` / URL / 模型 | secret + `server_urls.vllm` | `2700` / `2710` / `2714` |
| `api_key_huggingface`、`huggingface_api_url_text` | HuggingFace | secret | `2724` / `2734` |
| `api_key_aphrodite`、`aphrodite_api_url_text`、`aphrodite_model` | Aphrodite | secret + `server_urls.aphrodite` | `2746` / `2756` / `2760` |
| `api_key_llamacpp`、`llamacpp_api_url_text`、`llamacpp_model` | llama.cpp | secret + `server_urls.llamacpp` | `2775` / `2785` / `2791` |
| `ollama_api_url_text`、`ollama_model`、`ollama_download_model` | Ollama | `server_urls.ollama` + `ollama_model` | `2807` / `2813` / `2818` |
| `api_key_tabby`、`tabby_api_url_text`、`tabby_model`、`tabby_download_model` | TabbyAPI | secret + `server_urls.tabby` | `2832` / `2842` / `2848` / `2870` |
| `api_key_koboldcpp`、`koboldcpp_api_url_text` | KoboldCpp | secret | `2884` / `2894` |
| `bypass_status_check_textgenerationwebui` | `Bypass status check`（仅 ooba / generic 显示，外层 `data-tg-type="ooba, generic"`） | `textgenerationwebui_settings.bypass_status_check` | `2898-2901` |
| `context_size_derived` | `Derive context size from backend`（仅 koboldcpp / llamacpp 显示） | `textgenerationwebui_settings.context_size_derived` | `2902-2905` |
| `api_button_textgenerationwebui` + 同级 `.api_loading` | `Connect` / `Cancel` | 触发 `getStatusTextgen()` | `2908` / `2910` |

> 这些 `[data-tg-type]` 分区自身**没有 id**，靠属性选择：`togetherai 2448`、`openrouter 2466`、`infermaticai 2517`、`dreamgen 2535`、`mancer 2558`、`generic 2584`、`ooba 2613`、`featherless 2641`、`vllm 2692`、`huggingface 2721`、`aphrodite 2738`、`llamacpp 2767`、`ollama 2798`、`tabby 2824`、`koboldcpp 2876`。

### 1.4 Chat Completion 通用区

| 控件 ID | 可见文案（EN / i18n） | 写入 | 行号 |
|---|---|---|---|
| `chat_completion_source` | 标题 `Chat Completion Source`；下拉见 §2.1 | `oai_settings.chat_completion_source` | `2919-2954` |
| `openai_proxy_preset` | 折叠区 `Reverse Proxy` → `Proxy Presets` / `Saved addresses and passwords.` | `proxies` 数组 + `selected_proxy` | `2955-2975`（`2957`/`2961`/`2971`） |
| `save_proxy` / `delete_proxy` | 图标按钮，`title="Save Proxy"` / `"Delete Proxy"` | `proxies` / `selected_proxy` | `2973` / `2974` |
| `openai_reverse_proxy_name` | `Proxy Name` / `This will show up as your saved preset.`，placeholder `...` | 预设名（不直接进设置） | `2976-2986` |
| `openai_reverse_proxy` | `Proxy Server URL` / `Alternative server URL (leave empty to use the default value).`，placeholder `https://api.openai.com/v1`；警告 `Doesn't work? Try adding /v1 at the end!` | `oai_settings.reverse_proxy`（`public_scripts_openai.js:6031`） | `2988-3003` |
| `openai_proxy_access_key` | `Proxy Password` / `Will be used as a password for the proxy instead of API key.` | `oai_settings.proxy_password`（`6994`） | `3004-3014` |
| `openai_proxy_access_key_show` | 眼睛图标，`title="Peek a password"` | 仅切 `masked-secret` class（`6196-6200`） | `3015` |
| `ReverseProxyWarningMessage` | `Using a proxy that you're not running yourself is a risk…` / `ANY support requests will be REFUSED…` / `Do not proceed if you do not agree to this!` | — | `3019-3034` |
| `openai_api_usage` | 链接 `View API Usage Metrics` | — | `3038` |
| `api_key_openai` + `.manage-api-keys[data-key=api_key_openai]` | `OpenAI API key` / `Enter it in the box below:` / `For privacy reasons, your API key will be hidden after you click 'Connect'.` | secret `api_key_openai` | `3036-3065` |
| `ReverseProxyWarningMessage2` | `Use "Proxy password" field instead. This input will be ignored.` | — | `3058-3062` |
| `model_openai_select` | `OpenAI Model`（静态 optgroup：GPT-6 / GPT-5.6 / … / Other） | `oai_settings.openai_model` | `3067-3162` |
| `openai_external_category` | `<optgroup label="External">`，Conn 后用 API 返回填充 | `model_list`（内存） | `3160` |
| `openai_bypass_status_check` | `Bypass API status check` | `oai_settings.bypass_status_check` | `3163-3166` |
| `openai_show_external_models` | `Show "External" models (provided by API)` | `oai_settings.show_external_models` | `3167-3170` |
| `cc_sort_models` / `cc_group_models` | `Model Sorting` → `Alphabetically` / `Prompt Price (cheapest)` / `Completion Price (cheapest)` / `Context Size`；`Group by vendors` | `oai_settings.sort_models` / `group_models` | `4013-4043`（`4022`/`4032`） |
| `custom_prompt_post_processing` | `Prompt Post-Processing` → `None` / `Merge consecutive roles (with tools)` / `Semi-strict…` / `Strict…` / 无工具版本 | `oai_settings.custom_prompt_post_processing` | `4044-4067` |
| `api_button_openai` | `Connect`，`class="api_button menu_button"` | `onConnectButtonClick`（`6036`） | `4069` |
| （`.api_loading`） | `Cancel` | 取消状态检查 | `4070` |
| `customize_additional_parameters` | `Additional Parameters`（仅 custom） | 打开弹窗写 `custom_include_body` 等 | `4071`（`6201-6225`） |
| `.openrouter_authorize` | `Authorize`（仅 openrouter） | OAuth → `writeSecret` | `4072`（`public_scripts_secrets.js:523`） |
| `test_api_button` | `Test Message`，title `Verifies your API connection by sending a short test message…` | `testApiConnection`（`6172`） | `4073` |
| `.online_status` | `No connection...` / `Valid` / `Key saved; press "Test Message" to verify.` | `setOnlineStatus` | `4075-4078` |
| `auto-connect-checkbox` | `Auto-connect to Last Server` | `power_user.auto_connect`（`public_scripts_power-user.js:4032`） | `4082-4084` |
| `viewSecrets` | 链接 `View hidden API keys`；`data-i18n="[missing_key_text]Missing key;[key_saved_text]Key saved"`（值 `❌ Missing key` / `✔️ Key saved`） | 仅触发 `/api/secrets/view` | `4085-4087` |

### 1.5 每个 `chat_completion_source` 的专属容器

| source 值 | 容器（id / 标签） | `data-source` | key 输入 | 模型下拉 | 其它专属字段 | 行号 |
|---|---|---|---|---|---|---|
| `openai` | `<form id="openai_form">` | ✔ | `api_key_openai:3055` | `model_openai_select:3068` | `openai_bypass_status_check`、`openai_show_external_models` | `3035-3172` |
| `claude` | `<form id="claude_form">` | ✔ | `api_key_claude:3179` | `model_claude_select:3187` | 无（代理走公共 `openai_reverse_proxy`） | `3173-3210` |
| `openrouter` | `<form id="openrouter_form">` | ✔ | `api_key_openrouter:3221` | `model_openrouter_select:3229` | `openrouter_use_fallback:3234`、`openrouter_providers_chat:3242`、`openrouter_allow_fallbacks:3245`、`openrouter_quantizations_chat:3255`、`openrouter_provider_warning_chat:3240` | `3211-3267` |
| `ai21` | `<form id="ai21_form">` | ✔ | `api_key_ai21:3271` | `model_ai21_select:3279` | — | `3268-3301` |
| `makersuite` | `<form id="makersuite_form">` | ✔ | `api_key_makersuite:3305` | `model_google_select:3313`（含 `google_other_models:3361` optgroup） | — | `3302-3364` |
| `vertexai` | `<div id="vertexai_form">`（**不是 form**） | ✔ | Express: `api_key_vertexai:3391`；Full: `vertexai_service_account_json:3432` | `model_vertexai_select:3482` | `vertexai_auth_mode:3371`（`express`/`full`）、`vertexai_express_config:3378`、`api_key_vertexai`、`vertexai_express_project_id:3404`、`vertexai_full_config:3416`、`vertexai_service_account_status:3428`、`vertexai_service_account_info:3429`、`vertexai_validate_service_account:3439`、`vertexai_region:3454`(+`datalist vertexai_region_suggestions:3456`) | `3365-3516` |
| `mistralai` | `<form id="mistralai_form">` | ✔ | `api_key_mistralai:3520` | `model_mistralai_select:3528` | — | `3517-3532` |
| `groq` | `<div id="groq_form">` | ✔ | `api_key_groq:3536` | `model_groq_select:3543` | — | `3533-3556` |
| `siliconflow` | `<div id="siliconflow_form">` | ✔ | `api_key_siliconflow:3560` | `model_siliconflow_select:3572` | `siliconflow_endpoint:3567`（`global`/`cn`） | `3557-3575` |
| `minimax` | `<div id="minimax_form">` | ✔ | `api_key_minimax:3579` | `model_minimax_select:3591` | `minimax_endpoint:3586` | `3576-3601` |
| `electronhub` | `<div id="electronhub_form">` | ✔ | `api_key_electronhub:3608` | `model_electronhub_select:3616` | — | `3602-3620` |
| `chutes` | `<div id="chutes_form">` | ✔ | `api_key_chutes:3627` | `model_chutes_select:3635` | `chutes_credits_display:3623` | `3621-3639` |
| `nanogpt` | `<div id="nanogpt_form">` | ✔ | `api_key_nanogpt:3645` | `model_nanogpt_select:3653` | `nanogpt_provider:3662`、`nanogpt_payg_override:3666`、`nanogpt_provider_warning:3660` | `3640-3670` |
| `workers_ai` | `<div id="workers_ai_form">` | ✔ | `api_key_workers_ai:3674` | `model_workers_ai_select:3686` | `workers_ai_account_id:3682`（Account ID，非 secret） | `3671-3690` |
| `deepseek` | `<div id="deepseek_form">` | ✔ | `api_key_deepseek:3694` | `model_deepseek_select:3702` | — | `3691-3706` |
| `fireworks` | `<div id="fireworks_form">` | ✔ | `api_key_fireworks:3710` | `model_fireworks_select:3718` | — | `3707-3722` |
| `cometapi` | `<div id="cometapi_form">` | ✔ | `api_key_cometapi:3726` | `model_cometapi_select:3735` | **下拉项被注释禁用**（`2936`），死代码 | `3723-3740` |
| `perplexity` | `<div id="perplexity_form">` | ✔ | `api_key_perplexity:3744` | `model_perplexity_select:3751` | — | `3741-3772` |
| `cohere` | `<form id="cohere_form">` | ✔ | `api_key_cohere:3776` | `model_cohere_select:3784` | — | `3773-3808` |
| `custom` | `<form id="custom_form">` | ✔ | `api_key_custom:3825`（`(Optional)`） | `custom_model_id:3833`（**文本输入 + datalist** `model_custom_select_fill:3834`）与 `model_custom_select:3838`（下拉） | `custom_api_url_text:3812`（`Custom Endpoint (Base URL)`，placeholder `Example: http://localhost:1234/v1`） | `3809-3840` |
| `xai` | `<div id="xai_form">` | ✔ | `api_key_xai:3848` | `model_xai_select:3856` | — | `3841-3860` |
| `aimlapi` | `<div id="aimlapi_form">` | ✔ | `api_key_aimlapi:3866` | `model_aimlapi_select:3873` | — | `3861-3875` |
| `pollinations` | `<div id="pollinations_form">` | ✔ | `api_key_pollinations:3889`（placeholder `sk_...`），外层 `pollinations_key_section:3882` **按 endpoint 显隐** | `model_pollinations_select:3897` | `pollinations_endpoint:3878`（`anonymous` `Anonymous (No Key)` / `authenticated` `Authenticated (API Key)`） | `3876-3900` |
| `moonshot` | `<div id="moonshot_form">` | ✔ | `api_key_moonshot:3908` | `model_moonshot_select:3915` | — | `3901-3927` |
| `zai` | `<div id="zai_form">` | ✔ | `api_key_zai:3935` | `model_zai_select:3947` | `zai_endpoint:3942`（`common` `Common API` / `coding` `Coding API`） | `3928-3969` |
| `azure_openai` | `<div id="azure_openai_settings">` | ✔ | `api_key_azure_openai:3995` | `azure_openai_model:4005` | `azure_base_url:3974`（placeholder `https://your-resource.openai.azure.com/`）、`azure_deployment_name:3980`、`azure_api_version:3986`（`2025-04-01-preview` / `2024-10-21`） | `3970-4012` |

> Azure 的 5 个输入/下拉都带 `data-setting="…"` 属性（`3974/3980/3986/3995/4005`）。**在本地副本的全部 JS 中检索 `data-setting` 无任何命中**——这是一组当前无人读取的标记属性，改造时可安全忽略。

### 1.6 「保存 / 查看 / 清除」与「刷新模型列表」的真实形态

- **每个 key 输入框旁边只有 1 个按钮**：`<div class="menu_button fa-solid fa-key fa-fw manage-api-keys" data-key="api_key_xxx">`，`title="Manage API keys"`。点击走**事件委托** `$(document).on('click', '.manage-api-keys', …)`（`public_scripts_secrets.js:1139-1146`）。
- 弹窗内容（模板 `secretKeyManager` / `secretKeyManagerListItem`）：`Add Secret`（可空、可带 Label）、每个密钥的 **Rotate（设为 active）/ Rename / Delete / Copy value / Copy ID**（`public_scripts_secrets.js:662-737`）。
- **保存时机**：不是输入框失焦，而是 Connect。OpenAI 系在 `onConnectButtonClick`（`public_scripts_openai.js:6084-6087`）；TextGen 系在 `#api_button_textgenerationwebui` 的 click 里批量写 14 个 key（`public_scripts_textgen-settings.js:1094-1117`）；Vertex SA 在「Validate JSON」时写（`6653`）；OpenRouter OAuth 在回调里写（`public_scripts_secrets.js:584`）。
- 写完立即 `$(INPUT_MAP[key]).val('').trigger('input')`（`public_scripts_secrets.js:373`）——所以**输入框永远不长期承载已保存的 key**。
- 输入框里的内容还有第二种含义：如果输入值等于某个 secret 的 **id**（来自自动补全 datalist），会被当作「切换 active 密钥」并清空输入框（`public_scripts_secrets.js:1147-1165`）。
- **刷新模型**：无按钮。`#api_button_openai` → `getStatusOpen()` → `POST /api/backends/chat-completions/status` → 若响应含 `data[]` 则 `saveModelList()` 重建各模型下拉（`public_scripts_openai.js:4542-4558`）。TextGen 由 `getStatusTextgen()`（`/api/backends/text-completions/status`，`public_scripts_textgen-settings.js:659-724`）触发各 `load*Models()`（`public_scripts_textgen-models.js:484-770`）。

---

## 2. 条件显隐逻辑

### 2.1 `#chat_completion_source` 完整枚举（`public_index.html:2922-2954`，JS 常量 `public_scripts_openai.js:177-204`）

| value | 界面显示名 | HTML 行 | 专属容器 |
|---|---|---|---|
| `openai` | OpenAI | 2924 | `#openai_form` |
| `custom` | Custom (OpenAI-compatible) | 2925 | `#custom_form` |
| `ai21` | AI21 | 2928 | `#ai21_form` |
| `aimlapi` | AI/ML API | 2929 | `#aimlapi_form` |
| `azure_openai` | Azure OpenAI | 2930 | `#azure_openai_settings` |
| `chutes` | Chutes | 2931 | `#chutes_form` |
| `claude` | Claude | 2932 | `#claude_form` |
| `workers_ai` | Cloudflare Workers AI | 2933 | `#workers_ai_form` |
| `cohere` | Cohere | 2934 | `#cohere_form` |
| ~~`cometapi`~~ | ~~CometAPI~~（注释掉，`2936`） | — | `#cometapi_form`（残留） |
| `deepseek` | DeepSeek | 2937 | `#deepseek_form` |
| `electronhub` | Electron Hub | 2938 | `#electronhub_form` |
| `fireworks` | Fireworks AI | 2939 | `#fireworks_form` |
| `groq` | Groq | 2940 | `#groq_form` |
| `makersuite` | Google AI Studio | 2941 | `#makersuite_form` |
| `vertexai` | Google Vertex AI | 2942 | `#vertexai_form` |
| `mistralai` | MistralAI | 2943 | `#mistralai_form` |
| `minimax` | MiniMax | 2944 | `#minimax_form` |
| `moonshot` | Moonshot AI | 2945 | `#moonshot_form` |
| `nanogpt` | NanoGPT | 2946 | `#nanogpt_form` |
| `openrouter` | OpenRouter | 2947 | `#openrouter_form` |
| `perplexity` | Perplexity | 2948 | `#perplexity_form` |
| `pollinations` | Pollinations | 2949 | `#pollinations_form` |
| `siliconflow` | SiliconFlow | 2950 | `#siliconflow_form` |
| `xai` | xAI (Grok) | 2951 | `#xai_form` |
| `zai` | Z.AI (GLM) | 2952 | `#zai_form` |

> 26 个 JS 枚举值 vs 25 个可选项：`cometapi` 有枚举、有 DOM、有 JS 分支，但下拉里被注释 → **不可达代码**。`siliconflow`/`minimax`/`workers_ai` 等有 `_endpoint` 子下拉。

### 2.2 切换调用链（`#chat_completion_source` change）

| # | 动作 | 位置 |
|---|---|---|
| 1 | `$('#chat_completion_source').on('change', …)` | `public_scripts_openai.js:6967` |
| 2 | `cancelStatusCheck('Chat Completion source changed')` + `model_list = []` | `6968-6969` |
| 3 | `oai_settings.chat_completion_source = String($(this).find(':selected').val())` | `6970` |
| 4 | `toggleChatCompletionForms()` ← **显隐主函数** | `6971` / 定义 `6100-6170` |
| 5 | `saveSettingsDebounced()` → `reconnectOpenAi()` → `forceCharacterEditorTokenize()` → `updateFeatureSupportFlags()` | `6972-6975` |
| 6 | `emit(CHATCOMPLETION_SOURCE_CHANGED, source)` | `6976` |

`toggleChatCompletionForms()` 内部两步：

- **A. 按 source 触发对应模型下拉的 `change`**（`6101-6160`），例如 Claude → `$('#model_claude_select').trigger('change')`（`6102`），OpenAI 特殊处理 `show_external_models`（`6104-6108`），Pollinations 额外 `$('#pollinations_key_section').toggle(endpoint === AUTHENTICATED)`（`6146`），Vertex 额外 `onVertexAIAuthModeChange`（`6114`）。
- **B. 通用 `data-source` 扫描**（`6162-6167`）：
  ```js
  $('[data-source]').each(function () {
      const mode = $(this).data('source-mode');
      const validSources = $(this).data('source').split(',');
      const matchesSource = validSources.includes(oai_settings.chat_completion_source);
      $(this).toggle(mode !== 'except' ? matchesSource : !matchesSource);
  });
  ```
  即：`data-source="openai,claude,…"` 逗号列表包含当前 source 才显示；`data-source-mode="except"` 则取反。**这是整块 UI 唯一的分组显隐机制，全部依赖属性，不依赖 id。**

带 `data-source` 的节点（改造时必须保留属性语义或自行接管）：`2955`（Reverse Proxy 折叠区，`openai,claude,mistralai,makersuite,vertexai,deepseek,xai,zai,moonshot`）、`3019`（代理警告，同上）、`3035`/`3173`/`3211`/`3268`/`3302`/`3365`/`3517`/`3533`/`3557`/`3576`/`3602`/`3621`/`3640`/`3671`/`3691`/`3707`/`3723`/`3741`/`3773`/`3809`/`3841`/`3861`/`3876`/`3901`/`3928`/`3970`（各 source 容器）、`4013`（Model Sorting，`openrouter,chutes,electronhub,nanogpt,aimlapi`）、`4071`（Additional Parameters，仅 `custom`）、`4072`（Authorize，仅 `openrouter`）。

### 2.3 二级显隐

| 联动 | 触发 | 实现 | 行号 |
|---|---|---|---|
| Vertex 认证模式 | `#vertexai_auth_mode` change | `onVertexAIAuthModeChange`：`$('#vertexai_form [data-mode]').each(... toggle(mode === authMode))` | `6610-6621` |
| Pollinations 密钥区 | `#pollinations_endpoint` change | `$('#pollinations_key_section').toggle(endpoint === 'authenticated')` | `7337-7342`，另见 `6146` |
| OpenAI 外部模型组 | `#openai_show_external_models` | `$('#openai_external_category').toggle(checked)` | `6987-6991` |
| 代理警告 | `#openai_reverse_proxy` input | `$('.reverse_proxy_warning').toggle(reverse_proxy != '')` | `6032` |
| 模型供应商警告 | 模型 change | `updateOpenRouterProvidersWarning` / `updateNanoGptProvidersWarning` | `public_scripts_textgen-models.js:350`、`470` |

### 2.4 `#main_api` 显隐

`changeMainAPI(api?)`（`public_script.js:7756-7871`）用一张映射表（`7759-7805`）描述每个主 API 的 6 个受控块，然后：

- 先全部 `display:none`（`7810-7821`），再显示命中项（`7825-7831`）；
- `openai` 的 `apiConnector` = `$('#openai_api')`（`7799`），`apiSettings` = `$('#openai_settings')`（`7798`，左侧面板），`apiPresets` = `$('#openai_api-presets')`（`7800`）、`apiRanges` = `$('#range_block_openai')`（`7801`）；
- `openai` 时额外隐藏 `#common-gen-settings-block`（`7854-7858`）；
- 末尾 `main_api = selectedVal; setOnlineStatus('no_connection'); validateDisabledSamplers(); setupChatCompletionPromptManager(oai_settings); forceCharacterEditorTokenize();`（`7861-7870`）。

入口：`$('#main_api').on('change')`（`public_script.js:11746`）与 `getSettings()` 内的 `changeMainAPI()`（`8003`）。

### 2.5 Text Completion 类型显隐

`showTypeSpecificControls(apiType)`（`public_scripts_textgen-settings.js:1159-1178`）：

```js
$('[data-tg-type]').each(function () {
    const mode = String($(this).attr('data-tg-type-mode') ?? '').toLowerCase().trim();
    const tgTypes = $(this).attr('data-tg-type').split(',').map(x => x.trim());
    if (mode === 'except') { $(this)[tgTypes.includes(apiType) ? 'hide' : 'show'](); return; }
    for (const tgType of tgTypes) { if (tgType === apiType || tgType == 'all') { $(this).show(); return; } else { $(this).hide(); } }
});
```

调度方 `showSamplerControls(apiType)`（`1131-1138`）；`#textgen_type` change 处理器在 `917-949`，其中会 `$('#main_api').trigger('change')`（`945`）并在有 server_url 时自动点 Connect（`947-949`）。

---

## 3. 密钥机制（最关键）

### 3.1 key 到底存在哪里

| 层 | 位置 | 证据 |
|---|---|---|
| 持久化 | **服务端** `data/<user>/secrets.json`（按用户隔离），键名即 `SECRET_KEYS` 里的字符串（`api_key_claude`、`api_key_openai`…），值是该 key 下的**密钥数组**（每项含 `id` / `label` / `value`(masked) / `active`） | 客户端类型注释 `import('../../src/endpoints/secrets.js').SecretStateMap`（`public_scripts_secrets.js:336-338`）；读取靠 `POST /api/secrets/read`（`411-426`）；服务端源码不在副本内 → 文件路径为**推断（未确认）** |
| 前端缓存 | 内存变量 `secret_state`（`export let secret_state = {}`，`public_scripts_secrets.js:338`），**只在内存**，不落 localStorage | 全文无 `localStorage.setItem('api_key…')` |
| 输入框 | 仅暂存「待保存的明文」或「secret id」，写后立即清空 | `373`、`1162` |
| 设置对象 | **不含 key**：`oai_settings` / `textgenerationwebui_settings` 里没有任何 `api_key_*` 字段（`default_settings` 全文 `411-518` 无 key 字段） | `public_scripts_openai.js:411-518` |

### 3.2 后端接口清单（全部 `POST`，除注明外均为 JSON）

| 路径 | 请求体 | 响应 | 客户端调用点 |
|---|---|---|---|
| `/api/secrets/write` | `{ key, value, label }` | `{ id }` | `public_scripts_secrets.js:361-365` |
| `/api/secrets/read` | 无（`omitContentType:true`） | `SecretStateMap` | `413-419` |
| `/api/secrets/delete` | `{ key, id }` | —（`ok` 即成功） | `390-394` |
| `/api/secrets/find` | `{ key, id }` | `{ value }`（明文；403/失败→null） | `436-447` |
| `/api/secrets/rotate` | `{ key, id }` | — | `461-465` |
| `/api/secrets/rename` | `{ key, id, label }` | — | `486-490` |
| `/api/secrets/settings` | 无 | `{ allowKeysExposure: boolean }` | `291-301` |
| `/api/secrets/view` | 无 | `{ key: 明文value }` 映射；**403** 表示服务端禁止 | `309-321` |

所有请求头由 `getRequestHeaders()` 生成：仅 `Content-Type: application/json` + `X-CSRF-Token: token`（`public_script.js:647-658`），`{omitContentType:true}` 时去掉 Content-Type。

### 3.3 前端对象与函数

| 符号 | 位置 | 作用 |
|---|---|---|
| `SECRET_KEYS` | `public_scripts_secrets.js:19-82` | 60+ 个固定键名常量（`api_key_horde` … `api_key_workers_ai`、`vertexai_service_account_json`） |
| `FRIENDLY_NAMES` | `84-147` | 弹窗里的人类可读名（如 `Google Vertex AI (Express Mode)`） |
| `INPUT_MAP` | `149-192` | secret key → 输入框选择器。注意 `api_key_openrouter` 映射为 **class** `.api_key_openrouter`（`155`），因为 TextGen 版输入框 id 是 `#api_key_openrouter-tg`（`public_index.html:2476`）而 Chat 版是 `#api_key_openrouter`（`3221`），两者共用该 class；其余均为 `#id` |
| `resolveSecretKey()` | `200-237` | 依 `mainApi` + `chat_completion_source` + `textgen type` 反推「当前生效的 secret 键名」；Vertex 额外按 `vertexai_auth_mode` 分流（`221-228`） |
| `secret_state` | `338` | 内存态；`secret_state[key]` 为**数组**（不是布尔） |
| `updateSecretDisplay()` | `258-266` | 把 `#viewSecrets` 的 `missing_key_text` / `key_saved_text` + active label 写进每个输入框的 `placeholder`（这就是「Key saved / Missing key」的呈现方式） |
| `getActiveSecretLabel()` | `273-283` | 取 `active` 项的 `label`，无 label 时用 masked `value`，再兜底 `[No label]` |
| `writeSecret(key, value, label?, {allowEmpty}?)` | `349-381` | 空值→转 `deleteSecret`（`351-355`）；label 缺省用 `moment().format('L LT')`（`194`, `357-359`）；成功后清空输入框、`readSecretState()`、`emit(SECRET_WRITTEN)` |
| `deleteSecret(key, id?)` | `388-405` | 删后 `readSecretState()` + `$('#main_api').trigger('change')` 强制重连 |
| `readSecretState()` | `411-426` | `POST /api/secrets/read` → 覆盖 `secret_state` → `updateSecretDisplay()` + `updateInputDataLists()` |
| `findSecret(key, id?)` | `434-452` | 取明文（复制按钮用）；被服务端 `allowKeysExposure` 约束 |
| `rotateSecret(key, id)` | `459-476` | 切 active + 重连 |
| `renameSecret(key, id, label)` | `484-499` | 改名 |
| `canViewSecrets()` | `289-306` | 预检 `/api/secrets/settings` 的 `allowKeysExposure` |
| `viewSecrets()` | `308-333` | 打开「明文表」弹窗 |
| `updateInputDataLists()` | `609-653` | 为每个 secret 建 `<datalist id="<key>_datalist">`，`option.value = secret.id`，`textContent = "label (masked)"`；找不到输入框则 `console.warn` 并 `continue`（`620-623`） |
| `openKeyManagerDialog(key)` | `659-752` | 密钥管理器弹窗（增/轮换/改名/删/复制） |
| `initSecrets()` | `1137-1293` | 绑定 `#viewSecrets`（`1138`）、`.manage-api-keys` 委托（`1139`）、`input` 委托（`1147`）、`.openrouter_authorize`（`1170`）等 |

### 3.4 保存时序（以 Claude 为例）

```
用户输入 → #api_key_claude
点击 #api_button_openai
  └─ onConnectButtonClick(e)                       public_scripts_openai.js:6036
       ├─ apiSourceConfig[claude] = { key: api_key_claude, selector:'#api_key_claude', proxy:true }   6043
       ├─ apiKey = String($('#api_key_claude').val()).trim()      6084
       ├─ if (apiKey.length) await writeSecret('api_key_claude', apiKey)   6085-6087
       │     └─ POST /api/secrets/write {key,value,label}           secrets.js:361
       │     └─ $('#api_key_claude').val('')                        secrets.js:373
       │     └─ readSecretState() → secret_state 刷新 → placeholder 变 "✔️ Key saved"   secrets.js:374, 420
       ├─ 若仍无 secret 且（不支持代理 或 未填 reverse_proxy）且非 keyless → 直接 return（不连接）  6089-6092
       ├─ startStatusLoading(); saveSettingsDebounced(); getStatusOpen()                    6095-6097
       └─ getStatusOpen() → POST /api/backends/chat-completions/status {reverse_proxy, proxy_password, chat_completion_source}  4487-4548
```

### 3.5 `/api/secrets/view` 与 masked 值

- 点击 `#viewSecrets`（`public_index.html:4085`，文案 `View hidden API keys`）→ `POST /api/secrets/view`。
- 成功：把返回的 `{key: value}` 渲染成两列表格并 `callGenericPopup(..., POPUP_TYPE.TEXT, {wide, large, allowVerticalScrolling})`（`public_scripts_secrets.js:323-332`）。
- `403`：弹出 `Forbidden` + 「set the value of allowKeysExposure to true in config.yaml file and restart the SillyTavern server.」（`314-317`）。
- **masked 值格式未确认**（服务端生成）。客户端只做两件事：① `"${label} (${value})"` 拼接展示（`252`、`644`、`763`）；② 把它塞进 placeholder。因此**不要在前端对 masked 值做正则假设**。
- 明文只有在 `allowKeysExposure: true` 时才能通过 `/api/secrets/view`、`/api/secrets/find`、复制按钮拿到（`301`、`442-447`、`713-721`）。

### 3.6 生成请求时浏览器端是否携带 key → **不携带**

| 证据 | 内容 | 位置 |
|---|---|---|
| 请求头 | `getRequestHeaders()` 仅 `Content-Type` + `X-CSRF-Token`；全站无 `Authorization` 注入 | `public_script.js:647-658` |
| 生成端点 | `POST /api/backends/chat-completions/generate` | `public_scripts_openai.js:3148` |
| 请求体 | `messages, model, temperature, frequency_penalty, presence_penalty, top_p, max_tokens, stream, logit_bias, stop, chat_completion_source, n, user_name, char_name, group_names, include_reasoning, reasoning_effort, enable_web_search, request_images, request_image_resolution, request_image_aspect_ratio, custom_prompt_post_processing, verbosity` | `2805-2828` |
| 条件追加 | `azure_base_url/deployment_name/api_version`（`2830-2838`）、`reverse_proxy + proxy_password`（`2849-2853`）、`vertexai_auth_mode/region/express_project_id`（`2910-2914`）、`custom_url/custom_include_body/custom_exclude_body/custom_include_headers`（`2922-2927`）、`siliconflow_endpoint`/`minimax_endpoint`/`zai_endpoint`/`pollinations_endpoint`/`workers_ai_account_id` 等同理 | 见各行 |

**结论**：key 由服务端在转发时从 `secrets.json` 注入（客户端无从得知其读取逻辑，服务端代码缺失 → 具体注入字段名未确认）。这也解释了 §3.4 中「无 key 但有 reverse_proxy 时仍允许连接」的判断（`6089`）：代理场景下 key 改由 `proxy_password` 承担。

### 3.7 例外字段（会进请求体或进 settings 的类密钥数据）

| 字段 | 敏感性 | 存放 | 是否进 generate 请求体 | 行号 |
|---|---|---|---|---|
| `proxy_password` | 代理密码 | `oai_settings.proxy_password` → `settings.json` **明文**；UI 上以 `masked-secret` class 防复制（`6998-7002`）+ 眼睛按钮临时显示（`6196-6200`）；也可存进 `proxies[]` 预设的 `password`（`6521-6527`、`6574-6581`） | **是**：`generate_data.proxy_password`（`2852`）；status 请求也带（`4489`） | `public_index.html:3014` |
| `workers_ai_account_id` | 账号 ID | `oai_settings.workers_ai_account_id` | 是（`4529`；生成侧同） | `3682` |
| `custom_url` / `custom_include_headers` | 可含自定义鉴权头 | `oai_settings.custom_*`（明文） | 是（`4508-4511`、`2922-2927`） | `3812` |
| `vertexai_region` / `vertexai_express_project_id` / `azure_*` | 非密钥但属连接凭据组合 | `oai_settings.*`（明文；被列入 `sensitiveFields` 数组 `287-299`，仅用于预设导出过滤） | 是（`2910-2914`、`2830-2833`） | `3454`/`3404`/`3974` |
| `vertexai_service_account_json` | **强密钥** | 仅 secret（`vertexai_service_account_json`）；`loadOpenAISettings` 明确把它清空 `$('#vertexai_service_account_json').val('')`（`4375`） | 否 | `3432` |
| `#openai_proxy_access_key` 的内容 | 代理密码 | 见上；**不是 secret**，不进 `INPUT_MAP` | 是 | `3014` |

### 3.8 是否存在「存 localStorage 的旧版兼容路径」→ **不存在**

判定依据（均为否定证据）：

1. 全副本检索 `localStorage.setItem` 仅命中 `public_script.js:11030`（`eventTracing` 调试开关）与 `public_scripts_textgen-settings.js:124/604`（`MANCER_SERVER_KEY`，存 Mancer 服务器 URL，非密钥）。
2. `SECRET_KEYS` / `INPUT_MAP` 中没有任何 `localStorage` 读写；密钥唯一通路是 `/api/secrets/*`。
3. 设置本身也不在 localStorage：`saveSettings()` 组 payload 后 `POST /api/settings/save`（`public_script.js:8096-8103`）。
4. 迁移函数 `migrateChatCompletionSettings(settings)`（`public_scripts_openai.js:4274-4313`）只做 **settings 对象字段改名**，不涉及 localStorage。
5. UI 偏好走 `accountStorage`（`localStorage` 包装器，`public_script.js:273`、`7935` 初始化），键名是界面项（`Characters_PerPage`、`RegenerateWithCtrlEnter` 等），与 API key 无关。

> 因此「先查 `localStorage['api_key_claude']`，再回落 secrets」这类旧版兼容写法在 1.19.1 **没有必要也没有依据**。

### 3.9 `power_user` 里是否有相关开关 → **没有密钥开关**

与 API 连接相关的只有两个 UI 行为开关：

| 开关 | DOM | 字段 | 行号 |
|---|---|---|---|
| 「Auto-connect to Last Server」 | `#auto-connect-checkbox` | `power_user.auto_connect` | `public_index.html:4082`；绑定 `public_scripts_power-user.js:4032`；回填 `1779` |
| 「Auto-load chat」 | `#auto-load-chat-checkbox` | `power_user.auto_load_chat` | `public_scripts_power-user.js:1779` 附近 |

`power_user` 中**没有** `allow_keys_exposure`、`store_keys_in_localstorage` 之类字段；暴露开关只在**服务端 `config.yaml` 的 `allowKeysExposure`**（`public_scripts_secrets.js:315`）。

---

## 4. 设置持久化

### 4.1 存储位置（**纠正常见误解**）

| 数据 | 「键」 | 实际落点 |
|---|---|---|
| `oai_settings` | payload 字段名 `oai_settings` | `POST /api/settings/save` → 服务端 `settings.json`（`public_script.js:8090`） |
| `textgenerationwebui_settings` | payload 字段名 `textgenerationwebui_settings` | 同上（`8081`）；另有遗留字段 `api_server_textgenerationwebui` 兼容（`public_scripts_textgen-settings.js:560`） |
| `power_user` / `proxies` / `selected_proxy` / `main_api` | 同名 payload 字段 | 同上（`8079`、`8084`、`8092-8093`） |
| Chat Completion 预设 | `apiId: 'openai'` + `name` | `POST /api/presets/save` → 预设文件（`public_scripts_openai.js:4600-4608`） |
| secrets | 各 `api_key_*` | `secrets.json`（§3.1） |
| 纯 UI 偏好 | `accountStorage` 键 | 浏览器 localStorage（`public_script.js:7935`） |

> 任务书假设的「`oai_settings` / `textgenerationwebui_settings` 各自对应一个 localStorage 键」在 1.19.1 **不成立**：两者是同一个 `settings.json` 的两个顶层字段。

### 4.2 何时保存

| 触发 | 机制 | 行号 |
|---|---|---|
| 任何 `input`/`change` 处理器 | 调 `saveSettingsDebounced()` | 如 `public_scripts_openai.js:6972`、`6995`、`7327`；`public_scripts_textgen-settings.js:569` |
| 防抖 | `debounce(..., DEFAULT_SAVE_EDIT_TIMEOUT)`，值为 `debounce_timeout.relaxed` | `public_script.js:466`、`470` |
| 真正写盘 | `saveSettings()` → `compressRequest()` → `POST /api/settings/save`（body 含 §4.1 payload） | `public_script.js:8051-8109` |
| 就绪门禁 | `if (!settingsReady) { saveSettingsDebounced(); return; }` | `8052-8056` |
| 写后 | `settings = payload;`，并等待 `SETTINGS_UPDATED`（`public_scripts_openai.js:704` 的 `once` 用于需要「已落盘」的场景） | `8109` |
| 预设变更 | `#settings_preset_openai` change → `onSettingsPresetChange()` → 末尾 `saveSettingsDebounced()` + `emit(OAI_PRESET_CHANGED_AFTER)` | `5020-5081` |

### 4.3 刷新页面后的恢复与回填

启动序列（`public_script.js:736-752`）：

```
initSecrets()           736  → 绑定 #viewSecrets / .manage-api-keys / input 委托
readSecretState()       737  → secret_state 就绪，placeholder 显示 Key saved / Missing key
initLocales()           738
initTextGenModels()     741
initOpenAI()            742  → 绑定全部 #id 事件（见 6757-7396）
initTextGenSettings()   743  → 绑定 #textgen_type 等（见 917, 1094）
...
getSettings()           752  → 拉 settings.json 并回填 DOM
```

`getSettings()`（`7913-8048`）关键顺序：

| 步骤 | 行号 |
|---|---|
| `POST /api/settings/get`，`settings = JSON.parse(data.settings)` | `7914-7929` |
| `accountStorage.init(settings.accountStorage)` | `7935` |
| `emit(SETTINGS_LOADED_BEFORE)` | `7940` |
| `loadKoboldSettings` / `loadNovelSettings` | `7952` / `7955` |
| `await loadTextGenSettings(data, settings)` | `7958` |
| `loadOpenAISettings(data, settings.oai_settings ?? settings)` | `7961` |
| `loadHordeSettings` / `loadPowerUserSettings` / `loadProxyPresets` | `7964` / `7967` / `7979` |
| `emit(SETTINGS_LOADED_AFTER)` | `7982` |
| `$('#main_api').val(main_api); changeMainAPI();` | `8001-8003` |

`loadOpenAISettings()`（`public_scripts_openai.js:4320-4405`）的回填逻辑是**表驱动**的：

1. 预设列表填充 `#settings_preset_openai`（`4327-4336`）；
2. `migrateChatCompletionSettings(settings)`（`4338`）；
3. 遍历 `Object.keys(default_settings)`，用 **`settingsToUpdate` 映射表**（`305-409`，形如 `setting_name → [selector, field, is_checkbox, is_connection]`）把值写回 DOM：checkbox → `prop('checked')`，select → `val() + option.prop('selected')`，其余 → `val()`（range 额外同步 `data-for` 计数器）（`4340-4367`）；
4. 单独处理 `#settings_preset_openai` 选中、`#bind_preset_to_connection`、`#openai_external_category`、`.reverse_proxy_warning`、清空 `#vertexai_service_account_json`（`4369-4376`）；
5. 重建 logit bias 预设、`#openai_logit_bias_preset`（`4378-4394`）；
6. 结尾 **`$('#chat_completion_source').trigger('change')`**（`4404`）——这是「整套 source 表单显隐 + 模型联动」的最终开关。

`loadTextGenSettings()`（`public_scripts_textgen-settings.js:552-598`）：`Object.assign(textgenerationwebui_settings, loadedSettings.textgenerationwebui_settings ?? {})`（`556`）→ 逐 type 回填 server URL 输入（`560-569`）→ `$('#textgen_type').val(type)`（`593`）→ providers/quantizations（`594-595`）→ `showSamplerControls(type)`（`596`）。

---

## 5. 给「覆盖式改造」的可行性结论

### 5.1 先纠正目标节点：「`#ai-config-block`」不存在

| 你想要的 | 1.19.1 的真实节点 | 行号 |
|---|---|---|
| 「API 连接」设置面板根 | `#sys-settings-button.drawer` → `#rm_api_block.drawer-content` | `2282` / `2286` |
| 面板标题/把手 | `#title_api` / `#API-status-top` | `2287` / `2284` |
| 主 API 下拉容器 | `#main-API-selector-block` | `2289` |
| Chat Completion 整块 | `#openai_api` | `2918` |
| 左侧「AI Response Configuration」 | `#ai-config-button` → `#left-nav-panel`（含 `#openai_settings:1878`、`#openai_api-presets:172`、`#range_block_openai:619`） | `68` / `72` |
| 名称相似但无关 | `#advanced-ai-config-block`（Advanced Formatting 内） | `1005` |

**推荐改造边界**：只替换 `#main-API-selector-block` 内部或紧邻 `#openai_api` 之上插入新 UI，保留 `#rm_api_block`、`#main_api`、`#openai_api` 三个节点在 DOM 中（可 `display:none`）。理由见 §5.4。

### 5.2 必须保留（隐藏而非删除）的节点

| 类别 | 节点 | 保留原因 |
|---|---|---|
| 致命：被 `$('#id').val()` 读取后当场解引用 | `#main_api`、`#chat_completion_source`、`#settings_preset_openai`、`#textgen_type` | 缺失会导致 `activeItem` 为 `undefined` 或 `preset` 为 `undefined` 而**抛 TypeError**（§5.4 C 类） |
| 功能性：Connect / 状态 / 模型 | `#api_button_openai`、`#api_button_textgenerationwebui`、`#test_api_button`、各 `#model_*_select`、`#azure_openai_model`、`#custom_model_id`、`#model_custom_select_fill` | 缺一个就等于少一条连接/模型回填路径（多为静默） |
| 密钥：INPUT_MAP 全部 40+ 输入框 | `#api_key_*`（清单 `public_scripts_secrets.js:149-192`） | `writeSecret` 靠选择器**清空输入框**（`373`）、`updateSecretDisplay` 靠它写 placeholder（`264`）、`updateInputDataLists` 靠它挂 datalist（`619-651`） |
| 密钥：管理入口 | `#viewSecrets`、任意 `.manage-api-keys[data-key]` | `initSecrets` 绑定（`1138-1146`） |
| 代理 | `#openai_reverse_proxy`、`#openai_proxy_access_key`、`#openai_proxy_access_key_show`、`#openai_proxy_preset`、`#save_proxy`、`#delete_proxy`、`#openai_reverse_proxy_name` | `loadProxyPresets` / `setProxyPreset` 直接按 id 读写（`6489-6585`） |
| Vertex | `#vertexai_auth_mode`、`#vertexai_express_config`、`#vertexai_full_config`、`#vertexai_service_account_json`、`#vertexai_validate_service_account`、`#vertexai_region` | `onVertexAIAuthModeChange` 用 `#vertexai_form [data-mode]` 遍历（`6614`），不是 id 但同容器 |
| 其它配置 | `#azure_*`、`#custom_api_url_text`、`#workers_ai_account_id`、`#zai_endpoint`、`#pollinations_endpoint`、`#siliconflow_endpoint`、`#minimax_endpoint` | initOpenAI 里逐个 `.on('input')` 绑定（`7325-7354`） |
| 属性契约 | `[data-source]` / `[data-source-mode]` / `[data-tg-type]` / `[data-tg-type-mode]` / `[data-for]` / `[data-key]` | 显隐与警告切换全靠属性选择器（§2.2、§2.5、`public_scripts_secrets.js:1167`） |

### 5.3 页面加载后必须重新触发的原生逻辑（顺序敏感）

| 序 | 动作 | 为什么 | 参考 |
|---|---|---|---|
| 1 | `readSecretState()`（或至少 `updateSecretDisplay()` + `updateInputDataLists()`） | 新 UI 需要「已保存/未保存」与密钥标签；否则 placeholder 永远是初始文案 | `public_scripts_secrets.js:411-426` |
| 2 | `$('#chat_completion_source').val(source).trigger('change')` | 触发 `toggleChatCompletionForms()`：显示对应 `[data-source]` 块 + 让对应模型下拉 `change` 一次 | `6967-6977` / `6100-6170` |
| 3 | 恢复 `oai_settings` 回填：调 `loadOpenAISettings(data, settings.oai_settings)` 或自行按 `settingsToUpdate`（`305-409`）把新控件值写回 | 否则模型/URL/region 等新控件是空的；`loadOpenAISettings` 末尾自带 ② 的 trigger（`4404`） | `4320-4405` |
| 4 | `changeMainAPI()`（或在 `#main_api` 上 `trigger('change')`） | 显示 `#openai_api` / `#textgenerationwebui_api` 并设置 `main_api`；同时跑 `setupChatCompletionPromptManager`、`validateDisabledSamplers` | `public_script.js:7756-7871` |
| 5 | 填充模型列表：`$('#api_button_openai').trigger('click')`（或直接 `getStatusOpen()`） | 模型下拉的选项来自 status 响应；无此步新 UI 只有静态 optgroup | `6036-6098`、`4556-4558` |
| 6 | `toggleChatCompletionForms()`（若第 3 步未走 `loadOpenAISettings`） | 二次保障显隐与 `[data-source]` 状态 | `6100` |
| 7 | 订阅事件以保持同步：`CHATCOMPLETION_SOURCE_CHANGED`（`6976`）、`OAI_PRESET_CHANGED_AFTER`（`5078`）、`SETTINGS_LOADED_AFTER`（`public_script.js:7982`）、`SECRET_WRITTEN`/`SECRET_DELETED`/`SECRET_ROTATED`（`public_scripts_secrets.js:375/400/471`）、`CHATCOMPLETION_MODEL_CHANGED`（`6017`） | 原生 UI 自己就是靠这些事件与外部扩展互通的 | 同左 |

> **注意 `onSettingsUpdate`**：SillyTavern 本体没有名为 `onSettingsUpdate` 的函数/钩子（全副本检索 0 命中）。任务书所指的语义应落在上表第 7 行的 `event_types.SETTINGS_LOADED_AFTER` / `OAI_PRESET_CHANGED_AFTER`；而「displayModelSettings」在 1.19.1 也没有同名函数，其职责被拆成 `loadOpenAISettings()`（初值回填）、`onModelChange()`（`5472`，模型 → 上下文长度等派生值）、`settingsToUpdate` 表（声明式映射）。

### 5.4 会读取这些 id 的函数清单（缺失后果分级）

**A 类：静默失效（jQuery 空集合，无异常，但功能丢失）**

| 函数 | 位置 | 依赖的 id |
|---|---|---|
| `onConnectButtonClick` | `public_scripts_openai.js:6036-6098` | 26 个 source 的 key 输入（`6041-6070`）；`#api_key_vertexai`、`#vertexai_service_account_json` |
| `getStatusOpen` | `4459-4575` | 不读 DOM，但由 `#api_button_openai` 触发；`$('.model_custom_select').empty()`（`4509`） |
| `saveModelList` | `2025-2237` | `#model_openai_select`（`2063`）、`#model_openrouter_select`、`#model_custom_select`、`#openai_external_category`、`#model_google_select` 等 |
| `toggleChatCompletionForms` | `6100-6170` | 25 个 `#model_*_select`；`#pollinations_key_section` |
| `onReverseProxyInput` | `6030-6034` | `#openai_reverse_proxy` |
| `onProxyPresetChange` / `setProxyPreset` / saveProxy / deleteProxy | `6489-6585` | `#openai_proxy_preset`、`#openai_reverse_proxy_name`、`#openai_reverse_proxy`、`#openai_proxy_access_key` |
| `onProxyAccessKeyShowClick` | `6196-6200` | `#openai_proxy_access_key` |
| `onVertexAIAuthModeChange` | `6610-6621` | `#vertexai_form [data-mode]` |
| `onVertexAIServiceAccountJsonChange/Validate/Clear` | `6626-6690` | `#vertexai_service_account_json`、`#vertexai_service_account_status` |
| `onCustomizeParametersClick` | `6201-6225` | `#custom_include_body`、`#custom_exclude_body`、`#custom_include_headers`（在弹窗模板里） |
| `updateSecretDisplay` | `public_scripts_secrets.js:258-266` | `INPUT_MAP` 的全部 `#api_key_*` + `#viewSecrets` |
| `updateInputDataLists` | `609-653` | 同上（**会 `console.warn`**，`620-623`） |
| `initSecrets` 委托 | `1139-1169` | `.manage-api-keys`、`#viewSecrets`、`INPUT_MAP` 选择器 |
| `loadOpenAISettings` | `public_scripts_openai.js:4320-4405` | 有 `if ($element.length === 0) continue;`（`4347`）→ **安全跳过**；但 `#vertexai_service_account_json` 清空（`4375`）与 `#chat_completion_source` trigger（`4404`）会空转 |
| `loadTextGenSettings` | `public_scripts_textgen-settings.js:552-598` | `#textgen_type`（`593`）、`#openrouter_providers_text`、`#settings_preset_textgenerationwebui` |
| `changeMainAPI` | `public_script.js:7756-7871` | `#main_api`（`7757`）——若元素存在但被禁用/隐藏，只是读值；**删除才致命**（见 C 类） |
| `deleteSecret` / `rotateSecret` | `public_scripts_secrets.js:399` / `470` | `$('#main_api').trigger('change')` 空转 → 删/换 key 后不会重连 |

**B 类：属性级联动（无 id，但改结构会断）**

`$(document).on('input', …)` 的警告显隐用 `$('[data-for="${id}"]')`（`public_scripts_secrets.js:1167-1168`）——新输入框必须**保留 id 且提供同名 `data-for` 的警告节点**，否则「For privacy reasons, your API key will be hidden…」不再出现。

**C 类：会抛真异常（必须保留节点或改代码）**

| 函数 | 位置 | 触发条件 | 后果 |
|---|---|---|---|
| `changeMainAPI` | `public_script.js:7825-7831` | `$('#main_api').val()` 返回 `undefined`（元素被删）→ `apiElements[undefined]` 为 `undefined` → `activeItem.apiStreaming` | **TypeError**，`main_api` 不再更新，整个 API 面板显隐崩坏 |
| `onSettingsPresetChange` | `public_scripts_openai.js:5023-5057` | `$('#settings_preset_openai')` 被删 → `find(':selected').text()` 为空 → `oai_settings.preset_settings_openai = ''` → `openai_settings[openai_setting_names['']]` 为 `undefined` → `structuredClone(undefined)` 得 `undefined` → 随即 `migrateChatCompletionSettings(undefined)`（`5028`）在 `Object.hasOwn(undefined, …)`（`4301`）处 | **TypeError**，预设应用中断，`emit(OAI_PRESET_CHANGED_AFTER)` 不执行；即便绕过迁移，`5057` 的 `preset[key]` 同样抛错 |
| `loadOpenAISettings` | `4355` | 仅在元素存在时执行，安全；但若你**替换为同 id 的非 select 元素**，`CSS.escape(...)` 分支可能误判 | 视情况异常 |
| 任何 `$(this).find(':selected')` 内联处理器 | `6970` 等 | 若新 UI 复用 `#chat_completion_source` 但换成非 `<select>` | `find` 返回空 → `val()` 为 `undefined` → `oai_settings.chat_completion_source = "undefined"`（**静默数据污染**，比抛错更难查） |

**D 类：形似会报错、实则空转**（可作为「不必强留」的参考）

`$('#vertexai_clear_service_account').on('click', …)`（`7357`）在 HTML 中**根本不存在该 id**（只有 `#vertexai_validate_service_account:3439`），却从未报错——证明「给不存在的 id 绑事件」在本项目里是安全的；真正危险的是**运行期读值后解引用**，而非绑定期。

### 5.5 结论与推荐实现

| 方案 | 做法 | 风险 | 评价 |
|---|---|---|---|
| **A. 保留 + 隐藏（推荐）** | 在 `#rm_api_block` 内、`#main-API-selector-block` 之前插入新容器；把 `#main-API-selector-block`、`#openai_api`、`#textgenerationwebui_api`、`#kobold_api`、`#novel_api`、`#kobold_horde` 全部加 `display:none`（**不要 detach**，也不要设 `hidden` 属性以外的怪状态）；新 UI 直接读写 `oai_settings`/`textgenerationwebui_settings` 并 `trigger('change')` | 最低；原生逻辑全部存活；仅需处理「原生会多次 `css('display','block')`」——见下注 | 可行 |
| B. 替换 DOM，但克隆一份隐藏影子节点保 id | 把原生 `#openai_api` 移入 `<div style="display:none">` 的「影子层」，用 `id` 复用；新 UI 用不同 id，靠 `trigger` 与影子节点通信 | 中：`id` 冲突、`$('[data-source]')` 全局扫描会命中两份、`loadOpenAISettings` 回填到影子节点（新 UI 看不到） | 不推荐 |
| C. 彻底重写并改写原生代码 | fork `public_scripts_openai.js` | 高：需同步维护 7396 行 | 不可行 |

**A 方案的关键坑（必须处理）**：

1. `changeMainAPI()` 每次都会把 `#openai_api` 设成 `display:block`（`public_script.js:7829`），会**覆盖**你的 `display:none`。解决：用 CSS `#openai_api { display:none !important; }`（内联样式优先级低于 `!important`），或在新 UI 初始化后重设，或包在 `#openai_api { visibility:hidden; height:0 }` 之类的「占位但不可见」容器里（仍需处理 `display` 覆盖）。
2. `toggleChatCompletionForms()` 的 `[data-source]` 全局扫描（`6162`）会同时切换你的新 UI（如果你的新 UI 也用了 `data-source` 属性）——要么刻意复用该机制（省事且同步），要么避免使用该属性名。
3. 新 UI 写 `oai_settings.chat_completion_source` 后**必须** `$('#chat_completion_source').trigger('change')`，否则 §5.3 的 ②③⑥ 全部不发生（模型不刷新、显隐不切换、`CHATCOMPLETION_SOURCE_CHANGED` 不广播）。
4. 新 UI 的「保存密钥」不要自己 `fetch('/api/secrets/write')`，直接 `SillyTavern.getContext()` 拿不到 `writeSecret`（未导出到 context 时）→ 走原生路径：把值写进 `#api_key_xxx` 再 `$('#api_button_openai').trigger('click')`，或通过 `.manage-api-keys` 打开原生弹窗。若坚持自建请求，字段必须为 `{ key, value, label }` 且带 `X-CSRF-Token`（`public_script.js:647-658`）。
5. `oai_settings` 在模块内是**闭包变量**（`public_scripts_openai.js:520`，经 `export {}` 暴露，`86-98`）；外部通过 `SillyTavern.getContext().chatCompletionSettings` 拿到的是同一引用（`public_scripts_secrets.js:201`），**改字段有效，但不会自动刷新 DOM**。

---

## 6. 未确认 / 已知缺口

1. **服务端实现**（`src/endpoints/secrets.js`、`settings.js`、`presets.js`）不在副本内：secrets.json 的确切路径、`value` 的 masked 算法（常见形如首尾各留 4 位）、key 注入到上游请求的具体 header/字段名、`allowKeysExposure` 的读取时机，均**未确认**。
2. **中文文案**：`data-i18n` 的中文译名来自 `public/locales/zh-cn.json`（未提供）。本文只记录英文原文 + i18n 键；不做机翻臆测。`#viewSecrets` 的 `❌ Missing key` / `✔️ Key saved` 在源文件中直接以**乱码形式**出现（`public_index.html:4085` 显示 `鉂?Missing key`，疑为副本编码损坏），实际渲染应以 locale 为准。
3. **`debounce_timeout.relaxed` 的具体毫秒数**未展开（在 `public/scripts/constants.js`，未提供）。
4. **`#model_custom_select` 与 `#model_custom_id` 的双向关系**：`custom` 源同时存在文本输入与下拉（`3833`/`3838`），`settingsToUpdate` 只登记 `custom_model: ['#custom_model_id', …]`（`349`），下拉由 `saveModelList` 直接 `val()`（`2069-2080`）——细节交互未全部读完 `2000-2240` 段。
5. `public_scripts_openai.js:7357` 绑定的 `#vertexai_clear_service_account` 在 HTML 中不存在（用不到的死绑定），提示该版本存在少量代码/模板漂移；改造时以运行时 `$(...)` 实际命中为准。
