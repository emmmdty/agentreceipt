import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { renderHtml, ROOT } from '../src/render.mjs';

const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'demo-data.json'), 'utf8'));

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
