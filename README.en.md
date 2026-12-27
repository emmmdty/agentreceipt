# AgentReceipt

**AI coding yearbook with receipts.**
Turn local logs from `Claude Code`, `Codex`, `OpenCode`, `Antigravity`, `DeepSeek Harness`, `Pi` and more into an auditable year-in-review: a single-file HTML report, a share studio, an 8-card story ZIP and a 6-second vertical reel.

[![License: MIT](https://img.shields.io/badge/license-MIT-8cf5c8?style=flat-square)](LICENSE)
![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-8cf5c8?style=flat-square)
![runtime deps: 0](https://img.shields.io/badge/runtime%20deps-0-8cf5c8?style=flat-square)
[![online demo](https://img.shields.io/badge/demo-live-ffcf70?style=flat-square)](https://emmmdty.github.io/agentreceipt/)

**[▶ Live demo](https://emmmdty.github.io/agentreceipt/)** (synthetic demo data, clearly marked `DEMO` in the UI) · [中文 README](README.md)

![AgentReceipt hero](docs/screenshots/hero.png)

```bash
# Look at the synthetic demo first (reads no local logs)
npx github:emmmdty/agentreceipt --demo

# Then generate your own yearbook
npx github:emmmdty/agentreceipt --year 2026
```

The output is a self-contained single-file HTML (~250 KB): fonts, CSS, JS and data are all inlined. Open it offline, zero network requests, zero uploads.

> The report UI is currently in Chinese. The CLI help and this README are in English.

## Why another year-in-review?

Most AI wrapped reports tell you **how many tokens** you used. AgentReceipt tries to answer **why that number can be trusted**:

- **Receipts for every number** — token breakdown (fresh input + cache read + cache write + output), cost rule, per-source audit table (status, active days, notes) and known limitations.
- **Recomputable** — the full report JSON is embedded in the HTML; export it with `--json`, re-render it with `--input`.
- **Local by default** — no sign-in, no API keys, no telemetry, no external requests from the report. Only aggregate usage numbers, agent/model names and dates are written to the report (no prompts, paths, session IDs or usernames). The CLI validates flags (`--year`, `--timezone`, `--source`) and sends strict allowlisted source names to `ccusage`; HTML from `--input` JSON is escaped and coerced before rendering.
- **A story, not just a number** — 8 chapters: First Contact → Overview & editor's note → Agent ledgers → Model spectrum → Annual receipt + plan ROI calculator → Guess-your-year quiz → Share studio → Method & audit.
- **Share studio built in** — 3 formats × 5 themes drawn on Canvas, PNG download, 8-card story ZIP (pure-JS store-method zip), and a ~6s vertical reel rendered live and recorded locally via `MediaRecorder` (WebM; MP4 where the browser supports it), with a subtle WebAudio chime. The "hide USD" / "hide model names" toggles apply to every output (PNG, all 8 story cards, reel frames, and any money/model names quoted in persona copy). Unsupported browsers or encoder errors fail with a clear message and reset cleanly.
- **Zero runtime dependencies** — Node.js >= 20, one `npx` command. Log parsing is delegated to `ccusage@20.1.4`.
- **Synthetic demo data** — `scripts/build-demo.mjs` generates deterministic demo data (68.42B tokens, 6 agents, $24,480.65 API-estimated value, 5,842 sessions, 251 active days — all fabricated) so anyone can explore the full report without touching local logs.

## CLI options

| Option | Description |
| --- | --- |
| `--year <YYYY>` | Report year (default: current year) |
| `--source <list>` | Comma-separated ccusage sources; default `claude,codex,opencode,antigravity,dsh,pi,gemini,copilot` |
| `--timezone <tz>` | IANA timezone (default: system timezone) |
| `--out <file>` | Output path (HTML default: `agentreceipt-<year>.html`) |
| `--no-open` | Do not open the report in a browser (also skipped when `CI` is set) |
| `--no-sessions` | Skip the extra session count scan (faster) |
| `--json` | Print normalized report JSON instead of HTML (`--out` writes it to a file; logs go to stderr) |
| `--input <file>` | Render an existing report JSON instead of scanning |
| `--demo` | Use bundled synthetic demo data (never reads local logs) |
| `--help`, `-h` / `--version`, `-v` | Help / version |

## Supported sources

Defaults: `claude`, `codex`, `opencode`, `antigravity`, `dsh`, `pi`, `gemini`, `copilot` — all read-only through `ccusage@20.1.4 daily/session --json --offline`. Other ccusage sources can be passed via `--source`. Agents are attributed by log source; models are attributed by the `model` field of each record, so third-party models routed through Claude Code or Codex are counted under their actual model family.

## Report chapters

1. **First Contact** — boarding-pass style first-use ticket, per-agent first-seen timeline, milestone days (1/100/200/300 + today), and a ×10 "parallel decade ledger" (explicitly a joke, not a forecast).
2. **Overview** — key stats, editor's note, findings, monthly stacked chart by agent (tokens/cost toggle).
3. **Agents** — ranking, donut, and clickable per-agent detail (monthly curve, top models, dates).
4. **Models** — family share donut, Model of the Year, top-10 model bars.
5. **Receipt** — screenshot-friendly annual receipt, a Plan ROI calculator (USD/CNY, illustrative 7.2 rate), and four superlatives.
6. **Guess Your Year** — a 3-question quiz with seeded option shuffling and explanations (auto-adapts when data is thin).
7. **Share Studio** — poster 1080×1440, story 1080×1920, square 1080×1080; 5 themes; hide-USD and hide-model-name toggles; PNG, 8-card story ZIP, 6s reel preview and recording.
8. **Method & Audit** — token rule, cost rule, privacy checks, per-source audit table, limitations.

## Methodology & limits

- **Token rule:** the annual total is `ccusage`'s `totalTokens` per source. The four-part breakdown is fresh input + cache read + cache write + output, taken from provider usage fields recorded in local logs (not a local tokenizer estimate). Most sources add up exactly; some (e.g. OpenCode / Antigravity) may include reasoning tokens or use a different basis, so any difference is reported explicitly as `未拆解 / 推理差额` (`totals.unattributed`), never silently rebalanced. Model bars are aggregated from `modelBreakdowns`; their sum (`totals.model_tokens`) may differ from the annual total and is shown separately, while model shares are relative to the annual total.
- **Cost rule:** API-price estimate (or logged `costUSD`), **not a bill**. Subscriptions, free tiers, account pools and routers can make real spend very different.
- **First use:** local scans know the date (`YYYY-MM-DD`); the synthetic demo includes a full timestamp. Custom `--input` data may provide any precision.
- **Sessions:** only sessions with `totalTokens > 0` are counted; `--no-sessions` never guesses.
- **No zero-filling:** sources without local records are listed as not found; months without records stay empty. Old backups, other machines and cleared logs are not read.
- **Prompt/tool-call stats** are only available in the demo data (and custom `--input` JSON); `ccusage` aggregates do not expose them.
- Timestamps and day boundaries follow the selected timezone; weekly charts use natural weeks.

## Privacy

No uploads, no API keys, no login, no tracking. `DO_NOT_TRACK=1` is passed to ccusage. The generated report contains only aggregates, agent/model names, dates, percentages and any ROI number you type (which is never persisted). Prompts, code, project paths, session IDs, usernames and hostnames never enter the report. Fonts (Manrope, Geist Mono, OFL 1.1) are embedded as base64 — the page makes no external requests.

## For AI agents

See [`skills/agentreceipt/SKILL.md`](skills/agentreceipt/SKILL.md) for a ready-to-use agent skill describing when and how to run AgentReceipt, export JSON, and re-render custom data.

## Development

```bash
npm test            # node:test — data normalization, renderer, self-containment, CRC32/ZIP, CLI smoke tests
npm run demo:build  # regenerate assets/demo-data.json + docs/index.html
```

No runtime dependencies, no build step. CI runs `npm test` on Node 20 and 22 via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## License

MIT for this project. [ccusage](https://github.com/ccusage/ccusage) is MIT. Manrope and Geist Mono are licensed under SIL OFL 1.1 (see `assets/fonts/OFL-*.txt`). Not affiliated with Anthropic, OpenAI, Google, DeepSeek or any other vendor.
