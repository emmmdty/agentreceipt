import test from 'node:test';
import assert from 'node:assert/strict';
import { createScanBundle, mergeScanBundles, BUNDLE_KIND } from '../src/bundle.mjs';
import { buildReportFromSources } from '../src/data.mjs';

function day(date, tokens, model = 'gpt-5.6-sol') {
  return { date, totalTokens: tokens, totalCost: tokens / 1000, inputTokens: tokens / 2, cacheReadTokens: tokens / 4, cacheCreationTokens: 0, outputTokens: tokens / 4,
    modelBreakdowns: [{ modelName: model, inputTokens: tokens / 2, cacheReadTokens: tokens / 4, cacheCreationTokens: 0, outputTokens: tokens / 4, cost: tokens / 1000 }] };
}

test('scan bundles are numbers-only and merge duplicate sessions', () => {
  const a = createScanBundle({ machineId: 'win', year: 2026, until: '2026-12-29', results: [{ key: 'codex', daily: [day('2026-12-01', 100)], sessionsKnown: true, sessions: [{ id: 'same', totalTokens: 100, secretPath: 'C:/private' }] }], signals: { collaboration: { quotes: [{ text: 'private phrase' }] }, focus: { projects: [{ slot: 'Project A', name: 'private-repo', sessions: 1 }] } } });
  const b = createScanBundle({ machineId: 'wsl', year: 2026, until: '2026-12-29', results: [{ key: 'codex', daily: [day('2026-12-02', 200)], sessionsKnown: true, sessions: [{ id: 'same', totalTokens: 100 }, { id: 'new', totalTokens: 200 }] }] });
  assert.equal(a.kind, BUNDLE_KIND);
  assert.equal(a.results[0].sessions[0].secretPath, undefined);
  assert.equal(a.results[0].daily[0].secretPath, undefined);
  assert.equal(a.results[0].daily[0].modelBreakdowns[0].modelName, 'gpt-5.6-sol');
  assert.deepEqual(a.signals.collaboration.quotes, []);
  assert.equal(a.signals.focus.projects[0].name, null);
  const merged = mergeScanBundles([a, b]);
  assert.equal(merged.machine_count, 2);
  assert.equal(merged.merge.overlap_warning, false);
  assert.equal(merged.results[0].daily.length, 2);
  assert.equal(merged.results[0].sessions.length, 2);
  assert.equal(merged.results[0].sessions[1].date, null);
});

test('merged bundle results render as a normal report', () => {
  const a = createScanBundle({ machineId: 'a', year: 2026, until: '2026-12-29', results: [{ key: 'claude', daily: [day('2026-12-01', 100, 'claude-opus-5.5')], sessionsKnown: false }] });
  const b = createScanBundle({ machineId: 'b', year: 2026, until: '2026-12-29', results: [{ key: 'codex', daily: [day('2026-12-02', 200)], sessionsKnown: false }] });
  const merged = mergeScanBundles([a, b]);
  const report = buildReportFromSources(merged.results, { year: 2026, timezone: 'UTC', now: new Date('2026-12-29T12:00:00Z'), asOf: '2026-12-29', signals: merged.signals, mergeMetadata: { machine_count: merged.machine_count } });
  assert.equal(report.totals.tokens, 300);
  assert.equal(report.meta.merge.machine_count, 2);
  assert.equal(report.agents.length, 2);
});

