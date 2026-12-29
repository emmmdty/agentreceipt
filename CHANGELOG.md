# Changelog

All notable changes to AgentReceipt. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [0.4.3] — 2026-12-29

Documentation, template, and showcase visual alignment release with no CLI behavior changes.

### Changed
- Aligned `README.md`, `README.zh-CN.md`, `skills/agentreceipt/SKILL.md`, `CONTRIBUTING.md`, `SECURITY.md`, and GitHub issue/PR templates with the v0.4.2 cross-machine bundle merge, 4-act story navigation, evidence-led persona dossier drawer, and `npx @emmmtjk/agentreceipt` commands.
- Refreshed `docs/og.png` and all 12 showcase screenshots and share-card exports in `docs/screenshots/` from the latest demo build.

### Fixed
- Corrected stale version badges, test counts, shell bundle size notes, `og:image:alt` metadata, and the v0.4.2 changelog wording and compare link.

## [0.4.2] — 2026-12-29

Cross-machine scan bundles and a more navigable evidence-led report experience.

### Added
- Added `collect` to create portable numbers-only scan bundles and `merge --from` to combine reports from multiple machines.
- Added overlap warnings and merge disclosures for dates and approximate behavioral fields.
- Added a story chapter, sticky report navigation, and an evidence-led persona dossier drawer.

### Changed
- Improved responsive report styling and theme-aware story and evidence sections.
- Preserved merged-report metadata through frontend sanitization and export rendering.

## [0.4.1] — 2026-12-29

Published to npm as `@emmmtjk/agentreceipt` and switched all install instructions from `npx github:emmmdty/agentreceipt` (blocked by npm 12's default `allow-git=none`) to `npx @emmmtjk/agentreceipt`.

### Changed
- Renamed package to `@emmmtjk/agentreceipt` (npm rejected `agentreceipt` as too similar to `agent-receipt`) and fixed the `bin` path to `bin/agentreceipt.mjs`.
- Updated every surfaced run command — READMEs (EN/ZH), skill, CLI help/errors, share-card canvas, social captions, motion reel, and contributing guide.

## [0.4.0] — 2026-12-29

Complete product, visual, and publishing overhaul — **3 cohesive editorial themes**, **full-format image & 12-second video export**, and cleaner quantified persona scoring (still **0 runtime dependencies**, **100% offline**, and fully backward compatible with legacy `--style` presets and v0.2/v0.3 JSON).

### Added
- **3 cohesive visual themes across web report + every export (`monograph`, `atlas`, `zine`)**:
  - **Monograph (印刷专刊, default)** — Warm archival paper, editorial serif headlines, Swiss hairline rules, vermilion accent.
  - **Celestial Atlas (复古天文图录)** — Archival parchment paper, Prussian-blue serif typography, brass-gold hairlines, and an orbital SVG hero diagram showing your agent constellation.
  - **Zine Cutout (粗野剪贴报)** — Riso-yellow print zine aesthetic, cobalt-violet display framing, crisp black offset shadows, and bold graphic badges.
  - Instant live switching across all 3 themes × Light/Dark × EN/ZH; legacy `--style` values (`bento`, `receipt`, `editorial`, `boarding`, `terminal`) map cleanly onto the 3 cohesive themes for backward compatibility.
- **5-tab Full-Format Publishing Studio (`web/src/components/ShareStudio.jsx`, `web/src/lib/motionReel.js`)**:
  - **Vertical (3:4 & 9:16)** — Cover, Heatmap, Agents, Rhythm, Persona, and 80mm Thermal Receipt cards at 2× Retina PNG + clipboard copy.
  - **Landscape (16:9)** — 2560×1440px X / YouTube / Bilibili / README header card.
  - **Single Long-Scroll PNG** — Full annual infographic poster in one seamless 1080px-wide image.
  - **6-Slide Carousel ZIP** — Pure-JS store-method ZIP bundle of 6 curated 3:4 slides ready for Xiaohongshu / Instagram / LinkedIn carousels.
  - **True 12-Second 4-Act Motion Video (9:16 & 16:9)** — Native Canvas 4-act animated reel (Cover → Annual Scale → Agent Roster → Persona Verdict) recorded client-side as H.264 `.mp4` (or `.webm` fallback) with zero server uploads.
- **Full 12-Archetype Quantified Catalog & Compact Collapsible Footer (`web/src/components/ReportBody.jsx`)**:
  - Added bilingual `summary` and `criteria` to all 12 archetypes (`persona.catalog`) rendered in a collapsible bottom drawer alongside a compact merged Local Audit table.
  - Rebalanced Monthly Compute Curve & Agent Onboarding Timeline side-by-side layout with equalized visual height, deduplicated month prefixes, and clean balanced line wrapping (`text-wrap: balance/pretty`).

### Fixed
- **Accurate project domain inference (`src/signals.mjs`)**: `inferProjectDomain()` now returns `null` for unrecognized project folder names instead of falsely defaulting them to `backend_systems`, eliminating inflated Backend & Systems percentages; Workspace rows now display real agent combinations instead of guessed domain tags.
- **Separated persona scoring (`src/persona.mjs`)**: Rebuilt multi-archetype scoring normalization so heavy users get clear score separation (e.g., `95 / 87 / 82 / 76 / 70` instead of flat `100 / 96 / 95 / 94 / 92`) while preserving 100% deterministic archetype assignment.
- **Cleaner editorial voice**: Removed repetitive disclaimer boilerplate ("先说清口径……" / "已默认匿名处理") from the AI Receipt Letter.
- **Leaner single-file shell**: Retired 4 unused legacy v0.2/v0.3 components (`PersonaSection.jsx`, `AnalyticsSections.jsx`, `StoryOverlay.jsx`, `ui/primitives.jsx`), cutting `assets/report-shell.html` roughly in half (~762 KB).

## [0.3.0] — 2026-12-29

Evidence-backed **AI Collaboration Persona Yearbook** upgrade (100% local read-only, zero external LLMs, zero runtime dependencies, fully backward compatible with v0.2.0 `--input` JSON).

### Added
- **Local read-only behavioral signal scanner (`src/signals.mjs`) & deterministic persona engine (`src/persona.mjs`)**:
  - Multi-source bounded read-only scanner across Claude Code, Codex, OpenCode (strict read-only `node:sqlite` on Node >= 22.12), Antigravity, and DeepSeek Harness with cross-log SHA-256 deduplication, strict tool/slash allowlists, and safe error classification (`classifySafeError`).
  - **12 deterministic bilingual archetypes** with confidence, basis (`full_signals` / `partial_signals` / `tokens_only`), verified evidence chains, runner-up archetype, and candidate match scores.
  - New CLI flags: `--no-profile` (tokens-only fallback), `--include-projects` (opt-in sanitized basenames; default anonymized `Project A/B`), and `--include-quotes` (opt-in scrubbed short snippets; default off).
- **Front-and-center Persona Profile chapter (`web/src/components/PersonaSection.jsx`)**:
  - Editorial Archetype Poster card with evidence chain, candidate score meters, and automatic tokens-only fallback notice.
  - **Work Rhythm**: 24-hour Recharts bar chart (peak + late-night highlighting), interactive 7×24 Weekday × Hour matrix heatmap, chronotype, session duration stats, multi-agent days, and streaks/comebacks.
  - **Collaboration Fingerprint**: prompt volume & sample disclosure, avg/median chars, short commands / long specs / questions, style tags, behavioral signals (with counts), tool categories & whitelisted top tools, subagents, slash commands, thread-level reasoning effort, agent migrations, and privacy-gated quotes.
  - **Focus & Domains**: weighted annual keywords, domain distribution, language preferences, and anonymized/sanitized workspaces.
  - **Annual Narrative**: monthly highlights timeline, tiered achievement badge wall, dry-humor roasts carousel/list, and a collapsible warm-paper **AI Receipt Letter**.
- **Behavioral Audit & Complete Privacy Closure (`web/src/lib/privacy.js`)**:
  - Integrated `profile.coverage` (`level`, `sqlite_available`, `sources_scanned`, `disclosures`, and scrubbing counts) into the Method & Audit section.
  - Added **Hide Personal** toggle (default ON) alongside **Hide USD** and **Hide Models** across all UI modules, Share Studio cards, captions, and **Export JSON** (matching backend `applyProfilePrivacy()` regexes including `￥`, `dollars`, and `o1/o3/o4`).
- **Share Studio Persona Card & Social Copy**:
  - Added dedicated **Persona Card** output view in Share Studio alongside **Receipt Hero** and **8-Slide Carousel**, adapted with zero clipping across all 5 styles × 4 ratios (40 verified combos), plus persona/peak-hour/keyword-aware XHS & X captions.
  - Updated `assets/demo-data.json` with mathematically reconciled behavioral signals and added 13 new unit tests (37 total).

### Fixed
- Partitioned canonical cross-log deduplication buckets by `originStream` with per-target cursors to keep 40k same-timestamp duplicate bursts strictly O(n).
- Batched OpenCode v1 multi-part eligibility queries and skipped redundant part reads past `maxMessagesPerSource`.
- Unified backend/frontend quote metadata (`{ text, count, chars, source }`) and aligned `style_tags` privacy redaction across backend `applyProfilePrivacy()` and frontend `applyReportPrivacy()`.
- Balanced vertical spacing on 3:4 / 9:16 Persona share cards with a mid-band 24h rhythm pulse bar, tightened README persona screenshot framing, and refreshed `docs/og.png` for v0.3.0.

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
- **Truthful CLI & data accuracy**: replaced nonexistent `--verify` / `--slide` flags on Cyber Terminal cards with real runnable `npx @emmmtjk/agentreceipt` commands; prevented `extractDay` double-counting when both `modelBreakdowns` and `models` exist; anchored `--range all` heatmaps to the most recent 371 days instead of truncating early; validated `--year` range (1970–2100 + future year rejection) and minimal `--input` JSON without `first_use`; unified Chinese (`亿/万`) vs English (`B/M/K`) token units and CJK monospace fallbacks.

### Removed
- Retired legacy v1 vanilla DOM/Canvas assets (`assets/template.html`, `assets/report.css`, `assets/app.js`) and 12 unreferenced v1 screenshots.

## [0.1.0] — 2026-12-28

First public release with zero-dependency Node CLI, `ccusage@20.1.4` local scan adapter, single-file HTML renderer, 8 report chapters, Canvas share studio, pure-JS ZIP, WebM reel recorder, deterministic synthetic demo dataset, and agent skill.

[0.4.3]: https://github.com/emmmdty/agentreceipt/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/emmmdty/agentreceipt/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/emmmdty/agentreceipt/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/emmmdty/agentreceipt/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/emmmdty/agentreceipt/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/emmmdty/agentreceipt/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/emmmdty/agentreceipt/releases/tag/v0.1.0
