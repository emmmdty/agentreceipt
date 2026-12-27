#!/usr/bin/env node
// AgentReceipt CLI — AI coding yearbook with receipts.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VERSION, DEFAULT_SOURCES, sourceMeta } from '../src/schema.mjs';
import { scanLocal } from '../src/ccusage.mjs';
import { buildReportFromSources, formatDateInTz } from '../src/data.mjs';
import { renderHtml, writeReport, ROOT } from '../src/render.mjs';

const HELP = `AgentReceipt ${VERSION} — AI coding yearbook with receipts.

Usage:
  npx github:emmmdty/agentreceipt [options]

Options:
  --year <YYYY>        Report year (default: current year)
  --source <list>      Comma-separated ccusage sources to scan
                       (default: ${DEFAULT_SOURCES.join(',')})
  --timezone <tz>      IANA timezone (default: system timezone)
  --out <file>         Output HTML path (default: agentreceipt-<year>.html)
  --no-open            Do not open the report in a browser
  --no-sessions        Skip the extra ccusage session scan (faster)
  --json               Print report JSON instead of HTML (use --out to save it)
  --input <file>       Render an existing report JSON (full schema) instead of scanning
  --demo               Use the bundled synthetic demo data (no local logs read)
  --help, -h           Show this help
  --version, -v        Show version

How it works:
  Runs "npx ccusage@20.1.4 <source> daily --json --offline" for each detected local
  source, normalizes the usage into one report JSON, and renders a self-contained
  single-file HTML (fonts/CSS/JS/data inline, zero network requests) with a share
  studio and a 6-second WebM reel recorder. Nothing is uploaded. No API keys needed.
`;

function parseArgs(argv) {
  const a = { _: [] };
  const need = new Set(['--year', '--source', '--timezone', '--out', '--input']);
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (need.has(x)) { a[x.slice(2)] = argv[++i]; continue; }
    if (x === '--no-open') a.open = false;
    else if (x === '--no-sessions') a.sessions = false;
    else if (x === '--json') a.json = true;
    else if (x === '--demo') a.demo = true;
    else if (x === '--help' || x === '-h') a.help = true;
    else if (x === '--version' || x === '-v') a.version = true;
    else if (x.startsWith('-')) { console.error(`Unknown option: ${x}\n`); console.error(HELP); process.exit(2); }
    else a._.push(x);
  }
  return a;
}

function openInBrowser(file) {
  if (process.env.CI) return;
  const p = path.resolve(file);
  let cmd, args;
  if (process.platform === 'win32') { cmd = 'cmd'; args = ['/c', 'start', '', p]; }
  else if (process.platform === 'darwin') { cmd = 'open'; args = [p]; }
  else { cmd = 'xdg-open'; args = [p]; }
  try { const ch = spawn(cmd, args, { stdio: 'ignore', detached: true }); ch.on('error', () => {}); ch.unref(); } catch { /* ignore */ }
}

function printSummary(R, out) {
  const T = R.totals;
  console.log('');
  console.log(`  AgentReceipt · ${R.meta.year} · ${R.meta.mode === 'demo' ? 'DEMO（合成演示数据）' : 'LOCAL'}`);
  console.log(`  ${T.tokens.toLocaleString('en-US')} tokens (${(T.tokens / 1e9).toFixed(2)}B) · est. $${T.cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · ${T.active_days} active days`);
  console.log(`  Agents: ${R.agents.map(a => `${a.name} ${(a.tokens / 1e9).toFixed(2)}B`).join(' · ')}`);
  console.log(`  Top model: ${T.top_model} (${T.top_model_share}%) · first use: ${R.first_use.first_at} (day ${R.first_use.day_number})`);
  if (out) console.log(`  Output: ${out}`);
  console.log('');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { console.log(HELP); return; }
  if (args.version) { console.log(VERSION); return; }
  const log = (...x) => { if (args.json) console.error(...x); else console.log(...x); };

  let R;
  if (args.input) {
    R = JSON.parse(fs.readFileSync(args.input, 'utf8'));
  } else if (args.demo) {
    const demoPath = path.join(ROOT, 'assets', 'demo-data.json');
    if (!fs.existsSync(demoPath)) { console.error('Demo data missing. Run: npm run demo:build'); process.exit(1); }
    R = JSON.parse(fs.readFileSync(demoPath, 'utf8'));
    R.meta.mode = 'demo';
  } else {
    const tz = args.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const today = formatDateInTz(new Date(), tz);
    const year = Number(args.year) || Number(today.slice(0, 4));
    if (!/^\d{4}$/.test(String(year))) { console.error('Invalid --year'); process.exit(2); }
    const sources = (args.source ? String(args.source).split(',').map(s => s.trim()).filter(Boolean) : DEFAULT_SOURCES);
    if (!args.json) console.log(`Scanning local logs via ccusage@20.1.4 (${year}, ${tz}) …`);
    const results = scanLocal({ year, timezone: tz, sources, log: (...x) => console.error(...x), sessions: args.sessions !== false });
    R = buildReportFromSources(results, { year, timezone: tz, now: new Date() });
    if (!R) {
      console.error('\nNo local usage found for ' + year + ' in: ' + sources.join(', ') + '.');
      console.error('Try the demo first:  npx github:emmmdty/agentreceipt --demo');
      process.exit(1);
    }
  }

  const year = R.meta.year;
  if (args.json) {
    const text = JSON.stringify(R, null, 2);
    if (args.out) { fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true }); fs.writeFileSync(args.out, text, 'utf8'); console.error('JSON written: ' + path.resolve(args.out)); }
    else process.stdout.write(text + '\n');
    return;
  }
  const defaultName = `agentreceipt-${year}.html`;
  const out = args.out || defaultName;
  const res = writeReport(R, out);
  printSummary(R, res.path);
  if (args.open !== false) openInBrowser(res.path);
}

main().catch(err => { console.error('[agentreceipt] ' + (err && err.stack ? err.stack : err)); process.exit(1); });
