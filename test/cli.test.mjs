import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../src/render.mjs';

const bin = path.join(ROOT, 'bin', 'agentreceipt.mjs');
const tmp = path.join(ROOT, 'test', '.tmp');
fs.mkdirSync(tmp, { recursive: true });

test('CLI --version and --help', () => {
  const v = spawnSync(process.execPath, [bin, '--version'], { encoding: 'utf8' });
  assert.equal(v.status, 0); assert.match(v.stdout.trim(), /^\d+\.\d+\.\d+$/);
  const h = spawnSync(process.execPath, [bin, '--help'], { encoding: 'utf8' });
  assert.equal(h.status, 0); assert.match(h.stdout, /Usage:/); assert.match(h.stdout, /--demo/);
  assert.match(h.stdout, /--no-profile/); assert.match(h.stdout, /--include-projects/); assert.match(h.stdout, /--include-quotes/);
});

test('CLI --demo renders HTML and writes report JSON', () => {
  const outHtml = path.join(tmp, 'demo.html');
  const r = spawnSync(process.execPath, [bin, '--demo', '--no-open', '--out', outHtml], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(outHtml));
  const stat = fs.statSync(outHtml);
  assert.ok(stat.size > 200000, 'demo html size');
  const html = fs.readFileSync(outHtml, 'utf8');
  assert.ok(html.includes('2026 AI 编程年度报告'));

  const r2 = spawnSync(process.execPath, [bin, '--demo', '--json', '--out', path.join(tmp, 'demo.json')], { encoding: 'utf8' });
  assert.equal(r2.status, 0, r2.stderr);
  const data = JSON.parse(fs.readFileSync(path.join(tmp, 'demo.json'), 'utf8'));
  assert.equal(data.totals.tokens, 68420000000);
  assert.equal(data.agents.length, 6);
  assert.equal(data.first_use.day_number, 356);
  assert.equal(data.meta.mode, 'demo');
});

test('CLI rejects invalid --year and --timezone before scanning', () => {
  const y = spawnSync(process.execPath, [bin, '--year', 'abc', '--no-open'], { encoding: 'utf8' });
  assert.equal(y.status, 2); assert.match(y.stderr, /Invalid --year/);
  const y0 = spawnSync(process.execPath, [bin, '--year', '0999', '--no-open'], { encoding: 'utf8' });
  assert.equal(y0.status, 2); assert.match(y0.stderr, /Invalid --year/);
  const yf = spawnSync(process.execPath, [bin, '--year', '2099', '--no-open'], { encoding: 'utf8' });
  assert.equal(yf.status, 2); assert.match(yf.stderr, /has not started yet/);
  const t = spawnSync(process.execPath, [bin, '--timezone', 'Mars/Olympus', '--no-open'], { encoding: 'utf8' });
  assert.equal(t.status, 2); assert.match(t.stderr, /Invalid --timezone/);
  const u = spawnSync(process.execPath, [bin, '--bogus-flag'], { encoding: 'utf8' });
  assert.equal(u.status, 2); assert.match(u.stderr, /Unknown option/);
  const mv = spawnSync(process.execPath, [bin, '--out'], { encoding: 'utf8' });
  assert.equal(mv.status, 2); assert.match(mv.stderr, /Missing value for --out/);
  const src = spawnSync(process.execPath, [bin, '--source', 'claude & echo pwn', '--no-open'], { encoding: 'utf8' });
  assert.equal(src.status, 2); assert.match(src.stderr, /Invalid --source/);
  const dy = spawnSync(process.execPath, [bin, '--demo', '--year', 'bogus', '--no-open'], { encoding: 'utf8' });
  assert.equal(dy.status, 2); assert.match(dy.stderr, /Invalid --year/);
  const dt = spawnSync(process.execPath, [bin, '--demo', '--timezone', 'Not/AZone', '--no-open'], { encoding: 'utf8' });
  assert.equal(dt.status, 2); assert.match(dt.stderr, /Invalid --timezone/);
  const ni = spawnSync(process.execPath, [bin, '--input', path.join(tmp, 'does-not-exist.json'), '--no-open'], { encoding: 'utf8' });
  assert.equal(ni.status, 1); assert.match(ni.stderr, /Input file not found/);
  const br = spawnSync(process.execPath, [bin, '--range', '999d', '--no-open'], { encoding: 'utf8' });
  assert.equal(br.status, 2); assert.match(br.stderr, /Invalid --range/);
  const bs = spawnSync(process.execPath, [bin, '--since', '2026-12-31', '--until', '2026-01-01', '--no-open'], { encoding: 'utf8' });
  assert.equal(bs.status, 2); assert.match(bs.stderr, /Invalid date range/);
  const bl = spawnSync(process.execPath, [bin, '--lang', 'jp', '--no-open'], { encoding: 'utf8' });
  assert.equal(bl.status, 2); assert.match(bl.stderr, /Invalid --lang/);
  const bst = spawnSync(process.execPath, [bin, '--style', 'neon-glow', '--no-open'], { encoding: 'utf8' });
  assert.equal(bst.status, 2); assert.match(bst.stderr, /Invalid --style/);
  const bp = spawnSync(process.execPath, [bin, '--paid', '-50', '--no-open'], { encoding: 'utf8' });
  assert.equal(bp.status, 2); assert.match(bp.stderr, /Invalid --paid/);
  const cf = spawnSync(process.execPath, [bin, '--year', '2026', '--range', '30d', '--no-open'], { encoding: 'utf8' });
  assert.equal(cf.status, 2); assert.match(cf.stderr, /Conflicting time window/);
});

test('CLI presentation overrides (--lang, --style, --handle, --paid) apply cleanly to --demo', () => {
  const out = path.join(tmp, 'demo-en-receipt.html');
  const r = spawnSync(process.execPath, [bin, '--demo', '--lang', 'en', '--style', 'receipt', '--handle', '@alex', '--paid', '240', '--no-open', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const html = fs.readFileSync(out, 'utf8');
  assert.ok(html.includes('<html lang="en">'));
  assert.ok(html.includes('"style":"receipt"'));
  assert.ok(html.includes('"handle":"@alex"'));
  assert.ok(html.includes('"paid":240'));
});

test('CLI --input renders a custom report JSON (including minimal JSON without first_use)', () => {
  const input = path.join(tmp, 'demo.json');
  const out = path.join(tmp, 'from-input.html');
  const r = spawnSync(process.execPath, [bin, '--input', input, '--no-open', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(out));
  assert.ok(fs.readFileSync(out, 'utf8').includes('AgentReceipt'));

  const minimalPath = path.join(tmp, 'minimal-nofirst.json');
  fs.writeFileSync(minimalPath, JSON.stringify({
    meta: { year: 2026, mode: 'local' },
    totals: { tokens: 12345, cost: 1.5, active_days: 3, cache_share: 50 },
    agents: [{ key: 'claude', name: 'Claude Code', tokens: 12345, cost: 1.5, share_tokens: 100, active_days: 3 }],
    models: [], families: [], daily: [{ date: '2026-06-01', tokens: 12345, cost: 1.5 }]
  }));
  const outMin = path.join(tmp, 'from-minimal-nofirst.html');
  const r2 = spawnSync(process.execPath, [bin, '--input', minimalPath, '--no-open', '--out', outMin], { encoding: 'utf8' });
  assert.equal(r2.status, 0, r2.stderr);
  assert.ok(fs.existsSync(outMin));
});

test('CLI deduplicates --source list and accepts --no-profile / --include-projects / --include-quotes with --demo', () => {
  const out = path.join(tmp, 'demo-flags.json');
  const r = spawnSync(process.execPath, [bin, '--demo', '--no-profile', '--include-projects', '--include-quotes', '--source', 'claude,claude,codex', '--json', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const data = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(data.meta.mode, 'demo');
});
