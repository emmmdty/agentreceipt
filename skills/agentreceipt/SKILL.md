---
name: agentreceipt
description: Generate an auditable, local-first AI coding persona yearbook & receipt studio (single-file HTML with 12 evidence-backed archetypes, 24h/7x24 work rhythm, collaboration fingerprint, AI receipt letter, 5 card styles, 365-day heatmap, X/Xiaohongshu export, and 6-second reel) from Claude Code, Codex, OpenCode, Antigravity, DeepSeek Harness, Pi, Gemini CLI, and Copilot CLI local logs. Use when the user asks for an AI usage year-in-review, AI coding persona/profile, token/cost report for any date range, "年度报告", "年终总结", "AI画像", "人物画像", "AI账单", "wrapped", or wants to visualize ccusage data as a shareable HTML report.
---

# AgentReceipt — AI coding yearbook & receipt studio

AgentReceipt turns local coding-agent logs into one self-contained HTML report for any date range (`7d`, `30d`, `90d`, `ytd`, `all`, custom `--since`/`--until`, or `--year`). It never uploads data, needs no API keys, and keeps full audit metadata (token rule, cost rule, per-source coverage, limitations) inside the page.

## When to use this skill

- The user wants a weekly, monthly, custom-range, or annual report of their AI coding usage (tokens, estimated API value, active days, sessions, agents, models, subscription ROI).
- The user wants shareable cards (Bento, Thermal Receipt, Editorial Swiss, Boarding Pass, Cyber Terminal) for X (16:9) or Xiaohongshu (3:4).
- The user wants to preview a synthetic demo without exposing local logs, or render / analyze normalized JSON aggregates (`--json` / `--input`).

## Commands

Run from any directory (Node.js >= 20 required; first run caches `ccusage@20.1.4` via `npx` with `--offline` and `DO_NOT_TRACK=1`):

```bash
# Safe synthetic demo — reads zero local logs
npx github:emmmdty/agentreceipt --demo --no-open --out agentreceipt-demo.html

# Real local report for a rolling window or full year
npx github:emmmdty/agentreceipt --range 30d --style receipt --handle @yourname --paid 200 --no-open
npx github:emmmdty/agentreceipt --year 2026 --no-open

# Custom date window + English output (ideal for X / Twitter)
npx github:emmmdty/agentreceipt --since 2026-10-01 --until 2026-12-27 --lang en --no-open --out agentreceipt-q4.html

# Structured JSON only (scan logs go to stderr); add --out to write a file
npx github:emmmdty/agentreceipt --year 2026 --timezone Asia/Shanghai --json --out report.json

# Render from an existing report JSON (no scanning; can also be dragged & dropped onto the live demo page)
npx github:emmmdty/agentreceipt --input report.json --no-open --out custom.html
```

Useful flags: `--range 7d|30d|90d|ytd|all`, `--since YYYY-MM-DD`, `--until YYYY-MM-DD`, `--lang zh|en`, `--style bento|receipt|editorial|boarding|terminal`, `--handle @name`, `--paid <usd>`, `--source claude,codex,opencode,antigravity,dsh,pi,gemini,copilot` (default set), `--no-sessions` (skip session scan), `--no-profile` (skip local behavioral log scan for tokens-only fallback), `--include-projects` (opt-in sanitized project basenames instead of `Project A/B`), `--include-quotes` (opt-in up to 5 scrubbed short prompt snippets), `--help`, `--version`. Note: SQLite behavioral dimensions (OpenCode/Codex) require Node >= 22.12 for strict read-only `node:sqlite` and degrade gracefully on Node 20.

If the repository is already cloned locally, `node bin/agentreceipt.mjs ...` from the repo root is equivalent.

## Workflow

1. Clarify the target time window (`--year`, `--range`, or `--since`/`--until`) and timezone. Use `--demo` when the user only wants a preview.
2. Run the CLI with `--no-open` when automating; confirm exit code 0 and the printed summary (tokens, estimated API value, active days, agents, top model, output path).
3. If the CLI reports "No local usage found", suggest checking supported agent log directories, adjusting `--source` / date window, or previewing `--demo`. Never fabricate local data.
4. For programmatic analysis, prefer `--json --out report.json` and inspect the JSON directly rather than scraping HTML.

## Report JSON shape (for `--json` / `--input`)

Top-level keys:

- `meta`: `brand`, `title`, `title_en`, `year`, `period` (`kind`, `since`, `until`, `span_days`, `label_zh`, `label_en`), `lang`, `handle`, `paid`, `style`, `generated_at`, `as_of`, `mode` (`local` | `demo`), `timezone`, `tool_version`, `ccusage_version`, `disclaimer`
- `totals`: `tokens`, `cost`, `sessions` (nullable), `active_days`, `peak_day`, `peak_month`, `avg_tokens_per_active_day`, `avg_cost_per_active_day`, `top_model`, `top_model_tokens`, `top_model_share`, `top_agent`, `top_agent_name`, `best_streak`, `current_streak`, `fresh`, `cache_read`, `cache_write`, `output`, `cache_share`, `unattributed`, `model_tokens`, `models_count`
- `agents[]`: `key`, `name`, `short`, `color`, `description`, `description_en`, `tokens`, `cost`, `share_tokens`, `share_cost`, `active_days`, `sessions` (nullable), `start`, `end`, `monthly_tokens[]`, `monthly_cost[]`, `top_models[]`, `fresh`, `cache_read`, `cache_write`, `output`, `unattributed`
- `families[]`: `family`, `tokens`, `share`, `color`
- `models[]`: `model`, `family`, `tokens`, `share`, `agents[]`
- `monthly`: `labels[]` (12 months for full year, or dynamic span for arbitrary windows), `tokens_total[]`, `cost_total[]`, `by_agent{key: []}`
- `daily[]`: `date`, `tokens`, `cost`
- `first_use`: `first_date`, `first_at`, `first_detail`, `first_agent_name`, `day_number`, `in_window`, `active_days`, `milestones[]`, `next_milestone`, `encounters[]` (and `decade` in full-year mode)
- `superlatives`: `longest_gap`, `busiest_weekday`, `busiest_weekday_en`, `peak_cost_day`, `avg_tokens_per_session`
- `persona`: `id`, `name`, `en`, `badge`, `badge_en`, `confidence` (`high` | `medium` | `basic`), `basis` (`full_signals` | `partial_signals` | `tokens_only`), `tagline`, `tagline_en`, `traits[]`, `traits_en[]`, `evidence[]`, `secondary`, `scores[]`
- `profile` (optional; absent in legacy v0.2.0 JSON): `schema_version`, `privacy`, `coverage` (`level`, `profile_enabled`, `sqlite_available`, `sources_scanned[]`, `capabilities`, `disclosures[]`, `disclosures_en[]`), `rhythm` (`hourly[24]`, `weekday_hourly[7][24]`, `peak_hour`, `chronotype`, shares, session mins, parallel agent days, streaks), `collaboration` (prompt metrics, `signals`, `style_tags[]`, `top_tools[]`, `tool_categories[]`, `subagents_total`, `top_slash_commands[]`, `reasoning_effort`, `agent_migrations[]`, `quotes[]`), `focus` (`keywords[]`, `domains[]`, `languages[]`, `projects[]`), `narrative` (`monthly_highlights[]`, `achievements[]`, `roasts`, `ai_letter`)
- `punchlines`: `{ zh: string[], en: string[] }`
- `audit`: `token_rule`, `token_rule_en`, `cost_rule`, `cost_rule_en`, `sources[]` (`key`, `name`, `status`: `counted` | `not_found`, `days`, `tokens`, `cost`, `note`), `checks[]`, `limitations[]`, `limitations_en[]`

Invariants: `totals.tokens = sum(agents[].tokens)`, `sum(agents[].monthly_tokens)` per bucket equals `monthly.tokens_total`, `totals.unattributed = totals.tokens − (fresh + cache_read + cache_write + output)` discloses reasoning-token / basis residuals without rebalancing. Keep `meta.mode = "demo"` for synthetic data. Colors must be plain hex (`#rrggbb`).

## Privacy rules for agents

- Never paste raw prompts, code, project paths, session IDs, usernames, or keys into shared reports or chat.
- Default behavioral scanning excludes raw prompts, file paths, usernames, and real project names (projects use anonymized `Project A/B`; tools/slash commands use strict allowlists). Only enable `--include-projects` / `--include-quotes` when explicitly requested by the user.
- `--demo` uses synthetic data; keep `meta.mode = "demo"` when sharing.
- The HTML embeds the report JSON. Local reports strip demo Open Graph URLs and make zero external network requests. In-page **Hide USD**, **Hide Models**, and **Hide Personal** (default ON) apply across all modules, share cards, captions, and exported JSON.
- Invalid flags, conflicting window options, future/out-of-range `--year`, invalid `--timezone`, or unsafe `--source` fail fast with exit code 2.
- Never edit the user's original agent logs. AgentReceipt only reads logs and SQLite databases strictly read-only.

## Verification checklist

- [ ] CLI exits 0 and prints summary; output is a single self-contained offline HTML.
- [ ] In browser: zero console errors, zero external network requests; sections render cleanly (Hero, Persona Profile, Share Studio, Activity Wall & Trend, Agents, Models, ROI, Quiz, Audit + Behavioral Coverage, Story Mode).
- [ ] Share Studio: switch 5 styles × 4 ratios across both Receipt Hero and Persona Card, verify zero clipping, toggle `Hide USD` / `Hide Models` / `Hide Personal` (check UI, cards, captions, and Export JSON), export 2× PNG, 8-slide ZIP, and 6s Reel.
- [ ] Backward compatibility: legacy v0.2.0 JSON (without `profile`) loads cleanly with the Persona chapter hidden and zero errors.
- [ ] Do not commit generated `agentreceipt-*.html`, `report.json`, or personal logs to the repository.
