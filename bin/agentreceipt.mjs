#!/usr/bin/env node
// AgentReceipt CLI — AI coding yearbook & receipt studio with verifiable local logs.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { VERSION, DEFAULT_SOURCES, VALID_RANGES, VALID_LANGS, VALID_STYLES } from '../src/schema.mjs';
import { scanLocal } from '../src/ccusage.mjs';
import { scanLocalSignals, classifySafeError } from '../src/signals.mjs';
import { buildReportFromSources, resolveDateWindow, formatDateInTz } from '../src/data.mjs';
import { writeReport, ROOT } from '../src/render.mjs';
import { createScanBundle, mergeScanBundles } from '../src/bundle.mjs';

const HELP = `AgentReceipt ${VERSION} — AI coding yearbook & share studio with receipts.

Usage:
  npx @emmmtjk/agentreceipt [options]
  npx @emmmtjk/agentreceipt collect [options]
  npx @emmmtjk/agentreceipt merge --from win=bundle.json --from wsl=bundle.json [options]

Time Window Options (pick one; default: current year):
  --year <YYYY>        Full calendar year report (e.g. 2026)
  --range <preset>     Rolling / preset window: ${VALID_RANGES.join(' | ')}
  --since <YYYY-MM-DD> Custom start date (inclusive)
  --until <YYYY-MM-DD> Custom end date (inclusive, default: today)

Appearance & Share Options:
  --lang <zh|en>       Initial report & card language (default: zh; toggleable in UI)
  --style <preset>     Initial visual theme: monograph | atlas | zine (default: monograph; legacy presets mapped automatically)
  --handle <@name>     Optional handle / author signature for share cards
  --paid <amount>      Optional actual subscription spend (USD) to prefill ROI card

Scan & Output Options:
  --source <list>      Comma-separated ccusage sources
                       (default: ${DEFAULT_SOURCES.join(',')})
  --timezone <tz>      IANA timezone (default: system timezone)
  --out <file>         Output HTML path (default: agentreceipt-<period>.html)
  --no-open            Do not open the report in a browser
  --no-sessions        Skip extra ccusage session scan (faster)
  --no-profile         Skip local behavioral/persona log scan (token-only mode)
  --include-projects   Include sanitized project basenames (default: anonymized Project A/B)
  --include-quotes     Include up to 5 scrubbed short prompt snippets (default: off)
  --json               Print report JSON instead of HTML (use --out to save)
  --input <file>       Render an existing report JSON instead of scanning
  --from <name=file>   Bundle input for merge (repeatable; numbers-only JSON)
  collect              Scan local logs and write a portable numbers-only bundle
  merge                Merge bundles from multiple machines, then render a report
  --demo               Use bundled synthetic demo data (no local logs read)
  --help, -h           Show this help
  --version, -v        Show version

Examples:
  npx @emmmtjk/agentreceipt --demo
  npx @emmmtjk/agentreceipt --range 30d --style atlas --handle @alex
  npx @emmmtjk/agentreceipt --since 2026-10-01 --until 2026-12-27 --lang en --paid 200
`;

function fail(msg, code = 2) { console.error(msg); process.exit(code); }

function isValidIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function parseArgs(argv) {
  const a = { _: [] };
  const need = new Set(['--year', '--range', '--since', '--until', '--source', '--timezone', '--out', '--input', '--lang', '--style', '--handle', '--paid', '--from']);
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (need.has(x)) {
      const v = argv[i + 1];
      if (v == null || (v.startsWith('-') && x !== '--handle' && !(x === '--paid' && /^-\d/.test(v)))) fail(`Missing value for ${x}\nRun with --help for usage.`);
      if (x === '--from') (a.from ||= []).push(v);
      else a[x.slice(2)] = v;
      i++; continue;
    }
    if (x === '--no-open') a.open = false;
    else if (x === '--no-sessions') a.sessions = false;
    else if (x === '--no-profile') a.profile = false;
    else if (x === '--include-projects') a.includeProjects = true;
    else if (x === '--include-quotes') a.includeQuotes = true;
    else if (x === '--json') a.json = true;
    else if (x === '--demo') a.demo = true;
    else if (x === '--help' || x === '-h') a.help = true;
    else if (x === '--version' || x === '-v') a.version = true;
    else if (x.startsWith('-')) fail(`Unknown option: ${x}\nRun with --help for usage.`);
    else a._.push(x);
  }
  return a;
}

function validateArgs(a) {
  if (a.year != null) {
    const yr = Number(a.year);
    if (!/^\d{4}$/.test(String(a.year)) || yr < 1970 || yr > 2100) fail(`Invalid --year: ${a.year} (expected 4-digit year 1970-2100, e.g. 2026)`);
  }
  if (a.range != null && !VALID_RANGES.includes(a.range)) fail(`Invalid --range: ${a.range} (expected one of: ${VALID_RANGES.join(', ')})`);
  if (a.since != null && !isValidIsoDate(a.since)) fail(`Invalid --since: ${a.since} (expected YYYY-MM-DD)`);
  if (a.until != null && !isValidIsoDate(a.until)) fail(`Invalid --until: ${a.until} (expected YYYY-MM-DD)`);
  const windowModes = [a.year != null, a.range != null, a.since != null || a.until != null].filter(Boolean).length;
  if (windowModes > 1) fail('Conflicting time window options: use only one of --year, --range, or --since/--until.');
  if (a.since && a.until && a.since > a.until) fail(`Invalid date range: --since (${a.since}) is after --until (${a.until})`);
  if (a.lang != null && !VALID_LANGS.includes(a.lang)) fail(`Invalid --lang: ${a.lang} (expected zh or en)`);
  if (a.style != null && !VALID_STYLES.includes(a.style)) fail(`Invalid --style: ${a.style} (expected one of: ${VALID_STYLES.join(', ')})`);
  if (a.paid != null) {
    const p = Number(a.paid);
    if (!Number.isFinite(p) || p < 0) fail(`Invalid --paid: ${a.paid} (expected a non-negative number)`);
    a.paidNum = p;
  }
  if (a.timezone != null) {
    let ok = /^[A-Za-z0-9_+\-/]+$/.test(a.timezone);
    if (ok) { try { new Intl.DateTimeFormat('en-US', { timeZone: a.timezone }); } catch { ok = false; } }
    if (!ok) fail(`Invalid --timezone: ${a.timezone} (expected an IANA name like Asia/Shanghai)`);
  }
  if (a.source != null) {
    const list = [...new Set(String(a.source).split(',').map(s => s.trim()).filter(Boolean))];
    if (!list.length || list.some(s => !/^[a-z0-9][a-z0-9_-]*$/.test(s))) fail(`Invalid --source: ${a.source} (expected comma-separated names like claude,codex)`);
    a.sourceList = list;
  }
  if (a.from != null) {
    if (!Array.isArray(a.from) || !a.from.length) fail('Missing value for --from (expected name=file.json)');
    for (const spec of a.from) {
      const i = String(spec).indexOf('=');
      if (i <= 0 || i >= String(spec).length - 1) fail(`Invalid --from: ${spec} (expected name=file.json)`);
    }
  }
  return a;
}

function openInBrowser(file) {
  if (process.env.CI) return;
  const p = path.resolve(file);
  let cmd, args;
  // Never route file path through cmd.exe /c start (prevents & command chaining on Windows).
  if (process.platform === 'win32') { cmd = 'explorer.exe'; args = [p]; }
  else if (process.platform === 'darwin') { cmd = 'open'; args = [p]; }
  else { cmd = 'xdg-open'; args = [p]; }
  try { const ch = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true }); ch.on('error', () => {}); ch.unref(); } catch { /* ignore */ }
}

function safeSlug(raw, fallback = 'report') {
  const s = String(raw == null ? '' : raw).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^\.+|\.+$/g, '').replace(/-+/g, '-').slice(0, 64);
  return s || fallback;
}

function fmtTokCli(n) {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(Math.round(n));
}

function printSummary(R, out) {
  const T = R.totals || {};
  const tokens = Number(T.tokens) || 0;
  const cost = Number(T.cost) || 0;
  const activeDays = Number(T.active_days) || 0;
  const periodLbl = R.meta?.period ? R.meta.period.label_zh : R.meta?.year;
  const agentsStr = Array.isArray(R.agents) ? R.agents.map(a => `${a?.name || a?.key || 'Agent'} ${fmtTokCli(a?.tokens)}`).join(' · ') : '';
  const firstAt = R.first_use?.first_at || R.first_use?.first_date || '—';
  const dayNum = R.first_use?.day_number ?? activeDays;
  console.log('');
  console.log(`  AgentReceipt · ${periodLbl} · ${R.meta?.mode === 'demo' ? 'DEMO（合成演示数据）' : 'LOCAL'}`);
  console.log(`  ${tokens.toLocaleString('en-US')} tokens (${fmtTokCli(tokens)}) · est. $${cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · ${activeDays} active days`);
  if (agentsStr) console.log(`  Agents: ${agentsStr}`);
  console.log(`  Top model: ${T.top_model || '—'} (${T.top_model_share ?? 0}%) · first use: ${firstAt} (day ${dayNum})`);
  if (R.persona?.name) {
    const cov = R.profile?.coverage?.level ? ` · profile: ${R.profile.coverage.level}` : '';
    console.log(`  Persona: ${R.persona.name} (${R.persona.en || ''})${cov}`);
  }
  if (out) console.log(`  Output: ${out}`);
  console.log('');
}

async function scanBundle(args) {
  const tz = args.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const now = new Date();
  const currentYear = Number(formatDateInTz(now, tz).slice(0, 4));
  if (args.year != null && Number(args.year) > currentYear) fail(`Year ${args.year} has not started yet (current year in ${tz} is ${currentYear}).`);
  const win = resolveDateWindow({ year: args.year, range: args.range, since: args.since, until: args.until, timezone: tz, now });
  const sources = args.sourceList || DEFAULT_SOURCES;
  const profileEnabled = args.profile !== false;
  const [results, signals] = await Promise.all([
    scanLocal({ year: win.year, since: win.since, until: win.until, timezone: tz, sources, log: (...x) => console.error(...x), sessions: args.sessions !== false }),
    profileEnabled ? scanLocalSignals({ since: win.since, until: win.until, timezone: tz, sources, includeProjects: false, includeQuotes: false, log: (...x) => console.error(...x) }).catch(err => ({ __scanError: classifySafeError(err), sqlite_available: null, sources_scanned: [] })) : Promise.resolve(null)
  ]);
  return { win, bundle: createScanBundle({ results, signals, year: win.year, range: args.range || win.kind, since: win.since, until: win.until, timezone: tz }) };
}

function readBundleSpec(spec) {
  const raw = String(spec);
  const i = raw.indexOf('=');
  const label = raw.slice(0, i).trim();
  const file = raw.slice(i + 1).trim();
  if (!fs.existsSync(file)) fail(`Bundle not found: ${file}`, 1);
  let bundle;
  try { bundle = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) { fail(`Invalid bundle JSON in ${file}: ${err.message}`, 1); }
  if (!bundle || bundle.kind !== 'agentreceipt-scan-bundle') fail(`Not an AgentReceipt scan bundle: ${file}`, 1);
  return { label, file, bundle };
}

async function runCollect(args) {
  const { bundle } = await scanBundle(args);
  const out = args.out || `agentreceipt-bundle-${safeSlug(bundle.window.range || bundle.window.year || 'report')}.json`;
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(bundle, null, 2), 'utf8');
  console.log(`\n  AgentReceipt bundle · ${bundle.machine_id}`);
  console.log(`  ${bundle.results.filter(x => x.daily.length).length} sources · numbers only · 0 raw prompts / paths`);
  console.log(`  Output: ${path.resolve(out)}\n`);
}

async function runMerge(args) {
  const specs = (args.from || []).map(readBundleSpec);
  const merged = mergeScanBundles(specs.map(x => x.bundle));
  const w = merged.window || {};
  const mergeRange = ['7d', '30d', '90d', 'ytd', 'all'].includes(w.range) ? w.range : null;
  const R = buildReportFromSources(merged.results, {
    year: mergeRange ? null : w.year, range: mergeRange, since: w.since, until: w.until,
    timezone: w.timezone || 'UTC', now: new Date(), lang: args.lang, style: args.style, handle: args.handle, paid: args.paidNum,
    signals: merged.signals, profileEnabled: Boolean(merged.signals), mergeMetadata: { machine_count: merged.machine_count, bundle_count: merged.merge.bundle_count, machine_ids: merged.machine_ids }
  });
  if (!R) fail('Merged bundles contain no usage in the selected window.', 1);
  R.meta.mode = 'merged';
  R.meta.merge = merged.merge;
  R.audit.merge = merged.merge;
  if (args.json || String(args.out || '').toLowerCase().endsWith('.json')) {
    const out = args.out;
    const text = JSON.stringify(R, null, 2);
    if (out) { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, text, 'utf8'); console.error('JSON written: ' + path.resolve(out)); }
    else process.stdout.write(text + '\n');
    return;
  }
  const out = args.out || `agentreceipt-merged-${safeSlug(R.meta.period?.kind || 'report')}.html`;
  const res = writeReport(R, out);
  printSummary(R, res.path);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { console.log(HELP); return; }
  if (args.version) { console.log(VERSION); return; }
  validateArgs(args);

  if (args._[0] === 'collect') return runCollect(args);
  if (args._[0] === 'merge') return runMerge(args);

  let R;
  if (args.input) {
    if (!fs.existsSync(args.input)) fail(`Input file not found: ${args.input}`, 1);
    try { R = JSON.parse(fs.readFileSync(args.input, 'utf8')); }
    catch (e) { fail(`Invalid JSON in ${args.input}: ${e.message}`, 1); }
    if (!R || typeof R !== 'object' || !R.meta || !R.totals || !Array.isArray(R.agents) || !Number.isFinite(Number(R.totals.tokens))) {
      fail(`Input JSON does not look like an AgentReceipt report (missing meta / totals.tokens / agents).`, 1);
    }
  } else if (args.demo) {
    const demoPath = path.join(ROOT, 'assets', 'demo-data.json');
    if (!fs.existsSync(demoPath)) fail('Demo data missing. Run: npm run demo:build', 1);
    R = JSON.parse(fs.readFileSync(demoPath, 'utf8'));
    R.meta.mode = 'demo';
  } else {
    const tz = args.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const now = new Date();
    const currentYear = Number(formatDateInTz(now, tz).slice(0, 4));
    if (args.year != null && Number(args.year) > currentYear) fail(`Year ${args.year} has not started yet (current year in ${tz} is ${currentYear}).`);
    const win = resolveDateWindow({ year: args.year, range: args.range, since: args.since, until: args.until, timezone: tz, now });
    if (win.since && win.until && win.since > win.until) fail(`Invalid date range: start (${win.since}) is after end (${win.until})`);
    const sources = args.sourceList || DEFAULT_SOURCES;
    const profileEnabled = args.profile !== false;
    if (!args.json) console.log(`Scanning ${sources.length} local sources in parallel via ccusage${profileEnabled ? ' + local profile signals' : ''} (${win.label_en}, ${tz}) …`);
    const [results, signals] = await Promise.all([
      scanLocal({
        year: win.year, since: win.since, until: win.until, timezone: tz, sources,
        log: (...x) => console.error(...x), sessions: args.sessions !== false
      }),
      profileEnabled
        ? scanLocalSignals({
            since: win.since, until: win.until, timezone: tz, sources,
            includeProjects: Boolean(args.includeProjects),
            includeQuotes: Boolean(args.includeQuotes),
            log: (...x) => console.error(...x)
          }).catch(err => {
            const safe = classifySafeError(err);
            console.error(`  · profile: skipped (${safe.en})`);
            return { sqlite_available: null, sources_scanned: [], __scanError: safe };
          })
        : Promise.resolve(null)
    ]);
    R = buildReportFromSources(results, {
      year: win.year, range: args.range, since: args.since, until: args.until,
      timezone: tz, now, lang: args.lang, handle: args.handle, paid: args.paidNum, style: args.style,
      signals, profileEnabled
    });
    if (!R) {
      console.error(`\nNo local usage found for ${win.label_en} in: ${sources.join(', ')}.`);
      console.error('Try the demo first:  npx @emmmtjk/agentreceipt --demo');
      process.exit(1);
    }
  }

  // Apply presentation overrides cleanly to demo / input too
  if (args.lang) R.meta.lang = args.lang;
  if (args.style) R.meta.style = args.style;
  if (args.handle) R.meta.handle = args.handle;
  if (args.paidNum != null) R.meta.paid = args.paidNum;

  const rawSlug = R.meta.period && R.meta.period.kind !== 'year'
    ? (R.meta.period.kind === 'custom' ? `${R.meta.period.since}_${R.meta.period.until}` : R.meta.period.kind)
    : R.meta.year;
  const slug = safeSlug(rawSlug, 'report');
  if (args.json) {
    const text = JSON.stringify(R, null, 2);
    if (args.out) { fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true }); fs.writeFileSync(args.out, text, 'utf8'); console.error('JSON written: ' + path.resolve(args.out)); }
    else process.stdout.write(text + '\n');
    return;
  }
  const defaultName = `agentreceipt-${slug}.html`;
  const out = args.out || defaultName;
  const res = writeReport(R, out);
  printSummary(R, res.path);
  if (args.open !== false) openInBrowser(res.path);
}

main().catch(err => { console.error('[agentreceipt] ' + (err && err.stack ? err.stack : err)); process.exit(1); });
