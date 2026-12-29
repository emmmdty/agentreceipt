// Read-only adapter around ccusage (https://github.com/ccusage/ccusage).
// Supports arbitrary date ranges (--since / --until) and bounded parallel scanning.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { CCUSAGE_VERSION } from './schema.mjs';
import { extractDay } from './data.mjs';
import { classifySafeError } from './signals.mjs';

// Prefer npm's JS entry point next to the running node binary: avoids .cmd/shell
// quoting issues on Windows (and Node's DEP0190 warning).
function npxCommand() {
  const binDir = path.dirname(process.execPath);
  const candidates = [
    path.join(binDir, 'node_modules', 'npm', 'bin', 'npx-cli.js'),
    path.resolve(binDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js')
  ];
  for (const cli of candidates) {
    if (fs.existsSync(cli)) return { cmd: process.execPath, prefix: [cli], shell: false };
  }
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

export function runCcusageAsync(args, opts = {}) {
  return new Promise(resolve => {
    const np = npxCommand();
    const env = { ...process.env, DO_NOT_TRACK: '1', NO_COLOR: '1', FORCE_COLOR: '0', ...(opts.env || {}) };
    const timeoutMs = opts.timeout || 180000;
    let settled = false;
    let child;
    const finish = val => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        if (child) {
          child.stdout?.removeAllListeners();
          child.stderr?.removeAllListeners();
        }
        resolve(val);
      }
    };
    try {
      child = spawn(np.cmd, [...np.prefix, '--yes', `ccusage@${CCUSAGE_VERSION}`, ...args], {
        env, cwd: opts.cwd || undefined, shell: np.shell, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (err) {
      return resolve({ ok: false, error: err && err.message ? err.message : String(err) });
    }
    const outChunks = []; const errChunks = [];
    let outLen = 0; const MAX = 128 * 1024 * 1024;
    const timer = setTimeout(() => {
      try { child.kill(); } catch { /* ignore */ }
      finish({ ok: false, error: `timeout after ${Math.round(timeoutMs / 1000)}s` });
    }, timeoutMs);
    child.stdout.on('data', chunk => {
      if (settled) return;
      outLen += chunk.length;
      if (outLen > MAX) {
        try { child.kill(); } catch { /* ignore */ }
        return finish({ ok: false, error: 'ccusage output exceeded 128MB limit' });
      }
      outChunks.push(chunk);
    });
    child.stderr.on('data', chunk => { if (!settled && errChunks.length < 32) errChunks.push(chunk); });
    child.on('error', err => finish({ ok: false, error: err.message }));
    child.on('close', code => {
      const stdout = Buffer.concat(outChunks).toString('utf8');
      const stderr = Buffer.concat(errChunks).toString('utf8');
      const data = parseJsonLoose(stdout);
      if (!data) {
        const msg = (stderr.trim().split('\n').pop() || `ccusage exit ${code}`).slice(0, 300);
        return finish({ ok: false, error: msg });
      }
      finish({ ok: true, data, status: code });
    });
  });
}

const SAFE_SOURCE = /^[a-z0-9][a-z0-9_-]*$/;
export function assertSafeSource(source) {
  if (!SAFE_SOURCE.test(String(source))) throw new Error(`Invalid ccusage source name: ${JSON.stringify(source)}`);
}

function buildRangeArgs(source, kind, { since, until, year, timezone } = {}) {
  assertSafeSource(source);
  const args = [source, kind, '--json', '--offline', '--timezone', timezone || 'UTC'];
  const s = since !== undefined ? since : (year != null ? `${year}-01-01` : null);
  const u = until !== undefined ? until : (year != null ? `${year}-12-31` : null);
  if (s) args.push('--since', s);
  if (u) args.push('--until', u);
  return args;
}

export function fetchDaily(source, opts = {}) {
  const r = runCcusage(buildRangeArgs(source, 'daily', opts), { timeout: opts.timeout });
  if (!r.ok) return { ok: false, error: r.error };
  const daily = Array.isArray(r.data.daily) ? r.data.daily : [];
  return { ok: true, daily, totals: r.data.totals || null };
}

export function fetchSessions(source, opts = {}) {
  const r = runCcusage(buildRangeArgs(source, 'session', opts), { timeout: opts.timeout });
  if (!r.ok) return { ok: false, error: r.error, sessions: [] };
  const sessions = Array.isArray(r.data.sessions) ? r.data.sessions : [];
  return { ok: true, sessions };
}

async function scanOneSource(source, { since, until, year, timezone, timeout, sessions, log }) {
  try {
    assertSafeSource(source);
    const dailyRes = await runCcusageAsync(buildRangeArgs(source, 'daily', { since, until, year, timezone }), { timeout });
    if (!dailyRes.ok) {
      const safe = classifySafeError(dailyRes.error);
      log(`  · ${source}: skipped (${safe.en})`);
      return { key: source, source, daily: [], sessions: [], sessionsKnown: false, error: safe.category };
    }
    const days = Array.isArray(dailyRes.data.daily) ? dailyRes.data.daily.filter(d => d && typeof d === 'object') : [];
    const tokens = days.reduce((s, d) => s + extractDay(d).total, 0);
    if (days.length === 0) {
      log(`  · ${source}: no records in range`);
      return { key: source, source, daily: [], sessions: [], sessionsKnown: false };
    }
    let sess = []; let sessionsKnown = false;
    if (sessions) {
      const sres = await runCcusageAsync(buildRangeArgs(source, 'session', { since, until, year, timezone }), { timeout });
      if (sres.ok) { sess = Array.isArray(sres.data.sessions) ? sres.data.sessions : []; sessionsKnown = true; }
      else { log(`  · ${source}: sessions skipped (${classifySafeError(sres.error).en})`); }
    }
    log(`  ✓ ${source}: ${days.length}d · ${tokens.toLocaleString('en-US')} tokens${sessionsKnown ? ` · ${sess.filter(s => (Number(s && s.totalTokens) || 0) > 0).length} sessions` : ''}`);
    return { key: source, source, daily: days, sessions: sess, sessionsKnown };
  } catch (err) {
    const safe = classifySafeError(err);
    log(`  · ${source}: skipped (${safe.en})`);
    return { key: source, source, daily: [], sessions: [], sessionsKnown: false, error: safe.category };
  }
}

/**
 * Scan the local machine via ccusage in bounded parallel workers.
 * Preserves input source ordering in the returned array.
 */
export async function scanLocal({ year, since, until, timezone, sources, log = () => {}, timeout, sessions = true, concurrency = 4 } = {}) {
  const list = [...new Set(Array.isArray(sources) ? sources : [])];
  for (const s of list) assertSafeSource(s);
  const results = new Array(list.length);
  let cursor = 0;
  const limit = Math.max(1, Math.min(concurrency, list.length || 1));
  async function worker() {
    while (cursor < list.length) {
      const idx = cursor++;
      results[idx] = await scanOneSource(list[idx], { since, until, year, timezone, timeout, sessions, log });
    }
  }
  await Promise.all(Array.from({ length: limit }, () => worker()));
  return results;
}
