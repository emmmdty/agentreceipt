<div align="center">

# AgentReceipt

**Spotify Wrapped meets an auditable thermal receipt — for your AI coding agents.**

Turn local logs from Claude Code, Codex, OpenCode, Antigravity, and 4 more agents into one offline HTML yearbook — with 3 editorial themes, 12 personas, and PNG / Long-Scroll / ZIP / 12s MP4 exports.

<br/>

[![Live Demo](https://img.shields.io/badge/▶%20Live%20Demo-Try%20Now-b82c1d?style=for-the-badge)](https://emmmdty.github.io/agentreceipt/)
[![Version](https://img.shields.io/badge/v0.4.3-161412?style=for-the-badge)](CHANGELOG.md)
[![Runtime Deps](https://img.shields.io/badge/runtime%20deps-0-10b981?style=for-the-badge)](package.json)
[![License](https://img.shields.io/badge/MIT-10b981?style=for-the-badge)](LICENSE)

<br/>

**[▶ Live Interactive Demo](https://emmmdty.github.io/agentreceipt/)** · **[简体中文文档](README.zh-CN.md)**<br/>
<sub>Synthetic demo data — drag &amp; drop your own <code>--json</code> onto the page to render 100% locally.</sub>

<br/>

<img src="docs/og.png" alt="AgentReceipt v0.4.3 — 3 Cohesive Editorial Themes & Full-Format Share Studio" width="100%" />

</div>

---

## Easiest Way: Paste This to Your AI Agent

Don't want to touch CLI flags? Copy and paste this into **Claude Code**, **Codex**, **OpenCode**, **Cursor**, **Antigravity**, or any coding agent:

```text
Use https://github.com/emmmdty/agentreceipt to generate my 2026 AI coding yearbook
from local logs by running:
  npx @emmmtjk/agentreceipt --year 2026 --lang en

Keep everything strictly read-only and offline. Never upload logs or paste private
paths/prompts into chat. When done, share the summary stats and the HTML file path.
```

> **Tip:** Want a different range or theme? Just add `"last 30 days"`, `"Celestial Atlas theme"`, or `"try --demo first"`.
>
> Skill-capable agents can also load [`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md).

---

## Or Run Yourself (Zero Install)

Requires **Node.js >= 20** *(Node >= 22.12 adds strict read-only `node:sqlite` metrics for OpenCode & Codex)*.

```bash
# Preview the synthetic demo (reads zero local logs)
npx @emmmtjk/agentreceipt --demo --lang en

# Generate your full-year AI coding yearbook
npx @emmmtjk/agentreceipt --year 2026 --lang en

# Last 30 days in Celestial Atlas theme with your handle & ROI
npx @emmmtjk/agentreceipt --range 30d --style atlas --handle @yourname --paid 200 --lang en

# Collect numbers-only bundles on separate machines, then merge locally
npx @emmmtjk/agentreceipt collect --year 2026 --out win.bundle.json
npx @emmmtjk/agentreceipt merge --from win=win.bundle.json --from wsl=wsl.bundle.json --out agentreceipt-merged.html
```

Generates **one self-contained offline `.html` file** — double-click to open anywhere, with zero uploads and zero external requests.

---

## 3 Cohesive Themes

Switch themes in the top bar — the **entire report, share cards, long-scroll poster, 6-slide ZIP, and 12s MP4 videos** switch together (Light/Dark + `EN / 中文`):

| Monograph *(default)* | Celestial Atlas | Zine Cutout |
| :---: | :---: | :---: |
| ![Monograph](docs/screenshots/hero-en.png) | ![Celestial Atlas](docs/screenshots/theme-atlas-en.png) | ![Zine Cutout](docs/screenshots/theme-zine-en.png) |

---

## What's Inside

- **Full-Format Publishing Studio** — Export `3:4` vertical cards, `9:16` thermal receipts, `16:9` X/YouTube banners, a single `1080px` long-scroll PNG, a 6-slide carousel `.zip`, and **12-second animated `.mp4` reels** (`9:16` & `16:9`), plus ready-to-post X & Xiaohongshu captions.
- **12 Evidence-Backed Personas & Evidence Drawer** — Deterministic archetypes with separated Top-5 fit scores, an interactive persona evidence ledger drawer, roasts, 8 achievements, and a local-log AI letter *(zero external LLMs)*.
- **4-Act Story Chapter & Deep Analytics** — Guided 4-act annual story chapter with sticky section navigation, 365-day activity heatmap, equal-height monthly curve & agent timeline, 24h / 7×24 rhythm matrix, collaboration signals, workspaces, and an interactive subscription ROI calculator.
- **Cross-Machine Numbers-Only Bundles** — Run `collect` on each machine (e.g. Windows + WSL) and `merge --from` locally with zero raw prompts or paths, plus automatic overlap-date warnings and approximate-field disclosures.
- **Privacy by Default** — 100% local read-only scanning (`ccusage --offline`, `DO_NOT_TRACK=1`). Zero raw prompts, paths, or real project names saved by default; live **Hide USD**, **Hide Models**, and **Hide Personal** switches redact every page block, image, video, caption, and exported JSON.

| Monograph `3:4` | Celestial Atlas `3:4` | Zine Cutout `3:4` | Thermal Receipt `9:16` |
| :---: | :---: | :---: | :---: |
| ![Monograph 3:4](docs/screenshots/card-monograph-3x4.png) | ![Atlas 3:4](docs/screenshots/card-atlas-3x4.png) | ![Zine 3:4](docs/screenshots/card-zine-3x4.png) | ![Receipt 9:16](docs/screenshots/card-receipt-9x16.png) |

---

## Reference

<details>
<summary><strong>CLI Options</strong></summary>

<br/>

| Option | Description |
| --- | --- |
| `--year <YYYY>` | Full calendar year report (default: current year) |
| `--range <preset>` | Rolling / preset window: `7d` \| `30d` \| `90d` \| `ytd` \| `all` |
| `--since` / `--until` | Custom inclusive date range (`YYYY-MM-DD`) |
| `--lang <zh\|en>` | Initial language (switchable live in browser) |
| `--style <preset>` | Initial theme: `monograph` \| `atlas` \| `zine` *(legacy presets mapped automatically)* |
| `--handle <@name>` | Signature / handle printed on share cards & videos |
| `--paid <amount>` | Actual subscription spend (USD) for the ROI calculator |
| `--source <list>` | Comma-separated `ccusage` sources *(default: 8 agents)* |
| `--timezone <tz>` | IANA timezone *(default: system timezone)* |
| `--out <file>` | Output path *(default: `agentreceipt-<period>.html`)* |
| `--no-open` / `--no-sessions` | Skip auto-opening browser / skip session scan |
| `--no-profile` | Skip behavioral log scan (tokens-only mode) |
| `--include-projects` / `--include-quotes` | Opt-in sanitized project short names / up to 5 scrubbed snippets |
| `--json` / `--input <file>` | Export normalized JSON / render HTML from existing JSON |
| `--demo` | Render synthetic demo data *(reads zero local logs)* |
| `collect` | Scan this machine and write a numbers-only bundle for cross-machine merging (e.g. Windows / WSL) |
| `merge --from <name=file>` | Merge multiple bundles into one single-file report (`--from` is repeatable) |

</details>

<details>
<summary><strong>FAQ</strong></summary>

<br/>

- **Is the dollar figure my real bill?**<br/>
  No. It is the API list-price equivalent from `ccusage`. Enter your real subscription spend via `--paid` or the in-page **ROI Calculator**.
- **Does it upload anything or call external LLMs?**<br/>
  Never. Everything runs locally and read-only; generated local HTML makes zero network requests.
- **How is it different from `ccusage`?**<br/>
  `ccusage` parses local logs into terminal tables. AgentReceipt builds on `ccusage` to deliver an offline editorial yearbook, deterministic persona dossier, synchronized privacy redaction, and full-format image/video exports.
- **Does it work on Windows, macOS, and Linux?**<br/>
  Yes. Tested in CI on Ubuntu and Windows across Node 20 and Node 22.

</details>

<details>
<summary><strong>Development &amp; Build</strong></summary>

<br/>

CLI runtime `dependencies` stay at **0**. The React 19 + Tailwind CSS v4 frontend under `web/` bundles into `assets/report-shell.html` (~776 KB) at build time.

```bash
npm install         # build-time devDependencies only
npm run web:build   # rebuild assets/report-shell.html
npm run demo:build  # rebuild shell + assets/demo-data.json + docs/index.html
npm test            # run node:test suite (41 tests)
```

Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

</details>

---

<div align="center">
  <sub>MIT License · Powered by <a href="https://github.com/ccusage/ccusage">ccusage</a>, <a href="https://github.com/zumerlab/snapdom">SnapDOM</a> &amp; Lucide Icons.</sub>
</div>
