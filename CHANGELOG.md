# Changelog

All notable changes to AgentReceipt. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [0.2.0] — 2026-12-28

Major product, visual, privacy, and discoverability overhaul built on mature open-source UI components while keeping **0 runtime dependencies** and a **single offline HTML output**.

### Added
- **Arbitrary time windows**: `--range 7d|30d|90d|ytd|all`, `--since YYYY-MM-DD`, `--until YYYY-MM-DD`, plus presentation overrides `--lang zh|en`, `--style bento|receipt|editorial|boarding|terminal`, `--handle @name`, and `--paid <usd>`.
- **Parallel local scanning**: bounded concurrent `ccusage@20.1.4` scanning (4 workers) with per-source error isolation, session skip logging, and 128MB output guard.
- **5 distinct visual styles** (separate layout grammars, not palette swaps): **Bento Minimal**, **80mm Thermal Receipt** (serrated edges, POS itemization, punchline box, SVG barcode), **Editorial Swiss** (serif grid + full-width heatmap), **Boarding Pass** (perforated ticket), and **Cyber Terminal** (ASCII bars + trend pulse + CRT).
- **X & Xiaohongshu Share Studio**: 4 platform ratios (`3:4` XHS, `16:9` X feed, `9:16` Story/Reel, `1:1` Square), 2× Retina PNG export via `@zumer/snapdom`, clipboard image copy, pickable 8-slide carousel gallery + pure-JS 2× ZIP pack, 720p 6s vertical Reel recorder (prefers MP4 where supported), and one-click captions (XHS ≤20-char titles + ≤280-char X post).
- **Modern Bento web UI & OSS components**: Vite + React 19 + Tailwind CSS v4 + `vite-plugin-singlefile` (`assets/report-shell.html`), GitHub-style contribution heatmap (`react-activity-calendar` with bilingual month/weekday labels), stacked monthly / zero-filled daily Recharts bar chart, live `中文 / EN` toggle, live Light/Dark mode (with Tailwind v4 `@custom-variant dark`), drag-and-drop local JSON loader with full state reset, and tap-through **Story Mode**.
- **GitHub discoverability & CI hardening**: English default `README.md` + `README.zh-CN.md`, demo Open Graph / Twitter Card metadata + `docs/og.png`, issue/PR templates, `CONTRIBUTING.md`, `SECURITY.md`, and Ubuntu + Windows CI matrix with deterministic shell/demo build checks.

### Fixed (Multi-Expert Review & Visual QA)
- **Zero clipping across all 5 styles × 4 aspect ratios (20 combos)**: added dense layouts for Thermal Receipt `16:9`/`1:1`, dedicated grid layouts for Editorial & Bento `1:1`, full-width aligned mini heatmaps, filled Story Mode cover visual anchor, and fixed English style-tab truncation.
- **Complete privacy redaction under `Hide USD` & `Hide Models`**: replaced USD-derived Latte Index with token-based code context when `Hide USD` is enabled, redacted social captions & punchlines, masked model family names & vendor descriptions under `Hide Models`, and cleared stale caption previews on toggle/import.
- **Truthful CLI & data accuracy**: replaced nonexistent `--verify` / `--slide` flags on Cyber Terminal cards with real runnable `npx github:emmmdty/agentreceipt` commands; prevented `extractDay` double-counting when both `modelBreakdowns` and `models` exist; anchored `--range all` heatmaps to the most recent 371 days instead of truncating early; validated `--year` range (1970–2100 + future year rejection) and minimal `--input` JSON without `first_use`; unified Chinese (`亿/万`) vs English (`B/M/K`) token units and CJK monospace fallbacks.

### Removed
- Retired legacy v1 vanilla DOM/Canvas assets (`assets/template.html`, `assets/report.css`, `assets/app.js`) and 12 unreferenced v1 screenshots.

## [0.1.0] — 2026-12-28

First public release with zero-dependency Node CLI, `ccusage@20.1.4` local scan adapter, single-file HTML renderer, 8 report chapters, Canvas share studio, pure-JS ZIP, WebM reel recorder, deterministic synthetic demo dataset, and agent skill.

[0.2.0]: https://github.com/emmmdty/agentreceipt/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/emmmdty/agentreceipt/releases/tag/v0.1.0
