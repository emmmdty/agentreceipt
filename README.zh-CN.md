<div align="center">

# AgentReceipt

**给 AI 编程工具做的「年度人物专刊 + 热敏小票 + 全格式发布中心」，100% 本机只读核验。**

把 Claude Code、Codex、OpenCode、Antigravity 等 8 款工具的本地日志，一键生成离线单文件 HTML 年报——3 套编辑级主题、12 种人物原型，支持长图 / 竖图 / 横图 / ZIP / 12 秒 MP4 导出。

<br/>

[![在线 Demo](https://img.shields.io/badge/▶%20在线%20Demo-立即体验-b82c1d?style=for-the-badge)](https://emmmdty.github.io/agentreceipt/)
[![版本](https://img.shields.io/badge/v0.4.3-161412?style=for-the-badge)](CHANGELOG.md)
[![零运行时依赖](https://img.shields.io/badge/runtime%20deps-0-10b981?style=for-the-badge)](package.json)
[![License](https://img.shields.io/badge/MIT-10b981?style=for-the-badge)](LICENSE)

<br/>

**[▶ 打开在线 Demo](https://emmmdty.github.io/agentreceipt/)** · **[English README](README.md)**<br/>
<sub>合成演示数据 — 支持直接把自己的 <code>--json</code> 拖进页面本地出图，零上传。</sub>

<br/>

<img src="docs/og.png" alt="AgentReceipt v0.4.3 — 3 套一致性主题与全格式分享工作室" width="100%" />

</div>

---

## 最省事的用法：直接发给你的 AI Agent

不想记命令行参数？把下面这段话直接复制发给 **Claude Code**、**Codex**、**OpenCode**、**Cursor**、**Antigravity** 或任何本地编程 Agent：

```text
请使用 https://github.com/emmmdty/agentreceipt 为我生成 2026 年 AI 编程年度报告，
直接运行：
  npx @emmmtjk/agentreceipt --year 2026

全程保持只读、离线，不要上传日志，也不要把隐私路径或对话正文贴到聊天里。
完成后告诉我核心统计摘要和生成的 HTML 文件路径。
```

> **小提示**：想换时间段或风格，顺口补一句「近 30 天」「用复古天文图录风格」或「先跑 `--demo` 看看效果」即可。
>
> 支持 Skill 的 Agent 也可以直接加载仓库内置的 [`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md)。

---

## 自己跑命令行（免安装）

需要 **Node.js >= 20**（Node >= 22.12 会自动开启严格只读 `node:sqlite`，读取 OpenCode / Codex 行为维度）。

```bash
# 先看合成演示（不读本机任何日志）
npx @emmmtjk/agentreceipt --demo

# 生成你的 2026 全年 AI 编程年报
npx @emmmtjk/agentreceipt --year 2026

# 近 30 天 + 复古天文图录风格 + 署名 + 回本倍数
npx @emmmtjk/agentreceipt --range 30d --style atlas --handle @yourname --paid 200

# 双端采集后合并（bundle 只包含汇总数字，不含原始对话和路径）
npx @emmmtjk/agentreceipt collect --year 2026 --out win.bundle.json
npx @emmmtjk/agentreceipt merge --from win=win.bundle.json --from wsl=wsl.bundle.json --out agentreceipt-merged.html
```

产出是**一份自包含单文件 HTML**，双击即可离线打开——零外网请求、零 API Key、零数据上传。

---

## 3 套一致性视觉主题

顶栏一键切换，**整页排版、竖图、小票、横图、长图、6 图 ZIP 与 12 秒 MP4 视频**全部同步切换（支持浅/深色与中/英实时切换）：

| 印刷专刊 *(默认)* | 复古天文图录 | 粗野剪贴报 |
| :---: | :---: | :---: |
| ![印刷专刊](docs/screenshots/hero-zh.png) | ![复古天文图录](docs/screenshots/theme-atlas-en.png) | ![粗野剪贴报](docs/screenshots/theme-zine-en.png) |

---

## 核心功能

- **全格式发布中心** — 一键导出 `3:4` 竖图、`9:16` 热敏小票、`16:9` 横图、`1080px` 一图流长图、6 张轮播套图 `.zip`，以及 **`9:16` 竖屏 / `16:9` 横屏 12 秒动态 MP4 视频**，附带小红书与 X 发帖配文。
- **12 种可核验人物原型与证据账本** — 基于本地真实日志确定性判定，配备拉开区分度的 Top-5 匹配分、可展开的画像证据账本抽屉、冷幽默吐槽、8 枚成就徽章与年度 AI 回执信（零外调大模型）。
- **四幕故事章节与多维年度档案** — 四幕故事章节搭配吸顶章节导航，串联 365 天肝度热力墙、等高月度消耗曲线与工位入场编年、24h / 7×24 作息热力矩阵、协作行为指纹、活跃项目与 USD/CNY 订阅回本计算器。
- **跨机器 numbers-only bundle 合并** — 通过 `collect` / `merge` 在不同环境（如 Windows / WSL）采集纯数字 bundle 并在本地合并，自动提示重叠日期并披露加权近似字段。
- **默认隐私保护** — 全程本机只读（`ccusage --offline`、`DO_NOT_TRACK=1`）。默认不写原始对话、路径与真实项目名；页内 **隐藏金额 / 隐藏模型名 / 隐藏项目与引语** 联动脱敏全部图片、视频、配文与导出 JSON。

| 印刷专刊 `3:4` | 复古天文图录 `3:4` | 粗野剪贴报 `3:4` | 热敏小票 `9:16` |
| :---: | :---: | :---: | :---: |
| ![印刷专刊卡片](docs/screenshots/card-monograph-3x4.png) | ![天文图录卡片](docs/screenshots/card-atlas-3x4.png) | ![剪贴报卡片](docs/screenshots/card-zine-3x4.png) | ![9:16 小票](docs/screenshots/card-receipt-9x16.png) |

---

## 更多参考

<details>
<summary><strong>命令行参数一览</strong></summary>

<br/>

| 参数 | 说明 |
| --- | --- |
| `--year <YYYY>` | 全年报告（默认当前年） |
| `--range <preset>` | 快捷区间：`7d` \| `30d` \| `90d` \| `ytd` \| `all` |
| `--since` / `--until` | 自定义起止日期（含，`YYYY-MM-DD`） |
| `--lang <zh\|en>` | 初始语言（页内顶栏可随时切换） |
| `--style <preset>` | 初始主题：`monograph` \| `atlas` \| `zine`（自动兼容旧版预设） |
| `--handle <@name>` | 分享卡片与视频署名 |
| `--paid <amount>` | 周期订阅实付金额（USD），用于计算回本倍数 |
| `--source <list>` | 逗号分隔的 `ccusage` 来源（默认 8 个主流 Agent） |
| `--timezone <tz>` | IANA 时区（默认系统时区） |
| `--out <file>` | 输出路径（默认 `agentreceipt-<period>.html`） |
| `--no-open` / `--no-sessions` | 生成后不自动打开浏览器 / 跳过会话扫描提速 |
| `--no-profile` | 跳过行为日志扫描，退回纯 Token 模式 |
| `--include-projects` / `--include-quotes` | 可选收录脱敏项目短名 / 最多 5 条脱敏短引语 |
| `--json` / `--input <file>` | 导出规范化 JSON / 直接用已有 JSON 渲染 HTML |
| `--demo` | 使用内置合成演示数据（不读本机任何日志） |
| `collect` | 扫描当前机器并写出 numbers-only bundle，适合跨 Windows / WSL 合并 |
| `merge --from <name=file>` | 合并多个 bundle 并生成单文件报告，`--from` 可重复 |

</details>

<details>
<summary><strong>常见问题（FAQ）</strong></summary>

<br/>

- **费用数字是我实际花的钱吗？**<br/>
  不是，这是 `ccusage` 按 API 标价估算的价值。用 `--paid` 或页内「回本计算器」填入真实订阅支出即可算出回本倍数。
- **会上传我的代码或对话记录吗？**<br/>
  绝不会。全程 100% 本地只读，零外调大模型，生成的本地 HTML 零外部请求。
- **和 `ccusage` 是什么关系？**<br/>
  `ccusage` 负责把本地日志解析为终端数据；AgentReceipt 基于 `ccusage` 提供 3 套编辑级年报、可核验人物画像、隐私脱敏与全格式图文/视频发布中心。
- **支持哪些系统？**<br/>
  支持 Windows、macOS 和 Linux，CI 在 Ubuntu 与 Windows（Node 20 / 22）自动测试。

</details>

<details>
<summary><strong>开发与构建</strong></summary>

<br/>

CLI 运行时保持 **0 runtime dependencies**。`web/` 下为 React 19 + Tailwind CSS v4 工程，构建期打包为单文件壳 `assets/report-shell.html`（约 776 KB）。

```bash
npm install         # 仅安装构建期开发依赖
npm run web:build   # 构建前端单文件壳 assets/report-shell.html
npm run demo:build  # 构建前端壳 + demo-data.json + docs/index.html
npm test            # 运行单元测试（41 项）
```

欢迎提 Issue 与 PR，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

</details>

---

<div align="center">
  <sub>MIT License · 致谢 <a href="https://github.com/ccusage/ccusage">ccusage</a>、<a href="https://github.com/zumerlab/snapdom">SnapDOM</a> 与 Lucide Icons。</sub>
</div>
