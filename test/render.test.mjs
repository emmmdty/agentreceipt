import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { renderHtml, ROOT } from '../src/render.mjs';

const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'demo-data.json'), 'utf8'));

test('built single-file shell exists and carries __REPORT_JSON__ placeholder', () => {
  const shellPath = path.join(ROOT, 'assets', 'report-shell.html');
  assert.ok(fs.existsSync(shellPath), 'assets/report-shell.html must exist (run npm run web:build)');
  const shell = fs.readFileSync(shellPath, 'utf8');
  assert.ok(shell.includes('__REPORT_JSON__'), 'shell contains __REPORT_JSON__ placeholder');
  assert.ok(shell.includes('@font-face'), 'shell embeds local WOFF2 fonts');
});

test('renderHtml produces a self-contained single-file HTML', () => {
  const html = renderHtml(demo);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.length > 100000, 'html should embed CSS, JS, fonts and data');
  assert.equal(html.includes('__REPORT_JSON__'), false);
  assert.equal(/<script[^>]+\bsrc\s*=/.test(html), false, 'no external scripts');
  assert.equal(/<link[^>]+rel=["']stylesheet["']/.test(html), false, 'no external stylesheets');
  assert.equal(/@import\s+url/.test(html), false, 'no CSS imports');
  assert.equal(/url\(\s*['"]?https?:/.test(html), false, 'no remote CSS assets');
  assert.equal(/<img[^>]+src=["']https?:/.test(html), false, 'no remote images');
  assert.ok(html.includes('AgentReceipt'));
  assert.ok(html.includes('"mode":"demo"'));
  assert.ok(html.includes('2026 AI 编程年度报告'));
  assert.ok(html.includes('@font-face'));
});

test('renderHtml supports English metadata and escapes closing script tags in data', () => {
  const local = JSON.parse(JSON.stringify(demo));
  local.meta.mode = 'local';
  local.meta.lang = 'en';
  local.agents[0].name = 'Claude </script><script>alert(1)</script>';
  const html = renderHtml(local, { assetsDir: path.join(ROOT, 'assets') });
  assert.ok(html.includes('"mode":"local"'));
  assert.ok(html.includes('<html lang="en">'));
  assert.equal(html.includes('Claude </script><script>alert(1)</script>'), false, 'embedded data must not break out of script tag');
  assert.ok(html.includes('\\u003c/script>'));
  assert.ok(html.includes('<title>AgentReceipt · 2026 AI Coding Yearbook</title>'));
  assert.equal(html.includes('property="og:image"'), false, 'local reports strip demo social OG tags');
});

test('renderHtml escapes hostile metadata from custom --input JSON', () => {
  const evil = JSON.parse(JSON.stringify(demo));
  evil.meta.title = '2026</title><script>alert(1)</script>';
  evil.meta.year = '2026</title><script>alert(1)</script>';
  const html = renderHtml(evil, { assetsDir: path.join(ROOT, 'assets') });
  assert.equal(html.includes('<script>alert(1)</script>'), false, 'no executable script injected via metadata');
  assert.equal(/<title>[^<]*<script/.test(html), false);
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.ok(title.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'title shows the escaped text');
  const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.equal(desc.includes('<script>'), false);
});
