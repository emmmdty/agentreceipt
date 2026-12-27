// Render a self-contained single-file HTML report from the portable schema.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function b64(file) { return fs.readFileSync(file).toString('base64'); }

export function renderHtml(data, opts = {}) {
  const assets = opts.assetsDir || path.join(ROOT, 'assets');
  const tpl = fs.readFileSync(path.join(assets, 'template.html'), 'utf8');
  const css = fs.readFileSync(path.join(assets, 'report.css'), 'utf8')
    .replace('__FONT_MANROPE__', b64(path.join(assets, 'fonts', 'manrope-variable.woff2')))
    .replace('__FONT_MONO__', b64(path.join(assets, 'fonts', 'geist-mono.woff2')));
  const js = fs.readFileSync(path.join(assets, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const year = (data.meta && data.meta.year) || new Date().getFullYear();
  const demo = data.meta && data.meta.mode === 'demo';
  let html = tpl
    .replace('/*__CSS__*/', () => css)
    .replace('/*__JS__*/', () => js)
    .replace('__REPORT_JSON__', () => json);
  // meta.year and other metadata can come from a hand-edited --input file: never interpolate raw.
  const escHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const yearText = String(year);
  const tokenB = (Number(data.totals && data.totals.tokens) / 1e9).toFixed(2);
  const agentCount = Array.isArray(data.agents) ? data.agents.length : 0;
  const description = `AgentReceipt — ${yearText} 年 AI 编程年度报告：${tokenB}B tokens，${agentCount} 个 Agent。本地生成、零上传、可复算，含分享工作室与 6 秒 Reel。`;
  html = html
    .replace(/<title>[^<]*<\/title>/, () => `<title>AgentReceipt · ${escHtml(yearText)} AI 编程年度报告${demo ? '（演示）' : ''}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${escHtml(description)}">`);
  return html;
}

export function writeReport(data, outPath, opts = {}) {
  const html = renderHtml(data, opts);
  const dir = path.dirname(path.resolve(outPath));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  return { path: path.resolve(outPath), bytes: Buffer.byteLength(html, 'utf8') };
}
