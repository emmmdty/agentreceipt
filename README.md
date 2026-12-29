# AgentReceipt

**Your AI coding persona yearbook & thermal receipt studio — verified straight from local logs.**
Turn local usage & behavioral logs from **Claude Code**, **Codex**, **OpenCode**, **Antigravity**, **DeepSeek Harness**, **Pi**, **Gemini CLI**, and **Copilot CLI** into an auditable, offline single-file HTML report for **any date range** (`7d` / `30d` / `90d` / custom / full year) — complete with an evidence-backed **Persona Profile (12 archetypes, 24h & 7×24 rhythm, collaboration fingerprint, focus domains, achievements, roasts & local-log AI receipt letter)**, **5 distinct visual styles**, a **365-day contribution heatmap**, **Story Mode**, and a **16:9 X + 3:4 Xiaohongshu Share Studio**.

[![License: MIT](https://img.shields.io/badge/license-MIT-10b981?style=flat-square)](LICENSE)
![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-10b981?style=flat-square)
![runtime deps: 0](https://img.shields.io/badge/runtime%20deps-0-10b981?style=flat-square)
[![Live Demo](https://img.shields.io/badge/demo-live-ea580c?style=flat-square)](https://emmmdty.github.io/agentreceipt/)
[![Built on ccusage](https://img.shields.io/badge/powered%20by-ccusage-6366f1?style=flat-square)](https://github.com/ccusage/ccusage)

**[▶ Live Interactive Demo](https://emmmdty.github.io/agentreceipt/)** *(synthetic demo data — drag & drop your own `--json` file anywhere on the page to render locally with 0 uploads)* · **[简体中文文档 (README.zh-CN.md)](README.zh-CN.md)**

![AgentReceipt Hero](docs/screenshots/hero-en.png)

> **中文速览**：把 `Claude Code`、`Codex`、`OpenCode`、`Antigravity` 等本地日志，一键生成**任意时间段**、**零上传离线单文件 HTML** 的 AI 协作人物年报与热敏小票，包含 **12 种可追溯人物原型、24h/7×24 作息节奏、协作指纹、年度叙事与本地日志回执信**、5 套设计模板与小红书 3:4 / X 16:9 发帖工作室。完整中文说明见 [README.zh-CN.md](README.zh-CN.md)。

## Quick Start (Zero Install)

Requires **Node.js >= 20** (Node **>= 22.12** unlocks strict read-only `node:sqlite` behavioral dimensions for OpenCode/Codex; gracefully skipped on Node 20). Zero runtime dependencies — runs read-only against local logs via `ccusage@20.1.4` (`--offline`, `DO_NOT_TRACK=1`) plus bounded local behavioral signal scanning.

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

| Dimension | Terminal tables (`ccusage` CLI) | Generic year-in-review generators | AgentReceipt |
| --- | --- | --- | --- |
| **Persona & Yearbook** | Tokens & cost only | LLM-guessed labels, no receipts | **Evidence-backed Persona Profile**: 12 deterministic archetypes + runner-up scores, 24h bar chart & 7×24 rhythm matrix, prompt/tool/subagent/reasoning fingerprint, keywords/domains/anonymized projects, monthly timeline, achievement wall, roasts, and a collectible **local-log AI receipt letter** (zero external LLMs) |
| **Time window** | Raw daily/monthly tables | Locked to full calendar year | `--range 7d/30d/90d/ytd/all`, `--since/--until`, or `--year` — weekly, monthly, or annual receipts anytime |
| **Visual design** | Plain terminal text | Color swaps over one dashboard | **5 distinct layout grammars**: Bento Minimal, 80mm Serrated Thermal Receipt, Editorial Swiss, Boarding Pass, Cyber Terminal + live Light/Dark & EN/ZH toggle |
| **X & Xiaohongshu ready** | Manual screenshots | Single aspect ratio | **Hero Receipt + Persona Poster + 8-Slide Carousel** across **4 ratios** (`16:9` X, `3:4` XHS, `9:16` Reel, `1:1` Square), crisp 2× Retina PNG, clipboard copy, pure-JS ZIP pack, 720p 6s MP4/WebM reel, and persona-aware captions (≤280-char X post + XHS hooks) |
| **Auditability & privacy** | Local CLI | Often single-source or cloud upload | Bounded parallel read-only scan across 8+ sources; explicit 4-part breakdown + behavioral coverage/sampling disclosures; **Hide USD**, **Hide Models**, and **Hide Personal** (default ON for projects/quotes) enforced across every page module, card, caption, PNG, ZIP, reel, and exported JSON |

### Evidence-Backed Persona Profile & Share Studio

![Persona Profile Chapter (EN)](docs/screenshots/persona-en.png)

| Persona Poster Studio (3:4) | Bento Minimal (X 16:9) | 80mm Thermal Receipt (3:4) | Cyber Terminal (X 16:9) |
| --- | --- | --- | --- |
| ![Persona Studio](docs/screenshots/studio-persona.png) | ![Bento EN](docs/screenshots/studio.png) | ![Receipt](docs/screenshots/studio-receipt.png) | ![Terminal](docs/screenshots/studio-terminal-x.png) |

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
| `--no-profile` | Skip local behavioral log scan and generate a tokens-only fallback profile |
| `--include-projects` | Opt-in: include sanitized project basenames instead of anonymized `Project A/B` slots (still hideable in UI via **Hide Personal**) |
| `--include-quotes` | Opt-in: include up to 5 scrubbed short prompt snippets (default OFF; hidden in UI by default via **Hide Personal**) |
| `--json` / `--input <file>` | Export normalized report JSON / render from existing JSON without scanning (backward compatible with v0.2.0 JSON) |
| `--demo` | Render bundled synthetic demo dataset (**reads zero local logs**) |

---

## FAQ

- **Is the dollar figure my real bill?**
  No. Cost is estimated from API list prices (or log `costUSD`) via `ccusage`. If you use Claude Pro/Max, ChatGPT Plus/Pro, or free tiers, enter your actual subscription spend in `--paid` or the in-page **Plan ROI Calculator** to compute your real value multiple.
- **Does AgentReceipt upload anything, call external LLMs, or leak my prompts/projects?**
  Never. Everything runs 100% locally and read-only (`ccusage --offline` with `DO_NOT_TRACK=1`, plus bounded local behavioral log scanning with zero external LLM calls and zero network requests in generated local HTML). By default, **zero raw prompt text, zero file paths, zero usernames, and zero real project names** are written to the report JSON or HTML — projects are anonymized as `Project A/B`, tools/slash commands use strict safety allowlists, and secrets/paths are scrubbed during scanning. Pass `--no-profile` to skip behavioral log scanning completely (tokens-only mode), or opt in with `--include-projects` / `--include-quotes` (still protected by the in-page **Hide Personal** toggle and privacy-redacted JSON export). SQLite behavioral dimensions (OpenCode / Codex SQLite) require **Node >= 22.12** for strict read-only `node:sqlite` and are gracefully skipped on Node 20.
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
npm test            # run node:test suite (37 tests)
```

For AI coding agents, see [`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md). Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Powered by [ccusage](https://github.com/ccusage/ccusage) (MIT), [SnapDOM](https://github.com/zumerlab/snapdom) (MIT), [react-activity-calendar](https://github.com/grubersjoe/react-activity-calendar) (MIT), and Manrope / Geist Mono (SIL OFL 1.1).
