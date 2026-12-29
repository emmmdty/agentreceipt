import { MONEY_RE, VENDOR_MODEL_RE, redactText, maskModelName, maskFamilyName, applyReportPrivacy } from './privacy.js';

export { MONEY_RE, VENDOR_MODEL_RE, redactText, maskModelName, maskFamilyName, applyReportPrivacy };

export const num = v => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const optNum = v => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const optStr = v => (v == null || v === '' ? null : String(v));

const isObj = v => Boolean(v && typeof v === 'object' && !Array.isArray(v));

export function fmtDuration(minutes, lang = 'zh') {
  const m = Math.round(num(minutes));
  if (m >= 60) {
    const h = (m / 60).toFixed(1).replace(/\.0$/, '');
    return lang === 'en' ? `${h}h` : `${h} 小时`;
  }
  return lang === 'en' ? `${m}m` : `${m} 分钟`;
}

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

function sanitizePersona(rawP) {
  if (!isObj(rawP)) {
    return {
      id: null,
      name: '稳健建造者',
      en: 'THE STEADY BUILDER',
      badge: '',
      badge_en: '',
      tagline: '',
      tagline_en: '',
      traits: [],
      traits_en: [],
      confidence: null,
      basis: null,
      evidence: [],
      secondary: null,
      scores: [],
      catalog: []
    };
  }
  const conf = ['high', 'medium', 'basic'].includes(rawP.confidence) ? rawP.confidence : null;
  const basis = ['full_signals', 'partial_signals', 'tokens_only'].includes(rawP.basis) ? rawP.basis : null;
  const evidence = Array.isArray(rawP.evidence)
    ? rawP.evidence.filter(isObj).map((ev, i) => ({
      key: String(ev.key || `ev-${i}`),
      label: String(ev.label || ev.label_en || ''),
      label_en: String(ev.label_en || ev.label || ''),
      value: String(ev.value ?? ''),
      detail: String(ev.detail || ev.detail_en || ''),
      detail_en: String(ev.detail_en || ev.detail || '')
    }))
    : [];
  const secondary = isObj(rawP.secondary)
    ? {
      id: optStr(rawP.secondary.id),
      name: String(rawP.secondary.name || rawP.secondary.en || ''),
      en: String(rawP.secondary.en || rawP.secondary.name || ''),
      reason: String(rawP.secondary.reason || rawP.secondary.reason_en || ''),
      reason_en: String(rawP.secondary.reason_en || rawP.secondary.reason || '')
    }
    : null;
  const scores = Array.isArray(rawP.scores)
    ? rawP.scores.filter(isObj).map((sc, i) => ({
      id: String(sc.id || `arch-${i}`),
      name: String(sc.name || sc.en || ''),
      en: String(sc.en || sc.name || ''),
      score: Math.max(0, Math.min(100, num(sc.score))),
      matched_rule: String(sc.matched_rule || sc.matched_rule_en || ''),
      matched_rule_en: String(sc.matched_rule_en || sc.matched_rule || '')
    }))
    : [];
  const catalog = Array.isArray(rawP.catalog)
    ? rawP.catalog.filter(isObj).map((ct, i) => ({
      id: String(ct.id || `cat-${i}`),
      name: String(ct.name || ct.en || ''),
      en: String(ct.en || ct.name || ''),
      badge: String(ct.badge || ''),
      badge_en: String(ct.badge_en || ct.badge || ''),
      summary: String(ct.summary || ct.summary_en || ''),
      summary_en: String(ct.summary_en || ct.summary || ''),
      criteria: String(ct.criteria || ct.criteria_en || ''),
      criteria_en: String(ct.criteria_en || ct.criteria || ''),
      score: Math.max(0, Math.min(100, num(ct.score))),
      qualified: Boolean(ct.qualified),
      matched_rule: String(ct.matched_rule || ct.matched_rule_en || ''),
      matched_rule_en: String(ct.matched_rule_en || ct.matched_rule || '')
    }))
    : [];
  return {
    ...rawP,
    catalog,
    id: optStr(rawP.id),
    name: String(rawP.name || '稳健建造者'),
    en: String(rawP.en || 'THE STEADY BUILDER'),
    badge: String(rawP.badge || ''),
    badge_en: String(rawP.badge_en || rawP.badge || ''),
    tagline: String(rawP.tagline || ''),
    tagline_en: String(rawP.tagline_en || rawP.tagline || ''),
    traits: Array.isArray(rawP.traits) ? rawP.traits.filter(x => x != null).map(String) : [],
    traits_en: Array.isArray(rawP.traits_en) ? rawP.traits_en.filter(x => x != null).map(String) : [],
    confidence: conf,
    basis,
    evidence,
    secondary: secondary && (secondary.name || secondary.en) ? secondary : null,
    scores
  };
}

function sanitizeProfile(raw) {
  if (!isObj(raw)) return null;
  const rawPriv = isObj(raw.privacy) ? raw.privacy : {};
  const privacy = {
    projects_mode: rawPriv.projects_mode === 'sanitized_names' ? 'sanitized_names' : 'anonymized',
    quotes_included: Boolean(rawPriv.quotes_included),
    redacted_secrets_count: Math.max(0, Math.round(num(rawPriv.redacted_secrets_count))),
    redacted_paths_count: Math.max(0, Math.round(num(rawPriv.redacted_paths_count)))
  };

  const rawCov = isObj(raw.coverage) ? raw.coverage : {};
  const rawCaps = isObj(rawCov.capabilities) ? rawCov.capabilities : {};
  const sources_scanned = Array.isArray(rawCov.sources_scanned)
    ? rawCov.sources_scanned.filter(isObj).map((s, i) => ({
      key: String(s.key || `src-${i}`),
      name: String(s.name || s.key || `Source ${i + 1}`),
      status: ['scanned', 'sampled', 'metadata_only', 'not_found', 'unavailable'].includes(s.status) ? s.status : 'not_found',
      capabilities: Array.isArray(s.capabilities) ? s.capabilities.filter(x => x != null).map(String) : [],
      sessions_scanned: Math.max(0, Math.round(num(s.sessions_scanned))),
      messages_total: Math.max(0, Math.round(num(s.messages_total))),
      messages_sampled: Math.max(0, Math.round(num(s.messages_sampled))),
      truncated: Boolean(s.truncated),
      note: String(s.note || s.note_en || ''),
      note_en: String(s.note_en || s.note || '')
    }))
    : [];

  const rawR = isObj(raw.rhythm) ? raw.rhythm : {};
  const hourly = Array.isArray(rawR.hourly) && rawR.hourly.length === 24
    ? rawR.hourly.map(v => Math.max(0, num(v)))
    : null;
  const weekday_hourly = Array.isArray(rawR.weekday_hourly) && rawR.weekday_hourly.length === 7 &&
    rawR.weekday_hourly.every(row => Array.isArray(row) && row.length === 24)
    ? rawR.weekday_hourly.map(row => row.map(v => Math.max(0, num(v))))
    : null;
  const rawPeak = optNum(rawR.peak_hour);
  const peak_hour = rawPeak != null && rawPeak >= 0 && rawPeak <= 23 ? Math.round(rawPeak) : null;
  const rawStreaks = isObj(rawR.active_streaks) ? rawR.active_streaks : {};
  const rhythm = {
    hourly,
    weekday_hourly,
    peak_hour,
    peak_window: optStr(rawR.peak_window),
    peak_window_label: optStr(rawR.peak_window_label),
    peak_window_label_en: optStr(rawR.peak_window_label_en),
    chronotype: optStr(rawR.chronotype),
    chronotype_label: optStr(rawR.chronotype_label),
    chronotype_label_en: optStr(rawR.chronotype_label_en),
    late_night_share: optNum(rawR.late_night_share),
    early_morning_share: optNum(rawR.early_morning_share),
    weekend_share: optNum(rawR.weekend_share),
    weekend_basis: rawR.weekend_basis === 'events' ? 'events' : 'tokens',
    latest_night: optStr(rawR.latest_night),
    longest_session_min: optNum(rawR.longest_session_min),
    median_session_min: optNum(rawR.median_session_min),
    long_session_count: optNum(rawR.long_session_count),
    parallel_agent_days: Math.max(0, Math.round(num(rawR.parallel_agent_days))),
    parallel_agent_share: Math.max(0, num(rawR.parallel_agent_share)),
    max_agents_same_day: Math.max(0, Math.round(num(rawR.max_agents_same_day))),
    active_streaks: {
      best_days: Math.max(0, Math.round(num(rawStreaks.best_days))),
      current_days: Math.max(0, Math.round(num(rawStreaks.current_days))),
      longest_gap_days: Math.max(0, Math.round(num(rawStreaks.longest_gap_days))),
      comeback_count: Math.max(0, Math.round(num(rawStreaks.comeback_count)))
    }
  };

  const rawCollab = isObj(raw.collaboration) ? raw.collaboration : {};
  const rawSig = isObj(rawCollab.signals) ? rawCollab.signals : null;
  let signals = null;
  if (rawSig) {
    signals = {};
    for (const k of ['polite', 'directive', 'urgency', 'correction', 'verification', 'delegation', 'frustration']) {
      if (isObj(rawSig[k])) {
        signals[k] = { count: Math.max(0, Math.round(num(rawSig[k].count))), rate: Math.max(0, num(rawSig[k].rate)) };
      }
    }
    if (Object.keys(signals).length === 0) signals = null;
  }
  const rawReas = isObj(rawCollab.reasoning_effort) ? rawCollab.reasoning_effort : null;
  const reasoning_effort = rawReas && Array.isArray(rawReas.distribution)
    ? {
      total: Math.max(0, Math.round(num(rawReas.total))),
      basis: String(rawReas.basis || 'threads'),
      high_share: Math.max(0, num(rawReas.high_share)),
      distribution: rawReas.distribution.filter(isObj).map(d => ({
        level: String(d.level || 'unknown'),
        count: Math.max(0, Math.round(num(d.count))),
        share: Math.max(0, num(d.share))
      }))
    }
    : null;
  const collaboration = {
    messages_total: optNum(rawCollab.messages_total),
    messages_analyzed: optNum(rawCollab.messages_analyzed),
    avg_chars: optNum(rawCollab.avg_chars),
    median_chars: optNum(rawCollab.median_chars),
    short_command_share: optNum(rawCollab.short_command_share),
    long_spec_share: optNum(rawCollab.long_spec_share),
    question_share: optNum(rawCollab.question_share),
    bilingual_en_share: optNum(rawCollab.bilingual_en_share),
    signals,
    style_tags: Array.isArray(rawCollab.style_tags)
      ? rawCollab.style_tags.filter(isObj).map((tag, i) => ({
        id: String(tag.id || `tag-${i}`),
        label: String(tag.label || tag.label_en || ''),
        label_en: String(tag.label_en || tag.label || ''),
        evidence: String(tag.evidence || tag.evidence_en || ''),
        evidence_en: String(tag.evidence_en || tag.evidence || '')
      }))
      : [],
    tool_calls_total: optNum(rawCollab.tool_calls_total),
    tool_sessions_scanned: optNum(rawCollab.tool_sessions_scanned),
    top_tools: Array.isArray(rawCollab.top_tools)
      ? rawCollab.top_tools.filter(isObj).map(t => ({
        name: String(t.name || 'tool'),
        count: Math.max(0, Math.round(num(t.count))),
        category: String(t.category || 'other')
      }))
      : [],
    tool_categories: Array.isArray(rawCollab.tool_categories)
      ? rawCollab.tool_categories.filter(isObj).map(c => ({
        key: String(c.key || 'other'),
        label: String(c.label || c.label_en || c.key || ''),
        label_en: String(c.label_en || c.label || c.key || ''),
        count: Math.max(0, Math.round(num(c.count))),
        share: Math.max(0, num(c.share))
      }))
      : [],
    subagents_total: optNum(rawCollab.subagents_total),
    slash_commands_total: optNum(rawCollab.slash_commands_total),
    top_slash_commands: Array.isArray(rawCollab.top_slash_commands)
      ? rawCollab.top_slash_commands.filter(isObj).map(c => ({
        command: String(c.command || '/'),
        count: Math.max(0, Math.round(num(c.count)))
      }))
      : [],
    reasoning_effort,
    agent_migrations: Array.isArray(rawCollab.agent_migrations)
      ? rawCollab.agent_migrations.filter(isObj).map(m => ({
        month: String(m.month || ''),
        kind: String(m.kind || 'agent_shift'),
        from: optStr(m.from),
        to: String(m.to || ''),
        summary: String(m.summary || m.summary_en || ''),
        summary_en: String(m.summary_en || m.summary || '')
      }))
      : [],
    quotes: Array.isArray(rawCollab.quotes)
      ? rawCollab.quotes.filter(isObj).map(q => {
        const text = String(q.text || '');
        const rawCount = optNum(q.count);
        const rawChars = optNum(q.chars);
        return {
          text,
          count: rawCount != null && rawCount >= 1 ? Math.round(rawCount) : 1,
          chars: rawChars != null && rawChars > 0 ? Math.round(rawChars) : text.length,
          source: String(q.source || '')
        };
      }).filter(q => q.text.length > 0)
      : []
  };

  const rawFocus = isObj(raw.focus) ? raw.focus : {};
  const focus = {
    keywords: Array.isArray(rawFocus.keywords)
      ? rawFocus.keywords.filter(isObj).map(k => ({
        term: String(k.term || ''),
        count: Math.max(0, Math.round(num(k.count))),
        category: String(k.category || 'general')
      })).filter(k => k.term.length > 0)
      : [],
    domains: Array.isArray(rawFocus.domains)
      ? rawFocus.domains.filter(isObj).map((d, i) => ({
        key: String(d.key || `dom-${i}`),
        label: String(d.label || d.label_en || ''),
        label_en: String(d.label_en || d.label || ''),
        signals: Math.max(0, Math.round(num(d.signals))),
        share: Math.max(0, num(d.share))
      }))
      : [],
    languages: Array.isArray(rawFocus.languages)
      ? rawFocus.languages.filter(isObj).map(l => ({
        name: String(l.name || 'Other'),
        count: Math.max(0, Math.round(num(l.count))),
        share: Math.max(0, num(l.share))
      }))
      : [],
    projects_count: optNum(rawFocus.projects_count),
    projects: Array.isArray(rawFocus.projects)
      ? rawFocus.projects.filter(isObj).map((p, i) => ({
        slot: String(p.slot || `Project ${String.fromCharCode(65 + i)}`),
        slot_zh: String(p.slot_zh || `项目 ${String.fromCharCode(65 + i)}`),
        name: optStr(p.name),
        domain: optStr(p.domain),
        domain_zh: optStr(p.domain_zh),
        sessions: Math.max(0, Math.round(num(p.sessions))),
        share: Math.max(0, num(p.share)),
        agents: Array.isArray(p.agents) ? p.agents.filter(x => x != null).map(String) : []
      }))
      : []
  };

  const rawNarr = isObj(raw.narrative) ? raw.narrative : {};
  const rawRoasts = isObj(rawNarr.roasts) ? rawNarr.roasts : {};
  const rawLetter = isObj(rawNarr.ai_letter) ? rawNarr.ai_letter : null;
  const narrative = {
    monthly_highlights: Array.isArray(rawNarr.monthly_highlights)
      ? rawNarr.monthly_highlights.filter(isObj).map(h => ({
        month: String(h.month || ''),
        tokens: Math.max(0, Math.round(num(h.tokens))),
        top_agent: String(h.top_agent || '—'),
        top_agent_share: Math.max(0, num(h.top_agent_share)),
        tag: String(h.tag || h.tag_en || ''),
        tag_en: String(h.tag_en || h.tag || ''),
        summary: String(h.summary || h.summary_en || ''),
        summary_en: String(h.summary_en || h.summary || '')
      }))
      : [],
    achievements: Array.isArray(rawNarr.achievements)
      ? rawNarr.achievements.filter(isObj).map((a, i) => ({
        id: String(a.id || `ach-${i}`),
        tier: ['legendary', 'epic', 'rare', 'common'].includes(a.tier) ? a.tier : 'common',
        title: String(a.title || a.title_en || ''),
        title_en: String(a.title_en || a.title || ''),
        evidence: String(a.evidence || a.evidence_en || ''),
        evidence_en: String(a.evidence_en || a.evidence || '')
      }))
      : [],
    roasts: {
      zh: Array.isArray(rawRoasts.zh) ? rawRoasts.zh.filter(x => x != null).map(String) : [],
      en: Array.isArray(rawRoasts.en) ? rawRoasts.en.filter(x => x != null).map(String) : []
    },
    ai_letter: rawLetter
      ? {
        title: String(rawLetter.title || rawLetter.title_en || ''),
        title_en: String(rawLetter.title_en || rawLetter.title || ''),
        paragraphs: Array.isArray(rawLetter.paragraphs) ? rawLetter.paragraphs.filter(x => x != null).map(String) : [],
        paragraphs_en: Array.isArray(rawLetter.paragraphs_en) ? rawLetter.paragraphs_en.filter(x => x != null).map(String) : [],
        signoff: String(rawLetter.signoff || rawLetter.signoff_en || ''),
        signoff_en: String(rawLetter.signoff_en || rawLetter.signoff || '')
      }
      : null
  };

  const capabilities = {
    hourly_rhythm: Boolean(rawCaps.hourly_rhythm && hourly),
    session_duration: Boolean(rawCaps.session_duration && rhythm.longest_session_min != null),
    parallel_agents: Boolean(rawCaps.parallel_agents),
    chat_style: Boolean(rawCaps.chat_style && (collaboration.messages_analyzed || 0) > 0),
    tool_calls: Boolean(rawCaps.tool_calls && (collaboration.tool_calls_total || 0) > 0),
    subagents: Boolean(rawCaps.subagents && collaboration.subagents_total != null),
    slash_commands: Boolean(rawCaps.slash_commands && collaboration.slash_commands_total != null),
    reasoning_effort: Boolean(rawCaps.reasoning_effort && reasoning_effort),
    domains_keywords: Boolean(rawCaps.domains_keywords && (focus.keywords.length > 0 || focus.domains.length > 0)),
    projects: Boolean(rawCaps.projects && focus.projects.length > 0),
    quotes: Boolean(rawCaps.quotes && collaboration.quotes.length > 0)
  };

  const coverage = {
    level: ['rich', 'partial', 'tokens_only'].includes(rawCov.level) ? rawCov.level : 'tokens_only',
    profile_enabled: rawCov.profile_enabled !== false,
    sqlite_available: rawCov.sqlite_available == null ? null : Boolean(rawCov.sqlite_available),
    sources_scanned,
    capabilities,
    disclosures: Array.isArray(rawCov.disclosures) ? rawCov.disclosures.filter(x => x != null).map(String) : [],
    disclosures_en: Array.isArray(rawCov.disclosures_en) ? rawCov.disclosures_en.filter(x => x != null).map(String) : []
  };

  return {
    schema_version: Math.max(1, Math.round(num(raw.schema_version) || 1)),
    privacy,
    coverage,
    rhythm,
    collaboration,
    focus,
    narrative,
    merge_note: typeof raw.merge_note === 'string' ? raw.merge_note.slice(0, 240) : null
  };
}

/**
 * Normalize & defensively sanitize embedded or dropped-in report JSON.
 */
export function sanitizeReport(raw) {
  if (!isObj(raw)) return null;
  const r = structuredClone ? structuredClone(raw) : JSON.parse(JSON.stringify(raw));
  r.meta = isObj(r.meta) ? r.meta : {};
  r.meta.year = String(r.meta.year || new Date().getFullYear()).replace(/[^\d]/g, '').slice(0, 4) || String(new Date().getFullYear());
  r.meta.mode = ['demo', 'merged'].includes(r.meta.mode) ? r.meta.mode : 'local';
  r.meta.lang = r.meta.lang === 'en' ? 'en' : 'zh';
  r.meta.handle = String(r.meta.handle || '').slice(0, 40);
  r.meta.style = ['bento', 'receipt', 'editorial', 'boarding', 'terminal'].includes(r.meta.style) ? r.meta.style : 'bento';
  r.meta.paid = r.meta.paid != null && Number.isFinite(Number(r.meta.paid)) ? Number(r.meta.paid) : null;

  r.totals = isObj(r.totals) ? r.totals : {};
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
  r.totals.best_streak = isObj(r.totals.best_streak)
    ? { days: num(r.totals.best_streak.days), start: String(r.totals.best_streak.start || ''), end: String(r.totals.best_streak.end || '') }
    : { days: 0, start: '', end: '' };
  r.totals.peak_day = isObj(r.totals.peak_day)
    ? { date: String(r.totals.peak_day.date || '—'), tokens: num(r.totals.peak_day.tokens), cost: num(r.totals.peak_day.cost) }
    : null;

  r.agents = Array.isArray(r.agents) ? r.agents.filter(isObj).map((a, i) => ({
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
    top_models: Array.isArray(a.top_models) ? a.top_models.filter(isObj).map(m => ({
      model: String(m.model || 'unknown'),
      tokens: num(m.tokens),
      family: String(m.family || '其他')
    })) : []
  })) : [];

  r.models = Array.isArray(r.models) ? r.models.filter(isObj).map(m => ({
    ...m,
    model: String(m.model || 'unknown'),
    family: String(m.family || '其他'),
    tokens: num(m.tokens),
    share: num(m.share),
    agents: Array.isArray(m.agents) ? m.agents.map(String) : []
  })) : [];
  if (!r.totals.models_count) r.totals.models_count = r.models.length;

  r.families = Array.isArray(r.families) ? r.families.filter(isObj).map((f, i) => ({
    ...f,
    family: String(f.family || '其他'),
    tokens: num(f.tokens),
    share: num(f.share),
    color: safeHex(f.color, ['#10b981', '#e07a4f', '#3b82f6', '#f59e0b', '#a855f7', '#ec4899'][i % 6])
  })) : [];

  r.daily = Array.isArray(r.daily) ? r.daily
    .filter(isObj)
    .map(d => ({
      date: String(d.date || ''),
      tokens: num(d.tokens),
      cost: num(d.cost)
    }))
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d.date))
    .sort((a, b) => a.date.localeCompare(b.date)) : [];

  const rawM = isObj(r.monthly) ? r.monthly : {};
  r.monthly = {
    labels: Array.isArray(rawM.labels) ? rawM.labels.map(String) : [],
    tokens_total: Array.isArray(rawM.tokens_total) ? rawM.tokens_total.map(num) : [],
    cost_total: Array.isArray(rawM.cost_total) ? rawM.cost_total.map(num) : [],
    by_agent: isObj(rawM.by_agent) ? rawM.by_agent : {}
  };

  r.first_use = isObj(r.first_use) ? r.first_use : {
    first_date: r.daily[0]?.date || `${r.meta.year}-01-01`,
    first_at: r.daily[0]?.date || `${r.meta.year}-01-01`,
    day_number: Math.max(1, r.totals.active_days),
    in_window: false
  };

  r.superlatives = isObj(r.superlatives) ? r.superlatives : {};
  r.persona = sanitizePersona(r.persona);
  r.profile = sanitizeProfile(r.profile);
  r.audit = isObj(r.audit) ? r.audit : { sources: [], checks: [], limitations: [] };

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
