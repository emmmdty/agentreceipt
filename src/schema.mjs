// Shared metadata, model-family rules, persona & punchline logic.

export const VERSION = '0.2.0';
export const CCUSAGE_VERSION = '20.1.4';

export const DEFAULT_SOURCES = ['claude', 'codex', 'opencode', 'antigravity', 'dsh', 'pi', 'gemini', 'copilot'];
export const VALID_RANGES = ['7d', '30d', '90d', 'ytd', 'all'];
export const VALID_LANGS = ['zh', 'en'];
export const VALID_STYLES = ['bento', 'receipt', 'editorial', 'boarding', 'terminal'];

export const SOURCE_META = {
  claude: { key: 'claude', name: 'Claude Code', short: 'Claude', color: '#e07a4f', desc: 'Anthropic 官方 CLI。按日志里的 model 字段归属：官方 claude* 与第三方模型分开计。', desc_en: 'Anthropic official CLI. Attributed per log model field so official Claude and routed models stay distinct.', note: '读取 Claude Code 本地 JSONL 转写（ccusage claude）。' },
  codex: { key: 'codex', name: 'Codex', short: 'Codex', color: '#10b981', desc: 'OpenAI 官方 CLI。默认 GPT 系列；若路由到第三方模型，按日志 model 字段归属。', desc_en: 'OpenAI official CLI. Primarily GPT models; routed third-party calls follow the recorded model field.', note: '读取 ~/.codex/sessions（ccusage codex）。' },
  opencode: { key: 'opencode', name: 'OpenCode', short: 'OpenCode', color: '#6366f1', desc: '多模型开源编码 Agent，默认只读取本机 opencode.db。', desc_en: 'Multi-model open-source coding agent read strictly from local opencode.db.', note: '读取本地 OpenCode 数据库（ccusage opencode）。' },
  antigravity: { key: 'antigravity', name: 'Antigravity', short: 'Antigravity', color: '#a855f7', desc: 'Google Antigravity 本地会话库，主力通常是 Gemini 系列。', desc_en: 'Google Antigravity local session logs, typically anchored by Gemini models.', note: '读取 Antigravity 本地会话（ccusage antigravity）。' },
  dsh: { key: 'dsh', name: 'DeepSeek Harness', short: 'DSH', color: '#06b6d4', desc: 'DeepSeek Harness 本地会话，常见为 deepseek-v4.1-flash。', desc_en: 'DeepSeek Harness local sessions, typically running DeepSeek flash/reasoning variants.', note: '读取 DSH 本地会话（ccusage dsh）。' },
  pi: { key: 'pi', name: 'Pi', short: 'Pi', color: '#ec4899', desc: 'pi-coding-agent 会话，按每条消息的 usage 字段统计。', desc_en: 'pi-coding-agent sessions aggregated from per-message provider usage fields.', note: '读取 ~/.pi/agent/sessions（ccusage pi）。' },
  gemini: { key: 'gemini', name: 'Gemini CLI', short: 'Gemini', color: '#3b82f6', desc: 'Gemini CLI 本地会话文件。没有会话记录时不会计入。', desc_en: 'Gemini CLI local session files. Omitted when no usage records exist.', note: '读取 Gemini CLI 本地会话（ccusage gemini）。' },
  copilot: { key: 'copilot', name: 'Copilot CLI', short: 'Copilot', color: '#64748b', desc: 'GitHub Copilot CLI 本地用量。', desc_en: 'GitHub Copilot CLI local session logs.', note: '读取 Copilot CLI 本地会话（ccusage copilot）。' },
  cursor: { key: 'cursor', name: 'Cursor', short: 'Cursor', color: '#0ea5e9', desc: 'Cursor IDE 本地用量记录。', desc_en: 'Cursor IDE local usage logs.', note: 'ccusage cursor' },
  windsurf: { key: 'windsurf', name: 'Windsurf', short: 'Windsurf', color: '#14b8a6', desc: 'Windsurf 本地会话用量。', desc_en: 'Windsurf local usage logs.', note: 'ccusage windsurf' },
  trae: { key: 'trae', name: 'Trae', short: 'Trae', color: '#22c55e', desc: 'Trae 本地会话用量。', desc_en: 'Trae local usage logs.', note: 'ccusage trae' },
  amp: { key: 'amp', name: 'Amp', short: 'Amp', color: '#84cc16', desc: '', desc_en: '', note: 'ccusage amp' },
  droid: { key: 'droid', name: 'Droid', short: 'Droid', color: '#d97706', desc: '', desc_en: '', note: 'ccusage droid' },
  hermes: { key: 'hermes', name: 'Hermes', short: 'Hermes', color: '#c084fc', desc: '', desc_en: '', note: 'ccusage hermes' },
  goose: { key: 'goose', name: 'Goose', short: 'Goose', color: '#f97316', desc: '', desc_en: '', note: 'ccusage goose' },
  kilo: { key: 'kilo', name: 'Kilo Code', short: 'Kilo', color: '#34d399', desc: '', desc_en: '', note: 'ccusage kilo' },
  kimi: { key: 'kimi', name: 'Kimi CLI', short: 'Kimi', color: '#38bdf8', desc: '', desc_en: '', note: 'ccusage kimi' },
  qwen: { key: 'qwen', name: 'Qwen CLI', short: 'Qwen', color: '#8b5cf6', desc: '', desc_en: '', note: 'ccusage qwen' },
  cline: { key: 'cline', name: 'Cline', short: 'Cline', color: '#f472b6', desc: '', desc_en: '', note: 'ccusage cline' },
  openclaw: { key: 'openclaw', name: 'OpenClaw', short: 'OpenClaw', color: '#ef4444', desc: '', desc_en: '', note: 'ccusage openclaw' },
  grok: { key: 'grok', name: 'Grok Build', short: 'Grok', color: '#94a3b8', desc: '', desc_en: '', note: 'ccusage grok' },
  zcode: { key: 'zcode', name: 'ZCode', short: 'ZCode', color: '#818cf8', desc: '', desc_en: '', note: 'ccusage zcode' }
};

const FALLBACK_COLORS = ['#e07a4f', '#10b981', '#6366f1', '#a855f7', '#06b6d4', '#ec4899', '#3b82f6', '#f59e0b', '#84cc16', '#f97316'];

export function sourceMeta(key, index = 0) {
  if (SOURCE_META[key]) return SOURCE_META[key];
  const name = key.charAt(0).toUpperCase() + key.slice(1);
  return {
    key, name, short: name, color: FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    desc: '通过 ccusage 读取的本地来源。', desc_en: 'Local source parsed via ccusage.', note: `ccusage ${key}`
  };
}

export const FAMILY_COLORS = {
  'OpenAI': '#10b981', 'Anthropic': '#e07a4f', 'DeepSeek': '#3b82f6', '智谱 GLM': '#f59e0b',
  'Google': '#a855f7', '小米 MiMo': '#ec4899', 'OpenCode Go · HY4': '#6366f1', 'MiniMax': '#eab308',
  '月之暗面': '#8b5cf6', '豆包': '#14b8a6', '系统合成': '#64748b', '其他': '#94a3b8'
};

export function modelFamily(model) {
  const m = String(model || '').toLowerCase();
  if (m.startsWith('gpt-') || m.startsWith('codex') || m.startsWith('o1') || m.startsWith('o3') || m.startsWith('o4')) return 'OpenAI';
  if (m.startsWith('claude')) return 'Anthropic';
  if (m.startsWith('gemini')) return 'Google';
  if (m.startsWith('deepseek')) return 'DeepSeek';
  if (m.startsWith('glm') || m.startsWith('chatglm')) return '智谱 GLM';
  if (m.startsWith('minimax') || m.startsWith('muse')) return 'MiniMax';
  if (m.startsWith('mimo')) return '小米 MiMo';
  if (m.startsWith('hy4')) return 'OpenCode Go · HY4';
  if (m.startsWith('kimi')) return '月之暗面';
  if (m.startsWith('doubao')) return '豆包';
  if (m === '<synthetic>') return '系统合成';
  return '其他';
}

function fmtTokShort(n) {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return Math.round(n).toString();
}

function fmtTokZh(n) {
  n = Number(n) || 0;
  if (n >= 1e8) {
    const yi = n / 1e8;
    return (yi >= 1000 ? Math.round(yi).toString() : yi.toFixed(1)) + '亿';
  }
  if (n >= 1e4) {
    const wan = n / 1e4;
    return (wan >= 1000 ? Math.round(wan).toString() : wan.toFixed(1)) + '万';
  }
  return Math.round(n).toLocaleString('en-US');
}

/**
 * Deterministic bilingual persona rules derived strictly from usage shape.
 */
export function pickPersona({ agentsCount = 0, cacheShare = 0, topShare = 0, activeDays = 0, tokens = 0 }) {
  const tokStr = fmtTokShort(tokens);
  const tokZh = fmtTokZh(tokens);
  if (agentsCount >= 3 && cacheShare >= 92) {
    return {
      name: '上下文炼金术士', en: 'THE CONTEXT ALCHEMIST',
      tagline: `把 ${cacheShare.toFixed(1)}% 的上下文反复回炉，用缓存把 ${tokZh} token 压成一张能看的账单。`,
      tagline_en: `Recycled ${cacheShare.toFixed(1)}% of context via prompt cache, compressing ${tokStr} tokens into a survivable bill.`,
      traits: ['缓存重读：旧账反复过堂', `多线编排：${agentsCount} 个 Agent 同时开工`, '成本敏感：贵模型只留给硬任务', `验证驱动：${activeDays} 个活跃日都有记录`],
      traits_en: ['Cache maximizer: context reused relentlessly', `Multi-agent rig: ${agentsCount} coding agents in rotation`, 'Cost-aware routing across tiers', `Consistent shipping: ${activeDays} logged active days`]
    };
  }
  if (agentsCount >= 3) {
    return {
      name: '多线编排者', en: 'THE MULTI-AGENT CONDUCTOR',
      tagline: '一双手同时开了好几个工位，让不同 Agent 各干各的活。',
      tagline_en: `Orchestrating ${agentsCount} coding agents side by side — each tool assigned to what it does best.`,
      traits: [`多线并行：${agentsCount} 个 Agent`, `主力占比 ${topShare.toFixed(1)}%`, '工具换得勤，账还能合上', '边用边比较，边比较边迁移'],
      traits_en: [`${agentsCount} active agents in parallel`, `Primary agent share: ${topShare.toFixed(1)}%`, 'Tool-fluid yet auditable', 'Benchmarks in production, not slides']
    };
  }
  if (agentsCount === 1 && topShare >= 85) {
    return {
      name: '专一主力派', en: 'THE LOYALIST',
      tagline: '一个工位干到底，把熟悉的工具用成基础设施。',
      tagline_en: 'One cockpit from start to finish — turning a single agent into muscle memory.',
      traits: [`单一主力：${topShare.toFixed(1)}%`, `缓存重读 ${cacheShare.toFixed(1)}%`, '流程稳定，切换成本低', '账单集中，也更容易看懂'],
      traits_en: [`Single primary agent (${topShare.toFixed(1)}%)`, `Cache read ratio: ${cacheShare.toFixed(1)}%`, 'Zero tool-switching friction', 'Clean, unified receipt']
    };
  }
  if (activeDays >= 200) {
    return {
      name: '全年在线选手', en: 'THE RELENTLESS SHIPPER',
      tagline: `累计 ${activeDays} 个活跃日，把 AI 用成日常基础设施。`,
      tagline_en: `${activeDays} active days logged — AI is no longer an experiment, it is your compiler.`,
      traits: [`活跃日 ${activeDays} 天`, `缓存重读 ${cacheShare.toFixed(1)}%`, '稳定输出，偶尔爆发', '不用工具反而不习惯'],
      traits_en: [`${activeDays} active days`, `Cache read: ${cacheShare.toFixed(1)}%`, 'High baseline cadence with bursts', 'Ships every week without drama']
    };
  }
  return {
    name: '稳健建造者', en: 'THE STEADY BUILDER',
    tagline: '不追求最猛的单日峰值，按自己的节奏把活干完。',
    tagline_en: 'No vanity token spikes — steady, intentional sessions that get real code shipped.',
    traits: [`活跃日 ${activeDays} 天`, `${agentsCount} 个 Agent 协作`, `缓存重读 ${cacheShare.toFixed(1)}%`, '用得上就用，不迷信模型'],
    traits_en: [`${activeDays} active days`, `${agentsCount} agents in the workflow`, `Cache read: ${cacheShare.toFixed(1)}%`, 'Pragmatic, model-agnostic builder']
  };
}

/**
 * Cold-humor, receipt-ready punchlines grounded strictly in real stats (no made-up numbers).
 */
export function buildPunchlines({ tokens = 0, cost = 0, cacheShare = 0, agentsCount = 1, activeDays = 1, bestStreak = 0, topAgent = '', peakTokens = 0 }) {
  const books = Math.max(1, Math.round(tokens / 400000));
  const tokStr = fmtTokShort(tokens);
  const tokZh = fmtTokZh(tokens);
  const peakStr = fmtTokShort(peakTokens);
  const peakZh = fmtTokZh(peakTokens);
  const zh = [
    cacheShare >= 85
      ? `缓存占比 ${cacheShare.toFixed(1)}% — AI 反复重读你的代码，比你自己还熟悉这个仓库。`
      : `一共烧掉 ${tokZh} tokens，大致相当于让 AI 通读了 ${books.toLocaleString('en-US')} 本长篇小说。`,
    agentsCount >= 3
      ? `同时雇了 ${agentsCount} 个 AI 赛博打工仔，最卷的是 ${topAgent || '主力 Agent'}。`
      : `连续 ${bestStreak || activeDays} 天没断过档，你和 AI 到底谁在 PUA 谁？`,
    cost >= 100
      ? `按 API 标价算值 $${Math.round(cost).toLocaleString('en-US')} — 还好用的是订阅，不然月底得喝西北风。`
      : `单日峰值干出 ${peakZh} tokens，那天到底是在改 Bug 还是在跟 AI 吵架？`,
    `每一笔 token 都有本地日志作证：你可以嘴硬“没怎么用 AI”，但收据不会撒谎。`
  ];
  const en = [
    cacheShare >= 85
      ? `${cacheShare.toFixed(1)}% cache read — your AI re-read your codebase more times than you ever will.`
      : `${tokStr} tokens burned — roughly equivalent to reading ${books.toLocaleString('en-US')} full-length novels.`,
    agentsCount >= 3
      ? `${agentsCount} coding agents on payroll at once; ${topAgent || 'your main agent'} carried the heaviest shift.`
      : `${bestStreak || activeDays}-day streak without blinking. Who is managing whom here?`,
    cost >= 100
      ? `List-price API value: $${Math.round(cost).toLocaleString('en-US')}. Thank goodness for flat-rate subscriptions.`
      : `Peak day hit ${peakStr} tokens — shipping a launch or arguing with a stubborn lint error?`,
    `Every token verified from local logs. You can claim you barely used AI; the receipt says otherwise.`
  ];
  return { zh, en };
}

export const TOKEN_RULE = 'total 以 ccusage 各来源的 totalTokens 为准；四项拆解 = 新输入 + 缓存读取 + 缓存写入 + 输出，全部来自各工具本地日志中记录的 provider usage 字段（不是本地 tokenizer 估算）。多数来源四项之和等于 totalTokens；OpenCode / Antigravity 等来源的 totalTokens 可能包含 reasoning token 或采用不同口径，差额列为「未拆解 / 推理差额」，不强行配平。模型排行按 modelBreakdowns 汇总，其合计与 totalTokens 的差额不会归入任何模型。';
export const TOKEN_RULE_EN = 'Totals follow ccusage totalTokens per source. The 4-part split (fresh input + cache read + cache write + output) comes straight from provider usage fields in local logs — never guessed by a tokenizer. Any delta (e.g. reasoning tokens in OpenCode/Antigravity) is disclosed explicitly as Unattributed / Reasoning Delta instead of silently rebalanced.';
export const COST_RULE = '费用是“混合口径”的估算价值：通过 ccusage 按 API 标价计算（ccusage 的内置价格表），不是订阅实付，也不包含免费额度、套餐内含时长或中转站折扣。不能横向用费用占比推真实单价。';
export const COST_RULE_EN = 'Cost figures are estimated API list-price values (or log-recorded costUSD) from ccusage, NOT actual subscription out-of-pocket spend. Flat plans, free tiers, and relay discounts can diverge substantially.';

export const AUDIT_LIMITS = [
  '只统计本机日志里仍然存在的记录；换过电脑、清过日志或没开启记录的部分不会出现，也不会补零或凭空估算。',
  '仅统计选定时间窗口内的记录；未来日期不预测，缺数据不补零。',
  '不同工具的 token 字段口径并不完全一致：多数来源的 totalTokens 与“四项相加”一致，OpenCode / Antigravity 等可能包含 reasoning token。本工具直接使用 ccusage 给出的 totalTokens，并在模型明细中按 modelBreakdowns 汇总。',
  '费用不是账单。订阅（Claude Pro / ChatGPT 套餐等）、免费模型、账号池或中转站都可能让真实支出与 API 估算差很多。',
  '同一段对话被复制到多个会话文件时，不同工具的原始日志可能重复记录；本工具依赖 ccusage 的官方去重逻辑，不会额外二次纠重。'
];

export const AUDIT_LIMITS_EN = [
  'Only local logs still present on this machine are counted; wiped logs or other machines are never fabricated.',
  'Scoped strictly to the selected date window; missing days are never backfilled with synthetic values.',
  'Provider accounting varies slightly (e.g. reasoning tokens); residuals are disclosed verbatim rather than smoothed away.',
  'API list-price estimates are not billing statements — subscriptions, free tiers, and proxies change real spend.',
  'Deduplication relies on ccusage upstream rules; manually copied transcripts across tools are not re-deduped.'
];

export function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
export function safeDiv(a, b) { return b ? a / b : 0; }
