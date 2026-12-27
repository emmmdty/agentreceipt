import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { renderHtml, ROOT } from '../src/render.mjs';

const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'demo-data.json'), 'utf8'));

test('browser bundle (assets/app.js) parses cleanly', () => {
  for (const f of ['app.js']) {
    const r = spawnSync(process.execPath, ['--check', path.join(ROOT, 'assets', f)], { encoding: 'utf8' });
    assert.equal(r.status, 0, `assets/${f} has a syntax error:\n${r.stderr}`);
  }
  // The template must contain every placeholder the renderer replaces.
  const tpl = fs.readFileSync(path.join(ROOT, 'assets', 'template.html'), 'utf8');
  for (const ph of ['/*__CSS__*/', '/*__JS__*/', '__REPORT_JSON__']) assert.ok(tpl.includes(ph), `template placeholder ${ph}`);
});

test('renderHtml produces a self-contained single-file HTML', () => {
  const html = renderHtml(demo);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.length > 100000, 'html should embed CSS, JS, fonts and data');
  assert.equal(html.includes('__REPORT_JSON__'), false);
  assert.equal(html.includes('/*__CSS__*/'), false);
  assert.equal(html.includes('/*__JS__*/'), false);
  assert.equal(/<script[^>]+\bsrc\s*=/.test(html), false, 'no external scripts');
  assert.equal(/<link[^>]+rel=["']stylesheet["']/.test(html), false, 'no external stylesheets');
  assert.equal(/@import\s+url/.test(html), false, 'no CSS imports');
  assert.equal(/url\(\s*['"]?https?:/.test(html), false, 'no remote CSS assets');
  assert.equal(/<img[^>]+src=["']https?:/.test(html), false, 'no remote images');
  assert.ok(html.includes('AgentReceipt'));
  assert.ok(html.includes('"mode":"demo"'));
  assert.ok(html.includes('2026 AI 编程年度报告'));
  assert.ok(html.includes('@font-face'));
  assert.ok(html.includes('window.AgentReceipt'));
});

test('renderHtml works for local mode and escapes closing script tags in data', () => {
  const local = JSON.parse(JSON.stringify(demo));
  local.meta.mode = 'local';
  local.agents[0].name = 'Claude </script><script>alert(1)</script>';
  const html = renderHtml(local, { assetsDir: path.join(ROOT, 'assets') });
  assert.ok(html.includes('"mode":"local"'));
  assert.equal(html.includes('Claude </script><script>alert(1)</script>'), false, 'embedded data must not break out of script tag');
  assert.ok(html.includes('\\u003c/script>'));
  assert.ok(html.includes('<title>AgentReceipt · 2026 AI 编程年度报告</title>'));
});

test('renderHtml escapes hostile metadata from custom --input JSON', () => {
  const evil = JSON.parse(JSON.stringify(demo));
  evil.meta.year = '2026</title><script>alert(1)</script>';
  const html = renderHtml(evil, { assetsDir: path.join(ROOT, 'assets') });
  assert.equal(html.includes('<script>alert(1)</script>'), false, 'no executable script injected via meta.year');
  assert.equal(/<title>[^<]*<script/.test(html), false);
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.ok(title.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'title shows the escaped text');
  const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
  assert.ok(desc.includes('&lt;script&gt;'), 'description attribute is escaped');
  assert.equal(desc.includes('<script>'), false);
});
