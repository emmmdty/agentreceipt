// Portable, numbers-only scan bundles for cross-machine reports.
// Bundles deliberately exclude raw prompts, paths, usernames, and source files.
import crypto from 'node:crypto';
import os from 'node:os';
import { extractDay } from './data.mjs';

export const BUNDLE_KIND = 'agentreceipt-scan-bundle';
export const BUNDLE_VERSION = 1;

function numeric(v) { return Number.isFinite(Number(v)) ? Number(v) : 0; }
function sum(a, b) { return numeric(a) + numeric(b); }
function sumArrays(a = [], b = []) {
  const n = Math.max(a.length, b.length);
  return Array.from({ length: n }, (_, i) => sum(a[i], b[i]));
}
function round1(v) { return Math.round(numeric(v) * 10) / 10; }
function pct(count, total) { return total ? round1((numeric(count) / numeric(total)) * 100) : 0; }

export function anonymousMachineId() {
  const seed = `${process.platform}|${process.arch}|${os.hostname()}`;
  return `machine-${crypto.createHash('sha256').update(seed).digest('hex').slice(0, 12)}`;
}

function numbersOnlySignals(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = structuredClone(raw);
  if (out.collaboration) out.collaboration.quotes = [];
  if (out.focus) {
    out.focus.projects = (out.focus.projects || []).map(p => ({
      slot: p.slot, slot_zh: p.slot_zh, name: null, domain: p.domain, domain_zh: p.domain_zh,
      sessions: numeric(p.sessions), share: numeric(p.share), agents: Array.isArray(p.agents) ? p.agents.slice() : []
    }));
  }
  return out;
}

function numbersOnlyDay(day) {
  const d = day && typeof day === 'object' ? day : {};
  const rows = Array.isArray(d.modelBreakdowns)
    ? d.modelBreakdowns
    : (d.models && typeof d.models === 'object' && !Array.isArray(d.models)
      ? Object.entries(d.models).map(([modelName, row]) => ({ modelName, ...(row || {}) }))
      : []);
  return {
    date: String(d.date || ''),
    totalTokens: numeric(d.totalTokens),
    totalCost: numeric(d.totalCost ?? d.costUSD ?? d.cost),
    inputTokens: numeric(d.inputTokens),
    cacheReadTokens: numeric(d.cacheReadTokens),
    cacheCreationTokens: numeric(d.cacheCreationTokens),
    outputTokens: numeric(d.outputTokens),
    modelBreakdowns: rows.filter(row => row && typeof row === 'object').map(row => ({
      modelName: String(row.modelName || row.model || 'unknown'),
      inputTokens: numeric(row.inputTokens),
      cacheReadTokens: numeric(row.cacheReadTokens),
      cacheCreationTokens: numeric(row.cacheCreationTokens),
      outputTokens: numeric(row.outputTokens),
      cost: numeric(row.cost ?? row.costUSD)
    }))
  };
}

export function createScanBundle({ results = [], signals = null, year = null, range = null, since = null, until = null, timezone = 'UTC', machineId = anonymousMachineId(), generatedAt = new Date().toISOString() } = {}) {
  return {
    kind: BUNDLE_KIND,
    version: BUNDLE_VERSION,
    generated_at: generatedAt,
    machine_id: String(machineId),
    window: { year, range, since, until, timezone },
    privacy: { numbers_only: true, raw_prompts: false, paths: false, usernames: false },
    results: (results || []).map(x => ({
      key: x.key, source: x.source || x.key, daily: (Array.isArray(x.daily) ? x.daily : []).map(numbersOnlyDay),
      sessions: (Array.isArray(x.sessions) ? x.sessions : []).map(s => ({
        totalTokens: numeric(s?.totalTokens), totalCost: numeric(s?.totalCost ?? s?.cost), date: s?.date || s?.startDate || null
      })),
      sessionsKnown: Boolean(x.sessionsKnown), error: x.error || null
    })),
    signals: numbersOnlySignals(signals)
  };
}

function mergeDaily(a, b) {
  const byDate = new Map();
  for (const day of [...(a || []), ...(b || [])]) {
    const date = String(day?.date || '');
    if (!date) continue;
    const prev = byDate.get(date);
    if (!prev) {
      byDate.set(date, structuredClone(day));
      continue;
    }
    const x = extractDay(prev);
    const y = extractDay(day);
    const models = new Map();
    for (const m of [...x.models, ...y.models]) {
      const row = models.get(m.model) || { modelName: m.model, inputTokens: 0, cacheReadTokens: 0, cacheCreationTokens: 0, outputTokens: 0, cost: 0 };
      row.inputTokens += numeric(m.fresh);
      row.cacheReadTokens += numeric(m.cache_read);
      row.cacheCreationTokens += numeric(m.cache_write);
      row.outputTokens += numeric(m.output);
      row.cost += numeric(m.cost);
      models.set(m.model, row);
    }
    byDate.set(date, {
      date,
      totalTokens: x.total + y.total,
      totalCost: x.cost + y.cost,
      inputTokens: x.fresh + y.fresh,
      cacheReadTokens: x.cache_read + y.cache_read,
      cacheCreationTokens: x.cache_write + y.cache_write,
      outputTokens: x.output + y.output,
      modelBreakdowns: [...models.values()]
    });
  }
  return [...byDate.values()].sort((x, y) => String(x.date).localeCompare(String(y.date)));
}

function sessionIdentity(session) {
  if (!session || typeof session !== 'object') return JSON.stringify(session);
  return String(session.sessionId || session.session_id || session.id || session.uuid || JSON.stringify(session));
}

function mergeResults(bundles) {
  const byKey = new Map();
  for (const bundle of bundles) {
    for (const result of bundle.results || []) {
      const key = String(result.key || result.source || 'unknown');
      const prev = byKey.get(key) || { ...result, key, source: result.source || key, daily: [], sessions: [], sessionsKnown: false };
      prev.daily = mergeDaily(prev.daily, result.daily);
      const seen = new Set(prev.sessions.map(sessionIdentity));
      for (const session of result.sessions || []) {
        const id = sessionIdentity(session);
        if (!seen.has(id)) { seen.add(id); prev.sessions.push(session); }
      }
      prev.sessionsKnown = Boolean(prev.sessionsKnown || result.sessionsKnown);
      if (!prev.error && result.error) prev.error = result.error;
      byKey.set(key, prev);
    }
  }
  return [...byKey.values()];
}

function mergeNamedCounts(rows, key, countKey = 'count') {
  const map = new Map();
  for (const row of rows || []) {
    const id = String(row?.[key] || 'unknown');
    const prev = map.get(id) || { ...row, [key]: id, [countKey]: 0 };
    prev[countKey] = sum(prev[countKey], row?.[countKey]);
    map.set(id, prev);
  }
  return [...map.values()].sort((a, b) => numeric(b[countKey]) - numeric(a[countKey]));
}

function mergeSignals(receipts) {
  const valid = receipts.filter(Boolean);
  if (!valid.length) return null;
  const rhythm = valid.reduce((out, s) => {
    out.hourly = sumArrays(out.hourly, s.rhythm?.hourly || []);
    out.weekday_hourly = (out.weekday_hourly || []).map((row, i) => sumArrays(row, s.rhythm?.weekday_hourly?.[i] || []));
    out.hourly_events_total = sum(out.hourly_events_total, s.rhythm?.hourly_events_total);
    out.longest_session_min = Math.max(numeric(out.longest_session_min), numeric(s.rhythm?.longest_session_min));
    out.long_session_count = sum(out.long_session_count, s.rhythm?.long_session_count);
    out._latest = [out._latest, s.rhythm?.latest_night].filter(Boolean).sort().at(-1) || null;
    return out;
  }, { hourly: [], weekday_hourly: Array.from({ length: 7 }, () => []), hourly_events_total: 0, longest_session_min: 0, long_session_count: 0 });
  rhythm.peak_hour = rhythm.hourly.indexOf(Math.max(...rhythm.hourly));
  rhythm.late_night_share = pct(rhythm.hourly.slice(0, 5).reduce(sum, 0), rhythm.hourly_events_total);
  rhythm.early_morning_share = pct(rhythm.hourly.slice(5, 8).reduce(sum, 0), rhythm.hourly_events_total);
  rhythm.weekend_share = pct((rhythm.weekday_hourly[0] || []).reduce(sum, 0) + (rhythm.weekday_hourly[6] || []).reduce(sum, 0), rhythm.hourly_events_total);
  rhythm.latest_night = rhythm._latest;
  delete rhythm._latest;

  const collabRows = valid.map(s => s.collaboration || {});
  const messagesTotal = collabRows.reduce((n, x) => sum(n, x.messages_total), 0);
  const analyzed = collabRows.reduce((n, x) => sum(n, x.messages_analyzed), 0);
  const collab = {
    messages_total: messagesTotal || null,
    messages_analyzed: analyzed || null,
    avg_chars: round1(collabRows.reduce((n, x) => n + numeric(x.avg_chars) * numeric(x.messages_analyzed), 0) / Math.max(1, analyzed)),
    median_chars: round1(collabRows.reduce((n, x) => n + numeric(x.median_chars) * numeric(x.messages_analyzed), 0) / Math.max(1, analyzed)),
    short_command_share: round1(collabRows.reduce((n, x) => n + numeric(x.short_command_share) * numeric(x.messages_analyzed), 0) / Math.max(1, analyzed)),
    long_spec_share: round1(collabRows.reduce((n, x) => n + numeric(x.long_spec_share) * numeric(x.messages_analyzed), 0) / Math.max(1, analyzed)),
    question_share: round1(collabRows.reduce((n, x) => n + numeric(x.question_share) * numeric(x.messages_analyzed), 0) / Math.max(1, analyzed)),
    bilingual_en_share: round1(collabRows.reduce((n, x) => n + numeric(x.bilingual_en_share) * numeric(x.messages_analyzed), 0) / Math.max(1, analyzed)),
    signals: {}, tool_calls_total: 0, tool_sessions_scanned: 0, subagents_total: 0, slash_commands_total: 0
  };
  const signalKeys = new Set(collabRows.flatMap(x => Object.keys(x.signals || {})));
  for (const key of signalKeys) {
    const count = collabRows.reduce((n, x) => sum(n, x.signals?.[key]?.count), 0);
    collab.signals[key] = { count, rate: pct(count, analyzed) };
  }
  collab.tool_calls_total = collabRows.reduce((n, x) => sum(n, x.tool_calls_total), 0) || null;
  collab.tool_sessions_scanned = collabRows.reduce((n, x) => sum(n, x.tool_sessions_scanned), 0) || null;
  collab.subagents_total = collabRows.some(x => x.subagents_total != null) ? collabRows.reduce((n, x) => sum(n, x.subagents_total), 0) : null;
  collab.slash_commands_total = collabRows.reduce((n, x) => sum(n, x.slash_commands_total), 0) || null;
  const tools = mergeNamedCounts(collabRows.flatMap(x => x.top_tools || []), 'name');
  const toolCats = mergeNamedCounts(collabRows.flatMap(x => x.tool_categories || []), 'key');
  const toolTotal = toolCats.reduce((n, x) => sum(n, x.count), 0);
  collab.top_tools = tools.slice(0, 12);
  collab.tool_categories = toolCats.map(x => ({ ...x, share: pct(x.count, toolTotal) }));
  collab.top_slash_commands = mergeNamedCounts(collabRows.flatMap(x => x.top_slash_commands || []), 'command').slice(0, 10);
  collab.reasoning_effort = null;

  const focusRows = valid.map(s => s.focus || {});
  const keywords = mergeNamedCounts(focusRows.flatMap(x => x.keywords || []), 'term').slice(0, 20);
  const languages = mergeNamedCounts(focusRows.flatMap(x => x.languages || []), 'name').slice(0, 12);
  const domains = mergeNamedCounts(focusRows.flatMap(x => x.domains || []), 'key', 'signals').slice(0, 10);
  const domainTotal = domains.reduce((n, x) => sum(n, x.signals), 0);
  const langTotal = languages.reduce((n, x) => sum(n, x.count), 0);
  return {
    sqlite_available: valid.some(x => x.sqlite_available === true) ? true : null,
    privacy: valid.reduce((out, s) => {
      for (const [k, v] of Object.entries(s.privacy || {})) out[k] = sum(out[k], v);
      return out;
    }, {}),
    sources_scanned: valid.flatMap(s => s.sources_scanned || []),
    rhythm,
    collaboration: collab,
    focus: {
      keywords,
      domains: domains.map(x => ({ ...x, share: pct(x.signals, domainTotal) })),
      languages: languages.map(x => ({ ...x, share: pct(x.count, langTotal) })),
      projects_count: focusRows.reduce((n, x) => sum(n, x.projects_count), 0) || null,
      projects: []
    },
    merge_note: '跨机器合并后的中位数与作息占比为加权近似值。'
  };
}

export function mergeScanBundles(bundles = []) {
  const valid = bundles.filter(x => x && x.kind === BUNDLE_KIND && Number(x.version) === BUNDLE_VERSION);
  if (!valid.length) throw new Error('No valid AgentReceipt scan bundles found.');
  const windows = valid.map(x => x.window || {});
  const first = windows[0];
  const machineIds = [...new Set(valid.map(x => x.machine_id).filter(Boolean))];
  const dateSets = valid.map(x => new Set((x.results || []).flatMap(r => (r.daily || []).map(d => String(d?.date || '')).filter(Boolean))));
  const overlapDates = [...dateSets.reduce((out, set, idx) => {
    if (idx === 0) return new Set(set);
    return new Set([...out].filter(date => set.has(date)));
  }, new Set())].sort();
  return {
    kind: BUNDLE_KIND,
    version: BUNDLE_VERSION,
    generated_at: new Date().toISOString(),
    machine_ids: machineIds,
    machine_count: machineIds.length,
    window: first,
    privacy: { numbers_only: true, raw_prompts: false, paths: false, usernames: false },
    results: mergeResults(valid),
    signals: mergeSignals(valid.map(x => x.signals)),
    merge: { bundle_count: valid.length, machine_count: machineIds.length, windows, overlap_dates: overlapDates, overlap_warning: overlapDates.length > 0, approximate_fields: ['profile.collaboration.median_chars', 'profile.rhythm.*_share'] }
  };
}

