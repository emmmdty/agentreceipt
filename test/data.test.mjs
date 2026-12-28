import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReportFromSources, extractDay, addDays, diffDays, formatNow, tzParts, resolveDateWindow } from '../src/data.mjs';
import { modelFamily, pickPersona } from '../src/schema.mjs';
import { assertSafeSource } from '../src/ccusage.mjs';

test('date helpers and timezone formatting', () => {
  assert.equal(addDays('2026-01-06', 99), '2026-04-15');
  assert.equal(diffDays('2026-01-06', '2026-12-27') + 1, 356);
  assert.equal(tzParts(new Date('2026-12-31T16:30:00Z'), 'Asia/Shanghai').year, '2027');
  const now = formatNow(new Date('2026-12-27T05:00:00Z'), 'Asia/Shanghai');
  assert.match(now, /^2026-12-27 13:00:00 \+08:00$/);
});

test('model family mapping', () => {
  assert.equal(modelFamily('claude-opus-5.5'), 'Anthropic');
  assert.equal(modelFamily('gpt-5.6-sol'), 'OpenAI');
  assert.equal(modelFamily('deepseek-v4.1-flash'), 'DeepSeek');
  assert.equal(modelFamily('GLM-5.3'), '智谱 GLM');
  assert.equal(modelFamily('gemini-4-neon'), 'Google');
  assert.equal(modelFamily('kimi-k3'), '月之暗面');
  assert.equal(modelFamily('doubao-seed-2.1'), '豆包');
  assert.equal(modelFamily('mimo-v2.6'), '小米 MiMo');
  assert.equal(modelFamily('hy4-flash'), 'OpenCode Go · HY4');
  assert.equal(modelFamily('mystery-model'), '其他');
});

test('extractDay handles modelBreakdowns arrays and models objects', () => {
  const claudeDay = {
    date: '2026-03-02', totalTokens: 300, totalCost: 0.3,
    inputTokens: 50, outputTokens: 30, cacheReadTokens: 200, cacheCreationTokens: 20,
    modelBreakdowns: [
      { modelName: 'claude-opus-5.5', inputTokens: 50, outputTokens: 30, cacheReadTokens: 200, cacheCreationTokens: 20, cost: 0.3 }
    ]
  };
  const a = extractDay(claudeDay);
  assert.equal(a.total, 300); assert.equal(a.cost, 0.3); assert.equal(a.fresh, 50); assert.equal(a.cache_read, 200); assert.equal(a.models[0].model, 'claude-opus-5.5'); assert.equal(a.models[0].tokens, 300);

  const codexDay = {
    date: '2026-03-03', costUSD: 0.5,
    models: { 'gpt-5.5': { inputTokens: 10, outputTokens: 5, cacheReadTokens: 100, cacheCreationTokens: 0 } }
  };
  const b = extractDay(codexDay);
  assert.equal(b.total, 115); assert.equal(b.cost, 0.5); assert.equal(b.models[0].model, 'gpt-5.5'); assert.equal(b.models[0].tokens, 115);

  // When both modelBreakdowns and models exist on the same day, do not double-count
  const bothDay = {
    date: '2026-03-04', totalTokens: 300, totalCost: 0.3,
    modelBreakdowns: [{ modelName: 'claude-opus-5.5', inputTokens: 100, outputTokens: 50, cacheReadTokens: 150, cacheCreationTokens: 0 }],
    models: { 'claude-opus-5.5': { inputTokens: 100, outputTokens: 50, cacheReadTokens: 150, cacheCreationTokens: 0 } }
  };
  const c = extractDay(bothDay);
  assert.equal(c.models.length, 1);
  assert.equal(c.models[0].tokens, 300);
});

test('buildReportFromSources normalizes multiple sources with fallbacks', () => {
  const results = [
    { key: 'claude', sessionsKnown: true, sessions: [{ totalTokens: 500 }, { totalTokens: 0 }], daily: [
      { date: '2026-03-01', totalTokens: 500, totalCost: 1.5, inputTokens: 100, outputTokens: 50, cacheReadTokens: 350, cacheCreationTokens: 0, modelBreakdowns: [{ modelName: 'claude-opus-5.5', inputTokens: 100, outputTokens: 50, cacheReadTokens: 350, cacheCreationTokens: 0 }] },
      { date: '2026-03-02', totalTokens: 300, totalCost: 0.9, inputTokens: 60, outputTokens: 40, cacheReadTokens: 200, cacheCreationTokens: 0, modelBreakdowns: [{ modelName: 'claude-opus-5.5', inputTokens: 60, outputTokens: 40, cacheReadTokens: 200, cacheCreationTokens: 0 }] }
    ] },
    { key: 'pi', sessionsKnown: false, sessions: [], daily: [
      { date: '2026-03-02', totalTokens: 100, totalCost: 0.1, inputTokens: 20, outputTokens: 10, cacheReadTokens: 70, cacheCreationTokens: 0, modelBreakdowns: [{ modelName: 'kimi-k3', inputTokens: 20, outputTokens: 10, cacheReadTokens: 70, cacheCreationTokens: 0 }] }
    ] },
    { key: 'gemini', sessionsKnown: false, sessions: [], daily: [] },
    { key: 'claude', sessionsKnown: false, sessions: [], daily: [{ date: '2025-12-31', totalTokens: 9999, totalCost: 9 }] }
  ];
  const R = buildReportFromSources(results, { year: 2026, timezone: 'UTC', now: new Date('2026-12-27T12:00:00Z'), asOf: '2026-12-27' });
  assert.equal(R.meta.mode, 'local'); assert.equal(R.meta.year, 2026);
  assert.equal(R.totals.tokens, 900); assert.equal(R.totals.cost, 2.5);
  assert.equal(R.totals.active_days, 2); assert.equal(R.totals.sessions, 1);
  assert.equal(R.totals.fresh, 180); assert.equal(R.totals.cache_read, 620); assert.equal(R.totals.output, 100);
  assert.equal(R.agents.length, 2);
  assert.equal(R.agents[0].key, 'claude'); assert.equal(R.agents[0].tokens, 800); assert.equal(R.agents[0].sessions, 1); assert.equal(R.agents[0].share_tokens, 88.89);
  assert.equal(R.agents[1].key, 'pi'); assert.equal(R.agents[1].sessions, null);
  assert.equal(R.models[0].model, 'claude-opus-5.5'); assert.equal(R.models[0].tokens, 800);
  assert.equal(R.families.find(f => f.family === 'Anthropic').share, 88.89);
  assert.equal(R.first_use.first_date, '2026-03-01'); assert.equal(R.first_use.day_number, 302);
  assert.deepEqual(R.first_use.milestones.map(m => m.day), [1, 100, 200, 300, 302]);
  assert.equal(R.first_use.milestones[R.first_use.milestones.length - 1].tokens, 900); assert.equal(R.first_use.next_milestone.day, 400);
  assert.equal(R.first_use.decade.tokens, 9000);
  assert.equal(R.first_use.encounters.length, 2);
  assert.equal(R.totals.peak_day.date, '2026-03-01'); assert.equal(R.totals.peak_month.month, '2026-03');
  assert.equal(R.totals.peak_day.tokens, 500);
  const auditKeys = R.audit.sources.map(s => s.key + ':' + s.status);
  assert.deepEqual(auditKeys, ['claude:counted', 'pi:counted', 'gemini:not_found', 'claude:not_found']);
  assert.equal(R.persona.name, '稳健建造者');
  assert.equal(R.totals.unattributed, 0);
  assert.equal(R.totals.model_tokens, 900);
  assert.equal(R.agents[0].unattributed, 0);
  assert.equal(R.superlatives.busiest_weekday_note, '按星期几（周一至周日）');
  assert.equal(R.audit.token_rule.includes('totalTokens'), true);
  assert.equal(R.audit.token_rule.includes('未拆解'), true);
});

test('unattributed residual (e.g. reasoning tokens) is disclosed, not silently rebalanced', () => {
  const results = [
    { key: 'opencode', sessionsKnown: false, sessions: [], daily: [
      { date: '2026-05-01', totalTokens: 1000, totalCost: 0, inputTokens: 100, outputTokens: 100, cacheReadTokens: 700, cacheCreationTokens: 0,
        modelBreakdowns: [{ modelName: 'deepseek-v4.1-flash', inputTokens: 100, outputTokens: 100, cacheReadTokens: 700, cacheCreationTokens: 0 }] }
    ] }
  ];
  const R = buildReportFromSources(results, { year: 2026, timezone: 'UTC', now: new Date('2026-05-02T12:00:00Z'), asOf: '2026-05-02' });
  assert.equal(R.totals.tokens, 1000);
  assert.equal(R.totals.fresh + R.totals.cache_read + R.totals.cache_write + R.totals.output, 900);
  assert.equal(R.totals.unattributed, 100);
  assert.equal(R.agents[0].unattributed, 100);
  assert.equal(R.totals.model_tokens, 900);
  // shares are relative to the annual total (1000), so the breakdown sums to 90% and the 100 residual is visible
  assert.equal(R.models[0].share, 90);
  assert.equal(R.families[0].share, 90);
  assert.match(R.audit.sources[0].note, /相差 100/);
});

test('buildReportFromSources returns null when nothing counted', () => {
  const R = buildReportFromSources([{ key: 'gemini', daily: [], sessions: [], sessionsKnown: false }], { year: 2026, timezone: 'UTC', now: new Date('2026-12-27T12:00:00Z') });
  assert.equal(R, null);
});

test('ccusage source names are allowlisted (no shell metacharacters)', () => {
  assert.doesNotThrow(() => assertSafeSource('claude'));
  assert.doesNotThrow(() => assertSafeSource('opencode_go-v2'));
  for (const bad of ['claude & echo pwn', 'claude;calc', '$(whoami)', 'a b', '', '../x', 'claude\nnewline']) {
    assert.throws(() => assertSafeSource(bad), /Invalid ccusage source name/, bad);
  }
});

test('persona rules', () => {
  assert.equal(pickPersona({ agentsCount: 3, cacheShare: 95, topShare: 40, activeDays: 200, tokens: 1e10 }).name, '上下文炼金术士');
  assert.equal(pickPersona({ agentsCount: 3, cacheShare: 50, topShare: 40, activeDays: 200, tokens: 1e10 }).name, '多线编排者');
  assert.equal(pickPersona({ agentsCount: 1, cacheShare: 50, topShare: 99, activeDays: 50, tokens: 1e10 }).name, '专一主力派');
  assert.equal(pickPersona({ agentsCount: 2, cacheShare: 50, topShare: 60, activeDays: 210, tokens: 1e10 }).name, '全年在线选手');
  assert.equal(pickPersona({ agentsCount: 2, cacheShare: 50, topShare: 60, activeDays: 20, tokens: 1e10 }).name, '稳健建造者');
});

test('arbitrary date ranges (--range 30d and custom --since/--until) filter accurately', () => {
  const now = new Date('2026-12-27T12:00:00Z');
  const w30 = resolveDateWindow({ range: '30d', timezone: 'UTC', now });
  assert.equal(w30.since, '2026-11-28');
  assert.equal(w30.until, '2026-12-27');
  assert.equal(w30.span_days, 30);

  const results = [
    {
      key: 'claude', sessionsKnown: false, sessions: [],
      daily: [
        { date: '2026-11-01', totalTokens: 5000, totalCost: 5, inputTokens: 5000, outputTokens: 0, cacheReadTokens: 0, cacheCreationTokens: 0 },
        { date: '2026-12-10', totalTokens: 1000, totalCost: 1, inputTokens: 200, outputTokens: 100, cacheReadTokens: 700, cacheCreationTokens: 0 },
        { date: '2026-12-20', totalTokens: 2000, totalCost: 2, inputTokens: 400, outputTokens: 200, cacheReadTokens: 1400, cacheCreationTokens: 0 }
      ]
    }
  ];
  const R = buildReportFromSources(results, { range: '30d', timezone: 'UTC', now });
  assert.equal(R.totals.tokens, 3000);
  assert.equal(R.totals.active_days, 2);
  assert.equal(R.meta.period.kind, '30d');
  assert.equal(R.meta.period.label_zh, '近 30 天');
  assert.equal(R.meta.period.label_en, 'Last 30 Days');
  assert.ok(Array.isArray(R.punchlines.zh) && R.punchlines.zh.length >= 3);
  assert.ok(Array.isArray(R.punchlines.en) && R.punchlines.en.length >= 3);

  // --until without --since & future --until clamped to today
  const wf = resolveDateWindow({ until: '2099-12-31', timezone: 'UTC', now });
  assert.equal(wf.since, null);
  assert.equal(wf.until, '2026-12-27');
});
