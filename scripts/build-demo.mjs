// Generate deterministic synthetic demo data for AgentReceipt.
// No real personal logs are used. Output: assets/demo-data.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  VERSION, CCUSAGE_VERSION, TOKEN_RULE, TOKEN_RULE_EN, COST_RULE, COST_RULE_EN, AUDIT_LIMITS, AUDIT_LIMITS_EN, FAMILY_COLORS,
  modelFamily, pickPersona, buildPunchlines, round2, safeDiv
} from '../src/schema.mjs';
import { buildFirstUse, addDays, diffDays } from '../src/data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const YEAR = 2026, AS_OF = '2026-12-27', FIRST_DATE = '2026-01-06', EXACT_TIME = '2026-01-06 21:42:10';
const TOTAL_TOKENS = 68_420_000_000;

function mulberry32(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rng = mulberry32(20261227);

const G = 1e9, M = 1e6;
const AGENT_DEFS = [
  {
    key: 'claude', name: 'Claude Code', short: 'Claude', color: '#e07a4f', tokens: 28.65 * G, cost: 15840.20, sessions: 2480, prompts: 7840, tools: 118420,
    fresh: 1_300_000_000, cache_write: 1_200_000, output: 70_000_000,
    active_days: 238, start: '2026-01-06', end: '2026-12-26',
    desc: 'Anthropic 官方 CLI，也是今年的主力工位。按日志里的 model 字段归属：官方 Opus / Sonnet 之外，也跑过 DeepSeek 与 GLM。',
    desc_en: 'Anthropic official CLI and primary cockpit this year. Attributed per log model field across official Opus/Sonnet and routed models.',
    weights: [0.045, 0.06, 0.075, 0.085, 0.08, 0.07, 0.085, 0.105, 0.12, 0.13, 0.095, 0.05],
    models: [['claude-opus-5.5', 16.80 * G], ['claude-opus-5', 5.60 * G], ['claude-sonnet-5', 3.10 * G], ['deepseek-v4.1-flash', 1.90 * G], ['GLM-5.3', 0.85 * G], ['hy4-flash', 0.40 * G]]
  },
  {
    key: 'codex', name: 'Codex', short: 'Codex', color: '#2bb98a', tokens: 21.38 * G, cost: 7480.35, sessions: 1642, prompts: 7120, tools: 162880,
    fresh: 850_000_000, cache_write: 600_000, output: 45_000_000,
    active_days: 216, start: '2026-01-19', end: '2026-12-27',
    desc: 'OpenAI 官方 CLI。绝大多数是 GPT 系列；11 月有少量流量走 OpenCode Go 路由接到 deepseek-v4.1-flash。',
    desc_en: 'OpenAI official CLI. Mostly GPT series, with a small share routed to third-party models in November.',
    weights: [0.03, 0.05, 0.07, 0.09, 0.08, 0.07, 0.09, 0.10, 0.10, 0.11, 0.12, 0.09],
    models: [['gpt-5.6-sol', 8.90 * G], ['gpt-5.5', 6.40 * G], ['gpt-6.2-sol', 3.20 * G], ['gpt-6.1-sol', 1.78 * G], ['deepseek-v4.1-flash', 1.10 * G]]
  },
  {
    key: 'opencode', name: 'OpenCode', short: 'OpenCode', color: '#6f8cff', tokens: 14.12 * G, cost: 0.00, sessions: 1258, prompts: 5460, tools: 96540,
    fresh: 420_000_000, cache_write: 300_000, output: 30_000_000,
    active_days: 198, start: '2026-03-08', end: '2026-12-27',
    desc: '多模型开源编码 Agent。大量模型走免费/套餐额度，记录费用为 $0；上下文缓存读占比极高。',
    desc_en: 'Multi-model open-source coding agent. Heavy free/plan usage recorded at $0 with very high prompt-cache hit rate.',
    weights: [0, 0, 0.02, 0.04, 0.05, 0.05, 0.07, 0.09, 0.12, 0.14, 0.17, 0.25],
    models: [['deepseek-v4.1-flash', 7.40 * G], ['GLM-5.3', 4.20 * G], ['deepseek-v4-flash', 1.30 * G], ['mimo-v2.6', 0.72 * G], ['minimax-m4', 0.50 * G]]
  },
  {
    key: 'antigravity', name: 'Antigravity', short: 'Antigravity', color: '#b183f2', tokens: 2.86 * G, cost: 1120.60, sessions: 286, prompts: 1180, tools: 18260,
    fresh: 90_000_000, cache_write: 120_000, output: 6_000_000,
    active_days: 41, start: '2026-10-18', end: '2026-12-27',
    desc: 'Google Antigravity 本地会话库，10 月入场；主力是 Gemini 系列，也有少量 Claude Opus 5.5。',
    desc_en: 'Google Antigravity local session archive added in October, anchored by Gemini models with occasional Claude runs.',
    weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.25, 0.35, 0.40],
    models: [['gemini-4-neon', 2.62 * G], ['claude-opus-5.5', 0.16 * G], ['gemini-4-hydrogen', 0.08 * G]]
  },
  {
    key: 'dsh', name: 'DeepSeek Harness', short: 'DSH', color: '#2bb3c7', tokens: 1.19 * G, cost: 38.40, sessions: 142, prompts: 690, tools: 4890,
    fresh: 28_000_000, cache_write: 30_000, output: 3_000_000,
    active_days: 28, start: '2026-11-09', end: '2026-12-22',
    desc: 'DeepSeek Harness 本地会话，11 月入场；全部是 deepseek-v4.1-flash，量大但单价低。',
    desc_en: 'DeepSeek Harness local sessions added in November — high token throughput at low list-price cost.',
    weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.46, 0.54],
    models: [['deepseek-v4.1-flash', 1.19 * G]]
  },
  {
    key: 'pi', name: 'Pi', short: 'Pi', color: '#f47fb2', tokens: 0.22 * G, cost: 1.10, sessions: 34, prompts: 120, tools: 215,
    fresh: 2_000_000, cache_write: 10_000, output: 1_200_000,
    active_days: 11, start: '2026-04-02', end: '2026-05-30',
    desc: 'pi-coding-agent 会话，4–5 月短期试水；几十个会话，多模型小量尝试。',
    desc_en: 'pi-coding-agent sessions tried during April–May across several lightweight models.',
    weights: [0, 0, 0, 0.55, 0.45, 0, 0, 0, 0, 0, 0, 0],
    models: [['GLM-5.3', 0.06 * G], ['kimi-k3', 0.06 * G], ['doubao-seed-2.1', 0.05 * G], ['deepseek-v4-flash', 0.05 * G]]
  }
];

function allocate(total, weights) {
  const sum = weights.reduce((s, w) => s + w, 0) || 1;
  const out = weights.map(w => Math.round(total * w / sum));
  // fix rounding on the last non-zero index
  let last = -1; for (let i = out.length - 1; i >= 0; i--) if (weights[i] > 0) { last = i; break; }
  const diff = total - out.reduce((s, v) => s + v, 0);
  if (last >= 0) out[last] += diff;
  return out;
}

// ---------- agents / monthly ----------
const agents = [];
const monthlyTokensByAgent = {};
AGENT_DEFS.forEach((def, idx) => {
  const modelSum = def.models.reduce((s, m) => s + m[1], 0);
  if (Math.round(modelSum) !== Math.round(def.tokens)) throw new Error(`${def.key} model sum ${modelSum} != tokens ${def.tokens}`);
  const monthly_tokens = allocate(Math.round(def.tokens), def.weights);
  const monthly_cost_raw = def.weights.map(w => round2(def.cost * w));
  let lastIdx = -1; def.weights.forEach((w, i) => { if (w > 0) lastIdx = i; });
  const cdiff = round2(def.cost - monthly_cost_raw.reduce((s, v) => s + v, 0)); monthly_cost_raw[lastIdx] = round2(monthly_cost_raw[lastIdx] + cdiff);
  monthlyTokensByAgent[def.key] = monthly_tokens;
  const topModels = def.models.map(([model, tokens]) => ({ model, tokens: Math.round(tokens), family: modelFamily(model) })).sort((a, b) => b.tokens - a.tokens);
  const aFresh = def.fresh, aCw = def.cache_write, aOut = def.output, aCr = Math.round(def.tokens) - aFresh - aCw - aOut;
  if (aCr <= 0) throw new Error(`${def.key} cache_read <= 0`);
  agents.push({
    key: def.key, name: def.name, short: def.short, color: def.color, description: def.desc, description_en: def.desc_en,
    tokens: Math.round(def.tokens), cost: def.cost, share_tokens: 0, share_cost: 0, active_days: def.active_days, sessions: def.sessions,
    prompts: def.prompts, tools: def.tools, start: def.start, end: def.end, monthly_tokens, monthly_cost: monthly_cost_raw, top_models: topModels,
    fresh: aFresh, cache_read: aCr, cache_write: aCw, output: aOut, unattributed: 0
  });
});
const totalTokens = agents.reduce((s, a) => s + a.tokens, 0);
const totalCost = round2(agents.reduce((s, a) => s + a.cost, 0));
if (totalTokens !== TOTAL_TOKENS) throw new Error(`total tokens ${totalTokens} != ${TOTAL_TOKENS}`);
agents.forEach(a => { a.share_tokens = round2(a.tokens / totalTokens * 100); a.share_cost = round2(a.cost / totalCost * 100); });

// ---------- models / families ----------
const modelMap = new Map();
for (const def of AGENT_DEFS) {
  for (const [model, tokens] of def.models) {
    const prev = modelMap.get(model) || { model, family: modelFamily(model), tokens: 0, agents: [] };
    prev.tokens += Math.round(tokens); if (!prev.agents.includes(def.key)) prev.agents.push(def.key); modelMap.set(model, prev);
  }
}
const models = [...modelMap.values()].sort((a, b) => b.tokens - a.tokens).map(m => ({
  model: m.model, family: m.family, tokens: Math.round(m.tokens), share: round2(m.tokens / totalTokens * 100),
  fresh: 0, cache_read: 0, cache_write: 0, output: 0, agents: m.agents
}));
// Split the annual four-part breakdown across models proportionally; cache_read takes the
// remainder so each model's four parts add up exactly to its tokens.
const targetFresh = 2_690_000_000, targetCw = 2_260_000, targetOut = 155_200_000;
const modelWeights = models.map(m => m.tokens);
const allocFresh = allocate(targetFresh, modelWeights), allocCw = allocate(targetCw, modelWeights), allocOut = allocate(targetOut, modelWeights);
models.forEach((m, i) => {
  m.fresh = allocFresh[i]; m.cache_write = allocCw[i]; m.output = allocOut[i];
  m.cache_read = m.tokens - m.fresh - m.cache_write - m.output;
  if (m.cache_read <= 0) throw new Error(`model ${m.model} cache_read <= 0`);
});
const famMap = new Map();
for (const m of models) { const f = famMap.get(m.family) || { family: m.family, tokens: 0, share: 0, color: FAMILY_COLORS[m.family] || '#5f6979' }; f.tokens += m.tokens; famMap.set(m.family, f); }
const families = [...famMap.values()].sort((a, b) => b.tokens - a.tokens).map(f => ({ ...f, tokens: Math.round(f.tokens), share: round2(f.tokens / totalTokens * 100) }));
const topModel = models[0];

// ---------- daily ----------
const months = Array(12).fill(0), monthCost = Array(12).fill(0); const byAgent = {};
agents.forEach(a => { byAgent[a.key] = a.monthly_tokens.slice(); a.monthly_tokens.forEach((v, i) => { months[i] += v; }); a.monthly_cost.forEach((v, i) => { monthCost[i] = round2(monthCost[i] + v); }); });

const allDates = []; for (let d = FIRST_DATE; d <= AS_OF; d = addDays(d, 1)) allDates.push(d);
const eligible = allDates.filter(d => months[parseInt(d.slice(5, 7), 10) - 1] > 0);
const weightsByDate = new Map();
for (const d of eligible) {
  const dow = new Date(d + 'T00:00:00Z').getUTCDay();
  const mi = parseInt(d.slice(5, 7), 10) - 1;
  weightsByDate.set(d, (0.55 + rng() * 0.9) * (dow === 0 || dow === 6 ? 0.78 : 1.06) * (1 + 0.0018 * diffDays(FIRST_DATE, d)) * (1 + 0.12 * (mi >= 9 ? 1 : 0)));
}
const TARGET_ACTIVE = 251;
const ranked = eligible.slice().sort((a, b) => weightsByDate.get(b) - weightsByDate.get(a));
let active = new Set(ranked.slice(0, TARGET_ACTIVE));
function ensureActive(d) { if (active.has(d)) return; const sortedByW = [...active].sort((a, b) => weightsByDate.get(a) - weightsByDate.get(b)); active.delete(sortedByW[0]); active.add(d); }
ensureActive(FIRST_DATE); ensureActive(AS_OF); ensureActive('2026-11-28');
// make sure every month with tokens has at least 6 active days
for (let mi = 0; mi < 12; mi++) {
  if (months[mi] <= 0) continue;
  const inMonth = [...active].filter(d => parseInt(d.slice(5, 7), 10) - 1 === mi);
  if (inMonth.length < 6) {
    const candidates = eligible.filter(d => parseInt(d.slice(5, 7), 10) - 1 === mi && !active.has(d)).sort((a, b) => weightsByDate.get(b) - weightsByDate.get(a));
    for (let k = 0; k < 6 - inMonth.length && k < candidates.length; k++) ensureActive(candidates[k]);
  }
}
if (active.size !== TARGET_ACTIVE) throw new Error('active days ' + active.size);
const activeDates = [...active].sort();

// distribute each month's tokens over its active days, with a forced peak on 2026-11-28
const dailyMap = new Map();
const PEAK_DAY = '2026-11-28', PEAK_TOKENS = 2_840_000_000;
for (let mi = 0; mi < 12; mi++) {
  const monthDates = activeDates.filter(d => parseInt(d.slice(5, 7), 10) - 1 === mi);
  if (!monthDates.length) continue;
  const ws = monthDates.map(d => weightsByDate.get(d) || 1);
  if (mi === 10 && monthDates.includes(PEAK_DAY)) { // November
    const others = monthDates.filter(d => d !== PEAK_DAY); const ows = others.map(d => weightsByDate.get(d) || 1);
    const vals = allocate(months[mi] - PEAK_TOKENS, ows);
    others.forEach((d, i) => dailyMap.set(d, { tokens: vals[i], cost: 0 }));
    dailyMap.set(PEAK_DAY, { tokens: PEAK_TOKENS, cost: 0 });
  } else {
    const vals = allocate(months[mi], ws);
    monthDates.forEach((d, i) => dailyMap.set(d, { tokens: vals[i], cost: 0 }));
  }
  // cost by token share
  const tot = monthDates.reduce((s, d) => s + dailyMap.get(d).tokens, 0) || 1;
  let acc = 0; monthDates.forEach((d, i) => { let c; if (i === monthDates.length - 1) c = round2(monthCost[mi] - acc); else { c = round2(monthCost[mi] * dailyMap.get(d).tokens / tot); acc = round2(acc + c); } dailyMap.get(d).cost = Math.max(0, c); });
}
const daily = activeDates.map(d => ({ date: d, tokens: Math.round(dailyMap.get(d).tokens), cost: round2(dailyMap.get(d).cost) }));
if (daily.reduce((s, d) => s + d.tokens, 0) !== TOTAL_TOKENS) throw new Error('daily sum mismatch');
if (daily.reduce((s, d) => s + d.cost, 0) < totalCost - 0.5) throw new Error('daily cost mismatch');

// ---------- streaks / peaks ----------
let best = { days: 0, start: null, end: null }, cur = 0, start = null, prev = null;
for (const d of activeDates) {
  const dd = new Date(d + 'T00:00:00Z');
  if (prev && Math.round((dd - prev) / 86400000) === 1) cur += 1; else { cur = 1; start = d; }
  prev = dd; if (cur > best.days) best = { days: cur, start, end: d };
}
let current_streak = 0; let dc = AS_OF; while (dailyMap.has(dc)) { current_streak++; dc = addDays(dc, -1); }
const peakDay = daily.slice().sort((a, b) => b.tokens - a.tokens)[0];
const peakCostDay = daily.slice().sort((a, b) => b.cost - a.cost)[0];
const peakMonthIdx = months.indexOf(Math.max(...months));
let longestGap = { days: 0, from: activeDates[0], to: activeDates[0] };
for (let i = 1; i < activeDates.length; i++) { const g = diffDays(activeDates[i - 1], activeDates[i]) - 1; if (g > longestGap.days) longestGap = { days: g, from: activeDates[i - 1], to: activeDates[i] }; }
const DOW = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const dowTotals = Array(7).fill(0); daily.forEach(d => { dowTotals[new Date(d.date + 'T00:00:00Z').getUTCDay()] += d.tokens; });
const busiestDow = dowTotals.indexOf(Math.max(...dowTotals));

// ---------- first use ----------
const firstDayTokens = dailyMap.get(FIRST_DATE).tokens;
const encounters = [
  { key: 'claude', name: 'Claude Code', date: '2026-01-06', time: '21:42:10', tag: '第一次使用', kind: 'real', color: '#e07a4f', note: 'Claude Code 第一条对话留下记录；全年 28.65B tokens、2,480 个会话、238 个活跃日' },
  { key: 'codex', name: 'Codex', date: '2026-01-19', time: '09:18:44', tag: '主力工位', kind: 'real', color: '#2bb98a', note: 'Codex 首条会话；全年 21.38B tokens、1,642 个会话，GPT 系列为主' },
  { key: 'opencode', name: 'OpenCode', date: '2026-03-08', time: '14:05:33', tag: '多模型工位', kind: 'real', color: '#6f8cff', note: 'OpenCode 入场；全年 14.12B tokens，记录费用 $0（免费/套餐额度）' },
  { key: 'pi', name: 'Pi', date: '2026-04-02', time: '20:11:07', tag: '短期试水', kind: 'real', color: '#f47fb2', note: 'Pi 首条会话；4–5 月短期试水，34 个会话、0.22B tokens、4 个模型' },
  { key: 'copilot', name: 'Copilot CLI', date: '2026-06-21', time: '16:30:12', tag: '0 token 尝试', kind: 'touch', color: '#8d98a8', note: '开启会话 58 秒后手动中止；1 条 events.jsonl，0 token' },
  { key: 'gemini_cli', name: 'Gemini CLI', date: '2026-08-14', time: '12:14:37', tag: '擦肩而过', kind: 'miss', color: '#8aa0ff', note: '只留下一句 gemini --version；没有会话、没有 token，不计入总量' },
  { key: 'antigravity', name: 'Antigravity', date: '2026-10-18', time: '10:22:51', tag: '新工位入场', kind: 'real', color: '#b183f2', note: 'Antigravity 入场；2.86B tokens、286 个会话，Gemini 系列为主' },
  { key: 'dsh', name: 'DeepSeek Harness', date: '2026-11-09', time: '22:48:03', tag: '新工位入场', kind: 'real', color: '#2bb3c7', note: 'DSH 入场；1.19B tokens、142 个会话，全部 deepseek-v4.1-flash' }
];
const first_use = buildFirstUse({
  firstDate: FIRST_DATE, asOf: AS_OF, dailyMap, encounters, exactTime: EXACT_TIME, firstAgentName: 'Claude Code',
  firstDetail: `Claude Code 第一条对话留下的时间（UTC+08）；第 1 天只跑了 ${(firstDayTokens / 1e6).toFixed(2)}M tokens（合成演示）`
});
first_use.decade = {
  start_year: YEAR, end_year: YEAR + 9, tokens: totalTokens * 10, sessions: agents.reduce((s, a) => s + a.sessions, 0) * 10,
  prompts: agents.reduce((s, a) => s + a.prompts, 0) * 10, tools: agents.reduce((s, a) => s + a.tools, 0) * 10,
  cost: round2(totalCost * 10), active_days: activeDates.length * 10,
  note: '按 2026 年实际用量线性 ×10 的算术玩笑，不是预测；模型价格、工具和工作方式都会变。'
};

// ---------- totals ----------
const sessions = agents.reduce((s, a) => s + a.sessions, 0);
const prompts = agents.reduce((s, a) => s + a.prompts, 0);
const tools = agents.reduce((s, a) => s + a.tools, 0);
const fresh = agents.reduce((s, a) => s + a.fresh, 0), cache_read = agents.reduce((s, a) => s + a.cache_read, 0), cache_write = agents.reduce((s, a) => s + a.cache_write, 0), output = agents.reduce((s, a) => s + a.output, 0);
if (cache_read + fresh + cache_write + output !== TOTAL_TOKENS) throw new Error('token breakdown mismatch');
if (fresh !== targetFresh || cache_write !== targetCw || output !== targetOut) throw new Error('agent component targets mismatch');
const modelSum = models.reduce((s, m) => s + m.tokens, 0);
const modelParts = ['fresh', 'cache_read', 'cache_write', 'output'].map(k => models.reduce((s, m) => s + m[k], 0));
if (modelSum !== TOTAL_TOKENS || modelParts.join() !== [fresh, cache_read, cache_write, output].join()) throw new Error('model components mismatch');
const cacheShare = round2(cache_read / TOTAL_TOKENS * 100);
const persona = pickPersona({ agentsCount: agents.length, cacheShare, topShare: agents[0].share_tokens, activeDays: activeDates.length, tokens: TOTAL_TOKENS });
const punchlines = buildPunchlines({ tokens: TOTAL_TOKENS, cost: totalCost, cacheShare, agentsCount: agents.length, activeDays: activeDates.length, bestStreak: best.days, topAgent: agents[0].name, peakTokens: peakDay.tokens });
// enrich persona copy for demo (still deterministic, measurable)
if (persona.name === '上下文炼金术士') {
  persona.traits = [`缓存重读：${cacheShare.toFixed(1)}% token 是旧账重读`, `多线编排：${agents.length} 个 Agent 同时开工`, '成本敏感：$0 的 OpenCode 扛下 20.6% 的量', `验证驱动：${activeDates.length} 个活跃日都有记录`];
}
const auditSources = [
  { key: 'claude', name: 'Claude Code', status: 'counted', days: 238, tokens: agents[0].tokens, cost: agents[0].cost, note: 'ccusage claude · 2,480 个有用量会话 · 官方 Opus 为主' },
  { key: 'codex', name: 'Codex', status: 'counted', days: 216, tokens: agents[1].tokens, cost: agents[1].cost, note: 'ccusage codex · 1,642 个有用量会话 · GPT 系列为主' },
  { key: 'opencode', name: 'OpenCode', status: 'counted', days: 198, tokens: agents[2].tokens, cost: 0, note: 'ccusage opencode · 1,258 个有用量会话 · 记录费用 $0' },
  { key: 'antigravity', name: 'Antigravity', status: 'counted', days: 41, tokens: agents[3].tokens, cost: agents[3].cost, note: 'ccusage antigravity · 286 个有用量会话 · 10 月入场' },
  { key: 'dsh', name: 'DeepSeek Harness', status: 'counted', days: 28, tokens: agents[4].tokens, cost: agents[4].cost, note: 'ccusage dsh · 142 个有用量会话 · 11 月入场' },
  { key: 'pi', name: 'Pi', status: 'counted', days: 11, tokens: agents[5].tokens, cost: agents[5].cost, note: 'ccusage pi · 34 个有用量会话 · 4–5 月试水' },
  { key: 'copilot', name: 'Copilot CLI', status: 'not_found', days: 0, tokens: 0, cost: 0, note: '只有一次 58 秒后中止的会话，0 token（演示数据）' },
  { key: 'gemini', name: 'Gemini CLI', status: 'not_found', days: 0, tokens: 0, cost: 0, note: '只留下 gemini --version，没有会话或 token（演示数据）' }
];

const R = {
  meta: {
    brand: 'AgentReceipt', title: `${YEAR} AI 编程年度报告`, title_en: `${YEAR} AI Coding Yearbook`, year: YEAR,
    period: { kind: 'year', since: `${YEAR}-01-01`, until: AS_OF, span_days: 361, label_zh: `${YEAR} 年度`, label_en: `${YEAR} Year in Review` },
    lang: 'zh', handle: '', paid: 1200, style: 'bento',
    generated_at: '2026-12-27 21:45:00 +08:00', as_of: AS_OF,
    mode: 'demo', timezone: 'Asia/Shanghai', tool_version: VERSION, ccusage_version: CCUSAGE_VERSION,
    demo_notice: '合成演示数据（非真实个人日志）。所有数字由脚本确定性生成，用于展示报告形态与分享工作室。',
    disclaimer: '合成演示数据；费用为 API 估算口径，不是实付。'
  },
  totals: {
    tokens: TOTAL_TOKENS, cost: totalCost, sessions, active_days: activeDates.length, prompts, tools,
    peak_day: { date: peakDay.date, tokens: peakDay.tokens, cost: peakDay.cost },
    peak_month: { month: `${YEAR}-${String(peakMonthIdx + 1).padStart(2, '0')}`, tokens: months[peakMonthIdx], cost: monthCost[peakMonthIdx] },
    avg_tokens_per_active_day: Math.round(totalTokens / activeDates.length), avg_cost_per_active_day: round2(totalCost / activeDates.length),
    top_model: topModel.model, top_model_tokens: topModel.tokens, top_model_share: topModel.share,
    top_agent: agents[0].key, top_agent_name: agents[0].name,
    best_streak: best, current_streak,
    fresh, cache_read, cache_write, output, cache_share: cacheShare, unattributed: 0, model_tokens: modelSum, models_count: models.length
  },
  agents, families, models,
  monthly: { labels: Array.from({ length: 12 }, (_, i) => `${YEAR}-${String(i + 1).padStart(2, '0')}`), tokens_total: months, cost_total: monthCost, by_agent: byAgent },
  daily, first_use,
  superlatives: { longest_gap: longestGap, busiest_weekday: DOW[busiestDow], busiest_weekday_en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][busiestDow], busiest_weekday_note: '按星期几（周一至周日）', peak_cost_day: { date: peakCostDay.date, cost: peakCostDay.cost }, latest_hour: 23, latest_hour_events: 1284, avg_tokens_per_session: Math.round(totalTokens / sessions) },
  persona, punchlines,
  audit: {
    token_rule: TOKEN_RULE, token_rule_en: TOKEN_RULE_EN, cost_rule: COST_RULE, cost_rule_en: COST_RULE_EN, sources: auditSources,
    checks: [
      { label: '100% 本地：', label_en: '100% Local:', value: '日志扫描与渲染都在这台电脑上完成；单文件 HTML 不加载任何外部资源。', value_en: 'Scanning and rendering happen entirely on your machine; zero external requests.' },
      { label: '只读：', label_en: 'Read-only:', value: '只调用 ccusage 的只读输出，不修改原始日志或数据库。', value_en: 'Calls ccusage strictly read-only without modifying logs or databases.' },
      { label: '无需 API Key：', label_en: 'No API Keys:', value: '不登录账号；token 来自工具本地记录的 usage 字段。', value_en: 'Zero login required; token metrics come straight from local usage logs.' },
      { label: '可复算：', label_en: 'Reproducible:', value: '页面内嵌完整 JSON；同一份数据可重新渲染、导出或生成不同配色。', value_en: 'Full report JSON is embedded inside the HTML for re-rendering or export.' },
      { label: '费用非账单：', label_en: 'Estimate ≠ Bill:', value: 'API 估算价值不等于订阅实付，也不含免费额度与中转站。', value_en: 'API list-price estimates do not equal subscription spend or free tiers.' }
    ],
    limitations: AUDIT_LIMITS, limitations_en: AUDIT_LIMITS_EN,
    demo_note: '演示数据：6 个计入来源 + 2 个只留痕来源；Copilot 与 Gemini 只展示初遇/来源表，不计入总量。'
  }
};

// sanity checks
if (new Set(agents.map(a => a.key)).size !== 6) throw new Error('agents duplicated');
if (daily.length !== 251) throw new Error('active days !== 251');

const outPath = path.join(ROOT, 'assets', 'demo-data.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(R, null, 2), 'utf8');
console.log(`demo-data.json written: ${(fs.statSync(outPath).size / 1024).toFixed(1)} KB`);
console.log(`  tokens ${TOTAL_TOKENS.toLocaleString()} · cost $${totalCost.toLocaleString()} · active ${daily.length} · sessions ${sessions} · prompts ${prompts} · tools ${tools}`);
console.log(`  first use ${first_use.first_at} · day ${first_use.day_number} · top model ${topModel.model} (${topModel.share}%) · persona ${persona.name}`);
console.log(`  peak day ${peakDay.date} ${(peakDay.tokens / 1e9).toFixed(2)}B · peak month ${YEAR}-${String(peakMonthIdx + 1).padStart(2, '0')} ${(months[peakMonthIdx] / 1e9).toFixed(2)}B · longest gap ${longestGap.days}d (${longestGap.from} → ${longestGap.to})`);
console.log(`  milestones ${first_use.milestones.map(m => `D${m.day}:${(m.tokens / 1e9).toFixed(2)}B`).join(' / ')} · next ${first_use.next_milestone.day} ${first_use.next_milestone.date}`);
console.log(`  families ${families.map(f => f.family + ' ' + f.share + '%').join(' · ')}`);
