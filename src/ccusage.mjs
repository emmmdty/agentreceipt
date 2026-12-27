// Read-only adapter around ccusage (https://github.com/ccusage/ccusage).
// All local parsing is delegated to ccusage; this module normalizes its JSON.
import { spawnSync } from 'node:child_process';
import { CCUSAGE_VERSION } from './schema.mjs';
import { extractDay } from './data.mjs';

function parseJsonLoose(text) {
  const s = String(text || '');
  const i = s.indexOf('{'); const j = s.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; }
}

export function runCcusage(args, opts = {}) {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const env = { ...process.env, DO_NOT_TRACK: '1', NO_COLOR: '1', FORCE_COLOR: '0', ...(opts.env || {}) };
  const res = spawnSync(npx, ['--yes', `ccusage@${CCUSAGE_VERSION}`, ...args], {
    encoding: 'utf8', timeout: opts.timeout || 180000, maxBuffer: 128 * 1024 * 1024, env,
    cwd: opts.cwd || undefined, shell: process.platform === 'win32'
  });
  if (res.error) return { ok: false, error: res.error.message };
  const data = parseJsonLoose(res.stdout);
  if (!data) return { ok: false, error: (String(res.stderr || '').trim().split('\n').pop() || `ccusage exit ${res.status}`).slice(0, 300) };
  return { ok: true, data, status: res.status };
}

export function fetchDaily(source, { year, timezone, timeout } = {}) {
  const args = [source, 'daily', '--json', '--offline', '--timezone', timezone || 'UTC',
    '--since', `${year}-01-01`, '--until', `${year}-12-31`];
  const r = runCcusage(args, { timeout });
  if (!r.ok) return { ok: false, error: r.error };
  const daily = Array.isArray(r.data.daily) ? r.data.daily : [];
  return { ok: true, daily, totals: r.data.totals || null };
}

export function fetchSessions(source, { year, timezone, timeout } = {}) {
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
