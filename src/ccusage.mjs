// Read-only adapter around ccusage (https://github.com/ccusage/ccusage).
// All local parsing is delegated to ccusage; this module normalizes its JSON.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { CCUSAGE_VERSION } from './schema.mjs';
import { extractDay } from './data.mjs';

// Prefer npm's JS entry point next to the running node binary: it avoids .cmd/shell
// quoting issues on Windows (and Node's DEP0190 warning) and behaves the same everywhere.
function npxCommand() {
  const binDir = path.dirname(process.execPath);
  const candidates = [
    path.join(binDir, 'node_modules', 'npm', 'bin', 'npx-cli.js'),
    path.resolve(binDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js')
  ];
  for (const cli of candidates) {
    if (fs.existsSync(cli)) return { cmd: process.execPath, prefix: [cli], shell: false };
  }
  // Last-resort fallback when npm's JS entry point is not next to node: run npx through
  // cmd.exe directly (never shell:true). Args are validated by the callers and the CLI.
  if (process.platform === 'win32') return { cmd: process.env.ComSpec || 'cmd.exe', prefix: ['/d', '/s', '/c', 'npx.cmd'], shell: false };
  return { cmd: 'npx', prefix: [], shell: false };
}

function parseJsonLoose(text) {
  const s = String(text || '');
  const i = s.indexOf('{'); const j = s.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; }
}

export function runCcusage(args, opts = {}) {
  const np = npxCommand();
  const env = { ...process.env, DO_NOT_TRACK: '1', NO_COLOR: '1', FORCE_COLOR: '0', ...(opts.env || {}) };
  const res = spawnSync(np.cmd, [...np.prefix, '--yes', `ccusage@${CCUSAGE_VERSION}`, ...args], {
    encoding: 'utf8', timeout: opts.timeout || 180000, maxBuffer: 128 * 1024 * 1024, env,
    cwd: opts.cwd || undefined, shell: np.shell, windowsHide: true
  });
  if (res.error) return { ok: false, error: res.error.message };
  const data = parseJsonLoose(res.stdout);
  if (!data) return { ok: false, error: (String(res.stderr || '').trim().split('\n').pop() || `ccusage exit ${res.status}`).slice(0, 300) };
  return { ok: true, data, status: res.status };
}

const SAFE_SOURCE = /^[a-z0-9][a-z0-9_-]*$/;
export function assertSafeSource(source) {
  if (!SAFE_SOURCE.test(String(source))) throw new Error(`Invalid ccusage source name: ${JSON.stringify(source)}`);
}

export function fetchDaily(source, { year, timezone, timeout } = {}) {
  assertSafeSource(source);
  const args = [source, 'daily', '--json', '--offline', '--timezone', timezone || 'UTC',
    '--since', `${year}-01-01`, '--until', `${year}-12-31`];
  const r = runCcusage(args, { timeout });
  if (!r.ok) return { ok: false, error: r.error };
  const daily = Array.isArray(r.data.daily) ? r.data.daily : [];
  return { ok: true, daily, totals: r.data.totals || null };
}

export function fetchSessions(source, { year, timezone, timeout } = {}) {
  assertSafeSource(source);
  const args = [source, 'session', '--json', '--offline', '--timezone', timezone || 'UTC',
    '--since', `${year}-01-01`, '--until', `${year}-12-31`];
  const r = runCcusage(args, { timeout });
  if (!r.ok) return { ok: false, error: r.error, sessions: [] };
  const sessions = Array.isArray(r.data.sessions) ? r.data.sessions : [];
  return { ok: true, sessions };
}

/**
 * Scan the local machine via ccusage for the requested sources.
 * Returns an array of { key, source, daily, sessions, sessionsKnown, error? }.
 */
export function scanLocal({ year, timezone, sources, log = () => {}, timeout, sessions = true } = {}) {
  const out = [];
  for (const source of sources) {
    assertSafeSource(source);
    log(`  · ${source} …`);
    const daily = fetchDaily(source, { year, timezone, timeout });
    if (!daily.ok) {
      log(`    skipped (${daily.error})`);
      out.push({ key: source, source, daily: [], sessions: [], sessionsKnown: false, error: daily.error });
      continue;
    }
    const days = daily.daily || [];
    const tokens = days.reduce((s, d) => s + extractDay(d).total, 0);
    if (days.length === 0) {
      log('    no local records for this year');
      out.push({ key: source, source, daily: [], sessions: [], sessionsKnown: false });
      continue;
    }
    let sess = []; let sessionsKnown = false;
    if (sessions) {
      const sres = fetchSessions(source, { year, timezone, timeout });
      if (sres.ok) { sess = sres.sessions; sessionsKnown = true; }
    }
    log(`    ${days.length} days · ${tokens.toLocaleString('en-US')} tokens${sessionsKnown ? ` · ${sess.filter(s => (Number(s.totalTokens) || 0) > 0).length} sessions` : ''}`);
    out.push({ key: source, source, daily: days, sessions: sess, sessionsKnown });
  }
  return out;
}
