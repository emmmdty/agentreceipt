// Render a self-contained single-file HTML report from the portable schema.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const escHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtTokMeta(n) {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(Math.round(n));
}

export function renderHtml(data, opts = {}) {
  const assets = opts.assetsDir || path.join(ROOT, 'assets');
  const shellPath = path.join(assets, 'report-shell.html');
  let html = fs.readFileSync(shellPath, 'utf8');

  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  html = html.replace('__REPORT_JSON__', () => json);

  const meta = data.meta || {};
  const year = meta.year || new Date().getFullYear();
  const demo = meta.mode === 'demo';
  const lang = meta.lang === 'en' ? 'en' : 'zh';
  const periodLabel = meta.period
    ? (lang === 'en' ? (meta.period.label_en || `${year}`) : (meta.period.label_zh || `${year} 年度`))
    : (lang === 'en' ? `${year}` : `${year} 年度`);
  const tokenText = fmtTokMeta(data.totals && data.totals.tokens);
  const agentCount = Array.isArray(data.agents) ? data.agents.length : 0;

  const title = lang === 'en'
    ? `AgentReceipt · ${meta.title_en || `${year} AI Coding Receipt`}${demo ? ' (Demo)' : ''}`
    : `AgentReceipt · ${meta.title || `${year} AI 编程年度报告`}${demo ? '（演示）' : ''}`;
  const description = lang === 'en'
    ? `AgentReceipt — ${periodLabel}: ${tokenText} tokens across ${agentCount} coding agents. Local-first, verifiable, multi-style share studio.`
    : `AgentReceipt — ${periodLabel} AI 编程报告：${tokenText} tokens，${agentCount} 个 Agent。本地离线生成、多风格分享工作室。`;

  html = html
    .replace(/<html lang="[^"]*">/, () => `<html lang="${lang === 'en' ? 'en' : 'zh-CN'}">`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escHtml(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, () => `<meta name="description" content="${escHtml(description)}" />`);

  if (demo) {
    html = html
      .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, () => `<meta property="og:title" content="${escHtml(title)}" />`)
      .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, () => `<meta property="og:description" content="${escHtml(description)}" />`)
      .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/, () => `<meta name="twitter:title" content="${escHtml(title)}" />`)
      .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/, () => `<meta name="twitter:description" content="${escHtml(description)}" />`);
  } else {
    html = html.replace(/\s*<!-- DEMO_SOCIAL_META_START -->[\s\S]*?<!-- DEMO_SOCIAL_META_END -->/, '');
  }

  return html;
}

export function writeReport(data, outPath, opts = {}) {
  const html = renderHtml(data, opts);
  const dir = path.dirname(path.resolve(outPath));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  return { path: path.resolve(outPath), bytes: Buffer.byteLength(html, 'utf8') };
}
