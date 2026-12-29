# Contributing to AgentReceipt

Thanks for helping make AgentReceipt better!

## Architecture at a glance

- `bin/agentreceipt.mjs` — zero-dependency CLI entry point (`Node >= 20`).
- `src/` — local `ccusage` scanner (`ccusage.mjs`), local behavioral signal scanner (`signals.mjs`), deterministic persona engine (`persona.mjs`), cross-machine bundle merger (`bundle.mjs`), report normalizer (`data.mjs`), schema/catalog (`schema.mjs`), single-file renderer (`render.mjs`), and dependency-free ZIP builder (`zip.mjs`).
- `web/` — React 19 + Tailwind CSS v4 + Recharts + `react-activity-calendar` + `@zumer/snapdom` frontend, compiled at build time via `vite-plugin-singlefile` into `assets/report-shell.html`.
- `docs/index.html` — GitHub Pages demo built deterministically from synthetic `assets/demo-data.json`.

## Development workflow

```bash
npm install
npm run web:dev     # live frontend dev server
npm run demo:build  # rebuild assets/report-shell.html, assets/demo-data.json, and docs/index.html
npm test            # run node:test suite
```

## Important conventions

1. **Zero runtime dependencies**: CLI users run `npx @emmmtjk/agentreceipt` without installing frontend build deps. Keep `dependencies` empty and put UI tooling under `devDependencies`.
2. **Keep built artifacts in sync**: Any change under `web/`, `scripts/build-demo.mjs`, or `src/render.mjs` must be followed by `npm run demo:build` so `assets/report-shell.html`, `assets/demo-data.json`, and `docs/index.html` stay deterministic (enforced by CI).
3. **100% local & privacy-first**: Generated local reports must never initiate external network requests or embed raw prompt/code content. Respect `Hide USD`, `Hide Models`, and `Hide Personal` across every page widget, chart, card, caption, ZIP, and reel; keep `collect`/`merge` bundles strictly numbers-only.
