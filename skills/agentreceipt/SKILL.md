---
name: agentreceipt
description: Generate an auditable, local-first AI coding yearbook (single-file HTML with share studio and 6-second reel) from Claude Code, Codex, OpenCode, Antigravity, DeepSeek Harness, Pi and other local agent logs. Use when the user asks for an AI usage year-in-review, token/cost annual report, "年度报告", "年终总结", "wrapped", or wants to visualize ccusage data as a shareable HTML report.
---

# AgentReceipt — AI coding yearbook with receipts

AgentReceipt turns local coding-agent logs into one self-contained HTML report. It never uploads data, needs no API keys, and keeps full audit metadata (token rule, cost rule, per-source coverage, limitations) inside the page.

## When to use this skill

- The user wants a year-in-review / annual report of their AI coding usage (tokens, estimated API value, active days, sessions, agents, models).
- The user wants to see a demo of such a report without exposing local logs.
- The user wants JSON aggregates of their local agent usage for further analysis, or wants to re-render an edited report JSON.

## Commands

Run from any directory (Node.js >= 20 required; first run downloads `ccusage@20.1.4` via `npx`):

```bash
# Safe synthetic demo — reads no local logs, never any personal data
npx github:emmmdty/agentreceipt --demo --no-open --out agentreceipt-demo.html

# Real local report for a year (default sources, system timezone, auto-opens browser)
npx github:emmmdty/agentreceipt --year 2026

# Non-interactive / scripted runs: always pass --no-open
npx github:emmmdty/agentreceipt --year 2026 --timezone Asia/Shanghai --no-open --out agentreceipt-2026.html

# Structured JSON only (logs go to stderr); add --out to write a file
npx github:emmmdty/agentreceipt --year 2026 --timezone Asia/Shanghai --json --out report.json

# Render from an existing report JSON (no scanning)
npx github:emmmdty/agentreceipt --input report.json --no-open --out custom.html
```

Useful flags: `--source claude,codex,opencode,antigravity,dsh,pi,gemini,copilot` (default set), `--no-sessions` (skip session scan, faster; session cards hide), `--help`, `--version`.

If the repository is already cloned locally, `node bin/agentreceipt.mjs ...` from the repo root is equivalent.

## Workflow

1. Clarify the target year (default: current year) and timezone. If the user only wants to preview, use `--demo`; it never touches local logs.
2. Run the CLI with `--no-open` when you are automating; confirm the exit code and the printed summary (tokens, estimated cost, active days, agents, top model, first-use day, output path).
3. If the CLI reports "No local usage found", suggest installing/using a supported agent that writes local logs, or try `--source` with another ccusage source, or generate the demo. Do not fabricate a local report.
4. When asked for analysis, prefer `--json --out report.json` and read the JSON rather than scraping HTML.

## Report JSON shape (for `--json` / `--input`)

Top-level keys:

- `meta`: `brand`, `title`, `year`, `generated_at`, `as_of`, `mode` (`local` | `demo`), `timezone`, `tool_version`, `ccusage_version`, `disclaimer`
- `totals`: `tokens`, `cost`, `sessions` (may be `null`), `active_days`, `prompts` (nullable), `tools` (nullable), `peak_day`, `peak_month`, `avg_tokens_per_active_day`, `avg_cost_per_active_day`, `top_model`, `top_model_tokens`, `top_model_share`, `top_agent`, `top_agent_name`, `best_streak`, `current_streak`, `fresh`, `cache_read`, `cache_write`, `output`, `cache_share`, `unattributed`, `model_tokens`, `models_count`
- `agents[]`: `key`, `name`, `short`, `color`, `description`, `tokens`, `cost`, `share_tokens`, `share_cost`, `active_days`, `sessions` (nullable), `start`, `end`, `monthly_tokens[12]`, `monthly_cost[12]`, `top_models[]`, `fresh`, `cache_read`, `cache_write`, `output`, `unattributed`
- `families[]`: `family`, `tokens`, `share`, `color`
- `models[]`: `model`, `family`, `tokens`, `share`, `agents[]`
- `monthly`: `labels[12]`, `tokens_total[12]`, `cost_total[12]`, `by_agent{key: [12]}`
- `daily[]`: `date`, `tokens`, `cost`
- `first_use`: `first_date`, `first_at`, `first_detail`, `first_agent_name`, `day_number`, `active_days`, `milestones[]`, `next_milestone`, `encounters[]`, `decade`
- `superlatives`: `longest_gap`, `busiest_weekday`, `busiest_weekday_note`, `peak_cost_day`, optional `latest_hour` / `latest_hour_events`, `avg_tokens_per_session`
- `persona`: `name`, `en`, `tagline`, `traits[]`
- `audit`: `token_rule`, `cost_rule`, `sources[]` (`key`, `name`, `status`: `counted` | `not_found`, `days`, `tokens`, `cost`, `note`), `checks[]`, `limitations[]`

Invariants the renderer relies on: `totals.tokens = sum(agents[].tokens)`, `sum(agents[].monthly_tokens)` per month equals `monthly.tokens_total`, `first_use.day_number` counts the first-use day as day 1, milestone days are 1/100/200/300 plus the current day. `totals.unattributed = totals.tokens − (fresh + cache_read + cache_write + output)` records reasoning-token / basis differences from `totalTokens` (keep it, do not rebalance); `totals.model_tokens = sum(models[].tokens)` may differ from `totals.tokens` and is displayed separately. Model/family `share` values are percentages of `totals.tokens`. Keep `meta.mode` as `local` unless the data is synthetic, in which case use `demo` (the report then shows a DEMO banner/stamp). `meta.year` should be a 4-digit year. Colors must be plain hex (`#rrggbb`); unknown values fall back to a default.

## Privacy rules for agents

- Never paste raw prompts, code, project paths, session IDs, usernames or keys into shared reports or chat.
- `--demo` output uses synthetic data; label it as demo when sharing and keep `meta.mode = "demo"`.
- The report HTML embeds the full report JSON. Inspect it before sending if you used custom `--input` data. (The renderer escapes the title/description and coerces numbers, dates, colors and years inside the page, but it does not censor free-text fields such as agent descriptions.)
- The CLI rejects invalid `--year`, `--timezone`, `--source`, unknown flags and missing values with exit code 2; treat non-zero exits as real failures instead of retrying blindly.
- Do not edit the user's original agent logs. AgentReceipt only invokes `ccusage` in read-only mode.

## Verification checklist

- [ ] CLI exit code 0 and summary printed; output file exists and is a single self-contained HTML.
- [ ] Opened in a browser: no console errors; sections render (hero, First Contact, overview, agents, models, receipt/ROI, quiz, studio, method).
- [ ] Share Studio: switch formats/themes, download PNG, download 8-card ZIP, preview/record reel where the browser supports `MediaRecorder`.
- [ ] Numbers are consistent: totals vs agent sums, model shares, milestone days, top model share.
- [ ] Do not commit generated `agentreceipt-*.html` or personal `report.json` to the AgentReceipt repository.
