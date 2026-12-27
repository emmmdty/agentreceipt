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
});

test('CLI --input renders a custom report JSON', () => {
  const input = path.join(tmp, 'demo.json');
  const out = path.join(tmp, 'from-input.html');
  const r = spawnSync(process.execPath, [bin, '--input', input, '--no-open', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(out));
  assert.ok(fs.readFileSync(out, 'utf8').includes('AgentReceipt'));
});
