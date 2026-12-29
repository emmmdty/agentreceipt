<div align="center">

# AgentReceipt

**给 AI 编程工具做的「年度人物专刊 + 热敏小票 + 全格式发布中心」，100% 本机只读核验。**

把 **Claude Code**、**Codex**、**OpenCode**、**Antigravity**、**DeepSeek Harness**、**Pi**、**Gemini CLI**、**Copilot CLI** 的本地日志，一键生成**单文件离线 HTML 报告**：内置 **3 套一致性编辑级主题**、**12 种可量化核验的人物原型**、**365 天活跃热力墙**，以及 **竖图 3:4 / 小票 9:16 / 横图 16:9 / 一图流长图 / 6 图 ZIP / 12 秒横竖屏 MP4 视频** 全格式一键出图。

[![在线 Demo](https://img.shields.io/badge/▶%20在线%20Demo-立即体验-b82c1d?style=for-the-badge)](https://emmmdty.github.io/agentreceipt/)
[![版本](https://img.shields.io/badge/version-v0.4.0-161412?style=for-the-badge)](CHANGELOG.md)
[![零运行时依赖](https://img.shields.io/badge/runtime%20deps-0-10b981?style=for-the-badge)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981?style=for-the-badge)](LICENSE)
[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-3b82f6?style=for-the-badge)](package.json)

**[▶ 打开在线 Demo](https://emmmdty.github.io/agentreceipt/)**（合成演示数据，支持直接**拖入**你的 `--json` 文件本地离线渲染，零上传） · **[English README](README.md)**

<br/>

<img src="docs/og.png" alt="AgentReceipt v0.4.0 — 3 套一致性主题与全格式分享工作室" width="100%" />

</div>

---

## 10 秒上手（免安装、零上传）

环境要求：**Node.js >= 20**（Node >= 22.12 自动开启严格只读 `node:sqlite` 读取 OpenCode/Codex 行为维度，Node 20 优雅降级跳过）。**零运行时依赖、零外调大模型**，通过 `ccusage@20.1.4`（强制 `--offline` 与 `DO_NOT_TRACK=1`）本地只读统计。

```bash
# 1. 先看合成演示（不读本机任何日志）
npx github:emmmdty/agentreceipt --demo

# 2. 生成你的 2026 全年 AI 编程报告
npx github:emmmdty/agentreceipt --year 2026

# 3. 近 30 天 + 复古天文图录风格 + 署名 + 回本倍数
npx github:emmmdty/agentreceipt --range 30d --style atlas --handle @yourname --paid 200

# 4. 自定义日期区间 + 英文版（直接发 X / Twitter）
npx github:emmmdty/agentreceipt --since 2026-10-01 --until 2026-12-29 --lang en --style zine
```

产物是**一份自包含单文件 HTML**（前端壳约 762 KB + 你的数据内联），双击即可离线打开——**零外网请求、零 API Key、零数据上传**。

---

## 3 套一致性视觉主题（网页与全部导出物联动切换）

不是简单的换底色——在顶栏一键切换主题，**整页排版、字体气质、SVG 视觉主图、竖图/横图/小票/长图、6 图 ZIP 与 12 秒动效 MP4 视频**全部同步切换，且每套均支持浅/深色与中/英实时切换：

| 印刷专刊 Monograph（默认） | 复古天文图录 Celestial Atlas | 粗野剪贴报 Zine Cutout |
| --- | --- | --- |
| ![印刷专刊中文首屏](docs/screenshots/hero-zh.png) | ![复古天文图录](docs/screenshots/theme-atlas-en.png) | ![粗野剪贴报](docs/screenshots/theme-zine-en.png) |
| 暖纸质感、衬线大标题、瑞士细线栏、朱砂印记，书刊收藏感 | 羊皮纸底图、普鲁士蓝衬线排版、古铜金细线与专属 Agent 星盘轨道主图 | 孔版亮黄底布、钴紫主视觉块、锐利墨线硬阴影与高反差独立出版徽章 |

---

## 全格式发布中心（小红书 / 朋友圈 / X / B 站一次出齐）

内置 5 标签发布工作室，无需再手动截长图或找剪辑软件：

| 导出格式 | 规格与适配平台 |
| --- | --- |
| **竖图 3:4 & 小票 9:16** | `3:4`（2160×2880px 2× 高清 PNG）与 `9:16`（2160×3840px）80mm 热敏小票，内置封面 / 热力墙 / 工位 / 作息 / 人设 / 小票 6 种构图 + 一键复制图片 |
| **横图 16:9** | `2560×1440px` 2× PNG，适配 X（Twitter）信息流、B 站 / YouTube 封面与博客头图 |
| **一图流长图 PNG** | 1080px 宽全年度信息图一图到底，直接发朋友圈、公众号或即刻不糊字 |
| **多图 6 张套图 ZIP** | 纯 JS 前端打包 `6 张 3:4 2× PNG` 套图压缩包，直接拖进小红书 / Instagram 轮播 |
| **12 秒 4 幕动态视频 MP4** | 前端 Canvas 实时渲染 4 幕动画（封面 → 年度体量 → 工位阵容 → 人物定档），直接导出 **9:16 竖屏** 与 **16:9 横屏** H.264 `.mp4`（不支持环境自动回退 `.webm`） |
| **带数据发帖配文** | 结合你的人物原型与高频关键词自动生成 **小红书标题（≤20 字）+ 正文** 与 **X 推文（≤280 字符）**，实时同步隐私脱敏 |

| 印刷专刊 3:4 封面 | 复古天文图录 3:4 | 粗野剪贴报 3:4 | 9:16 热敏小票 |
| --- | --- | --- | --- |
| ![印刷专刊卡片](docs/screenshots/card-monograph-3x4.png) | ![天文图录卡片](docs/screenshots/card-atlas-3x4.png) | ![剪贴报卡片](docs/screenshots/card-zine-3x4.png) | ![9:16 小票](docs/screenshots/card-receipt-9x16.png) |

![全格式发布中心](docs/screenshots/studio-en.png)

---

## 多维深度内容（每一项都来自真实本地日志）

- **12 种确定性人物原型 & 拉开区分度的量化分**：Top-5 候选分清晰拉开（不再扎堆 95–100），附真实数字证据链、年度 AI 回执信、冷幽默吐槽、8 枚阶梯成就徽章，以及底部可折叠的 **全 12 原型说明与量化判定标准**。
- **365 天活跃热力墙 + 等高月度消耗与工位编年**：标准 7×53 周列热力图，月度消耗曲线与 Agent 入场/切换编年左右严格等高对齐。
- **作息节奏与协作指纹**：24 小时柱图、7×24 星期×时段热力矩阵、作息类型、7 项行为信号（验收测试、排错、架构等）、工具分类、子代理调遣数、线程级推理强度与可选脱敏口头禅。
- **总账、项目工位与回本计算器**：各 Agent / 模型明细、四段 Token 拆解（新输入 + 缓存读 + 缓存写 + 输出 + 未拆解推理差额单列）、每个活跃项目实际使用的 Agent 组合，以及支持 USD/CNY 的交互式订阅回本倍数计算器。
- **精简折叠式本地口径审计**：来源统计表与口径说明收纳在页尾折叠抽屉，核验时一目了然，晒图时清爽不抢戏。

![中文人物画像章节](docs/screenshots/persona-zh.png)

---

## 隐私与安全设计

| 机制 | 说明 |
| --- | --- |
| **100% 本机只读** | 强制 `ccusage --offline` 与 `DO_NOT_TRACK=1`，SQLite 使用严格只读模式；生成的本地 HTML 零外部请求。 |
| **默认零敏感信息** | 默认**不写入**原始对话、文件路径、系统用户名和真实项目名（项目默认匿名 `Project A/B`，工具与 slash 命令走严格白名单，扫描期自动拦截密钥与路径）。 |
| **三项联动脱敏开关** | 页内 **隐藏金额**、**隐藏模型名**、**隐藏项目与引语（默认开启）** 同步作用于全页模块、PNG、长图、ZIP 套图、12 秒 MP4 视频、配文与导出 JSON。 |
| **按需细粒度控制** | 加 `--no-profile` 退回纯 Token 模式；仅在显式传入 `--include-projects` / `--include-quotes` 时收录脱敏项目短名或短引语。 |

---

## 命令行参数

| 参数 | 说明 |
| --- | --- |
| `--year <YYYY>` | 全年报告（`1970–2100`，默认当前年）；与 `--range`、`--since/--until` 互斥 |
| `--range <preset>` | 快捷区间：`7d` \| `30d` \| `90d` \| `ytd` \| `all` |
| `--since <YYYY-MM-DD>` | 自定义起始日期（含） |
| `--until <YYYY-MM-DD>` | 自定义结束日期（含，未来日期自动截断至当天） |
| `--lang <zh\|en>` | 初始语言（默认 `zh`，顶栏可随时实时切换） |
| `--style <preset>` | 初始主题：`monograph` \| `atlas` \| `zine`（默认 `monograph`；兼容旧版 `bento`/`receipt`/`editorial`/`boarding`/`terminal`） |
| `--handle <@name>` | 分享卡片与视频署名 / `@handle` |
| `--paid <amount>` | 周期订阅实付金额（USD），自动带入回本倍数卡片 |
| `--source <list>` | 逗号分隔的 `ccusage` 来源（默认 `claude,codex,opencode,antigravity,dsh,pi,gemini,copilot`） |
| `--timezone <tz>` | IANA 时区，默认系统时区（如 `Asia/Shanghai`） |
| `--out <file>` | 输出路径；HTML 默认 `agentreceipt-<period>.html` |
| `--no-open` / `--no-sessions` | 生成后不自动打开浏览器 / 跳过会话扫描提速 |
| `--no-profile` | 跳过本地行为日志扫描，仅基于 Token 生成降级画像 |
| `--include-projects` | 可选开启：输出脱敏后的项目短名（仍受页内「隐藏项目与引语」保护） |
| `--include-quotes` | 可选开启：保留最多 5 条脱敏短引语（默认关闭） |
| `--json` / `--input <file>` | 输出规范化 JSON / 直接用已有 JSON 渲染 HTML（支持拖入在线 Demo 页） |
| `--demo` | 使用内置合成演示数据，**不读取本机任何日志** |

---

## 常见问题（FAQ）

- **费用数字是我实际花的钱吗？**
  不是。费用按 `ccusage` 内置 API 标价估算（或日志 `costUSD`），不含订阅折扣与免费额度。请在 `--paid` 或页内「回本计算器」填入你的真实订阅支出。
- **会上传我的代码、对话记录或泄露项目路径吗？**
  绝不会。全程 100% 本地只读，零外调大模型，本地 HTML 零外部请求。
- **和 `ccusage` 是什么关系？**
  `ccusage` 负责把各家 AI 编程工具的本地日志解析成终端数据；AgentReceipt 基于 `ccusage` 构建，提供 3 套一致性编辑级主题年报、可核验人物画像、跨工位口径审计与全格式图文/视频发布中心。
- **支持 Windows、macOS 和 Linux 吗？**
  全部支持。CI 在 Ubuntu 与 Windows（Node 20 / 22）双平台自动化测试。

---

## 开发与构建

前端位于 `web/`（React 19 + Tailwind CSS v4 + `@zumer/snapdom` + `lucide-react`），通过 `vite-plugin-singlefile` 打包成单文件壳 `assets/report-shell.html`（~762 KB），CLI 运行期保持 **0 runtime dependencies**。

```bash
npm install         # 仅安装开发期构建依赖
npm run web:build   # 构建单文件前端壳 assets/report-shell.html
npm run demo:build  # 构建前端壳 + 生成 demo-data.json + 渲染 docs/index.html
npm test            # 运行 node:test 单元测试（38 项）
```

给 AI Agent 调用请参考 [`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md)，贡献说明见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可

采用 [MIT License](LICENSE)。致谢 [ccusage](https://github.com/ccusage/ccusage)（MIT）、[SnapDOM](https://github.com/zumerlab/snapdom)（MIT）与 Lucide Icons（ISC）。
