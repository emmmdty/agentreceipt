# AgentReceipt

**本地离线、可审计的 AI 协作人物年报与热敏小票工作室。**
把 `Claude Code`、`Codex`、`OpenCode`、`Antigravity`、`DeepSeek Harness`、`Pi`、`Gemini CLI`、`Copilot CLI` 等本地日志，变成一份**任意时间段（7 天 / 30 天 / 90 天 / 自定义 / 全年）**、**每笔 token 与人设证据都有据可查**的离线单文件 HTML 报告：内置 **12 种确定性人物原型与证据链、24h/7×24 作息节奏、协作指纹、年度关键词与领域、月度高光/成就墙/冷幽默吐槽/本地日志 AI 回执信**、**5 套差异化设计风格**、**365 天活跃热力墙**、**15 秒沉浸翻页 Story 模式**与 **小红书 3:4 / X 16:9 发帖工作室**。

[![License: MIT](https://img.shields.io/badge/license-MIT-10b981?style=flat-square)](LICENSE)
![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-10b981?style=flat-square)
![runtime deps: 0](https://img.shields.io/badge/runtime%20deps-0-10b981?style=flat-square)
[![在线 Demo](https://img.shields.io/badge/demo-live-ea580c?style=flat-square)](https://emmmdty.github.io/agentreceipt/)
[![Powered by ccusage](https://img.shields.io/badge/powered%20by-ccusage-6366f1?style=flat-square)](https://github.com/ccusage/ccusage)

**[▶ 在线 Demo](https://emmmdty.github.io/agentreceipt/)**（合成演示数据，页面支持直接**拖入**自己的 `--json` 本地离线出图，零上传） · **[English README](README.md)**

![AgentReceipt 中文首屏](docs/screenshots/hero.png)

## 快速上手（无需安装）

环境要求：**Node.js >= 20**（其中 OpenCode/Codex SQLite 行为维度需 **Node >= 22.12** 以启用严格只读 `node:sqlite`，Node 20 下自动优雅降级跳过），零运行时依赖。首次运行经由 `npx` 拉取 `ccusage@20.1.4`（强制 `--offline` 与 `DO_NOT_TRACK=1`），之后本地缓存即可完全离线运行。

```bash
# 1. 先看合成演示（不读本机任何日志）
npx github:emmmdty/agentreceipt --demo

# 2. 近 30 天热敏小票风 + 署名 + 回本计算（直接晒小红书）
npx github:emmmdty/agentreceipt --range 30d --style receipt --handle @yourname --paid 200

# 3. 生成全年报告（默认当前年份、系统时区）
npx github:emmmdty/agentreceipt --year 2026

# 4. 英文版 + 自定义区间（直接发 X / Twitter）
npx github:emmmdty/agentreceipt --since 2026-10-01 --until 2026-12-27 --lang en
```

生成的是一份**自包含单文件 HTML**（字体 / CSS / JS / 数据全部内联），双击即可离线打开，**零外部请求、零运行时依赖、零云端上传**。

---

## 为什么选择 AgentReceipt

| 维度 | 终端统计 (`ccusage`) | 常见年报工具 | AgentReceipt |
| --- | --- | --- | --- |
| 人物画像与叙事 | 只有 Token 与费用 | 外调大模型猜测标签，缺乏依据 | **可核验人物画像章节**：12 种确定性原型 + 候选得分与真实数字证据链、24h 柱图 & 7×24 矩阵、协作沟通与工具/子代理/推理指纹、关键词/领域/匿名项目、月度高光时间线、成就徽章墙、冷幽默吐槽与可折叠 **本地日志 AI 回执信**（零外调大模型） |
| 时间粒度 | 原始日/月明细表 | 锁死整年，一年只用一次 | `--range 7d/30d/90d/ytd/all`、`--since/--until`、`--year`，周报/月报/年报随时晒 |
| 多风格设计 | 纯文本表格 | 只换色板，骨架全是后台表 | **5 套独立排版语法**：现代 Bento / 80mm 锯齿热敏小票 / 瑞士杂志 / 时光登机牌 / 赛博终端，支持整页浅/深模式与中/英实时切换 |
| 小红书 & X 适配 | 需手动截图 | 单一竖图或全中文，发帖折腾 | **总账主卡 + 人物画像卡 + 8 张套图画廊** 全面覆盖 4 画幅（3:4 / 16:9 / 9:16 / 1:1），2× Retina PNG、纯 JS 套图 ZIP、720p 6 秒 MP4/WebM 竖屏视频、结合人物原型与关键词的发帖文案 |
| 数据可信度与隐私 | 本地 CLI | 仅单源或上传云端生成 | 并发只读扫描 8+ 来源，四段拆解 + 差额单列 + 行为日志抽样/降级披露；**隐藏金额 / 隐藏模型名 / 隐藏项目与引语（默认开启）**同步作用于全页模块、卡片、文案、PNG、ZIP、视频与导出 JSON |

### 人物画像与 5 套差异化分享风格预览

![AgentReceipt 人物画像章节](docs/screenshots/persona.png)

| 人物画像分享卡（3:4） | 热敏小票（小红书爆款 3:4） | 瑞士杂志（3:4 + 热力墙） | 赛博终端（X 16:9） |
| --- | --- | --- | --- |
| ![Persona Studio](docs/screenshots/studio-persona.png) | ![Receipt](docs/screenshots/studio-receipt.png) | ![Editorial](docs/screenshots/studio-editorial.png) | ![Terminal](docs/screenshots/studio-terminal-x.png) |

![深色热力墙与月度堆叠趋势](docs/screenshots/heatmap-dark.png)

---

## 命令行参数

| 参数 | 说明 |
| --- | --- |
| `--year <YYYY>` | 全年报告（1970–2100，默认当前年）；与 `--range`、`--since/--until` 互斥 |
| `--range <preset>` | 快捷区间：`7d` \| `30d` \| `90d` \| `ytd` \| `all` |
| `--since <YYYY-MM-DD>` | 自定义起始日期（含） |
| `--until <YYYY-MM-DD>` | 自定义结束日期（含，默认当天，未来日期自动截断至当天） |
| `--lang <zh\|en>` | 初始界面与卡片语言（默认 `zh`，页面顶栏可随时实时切换） |
| `--style <preset>` | 初始视觉风格：`bento` \| `receipt` \| `editorial` \| `boarding` \| `terminal` |
| `--handle <@name>` | 分享卡片署名 / `@handle` |
| `--paid <amount>` | 当前周期订阅实付金额（USD），自动算进 ROI 回本卡片 |
| `--source <list>` | 逗号分隔的 ccusage 来源；默认 `claude,codex,opencode,antigravity,dsh,pi,gemini,copilot` |
| `--timezone <tz>` | IANA 时区，默认系统时区（如 `Asia/Shanghai`） |
| `--out <file>` | 输出路径；HTML 默认 `agentreceipt-<period>.html` |
| `--no-open` | 生成后不自动打开浏览器（`CI` 环境下自动跳过） |
| `--no-sessions` | 跳过会话扫描，速度更快 |
| `--no-profile` | 跳过本地行为日志扫描，仅基于 token 汇总生成降级画像 |
| `--include-projects` | 可选开启：输出脱敏后的项目短名（默认匿名展示为 `Project A/B`，页面仍受「隐藏项目与引语」保护） |
| `--include-quotes` | 可选开启：保留最多 5 条脱敏短引语（默认关闭，页面默认折叠隐藏） |
| `--json` | 输出规范化后的 report JSON；配合 `--out` 写入文件 |
| `--input <file>` | 不扫描，直接用已有 report JSON 渲染 HTML（完全兼容旧版 v0.2.0 JSON，也可直接拖入在线 Demo 页本地渲染） |
| `--demo` | 使用内置合成演示数据，**不读取本地日志** |

---

## 常见问题（FAQ）

- **费用数字是我实际花的钱吗？**
  不是。费用按 `ccusage` 内置 API 标价估算（或日志 `costUSD`），不含订阅折扣与免费额度。请在 `--paid` 或页面「回本计算器」填入你的真实订阅支出，自动计算回本倍数。
- **会上传我的代码、对话记录或泄露项目路径吗？**
  绝不会。全程 100% 本地只读扫描（`ccusage --offline` 与 `DO_NOT_TRACK=1` + 有界本地行为信号统计），零外部大模型调用，生成的本地 HTML 零外部网络请求。**默认情况下不写入任何原始对话正文、文件路径、用户名或真实项目名**（项目统一匿名显示为 `Project A/B`，工具与 slash 命令采用严格安全白名单，扫描期自动拦截密钥与路径）。如不希望读取任何对话/事件行为日志，可加 `--no-profile` 退回纯 token 模式；仅当你显式传入 `--include-projects` / `--include-quotes` 才会保留脱敏项目短名或短引语，且页面默认开启「隐藏项目与引语」并同步作用于 JSON 导出。注：OpenCode/Codex SQLite 行为维度需要 **Node >= 22.12**（严格只读 `node:sqlite`），Node 20 下自动优雅降级跳过。
- **和 `ccusage` 是什么关系？**
  `ccusage` 负责把各家 AI 编程工具的本地日志解析成终端数据；AgentReceipt 基于 `ccusage` 构建，提供可交互的离线年度报告、跨 Agent 汇总审计、隐私脱敏与多风格社交出图工作室。
- **支持 Windows 吗？**
  完全支持。CI 在 Ubuntu 与 Windows（Node 20 / 22）双平台自动化测试。

---

## 开发与构建

UI 工程位于 `web/`（React 19 + Tailwind CSS v4 + Recharts + `react-activity-calendar` + `@zumer/snapdom` + `lucide-react`），开发期通过 `vite-plugin-singlefile` 打包成单文件壳 `assets/report-shell.html`，CLI 运行期保持 **0 runtime dependencies**。

```bash
npm install         # 仅安装开发期构建依赖（CLI 运行时零依赖）
npm run web:build   # 构建单文件前端壳 assets/report-shell.html
npm run demo:build  # 构建前端壳 + 生成 demo-data.json + 渲染 docs/index.html
npm test            # 运行 node:test 单元测试（37 项）
```

给 AI Agent 使用请参考 [`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md)，贡献说明见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可

代码与文档采用 [MIT License](LICENSE)。致谢 [ccusage](https://github.com/ccusage/ccusage)（MIT）、[SnapDOM](https://github.com/zumerlab/snapdom)（MIT）、[react-activity-calendar](https://github.com/grubersjoe/react-activity-calendar)（MIT）、Manrope / Geist Mono（SIL OFL 1.1）。
