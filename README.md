# AgentReceipt

**Your AI coding wrapped & thermal receipt studio — verified straight from local logs.**
Turn local usage logs from **Claude Code**, **Codex**, **OpenCode**, **Antigravity**, **DeepSeek Harness**, **Pi**, **Gemini CLI**, and **Copilot CLI** into an auditable, offline single-file HTML report for **any date range** (`7d` / `30d` / `90d` / custom / full year) — complete with **5 distinct visual styles**, a **365-day contribution heatmap**, **Story Mode**, and a **16:9 X + 3:4 Xiaohongshu Share Studio**.

[![License: MIT](https://img.shields.io/badge/license-MIT-10b981?style=flat-square)](LICENSE)
![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-10b981?style=flat-square)
![runtime deps: 0](https://img.shields.io/badge/runtime%20deps-0-10b981?style=flat-square)
[![Live Demo](https://img.shields.io/badge/demo-live-ea580c?style=flat-square)](https://emmmdty.github.io/agentreceipt/)
[![Built on ccusage](https://img.shields.io/badge/powered%20by-ccusage-6366f1?style=flat-square)](https://github.com/ccusage/ccusage)

**[▶ Live Interactive Demo](https://emmmdty.github.io/agentreceipt/)** *(synthetic demo data — drag & drop your own `--json` file anywhere on the page to render locally with 0 uploads)* · **[简体中文文档 (README.zh-CN.md)](README.zh-CN.md)**

![AgentReceipt Hero](docs/screenshots/hero-en.png)

> **中文速览**：把 `Claude Code`、`Codex`、`OpenCode`、`Antigravity` 等本地日志，一键生成**任意时间段**、**零上传离线单文件 HTML** 的 AI 编程年度报告与热敏小票，内置 5 套差异化设计模板与小红书 3:4 / X 16:9 发帖工作室。完整中文说明见 [README.zh-CN.md](README.zh-CN.md)。

## Quick Start (Zero Install)

Requires **Node.js >= 20**. Zero runtime dependencies — runs read-only against local logs via `ccusage@20.1.4` (`--offline`, `DO_NOT_TRACK=1`).

```bash
# 1. Try the synthetic demo first (reads zero local logs)
npx github:emmmdty/agentreceipt --demo --lang en

# 2. Last 30 days as an 80mm thermal receipt with your handle & ROI
npx github:emmmdty/agentreceipt --range 30d --style receipt --handle @yourname --paid 200 --lang en

# 3. Full-year AI coding wrapped (default: current year, local timezone)
npx github:emmmdty/agentreceipt --year 2026 --lang en

# 4. Custom date window + Chinese UI for Xiaohongshu
npx github:emmmdty/agentreceipt --since 2026-10-01 --until 2026-12-27 --lang zh --style receipt
```

Output is a **self-contained single-file HTML** (fonts, CSS, JS, and report JSON inlined). Double-click to open offline — **zero external network requests, zero uploads, no API keys**.

---

## Why AgentReceipt?

| Dimension | Terminal tables (`ccusage` CLI) | Generic year-in-review generators | AgentReceipt v0.2 |
| --- | --- | --- | --- |
| **Time window** | Raw daily/monthly tables | Locked to full calendar year | `--range 7d/30d/90d/ytd/all`, `--since/--until`, or `--year` — weekly, monthly, or annual receipts anytime |
| **Visual design** | Plain terminal text | Color swaps over one dashboard | **5 distinct layout grammars**: Bento Minimal, 80mm Serrated Thermal Receipt, Editorial Swiss, Boarding Pass, Cyber Terminal + live Light/Dark & EN/ZH toggle |
| **X & Xiaohongshu ready** | Manual screenshots | Single aspect ratio | **4 ratios** (`16:9` X feed, `3:4` XHS poster, `9:16` Reel, `1:1` Square), crisp 2× Retina PNG, clipboard copy, pickable 8-slide carousel ZIP, 720p 6s MP4/WebM reel, and ready-to-post captions (≤280-char X post + XHS hooks) |
| **Interactive analytics** | Static rows | Static poster | GitHub-style **activity heatmap**, stacked monthly/daily charts, Agent & cross-agent Model leaderboards, Plan ROI calculator, Guess-Your-Stats quiz, and tap-through **Story Mode** |
| **Auditability & privacy** | Local CLI | Often single-source or cloud upload | Bounded parallel read-only scan across 8+ sources via `ccusage`; explicit 4-part breakdown + `unattributed` delta; **Hide USD** and **Hide Models** enforced across every page widget, chart, caption, PNG, ZIP, and reel |

### 5 Distinct Visual Styles

| Bento Minimal (X 16:9) | 80mm Thermal Receipt (3:4) | Editorial Swiss (3:4) | Cyber Terminal (X 16:9) |
| --- | --- | --- | --- |
| ![Bento EN](docs/screenshots/studio.png) | ![Receipt](docs/screenshots/studio-receipt.png) | ![Editorial](docs/screenshots/studio-editorial.png) | ![Terminal](docs/screenshots/studio-terminal-x.png) |

![Dark Mode Heatmap & Stacked Usage Trend](docs/screenshots/heatmap-dark.png)

---

## CLI Options

| Option | Description |
| --- | --- |
| `--year <YYYY>` | Full calendar year report (1970–2100; mutually exclusive with `--range` / `--since` / `--until`) |
| `--range <preset>` | Preset window: `7d` \| `30d` \| `90d` \| `ytd` \| `all` |
| `--since <YYYY-MM-DD>` | Custom start date (inclusive) |
| `--until <YYYY-MM-DD>` | Custom end date (inclusive; future dates clamped to today) |
| `--lang <zh\|en>` | Initial UI & card language (toggleable live in browser) |
| `--style <preset>` | Initial card style: `bento` \| `receipt` \| `editorial` \| `boarding` \| `terminal` |
| `--handle <@name>` | Author handle / signature printed on share cards |
| `--paid <amount>` | Actual subscription spend (USD) for ROI multiple |
| `--source <list>` | Comma-separated `ccusage` sources (default: `claude,codex,opencode,antigravity,dsh,pi,gemini,copilot`) |
| `--timezone <tz>` | IANA timezone (default: system timezone) |
| `--out <file>` | Output path (HTML defaults to `agentreceipt-<period>.html`) |
| `--no-open` / `--no-sessions` | Skip auto-opening browser / skip session scan for faster runs |
| `--json` / `--input <file>` | Export normalized report JSON / render from existing JSON without scanning |
| `--demo` | Render bundled synthetic demo dataset (**reads zero local logs**) |

---

## FAQ

- **Is the dollar figure my real bill?**
  No. Cost is estimated from API list prices (or log `costUSD`) via `ccusage`. If you use Claude Pro/Max, ChatGPT Plus/Pro, or free tiers, enter your actual subscription spend in `--paid` or the in-page **Plan ROI Calculator** to compute your real value multiple.
- **Does AgentReceipt upload anything or need API keys?**
  Never. It calls `ccusage` read-only with `--offline` and `DO_NOT_TRACK=1`. It does not read prompt text, code, project paths, session IDs, or usernames. Generated local HTML files make zero external network requests.
- **How is it different from `ccusage`?**
  `ccusage` is the engine that parses local coding-agent logs into terminal tables and JSON. AgentReceipt builds on top of `ccusage` to give you an interactive visual yearbook, multi-agent reconciliation, privacy redaction, and a multi-style X/Xiaohongshu share studio.
- **Does it work on Windows, macOS, and Linux?**
  Yes. Tested in CI on both Ubuntu and Windows with Node 20 and Node 22.

---

## Development

The UI under `web/` uses React 19, Tailwind CSS v4, Recharts, `react-activity-calendar`, `@zumer/snapdom`, and `lucide-react`, bundled at build time via `vite-plugin-singlefile` into `assets/report-shell.html`. CLI runtime `dependencies` stay at **0**.

```bash
npm install         # build-time devDependencies only
npm run web:build   # rebuild assets/report-shell.html
npm run demo:build  # rebuild shell + assets/demo-data.json + docs/index.html
npm test            # run node:test suite (23 tests)
```

For AI coding agents, see [`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md). Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Powered by [ccusage](https://github.com/ccusage/ccusage) (MIT), [SnapDOM](https://github.com/zumerlab/snapdom) (MIT), [react-activity-calendar](https://github.com/grubersjoe/react-activity-calendar) (MIT), and Manrope / Geist Mono (SIL OFL 1.1).
