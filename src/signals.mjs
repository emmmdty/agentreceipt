// Local read-only behavioral signal collector for AgentReceipt.
// Zero network calls, zero external dependencies, strict byte/line budgets, per-source isolation.
// Requires Node >= 22.12 for strict read-only node:sqlite; uses rowid/keyset pagination (no .iterate() needed).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const DEFAULT_MAX_MESSAGES_PER_SOURCE = 2500;
const DEFAULT_MAX_FILES_PER_SOURCE = 300;
const DEFAULT_MAX_WALK_ENTRIES = 200000;
const DEFAULT_MAX_BYTES_PER_SOURCE = 96 * 1024 * 1024;
const DEFAULT_MAX_LINE_BYTES = 256 * 1024;
const DEFAULT_MAX_TOOL_ROWS = 15000;
const DEFAULT_MAX_SESSIONS_PER_SOURCE = 50000;
const MAX_PARTS_PER_MSG = 64;
const SQLITE_BATCH_SIZE = 500;
const MAX_SESSION_ACTIVE_MIN = 12 * 60;
const MAX_RESERVOIR = 20000;
const MAX_TOOL_CALL_DEDUP = 200000;
const MAX_QUOTES = 5;

export function parseNodeVersion(ver = process.versions.node) {
  const m = String(ver || '0.0.0').match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return { major: 0, minor: 0, patch: 0 };
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

export function supportsStrictReadOnlySqlite(ver = process.versions.node) {
  const v = parseNodeVersion(ver);
  return v.major > 22 || (v.major === 22 && v.minor >= 12);
}

let cachedSqlite = undefined;
async function defaultLoadSqlite(nodeVersion = process.versions.node) {
  if (!supportsStrictReadOnlySqlite(nodeVersion)) return null;
  if (cachedSqlite !== undefined && nodeVersion === process.versions.node) return cachedSqlite;
  try {
    const mod = await import('node:sqlite');
    const resolved = mod && mod.DatabaseSync ? mod : null;
    if (nodeVersion === process.versions.node) cachedSqlite = resolved;
    return resolved;
  } catch {
    if (nodeVersion === process.versions.node) cachedSqlite = null;
    return null;
  }
}

/* ---------- P0-1: Controlled Error Categories (ZERO raw error strings in reports or logs) ---------- */
const SAFE_ERROR_MESSAGES = {
  log_not_found: { zh: '未找到本地日志', en: 'Local log not found' },
  permission_denied: { zh: '本地日志读取权限不足', en: 'Permission denied reading local log' },
  db_locked: { zh: '本地数据库正被占用', en: 'Local database locked' },
  timeout: { zh: '本地扫描超时', en: 'Local scan timed out' },
  parse_error: { zh: '本地日志格式异常', en: 'Malformed local log' },
  db_read_error: { zh: '本地数据库只读查询失败', en: 'Read-only database query failed' },
  io_error: { zh: '本地文件读取异常', en: 'Local file read error' },
  unavailable: { zh: '本地来源暂不可用', en: 'Local source unavailable' }
};

export function classifySafeError(err) {
  const raw = String(err && err.message ? err.message : (err || '')).toLowerCase();
  const code = String(err && err.code ? err.code : '').toUpperCase();
  let key = 'unavailable';
  if (code === 'ENOENT' || /enoent|not found|no such file/.test(raw)) key = 'log_not_found';
  else if (code === 'EACCES' || code === 'EPERM' || /eacces|eperm|permission denied|access is denied/.test(raw)) key = 'permission_denied';
  else if (/sqlite_busy|database is locked|locked/.test(raw)) key = 'db_locked';
  else if (code === 'ETIMEDOUT' || /timeout|timed out/.test(raw)) key = 'timeout';
  else if (/malformed|unexpected token|json/.test(raw)) key = 'parse_error';
  else if (/sqlite|database|bigint|safe integer|no such table|no such column|corrupt/.test(raw)) key = 'db_read_error';
  else if (/eio|eisdir|emfile|ebadf|read error/.test(raw)) key = 'io_error';
  return { category: key, ...SAFE_ERROR_MESSAGES[key] };
}

/* ---------- Privacy scrubbing & strict allowlists ---------- */
const SECRET_PATTERNS = [
  /(?:sk-|pk_|ghp_|github_pat_|AIza|xox[baprs]-|AKIA)[A-Za-z0-9_-]{10,}/g,
  /\bBearer\s+[A-Za-z0-9._-]{10,}\b/gi,
  /"(?:api[_-]?key|secret|token|password|passwd|pwd|credential|private[_-]?key|access[_-]?token|refresh[_-]?token)"\s*:\s*"[^"]{2,}"/gi,
  /(?:api[_-]?key|secret|token|password|passwd|pwd|credential|private[_-]?key)\s*[:=]\s*['"]?[^\s'",;}]{3,}['"]?/gi,
  /\b[A-Fa-f0-9]{32,}\b/g
];
const WIN_PATH_RE = /[A-Za-z]:[\\/](?:[^\r\n"'<>|*?:]+)/g;
const UNIX_PATH_RE = /(?:^|[\s"'`(,=:\u4e00-\u9fff])((?:\.\.?\/|\/[^\s"'<>|()\\]+\/)[^\s"'<>|()\\]+)/g;
const SENSITIVE_ASSIGN_RE = /\b(?:password|passwd|pwd|secret|token|api[_-]?key|credential|cookie|bearer|private[_-]?key)\b/i;
const EMBEDDED_SECRET_RE = /(?:^|[^a-z0-9])(?:sk-|pk_|ghp_|github_pat_|aiza|xox[baprs]-|akia)[a-z0-9_-]{8,}/i;
const DOTFILE_OR_EXT_RE = /(?:^|[\s"'`(])\.[A-Za-z0-9_-]{2,}\b|\b[A-Za-z0-9_-]+\.[a-z]{1,6}\b/i;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const URL_RE = /\bhttps?:\/\/[^\s"'<>]+/gi;
const IP_RE = /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b/g;

function buildUserTerms(homeDir) {
  const terms = new Set();
  try {
    const u = os.userInfo().username;
    if (u && u.length >= 3) terms.add(u.toLowerCase());
  } catch { /* ignore */ }
  const h = String(homeDir || os.homedir() || '');
  const base = path.basename(h);
  if (base && base.length >= 3 && !['root', 'home', 'user', 'users', 'tmp', 'temp'].includes(base.toLowerCase())) {
    terms.add(base.toLowerCase());
  }
  return terms;
}

export function scrubSensitiveText(text, { userTerms = new Set(), stats = null } = {}) {
  let out = String(text == null ? '' : text);
  let secrets = 0;
  let paths = 0;
  for (const re of SECRET_PATTERNS) {
    re.lastIndex = 0;
    out = out.replace(re, () => { secrets++; return '[REDACTED]'; });
  }
  URL_RE.lastIndex = 0;
  out = out.replace(URL_RE, () => { paths++; return '[URL]'; });
  EMAIL_RE.lastIndex = 0;
  out = out.replace(EMAIL_RE, () => { secrets++; return '[EMAIL]'; });
  WIN_PATH_RE.lastIndex = 0;
  out = out.replace(WIN_PATH_RE, () => { paths++; return '[PATH]'; });
  UNIX_PATH_RE.lastIndex = 0;
  out = out.replace(UNIX_PATH_RE, (m, p1) => {
    paths++;
    return m.slice(0, m.length - p1.length) + '[PATH]';
  });
  IP_RE.lastIndex = 0;
  out = out.replace(IP_RE, () => { paths++; return '[IP]'; });
  for (const term of userTerms) {
    if (term.length < 3) continue;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'gi');
    out = out.replace(re, () => { secrets++; return '[USER]'; });
  }
  if (stats) {
    stats.redacted_secrets_count += secrets;
    stats.redacted_paths_count += paths;
  }
  return { text: out, secrets, paths };
}

function isUnsafeProjectToken(candidate, userTerms) {
  if (!candidate || candidate.length < 2) return true;
  const low = candidate.toLowerCase();
  if (['users', 'home', 'desktop', 'documents', 'downloads', 'tmp', 'temp', 'root', 'workspace', 'dev', 'projects'].includes(low)) {
    return true;
  }
  for (const term of userTerms) {
    if (term.length >= 3 && low.includes(term)) return true;
  }
  if (EMBEDDED_SECRET_RE.test(candidate)) return true;
  if (/[a-f0-9]{16,}/i.test(candidate)) return true;
  if (/^[A-Za-z0-9_-]{24,}$/.test(candidate) && /\d/.test(candidate) && /[A-Z]/.test(candidate) && /[a-z]/.test(candidate)) return true;
  if (SENSITIVE_ASSIGN_RE.test(candidate)) return true;
  return false;
}

export function sanitizeProjectBasename(rawPath, userTerms = new Set()) {
  const s = String(rawPath || '').trim().replace(/[\\/]+$/, '');
  if (!s) return null;
  const parts = s.split(/[\\/]/).filter(Boolean);
  const rawBase = parts[parts.length - 1] || '';
  if (!rawBase || rawBase.length <= 1 || /^[A-Za-z]:$/.test(rawBase)) return null;
  if (isUnsafeProjectToken(rawBase, userTerms)) return null;
  const cleaned = rawBase
    .replace(/[^A-Za-z0-9\u4e00-\u9fff._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 28);
  // P1-9: Re-validate AFTER character normalization (catches repo+sk-... -> repo-sk-...)!
  if (isUnsafeProjectToken(cleaned, userTerms)) return null;
  return cleaned;
}

export function sanitizeModelName(rawModel) {
  const s = String(rawModel == null ? '' : rawModel).trim();
  if (!s) return 'unknown';
  // Reject absolute/relative file paths or embedded credentials masquerading as model names
  if (/[A-Za-z]:[\\/]/.test(s) || /^[/\\.]/.test(s) || /\\/.test(s) || EMBEDDED_SECRET_RE.test(s) || SENSITIVE_ASSIGN_RE.test(s)) {
    return 'local-custom-model';
  }
  // Allow standard provider/model forms (e.g. openai/gpt-5.6 or anthropic/claude-opus-5) with at most 1 slash
  const slashParts = s.split('/');
  if (slashParts.length > 2) return 'local-custom-model';
  if (slashParts.length === 2 && !/^[A-Za-z0-9._-]{1,32}$/.test(slashParts[0])) return 'local-custom-model';
  return s.slice(0, 80);
}

function hashProjectKey(rawPath) {
  const norm = String(rawPath || '').trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  if (!norm) return null;
  return crypto.createHash('sha256').update(norm).digest('hex').slice(0, 12);
}

/* ---------- Strict Allowlists for Tools & Slash Commands ---------- */
const ALLOWED_TOOLS_CANONICAL = new Map([
  ['bash', 'Bash'], ['exec', 'exec'], ['exec_command', 'exec_command'], ['shell', 'shell'],
  ['powershell', 'PowerShell'], ['terminal', 'terminal'], ['write_stdin', 'write_stdin'], ['run_command', 'run_command'],
  ['read', 'Read'], ['read_file', 'read_file'], ['view_file', 'view_file'], ['list_dir', 'list_dir'], ['ls', 'ls'],
  ['glob', 'Glob'], ['grep', 'Grep'], ['grep_search', 'grep_search'], ['find_by_name', 'find_by_name'], ['codesearch', 'codesearch'],
  ['edit', 'Edit'], ['edit_file', 'edit_file'], ['multi_edit', 'multi_edit'], ['write', 'Write'], ['write_file', 'write_file'],
  ['create_file', 'create_file'], ['apply_patch', 'apply_patch'], ['patch', 'patch'], ['notebookedit', 'NotebookEdit'],
  ['web_search', 'web_search'], ['websearch', 'WebSearch'], ['web_fetch', 'web_fetch'], ['webfetch', 'WebFetch'],
  ['fetch', 'fetch'], ['browser', 'browser'], ['playwright', 'playwright'],
  ['update_plan', 'update_plan'], ['todowrite', 'TodoWrite'], ['todoread', 'TodoRead'], ['todo', 'todo'],
  ['taskcreate', 'TaskCreate'], ['taskupdate', 'TaskUpdate'], ['tasklist', 'TaskList'], ['taskget', 'TaskGet'],
  ['agent', 'Agent'], ['task', 'Task'], ['spawn_agent', 'spawn_agent'], ['wait_agent', 'wait_agent'], ['wait', 'wait'],
  ['toolsearch', 'ToolSearch'], ['skill', 'skill'], ['lsp', 'lsp'], ['question', 'question']
]);

const ALLOWED_SLASH_COMMANDS = new Set([
  '/help', '/clear', '/compact', '/model', '/new', '/resume', '/exit', '/quit', '/status', '/statusline',
  '/plan', '/effort', '/permissions', '/mcp', '/plugin', '/plugins', '/login', '/logout', '/cost', '/usage',
  '/doctor', '/config', '/init', '/review', '/diff', '/commit', '/test', '/bug', '/memory', '/context',
  '/export', '/share', '/undo', '/redo', '/fork', '/branch', '/agent', '/agents', '/skills', '/hooks',
  '/rate-limit-options', '/fast', '/think', '/mode', '/theme', '/vim', '/copy', '/paste', '/rename', '/add-dir'
]);

function classifyTool(toolName) {
  const t = String(toolName || '').toLowerCase();
  if (!t) return 'other';
  if (t.startsWith('mcp__') || t === 'mcp_tool' || t.includes('mcp')) return 'mcp';
  if (/^(?:bash|exec|exec_command|shell|powershell|terminal|write_stdin|run_command|cmd)$/.test(t) || t.includes('bash') || t.includes('shell') || t.includes('exec')) return 'shell';
  if (/^(?:read|read_file|view_file|cat|open_file|list_dir|ls|glob|grep|grep_search|find_by_name|ripgrep|codesearch|toolsearch)$/.test(t) || t.includes('read') || t.includes('grep') || t.includes('glob') || t.includes('find')) return 'read_search';
  if (/^(?:edit|write|write_file|edit_file|multi_edit|apply_patch|patch|replace|create_file|notebookedit)$/.test(t) || t.includes('edit') || t.includes('write') || t.includes('patch')) return 'edit_write';
  if (/^(?:agent|task|spawn_agent|wait_agent|wait|subagent)$/.test(t) || t.includes('subagent') || t.includes('swarm')) return 'delegation';
  if (/^(?:web_search|websearch|web_fetch|webfetch|fetch|browser|playwright)$/.test(t) || t.includes('browser') || t.includes('playwright')) return 'web_browser';
  if (/^(?:update_plan|todowrite|todoread|todo|taskcreate|taskupdate|tasklist|taskget|plan|memory)$/.test(t)) return 'planning';
  return 'other';
}

export function normalizeToolForOutput(rawToolName) {
  const raw = String(rawToolName || '').trim();
  if (!raw || raw.length > 80) return null;
  const low = raw.toLowerCase();
  const canonical = ALLOWED_TOOLS_CANONICAL.get(low);
  const category = classifyTool(raw);
  if (canonical) return { name: canonical, category, custom: false };
  const safeName = category === 'mcp' ? 'mcp_tool' : `custom_${category}`;
  return { name: safeName, category, custom: true };
}

/* ---------- Behavioral & linguistic patterns ---------- */
const SIGNAL_REGEXES = {
  polite: /(?:谢谢|感谢|辛苦|麻烦你?|请帮|多谢|\bthanks?\b|\bthank\s+you\b|\bplease\b|\bappreciate\b)/i,
  directive: /(?:直接|立刻|马上|只做|不要问|按这个|实现|修复|执行|继续|开始干|开工|\bimplement\b|\bfix\b|\bcontinue\b|\bexecute\b|\bproceed\b|\bship\b)/i,
  urgency: /(?:快点|抓紧|赶紧|卡住了|太慢|怎么这么久|别废话|快些|\basap\b|\bhurry\b|\bstuck\b|\btoo\s+slow\b|\bwhy\s+so\s+long\b)/i,
  correction: /(?:不对|错了|不是让你|没让你|重新|重做|回滚|撤销|别改|搞错了|不是这样|不要改|\bwrong\b|\bnot\s+what\s+i\b|\bredo\b|\brevert\b|\brollback\b|\bundo\b|\bstop\s+changing\b)/i,
  verification: /(?:验收|测试|核验|检查|确认|复核|证据|跑一遍|单测|回归|审查|验证|\bverify\b|\btests?\b|\bcheck\b|\bconfirm\b|\baudit\b|\bvalidate\b|\breview\b|\bproof\b)/i,
  delegation: /(?:subagent|子代理|并行|派遣|交给你|自主|无人值守|自行决策|全权|分工|分头|\bsub-?agents?\b|\bparallel\b|\bdelegate\b|\bautonomous\b|\bswarm\b)/i,
  frustration: /(?:傻逼|卧槽|他妈|妈的|垃圾|智障|不行就算了|搞什么|什么鬼|白痴|废物|\bfuck(?:ing)?\b|\bshit\b|\bwtf\b|\bdamn\b|\bstupid\b|\buseless\b|\bgarbage\b)/i
};

const QUESTION_RE = /[?？]|^(?:为什么|怎么|能否|是否|能不能|可不可以|有没有|what\b|why\b|how\b|can\s+you\b|could\s+you\b|is\s+it\b|does\s+it\b|should\s+we\b)/i;
const SLASH_CMD_RE = /^(\/[a-z][a-z0-9_-]{1,24})(?:\s|$)/i;
const SYSTEM_BLOCK_RE = /<(?:system-reminder|environment_context|user_instructions|system_instruction|available-deferred-tools|local-command-[a-z-]+|command-name|command-message|command-args|task-notification|turn_aborted|instructions)[^>]*>[\s\S]*?<\/(?:system-reminder|environment_context|user_instructions|system_instruction|available-deferred-tools|local-command-[a-z-]+|command-name|command-message|command-args|task-notification|turn_aborted|instructions)>/gi;
const SYSTEM_NOISE_RE = /^(?:<system-reminder|<environment_context|<user_instructions|<system|<turn_|<local-command|<command-name|<task-notification|<available-deferred-tools|#\s*AGENTS\.md|\{\s*"type"\s*:|\[Request interrupted|This session is being continued|Base directory for this skill|Tool loaded\b)/i;

const TECH_KEYWORDS_EN = new Set([
  'agent', 'subagent', 'agents', 'claude', 'codex', 'opencode', 'gemini', 'mcp', 'skill', 'skills', 'hook', 'hooks',
  'prompt', 'token', 'tokens', 'cache', 'model', 'models', 'llm', 'rag', 'eval', 'benchmark', 'baseline',
  'api', 'cli', 'sdk', 'json', 'jsonl', 'yaml', 'sql', 'sqlite', 'postgres', 'redis', 'docker', 'k8s', 'wsl', 'linux', 'windows',
  'git', 'commit', 'branch', 'merge', 'rebase', 'diff', 'pr', 'ci', 'cd', 'github', 'workflow', 'deploy', 'release', 'build', 'bundle',
  'test', 'tests', 'pytest', 'vitest', 'playwright', 'e2e', 'lint', 'typecheck', 'debug', 'bug', 'fix', 'refactor', 'perf',
  'react', 'vue', 'nextjs', 'vite', 'tailwind', 'css', 'html', 'svg', 'canvas', 'frontend', 'backend', 'fullstack', 'ui', 'ux',
  'python', 'typescript', 'javascript', 'node', 'rust', 'golang', 'java', 'cpp', 'shell', 'powershell', 'bash', 'swift', 'kotlin',
  'gpu', 'cuda', 'train', 'training', 'dataset', 'paper', 'experiment', 'metric', 'f1', 'loss', 'embedding', 'graph', 'kg',
  'plan', 'spec', 'schema', 'audit', 'privacy', 'security', 'auth', 'oauth', 'proxy', 'sync', 'export', 'import', 'migration',
  'markdown', 'pdf', 'docx', 'pptx', 'xlsx', 'chart', 'heatmap', 'dashboard', 'report', 'card', 'poster', 'exe', 'app', 'extension', 'plugin'
]);

const TECH_KEYWORDS_ZH = [
  ['验收', 'verification'], ['测试', 'testing'], ['单测', 'testing'], ['回归', 'testing'],
  ['重构', 'engineering'], ['修复', 'debugging'], ['排障', 'debugging'], ['报错', 'debugging'], ['调试', 'debugging'],
  ['架构', 'architecture'], ['设计', 'design'], ['规划', 'planning'], ['交接', 'workflow'], ['台账', 'workflow'],
  ['无人值守', 'ai_workflow'], ['子代理', 'ai_workflow'], ['多模型', 'ai_workflow'], ['提示词', 'ai_workflow'], ['上下文', 'ai_workflow'],
  ['实验', 'ml_research'], ['训练', 'ml_research'], ['论文', 'ml_research'], ['指标', 'ml_research'], ['数据集', 'ml_research'],
  ['前端', 'frontend'], ['界面', 'frontend'], ['样式', 'frontend'], ['卡片', 'frontend'], ['导出', 'frontend'],
  ['后端', 'backend'], ['接口', 'backend'], ['数据库', 'backend'], ['脚本', 'automation'], ['自动化', 'automation'],
  ['部署', 'devops'], ['代理', 'devops'], ['环境', 'devops'], ['同步', 'devops'], ['打包', 'devops'],
  ['脱敏', 'privacy'], ['隐私', 'privacy'], ['权限', 'security'], ['审计', 'audit'],
  ['文档', 'docs'], ['报告', 'docs'], ['总结', 'docs'], ['画像', 'analytics']
];

const KEYWORD_CATEGORY_EN = {
  agent: 'ai_workflow', subagent: 'ai_workflow', agents: 'ai_workflow', mcp: 'ai_workflow', skill: 'ai_workflow', skills: 'ai_workflow', hook: 'ai_workflow', hooks: 'ai_workflow', prompt: 'ai_workflow', token: 'ai_workflow', tokens: 'ai_workflow', cache: 'ai_workflow', model: 'ai_workflow', models: 'ai_workflow', llm: 'ai_workflow', claude: 'ai_workflow', codex: 'ai_workflow', opencode: 'ai_workflow', gemini: 'ai_workflow',
  gpu: 'ml_research', cuda: 'ml_research', train: 'ml_research', training: 'ml_research', dataset: 'ml_research', paper: 'ml_research', experiment: 'ml_research', metric: 'ml_research', eval: 'ml_research', baseline: 'ml_research', benchmark: 'ml_research', embedding: 'ml_research', rag: 'ml_research',
  react: 'frontend', vue: 'frontend', nextjs: 'frontend', vite: 'frontend', tailwind: 'frontend', css: 'frontend', html: 'frontend', svg: 'frontend', canvas: 'frontend', frontend: 'frontend', ui: 'frontend', ux: 'frontend', card: 'frontend', dashboard: 'frontend',
  test: 'testing', tests: 'testing', pytest: 'testing', vitest: 'testing', playwright: 'testing', e2e: 'testing', lint: 'testing', typecheck: 'testing', audit: 'testing',
  docker: 'devops', k8s: 'devops', wsl: 'devops', linux: 'devops', windows: 'devops', ci: 'devops', cd: 'devops', deploy: 'devops', release: 'devops', proxy: 'devops', sync: 'devops',
  git: 'engineering', commit: 'engineering', branch: 'engineering', merge: 'engineering', diff: 'engineering', pr: 'engineering', debug: 'debugging', bug: 'debugging', fix: 'debugging', refactor: 'engineering'
};

const EXT_TO_LANG = {
  py: 'Python', ipynb: 'Python',
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', kts: 'Kotlin',
  c: 'C/C++', h: 'C/C++', cpp: 'C/C++', cc: 'C/C++', hpp: 'C/C++',
  cs: 'C#', rb: 'Ruby', php: 'PHP', swift: 'Swift', dart: 'Dart',
  sh: 'Shell', bash: 'Shell', zsh: 'Shell', ps1: 'PowerShell',
  html: 'HTML/CSS', css: 'HTML/CSS', scss: 'HTML/CSS', vue: 'Vue', svelte: 'Svelte',
  sql: 'SQL', md: 'Markdown', json: 'JSON/YAML', yaml: 'JSON/YAML', yml: 'JSON/YAML', toml: 'JSON/YAML'
};

const FILE_EXT_RE = /\b[A-Za-z0-9_-]+\.(py|ipynb|tsx?|mts|cts|jsx?|mjs|cjs|go|rs|java|kts?|cpp|cc|hpp|cs|rb|php|swift|dart|sh|bash|ps1|html|css|scss|vue|svelte|sql|md|json|ya?ml|toml)\b/gi;

const DOMAIN_DEFS = [
  { key: 'ai_agents', label: 'AI Agent 与工作流', label_en: 'AI Agents & Workflows', match: ['ai_workflow', 'automation'] },
  { key: 'ml_research', label: 'AI / 机器学习研究', label_en: 'ML & Research', match: ['ml_research'] },
  { key: 'frontend_ui', label: '前端与可视化界面', label_en: 'Frontend & UI', match: ['frontend', 'design'] },
  { key: 'backend_systems', label: '后端与系统工程', label_en: 'Backend & Systems', match: ['backend', 'engineering', 'architecture'] },
  { key: 'testing_qa', label: '测试验收与质量治理', label_en: 'Testing & Verification', match: ['testing', 'verification', 'audit', 'debugging'] },
  { key: 'devops_infra', label: '环境运维与跨端工具链', label_en: 'DevOps & Tooling', match: ['devops', 'security', 'privacy'] },
  { key: 'docs_analytics', label: '文档报告与数据分析', label_en: 'Docs & Analytics', match: ['docs', 'analytics', 'planning', 'workflow'] }
];

const TOOL_CATEGORY_LABELS = {
  shell: { zh: '终端执行', en: 'Shell & Exec' },
  read_search: { zh: '读取与检索', en: 'Read & Search' },
  edit_write: { zh: '代码编辑与写入', en: 'Edit & Write' },
  delegation: { zh: '子代理与编排', en: 'Subagents & Orchestration' },
  web_browser: { zh: '网页与检索', en: 'Web & Browser' },
  planning: { zh: '规划与任务管理', en: 'Planning & Tasks' },
  mcp: { zh: 'MCP 外部工具', en: 'MCP Tools' },
  other: { zh: '其他工具', en: 'Other Tools' }
};

export function inferProjectDomain(rawPath) {
  const low = String(rawPath || '').toLowerCase();
  if (!low) return null;
  if (/(?:agent|claude|codex|opencode|mcp|skill|swarm|receipt|wrapped|yearbook|llm|prompt)/.test(low)) return 'ai_agents';
  if (/(?:ml|train|gpu|paper|nlp|graph|kg|event|duee|model|dataset|eval|research|dee)/.test(low)) return 'ml_research';
  if (/(?:web|ui|frontend|react|vue|next|design|landing|poster|app|mobile|flutter)/.test(low)) return 'frontend_ui';
  if (/(?:backend|server|api|service|microservice|db|sql|redis|kafka|rpc|gateway|kernel|os)/.test(low)) return 'backend_systems';
  if (/(?:test|qa|audit|bench|verify)/.test(low)) return 'testing_qa';
  if (/(?:ops|infra|docker|k8s|sync|proxy|wsl|deploy|cli|script|tool|dotfile|config)/.test(low)) return 'devops_infra';
  if (/(?:doc|note|blog|report|wiki|book|obsidian|study|resume|interview|qiuzhao)/.test(low)) return 'docs_analytics';
  return null;
}

/* ---------- Exact Timezone Boundary & Timestamp Helpers ---------- */
function parseTimestampMs(raw) {
  if (raw == null) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw <= 0) return null;
    return raw < 1e11 ? Math.round(raw * 1000) : Math.round(raw);
  }
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{10,13}$/.test(s)) return parseTimestampMs(Number(s));
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

function makeWindowChecker({ since, until, timezone }) {
  const tz = timezone || 'UTC';
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  const toLocalIso = tsMs => {
    const p = {};
    for (const x of fmt.formatToParts(new Date(tsMs))) p[x.type] = x.value;
    return `${p.year}-${p.month}-${p.day}`;
  };
  let exactMinMs = 0;
  let exactMaxMs = Date.now() + 86400000;
  if (since) {
    let lo = Date.parse(`${since}T00:00:00Z`) - 18 * 3600000;
    let hi = Date.parse(`${since}T00:00:00Z`) + 18 * 3600000;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (toLocalIso(mid) < since) lo = mid + 1;
      else hi = mid;
    }
    exactMinMs = lo;
  }
  if (until) {
    let lo = Date.parse(`${until}T23:59:59.999Z`) - 18 * 3600000;
    let hi = Date.parse(`${until}T23:59:59.999Z`) + 18 * 3600000;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (toLocalIso(mid) > until) hi = mid - 1;
      else lo = mid;
    }
    exactMaxMs = lo;
  }

  function checkTs(tsMs) {
    if (!Number.isFinite(tsMs) || tsMs <= 0) return null;
    if (since && tsMs < exactMinMs) return null;
    if (until && tsMs > exactMaxMs) return null;
    const d = new Date(tsMs);
    if (Number.isNaN(d.getTime())) return null;
    const p = {};
    for (const x of fmt.formatToParts(d)) p[x.type] = x.value;
    const iso = `${p.year}-${p.month}-${p.day}`;
    if (since && iso < since) return null;
    if (until && iso > until) return null;
    const hour = Number(p.hour) % 24;
    const minute = Number(p.minute) % 60;
    const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
    return { iso, hour, minute, dow, hm: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
  }

  return { checkTs, exactMinMs, exactMaxMs };
}

export function cleanUserPromptText(rawText) {
  let s = String(rawText == null ? '' : rawText);
  if (!s) return '';
  SYSTEM_BLOCK_RE.lastIndex = 0;
  s = s.replace(SYSTEM_BLOCK_RE, ' ').trim();
  if (!s || SYSTEM_NOISE_RE.test(s)) return '';
  return s;
}

/* ---------- P1-1 / P1-8: Full-text SHA-256 Digest + O(1) Time-Bucketed Per-Stream Event Index ---------- */
function contentDigest(text) {
  const norm = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  return crypto.createHash('sha256').update(norm).digest('hex').slice(0, 24);
}

/**
 * O(1) indexed canonical event table with independent per-target-stream 1-to-1 matching.
 * - Full-text SHA-256 digest distinguishes same-length texts differing only at the end.
 * - Buckets are partitioned by originStream so same-stream matching skips own entries in O(1)
 *   (no O(n^2) degradation even with 40,000+ identical same-timestamp messages in one stream).
 * - Per-target-stream prefix cursors + immediate exact-match (delta === 0) break keep
 *   cross-stream identical-timestamp bursts O(n) as well.
 * - Each target stream (e.g. 'rollout:<file>' vs 'history') tracks its own consumption bit
 *   so 2 duplicate rollouts + 1 history all match the canonical event and yield count = 1.
 */
function createCanonicalEventIndex() {
  const withSid = new Map();   // `${sid}|${digest}|${bucket10s}` -> Map<originStream, { list, cursors: Map }>
  const noSid = new Map();     // `${digest}|${bucket2s}` -> Map<originStream, { list, cursors: Map }>
  const noSidOnly = new Map(); // `${digest}|${bucket2s}` -> Map<originStream, { list, cursors: Map }> (entries with !sid)
  const sidBuckets10s = new Set();
  const allBuckets2s = new Set();
  let totalEntries = 0;

  function pushToBucket(map, key, originStream, entry) {
    let byOrigin = map.get(key);
    if (!byOrigin) { byOrigin = new Map(); map.set(key, byOrigin); }
    let bucket = byOrigin.get(originStream);
    if (!bucket) { bucket = { list: [], cursors: new Map() }; byOrigin.set(originStream, bucket); }
    bucket.list.push(entry);
  }

  function add(originStream, sid, tsMs, digest) {
    if (!Number.isFinite(tsMs)) return;
    const normSid = sid || '';
    const entry = { originStream, sid: normSid, tsMs, consumedBy: new Set() };
    totalEntries++;
    if (normSid) {
      const b10 = Math.floor(tsMs / 10000);
      sidBuckets10s.add(`${normSid}|${b10}`);
      pushToBucket(withSid, `${normSid}|${digest}|${b10}`, originStream, entry);
    }
    const b2 = Math.floor(tsMs / 2000);
    allBuckets2s.add(b2);
    const k2 = `${digest}|${b2}`;
    pushToBucket(noSid, k2, originStream, entry);
    if (!normSid) pushToBucket(noSidOnly, k2, originStream, entry);
  }

  function hasPotentialTimeMatch(sid, tsMs) {
    if (totalEntries === 0 || !Number.isFinite(tsMs)) return false;
    const b2 = Math.floor(tsMs / 2000);
    for (let b = b2 - 1; b <= b2 + 1; b++) {
      if (allBuckets2s.has(b)) return true;
    }
    if (sid) {
      const b10 = Math.floor(tsMs / 10000);
      for (let b = b10 - 1; b <= b10 + 1; b++) {
        if (sidBuckets10s.has(`${sid}|${b}`)) return true;
      }
    }
    return false;
  }

  function scanOriginMap(byOrigin, targetStream, tsMs, maxDelta, state) {
    if (!byOrigin) return;
    for (const [originStream, bucket] of byOrigin) {
      if (originStream === targetStream) continue;
      const list = bucket.list;
      let cursor = bucket.cursors.get(targetStream) || 0;
      while (cursor < list.length && list[cursor].consumedBy.has(targetStream)) cursor++;
      if (cursor > 0) bucket.cursors.set(targetStream, cursor);
      for (let i = cursor; i < list.length; i++) {
        const e = list[i];
        if (e.consumedBy.has(targetStream)) continue;
        const d = Math.abs(e.tsMs - tsMs);
        if (d <= maxDelta && d < state.bestDelta) {
          state.bestDelta = d;
          state.best = e;
          state.bestBucket = bucket;
          state.bestIdx = i;
          if (d === 0) return;
        }
      }
    }
  }

  function matchAndConsume(targetStream, sid, tsMs, digest) {
    if (totalEntries === 0 || !Number.isFinite(tsMs)) return false;
    const state = { best: null, bestDelta: Infinity, bestBucket: null, bestIdx: -1 };
    if (sid) {
      const b10 = Math.floor(tsMs / 10000);
      for (let b = b10 - 1; b <= b10 + 1 && state.bestDelta > 0; b++) {
        scanOriginMap(withSid.get(`${sid}|${digest}|${b}`), targetStream, tsMs, 10000, state);
      }
      if (state.bestDelta > 0) {
        // Also check entries recorded WITHOUT a sessionId within tight 2s window
        const b2 = Math.floor(tsMs / 2000);
        for (let b = b2 - 1; b <= b2 + 1 && state.bestDelta > 0; b++) {
          scanOriginMap(noSidOnly.get(`${digest}|${b}`), targetStream, tsMs, 2000, state);
        }
      }
    } else {
      // Missing sessionId on target: match ANY canonical entry within tight 2s window!
      const b2 = Math.floor(tsMs / 2000);
      for (let b = b2 - 1; b <= b2 + 1 && state.bestDelta > 0; b++) {
        scanOriginMap(noSid.get(`${digest}|${b}`), targetStream, tsMs, 2000, state);
      }
    }
    if (state.best) {
      state.best.consumedBy.add(targetStream);
      if (state.bestBucket) {
        const cur = state.bestBucket.cursors.get(targetStream) || 0;
        if (state.bestIdx === cur) state.bestBucket.cursors.set(targetStream, cur + 1);
      }
      return true;
    }
    return false;
  }

  return { add, matchAndConsume, hasPotentialTimeMatch };
}

/* ---------- Isolated Accumulator ---------- */
function createAccumulator({ includeProjects, includeQuotes, userTerms, sourceKey = '' }) {
  return {
    sourceKey,
    includeProjects: Boolean(includeProjects),
    includeQuotes: Boolean(includeQuotes),
    userTerms,
    privacy: {
      projects_mode: includeProjects ? 'sanitized_names' : 'anonymized',
      quotes_included: Boolean(includeQuotes),
      redacted_secrets_count: 0,
      redacted_paths_count: 0
    },
    hourly: Array(24).fill(0),
    weekdayHourly: Array.from({ length: 7 }, () => Array(24).fill(0)),
    hourlyEventsTotal: 0,
    latestNightMinutes: -1,
    latestNightStr: null,
    longestSessionMin: null,
    longSessionCount: 0,
    sessionDurationsSample: [],
    sessionsScannedTotal: 0,
    toolSessionIds: new Set(),
    messagesTotal: 0,
    messagesAnalyzed: 0,
    charLengthSum: 0,
    charLengthCount: 0,
    charLengthsSample: [],
    shortCount: 0,
    longSpecCount: 0,
    questionCount: 0,
    englishCount: 0,
    signalCounts: {
      polite: 0, directive: 0, urgency: 0, correction: 0, verification: 0, delegation: 0, frustration: 0
    },
    toolCallsTotal: 0,
    toolCounts: new Map(),
    toolCategoryCounts: new Map(),
    subagentsTotal: 0,
    subagentsKnown: false,
    slashCommandsTotal: 0,
    slashCounts: new Map(),
    reasoningCounts: new Map(),
    keywordCounts: new Map(),
    domainScores: new Map(),
    langCounts: new Map(),
    projects: new Map(),
    seenBasenamesLower: new Set(),
    quoteCandidates: new Map(),
    sources: []
  };
}

function mergeAccumulator(target, src) {
  target.privacy.redacted_secrets_count += src.privacy.redacted_secrets_count;
  target.privacy.redacted_paths_count += src.privacy.redacted_paths_count;
  for (let h = 0; h < 24; h++) target.hourly[h] += src.hourly[h];
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) target.weekdayHourly[d][h] += src.weekdayHourly[d][h];
  }
  target.hourlyEventsTotal += src.hourlyEventsTotal;
  if (src.latestNightMinutes > target.latestNightMinutes) {
    target.latestNightMinutes = src.latestNightMinutes;
    target.latestNightStr = src.latestNightStr;
  }
  if (src.longestSessionMin != null && (target.longestSessionMin == null || src.longestSessionMin > target.longestSessionMin)) {
    target.longestSessionMin = src.longestSessionMin;
  }
  target.longSessionCount += src.longSessionCount;
  for (const m of src.sessionDurationsSample) {
    if (target.sessionDurationsSample.length < MAX_RESERVOIR) target.sessionDurationsSample.push(m);
  }
  target.sessionsScannedTotal += src.sessionsScannedTotal;
  for (const sid of src.toolSessionIds) target.toolSessionIds.add(sid);
  target.messagesTotal += src.messagesTotal;
  target.messagesAnalyzed += src.messagesAnalyzed;
  target.charLengthSum += src.charLengthSum;
  target.charLengthCount += src.charLengthCount;
  for (const l of src.charLengthsSample) {
    if (target.charLengthsSample.length < MAX_RESERVOIR) target.charLengthsSample.push(l);
  }
  target.shortCount += src.shortCount;
  target.longSpecCount += src.longSpecCount;
  target.questionCount += src.questionCount;
  target.englishCount += src.englishCount;
  for (const k of Object.keys(target.signalCounts)) target.signalCounts[k] += src.signalCounts[k];
  target.toolCallsTotal += src.toolCallsTotal;
  for (const [k, v] of src.toolCounts) target.toolCounts.set(k, (target.toolCounts.get(k) || 0) + v);
  for (const [k, v] of src.toolCategoryCounts) target.toolCategoryCounts.set(k, (target.toolCategoryCounts.get(k) || 0) + v);
  if (src.subagentsKnown) {
    target.subagentsKnown = true;
    target.subagentsTotal += src.subagentsTotal;
  }
  target.slashCommandsTotal += src.slashCommandsTotal;
  for (const [k, v] of src.slashCounts) target.slashCounts.set(k, (target.slashCounts.get(k) || 0) + v);
  for (const [k, v] of src.reasoningCounts) target.reasoningCounts.set(k, (target.reasoningCounts.get(k) || 0) + v);
  for (const [k, v] of src.keywordCounts) target.keywordCounts.set(k, (target.keywordCounts.get(k) || 0) + v);
  for (const [k, v] of src.domainScores) target.domainScores.set(k, (target.domainScores.get(k) || 0) + v);
  for (const [k, v] of src.langCounts) target.langCounts.set(k, (target.langCounts.get(k) || 0) + v);
  for (const b of src.seenBasenamesLower) target.seenBasenamesLower.add(b);
  for (const [hash, p] of src.projects) {
    let cur = target.projects.get(hash);
    if (!cur) {
      cur = { sessions: new Set(), agents: new Set(), domain: p.domain, sanitizedName: p.sanitizedName };
      target.projects.set(hash, cur);
    }
    for (const sid of p.sessions) cur.sessions.add(sid);
    for (const a of p.agents) cur.agents.add(a);
    if (!cur.sanitizedName && p.sanitizedName) cur.sanitizedName = p.sanitizedName;
  }
  for (const [k, q] of src.quoteCandidates) {
    const prev = target.quoteCandidates.get(k) || { text: q.text, count: 0, sources: new Set() };
    prev.count += q.count;
    if (q.sources) {
      for (const s of q.sources) prev.sources.add(s);
    }
    target.quoteCandidates.set(k, prev);
  }
}

function recordTimestamp(acc, info) {
  if (!info) return;
  acc.hourly[info.hour]++;
  acc.weekdayHourly[info.dow][info.hour]++;
  acc.hourlyEventsTotal++;
  if (info.hour >= 0 && info.hour <= 4) {
    const mins = info.hour * 60 + info.minute;
    if (mins > acc.latestNightMinutes) {
      acc.latestNightMinutes = mins;
      acc.latestNightStr = info.hm;
    }
  }
}

function recordSessionDuration(acc, startMs, endMs) {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return;
  const mins = Math.round((endMs - startMs) / 60000);
  if (mins >= 1 && mins <= MAX_SESSION_ACTIVE_MIN) {
    if (acc.longestSessionMin == null || mins > acc.longestSessionMin) acc.longestSessionMin = mins;
    if (mins >= 60) acc.longSessionCount++;
    if (acc.sessionDurationsSample.length < MAX_RESERVOIR) acc.sessionDurationsSample.push(mins);
  }
}

function recordProjectSession(acc, rawPath, sourceKey, uniqueSessionId) {
  const hash = hashProjectKey(rawPath);
  if (!hash || !uniqueSessionId) return;
  const rawBase = path.basename(String(rawPath || '').replace(/[\\/]+$/, '')).toLowerCase();
  if (rawBase && rawBase.length >= 3) acc.seenBasenamesLower.add(rawBase);
  let p = acc.projects.get(hash);
  if (!p) {
    p = {
      sessions: new Set(),
      agents: new Set(),
      domain: inferProjectDomain(rawPath),
      sanitizedName: acc.includeProjects ? sanitizeProjectBasename(rawPath, acc.userTerms) : null
    };
    acc.projects.set(hash, p);
  }
  p.sessions.add(`${sourceKey}:${uniqueSessionId}`);
  if (sourceKey) p.agents.add(sourceKey);
}

function recordTool(acc, rawToolName, count = 1) {
  const norm = normalizeToolForOutput(rawToolName);
  if (!norm) return;
  acc.toolCallsTotal += count;
  acc.toolCounts.set(norm.name, (acc.toolCounts.get(norm.name) || 0) + count);
  acc.toolCategoryCounts.set(norm.category, (acc.toolCategoryCounts.get(norm.category) || 0) + count);
}

function recordSlash(acc, rawCmd, count = 1) {
  let c = String(rawCmd || '').trim().toLowerCase();
  if (!c) return;
  if (!c.startsWith('/')) c = '/' + c;
  if (!ALLOWED_SLASH_COMMANDS.has(c)) return;
  acc.slashCommandsTotal += count;
  acc.slashCounts.set(c, (acc.slashCounts.get(c) || 0) + count);
}

function recordReasoning(acc, rawEffort) {
  const e = String(rawEffort || '').trim().toLowerCase();
  if (!e || e === 'none' || e === 'null') return;
  const norm = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'minimal', 'default'].includes(e) ? e : 'other';
  acc.reasoningCounts.set(norm, (acc.reasoningCounts.get(norm) || 0) + 1);
}

function recordFileExtensionsFromText(acc, text) {
  const s = String(text || '');
  if (!s || s.length > 4096) return;
  FILE_EXT_RE.lastIndex = 0;
  let m;
  let seen = 0;
  while ((m = FILE_EXT_RE.exec(s)) !== null && seen++ < 8) {
    const ext = m[1].toLowerCase();
    const lang = EXT_TO_LANG[ext];
    if (lang) acc.langCounts.set(lang, (acc.langCounts.get(lang) || 0) + 1);
  }
}

/* ---------- P1-9: Strict high-risk quote drop (covers Unicode paths, dotfiles, extensions, secrets) ---------- */
function isSafeQuoteCandidate(rawSample, cleanSingleLine, scrubbed, userTerms) {
  if (scrubbed.secrets > 0 || scrubbed.paths > 0) return false;
  if (cleanSingleLine.length < 4 || cleanSingleLine.length > 54) return false;
  if (/^\[(?:Image|PATH|URL|REDACTED|EMAIL|USER|IP)\b/i.test(cleanSingleLine)) return false;
  if (/[`{}<>\\|=/]/.test(rawSample)) return false; // Drop ANY '/' or '\' (blocks 打开/客户/工资单, check src/工资单, etc.)
  if (SLASH_CMD_RE.test(cleanSingleLine)) return false;
  if (SIGNAL_REGEXES.frustration.test(cleanSingleLine)) return false;
  if (SENSITIVE_ASSIGN_RE.test(rawSample) || EMBEDDED_SECRET_RE.test(rawSample)) return false;
  if (DOTFILE_OR_EXT_RE.test(rawSample) && !/(?:node\.js|next\.js|vue\.js|react\.js)/i.test(rawSample)) return false;
  if (/\b[a-f0-9]{16,}\b/i.test(rawSample)) return false;
  const low = cleanSingleLine.toLowerCase();
  for (const t of userTerms) {
    if (t.length >= 3 && low.includes(t)) return false;
  }
  return true;
}

function analyzeUserMessage(acc, rawText, { analyzeText = true, trueLength = null, info = null } = {}) {
  const cleanedRaw = cleanUserPromptText(rawText);
  if (!cleanedRaw) return false;

  if (info) recordTimestamp(acc, info);
  acc.messagesTotal++;
  if (!analyzeText) return true;

  const actualLen = (trueLength != null && Number.isFinite(trueLength) && trueLength > 0)
    ? Math.max(cleanedRaw.length, Math.round(trueLength))
    : cleanedRaw.length;
  acc.messagesAnalyzed++;
  acc.charLengthSum += actualLen;
  acc.charLengthCount++;
  if (acc.charLengthsSample.length < MAX_RESERVOIR) acc.charLengthsSample.push(actualLen);
  if (actualLen <= 24) acc.shortCount++;
  if (actualLen >= 300) acc.longSpecCount++;

  const sample = cleanedRaw.slice(0, 600);
  recordFileExtensionsFromText(acc, sample);

  const scrubbed = scrubSensitiveText(sample, { userTerms: acc.userTerms, stats: acc.privacy });
  const clean = scrubbed.text;

  const slashMatch = clean.match(SLASH_CMD_RE);
  if (slashMatch) recordSlash(acc, slashMatch[1], 1);

  const asciiLetters = (sample.match(/[A-Za-z]/g) || []).length;
  const cjkChars = (sample.match(/[\u4e00-\u9fff]/g) || []).length;
  if (asciiLetters >= 8 && asciiLetters / Math.max(1, asciiLetters + cjkChars * 2) >= 0.65) {
    acc.englishCount++;
  }

  if (QUESTION_RE.test(sample)) acc.questionCount++;
  for (const [k, re] of Object.entries(SIGNAL_REGEXES)) {
    if (re.test(sample)) acc.signalCounts[k]++;
  }

  const seenKw = new Set();
  const enTokens = clean.toLowerCase().match(/\b[a-z][a-z0-9_+-]{1,20}\b/g) || [];
  for (const tok of enTokens) {
    if (TECH_KEYWORDS_EN.has(tok) && !seenKw.has(tok)) {
      seenKw.add(tok);
      acc.keywordCounts.set(tok, (acc.keywordCounts.get(tok) || 0) + 1);
      const cat = KEYWORD_CATEGORY_EN[tok];
      if (cat) acc.domainScores.set(cat, (acc.domainScores.get(cat) || 0) + 1);
    }
  }
  for (const [zhTerm, cat] of TECH_KEYWORDS_ZH) {
    if (clean.includes(zhTerm) && !seenKw.has(zhTerm)) {
      seenKw.add(zhTerm);
      acc.keywordCounts.set(zhTerm, (acc.keywordCounts.get(zhTerm) || 0) + 1);
      acc.domainScores.set(cat, (acc.domainScores.get(cat) || 0) + 1);
    }
  }

  if (acc.includeQuotes) {
    const singleLine = clean.replace(/\s+/g, ' ').trim();
    if (isSafeQuoteCandidate(sample, singleLine, scrubbed, acc.userTerms)) {
      const key = singleLine.toLowerCase();
      const prev = acc.quoteCandidates.get(key) || { text: singleLine, count: 0, sources: new Set() };
      prev.count++;
      if (acc.sourceKey) prev.sources.add(acc.sourceKey);
      acc.quoteCandidates.set(key, prev);
    }
  }
  return true;
}

/* ---------- Helper: Extract returned subagent/thread ID from tool_result / function_call_output ---------- */
function extractReturnedSubagentId(rawOutput) {
  const s = typeof rawOutput === 'string' ? rawOutput : JSON.stringify(rawOutput || '');
  if (!s || s.length > 8192) return null;
  const m = s.match(/"(?:agent_?id|thread_?id|subagent_?id|child_?thread_?id)"\s*:\s*"([A-Za-z0-9._:-]{2,80})"/i);
  if (m) return m[1];
  const m2 = s.match(/\b(?:agentId|agent_id|thread_id)\s*[:=]\s*([A-Za-z0-9._:-]{2,80})\b/);
  return m2 ? m2[1] : null;
}

/**
 * Reconcile explicit child IDs (from DB/sidechain) with spawn tool calls for a single parent.
 * - Spawns with an explicit returnedId are merged directly by exact ID into the unique Set (never collapsed via max!).
 * - Spawns without a returnedId pair 1-to-1 with unmatched existing child IDs of the SAME parent.
 */
function countReconciledSubagents(childIdSet, spawnMap /* callId -> { returnedId|null } */) {
  const explicitIds = new Set(childIdSet ? [...childIdSet] : []);
  let anonymousSpawns = 0;
  if (spawnMap) {
    for (const sp of spawnMap.values()) {
      if (sp.returnedId) explicitIds.add(sp.returnedId);
      else anonymousSpawns++;
    }
  }
  const existingChildCount = childIdSet ? childIdSet.size : 0;
  // Anonymous spawns can explain at most existingChildCount existing child transcripts; extras are additional distinct spawns
  const extraSpawns = Math.max(0, anonymousSpawns - existingChildCount);
  return explicitIds.size + extraSpawns;
}

/* ---------- Global newest-N bounded file walker ---------- */
function walkNewestFiles(dir, predicate, maxFiles = DEFAULT_MAX_FILES_PER_SOURCE, maxWalk = DEFAULT_MAX_WALK_ENTRIES) {
  const top = [];
  let totalFound = 0;
  let visited = 0;
  let walkTruncated = false;
  if (!fs.existsSync(dir)) return { files: [], truncated: false };
  const pruneLimit = Math.max(maxFiles * 4, 128);
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    let entries;
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (++visited > maxWalk) { walkTruncated = true; break; }
      const full = path.join(cur, e.name);
      if (e.isDirectory()) {
        if (!e.name.startsWith('.') || e.name === '.claude' || e.name === '.codex') stack.push(full);
      } else if (e.isFile() && predicate(full, e.name)) {
        totalFound++;
        try {
          const st = fs.statSync(full);
          top.push({ path: full, mtimeMs: st.mtimeMs, size: st.size });
          if (top.length > pruneLimit) {
            top.sort((a, b) => b.mtimeMs - a.mtimeMs || a.path.localeCompare(b.path));
            top.length = maxFiles;
          }
        } catch { /* ignore */ }
      }
    }
    if (walkTruncated) break;
  }
  top.sort((a, b) => b.mtimeMs - a.mtimeMs || a.path.localeCompare(b.path));
  const truncated = walkTruncated || totalFound > maxFiles;
  if (top.length > maxFiles) top.length = maxFiles;
  return { files: top, truncated };
}

/* ---------- Chunked UTF-8 byte-bounded JSONL reader ---------- */
async function streamJsonlLines(filePath, onObject, { maxBytes = 16 * 1024 * 1024, maxLineBytes = DEFAULT_MAX_LINE_BYTES, openFile = fs.openSync } = {}) {
  let bytesRead = 0;
  let malformed = 0;
  let budgetExceeded = false;
  let lineSkipped = false;
  let fileError = null;
  if (maxBytes <= 0) return { bytesRead: 0, malformed: 0, truncated: true, budgetExceeded: true, lineSkipped: false, error: null };

  let fd = null;
  try {
    fd = openFile(filePath, 'r');
  } catch (err) {
    return { bytesRead: 0, malformed: 0, truncated: false, budgetExceeded: false, lineSkipped: false, error: classifySafeError(err) };
  }

  const chunkSize = Math.min(64 * 1024, Math.max(4096, maxBytes));
  const buf = Buffer.allocUnsafe(chunkSize);
  let lineChunks = [];
  let lineBytes = 0;
  let skippingOversizeLine = false;

  const flushLine = () => {
    if (skippingOversizeLine) {
      lineChunks = [];
      lineBytes = 0;
      skippingOversizeLine = false;
      return;
    }
    if (lineBytes === 0) return;
    const rawBuf = lineChunks.length === 1 ? lineChunks[0] : Buffer.concat(lineChunks, lineBytes);
    lineChunks = [];
    lineBytes = 0;
    const trimmed = rawBuf.toString('utf8').trim();
    if (!trimmed || trimmed[0] !== '{') return;
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === 'object') onObject(obj);
    } catch {
      malformed++;
    }
  };

  try {
    while (bytesRead < maxBytes) {
      const toRead = Math.min(chunkSize, maxBytes - bytesRead);
      const n = fs.readSync(fd, buf, 0, toRead, null);
      if (n <= 0) break;
      bytesRead += n;
      let start = 0;
      for (let i = 0; i < n; i++) {
        if (buf[i] === 0x0a) {
          const sliceLen = i - start;
          if (!skippingOversizeLine && sliceLen > 0) {
            if (lineBytes + sliceLen > maxLineBytes) {
              skippingOversizeLine = true;
              lineSkipped = true;
              lineChunks = [];
              lineBytes = 0;
            } else {
              lineChunks.push(Buffer.from(buf.subarray(start, i)));
              lineBytes += sliceLen;
            }
          }
          flushLine();
          start = i + 1;
        }
      }
      if (start < n) {
        const remLen = n - start;
        if (!skippingOversizeLine) {
          if (lineBytes + remLen > maxLineBytes) {
            skippingOversizeLine = true;
            lineSkipped = true;
            lineChunks = [];
            lineBytes = 0;
          } else {
            lineChunks.push(Buffer.from(buf.subarray(start, n)));
            lineBytes += remLen;
          }
        }
      }
      if (bytesRead >= maxBytes) {
        try {
          const st = fs.fstatSync(fd);
          if (st.size > bytesRead) budgetExceeded = true;
        } catch { budgetExceeded = true; }
        break;
      }
    }
    if (!budgetExceeded) flushLine();
  } catch (err) {
    fileError = classifySafeError(err);
  } finally {
    try { fs.closeSync(fd); } catch { /* ignore */ }
  }
  return { bytesRead, malformed, truncated: budgetExceeded || lineSkipped, budgetExceeded, lineSkipped, error: fileError };
}

function extractTextFromClaudeContent(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const parts = [];
  for (const b of content) {
    if (!b || typeof b !== 'object') continue;
    if (b.type === 'text' && typeof b.text === 'string') parts.push(b.text);
  }
  return parts.join('\n').trim();
}

/* ---------- Per-source Scanners ---------- */

async function scanClaude({ homeDir, checkTs, exactMinMs, acc, maxMessages, maxFiles, maxBytes, openFile = fs.openSync }) {
  const root = path.join(homeDir, '.claude');
  if (!fs.existsSync(root)) {
    return { key: 'claude', name: 'Claude Code', status: 'not_found', capabilities: [], sessions_scanned: 0, messages_total: 0, messages_sampled: 0, truncated: false, note: '未发现 ~/.claude 目录', note_en: '~/.claude not found' };
  }

  let msgTotal = 0;
  let msgSampled = 0;
  let truncated = false;
  let bytesUsed = 0;
  let fileErrors = 0;
  const sessionInfoMap = new Map(); // sid -> { minTs, maxTs, cwd, hasUserMsg }
  const spawnsByParent = new Map(); // parentSid -> Map<toolUseId, { returnedId }>
  const spawnLookupByToolId = new Map(); // toolUseId -> { parentSid, entry }
  const sidechainsByParent = new Map(); // parentSid -> Set<agentId>
  const seenToolCallIds = new Set();
  const eventIndex = createCanonicalEventIndex();
  const caps = new Set();

  const ensureSess = sid => {
    let s = sessionInfoMap.get(sid);
    if (!s) { s = { minTs: Infinity, maxTs: -Infinity, cwd: null, hasUserMsg: false }; sessionInfoMap.set(sid, s); }
    return s;
  };
  const addSidechain = (parentSid, id) => {
    let set = sidechainsByParent.get(parentSid);
    if (!set) { set = new Set(); sidechainsByParent.set(parentSid, set); }
    set.add(id);
  };
  const addSpawn = (parentSid, toolId, returnedId = null) => {
    let m = spawnsByParent.get(parentSid);
    if (!m) { m = new Map(); spawnsByParent.set(parentSid, m); }
    const entry = m.get(toolId) || { returnedId };
    if (returnedId && !entry.returnedId) entry.returnedId = returnedId;
    m.set(toolId, entry);
    spawnLookupByToolId.set(toolId, { parentSid, entry });
  };

  // 1) projects/**/*.jsonl FIRST
  const projRoot = path.join(root, 'projects');
  const { files: filesToRead, truncated: walkTrunc } = walkNewestFiles(projRoot, (_, name) => name.endsWith('.jsonl'), maxFiles);
  if (walkTrunc) truncated = true;

  for (const f of filesToRead) {
    if (bytesUsed >= maxBytes) { truncated = true; break; }
    if (exactMinMs > 0 && f.mtimeMs < exactMinMs) continue;
    let fileSessionId = null;
    let fileCwd = null;
    let fileSawSidechain = false;
    let fileSidechainAgentId = null;
    let fileMinTs = Infinity;
    let fileMaxTs = -Infinity;
    let fileHasValidEvent = false;
    let fileHasTools = false;
    let fileHasUserMsg = false;
    const streamKey = `projects:${f.path}`;

    const res = await streamJsonlLines(f.path, obj => {
      const tsMs = parseTimestampMs(obj.timestamp || obj.sentAtMs);
      const info = checkTs(tsMs);
      if (!info) return;
      if (!fileSessionId && obj.sessionId) fileSessionId = String(obj.sessionId);
      if (!fileCwd && obj.cwd) fileCwd = String(obj.cwd);

      if (obj.isSidechain) {
        fileSawSidechain = true;
        if (!fileSidechainAgentId && obj.agentId) fileSidechainAgentId = String(obj.agentId);
        fileHasValidEvent = true;
        if (tsMs < fileMinTs) fileMinTs = tsMs;
        if (tsMs > fileMaxTs) fileMaxTs = tsMs;
        return;
      }

      if (obj.type === 'user' && obj.message && obj.message.role === 'user') {
        // Inspect tool_result blocks for returned subagent IDs (P1-4)
        if (Array.isArray(obj.message.content)) {
          for (const b of obj.message.content) {
            if (b && b.type === 'tool_result' && b.tool_use_id && spawnLookupByToolId.has(String(b.tool_use_id))) {
              const retId = extractReturnedSubagentId(b.content);
              if (retId) spawnLookupByToolId.get(String(b.tool_use_id)).entry.returnedId = retId;
            }
          }
        }
        const text = extractTextFromClaudeContent(obj.message.content);
        const cleaned = cleanUserPromptText(text);
        if (cleaned) {
          fileHasValidEvent = true;
          fileHasUserMsg = true;
          if (tsMs < fileMinTs) fileMinTs = tsMs;
          if (tsMs > fileMaxTs) fileMaxTs = tsMs;
          const sid = obj.sessionId ? String(obj.sessionId) : '';
          const dig = contentDigest(cleaned);
          if (!eventIndex.matchAndConsume(streamKey, sid, tsMs, dig)) {
            eventIndex.add(streamKey, sid, tsMs, dig);
            const doAnalyze = msgSampled < maxMessages;
            if (analyzeUserMessage(acc, cleaned, { analyzeText: doAnalyze, info })) {
              msgTotal++;
              if (doAnalyze) msgSampled++;
              caps.add('messages');
              caps.add('timestamps');
            }
          }
        }
      } else if (obj.type === 'assistant' && obj.message && Array.isArray(obj.message.content)) {
        for (const blk of obj.message.content) {
          if (blk && blk.type === 'tool_use' && blk.name) {
            fileHasValidEvent = true;
            fileHasTools = true;
            if (tsMs < fileMinTs) fileMinTs = tsMs;
            if (tsMs > fileMaxTs) fileMaxTs = tsMs;
            const callId = blk.id ? String(blk.id) : null;
            if (callId && seenToolCallIds.has(callId)) continue;
            if (callId && seenToolCallIds.size < MAX_TOOL_CALL_DEDUP) seenToolCallIds.add(callId);
            recordTool(acc, blk.name, 1);
            caps.add('tools');
            if (/^(?:Agent|Task|Subagent)$/i.test(String(blk.name))) {
              const parentSid = obj.sessionId ? String(obj.sessionId) : (fileSessionId || path.basename(f.path));
              const tid = callId || `${path.basename(f.path)}:${tsMs}`;
              addSpawn(parentSid, tid, null);
              caps.add('subagents');
            }
            if (blk.input && typeof blk.input === 'object') {
              const p = blk.input.file_path || blk.input.path || blk.input.command || '';
              if (typeof p === 'string') recordFileExtensionsFromText(acc, p.slice(0, 200));
            }
          }
        }
      }
    }, { maxBytes: Math.min(16 * 1024 * 1024, maxBytes - bytesUsed), openFile });

    bytesUsed += res.bytesRead;
    if (res.truncated) truncated = true;
    if (res.error) { fileErrors++; truncated = true; }

    if (fileHasValidEvent) {
      const sid = fileSessionId || path.basename(f.path);
      if (fileSawSidechain) {
        addSidechain(sid, fileSidechainAgentId || path.basename(f.path));
        caps.add('subagents');
      } else {
        const s = ensureSess(sid);
        if (fileMinTs < s.minTs) s.minTs = fileMinTs;
        if (fileMaxTs > s.maxTs) s.maxTs = fileMaxTs;
        if (!s.cwd && fileCwd) s.cwd = fileCwd;
        if (fileHasUserMsg) s.hasUserMsg = true;
        if (fileHasTools) acc.toolSessionIds.add(`claude:${sid}`);
      }
    }
  }

  // 2) history.jsonl (P1-1: do NOT fabricate fake sessionId when missing so 2s timestamp match works!)
  const histPath = path.join(root, 'history.jsonl');
  if (fs.existsSync(histPath)) {
    if (bytesUsed >= maxBytes) {
      truncated = true;
    } else {
      const res = await streamJsonlLines(histPath, obj => {
        const tsMs = parseTimestampMs(obj.timestamp);
        const info = checkTs(tsMs);
        if (!info) return;
        const text = typeof obj.display === 'string' ? obj.display : '';
        const cleaned = cleanUserPromptText(text);
        if (!cleaned) return;
        const realSid = obj.sessionId ? String(obj.sessionId) : '';
        const dig = contentDigest(cleaned);
        const projSid = realSid || `hist:${info.iso}`;
        if (obj.project) { recordProjectSession(acc, obj.project, 'claude', projSid); caps.add('projects'); }
        if (!eventIndex.matchAndConsume('history', realSid, tsMs, dig)) {
          const doAnalyze = msgSampled < maxMessages;
          if (analyzeUserMessage(acc, cleaned, { analyzeText: doAnalyze, info })) {
            msgTotal++;
            if (doAnalyze) msgSampled++;
            caps.add('messages');
            caps.add('timestamps');
            if (realSid && sessionInfoMap.has(realSid)) sessionInfoMap.get(realSid).hasUserMsg = true;
          }
        }
      }, { maxBytes: maxBytes - bytesUsed, openFile });
      bytesUsed += res.bytesRead;
      if (res.truncated) truncated = true;
      if (res.error) { fileErrors++; truncated = true; }
    }
  }

  // Finalize unique sessions & reconcile subagents by real IDs per parent
  for (const [sid, s] of sessionInfoMap) {
    acc.sessionsScannedTotal++;
    caps.add('sessions');
    if (s.cwd) { recordProjectSession(acc, s.cwd, 'claude', sid); caps.add('projects'); }
    if (Number.isFinite(s.minTs) && Number.isFinite(s.maxTs) && s.maxTs > s.minTs) {
      recordSessionDuration(acc, s.minTs, s.maxTs);
    }
    if (!s.hasUserMsg && Number.isFinite(s.minTs)) {
      const info = checkTs(s.minTs);
      if (info) { recordTimestamp(acc, info); caps.add('timestamps'); }
    }
  }
  const allParents = new Set([...spawnsByParent.keys(), ...sidechainsByParent.keys()]);
  if (allParents.size > 0) {
    acc.subagentsKnown = true;
    for (const p of allParents) {
      acc.subagentsTotal += countReconciledSubagents(sidechainsByParent.get(p), spawnsByParent.get(p));
    }
  }

  const sessionsScanned = sessionInfoMap.size;
  if (acc.slashCommandsTotal > 0) caps.add('slash_commands');
  const hasAny = sessionsScanned > 0 || msgTotal > 0 || acc.toolCallsTotal > 0;
  const status = !hasAny
    ? (fileErrors > 0 ? 'unavailable' : 'not_found')
    : (truncated || msgTotal > msgSampled ? 'sampled' : 'scanned');
  const errZh = fileErrors > 0 ? ` · ${fileErrors} 个文件读取受限已跳过` : '';
  const errEn = fileErrors > 0 ? ` · ${fileErrors} unreadable files skipped` : '';
  return {
    key: 'claude',
    name: 'Claude Code',
    status,
    capabilities: [...caps],
    sessions_scanned: sessionsScanned,
    messages_total: msgTotal,
    messages_sampled: msgSampled,
    truncated,
    note: status === 'not_found'
      ? '当前窗口内未找到 Claude Code 行为记录'
      : (status === 'unavailable'
        ? `Claude Code 日志读取受限（${fileErrors} 个文件不可读）`
        : `扫描 ${sessionsScanned} 个会话、${msgSampled}/${msgTotal} 条用户消息${truncated && fileErrors === 0 ? '（已按字节/文件上限截断）' : ''}${errZh}`),
    note_en: status === 'not_found'
      ? 'No Claude Code behavioral records in window'
      : (status === 'unavailable'
        ? `Claude Code logs unreadable (${fileErrors} file errors)`
        : `Scanned ${sessionsScanned} sessions, ${msgSampled}/${msgTotal} user prompts${truncated && fileErrors === 0 ? ' (capped by budget)' : ''}${errEn}`)
  };
}

async function scanCodex({ homeDir, checkTs, exactMinMs, acc, sqliteMod, maxMessages, maxFiles, maxBytes, openFile = fs.openSync }) {
  const root = path.join(homeDir, '.codex');
  if (!fs.existsSync(root)) {
    return { key: 'codex', name: 'Codex', status: 'not_found', capabilities: [], sessions_scanned: 0, messages_total: 0, messages_sampled: 0, truncated: false, note: '未发现 ~/.codex 目录', note_en: '~/.codex not found' };
  }

  let msgTotal = 0;
  let msgSampled = 0;
  let truncated = false;
  let bytesUsed = 0;
  let fileErrors = 0;
  const caps = new Set();
  const seenThreadIds = new Set();
  const threadEffortRecorded = new Set();
  const sqliteChildrenByParent = new Map(); // parentId -> Set<childId>
  const rolloutSpawnsByParent = new Map();  // parentId -> Map<callId, { returnedId }>
  const spawnLookupByCallId = new Map();    // callId -> { parentId, entry }
  const seenToolCallIds = new Set();
  const rolloutSessions = new Map();        // sid -> { minTs, maxTs, cwd, effort }
  const sessionsWithUserMsg = new Set();
  const eventIndex = createCanonicalEventIndex();
  let sqliteNoteZh = '';
  let sqliteNoteEn = '';

  const addSqliteChild = (parentId, childId) => {
    let set = sqliteChildrenByParent.get(parentId);
    if (!set) { set = new Set(); sqliteChildrenByParent.set(parentId, set); }
    set.add(childId);
  };
  const addRolloutSpawn = (parentId, callId, returnedId = null) => {
    let m = rolloutSpawnsByParent.get(parentId);
    if (!m) { m = new Map(); rolloutSpawnsByParent.set(parentId, m); }
    const entry = m.get(callId) || { returnedId };
    if (returnedId && !entry.returnedId) entry.returnedId = returnedId;
    m.set(callId, entry);
    spawnLookupByCallId.set(callId, { parentId, entry });
  };

  // 1) state_5.sqlite (atomic buffer + rollback on mid-pagination failure)
  const statePath = path.join(root, 'state_5.sqlite');
  if (fs.existsSync(statePath)) {
    if (sqliteMod) {
      let db = null;
      const bufferedThreads = [];
      let dbTruncated = false;
      try {
        db = new sqliteMod.DatabaseSync(statePath, { readOnly: true });
        const cols = new Set(db.prepare('PRAGMA table_info(threads)').all().map(c => c.name));
        if (cols.has('id')) {
          const hasMs = cols.has('created_at_ms');
          const hasEffort = cols.has('reasoning_effort');
          const hasParent = cols.has('attached_thread_parent_id');
          const hasRole = cols.has('agent_role');
          const selectCols = [
            'id', 'created_at', 'updated_at', 'cwd',
            hasMs ? 'created_at_ms' : 'NULL AS created_at_ms',
            hasMs ? 'updated_at_ms' : 'NULL AS updated_at_ms',
            hasEffort ? 'reasoning_effort' : 'NULL AS reasoning_effort',
            hasParent ? 'attached_thread_parent_id' : 'NULL AS attached_thread_parent_id',
            hasRole ? 'agent_role' : 'NULL AS agent_role'
          ].join(', ');
          let lastId = '';
          let inWindowRead = 0;
          const stmt = db.prepare(`SELECT ${selectCols} FROM threads WHERE id > ? ORDER BY id ASC LIMIT ?`);
          while (inWindowRead < DEFAULT_MAX_SESSIONS_PER_SOURCE) {
            const batch = stmt.all(lastId, SQLITE_BATCH_SIZE);
            if (!batch.length) break;
            lastId = String(batch[batch.length - 1].id);
            for (const r of batch) {
              const startMs = parseTimestampMs(r.created_at_ms || r.created_at);
              const endMs = parseTimestampMs(r.updated_at_ms || r.updated_at) || startMs;
              const info = checkTs(startMs);
              if (!info) continue;
              inWindowRead++;
              bufferedThreads.push({
                id: String(r.id), startMs, endMs, cwd: r.cwd || null,
                effort: r.reasoning_effort || null,
                parentId: r.attached_thread_parent_id ? String(r.attached_thread_parent_id) : null,
                agentRole: r.agent_role ? String(r.agent_role) : null
              });
              if (inWindowRead >= DEFAULT_MAX_SESSIONS_PER_SOURCE) { dbTruncated = true; break; }
            }
            if (batch.length < SQLITE_BATCH_SIZE) break;
          }
        }
        if (dbTruncated) truncated = true;
        for (const t of bufferedThreads) {
          seenThreadIds.add(t.id);
          acc.sessionsScannedTotal++;
          caps.add('sessions');
          recordSessionDuration(acc, t.startMs, t.endMs);
          if (t.cwd) { recordProjectSession(acc, t.cwd, 'codex', t.id); caps.add('projects'); }
          if (t.effort) {
            recordReasoning(acc, t.effort);
            threadEffortRecorded.add(t.id);
            caps.add('reasoning_effort');
          }
          if (t.parentId || (t.agentRole && t.agentRole.toLowerCase() !== 'primary')) {
            addSqliteChild(t.parentId || `__orphan:${t.id}`, t.id);
            caps.add('subagents');
          }
        }
      } catch (err) {
        const safe = classifySafeError(err);
        truncated = true;
        sqliteNoteZh = `state_5.sqlite 已回滚跳过（${safe.zh}）`;
        sqliteNoteEn = `state_5.sqlite rolled back (${safe.en})`;
      } finally {
        try { db && db.close(); } catch { /* ignore */ }
      }
    } else {
      sqliteNoteZh = '当前 Node 不支持严格只读 node:sqlite（需 ≥22.12），已降级仅扫 JSONL';
      sqliteNoteEn = 'strict read-only node:sqlite unavailable (requires Node >=22.12); fell back to JSONL';
    }
  }

  // 2) sessions/**/*.jsonl
  const sessRoot = path.join(root, 'sessions');
  const { files: filesToRead, truncated: walkTrunc } = walkNewestFiles(sessRoot, (_, name) => name.endsWith('.jsonl'), maxFiles);
  if (walkTrunc) truncated = true;

  for (const f of filesToRead) {
    if (bytesUsed >= maxBytes) { truncated = true; break; }
    if (exactMinMs > 0 && f.mtimeMs < exactMinMs) continue;
    let fileMinTs = Infinity;
    let fileMaxTs = -Infinity;
    let fileHasValidEvent = false;
    let fileCwd = null;
    let fileSessionId = null;
    let fileEffort = null;
    let fileHasTools = false;
    const fileSpawns = []; // { callId, returnedId }
    const fileCallOutputs = new Map(); // callId -> returnedId
    const streamKey = `rollout:${f.path}`;

    const res = await streamJsonlLines(f.path, obj => {
      if (obj.type === 'session_meta' && obj.payload) {
        if (obj.payload.id) fileSessionId = String(obj.payload.id);
        if (obj.payload.cwd && !fileCwd) fileCwd = String(obj.payload.cwd);
      }
      const tsMs = parseTimestampMs(obj.timestamp);
      const info = checkTs(tsMs);
      if (!info) return;

      if (obj.type === 'turn_context' && obj.payload) {
        if (obj.payload.effort) fileEffort = String(obj.payload.effort);
        if (!fileCwd && obj.payload.cwd) fileCwd = String(obj.payload.cwd);
      } else if (obj.type === 'response_item' && obj.payload) {
        const pt = obj.payload.type;
        if (pt === 'function_call_output' || pt === 'custom_tool_call_output') {
          const cid = obj.payload.call_id ? String(obj.payload.call_id) : null;
          if (cid) {
            const retId = extractReturnedSubagentId(obj.payload.output);
            if (retId) {
              fileCallOutputs.set(cid, retId);
              if (spawnLookupByCallId.has(cid)) spawnLookupByCallId.get(cid).entry.returnedId = retId;
            }
          }
        } else if (pt === 'custom_tool_call' || pt === 'function_call') {
          const name = obj.payload.name;
          if (name) {
            fileHasValidEvent = true;
            fileHasTools = true;
            if (tsMs < fileMinTs) fileMinTs = tsMs;
            if (tsMs > fileMaxTs) fileMaxTs = tsMs;
            const callId = obj.payload.call_id ? String(obj.payload.call_id) : null;
            // P1-4: Deduplicate repeated tool calls sharing the same call_id across duplicate rollouts!
            if (callId && seenToolCallIds.has(callId)) return;
            if (callId && seenToolCallIds.size < MAX_TOOL_CALL_DEDUP) seenToolCallIds.add(callId);
            recordTool(acc, name, 1);
            caps.add('tools');
            if (/^spawn_agent$/i.test(String(name))) {
              const cid = callId || `${path.basename(f.path)}:${tsMs}`;
              fileSpawns.push({ callId: cid, returnedId: fileCallOutputs.get(cid) || null });
              caps.add('subagents');
            }
          }
          const argStr = typeof obj.payload.arguments === 'string' ? obj.payload.arguments : (typeof obj.payload.input === 'string' ? obj.payload.input : '');
          if (argStr) recordFileExtensionsFromText(acc, argStr.slice(0, 240));
        } else if (pt === 'message' && obj.payload.role === 'user') {
          const content = obj.payload.content;
          let text = '';
          if (typeof content === 'string') text = content;
          else if (Array.isArray(content)) {
            text = content.filter(b => b && (b.type === 'input_text' || b.type === 'text') && typeof b.text === 'string').map(b => b.text).join('\n').trim();
          }
          const cleaned = cleanUserPromptText(text);
          if (cleaned) {
            fileHasValidEvent = true;
            if (tsMs < fileMinTs) fileMinTs = tsMs;
            if (tsMs > fileMaxTs) fileMaxTs = tsMs;
            const sid = fileSessionId || '';
            const dig = contentDigest(cleaned);
            // O(1) cross-rollout match; does NOT consume the 'history' match slot!
            if (!eventIndex.matchAndConsume(streamKey, sid, tsMs, dig)) {
              eventIndex.add(streamKey, sid, tsMs, dig);
              const doAnalyze = msgSampled < maxMessages;
              if (analyzeUserMessage(acc, cleaned, { analyzeText: doAnalyze, info })) {
                msgTotal++;
                sessionsWithUserMsg.add(fileSessionId || path.basename(f.path));
                if (doAnalyze) msgSampled++;
                caps.add('messages');
                caps.add('timestamps');
              }
            }
          }
        }
      }
    }, { maxBytes: Math.min(16 * 1024 * 1024, maxBytes - bytesUsed), openFile });

    bytesUsed += res.bytesRead;
    if (res.truncated) truncated = true;
    if (res.error) { fileErrors++; truncated = true; }

    if (fileHasValidEvent) {
      const sid = fileSessionId || path.basename(f.path);
      let rs = rolloutSessions.get(sid);
      if (!rs) { rs = { minTs: Infinity, maxTs: -Infinity, cwd: null, effort: null }; rolloutSessions.set(sid, rs); }
      if (fileMinTs < rs.minTs) rs.minTs = fileMinTs;
      if (fileMaxTs > rs.maxTs) rs.maxTs = fileMaxTs;
      if (!rs.cwd && fileCwd) rs.cwd = fileCwd;
      if (fileEffort) rs.effort = fileEffort;
      if (fileHasTools) acc.toolSessionIds.add(`codex:${sid}`);
      for (const sp of fileSpawns) addRolloutSpawn(sid, sp.callId, sp.returnedId || fileCallOutputs.get(sp.callId) || null);
    }
  }

  // 3) history.jsonl (independent 'history' target stream on canonical eventIndex!)
  const histPath = path.join(root, 'history.jsonl');
  if (fs.existsSync(histPath)) {
    if (bytesUsed >= maxBytes) {
      truncated = true;
    } else {
      const res = await streamJsonlLines(histPath, obj => {
        const tsMs = parseTimestampMs(obj.ts || obj.timestamp);
        const info = checkTs(tsMs);
        if (!info) return;
        const text = typeof obj.text === 'string' ? obj.text : '';
        const cleaned = cleanUserPromptText(text);
        if (!cleaned) return;
        const sid = obj.session_id ? String(obj.session_id) : '';
        const dig = contentDigest(cleaned);
        if (!eventIndex.matchAndConsume('history', sid, tsMs, dig)) {
          const doAnalyze = msgSampled < maxMessages;
          if (analyzeUserMessage(acc, cleaned, { analyzeText: doAnalyze, info })) {
            msgTotal++;
            if (sid) sessionsWithUserMsg.add(sid);
            if (doAnalyze) msgSampled++;
            caps.add('messages');
            caps.add('timestamps');
          }
        }
      }, { maxBytes: maxBytes - bytesUsed, openFile });
      bytesUsed += res.bytesRead;
      if (res.truncated) truncated = true;
      if (res.error) { fileErrors++; truncated = true; }
    }
  }

  // 4) Finalize unique rollout threads once
  for (const [sid, rs] of rolloutSessions) {
    if (!seenThreadIds.has(sid)) {
      seenThreadIds.add(sid);
      acc.sessionsScannedTotal++;
      caps.add('sessions');
      if (rs.cwd) { recordProjectSession(acc, rs.cwd, 'codex', sid); caps.add('projects'); }
      if (Number.isFinite(rs.minTs) && Number.isFinite(rs.maxTs) && rs.maxTs > rs.minTs) {
        recordSessionDuration(acc, rs.minTs, rs.maxTs);
      }
    }
    if (rs.effort && !threadEffortRecorded.has(sid)) {
      threadEffortRecorded.add(sid);
      recordReasoning(acc, rs.effort);
      caps.add('reasoning_effort');
    }
    if (!sessionsWithUserMsg.has(sid) && Number.isFinite(rs.minTs)) {
      const info = checkTs(rs.minTs);
      if (info) { recordTimestamp(acc, info); caps.add('timestamps'); }
    }
  }

  // 5) P1-4: Reconcile SQLite child threads & rollout spawns by real IDs per parent
  const allSubParents = new Set([...sqliteChildrenByParent.keys(), ...rolloutSpawnsByParent.keys()]);
  if (allSubParents.size > 0) {
    acc.subagentsKnown = true;
    for (const p of allSubParents) {
      acc.subagentsTotal += countReconciledSubagents(sqliteChildrenByParent.get(p), rolloutSpawnsByParent.get(p));
    }
  }

  const sessionsScanned = seenThreadIds.size;
  if (acc.slashCommandsTotal > 0) caps.add('slash_commands');
  const hasAny = sessionsScanned > 0 || msgTotal > 0 || acc.toolCallsTotal > 0;
  const status = !hasAny
    ? ((fileErrors > 0 || sqliteNoteZh) ? 'unavailable' : 'not_found')
    : (truncated || msgTotal > msgSampled ? 'sampled' : 'scanned');
  const fileNoteZh = fileErrors > 0 ? ` · ${fileErrors} 个文件读取受限已跳过` : '';
  const fileNoteEn = fileErrors > 0 ? ` · ${fileErrors} unreadable files skipped` : '';
  return {
    key: 'codex',
    name: 'Codex',
    status,
    capabilities: [...caps],
    sessions_scanned: sessionsScanned,
    messages_total: msgTotal,
    messages_sampled: msgSampled,
    truncated,
    note: status === 'not_found'
      ? (sqliteNoteZh || '当前窗口内未找到 Codex 行为记录')
      : (status === 'unavailable'
        ? (sqliteNoteZh || `Codex 日志读取受限（${fileErrors} 个文件不可读）`)
        : `扫描 ${sessionsScanned} 个线程、${msgSampled}/${msgTotal} 条用户消息${truncated && fileErrors === 0 ? '（已按预算抽样）' : ''}${fileNoteZh}${sqliteNoteZh ? ' · ' + sqliteNoteZh : ''}`),
    note_en: status === 'not_found'
      ? (sqliteNoteEn || 'No Codex behavioral records in window')
      : (status === 'unavailable'
        ? (sqliteNoteEn || `Codex logs unreadable (${fileErrors} file errors)`)
        : `Scanned ${sessionsScanned} threads, ${msgSampled}/${msgTotal} user prompts${truncated && fileErrors === 0 ? ' (sampled within budget)' : ''}${fileNoteEn}${sqliteNoteEn ? ' · ' + sqliteNoteEn : ''}`)
  };
}

function findOpenCodeDb(homeDir) {
  const candidates = [];
  if (process.env.OPENCODE_DB_PATH) candidates.push(process.env.OPENCODE_DB_PATH);
  if (process.env.XDG_DATA_HOME) candidates.push(path.join(process.env.XDG_DATA_HOME, 'opencode', 'opencode.db'));
  candidates.push(path.join(homeDir, '.local', 'share', 'opencode', 'opencode.db'));
  if (process.env.LOCALAPPDATA) candidates.push(path.join(process.env.LOCALAPPDATA, 'opencode', 'opencode.db'));
  candidates.push(path.join(homeDir, 'AppData', 'Local', 'opencode', 'opencode.db'));
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

async function scanOpenCode({ homeDir, checkTs, exactMinMs, exactMaxMs, acc, sqliteMod, maxMessages }) {
  const dbPath = findOpenCodeDb(homeDir);
  if (!dbPath) {
    return { key: 'opencode', name: 'OpenCode', status: 'not_found', capabilities: [], sessions_scanned: 0, messages_total: 0, messages_sampled: 0, truncated: false, note: '未发现 opencode.db', note_en: 'opencode.db not found' };
  }
  if (!sqliteMod) {
    return {
      key: 'opencode', name: 'OpenCode', status: 'unavailable', capabilities: [],
      sessions_scanned: 0, messages_total: 0, messages_sampled: 0, truncated: false,
      note: '检测到 opencode.db，但当前 Node 版本不支持严格只读 node:sqlite（需 Node ≥22.12），已自动降级跳过',
      note_en: 'opencode.db detected, but strict read-only node:sqlite requires Node >=22.12; gracefully skipped'
    };
  }

  let db = null;
  let sessionsScanned = 0;
  let msgTotal = 0;
  let msgSampled = 0;
  let truncated = false;
  const caps = new Set();
  const seenSessions = new Map(); // unique sid -> startMs (deduplicates session & session_v2!)
  const subagentIds = new Set();

  try {
    db = new sqliteMod.DatabaseSync(dbPath, { readOnly: true });
    const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name));

    // 1) Sessions & subagents & projects (deduplicated across session & session_v2 by unique sid!)
    for (const tbl of ['session', 'session_v2']) {
      if (!tables.has(tbl)) continue;
      let lastRowid = 0;
      let inWindowSessions = 0;
      const stmt = db.prepare(
        `SELECT rowid, id, parent_id, directory, time_created, time_updated
         FROM ${tbl}
         WHERE rowid > ? AND time_created BETWEEN ? AND ?
         ORDER BY rowid ASC LIMIT ?`
      );
      while (inWindowSessions < DEFAULT_MAX_SESSIONS_PER_SOURCE) {
        const batch = stmt.all(lastRowid, exactMinMs, exactMaxMs, SQLITE_BATCH_SIZE);
        if (!batch.length) break;
        lastRowid = Number(batch[batch.length - 1].rowid) || (lastRowid + batch.length);
        for (const r of batch) {
          const startMs = parseTimestampMs(r.time_created);
          const endMs = parseTimestampMs(r.time_updated) || startMs;
          const info = checkTs(startMs);
          if (!info) continue;
          const sid = String(r.id);
          if (seenSessions.has(sid)) continue;
          seenSessions.set(sid, startMs);
          inWindowSessions++;
          sessionsScanned++;
          acc.sessionsScannedTotal++;
          caps.add('sessions');
          recordSessionDuration(acc, startMs, endMs);
          if (r.directory) { recordProjectSession(acc, r.directory, 'opencode', sid); caps.add('projects'); }
          if (r.parent_id) {
            subagentIds.add(sid);
            caps.add('subagents');
          }
          if (inWindowSessions >= DEFAULT_MAX_SESSIONS_PER_SOURCE) { truncated = true; break; }
        }
        if (batch.length < SQLITE_BATCH_SIZE) break;
      }
    }
    if (subagentIds.size > 0) {
      acc.subagentsKnown = true;
      acc.subagentsTotal += subagentIds.size;
    }

    // Check upfront if v1 legacy table has any in-window user rows (P1-8: skip v2 identity caching when v1 is empty!)
    let v1RawCount = 0;
    if (tables.has('message') && tables.has('part')) {
      const c1 = db.prepare(
        "SELECT COUNT(*) AS c FROM message WHERE time_created BETWEEN ? AND ? AND json_valid(data) = 1 AND json_extract(data, '$.role') = 'user'"
      ).get(exactMinMs, exactMaxMs);
      v1RawCount = Number(c1 && c1.c) || 0;
    }
    const needCrossTableDedup = v1RawCount > 0;
    const v2MsgIds = needCrossTableDedup ? new Set() : null;
    const v2EventIndex = needCrossTableDedup ? createCanonicalEventIndex() : null;

    // 2) v2 user messages (exact timezone filtered; independent eligibility/timestamps from sampling!)
    if (tables.has('session_message')) {
      const cntRow = db.prepare(
        "SELECT COUNT(*) AS c FROM session_message WHERE type = 'user' AND time_created BETWEEN ? AND ? AND json_valid(data) = 1"
      ).get(exactMinMs, exactMaxMs);
      const exactTotalV2 = Number(cntRow && cntRow.c) || 0;
      if (exactTotalV2 > 0) {
        const stride = exactTotalV2 > maxMessages ? Math.ceil(exactTotalV2 / maxMessages) : 1;
        let lastRowid = 0;
        let seenValid = 0;
        const stmt = db.prepare(
          `SELECT rowid, id, session_id, time_created,
                  length(json_extract(data, '$.text')) AS tlen,
                  substr(json_extract(data, '$.text'), 1, 4096) AS txt
           FROM session_message
           WHERE rowid > ? AND type = 'user' AND time_created BETWEEN ? AND ? AND json_valid(data) = 1
           ORDER BY rowid ASC LIMIT ?`
        );
        while (true) {
          const batch = stmt.all(lastRowid, exactMinMs, exactMaxMs, SQLITE_BATCH_SIZE);
          if (!batch.length) break;
          lastRowid = Number(batch[batch.length - 1].rowid) || (lastRowid + batch.length);
          for (const r of batch) {
            const tsMs = parseTimestampMs(r.time_created);
            const info = checkTs(tsMs);
            if (!info) continue;
            const text = typeof r.txt === 'string' ? r.txt : '';
            const cleaned = cleanUserPromptText(text);
            if (!cleaned) continue;
            if (needCrossTableDedup) {
              if (r.id) v2MsgIds.add(String(r.id));
              v2EventIndex.add('v2', r.session_id ? String(r.session_id) : '', tsMs, contentDigest(cleaned));
            }
            const doAnalyze = (seenValid % stride === 0) && msgSampled < maxMessages;
            seenValid++;
            if (analyzeUserMessage(acc, cleaned, { analyzeText: doAnalyze, trueLength: Number(r.tlen) || null, info })) {
              msgTotal++;
              if (doAnalyze) msgSampled++;
              else truncated = true;
              caps.add('messages');
              caps.add('timestamps');
            }
          }
          if (batch.length < SQLITE_BATCH_SIZE) break;
        }
      }
    }

    // 3) P1-5 / P1-6 / P1-8: Legacy v1 message + part
    //    - Batch-checks eligibility + v2 dedup + timestamps in 1 query per 500 messages (NOT N queries!)
    //    - Full multi-part text (up to 64 parts + probe 65th) fetched ONLY for sampled messages!
    //    - Any SQLite I/O error propagates (never swallowed into fake 'sampled' 0/1!).
    if (v1RawCount > 0) {
      let lastRowid = 0;
      const v1EligibleIds = []; // only up to maxMessages * 2 for full multi-part sampling
      const msgBatchStmt = db.prepare(
        `SELECT m.rowid, m.id, m.session_id, m.time_created,
                (SELECT substr(json_extract(p.data, '$.text'), 1, 4096)
                 FROM part p
                 WHERE p.message_id = m.id AND json_valid(p.data) = 1 AND json_extract(p.data, '$.type') = 'text'
                 ORDER BY p.id ASC LIMIT 1) AS first_txt,
                (SELECT COUNT(*)
                 FROM part p
                 WHERE p.message_id = m.id AND json_valid(p.data) = 1 AND json_extract(p.data, '$.type') = 'text') AS txt_part_cnt
         FROM message m
         WHERE m.rowid > ?
           AND m.time_created BETWEEN ? AND ?
           AND json_valid(m.data) = 1
           AND json_extract(m.data, '$.role') = 'user'
         ORDER BY m.rowid ASC LIMIT ?`
      );
      const fullPartStmt = db.prepare(
        `SELECT length(json_extract(data, '$.text')) AS tlen,
                substr(json_extract(data, '$.text'), 1, 4096) AS txt
         FROM part
         WHERE message_id = ?
           AND json_valid(data) = 1
           AND json_extract(data, '$.type') = 'text'
         ORDER BY id ASC LIMIT ?`
      );

      const SYSTEM_TAG_OPEN_RE = /<(?:system-reminder|environment_context|user_instructions|system_instruction|available-deferred-tools|local-command-|command-name|command-message|command-args|task-notification|turn_aborted|instructions)\b/i;
      const PART_BATCH_CHUNK = 200;

      const fetchPartsBatched = (msgIds) => {
        const byMsg = new Map();
        for (let i = 0; i < msgIds.length; i += PART_BATCH_CHUNK) {
          const chunk = msgIds.slice(i, i + PART_BATCH_CHUNK);
          const placeholders = chunk.map(() => '?').join(',');
          const rows = db.prepare(
            `SELECT message_id, tlen, txt FROM (
               SELECT message_id,
                      length(json_extract(data, '$.text')) AS tlen,
                      substr(json_extract(data, '$.text'), 1, 4096) AS txt,
                      ROW_NUMBER() OVER (PARTITION BY message_id ORDER BY id ASC) AS rn
               FROM part
               WHERE message_id IN (${placeholders})
                 AND json_valid(data) = 1
                 AND json_extract(data, '$.type') = 'text'
             ) WHERE rn <= ?
             ORDER BY message_id ASC, rn ASC`
          ).all(...chunk, MAX_PARTS_PER_MSG + 1);
          for (const r of rows) {
            const key = String(r.message_id);
            let arr = byMsg.get(key);
            if (!arr) { arr = []; byMsg.set(key, arr); }
            arr.push(r);
          }
        }
        return byMsg;
      };

      while (true) {
        const batch = msgBatchStmt.all(lastRowid, exactMinMs, exactMaxMs, SQLITE_BATCH_SIZE);
        if (!batch.length) break;
        lastRowid = Number(batch[batch.length - 1].rowid) || (lastRowid + batch.length);

        // Pass 1: Pre-filter valid rows & determine minimal set of multi-part IDs needing part reads.
        // Multi-part messages past maxMessages with proven-eligible first part and no nearby v2 event
        // require ZERO part queries (eliminates N+1 queries on large multi-part databases).
        const validRows = [];
        const needPartsIds = [];
        let projectedSampled = msgSampled;
        for (const m of batch) {
          const tsMs = parseTimestampMs(m.time_created);
          const info = checkTs(tsMs);
          if (!info) continue;
          const mid = String(m.id);
          if (v2MsgIds && v2MsgIds.has(mid)) continue;
          const partCnt = Number(m.txt_part_cnt) || 0;
          if (partCnt === 0) continue;

          const sid = m.session_id ? String(m.session_id) : '';
          const firstRaw = typeof m.first_txt === 'string' ? m.first_txt : '';
          const firstCleaned = cleanUserPromptText(firstRaw);
          let needsParts = false;

          if (partCnt === 1) {
            if (!firstCleaned) continue; // pure <system-reminder> excluded from msgTotal!
            if (projectedSampled < maxMessages) projectedSampled++;
          } else {
            const provenEligible = firstCleaned.length > 0 && !SYSTEM_TAG_OPEN_RE.test(firstRaw);
            const v2MayMatch = Boolean(v2EventIndex && v2EventIndex.hasPotentialTimeMatch(sid, tsMs));
            if (projectedSampled < maxMessages) {
              needsParts = true;
              if (provenEligible && !v2MayMatch) projectedSampled++;
            } else if (!provenEligible || v2MayMatch) {
              needsParts = true;
            }
            if (needsParts) needPartsIds.push(mid);
          }
          validRows.push({ mid, sid, tsMs, info, partCnt, firstRaw, firstCleaned, needsParts });
        }

        const partsByMsg = needPartsIds.length > 0 ? fetchPartsBatched(needPartsIds) : null;

        // Pass 2: Process valid rows in deterministic order.
        for (const row of validRows) {
          const { mid, sid, tsMs, info, partCnt, firstRaw, firstCleaned } = row;
          if (partCnt === 1) {
            if (v2EventIndex && v2EventIndex.matchAndConsume('v1', sid, tsMs, contentDigest(firstCleaned))) continue;
            const doAnalyze = msgSampled < maxMessages;
            if (doAnalyze) {
              // Fetch exact full length for long single-part messages (>=4000 chars) via fullPartStmt
              let trueLen = firstCleaned.length;
              if (firstRaw.length >= 4000) {
                const fp = fullPartStmt.all(mid, 1);
                if (fp[0] && Number.isFinite(Number(fp[0].tlen))) trueLen = Number(fp[0].tlen);
              }
              if (analyzeUserMessage(acc, firstCleaned, { analyzeText: true, trueLength: trueLen, info })) {
                msgTotal++;
                msgSampled++;
                caps.add('messages');
                caps.add('timestamps');
              }
            } else {
              // Independent of sampling budget: record exact count & timestamp!
              recordTimestamp(acc, info);
              acc.messagesTotal++;
              msgTotal++;
              truncated = true;
              caps.add('messages');
              caps.add('timestamps');
            }
          } else {
            const doAnalyze = msgSampled < maxMessages;
            let parts = partsByMsg ? partsByMsg.get(mid) : undefined;
            // Rare fallback: an earlier projected row turned out ineligible/v2-dup, freeing sampling budget
            if (parts === undefined && doAnalyze) {
              parts = fullPartStmt.all(mid, MAX_PARTS_PER_MSG + 1);
            }
            if (parts !== undefined) {
              let isPartTrunc = false;
              const useParts = parts.length > MAX_PARTS_PER_MSG ? (isPartTrunc = true, parts.slice(0, MAX_PARTS_PER_MSG)) : parts;
              let combined = '';
              let totalLen = 0;
              for (const p of useParts) {
                if (typeof p.txt === 'string' && p.txt.length > 0) {
                  totalLen += Number(p.tlen) || p.txt.length;
                  if (combined.length < 4096) combined = combined ? `${combined}\n${p.txt}` : p.txt;
                }
              }
              const cleaned = cleanUserPromptText(combined.slice(0, 4096));
              if (!cleaned) continue;
              if (v2EventIndex && v2EventIndex.matchAndConsume('v1', sid, tsMs, contentDigest(cleaned))) continue;
              if (isPartTrunc) truncated = true;
              if (analyzeUserMessage(acc, cleaned, { analyzeText: doAnalyze, trueLength: totalLen, info })) {
                msgTotal++;
                if (doAnalyze) msgSampled++;
                else truncated = true;
                caps.add('messages');
                caps.add('timestamps');
              }
            } else {
              // Past sampling budget, proven eligible from first part, and guaranteed no v2 match
              recordTimestamp(acc, info);
              acc.messagesTotal++;
              msgTotal++;
              truncated = true;
              caps.add('messages');
              caps.add('timestamps');
            }
          }
          if (v1EligibleIds.length < 1) v1EligibleIds.push(mid);
        }
        if (batch.length < SQLITE_BATCH_SIZE) break;
      }
    }

    // 4) P1-2: Tool calls via SQLite safe json_extract (NO 400-char prefix limit; works regardless of input length!)
    if (tables.has('session_part')) {
      let lastRowid = 0;
      let countedTools = 0;
      const toolStmt = db.prepare(
        `SELECT rowid, session_id, time_created,
                json_extract(data, '$.tool') AS tool_a,
                json_extract(data, '$.name') AS tool_b,
                substr(json_extract(data, '$.input'), 1, 160) AS inp
         FROM session_part
         WHERE rowid > ? AND type = 'tool' AND time_created BETWEEN ? AND ? AND json_valid(data) = 1
         ORDER BY rowid ASC LIMIT ?`
      );
      while (countedTools < DEFAULT_MAX_TOOL_ROWS) {
        const batch = toolStmt.all(lastRowid, exactMinMs, exactMaxMs, SQLITE_BATCH_SIZE);
        if (!batch.length) break;
        lastRowid = Number(batch[batch.length - 1].rowid) || (lastRowid + batch.length);
        for (const r of batch) {
          const tsMs = parseTimestampMs(r.time_created);
          const info = checkTs(tsMs);
          if (!info) continue;
          const tname = (typeof r.tool_a === 'string' && r.tool_a) || (typeof r.tool_b === 'string' && r.tool_b) || '';
          if (tname) {
            recordTool(acc, tname, 1);
            if (r.session_id) acc.toolSessionIds.add(`opencode:${r.session_id}`);
            caps.add('tools');
            countedTools++;
          }
          if (typeof r.inp === 'string' && r.inp) recordFileExtensionsFromText(acc, r.inp);
          if (countedTools >= DEFAULT_MAX_TOOL_ROWS) { truncated = true; break; }
        }
        if (batch.length < SQLITE_BATCH_SIZE) break;
      }
    }

    // 5) P1-5: Fallback timestamps for message-less sessions from deduplicated seenSessions (NO duplicate tables, NO LIMIT 2000!)
    if (seenSessions.size > 0 && msgTotal === 0 && acc.hourlyEventsTotal === 0) {
      for (const startMs of seenSessions.values()) {
        const info = checkTs(startMs);
        if (info) { recordTimestamp(acc, info); caps.add('timestamps'); }
      }
    }
  } catch (err) {
    const safe = classifySafeError(err);
    return {
      __failed: true,
      key: 'opencode', name: 'OpenCode', status: 'unavailable', capabilities: [],
      sessions_scanned: 0, messages_total: 0, messages_sampled: 0, truncated: false,
      note: `opencode.db 只读查询失败（${safe.zh}）`,
      note_en: `opencode.db read-only query failed (${safe.en})`
    };
  } finally {
    try { db && db.close(); } catch { /* ignore */ }
  }

  const hasAny = sessionsScanned > 0 || msgTotal > 0 || acc.toolCallsTotal > 0;
  const status = !hasAny ? 'not_found' : (truncated || msgTotal > msgSampled ? 'sampled' : 'scanned');
  return {
    key: 'opencode',
    name: 'OpenCode',
    status,
    capabilities: [...caps],
    sessions_scanned: sessionsScanned,
    messages_total: msgTotal,
    messages_sampled: msgSampled,
    truncated,
    note: status === 'not_found'
      ? '当前窗口内未找到 OpenCode 行为记录'
      : `只读 SQLite 扫描 ${sessionsScanned} 个会话、${msgSampled}/${msgTotal} 条用户消息${truncated ? '（大库已按上限抽样）' : ''}`,
    note_en: status === 'not_found'
      ? 'No OpenCode behavioral records in window'
      : `Read-only SQLite scanned ${sessionsScanned} sessions, ${msgSampled}/${msgTotal} user prompts${truncated ? ' (sampled for large DB)' : ''}`
  };
}

function scanAntigravity({ homeDir, checkTs, acc }) {
  const candidates = [
    path.join(homeDir, '.gemini', 'antigravity-cli', 'brain'),
    path.join(homeDir, '.gemini', 'antigravity', 'brain')
  ];
  const root = candidates.find(p => fs.existsSync(p));
  if (!root) {
    return { key: 'antigravity', name: 'Antigravity', status: 'not_found', capabilities: [], sessions_scanned: 0, messages_total: 0, messages_sampled: 0, truncated: false, note: '未发现 Antigravity 本地目录', note_en: 'Antigravity brain directory not found' };
  }
  let sessionsScanned = 0;
  let entries;
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { entries = []; }
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    try {
      const st = fs.statSync(path.join(root, e.name));
      const info = checkTs(st.mtimeMs);
      if (!info) continue;
      sessionsScanned++;
      acc.sessionsScannedTotal++;
      recordTimestamp(acc, info);
      if (st.birthtimeMs && st.mtimeMs > st.birthtimeMs) recordSessionDuration(acc, st.birthtimeMs, st.mtimeMs);
    } catch { /* ignore */ }
  }
  const status = sessionsScanned > 0 ? 'metadata_only' : 'not_found';
  return {
    key: 'antigravity', name: 'Antigravity', status,
    capabilities: sessionsScanned > 0 ? ['timestamps', 'sessions'] : [],
    sessions_scanned: sessionsScanned, messages_total: 0, messages_sampled: 0, truncated: false,
    note: sessionsScanned > 0 ? `仅读取目录时间元数据（${sessionsScanned} 个任务目录，不解析对话正文或截图）` : '当前窗口内无 Antigravity 任务目录',
    note_en: sessionsScanned > 0 ? `Directory timestamp metadata only (${sessionsScanned} task folders; no prompt/screenshot parsing)` : 'No Antigravity task folders in window'
  };
}

function scanDsh({ homeDir, checkTs, acc }) {
  const root = path.join(homeDir, '.dsh', 'sessions');
  if (!fs.existsSync(root)) {
    return { key: 'dsh', name: 'DeepSeek Harness', status: 'not_found', capabilities: [], sessions_scanned: 0, messages_total: 0, messages_sampled: 0, truncated: false, note: '未发现 ~/.dsh/sessions', note_en: '~/.dsh/sessions not found' };
  }
  let sessionsScanned = 0;
  let projDirs;
  try { projDirs = fs.readdirSync(root, { withFileTypes: true }); } catch { projDirs = []; }
  for (const pd of projDirs) {
    if (!pd.isDirectory()) continue;
    const pdPath = path.join(root, pd.name);
    let sessDirs;
    try { sessDirs = fs.readdirSync(pdPath, { withFileTypes: true }); } catch { continue; }
    for (const sd of sessDirs) {
      if (!sd.isDirectory()) continue;
      try {
        const st = fs.statSync(path.join(pdPath, sd.name));
        const info = checkTs(st.mtimeMs);
        if (!info) continue;
        sessionsScanned++;
        acc.sessionsScannedTotal++;
        recordTimestamp(acc, info);
        recordProjectSession(acc, pd.name, 'dsh', sd.name);
      } catch { /* ignore */ }
    }
  }
  const status = sessionsScanned > 0 ? 'metadata_only' : 'not_found';
  return {
    key: 'dsh', name: 'DeepSeek Harness', status,
    capabilities: sessionsScanned > 0 ? ['timestamps', 'sessions', 'projects'] : [],
    sessions_scanned: sessionsScanned, messages_total: 0, messages_sampled: 0, truncated: false,
    note: sessionsScanned > 0 ? `仅读取会话目录时间与匿名工作区计数（${sessionsScanned} 个会话，不解压 zstd 对话）` : '当前窗口内无 DSH 会话',
    note_en: sessionsScanned > 0 ? `Session directory timestamps & anonymized workspace counts only (${sessionsScanned} sessions; zstd transcripts not decompressed)` : 'No DSH sessions in window'
  };
}

/* ---------- Finalize compact signals bundle ---------- */
function medianOf(arr) {
  if (!arr.length) return null;
  const s = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

function finalizeSignals(acc, sqliteAvailable) {
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

  const hasHourly = acc.hourlyEventsTotal > 0;
  let peakHour = null;
  if (hasHourly) {
    let best = -1;
    for (let h = 0; h < 24; h++) {
      if (acc.hourly[h] > best) { best = acc.hourly[h]; peakHour = h; }
    }
  }
  const lateNightCount = acc.hourly.slice(0, 5).reduce((s, v) => s + v, 0);
  const earlyMorningCount = acc.hourly.slice(5, 9).reduce((s, v) => s + v, 0);
  const weekendEvents = (acc.weekdayHourly[0].reduce((s, v) => s + v, 0)) + (acc.weekdayHourly[6].reduce((s, v) => s + v, 0));

  const hasDurations = acc.longestSessionMin != null;
  const longestSessionMin = hasDurations ? acc.longestSessionMin : null;
  const medianSessionMin = hasDurations ? medianOf(acc.sessionDurationsSample) : null;
  const longSessionCount = hasDurations ? acc.longSessionCount : null;

  const analyzed = acc.messagesAnalyzed;
  const avgChars = acc.charLengthCount > 0 ? Math.round(acc.charLengthSum / acc.charLengthCount) : null;
  const medianChars = analyzed > 0 ? medianOf(acc.charLengthsSample) : null;

  const signals = analyzed > 0 ? Object.fromEntries(
    Object.entries(acc.signalCounts).map(([k, count]) => [k, { count, rate: pct(count, analyzed) }])
  ) : null;

  const topTools = [...acc.toolCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([name, count]) => ({ name, count, category: classifyTool(name) }));

  const toolCategories = [...acc.toolCategoryCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key, count]) => ({
      key,
      label: TOOL_CATEGORY_LABELS[key]?.zh || key,
      label_en: TOOL_CATEGORY_LABELS[key]?.en || key,
      count,
      share: pct(count, acc.toolCallsTotal)
    }));

  const topSlash = [...acc.slashCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([command, count]) => ({ command, count }));

  const reasoningTotal = [...acc.reasoningCounts.values()].reduce((s, v) => s + v, 0);
  const reasoningEffort = reasoningTotal > 0 ? {
    total: reasoningTotal,
    basis: 'threads',
    high_share: pct(
      (acc.reasoningCounts.get('high') || 0) + (acc.reasoningCounts.get('xhigh') || 0) + (acc.reasoningCounts.get('max') || 0) + (acc.reasoningCounts.get('ultra') || 0),
      reasoningTotal
    ),
    distribution: [...acc.reasoningCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([level, count]) => ({ level, count, share: pct(count, reasoningTotal) }))
  } : null;

  const keywords = [...acc.keywordCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 15)
    .map(([term, count]) => {
      const zhEntry = TECH_KEYWORDS_ZH.find(([z]) => z === term);
      const category = KEYWORD_CATEGORY_EN[term] || (zhEntry ? zhEntry[1] : 'engineering');
      return { term, count, category };
    });

  const totalLangHits = [...acc.langCounts.values()].reduce((s, v) => s + v, 0);
  const languages = [...acc.langCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([name, count]) => ({ name, count, share: pct(count, totalLangHits) }));

  const domainBucketTotals = new Map();
  for (const d of DOMAIN_DEFS) {
    let score = 0;
    for (const m of d.match) score += acc.domainScores.get(m) || 0;
    for (const p of acc.projects.values()) {
      if (p.domain === d.key) score += Math.min(30, p.sessions.size);
    }
    if (score > 0) domainBucketTotals.set(d.key, score);
  }
  const totalDomainScore = [...domainBucketTotals.values()].reduce((s, v) => s + v, 0);
  const domains = DOMAIN_DEFS
    .filter(d => (domainBucketTotals.get(d.key) || 0) > 0)
    .map(d => ({
      key: d.key,
      label: d.label,
      label_en: d.label_en,
      signals: domainBucketTotals.get(d.key),
      share: pct(domainBucketTotals.get(d.key), totalDomainScore)
    }))
    .sort((a, b) => b.signals - a.signals || a.key.localeCompare(b.key))
    .slice(0, 6);

  const projectRows = [...acc.projects.values()].sort((a, b) => b.sessions.size - a.sessions.size);
  const totalProjSessions = projectRows.reduce((s, p) => s + p.sessions.size, 0);
  const domainLookup = new Map(DOMAIN_DEFS.map(d => [d.key, d]));
  const projects = projectRows.slice(0, 8).map((p, idx) => {
    const dom = p.domain ? domainLookup.get(p.domain) : null;
    const slotLetter = String.fromCharCode(65 + idx);
    return {
      slot: `Project ${slotLetter}`,
      slot_zh: `项目 ${slotLetter}`,
      name: acc.includeProjects ? (p.sanitizedName || null) : null,
      domain: dom ? dom.label_en : null,
      domain_zh: dom ? dom.label : null,
      sessions: p.sessions.size,
      share: pct(p.sessions.size, totalProjSessions),
      agents: [...p.agents].sort()
    };
  });

  const quotes = acc.includeQuotes
    ? [...acc.quoteCandidates.values()]
        .filter(q => {
          const low = q.text.toLowerCase();
          for (const bn of acc.seenBasenamesLower) {
            if (bn.length >= 4 && low.includes(bn)) return false;
          }
          return true;
        })
        .sort((a, b) => b.count - a.count || a.text.length - b.text.length || a.text.localeCompare(b.text))
        .slice(0, MAX_QUOTES)
        .map(q => {
          const srcs = q.sources ? [...q.sources].sort() : [];
          const safeSource = srcs.length === 1 ? srcs[0] : (srcs.length > 1 ? 'multi' : '');
          return { text: q.text, count: q.count, chars: q.text.length, source: safeSource };
        })
    : [];

  return {
    sqlite_available: sqliteAvailable,
    privacy: acc.privacy,
    sources_scanned: acc.sources,
    rhythm: {
      hourly: hasHourly ? acc.hourly : null,
      weekday_hourly: hasHourly ? acc.weekdayHourly : null,
      hourly_events_total: acc.hourlyEventsTotal,
      peak_hour: peakHour,
      late_night_share: hasHourly ? pct(lateNightCount, acc.hourlyEventsTotal) : null,
      early_morning_share: hasHourly ? pct(earlyMorningCount, acc.hourlyEventsTotal) : null,
      weekend_events_share: hasHourly ? pct(weekendEvents, acc.hourlyEventsTotal) : null,
      latest_night: acc.latestNightStr,
      longest_session_min: longestSessionMin,
      median_session_min: medianSessionMin,
      long_session_count: longSessionCount
    },
    collaboration: {
      messages_total: acc.messagesTotal > 0 ? acc.messagesTotal : null,
      messages_analyzed: analyzed > 0 ? analyzed : null,
      avg_chars: avgChars,
      median_chars: medianChars,
      short_command_share: analyzed > 0 ? pct(acc.shortCount, analyzed) : null,
      long_spec_share: analyzed > 0 ? pct(acc.longSpecCount, analyzed) : null,
      question_share: analyzed > 0 ? pct(acc.questionCount, analyzed) : null,
      bilingual_en_share: analyzed > 0 ? pct(acc.englishCount, analyzed) : null,
      signals,
      tool_calls_total: acc.toolCallsTotal > 0 ? acc.toolCallsTotal : null,
      tool_sessions_scanned: acc.toolSessionIds.size > 0 ? acc.toolSessionIds.size : null,
      top_tools: topTools,
      tool_categories: toolCategories,
      subagents_total: acc.subagentsKnown ? acc.subagentsTotal : null,
      slash_commands_total: acc.slashCommandsTotal > 0 ? acc.slashCommandsTotal : null,
      top_slash_commands: topSlash,
      reasoning_effort: reasoningEffort,
      quotes
    },
    focus: {
      keywords,
      domains,
      languages,
      projects_count: acc.projects.size > 0 ? acc.projects.size : null,
      projects
    }
  };
}

/**
 * Scan local coding agent logs strictly read-only for behavioral & persona signals.
 * Per-source isolated accumulators guarantee zero ghost data on partial failure.
 */
export async function scanLocalSignals({
  since = null,
  until = null,
  timezone = 'UTC',
  sources = ['claude', 'codex', 'opencode', 'antigravity', 'dsh'],
  homeDir = os.homedir(),
  includeProjects = false,
  includeQuotes = false,
  maxMessagesPerSource = DEFAULT_MAX_MESSAGES_PER_SOURCE,
  maxFilesPerSource = DEFAULT_MAX_FILES_PER_SOURCE,
  maxBytesPerSource = DEFAULT_MAX_BYTES_PER_SOURCE,
  forceNoSqlite = false,
  nodeVersion = process.versions.node,
  sqliteLoader = null,
  openFile = fs.openSync,
  log = () => {}
} = {}) {
  const sqliteMod = forceNoSqlite
    ? null
    : (typeof sqliteLoader === 'function' ? await sqliteLoader(nodeVersion) : await defaultLoadSqlite(nodeVersion));
  const userTerms = buildUserTerms(homeDir);
  const acc = createAccumulator({ includeProjects, includeQuotes, userTerms });
  const { checkTs, exactMinMs, exactMaxMs } = makeWindowChecker({ since, until, timezone });

  const requested = new Set(Array.isArray(sources) ? sources : ['claude', 'codex', 'opencode', 'antigravity', 'dsh']);
  const runners = [
    ['claude', 'Claude Code', scanClaude],
    ['codex', 'Codex', scanCodex],
    ['opencode', 'OpenCode', scanOpenCode],
    ['antigravity', 'Antigravity', scanAntigravity],
    ['dsh', 'DeepSeek Harness', scanDsh]
  ];

  for (const [key, name, fn] of runners) {
    if (!requested.has(key)) continue;
    const subAcc = createAccumulator({ includeProjects, includeQuotes, userTerms, sourceKey: key });
    try {
      const receipt = await fn({
        homeDir, checkTs, exactMinMs, exactMaxMs, acc: subAcc, sqliteMod, openFile,
        maxMessages: maxMessagesPerSource, maxFiles: maxFilesPerSource, maxBytes: maxBytesPerSource
      });
      if (receipt && receipt.__failed) {
        const { __failed, ...cleanReceipt } = receipt;
        acc.sources.push(cleanReceipt);
      } else {
        mergeAccumulator(acc, subAcc);
        acc.sources.push(receipt);
      }
    } catch (err) {
      const safe = classifySafeError(err);
      acc.sources.push({
        key, name, status: 'unavailable', capabilities: [],
        sessions_scanned: 0, messages_total: 0, messages_sampled: 0, truncated: false,
        note: `${name} 扫描异常已跳过（${safe.zh}）`,
        note_en: `${name} scan error skipped (${safe.en})`
      });
    }
  }

  for (const s of acc.sources) {
    if (s.status !== 'not_found') log(`  · profile/${s.key}: ${s.status} (${s.sessions_scanned} sess, ${s.messages_sampled}/${s.messages_total} msgs)`);
  }

  return finalizeSignals(acc, Boolean(sqliteMod));
}
