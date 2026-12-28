import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const num = v => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function safeHex(color, fallback = '#64748b') {
  const s = String(color || '').trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : fallback;
}

export function fmtInt(n) {
  return Math.round(num(n)).toLocaleString('en-US');
}

export function fmtTok(n, lang = 'en') {
  const v = num(n);
  if (lang === 'zh') {
    if (v >= 1e8) {
      const yi = v / 1e8;
      return (yi >= 1000 ? Math.round(yi).toString() : yi.toFixed(1)) + '亿';
    }
    if (v >= 1e4) {
      const wan = v / 1e4;
      return (wan >= 1000 ? Math.round(wan).toString() : wan.toFixed(1)) + '万';
    }
    return Math.round(v).toLocaleString('en-US');
  }
  if (v >= 1e12) return (v / 1e12).toFixed(2) + 'T';
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
  return String(Math.round(v));
}

export function fmtTokParts(n, lang = 'zh') {
  const v = num(n);
  if (lang === 'zh') {
    if (v >= 1e8) {
      const yi = v / 1e8;
      return { value: yi >= 1000 ? Math.round(yi).toString() : yi.toFixed(1), unit: '亿' };
    }
    if (v >= 1e4) {
      const wan = v / 1e4;
      return { value: wan >= 1000 ? Math.round(wan).toString() : wan.toFixed(1), unit: '万' };
    }
    return { value: Math.round(v).toLocaleString('en-US'), unit: '' };
  }
  if (v >= 1e12) return { value: (v / 1e12).toFixed(2), unit: 'T' };
  if (v >= 1e9) return { value: (v / 1e9).toFixed(2), unit: 'B' };
  if (v >= 1e6) return { value: (v / 1e6).toFixed(1), unit: 'M' };
  if (v >= 1e3) return { value: (v / 1e3).toFixed(1), unit: 'K' };
  return { value: String(Math.round(v)), unit: '' };
}

export function fmtUsd(n, digits = 2) {
  const v = num(n);
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtUsdCompact(n) {
  const v = num(n);
  if (v >= 10000) return '$' + (v / 1000).toFixed(1) + 'k';
  if (v >= 1000) return '$' + Math.round(v).toLocaleString('en-US');
  return fmtUsd(v, 2);
}

const MONEY_RE = /(?:(?:[$¥€£]|USD|CNY|RMB)\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\d[\d,]*(?:\.\d+)?\s?(?:美元|美金|人民币|元|USD|CNY|RMB))/gi;
const VENDOR_MODEL_RE = /\b(?:claude[\w.-]*|opus[\w.-]*|sonnet[\w.-]*|haiku[\w.-]*|gpt-[\w.-]+|o[134]-[\w.-]+|deepseek[\w.-]*|gemini[\w.-]*|glm[\w.-]*|minimax[\w.-]*|kimi[\w.-]*|mimo[\w.-]*|doubao[\w.-]*|hy4[\w.-]*)\b/gi;

export function redactText(text, { hideUsd = false, hideModels = false, models = [], lang = 'zh', redactVendors = false } = {}) {
  let out = String(text == null ? '' : text);
  if (hideUsd) out = out.replace(MONEY_RE, '••••');
  if (hideModels) {
    const ph = lang === 'en' ? 'Top Model' : '主力模型';
    if (Array.isArray(models)) {
      const sorted = models
        .filter(m => m && m.model)
        .map(m => String(m.model))
        .sort((a, b) => b.length - a.length);
      for (const name of sorted) {
        out = out.split(name).join(ph);
      }
    }
    if (redactVendors) {
      out = out.replace(VENDOR_MODEL_RE, ph);
    }
  }
  return out;
}

export function maskModelName(model, idx = 0, { hideModels = false, lang = 'zh' } = {}) {
  if (!hideModels) return String(model || '—');
  return lang === 'en' ? `Model #${idx + 1}` : `模型 #${idx + 1}`;
}

export function maskFamilyName(family, idx = 0, { hideModels = false, lang = 'zh' } = {}) {
  if (!hideModels) return String(family || '—');
  return lang === 'en' ? `Family #${idx + 1}` : `模型家族 #${idx + 1}`;
}

/**
 * Compute grounded life-scale comparisons for social cards.
 * Never exposes USD-derived Latte Index when hideUsd is enabled.
 */
export function lifeScale(tokens, cost, lang = 'zh', { hideUsd = false } = {}) {
  const t = num(tokens);
  const novels = Math.max(1, Math.round(t / 400_000)); // ~400K tokens per thick novel
  const pages = Math.max(1, Math.round(t / 500));
  const codeLines = Math.max(1, Math.round(t / 15)); // ~15 tokens per line of code
  const coffees = Math.max(1, Math.round(num(cost) / 4.5));

  if (lang === 'en') {
    const third = hideUsd
      ? { label: 'Code context', value: fmtTok(codeLines, 'en'), sub: 'lines of code equiv. (~15 tok/line)' }
      : { label: 'Latte index', value: `${fmtInt(coffees)} cups`, sub: 'at $4.50 list-price equivalent' };
    return [
      { label: 'Novels read', value: `${fmtInt(novels)}×`, sub: 'books incl. cached reads (~400K tok/bk)' },
      { label: 'Book pages', value: fmtTok(pages, 'en'), sub: 'A4 pages of context (~500 tok/pg)' },
      third
    ];
  }
  const thirdZh = hideUsd
    ? { label: '等效代码量', value: `${fmtTok(codeLines, 'zh')}行`, sub: '按约 15 token/行代码上下文折算' }
    : { label: '拿铁指数', value: `${fmtInt(coffees)} 杯`, sub: '按 API 标价折合咖啡杯数（非实付）' };
  return [
    { label: '相当于通读', value: `${fmtInt(novels)} 本`, sub: '长篇小说，含缓存重读（40万 tok/本）' },
    { label: '文字体量', value: `${fmtTok(pages, 'zh')}页`, sub: 'A4 纸文本（按 500 token/页折算）' },
    thirdZh
  ];
}

/**
 * Normalize & defensively sanitize embedded or dropped-in report JSON.
 */
export function sanitizeReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const r = structuredClone ? structuredClone(raw) : JSON.parse(JSON.stringify(raw));
  r.meta = (r.meta && typeof r.meta === 'object') ? r.meta : {};
  r.meta.year = String(r.meta.year || new Date().getFullYear()).replace(/[^\d]/g, '').slice(0, 4) || String(new Date().getFullYear());
  r.meta.mode = r.meta.mode === 'demo' ? 'demo' : 'local';
  r.meta.lang = r.meta.lang === 'en' ? 'en' : 'zh';
  r.meta.handle = String(r.meta.handle || '').slice(0, 40);
  r.meta.style = ['bento', 'receipt', 'editorial', 'boarding', 'terminal'].includes(r.meta.style) ? r.meta.style : 'bento';
  r.meta.paid = r.meta.paid != null && Number.isFinite(Number(r.meta.paid)) ? Number(r.meta.paid) : null;

  r.totals = (r.totals && typeof r.totals === 'object') ? r.totals : {};
  r.totals.tokens = num(r.totals.tokens);
  r.totals.cost = num(r.totals.cost);
  r.totals.active_days = num(r.totals.active_days);
  r.totals.sessions = r.totals.sessions != null ? num(r.totals.sessions) : null;
  r.totals.prompts = r.totals.prompts != null ? num(r.totals.prompts) : null;
  r.totals.tools = r.totals.tools != null ? num(r.totals.tools) : null;
  r.totals.fresh = num(r.totals.fresh);
  r.totals.cache_read = num(r.totals.cache_read);
  r.totals.cache_write = num(r.totals.cache_write);
  r.totals.output = num(r.totals.output);
  r.totals.cache_share = num(r.totals.cache_share);
  r.totals.unattributed = num(r.totals.unattributed);
  r.totals.model_tokens = num(r.totals.model_tokens || r.totals.tokens);
  r.totals.models_count = num(r.totals.models_count);
  r.totals.avg_tokens_per_active_day = num(r.totals.avg_tokens_per_active_day);
  r.totals.top_model = String(r.totals.top_model || '—');
  r.totals.top_model_tokens = num(r.totals.top_model_tokens);
  r.totals.top_model_share = num(r.totals.top_model_share);
  r.totals.best_streak = (r.totals.best_streak && typeof r.totals.best_streak === 'object')
    ? { days: num(r.totals.best_streak.days), start: String(r.totals.best_streak.start || ''), end: String(r.totals.best_streak.end || '') }
    : { days: 0, start: '', end: '' };
  r.totals.peak_day = (r.totals.peak_day && typeof r.totals.peak_day === 'object')
    ? { date: String(r.totals.peak_day.date || '—'), tokens: num(r.totals.peak_day.tokens), cost: num(r.totals.peak_day.cost) }
    : null;

  r.agents = Array.isArray(r.agents) ? r.agents.filter(a => a && typeof a === 'object').map((a, i) => ({
    ...a,
    key: String(a.key || `agent-${i}`),
    name: String(a.name || a.key || `Agent ${i + 1}`),
    short: String(a.short || a.name || `A${i + 1}`),
    color: safeHex(a.color, ['#e07a4f', '#10b981', '#6366f1', '#a855f7', '#06b6d4', '#ec4899'][i % 6]),
    tokens: num(a.tokens),
    cost: num(a.cost),
    share_tokens: num(a.share_tokens),
    share_cost: num(a.share_cost),
    active_days: num(a.active_days),
    sessions: a.sessions != null ? num(a.sessions) : null,
    monthly_tokens: Array.isArray(a.monthly_tokens) ? a.monthly_tokens.map(num) : [],
    monthly_cost: Array.isArray(a.monthly_cost) ? a.monthly_cost.map(num) : [],
    top_models: Array.isArray(a.top_models) ? a.top_models.filter(m => m && typeof m === 'object').map(m => ({
      model: String(m.model || 'unknown'),
      tokens: num(m.tokens),
      family: String(m.family || '其他')
    })) : []
  })) : [];

  r.models = Array.isArray(r.models) ? r.models.filter(m => m && typeof m === 'object').map(m => ({
    ...m,
    model: String(m.model || 'unknown'),
    family: String(m.family || '其他'),
    tokens: num(m.tokens),
    share: num(m.share),
    agents: Array.isArray(m.agents) ? m.agents.map(String) : []
  })) : [];
  if (!r.totals.models_count) r.totals.models_count = r.models.length;

  r.families = Array.isArray(r.families) ? r.families.filter(f => f && typeof f === 'object').map((f, i) => ({
    ...f,
    family: String(f.family || '其他'),
    tokens: num(f.tokens),
    share: num(f.share),
    color: safeHex(f.color, ['#10b981', '#e07a4f', '#3b82f6', '#f59e0b', '#a855f7', '#ec4899'][i % 6])
  })) : [];

  r.daily = Array.isArray(r.daily) ? r.daily
    .filter(d => d && typeof d === 'object')
    .map(d => ({
      date: String(d.date || ''),
      tokens: num(d.tokens),
      cost: num(d.cost)
    }))
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d.date))
    .sort((a, b) => a.date.localeCompare(b.date)) : [];

  const rawM = (r.monthly && typeof r.monthly === 'object') ? r.monthly : {};
  r.monthly = {
    labels: Array.isArray(rawM.labels) ? rawM.labels.map(String) : [],
    tokens_total: Array.isArray(rawM.tokens_total) ? rawM.tokens_total.map(num) : [],
    cost_total: Array.isArray(rawM.cost_total) ? rawM.cost_total.map(num) : [],
    by_agent: (rawM.by_agent && typeof rawM.by_agent === 'object') ? rawM.by_agent : {}
  };

  r.first_use = (r.first_use && typeof r.first_use === 'object') ? r.first_use : {
    first_date: r.daily[0]?.date || `${r.meta.year}-01-01`,
    first_at: r.daily[0]?.date || `${r.meta.year}-01-01`,
    day_number: Math.max(1, r.totals.active_days),
    in_window: false
  };

  r.superlatives = (r.superlatives && typeof r.superlatives === 'object') ? r.superlatives : {};
  r.persona = (r.persona && typeof r.persona === 'object') ? {
    ...r.persona,
    name: String(r.persona.name || '稳健建造者'),
    en: String(r.persona.en || 'THE STEADY BUILDER'),
    tagline: String(r.persona.tagline || ''),
    tagline_en: String(r.persona.tagline_en || r.persona.tagline || ''),
    traits: Array.isArray(r.persona.traits) ? r.persona.traits.map(String) : [],
    traits_en: Array.isArray(r.persona.traits_en) ? r.persona.traits_en.map(String) : []
  } : { name: '稳健建造者', en: 'THE STEADY BUILDER', tagline: '', tagline_en: '', traits: [], traits_en: [] };

  r.audit = (r.audit && typeof r.audit === 'object') ? r.audit : { sources: [], checks: [], limitations: [] };

  if (!r.meta.period || typeof r.meta.period !== 'object') {
    const first = r.daily[0]?.date || `${r.meta.year}-01-01`;
    const last = r.daily[r.daily.length - 1]?.date || r.meta.as_of || `${r.meta.year}-12-31`;
    r.meta.period = {
      kind: 'year',
      since: first,
      until: last,
      span_days: Math.max(1, r.daily.length),
      label_zh: `${r.meta.year} 年度`,
      label_en: `${r.meta.year} Year in Review`
    };
  }

  if (!r.punchlines || typeof r.punchlines !== 'object' || !Array.isArray(r.punchlines.zh) || !Array.isArray(r.punchlines.en)) {
    const cacheStr = r.totals.cache_share.toFixed(1);
    r.punchlines = {
      zh: [
        `缓存占比 ${cacheStr}% — AI 反复重读你的代码，比你自己还熟悉这个仓库。`,
        `一共动用了 ${r.agents.length} 个 AI 工具，每一笔 token 都有本地日志作证。`,
        `按 API 标价折算 ${fmtUsd(r.totals.cost)}，还好没全按官方按量计费。`,
        `你可以嘴硬“没怎么用 AI”，但热敏小票不会撒谎。`
      ],
      en: [
        `${cacheStr}% cache read — your AI re-read your repo more times than you ever will.`,
        `${r.agents.length} coding agents verified straight from local logs. Zero cloud uploads.`,
        `${fmtUsd(r.totals.cost)} in API list value — flat-rate subscriptions earned their keep.`,
        `You can claim you barely used AI. The receipt disagrees.`
      ]
    };
  }
  return r;
}

/**
 * Convert daily array into react-activity-calendar entries (level 0..4).
 * For multi-year windows (>371 days), slices the MOST RECENT 371 days ending at `until`
 * so --range all always shows up-to-date activity instead of truncating at the start.
 */
export function buildHeatmapData(daily, since, until, maxDays = 371) {
  if (!Array.isArray(daily) || daily.length === 0) return [];
  const map = new Map(daily.map(d => [d.date, d]));
  const rawStart = since || daily[0].date;
  const endStr = until || daily[daily.length - 1].date;
  const values = daily.map(d => d.tokens).filter(v => v > 0).sort((a, b) => a - b);
  const q = p => values[Math.min(values.length - 1, Math.floor(values.length * p))] || 1;
  const t1 = q(0.25), t2 = q(0.5), t3 = q(0.78);

  const end = new Date(endStr + 'T00:00:00Z');
  let cur = new Date(rawStart + 'T00:00:00Z');
  const minStart = new Date(end.getTime() - (maxDays - 1) * 86400000);
  if (cur < minStart) cur = minStart;

  const out = [];
  let guard = 0;
  while (cur <= end && guard++ < maxDays + 1) {
    const iso = cur.toISOString().slice(0, 10);
    const rec = map.get(iso);
    const tok = rec ? rec.tokens : 0;
    let level = 0;
    if (tok > 0) level = tok >= t3 ? 4 : (tok >= t2 ? 3 : (tok >= t1 ? 2 : 1));
    out.push({ date: iso, count: tok, level });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}
