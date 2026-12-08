# API 管理器（st-api-manager）

面向 **SillyTavern（酒馆）** 的 API 管理单文件脚本，以 **酒馆助手（Tavern Helper / JS-Slash-Runner）全局脚本** 的形式运行。

它做两件事：

1. **接管原生 API 界面**：把酒馆「API」设置抽屉换成一套更紧凑的面板（渠道卡片 + 密钥池 + 模型 + 用量），原生控件仍然保留在页面里，只是被隐藏。
2. **对外零适配**：所有渠道配置都写回酒馆自己的 `oai_settings`；所有生成请求都经过一层透明代理。因此**其它插件和脚本不需要改任何代码**就自动获得多密钥轮换、多供应商切换、用量统计。

---

## 一、它能做什么

| 能力 | 说明 |
| --- | --- |
| 渠道（Channel） | 一个渠道 = 供应商 + 接口地址 + 密钥池 + 模型。可以建多个渠道，一键切换。 |
| 多密钥轮换 | 同一个渠道可挂多个密钥。遇到 401/403/429/额度耗尽，自动换下一把重试。 |
| 多渠道故障转移 | 密钥都失败或服务端 5xx，自动切到下一个渠道（可跨供应商，例如 DeepSeek → Claude）。 |
| 连接测试 | 一次请求同时验证连通性 + 拉取模型列表（Claude / Vertex 等无模型列表的供应商自动改为「发一条极短消息」验证）。 |
| 测试消息 | 真正发一条极短消息，确认模型可用并返回内容。 |
| 用量统计 | 每次请求的输入/输出 token、估算费用、按天柱状图、最近请求列表。 |
| 价格表 | 内置常见模型价格，可自己加/改（美元 / 百万 token）。 |
| 配置导入导出 | 整套渠道与设置导出为 JSON，可备份、可分享（含密钥，注意安全）。 |
| 对外接口 | `window.STAPIManager`、`stam:usage` / `stam:failover` 事件，方便别的脚本联动。 |

---

## 二、安装

### 方式 A：粘贴本地文件（推荐先用这个验证）

1. 打开 `dist/st-api-manager.js`，**全选复制**。
2. 酒馆 → 顶栏 **扩展**（拼图图标）→ **酒馆助手** → **全局脚本** → 新建 → 粘贴 → 保存并启用。
3. 打开顶栏的 **API 插头图标**，就能看到新面板。

### 方式 B：热更新加载器（长期使用）

1. 把 `loader.js` 的内容粘贴进一个全局脚本并启用。
2. 仓库地址已固定为 `https://github.com/cone97218-alt/st-api-manager`（`main` 分支）。
3. 之后每次 `node scripts/build.mjs` + `git push`，酒馆里会自动热更新（IndexedDB 缓存秒开，后台比对 GitHub 提交 SHA）。

> 构建：`node scripts/build.mjs`（会做语法检查、禁用原生弹窗与 emoji 的规范校验，并生成 `loader.js`）。
> 自测：`node scripts/test-dom.mjs` 或直接用 Chrome/Edge 跑 `test/harness.html`（见文末）。

---

## 三、首次配置（30 秒）

1. 打开 API 面板 → **新建渠道**。
2. 选供应商：
   - **中转站 / one-api / new-api / 自建 OpenAI 兼容服务** → 选「自定义（OpenAI 兼容）」，地址填 `https://你的地址/v1`。
   - **官方**（OpenAI / Claude / Gemini / DeepSeek …）→ 直接选对应供应商，地址留空。
3. 填模型：点 **拉取模型**，从列表里选；拉不到就手打模型名（如 `gpt-4o-mini`、`claude-sonnet-4-5`）。
4. 填密钥（两种模式，见下节）。
5. 点 **保存** —— 渠道会被设为当前渠道，并立刻写进酒馆原生设置。
6. 点 **测试** 确认绿色通过。

---

## 四、两种密钥模式

### 服务端密钥（推荐，默认）

密钥保存在酒馆服务端的 `secrets.json` 里，**浏览器里看不到明文**，和原生「管理 API 密钥」对话框共用同一份数据 —— 你在原生界面加的密钥，这里能看到；这里加的，原生也能看到。

轮换方式：给本次请求带上 `secret_id`（酒馆服务端支持这个字段），**不会改动全局的「当前激活密钥」**，因此不会影响其它并发请求。

适用：官方供应商、以及用 `api_key_custom` 的中转站。

### 本地密钥（代理密码式）

适合「供应商 + 反代地址 + 一串密钥」的玩法（只有支持 Reverse Proxy 的供应商才有这个模式，例如 OpenAI / Claude / DeepSeek / Gemini / OpenRouter / xAI / Moonshot …）。密钥以 `proxy_password` 的形式随请求发出，存在本机浏览器里（**明文保存在 localStorage**，与酒馆原生「代理密码」的存储强度相同）。

轮换方式：直接替换请求体里的 `proxy_password`，一次失败换下一把。

---

## 五、故障转移是怎么判断的

| 情况 | 归类 | 动作 |
| --- | --- | --- |
| 401 / 403 | 密钥无效 | 换下一个密钥 |
| 402 | 余额不足 | 换下一个密钥 |
| 429 且文案含 quota/额度/insufficient | 额度耗尽 | 换下一个密钥 |
| 429（普通限流） | 限流 | 换下一个密钥，退避后重试 |
| 400 / 422 含 key/unauthorized 字样 | 密钥被拒 | 换下一个密钥 |
| 5xx / 网络错误 | 供应商故障 | 换下一个渠道 |
| 400 其它（参数错误）、404 | 不可重试 | 原样报错，不折腾 |

- 默认最多尝试 3 次（可调 1~6），失败密钥进入冷却（默认 60 秒），渠道故障进入冷却（默认 120 秒）。
- 一旦切换成功，新渠道会被**固化**为当前渠道，后续请求直接用它。
- 所有切换都会写进 **设置 → 运行日志**，并弹出轻提示。

---

## 六、面板说明

- **渠道页**：当前渠道概览、渠道列表（点击切换、开关参与故障转移、测试、编辑）、新建/导入/导出。
- **用量页**：今日请求数 / token / 花费、近 7 天柱状图、最近 12 次请求、价格表编辑。
- **设置页**：故障转移策略与阈值、用量开关、导入导出、运行日志。

> 关于「覆盖」：本面板就是酒馆 API 设置页的唯一入口。原生设置区被 `display:none !important` 隐藏（节点仍保留在页面 DOM 里，供其它插件 `querySelector`），界面上**没有任何开关能把它放回来**。顶栏图标也保持原样，没有加任何小点或角标。

编辑器里还能填「额外请求字段（JSON）」，例如 `{"vertexai_region":"us-central1"}`，这些字段会写进原生设置，也会在故障转移时一起切换。

---

## 七、给其它脚本用（零适配）

绝大多数情况不需要任何代码：

- **别的插件直接调酒馆的生成接口** → 自动走当前渠道、自动轮换、自动统计。
- **别的插件读 `SillyTavern.getContext().chatCompletionSettings`** → 拿到的就是当前渠道写入的原生配置（`chat_completion_source`、模型字段、`custom_url`、`reverse_proxy`、`proxy_password`）。

需要主动查询时：

```js
// 当前渠道
STAPIManager.getActiveChannel();     // {id,name,provider,model,baseUrl,...}
STAPIManager.getChannels();
STAPIManager.switchChannel(id);      // 切换并写入原生设置
STAPIManager.getNativeConfig();      // 原生设置快照
STAPIManager.stats();                // 用量统计
STAPIManager.probe(id);              // 测速 + 拉模型
STAPIManager.exportConfig();         // 导出 JSON 字符串

// 事件
const off = STAPIManager.on('usage', (e) => console.log('本次花费', e.cost));
STAPIManager.on('failover', (e) => console.log('已切到', e.channelName));
off();
```

---

## 八、性能上的取舍（有意为之）

1. **零开销快路径**：拦截器只在「URL 命中生成接口 + POST + body 是字符串」时介入，其余请求原样透传，不做任何解析。
2. **统计不复制大字符串**：非流式用 `Response.clone()` 只读一次 `usage`；流式用 `tee()` 旁路解析 SSE，逐块处理、不缓存全文。
3. **面板惰性渲染**：只在抽屉被打开时渲染；`notifyUI` 合并 60ms 内的多次变更；`MutationObserver` 用 `requestAnimationFrame` 合并。
4. **没有定时器轮询**：启动阶段的 `waitFor` 拿到面板后即停止；之后全部事件驱动。
5. **写盘节流**：状态变更 400ms 合并写 localStorage，`pagehide` 时强制落盘。
6. **模型列表缓存**：拉取结果缓存 24 小时，切渠道不会重复请求；模型输入用 `<datalist>`，不生成上千个 `<option>`。
7. **环形缓冲**：日志最多 120 条、最近请求 200 条、统计保留 90 天，避免 localStorage 膨胀（这一点很关键，酒馆的 localStorage 只有 5MB）。

---

## 九、已知限制

- **只接管「聊天补全」**（Chat Completion）。文本补全（Kobold / Ooba / LlamaCPP …）、NovelAI、AI Horde 不在面板内，需要时把左侧 `#main_api` 切回对应模式即可（这些模式的原生区块不受影响）。
- **流式中途断流不会自动重试**：此时酒馆可能已经显示了半截内容，重试会造成重复。只在「HTTP 状态失败 / 连接失败」时重试。
- 供应商不返回模型列表时（Claude、Vertex、Z.AI、Perplexity、MiniMax、AI21）需要手填模型名。
- 用量在供应商不返回 `usage` 时为**估算值**（中文按 0.9 token/字、英文按 4 字符/token），费用按价格表估算。
- 依赖酒馆的 DOM 结构（`#rm_api_block` 等）。酒馆大版本升级后若面板挂载失败，脚本会自动把原生界面还原（不会把入口弄丢）。
- 导出/导入的 JSON **包含密钥明文**，请勿随意分享。

---

## 十、常见问题

**Q：装完没看到面板，或者想临时用回原生界面？**
A：先确认脚本已启用，再点顶栏的插头图标（API 抽屉）。若面板没出现，脚本会自动还原原生界面；也可以在浏览器控制台执行 `STAPIManager.revealNative()` 手动还原，`STAPIManager.remount()` 重新接管。

**Q：面板把原生设置藏起来了，我想改温度、上下文怎么办？**
A：温度/上下文等不在这里，酒馆把它们放在左侧「AI Response Configuration」面板里，仍然可用。这里只管「连哪个接口、用哪个模型、用哪把密钥」。

**Q：中转站的密钥到底放哪？**
A：如果用「自定义（OpenAI 兼容）」，酒馆只会从服务端读 `api_key_custom` —— 所以用「服务端密钥」模式加进去。如果是官方供应商 + 反代地址，则可以用「本地密钥」模式。

**Q：切换渠道会不会影响正在生成的对话？**
A：不会。切换只改设置，进行中的请求不受影响；故障转移只作用于当前这一次请求的失败重试。

---

## 十一、自测

两套测试都不需要酒馆：

```bash
node scripts/test-logic.mjs   # 纯逻辑：失败分类、选 key、退避、价格、用量累加（23 项）
node scripts/build.mjs        # 构建 + 语法/规范校验
```

UI 冒烟测试用浏览器跑（无需酒馆，内置假环境）：

```bash
# Windows 下用 Chrome/Edge 打开 test/harness.html，或：
chrome --headless=new --allow-file-access-from-files --virtual-time-budget=12000 \
       --dump-dom file:///<项目路径>/test/harness.html
```

输出里会有一行 `RESULT_JSON:{"passed":23,"total":23,...}`，覆盖：面板挂载、原生隐藏但保留、渠道切换写设置、429 换密钥（`secret_id`）、400 不重试、跨供应商 502 切换、流式透传与统计、热重载幂等。

---

## 十二、目录

```
st-api-manager/
├─ loader.js              # 热更新加载器（粘贴到酒馆助手）
├─ dist/st-api-manager.js # 构建产物（可直接粘贴）
├─ src/                   # 源码模块
├─ scripts/build.mjs      # 构建 + 规范校验
├─ scripts/test-logic.mjs # 纯逻辑单元测试
├─ test/harness.html      # 浏览器冒烟测试（内置假酒馆环境）
└─ docs/                  # 原生界面清单、设计说明、调研报告
```
