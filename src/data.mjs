// Normalize ccusage records into the portable AgentReceipt report schema.
// Supports full years AND arbitrary time windows (--range 7d/30d/90d/ytd/all, --since/--until).
import {
  VERSION, CCUSAGE_VERSION, TOKEN_RULE, TOKEN_RULE_EN, COST_RULE, COST_RULE_EN, AUDIT_LIMITS, AUDIT_LIMITS_EN, FAMILY_COLORS,
  sourceMeta, modelFamily, buildPunchlines, round2, safeDiv
} from './schema.mjs';
import { buildProfileAndPersona } from './persona.mjs';
import { classifySafeError, sanitizeModelName } from './signals.mjs';

const num = v => Number(v) || 0;
const fmtInt = n => Math.round(num(n)).toLocaleString('en-US');
function fmtTok(n) {
  n = num(n);
  if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T';
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return Math.round(n).toString();
}

/* ---------- date helpers (timezone via Intl) ---------- */
export function tzParts(date, tz) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const p = {}; for (const x of fmt.formatToParts(date)) p[x.type] = x.value;
  return p;
}
export function formatDateInTz(date, tz) { const p = tzParts(date, tz); return `${p.year}-${p.month}-${p.day}`; }
export function formatNow(date, tz) {
  tz = tz || 'UTC';
  const p = tzParts(date, tz);
  let off = 'UTC';
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(date);
    const v = (parts.find(x => x.type === 'timeZoneName') || {}).value || '';
    const m = v.match(/GMT([+-]\d{2}):?(\d{2})?/); if (m) off = `${m[1]}:${m[2] || '00'}`;
  } catch { /* ignore */ }
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second} ${off}`;
}
const DAY = 86400000;
export function addDays(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function diffDays(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / DAY); }
const DOW = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function resolveDateWindow({ year, range, since, until, timezone, now = new Date() } = {}) {
  const tz = timezone || 'UTC';
  const today = formatDateInTz(now, tz);
  const currentYear = Number(today.slice(0, 4));
  if (since || until) {
    const s = since || null;
    const rawU = until || today;
    const u = rawU > today ? today : rawU;
    const y = Number(u.slice(0, 4)) || currentYear;
    const span = s ? Math.max(1, diffDays(s, u) + 1) : null;
    return {
      kind: 'custom', since: s, until: u, year: y, span_days: span,
      label_zh: s ? `${s} 至 ${u}` : `截至 ${u}`,
      label_en: s ? `${s} to ${u}` : `Up to ${u}`
    };
  }
  if (range) {
    if (range === '7d') {
      const s = addDays(today, -6);
      return { kind: '7d', since: s, until: today, year: currentYear, span_days: 7, label_zh: '近 7 天', label_en: 'Last 7 Days' };
    }
    if (range === '30d') {
      const s = addDays(today, -29);
      return { kind: '30d', since: s, until: today, year: currentYear, span_days: 30, label_zh: '近 30 天', label_en: 'Last 30 Days' };
    }
    if (range === '90d') {
      const s = addDays(today, -89);
      return { kind: '90d', since: s, until: today, year: currentYear, span_days: 90, label_zh: '近 90 天', label_en: 'Last 90 Days' };
    }
    if (range === 'ytd') {
      const s = `${currentYear}-01-01`;
      return { kind: 'ytd', since: s, until: today, year: currentYear, span_days: diffDays(s, today) + 1, label_zh: `${currentYear} 年至今`, label_en: `${currentYear} YTD` };
    }
    if (range === 'all') {
      return { kind: 'all', since: null, until: today, year: currentYear, span_days: null, label_zh: '全部记录', label_en: 'All Time' };
    }
  }
  const y = Number(year) || currentYear;
  const s = `${y}-01-01`;
  const yearEnd = `${y}-12-31`;
  const u = y < currentYear ? yearEnd : today;
  return {
    kind: 'year', since: s, until: u, year: y, span_days: Math.max(1, diffDays(s, u) + 1),
    label_zh: `${y} 年度`, label_en: `${y} Year in Review`
  };
}

function buildMonthLabels(since, until, isYearMode, year) {
  if (isYearMode) return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const out = [];
  let y = Number(since.slice(0, 4)), m = Number(since.slice(5, 7));
  const ey = Number(until.slice(0, 4)), em = Number(until.slice(5, 7));
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard++ < 600) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out.length ? out : [`${year}-01`];
}

/* ---------- ccusage daily record normalization ---------- */
function dayBreakdowns(day) {
  if (!day || typeof day !== 'object') return [];
  if (Array.isArray(day.modelBreakdowns) && day.modelBreakdowns.length > 0) {
    return day.modelBreakdowns.filter(x => x && typeof x === 'object');
  }
  const out = [];
  if (day.models && typeof day.models === 'object' && !Array.isArray(day.models)) {
    for (const [name, mb] of Object.entries(day.models)) {
      if (mb && typeof mb === 'object') out.push({ modelName: name, ...mb });
    }
  }
  return out;
}
export function extractDay(day) {
  if (!day || typeof day !== 'object') return { total: 0, cost: 0, fresh: 0, cache_read: 0, cache_write: 0, output: 0, models: [], breakdownSum: 0 };
  const mb = dayBreakdowns(day);
  const comp = { fresh: 0, cache_read: 0, cache_write: 0, output: 0 };
  const models = new Map();
  let sum4 = 0;
  for (const m of mb) {
    const fresh = num(m.inputTokens), cr = num(m.cacheReadTokens), cw = num(m.cacheCreationTokens), out = num(m.outputTokens);
    const t = fresh + cr + cw + out;
    comp.fresh += fresh; comp.cache_read += cr; comp.cache_write += cw; comp.output += out; sum4 += t;
    const name = sanitizeModelName(m.modelName || m.model || 'unknown');
    const prev = models.get(name) || { model: name, tokens: 0, fresh: 0, cache_read: 0, cache_write: 0, output: 0, cost: 0 };
    prev.tokens += t; prev.fresh += fresh; prev.cache_read += cr; prev.cache_write += cw; prev.output += out; prev.cost += num(m.cost != null ? m.cost : m.costUSD);
    models.set(name, prev);
  }
  const hasTop = ['inputTokens', 'cacheReadTokens', 'cacheCreationTokens', 'outputTokens'].some(k => day[k] != null);
  if (hasTop) { comp.fresh = num(day.inputTokens); comp.cache_read = num(day.cacheReadTokens); comp.cache_write = num(day.cacheCreationTokens); comp.output = num(day.outputTokens); }
  const total = day.totalTokens != null ? num(day.totalTokens) : (comp.fresh + comp.cache_read + comp.cache_write + comp.output);
  const cost = num(day.totalCost != null ? day.totalCost : day.costUSD);
  return { total, cost, ...comp, models: [...models.values()], breakdownSum: sum4 };
}

/* ---------- first use ---------- */
export function buildFirstUse({ firstDate, asOf, dailyMap, encounters, firstDetail, firstAgentName, exactTime }) {
  if (!firstDate) return null;
  const dayNumber = Math.max(1, diffDays(firstDate, asOf) + 1);
  const activeDates = [...dailyMap.keys()].sort();
  const sumRange = end => {
    let tok = 0, ad = 0;
    for (const d of activeDates) { if (d >= firstDate && d <= end) { tok += dailyMap.get(d).tokens || 0; ad++; } }
    return { tok, ad };
  };
  const milestoneDays = [1];
  const step = dayNumber > 5000 ? 1000 : 100;
  for (let d = step; d <= dayNumber && milestoneDays.length < 40; d += step) milestoneDays.push(d);
  if (!milestoneDays.includes(dayNumber)) milestoneDays.push(dayNumber);
  const milestones = [];
  for (const md of milestoneDays) {
    const mdate = addDays(firstDate, md - 1); if (mdate > asOf) continue;
    const s = sumRange(mdate);
    milestones.push({ day: md, date: mdate, tokens: Math.round(s.tok), active_days: s.ad, current: md === dayNumber });
  }
  const nextDay = (Math.floor(dayNumber / 100) + 1) * 100; const nextDate = addDays(firstDate, nextDay - 1);
  const next_milestone = { day: nextDay, date: nextDate, days_left: Math.max(0, diffDays(asOf, nextDate)) };
  const firstDayTokens = dailyMap.get(firstDate) ? dailyMap.get(firstDate).tokens : 0;
  const enc = (encounters || []).map(e => ({ ...e, day: e.day != null ? e.day : diffDays(firstDate, e.date) + 1 })).sort((a, b) => String(a.date + (a.time || '')).localeCompare(String(b.date + (b.time || ''))));
  return {
    first_date: firstDate, first_at: exactTime || firstDate, day_number: dayNumber, active_days: activeDates.length,
    first_detail: firstDetail || `${firstAgentName || '首个 Agent'} 的本地记录；第 1 天累计 ${fmtTok(firstDayTokens)} tokens`,
    first_agent_name: firstAgentName || '', first_day_tokens: Math.round(firstDayTokens),
    milestones, next_milestone, encounters: enc
  };
}

/* ---------- main builder ---------- */
export function buildReportFromSources(results, opts = {}) {
  const now = opts.now || new Date();
  const tz = opts.timezone || 'UTC';
  const win = resolveDateWindow({ year: opts.year, range: opts.range, since: opts.since, until: opts.until, timezone: tz, now });
  const year = win.year;
  const asOf = opts.asOf || win.until;
  const filterSince = win.since; // null for 'all'
  const filterUntil = asOf;
  const isYearMode = win.kind === 'year';

  // First pass: find all valid active dates across sources (needed for 'all' range month labels)
  const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
  const parsedSources = results.map((res, idx) => {
    const meta = sourceMeta(res.key, idx);
    const days = (res.daily || [])
      .filter(d => d && typeof d === 'object')
      .map(d => ({ date: String(d.date || ''), ...extractDay(d) }))
      .filter(d => ISO_RE.test(d.date) && (!filterSince || d.date >= filterSince) && d.date <= filterUntil && d.total > 0);
    return { res, meta, days };
  });

  const allActiveDates = parsedSources.flatMap(x => x.days.map(d => d.date)).sort();
  if (!allActiveDates.length) return null;

  const effSince = filterSince || allActiveDates[0];
  const effUntil = filterUntil;
  const monthlyLabels = buildMonthLabels(effSince, effUntil, isYearMode, year);
  const monthIdxMap = new Map(monthlyLabels.map((lbl, i) => [lbl, i]));

  const agents = []; const auditSources = [];
  const dailyMap = new Map();
  const perSourceDailyDates = new Map();
  const modelAgg = new Map();
  let sessionsKnownAny = false; let sessionsSum = 0;

  for (const { res, meta, days } of parsedSources) {
    const tokens = days.reduce((s, d) => s + d.total, 0);
    const cost = round2(days.reduce((s, d) => s + d.cost, 0));
    const activeDays = days.length;
    if (!days.length) {
      const safeErr = res.error ? classifySafeError(res.error) : null;
      auditSources.push({
        key: res.key, name: meta.name, status: 'not_found', days: 0, tokens: 0, cost: 0,
        note: safeErr ? `未发现可用本地日志（${safeErr.zh}）` : '未检测到本地日志，或当前区间没有记录'
      });
      continue;
    }
    const monthly_tokens = Array(monthlyLabels.length).fill(0);
    const monthly_cost = Array(monthlyLabels.length).fill(0);
    const comp = { fresh: 0, cache_read: 0, cache_write: 0, output: 0 };
    const localModels = new Map();
    for (const d of days) {
      const mi = monthIdxMap.get(d.date.slice(0, 7));
      if (mi != null) {
        monthly_tokens[mi] += d.total;
        monthly_cost[mi] = round2(monthly_cost[mi] + d.cost);
      }
      comp.fresh += d.fresh; comp.cache_read += d.cache_read; comp.cache_write += d.cache_write; comp.output += d.output;
      const prev = dailyMap.get(d.date) || { tokens: 0, cost: 0 };
      prev.tokens += d.total; prev.cost = round2(prev.cost + d.cost);
      dailyMap.set(d.date, prev);
      let dayAgents = perSourceDailyDates.get(d.date);
      if (!dayAgents) { dayAgents = new Set(); perSourceDailyDates.set(d.date, dayAgents); }
      dayAgents.add(res.key);
      for (const m of d.models) {
        if (!m.tokens) continue;
        const fam = modelFamily(m.model);
        const lm = localModels.get(m.model) || { model: m.model, family: fam, tokens: 0, fresh: 0, cache_read: 0, cache_write: 0, output: 0 };
        lm.tokens += m.tokens; lm.fresh += m.fresh; lm.cache_read += m.cache_read; lm.cache_write += m.cache_write; lm.output += m.output; localModels.set(m.model, lm);
        const gm = modelAgg.get(m.model) || { model: m.model, family: fam, tokens: 0, fresh: 0, cache_read: 0, cache_write: 0, output: 0, agents: new Set() };
        gm.tokens += m.tokens; gm.fresh += m.fresh; gm.cache_read += m.cache_read; gm.cache_write += m.cache_write; gm.output += m.output; gm.agents.add(res.key); modelAgg.set(m.model, gm);
      }
    }
    const dates = days.map(d => d.date).sort();
    let sessions = null;
    if (res.sessionsKnown && (res.sessions || []).length > 0) {
      sessions = res.sessions.filter(s => num(s.totalTokens) > 0).length;
      sessionsKnownAny = true; sessionsSum += sessions;
    }
    const aTok = Math.round(tokens), aFresh = Math.round(comp.fresh), aCr = Math.round(comp.cache_read), aCw = Math.round(comp.cache_write), aOut = Math.round(comp.output);
    agents.push({
      key: res.key, name: meta.name, short: meta.short || meta.name, color: meta.color || '#64748b',
      description: meta.desc || `通过 ccusage 读取的本地来源（${meta.name}）。`,
      description_en: meta.desc_en || `Local source parsed via ccusage (${meta.name}).`,
      tokens: aTok, cost, share_tokens: 0, share_cost: 0, active_days: activeDays, sessions,
      start: dates[0], end: dates[dates.length - 1], monthly_tokens, monthly_cost,
      monthly_avg_cost: round2(cost / Math.max(1, activeDays)),
      avg_tokens_per_active_day: Math.round(tokens / Math.max(1, activeDays)),
      fresh: aFresh, cache_read: aCr, cache_write: aCw, output: aOut, unattributed: aTok - (aFresh + aCr + aCw + aOut),
      top_models: [...localModels.values()].sort((a, b) => b.tokens - a.tokens).slice(0, 8).map(m => ({ model: m.model, tokens: Math.round(m.tokens), family: m.family }))
    });
    auditSources.push({
      key: res.key, name: meta.name, status: 'counted', days: activeDays, tokens: aTok, cost,
      note: meta.note + (sessions != null ? ` · ${fmtInt(sessions)} 个有用量会话` : '') + ((aTok - (aFresh + aCr + aCw + aOut)) ? ` · totalTokens 与四项之和相差 ${fmtInt(aTok - (aFresh + aCr + aCw + aOut))}` : '')
    });
  }
  if (!agents.length) return null;

  agents.sort((a, b) => b.tokens - a.tokens);
  const totalTokens = agents.reduce((s, a) => s + a.tokens, 0);
  const totalCost = round2(agents.reduce((s, a) => s + a.cost, 0));
  agents.forEach(a => { a.share_tokens = round2(safeDiv(a.tokens, totalTokens) * 100); a.share_cost = round2(safeDiv(a.cost, totalCost) * 100); });

  const activeDates = [...dailyMap.keys()].sort();
  const daily = activeDates.map(d => ({ date: d, tokens: Math.round(dailyMap.get(d).tokens), cost: round2(dailyMap.get(d).cost) }));
  const active_days = activeDates.length;
  const totalFresh = agents.reduce((s, a) => s + a.fresh, 0), totalCr = agents.reduce((s, a) => s + a.cache_read, 0), totalCw = agents.reduce((s, a) => s + a.cache_write, 0), totalOut = agents.reduce((s, a) => s + a.output, 0);

  const tokens_total = Array(monthlyLabels.length).fill(0);
  const cost_total = Array(monthlyLabels.length).fill(0);
  const by_agent = {};
  agents.forEach(a => {
    by_agent[a.key] = a.monthly_tokens.slice();
    a.monthly_tokens.forEach((v, i) => { tokens_total[i] += v; });
    a.monthly_cost.forEach((v, i) => { cost_total[i] = round2(cost_total[i] + v); });
  });
  const peakMonthIdx = tokens_total.indexOf(Math.max(...tokens_total));
  const peakDay = daily.slice().sort((a, b) => b.tokens - a.tokens)[0];
  const peakCostDay = daily.slice().sort((a, b) => b.cost - a.cost)[0];

  // streak
  let best = { days: 0, start: null, end: null }, cur = 0, start = null, prev = null;
  for (const d of activeDates) {
    const dd = new Date(d + 'T00:00:00Z');
    if (prev && Math.round((dd - prev) / DAY) === 1) cur += 1; else { cur = 1; start = d; }
    prev = dd; if (cur > best.days) best = { days: cur, start, end: d };
  }
  let current_streak = 0; let dcur = asOf;
  while (dailyMap.has(dcur)) { current_streak++; dcur = addDays(dcur, -1); }

  const modelsAll = [...modelAgg.values()].sort((a, b) => b.tokens - a.tokens);
  const shareDen = totalTokens || 1;
  const models = modelsAll.map(m => ({ model: m.model, family: m.family, tokens: Math.round(m.tokens), share: round2(m.tokens / shareDen * 100), fresh: Math.round(m.fresh), cache_read: Math.round(m.cache_read), cache_write: Math.round(m.cache_write), output: Math.round(m.output), agents: [...m.agents] }));
  const modelSum = models.reduce((s, m) => s + m.tokens, 0);
  const famMap = new Map();
  for (const m of models) { const f = famMap.get(m.family) || { family: m.family, tokens: 0, share: 0, color: FAMILY_COLORS[m.family] || '#64748b' }; f.tokens += m.tokens; famMap.set(m.family, f); }
  const families = [...famMap.values()].sort((a, b) => b.tokens - a.tokens).map(f => ({ ...f, tokens: Math.round(f.tokens), share: round2(f.tokens / shareDen * 100) }));
  const topModel = models[0] || { model: '—', tokens: 0, share: 0, family: '其他', agents: [] };
  const topAgent = agents[0];

  let longestGap = { days: 0, from: activeDates[0] || '', to: activeDates[0] || '' };
  for (let i = 1; i < activeDates.length; i++) { const gap = diffDays(activeDates[i - 1], activeDates[i]) - 1; if (gap > longestGap.days) longestGap = { days: gap, from: activeDates[i - 1], to: activeDates[i] }; }
  const dowTotals = Array(7).fill(0); for (const d of daily) { dowTotals[new Date(d.date + 'T00:00:00Z').getUTCDay()] += d.tokens; }
  const busiestDow = dowTotals.indexOf(Math.max(...dowTotals));
  const sessionsTokens = agents.filter(a => a.sessions != null).reduce((s, a) => s + a.tokens, 0);
  const superlatives = {
    longest_gap: longestGap,
    busiest_weekday: DOW[busiestDow],
    busiest_weekday_en: DOW_EN[busiestDow],
    busiest_weekday_note: '按星期几（周一至周日）',
    busiest_weekday_note_en: 'Aggregated by day of week (Mon–Sun)',
    peak_cost_day: peakCostDay ? { date: peakCostDay.date, cost: peakCostDay.cost } : null,
    avg_tokens_per_session: sessionsKnownAny && sessionsSum > 0 ? Math.round(sessionsTokens / sessionsSum) : null
  };
  if (opts.latestHour != null) { superlatives.latest_hour = opts.latestHour; superlatives.latest_hour_events = opts.latestHourEvents || 0; }
  else if (opts.signals?.rhythm?.hourly && Array.isArray(opts.signals.rhythm.hourly)) {
    const h = opts.signals.rhythm.hourly;
    const peakH = opts.signals.rhythm.peak_hour;
    if (peakH != null) {
      superlatives.peak_hour = peakH;
      superlatives.peak_hour_events = h[peakH] || 0;
    }
    const nightOrder = [4, 3, 2, 1, 0, 23];
    for (const hr of nightOrder) {
      if ((h[hr] || 0) > 0) {
        superlatives.latest_hour = hr;
        superlatives.latest_hour_events = h[hr];
        break;
      }
    }
  }

  const firstAgent = agents.slice().sort((a, b) => String(a.start).localeCompare(String(b.start)))[0];
  const encounters = agents.slice().sort((a, b) => String(a.start).localeCompare(String(b.start))).map((a, i) => ({
    key: a.key, name: a.name, date: a.start, time: '', tag: i === 0 ? '第一次使用' : (a.key === topAgent.key ? '主力工位' : '入场'),
    note: `${fmtTok(a.tokens)} tokens · ${a.active_days} 个活跃日${a.sessions != null ? ` · ${fmtInt(a.sessions)} 个会话` : ''}`, kind: 'real', color: a.color
  }));
  const first_use = buildFirstUse({
    firstDate: firstAgent.start, asOf, dailyMap, encounters, firstAgentName: firstAgent.name,
    firstDetail: `${firstAgent.name} 首次留下本地用量记录（${firstAgent.start}）；第 1 天累计 ${fmtTok(dailyMap.get(firstAgent.start)?.tokens || 0)} tokens`
  });
  first_use.in_window = !isYearMode && win.kind !== 'all';
  if (isYearMode) {
    first_use.decade = {
      start_year: year, end_year: year + 9, tokens: totalTokens * 10, sessions: sessionsKnownAny ? sessionsSum * 10 : null,
      prompts: opts.prompts != null ? opts.prompts * 10 : null, tools: opts.tools != null ? opts.tools * 10 : null,
      cost: round2(totalCost * 10), active_days: active_days * 10,
      note: `按当前周期实际用量线性 ×10 的算术玩笑，不是预测；模型价格、工具和工作方式都会变。`
    };
  }

  let parallelDays = 0;
  for (const set of perSourceDailyDates.values()) { if (set.size >= 2) parallelDays++; }
  const cacheShare = round2(safeDiv(totalCr, totalTokens) * 100);
  const punchlines = buildPunchlines({ tokens: totalTokens, cost: totalCost, cacheShare, agentsCount: agents.length, parallelDays, activeDays: active_days, bestStreak: best.days, topAgent: topAgent.name, peakTokens: peakDay ? peakDay.tokens : 0 });
  const spanDays = Math.max(1, diffDays(effSince, effUntil) + 1);
  const period = {
    kind: win.kind,
    since: effSince,
    until: effUntil,
    span_days: spanDays,
    label_zh: win.label_zh,
    label_en: win.label_en
  };
  const titleZh = isYearMode ? `${year} AI 编程年度报告` : `AI 编程账单 · ${period.label_zh}`;
  const titleEn = isYearMode ? `${year} AI Coding Yearbook` : `AI Coding Receipt · ${period.label_en}`;

  const resolvedPrompts = opts.prompts != null ? opts.prompts : (opts.signals?.collaboration?.messages_total ?? null);
  const resolvedTools = opts.tools != null ? opts.tools : (opts.signals?.collaboration?.tool_calls_total ?? null);
  if (first_use.decade) {
    if (first_use.decade.prompts == null && resolvedPrompts != null) first_use.decade.prompts = resolvedPrompts * 10;
    if (first_use.decade.tools == null && resolvedTools != null) first_use.decade.tools = resolvedTools * 10;
  }

  const meta = {
    brand: 'AgentReceipt', title: titleZh, title_en: titleEn, year, period,
    lang: opts.lang || 'zh', handle: opts.handle || '', paid: opts.paid != null ? Number(opts.paid) : null, style: opts.style || 'bento',
    generated_at: opts.generatedAt || formatNow(now, tz), as_of: asOf,
    mode: 'local', timezone: tz, tool_version: VERSION, ccusage_version: opts.ccusageVersion || CCUSAGE_VERSION,
    disclaimer: '本地离线生成；费用为 API 估算/记录混合口径，不是实付。'
  };
  if (opts.mergeMetadata) meta.merge = { ...opts.mergeMetadata };
  const totals = {
    tokens: totalTokens, cost: totalCost, sessions: sessionsKnownAny ? sessionsSum : null,
    active_days, prompts: resolvedPrompts, tools: resolvedTools,
    peak_day: peakDay ? { date: peakDay.date, tokens: peakDay.tokens, cost: peakDay.cost } : null,
    peak_month: { month: monthlyLabels[peakMonthIdx], tokens: tokens_total[peakMonthIdx], cost: cost_total[peakMonthIdx] },
    avg_tokens_per_active_day: Math.round(safeDiv(totalTokens, active_days)), avg_cost_per_active_day: round2(safeDiv(totalCost, active_days)),
    top_model: topModel.model, top_model_tokens: topModel.tokens, top_model_share: topModel.share,
    top_agent: topAgent.key, top_agent_name: topAgent.name,
    best_streak: best, current_streak,
    fresh: totalFresh, cache_read: totalCr, cache_write: totalCw, output: totalOut, cache_share: cacheShare,
    unattributed: totalTokens - (totalFresh + totalCr + totalCw + totalOut), model_tokens: modelSum,
    models_count: models.length
  };
  const monthly = { labels: monthlyLabels, tokens_total, cost_total, by_agent };
  const { persona, profile } = buildProfileAndPersona({
    meta,
    totals,
    agents,
    monthly,
    daily,
    perSourceDailyDates,
    signals: opts.signals || null,
    profileEnabled: opts.profileEnabled !== false
  });

  return {
    meta,
    totals,
    agents, families, models, monthly,
    daily, first_use, superlatives, persona, profile, punchlines,
    audit: {
      token_rule: TOKEN_RULE, token_rule_en: TOKEN_RULE_EN,
      cost_rule: COST_RULE, cost_rule_en: COST_RULE_EN,
      sources: auditSources, checks: [
        { label: '100% 本地：', label_en: '100% Local:', value: '读取本机日志后渲染单文件 HTML，不上传任何数据、不加载外部资源。', value_en: 'Reads local logs and renders a single offline HTML file with zero uploads or external requests.' },
        { label: '只读：', label_en: 'Read-only:', value: '通过 ccusage 与本地只读扫描器解析日志，不修改原始会话或数据库。', value_en: 'Parses local logs read-only via ccusage and local signal scanners without mutating sessions or databases.' },
        { label: '隐私脱敏：', label_en: 'Privacy by Default:', value: '报告 JSON 默认不写入真实项目名、路径与对话正文，项目以匿名槽位呈现。', value_en: 'Report JSON excludes real project names, paths, and raw prompt text by default.' },
        { label: '无需 API Key：', label_en: 'No API Keys:', value: '不需要登录任何账号；token 与行为画像均来自本机记录，不调用外部 LLM。', value_en: 'Zero login or LLM calls required; tokens and persona metrics come strictly from local logs.' },
        { label: '可复算：', label_en: 'Reproducible:', value: '页面内嵌 report JSON，同一份数据可重新渲染或导出 JSON。', value_en: 'Full report JSON is embedded inside HTML for re-rendering or export.' },
        { label: '费用非账单：', label_en: 'Estimate ≠ Bill:', value: 'API 估算价值不代表订阅实付，也不能用来推算真实单价。', value_en: 'List-price API estimate is not actual subscription out-of-pocket spend.' }
      ],
      limitations: AUDIT_LIMITS,
      limitations_en: AUDIT_LIMITS_EN
    }
  };
}
