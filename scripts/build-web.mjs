// Build the React + Tailwind + OSS single-file HTML shell into assets/report-shell.html
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const r = spawnSync(process.execPath, [viteBin, 'build', '--config', path.join(ROOT, 'web', 'vite.config.js')], {
  cwd: ROOT, stdio: 'inherit'
});
if (r.status !== 0) process.exit(r.status || 1);

const src = path.join(ROOT, 'web', 'dist', 'index.html');
const dst = path.join(ROOT, 'assets', 'report-shell.html');
const html = fs.readFileSync(src, 'utf8');
if (!html.includes('__REPORT_JSON__')) {
  console.error('Error: built report-shell.html is missing __REPORT_JSON__ placeholder');
  process.exit(1);
}
fs.writeFileSync(dst, html, 'utf8');
console.log(`Built assets/report-shell.html (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
