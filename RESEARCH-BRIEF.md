# 调研简报：ST 1.19.1 API 面板与请求链路

目标：为「酒馆助手（Tavern Helper / JS-Slash-Runner）单文件脚本」提供精确的事实依据。
本地已下载的 ST release 源码副本位于 `st-ref\`（文件名把 `/` 换成了 `_`）：

- `public_index.html`  …… ST 前端主页面（含全部设置抽屉 DOM）
- `public_script.js`    …… 主脚本（请求封装、事件、上下文）
- `public_scripts_openai.js`      …… Chat Completion 全流程
- `public_scripts_secrets.js`     …… 密钥读写（服务端 secrets.json）
- `public_scripts_textgen-models.js` …… Text Completion 各后端与模型列表
- `package.json`（version 1.19.1）

请把结论写成 markdown 落到指定文件，必须给出**源码行号引用**，不要臆测；无法确认的地方写「未确认」。
