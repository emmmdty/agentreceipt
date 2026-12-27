# AgentReceipt

**AI coding yearbook with receipts.**
把 `Claude Code`、`Codex`、`OpenCode`、`Antigravity`、`DeepSeek Harness`、`Pi` 等本地日志，变成一份**每笔 token 都有据可查**的年度报告：单文件 HTML、分享工作室、8 张故事套图和 6 秒竖屏 Reel。

[![License: MIT](https://img.shields.io/badge/license-MIT-8cf5c8?style=flat-square)](LICENSE)
![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-8cf5c8?style=flat-square)
![runtime deps: 0](https://img.shields.io/badge/runtime%20deps-0-8cf5c8?style=flat-square)
[![online demo](https://img.shields.io/badge/demo-live-ffcf70?style=flat-square)](https://emmmdty.github.io/agentreceipt/)

**[▶ 在线 Demo](https://emmmdty.github.io/agentreceipt/)**（合成演示数据，页面明确标注 `DEMO`） · [English README](README.en.md)

![AgentReceipt hero](docs/screenshots/hero.png)

```bash
# 先看合成演示（不读本机任何日志）
npx github:emmmdty/agentreceipt --demo

# 再生成你自己的年度报告
npx github:emmmdty/agentreceipt --year 2026
```

生成的是一份约 250 KB 的**自包含单文件 HTML**（字体 / CSS / JS / 数据全部内联），双击即可打开，**零外部请求**。

---

## 为什么不只是又一个 Wrapped

大多数“AI 年度报告”回答的是“今年你用了多少 token”。AgentReceipt 想回答的是：**这个数字凭什么？**

| 维度 | 常见做法 | AgentReceipt 的做法 |
| --- | --- | --- |
| 数据可信度 | 只给总数，口径不明 | 每个数字都能回到来源：Token 四段拆解、费用口径、每个来源的状态/活跃日/备注、已知限制全部写在「方法」章节 |
| 可复算 | 数字写死在页面里 | 完整 report JSON 内嵌在 HTML；`--json` 可导出，`--input` 可用同一份数据重新渲染 |
| 隐私 | 登录 / 上传 / 云端生成 | 100% 本地读取 + 本地渲染；不需要 API Key；页面不发任何外部请求 |
| 叙事 | 一张长图或堆数字 | 8 个章节：初遇票根 → 总览与主编按 → Agent 账本 → 模型货架 → 年度收据 + 回本计算器 → 先猜后看 → 分享工作室 → 方法审计 |
| 分享物料 | 仅一张分享卡 | **3 版式 × 5 配色**的 Canvas 分享卡、**8 张故事套图 ZIP**、**6 秒竖屏 Reel**（画布实时渲染 + 本地录制视频，可带 WebAudio 提示音） |
| 互动 | 纯阅读 | 内置「先猜后看」3 题竞猜 + 套餐 ROI 计算器 + 5 套工作室配色实时预览 |
| 上手成本 | 装依赖 / 配 key / 改配置 | **零运行时依赖**的 Node CLI（`>= 20`）；`npx` 一条命令；`--demo` 无需任何日志即可体验 |
| 数据源 | 只支持自家工具 | 通过 `ccusage@20.1.4` 读取 8 个默认来源，并把同一模型跨 Agent 合并 |
| 演示数据 | 真实数据截屏或没得看 | 确定性脚本生成**合成演示数据**（`scripts/build-demo.mjs`），可复现、可审计、无任何个人痕迹 |

---

## 快速开始

环境要求：**Node.js >= 20**。扫描通过 `npx` 调用 `ccusage@20.1.4`：首次运行需要联网下载（仓库本身 + ccusage），之后若 npm 缓存已有该版本即可离线扫描。**报告本身完全离线**——生成的 HTML 不发起任何网络请求。

```bash
# 1) 合成演示：不需要安装任何编码 Agent，也不会读取你的日志
npx github:emmmdty/agentreceipt --demo

# 2) 扫描本机日志并生成报告（默认当前年份、系统时区）
npx github:emmmdty/agentreceipt --year 2026

# 3) 克隆后直接运行
git clone https://github.com/emmmdty/agentreceipt.git
cd agentreceipt
node bin/agentreceipt.mjs --demo --out demo.html
```

默认输出 `agentreceipt-<year>.html` 并自动在浏览器打开（`--no-open` 可关闭）。

### 命令行参数

| 参数 | 说明 |
| --- | --- |
| `--year <YYYY>` | 报告年份，默认当前年 |
| `--source <list>` | 逗号分隔的 ccusage 来源；默认 `claude,codex,opencode,antigravity,dsh,pi,gemini,copilot` |
| `--timezone <tz>` | IANA 时区，默认系统时区（如 `Asia/Shanghai`） |
| `--out <file>` | 输出路径；HTML 默认 `agentreceipt-<year>.html` |
| `--no-open` | 生成后不自动打开浏览器（`CI` 环境下也会跳过） |
| `--no-sessions` | 跳过会话数扫描，速度更快（报告中会话相关卡片自动隐藏或显示 `—`） |
| `--json` | 输出规范化后的 report JSON；配合 `--out` 写入文件，其余日志走 stderr |
| `--input <file>` | 不做扫描，直接用已有 report JSON 渲染 HTML（会校验结构；可疑字段在页面内收敛/转义） |
| `--demo` | 使用内置合成演示数据，**不读取本地日志** |
| `--help`, `-h` | 帮助 |
| `--version`, `-v` | 版本号 |

非法 `--year` / `--timezone` / `--source`、缺失参数值或未知选项会以退出码 `2` 报错，不会静默回退；`--input` 文件不存在或不是合法报告时以退出码 `1` 报错。`--source` 只接受 `[a-z0-9_-]` 名称。

示例：

```bash
# 只扫描 Claude Code 与 Codex，导出 JSON 后再渲染
npx github:emmmdty/agentreceipt --source claude,codex --year 2026 --json --out report.json
npx github:emmmdty/agentreceipt --input report.json --out my-year.html
```

### 工作流程

```
本地日志 ──► npx ccusage@20.1.4 <source> daily / session --json --offline
                │  （只读；DO_NOT_TRACK=1；不写日志、不改数据库）
                ▼
          src/data.mjs 归一化 ──► report JSON（聚合数据）
                │
                ▼
          src/render.mjs 内联字体/CSS/JS/JSON ──► 单文件 HTML（零外部请求）
                │
                ▼
          浏览器内：渲染 + 分享工作室 + 故事套图 ZIP + 6 秒 Reel
```

---

## 支持的数据源

默认扫描 8 个来源（全部经由 [`ccusage`](https://github.com/ccusage/ccusage) `20.1.4` 只读解析）：

| 来源 `--source` | 显示名 | 默认读取内容 |
| --- | --- | --- |
| `claude` | Claude Code | Claude Code 本地 JSONL 转写 |
| `codex` | Codex | `~/.codex/sessions` |
| `opencode` | OpenCode | 本机 OpenCode 数据库 |
| `antigravity` | Antigravity | Google Antigravity 本地会话 |
| `dsh` | DeepSeek Harness | DSH 本地会话 |
| `pi` | Pi | `~/.pi/agent/sessions` |
| `gemini` | Gemini CLI | Gemini CLI 本地会话；没有用量记录时只会在来源表显示未发现 |
| `copilot` | Copilot CLI | Copilot CLI 本地会话 |

其他 `ccusage` 支持的来源也可以用 `--source` 传入（例如 `--source claude,codex,droid`）；未知来源会获得一个通用名称与配色。

**关于归属：** Agent 排行按“日志来源”统计（谁家的 CLI 记下了这笔账）；模型排行按每条记录里的 `model` 字段归属，所以 Claude Code 里跑过的 DeepSeek 会算进 DeepSeek 家族，而不是算给 Anthropic。

Windows 上的 WSL 注意：`ccusage opencode` 默认读取当前运行环境里的数据库。若你在 Windows 侧使用 OpenCode、在 WSL 里运行 AgentReceipt，请确认 ccusage 能读到对应数据源。

---

## 报告里有什么

### 00 初遇 · First Contact
“你是哪一天把第一条日志交给 Agent 的？”登机牌式票根、每个 Agent 的初遇时间线、整百天里程碑（第 1 / 100 / 200 / 300 天 + 当前天）、以及一个纯算术玩笑的“十年平行账本 ×10”。

![First Contact](docs/screenshots/first.png)

### 01 总览 · The Ledger
核心指标卡、主编按、四条自动发现、以及按 Agent 堆叠的月度用量图（可在 Tokens / 费用之间切换）。

![Overview](docs/screenshots/overview.png)

### 02 账本 · The Ledgers
Agent 排行 + 环形占比 + 可点击的 Agent 详情（月度曲线、主要模型、起止日期、会话与活跃日）。

![Agents](docs/screenshots/agents.png)

### 03 模型 · Model Spectrum
模型家族份额、年度模型（Model of the Year）、Top 10 模型条形图。同一模型跨 Agent 合并。

![Models](docs/screenshots/models.png)

### 04 收据 · The Receipt
一张可以直接截图的小票式年度收据 + **回本计算器**：填入年度订阅/套餐实付（USD 或 CNY，示意汇率 7.2），算出“API 估算价值 ÷ 你的实付”回本倍数。附四个年度之最（最长断档、最晚收工、最烧钱的一天、最忙的星期）。

![Receipt](docs/screenshots/receipt.png)

### 05 竞猜 · Guess Your Year
三道选择题（Token 最多的 Agent / 用得最多的模型 / 估算费用最高的月份），选项用固定种子洗牌，选完揭晓得分与解释。数据不足时自动减少题目；选项不足 2 个时隐藏本节。

### 06 分享工作室 · Share Studio
全部在浏览器本地 Canvas 绘制，**不上传**：

- **3 种版式**：海报 `1080×1440`、故事 `1080×1920`、方形 `1080×1080`
- **5 套配色**：Neon Ledger、Editorial Paper、Sunset Tape、Green Terminal、Midnight Ocean
- **两个隐私开关**：隐藏金额、隐藏模型名 —— 同时作用于 PNG、8 张故事套图 ZIP、Reel，以及人格文案里引用的金额 / 模型名
- **下载当前 PNG**、**下载 8 张故事套图 ZIP**（纯 JS 打包，store 模式 + CRC32，无第三方库）
- **6 秒竖屏 Reel**（约 6.4s）：实时预览；用 `MediaRecorder` 录制画布并导出 WebM（浏览器支持时可能是 MP4），附一段很轻的 WebAudio 和弦提示音；不支持的浏览器或编码失败时会明确提示并干净复位，不会卡在“录制中”
- 故事套图 8 张：`COVER → THE NUMBERS → THE AGENTS → THE MODELS → FIRST CONTACT → THE MONTHS → THE PERSONA → OUTRO`

| 海报 · Neon Ledger | 故事 · Editorial Paper | 方形 · Sunset Tape |
| --- | --- | --- |
| ![Studio](docs/screenshots/studio.png) | ![Story](docs/screenshots/studio-story-paper.png) | ![Square](docs/screenshots/studio-square-sunset.png) |

### 07 方法 · Method & Audit
Token 口径、费用口径、为什么是本地、来源覆盖表（每个来源的状态 / 活跃日 / token / 费用 / 备注）和已知限制。这是 AgentReceipt 最看重的一章。

![Method](docs/screenshots/method.png)

移动端 390px 宽同样可用（无横向滚动）：

| 首屏 | 收据 | 竞猜 | 工作室 |
| --- | --- | --- | --- |
| ![Mobile hero](docs/screenshots/mobile-hero.png) | ![Mobile receipt](docs/screenshots/mobile-receipt.png) | ![Mobile guess](docs/screenshots/mobile-guess.png) | ![Mobile studio](docs/screenshots/mobile-studio.png) |

---

## 口径与限制

- **Token 口径**：总量以 `ccusage` 各来源的 `totalTokens` 为准；四项拆解 = 新输入 + 缓存读取 + 缓存写入 + 输出，全部来自各工具本地日志里记录的 provider usage 字段（不是本地 tokenizer 估算）。多数来源四项之和等于 `totalTokens`；OpenCode / Antigravity 等来源可能包含 reasoning token 或采用不同口径，两者差额会**单列为「未拆解 / 推理差额」**（`totals.unattributed`），不强行配平。模型排行按 `modelBreakdowns` 汇总，模型明细合计（`totals.model_tokens`）与全年总量的差额不归入任何模型，模型份额按全年总量计算。
- **费用口径**：`ccusage` 按 API 标价计算的估算价值（或日志里记录的 `costUSD`），**不是账单**。订阅、免费额度、账号池和中转站都会让真实支出与估算差很多，也不应拿费用占比反推真实单价。
- **初遇时间**：本地扫描精确到日（`YYYY-MM-DD`）；演示数据带有完整时刻。你可以在 `--input` 自定义数据里给出任意精度的 `first_use.first_at`。
- **会话数**：只统计 `totalTokens > 0` 的会话；使用 `--no-sessions` 时不会猜测会话数。
- **缺数据不补零**：没有本地记录的来源在来源表标为“未发现”，不计入总量；没有记录的月份不出柱。换过电脑、清理过日志或未开启记录的部分无法恢复。
- **不读取备份**：只看当前机器上 `ccusage` 能发现的本地日志；不会翻旧备份、旧压缩包或云端。
- **本地模式不显示 prompt / 工具调用数**：`ccusage` 的日/会话聚合不提供这些字段；演示数据（以及外部 `--input` 数据）可以注入 `prompts` / `tools` 来展示对应卡片。
- **同源去重**：依赖 `ccusage` 的官方去重逻辑；同一段对话被复制到多个会话文件时，AgentReceipt 不做二次纠重。

---

## 隐私

- 不上传、不联网上报、不需要 API Key、不需要登录。
- 调用 `ccusage` 时设置 `DO_NOT_TRACK=1` 与 `NO_COLOR=1`。
- 写入报告的只有：汇总数字、Agent/模型名称、日期、百分比、你填入的本地 ROI 数值（不写回磁盘）。
- **不会写入报告的**：prompt 正文、代码内容、项目名/路径、会话 ID、用户名、主机名。
- 页面内不加载远程字体、脚本、图片或统计像素；字体（Manrope、Geist Mono）以 base64 内联。
- 用 `--input` 渲染外部 report JSON 时，HTML 标题/描述会转义，页面内对数字、日期、颜色、年份等字段做类型收敛与转义，避免被恶意构造的 JSON 注入脚本。
- 仓库中的 `assets/demo-data.json` 与 `docs/index.html` 是**合成演示数据**，与作者个人日志无关。

---

## 给 AI Agent 用

仓库自带一个 Agent Skill：[`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md)。把它放进 Claude Code / Codex / OpenCode 等支持 `SKILL.md` 的技能的目录后，Agent 可以帮你：

- 选择年份、来源和时区，运行扫描并生成报告；
- 用 `--json` 拿到结构化年度数据，做二次分析；
- 用 `--input` 把修整后的 report JSON 重新渲染成同款 HTML。

也可以直接把 `--help` 或 `README.md` 丢给你的编码 Agent。

---

## 开发

```bash
npm test            # node --test：数据归一化、渲染、自包含校验、CRC32/ZIP、CLI 冒烟测试
npm run demo:build  # 重新生成 assets/demo-data.json + docs/index.html
npm run demo        # 用演示数据渲染并打开
```

零运行时依赖，零构建步骤。目录结构：

```
bin/agentreceipt.mjs     CLI 入口（参数解析、扫描、渲染、打开浏览器）
src/schema.mjs           版本、来源元数据、模型家族规则、人格规则、口径文案
src/ccusage.mjs          对 ccusage@20.1.4 的只读封装（daily / session）
src/data.mjs             把多来源结果归一化成 report JSON
src/render.mjs           把 CSS/JS/字体/JSON 内联进单文件 HTML
assets/template.html     报告骨架（章节、导航、页脚）
assets/report.css        响应式 + 打印样式
assets/app.js            浏览器应用：渲染、竞猜、ROI、Canvas 分享工作室、ZIP、Reel
assets/fonts/            Manrope / Geist Mono（OFL 1.1，附许可证文本）
scripts/build-demo.mjs   确定性合成演示数据生成器
test/*.test.mjs          node:test 测试
docs/index.html          GitHub Pages 演示（同 `npm run demo:build` 产物）
docs/screenshots/        README 截图
skills/agentreceipt/     给 AI Agent 的 SKILL.md
```

调试：页面暴露 `window.AgentReceipt`（`data`、`state`、`themes`、`formats`、`redraw`、`zipStore`、`crc32` 等），方便自动化验证。

CI：[`.github/workflows/ci.yml`](.github/workflows/ci.yml) 在 Node 20 / 22 上运行 `npm test`。

---

## 已知限制与路线图

- [ ] 更多来源的原生适配与来源级去重说明（目前完全委托 ccusage）
- [ ] 本地模式下从日志直接读取 prompt / 工具调用计数（当前仅在演示与 `--input` 数据中展示）
- [ ] Reel 导出 MP4 的浏览器覆盖与更丰富的动画分镜
- [ ] 英文界面（当前报告 UI 为中文；CLI 帮助为英文）
- [ ] `--since` / `--until` 自定义起止日期与多年对比
- [ ] 更多 DOM / Canvas 自动化回归测试（目前隐私开关、长名称、小数据等在浏览器中人工 + 脚本验证；仓库测试覆盖数据、渲染、ZIP 与 CLI）

---

## 致谢与许可

- [ccusage](https://github.com/ccusage/ccusage)（MIT）：本地日志解析与价格表；AgentReceipt 以 `20.1.4` 固定版本调用它。
- [Manrope](https://github.com/googlefonts/manrope) 与 [Geist Mono](https://github.com/vercel/geist-font)：SIL Open Font License 1.1，许可证文本见 `assets/fonts/OFL-*.txt`。
- 本项目代码与文档以 [MIT License](LICENSE) 发布。

AgentReceipt 与 Anthropic、OpenAI、Google、DeepSeek 等厂商无关联；所有产品名和模型名仅用于标识被统计的本地日志来源。
