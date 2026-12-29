import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../src/render.mjs';

const raw = fs.readFileSync(path.join(ROOT, 'assets', 'demo-data.json'), 'utf8');
const R = JSON.parse(raw);

test('demo dataset is synthetic, labelled, and free of local/personal traces', () => {
  assert.equal(R.meta.mode, 'demo');
  assert.equal(R.meta.year, 2026);
  assert.equal(R.meta.as_of, '2026-12-27');
  assert.ok(R.meta.demo_notice && R.meta.demo_notice.includes('合成演示'));
  assert.equal(/\/Users\/|[A-Za-z]:\\\\|_raw|sessionId|projectPath/i.test(raw), false);
});

test('demo totals reconcile across agents, models, families and daily data', () => {
  const T = R.totals;
  assert.equal(T.tokens, 68_420_000_000);
  assert.equal(T.cost, 24480.65);
  assert.equal(T.active_days, 251);
  assert.equal(T.sessions, 5842);
  assert.equal(R.agents.length, 6);
  assert.equal(R.models.length, T.models_count);
  assert.equal(R.agents.reduce((s, a) => s + a.tokens, 0), T.tokens);
  assert.equal(R.models.reduce((s, m) => s + m.tokens, 0), T.tokens);
  assert.equal(R.families.reduce((s, f) => s + f.tokens, 0), T.tokens);
  assert.equal(R.daily.length, T.active_days);
  assert.equal(R.daily.reduce((s, d) => s + d.tokens, 0), T.tokens);
  assert.ok(Math.abs(R.daily.reduce((s, d) => s + d.cost, 0) - T.cost) < 0.5);
  assert.equal(T.fresh + T.cache_read + T.cache_write + T.output, T.tokens);
  assert.equal(T.unattributed, 0);
  assert.equal(T.model_tokens, T.tokens);
  for (const a of R.agents) {
    assert.equal(a.monthly_tokens.reduce((s, v) => s + v, 0), a.tokens, `${a.key} monthly tokens`);
    assert.ok(Math.abs(a.monthly_cost.reduce((s, v) => s + v, 0) - a.cost) < 0.02, `${a.key} monthly cost`);
    assert.equal(a.fresh + a.cache_read + a.cache_write + a.output, a.tokens, `${a.key} four-part breakdown`);
    assert.equal(a.unattributed, 0);
  }
  for (const k of ['fresh', 'cache_read', 'cache_write', 'output']) {
    assert.equal(R.agents.reduce((s, a) => s + a[k], 0), T[k], `agents ${k} sum`);
    assert.equal(R.models.reduce((s, m) => s + m[k], 0), T[k], `models ${k} sum`);
  }
  for (const m of R.models) assert.equal(m.fresh + m.cache_read + m.cache_write + m.output, m.tokens, `${m.model} four-part breakdown`);
  assert.equal(R.superlatives.busiest_weekday_note.includes('星期'), true);
  assert.equal(R.monthly.labels.length, 12);
  assert.equal(R.monthly.tokens_total.reduce((s, v) => s + v, 0), T.tokens);
  assert.equal(T.top_model, R.models[0].model);
  assert.equal(T.top_model, 'claude-opus-5.5');
  assert.equal(T.top_model_share, R.models[0].share);
  assert.equal(T.peak_day.date, '2026-11-28');
  assert.equal(T.peak_day.tokens, 2_840_000_000);
  assert.equal(T.peak_month.month, '2026-11');
});

test('demo first-use timeline and audit sources are consistent', () => {
  const FU = R.first_use;
  assert.equal(FU.first_date, '2026-01-06');
  assert.equal(FU.first_at, '2026-01-06 21:42:10');
  assert.equal(FU.day_number, 356);
  assert.deepEqual(FU.milestones.map(m => m.day), [1, 100, 200, 300, 356]);
  assert.equal(FU.milestones[FU.milestones.length - 1].tokens, R.totals.tokens);
  assert.equal(FU.next_milestone.day, 400);
  assert.equal(FU.next_milestone.date, '2027-02-09');
  assert.equal(FU.encounters.length, 8);
  assert.equal(FU.encounters[0].date, '2026-01-06');
  assert.equal(FU.encounters.some(e => /备份/.test(String(e.tag) + String(e.note))), false, 'demo must not claim to read backups');
  assert.equal(FU.decade.tokens, R.totals.tokens * 10);
  assert.equal(R.persona.name, '上下文炼金术士');
  assert.equal(R.persona.id, 'context-alchemist');
  assert.equal(R.persona.confidence, 'high');
  assert.ok(Array.isArray(R.persona.evidence) && R.persona.evidence.length >= 3);
  assert.ok(R.profile && R.profile.schema_version === 1);
  assert.equal(R.profile.coverage.level, 'rich');
  assert.equal(R.profile.privacy.projects_mode, 'anonymized');
  assert.equal(R.profile.privacy.quotes_included, false);
  assert.deepEqual(R.profile.collaboration.quotes, []);
  assert.equal(R.profile.focus.projects.every(p => p.name === null), true);
  assert.equal(R.profile.rhythm.hourly.length, 24);
  assert.equal(R.profile.rhythm.hourly[4], 0);
  const hourlySum = R.profile.rhythm.hourly.reduce((s, v) => s + v, 0);
  const weekdayHourlySum = R.profile.rhythm.weekday_hourly.flat().reduce((s, v) => s + v, 0);
  assert.equal(hourlySum, R.totals.prompts, 'hourly total must equal totals.prompts');
  assert.equal(weekdayHourlySum, hourlySum, 'weekday_hourly must sum exactly to hourly total');
  assert.equal(R.persona.traits.some(t => t.includes('6 个 Agent 同时开工')), false, 'demo traits must not claim 6 agents simultaneously active');
  assert.equal(R.superlatives.latest_hour, 3);
  assert.equal(R.superlatives.latest_hour_events, R.profile.rhythm.hourly[3]);
  assert.equal(R.profile.coverage.sources_scanned.reduce((s, x) => s + x.messages_total, 0), R.totals.prompts, 'scanned source messages_total must sum to totals.prompts');
  const dailyDateSet = new Set(R.daily.map(d => d.date));
  for (const a of R.agents) {
    assert.equal(dailyDateSet.has(a.start), true, `agent ${a.key} start ${a.start} must exist in daily`);
    assert.equal(dailyDateSet.has(a.end), true, `agent ${a.key} end ${a.end} must exist in daily`);
  }
  assert.ok(R.profile.narrative.achievements.length >= 4);
  assert.ok(R.profile.narrative.ai_letter.paragraphs.length >= 3);
  const counted = R.audit.sources.filter(s => s.status === 'counted');
  const missing = R.audit.sources.filter(s => s.status === 'not_found');
  assert.equal(counted.length, 6);
  assert.equal(missing.length, 2);
  assert.equal(counted.reduce((s, x) => s + x.tokens, 0), R.totals.tokens);
  assert.ok(Math.abs(counted.reduce((s, x) => s + x.cost, 0) - R.totals.cost) < 0.02);
  assert.equal(missing.every(s => s.tokens === 0 && s.cost === 0), true);
});
