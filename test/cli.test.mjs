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

test('CLI --input renders a custom report JSON', () => {
  const input = path.join(tmp, 'demo.json');
  const out = path.join(tmp, 'from-input.html');
  const r = spawnSync(process.execPath, [bin, '--input', input, '--no-open', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(out));
  assert.ok(fs.readFileSync(out, 'utf8').includes('AgentReceipt'));
});
