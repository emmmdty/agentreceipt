<div align="center">

# AgentReceipt

**Spotify Wrapped meets an auditable thermal receipt — for your AI coding agents.**

Turn local logs from **Claude Code**, **Codex**, **OpenCode**, **Antigravity**, **DeepSeek Harness**, **Pi**, **Gemini CLI**, and **Copilot CLI** into a **single self-contained offline HTML yearbook** — with **3 cohesive editorial themes**, **12 evidence-backed personas**, a **365-day activity wall**, and **one-click PNG / Long-Scroll / 6-Slide ZIP / 12-second MP4 exports**.

[![Live Demo](https://img.shields.io/badge/▶%20Live%20Demo-Interactive-b82c1d?style=for-the-badge)](https://emmmdty.github.io/agentreceipt/)
[![Version](https://img.shields.io/badge/version-v0.4.0-161412?style=for-the-badge)](CHANGELOG.md)
[![Zero Runtime Deps](https://img.shields.io/badge/runtime%20deps-0-10b981?style=for-the-badge)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981?style=for-the-badge)](LICENSE)
[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-3b82f6?style=for-the-badge)](package.json)

**[▶ Try the Live Demo](https://emmmdty.github.io/agentreceipt/)** *(synthetic data — drag & drop your own `--json` onto the page to render 100% locally)* · **[简体中文文档](README.zh-CN.md)**

<br/>

<img src="docs/og.png" alt="AgentReceipt v0.4.0 — 3 Cohesive Editorial Themes & Full-Format Share Studio" width="100%" />

</div>

---

## Try in 10 Seconds (Zero Install, Zero Upload)

Requires **Node.js >= 20** (*Node >= 22.12 enables strict read-only `node:sqlite` behavioral metrics for OpenCode/Codex; gracefully skipped on Node 20*). Runs **100% locally and read-only** via `ccusage@20.1.4` (`--offline`, `DO_NOT_TRACK=1`) with **zero runtime dependencies** and **zero external LLM calls**.

```bash
# 1. Preview the synthetic demo first (reads zero local logs)
npx github:emmmdty/agentreceipt --demo --lang en

# 2. Generate your full-year AI coding yearbook
npx github:emmmdty/agentreceipt --year 2026 --lang en

# 3. Last 30 days in Celestial Atlas theme with handle & ROI calculator
npx github:emmmdty/agentreceipt --range 30d --style atlas --handle @yourname --paid 200 --lang en

# 4. Custom date window in Chinese for Xiaohongshu
npx github:emmmdty/agentreceipt --since 2026-10-01 --until 2026-12-29 --lang zh --style monograph
```

Output is **one portable offline `.html` file** (~760 KB shell + your data). Double-click to open anywhere — **zero network requests, zero API keys, zero cloud uploads**.

---

## 3 Cohesive Visual Themes (Web + Every Export In Sync)

Not just a CSS palette swap — switching themes in the top masthead transforms the **entire report layout, typography, SVG artwork, share cards, long-scroll poster, 6-slide ZIP, and 12-second animated MP4 reels** atomically (each supporting Light/Dark + `EN / 中文`):

| Monograph (`--style monograph`) | Celestial Atlas (`--style atlas`) | Zine Cutout (`--style zine`) |
| --- | --- | --- |
| ![Monograph Theme](docs/screenshots/hero-en.png) | ![Celestial Atlas Theme](docs/screenshots/theme-atlas-en.png) | ![Zine Cutout Theme](docs/screenshots/theme-zine-en.png) |
| Warm archival paper, editorial serif headlines, Swiss hairlines, vermilion accents | Archival parchment, Prussian-blue serif typography, brass-gold hairlines & orbital SVG agent constellation | Riso-yellow canvas, cobalt-violet display block, bold black offset borders & high-impact pop badges |

---

## Built to Share Everywhere (5-Tab Publishing Studio)

One report generates every asset you need for **X (Twitter)**, **Xiaohongshu (小红书)**, **Instagram**, **Bilibili**, **YouTube**, or **blog posts**:

| Format | Spec & Platforms |
| --- | --- |
| **Vertical Cards & Thermal Receipt** | `3:4` (2160×2880px 2× PNG) for Xiaohongshu/Instagram & `9:16` (2160×3840px) 80mm thermal receipt — Cover, Heatmap, Agents, Rhythm, Persona & Receipt views + 1-click clipboard copy |
| **Landscape Banner** | `16:9` (2560×1440px 2× PNG) tailored for X timeline cards, YouTube/Bilibili covers & README headers |
| **Single Long-Scroll PNG** | Seamless `1080px`-wide full-year infographic poster in one image (ideal for WeChat Moments / Threads / long posts) |
| **6-Slide Carousel ZIP** | Pure-JS store-method `.zip` containing 6 curated `3:4` 2× PNG slides ready for carousel posting |
| **12-Second 4-Act Motion MP4** | True client-side Canvas animation (Cover → Annual Scale → Agent Roster → Persona Verdict) exported directly as **`9:16` vertical** or **`16:9` landscape** H.264 `.mp4` (or `.webm`) — zero servers |
| **Ready-to-Post Captions** | Persona- and keyword-aware **X posts (≤280 chars)** and **Xiaohongshu hooks (≤20-char titles)** with live privacy redaction |

| Monograph 3:4 Cover | Celestial Atlas 3:4 | Zine Cutout 3:4 | Thermal Receipt 9:16 |
| --- | --- | --- | --- |
| ![Monograph Card](docs/screenshots/card-monograph-3x4.png) | ![Atlas Card](docs/screenshots/card-atlas-3x4.png) | ![Zine Card](docs/screenshots/card-zine-3x4.png) | ![Receipt 9:16](docs/screenshots/card-receipt-9x16.png) |

![Publishing Studio](docs/screenshots/studio-en.png)

---

## Multi-Dimensional & Evidence-Backed (Zero Made-Up Labels)

Every persona, badge, roast, and metric is computed deterministically from your real local logs — never guessed by an external LLM:

- **12 Deterministic Archetypes + Separated Quantified Scoring**: Top-5 runner-up scores with clean separation, real numeric evidence chains, and a collapsible **Full 12-Archetype Catalog & Rubric** drawer at the bottom.
- **365-Day Contribution Calendar & Equal-Height Monthly Curves**: GitHub-style 7×53 heatmap, monthly token curve paired evenly with your **Agent Onboarding & Switching Timeline**.
- **Work Rhythm & Collaboration Fingerprint**: 24-hour distribution, 7×24 Weekday × Hour matrix, chronotype, 7 behavioral signals (verification, debugging, architecture, etc.), tool categories, subagent count, thread-level reasoning effort, and opt-in scrubbed quotes.
- **Ledger, Workspaces & Interactive ROI Calculator**: Per-agent & per-model breakdown, 4-part token split (`fresh` + `cache_read` + `cache_write` + `output` + explicit `unattributed/reasoning` residual), real agent combinations per workspace, and a live USD/CNY subscription ROI calculator.
- **Compact Collapsible Audit**: Per-source coverage, sampling disclosures, and token/cost accounting rules stay neatly folded in the footer — verifiable when audited, invisible when sharing.

![Persona Dossier & Rhythm](docs/screenshots/persona-en.png)

---

## Privacy by Architecture

| Control | How it protects you |
| --- | --- |
| **100% Local Read-Only** | Runs `ccusage --offline` with `DO_NOT_TRACK=1` + bounded local file reads & strict read-only `node:sqlite`. Zero network calls in generated HTML. |
| **Zero Default Leakage** | Default runs write **zero raw prompts, zero file paths, zero usernames, and zero real project names** (`Project A/B` anonymization, strict tool/slash allowlists, automatic secret/path scrubbing). |
| **3 Live Redaction Toggles** | **Hide USD**, **Hide Models**, and **Hide Personal** (default ON) redact every section, PNG card, Long-Scroll image, ZIP slide, 12s MP4 frame, social caption, and exported JSON simultaneously. |
| **Opt-in Granularity** | Pass `--no-profile` for tokens-only mode, or explicitly opt in with `--include-projects` / `--include-quotes` (still protected by in-page **Hide Personal**). |

---

## Why AgentReceipt?

| Dimension | `ccusage` CLI tables | Generic wrapped scripts | **AgentReceipt v0.4.0** |
| --- | --- | --- | --- |
| **Visual quality** | Plain terminal text | One dashboard with color swaps | **3 cohesive editorial themes** (Monograph / Celestial Atlas / Zine Cutout) across page, images & video |
| **Time window** | Raw daily/monthly rows | Locked to full year | `--range 7d/30d/90d/ytd/all`, `--since/--until`, or `--year` — weekly, monthly, or annual anytime |
| **Persona & depth** | Tokens & cost only | LLM-guessed labels | **12 deterministic archetypes**, 24h & 7×24 rhythm, collaboration signals, achievements, roasts & local-log letter |
| **Social publishing** | Manual screenshots | Single static image | **3:4 / 9:16 / 16:9 PNGs, Single Long-Scroll PNG, 6-Slide ZIP, 12s 9:16 & 16:9 MP4 reels**, and captions |
| **Audit & privacy** | Local CLI | Often single-source or cloud upload | 8+ sources reconciled with explicit residuals + 3 synchronized redaction toggles |

---

## CLI Options

| Option | Description |
| --- | --- |
| `--year <YYYY>` | Full calendar year report (`1970–2100`; mutually exclusive with `--range` / `--since` / `--until`) |
| `--range <preset>` | Preset window: `7d` \| `30d` \| `90d` \| `ytd` \| `all` |
| `--since <YYYY-MM-DD>` | Custom start date (inclusive) |
| `--until <YYYY-MM-DD>` | Custom end date (inclusive; future dates clamped to today) |
| `--lang <zh\|en>` | Initial language (`zh` or `en`; toggleable live in browser) |
| `--style <preset>` | Initial theme: `monograph` \| `atlas` \| `zine` *(default: `monograph`; legacy `bento`/`receipt`/`editorial`/`boarding`/`terminal` mapped automatically)* |
| `--handle <@name>` | Author handle / signature printed on share cards & videos |
| `--paid <amount>` | Actual subscription spend (USD) for ROI multiple |
| `--source <list>` | Comma-separated `ccusage` sources (default: `claude,codex,opencode,antigravity,dsh,pi,gemini,copilot`) |
| `--timezone <tz>` | IANA timezone (default: system timezone) |
| `--out <file>` | Output path (HTML defaults to `agentreceipt-<period>.html`) |
| `--no-open` / `--no-sessions` | Skip auto-opening browser / skip session scan for faster runs |
| `--no-profile` | Skip local behavioral log scan and generate a tokens-only fallback profile |
| `--include-projects` | Opt-in: include sanitized project basenames instead of anonymized `Project A/B` |
| `--include-quotes` | Opt-in: include up to 5 scrubbed short prompt snippets (default OFF) |
| `--json` / `--input <file>` | Export normalized report JSON / render from existing JSON without scanning |
| `--demo` | Render bundled synthetic demo dataset (**reads zero local logs**) |

---

## FAQ

- **Is the dollar figure my real bill?**
  No. Cost is estimated from API list prices (or log `costUSD`) via `ccusage`. Enter your actual subscription spend via `--paid` or the in-page **ROI Calculator** to see your real value multiple.
- **Does AgentReceipt upload anything or call external LLMs?**
  Never. Everything runs 100% locally and read-only. Generated local HTML makes zero external network requests.
- **How is it different from `ccusage`?**
  `ccusage` parses local coding-agent logs into terminal tables and JSON. AgentReceipt builds on top of `ccusage` to give you an editorial interactive yearbook, evidence-backed persona dossier, multi-agent reconciliation, synchronized privacy redaction, and a full-format image/video publishing studio.
- **Does it work on Windows, macOS, and Linux?**
  Yes. Tested in CI on both Ubuntu and Windows with Node 20 and Node 22.

---

## Development

The UI under `web/` uses React 19, Tailwind CSS v4, `@zumer/snapdom`, and `lucide-react`, bundled at build time via `vite-plugin-singlefile` into `assets/report-shell.html` (~762 KB). CLI runtime `dependencies` stay at **0**.

```bash
npm install         # build-time devDependencies only
npm run web:build   # rebuild assets/report-shell.html
npm run demo:build  # rebuild shell + assets/demo-data.json + docs/index.html
npm test            # run node:test suite (38 tests)
```

For AI coding agents, see [`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md). Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Powered by [ccusage](https://github.com/ccusage/ccusage) (MIT), [SnapDOM](https://github.com/zumerlab/snapdom) (MIT), and Lucide Icons (ISC).
