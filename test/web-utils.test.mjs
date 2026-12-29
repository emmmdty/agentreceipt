import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../src/render.mjs';
import { applyProfilePrivacy } from '../src/persona.mjs';
import { sanitizeReport, applyReportPrivacy, redactText } from '../web/src/lib/utils.js';
import { generateSocialCopy } from '../web/src/lib/i18n.js';

const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'demo-data.json'), 'utf8'));

test('sanitizeReport preserves v0.3.0 persona extensions and full profile cleanly', () => {
  const clean = sanitizeReport(demo);
  assert.ok(clean);
  assert.equal(clean.persona.id, 'context-alchemist');
  assert.equal(clean.persona.badge, '缓存大师');
  assert.equal(clean.persona.confidence, 'high');
  assert.equal(clean.persona.basis, 'full_signals');
  assert.ok(Array.isArray(clean.persona.evidence) && clean.persona.evidence.length >= 3);
  assert.equal(clean.persona.secondary?.id, 'pit-crew');
  assert.ok(Array.isArray(clean.persona.scores) && clean.persona.scores.length >= 3);
  assert.ok(clean.profile);
  assert.equal(clean.profile.schema_version, 1);
  assert.equal(clean.profile.coverage.level, 'rich');
  assert.equal(clean.profile.rhythm.hourly.length, 24);
  assert.equal(clean.profile.rhythm.weekday_hourly.length, 7);
  assert.equal(clean.profile.collaboration.style_tags.length > 0, true);
  assert.equal(clean.profile.focus.keywords.length > 0, true);
  assert.equal(clean.profile.narrative.achievements.length > 0, true);
  assert.ok(clean.profile.narrative.ai_letter.paragraphs.length >= 3);
});

test('sanitizeReport preserves merged report mode and merge disclosure', () => {
  const merged = JSON.parse(JSON.stringify(demo));
  merged.meta.mode = 'merged';
  merged.profile.merge_note = 'Cross-machine merge approximation';
  const clean = sanitizeReport(merged);
  assert.equal(clean.meta.mode, 'merged');
  assert.equal(clean.profile.merge_note, 'Cross-machine merge approximation');
});

test('sanitizeReport stays backward compatible with legacy v0.2.0 JSON without profile', () => {
  const legacy = JSON.parse(JSON.stringify(demo));
  delete legacy.profile;
  legacy.persona = {
    name: '稳健建造者',
    en: 'THE STEADY BUILDER',
    tagline: '稳健推进。',
    tagline_en: 'Steady progress.',
    traits: ['trait 1'],
    traits_en: ['trait 1']
  };
  const clean = sanitizeReport(legacy);
  assert.ok(clean);
  assert.equal(clean.profile, null);
  assert.equal(clean.persona.name, '稳健建造者');
  assert.equal(clean.persona.id, null);
  assert.equal(clean.persona.confidence, null);
  assert.equal(clean.persona.basis, null);
  assert.deepEqual(clean.persona.evidence, []);
  assert.equal(clean.persona.secondary, null);
  assert.deepEqual(clean.persona.scores, []);
});

test('sanitizeReport defensively neutralizes malformed profile & persona JSON without throwing', () => {
  const malformed = {
    meta: { year: '2026', mode: 'local', lang: 'zh' },
    totals: { tokens: 12345, cost: 12.3, active_days: 5 },
    agents: [{ key: 'claude', name: 'Claude Code', tokens: 12345, cost: 12.3, share_tokens: 100 }],
    models: [{ model: 'claude-opus-5', tokens: 12345, share: 100 }],
    persona: {
      name: 999,
      confidence: 'super-high',
      basis: 'magic',
      evidence: [null, 'bad', { key: 'k1', value: 42 }],
      secondary: 'not-an-object',
      scores: [null, { id: 'a', score: 'NaN' }, { id: 'b', score: 250 }]
    },
    profile: {
      schema_version: 'bad',
      privacy: 'invalid',
      coverage: {
        level: 'unknown',
        sources_scanned: ['bad', null, { key: 'claude', status: 'weird', messages_total: 'abc' }],
        capabilities: { hourly_rhythm: true, chat_style: true, quotes: true },
        disclosures: [null, 123]
      },
      rhythm: {
        hourly: [1, 2, 3], // invalid length != 24
        weekday_hourly: [null, 'oops'],
        peak_hour: 99,
        active_streaks: 'bad'
      },
      collaboration: {
        messages_analyzed: 0,
        signals: 'bad',
        style_tags: [null, { label: 'Tag' }],
        top_tools: 'bad',
        reasoning_effort: { total: 5, distribution: 'bad' },
        quotes: [null, { text: '' }, { text: 'ok quote', chars: 'bad' }]
      },
      focus: {
        keywords: [null, { term: '' }, { term: 'test', count: '10' }],
        domains: 'bad',
        languages: null,
        projects: [null, { slot: 'Project A', sessions: '5', agents: ['claude', null] }]
      },
      narrative: {
        monthly_highlights: 'bad',
        achievements: [{ tier: 'mythic', title: 'X' }],
        roasts: 42,
        ai_letter: 'broken'
      }
    }
  };

  const clean = sanitizeReport(malformed);
  assert.ok(clean);
  assert.equal(clean.persona.confidence, null);
  assert.equal(clean.persona.basis, null);
  assert.equal(clean.persona.evidence.length, 1);
  assert.equal(clean.persona.secondary, null);
  assert.equal(clean.persona.scores[0].score, 0);
  assert.equal(clean.persona.scores[1].score, 100);
  assert.equal(clean.profile.rhythm.hourly, null);
  assert.equal(clean.profile.rhythm.weekday_hourly, null);
  assert.equal(clean.profile.rhythm.peak_hour, null);
  assert.equal(clean.profile.coverage.capabilities.hourly_rhythm, false);
  assert.equal(clean.profile.coverage.capabilities.chat_style, false);
  assert.equal(clean.profile.coverage.capabilities.quotes, true);
  assert.equal(clean.profile.collaboration.quotes.length, 1);
  assert.equal(clean.profile.collaboration.quotes[0].count, 1);
  assert.equal(clean.profile.collaboration.quotes[0].chars, 8);
  assert.equal(clean.profile.collaboration.reasoning_effort, null);
  assert.equal(clean.profile.focus.keywords.length, 1);
  assert.equal(clean.profile.narrative.achievements[0].tier, 'common');
  assert.deepEqual(clean.profile.narrative.roasts, { zh: [], en: [] });
  assert.equal(clean.profile.narrative.ai_letter, null);
});

test('applyReportPrivacy enforces independent hideUsd, hideModels, and hidePersonal switches with zero leaks', () => {
  const sample = JSON.parse(JSON.stringify(demo));
  sample.profile.privacy.projects_mode = 'sanitized_names';
  sample.profile.privacy.quotes_included = true;
  sample.profile.coverage.capabilities.quotes = true;
  sample.profile.focus.projects[0].name = 'gpt-5.6-demo-app';
  sample.profile.focus.projects[1].name = 'secret-billing-125-dollars';
  sample.profile.collaboration.quotes = [
    { text: 'run o3 check on ￥123 and 125 dollars with claude-opus-5.5', count: 3, chars: 58, source: 'codex' }
  ];
  sample.profile.collaboration.style_tags.push({
    key: 'test-tag', label: '测试标签', label_en: 'Test Tag',
    evidence: '花了 125 dollars 跑 o3', evidence_en: 'spent ￥123 on claude-opus-5.5'
  });
  sample.profile.focus.keywords.unshift({ term: 'o3', count: 99, category: 'ai' });
  sample.profile.narrative.roasts.zh.push('花了 125 dollars 和 ￥123 在 o3 与 gpt-5.6-sol 上。');
  sample.profile.narrative.ai_letter.paragraphs.push('预算 125 dollars，跑了 claude-opus-5.5。');
  sample.profile.narrative.achievements.push({ id: 'x', tier: 'rare', title: 'T', title_en: 'T', evidence: '￥123 / o3', evidence_en: '125 dollars / o3' });

  // 1) Independent hideUsd only
  const usdOnly = applyReportPrivacy(sample, { hideUsd: true, hideModels: false, hidePersonal: false });
  const usdStr = JSON.stringify(usdOnly);
  assert.equal(usdOnly.meta.paid, null);
  assert.equal(usdOnly.totals.cost, null);
  assert.equal(usdOnly.agents.every(a => a.cost === null), true);
  assert.equal(usdOnly.daily.every(d => d.cost === null), true);
  assert.equal(usdOnly.audit.sources.every(s => s.cost === null), true);
  assert.equal(/125 dollars|￥123|\$24,480|\$15,840/.test(usdStr), false, 'hideUsd must scrub all money formats');
  assert.equal(usdOnly.profile.focus.projects[0].name, 'gpt-5.6-demo-app', 'hideUsd alone should not wipe project name');
  assert.equal(usdOnly.profile.collaboration.quotes.length, 1, 'hideUsd alone keeps quotes while scrubbing USD inside them');
  assert.equal(usdOnly.profile.collaboration.quotes[0].text.includes('￥123'), false);
  assert.equal(usdOnly.profile.collaboration.quotes[0].text.includes('125 dollars'), false);

  // 2) Independent hideModels only
  const modelsOnly = applyReportPrivacy(sample, { hideUsd: false, hideModels: true, hidePersonal: false });
  const modStr = JSON.stringify(modelsOnly);
  assert.equal(modelsOnly.totals.top_model, 'Model #1');
  assert.equal(modelsOnly.models[0].model, 'Model #1');
  assert.equal(modelsOnly.families[0].family, 'Family #1');
  assert.equal(/\b(?:claude-opus-5\.5|gpt-5\.6-sol|gpt-5\.6-demo|deepseek-v4\.1-flash|o3)\b/i.test(modStr), false, 'hideModels must scrub all model names including o3 and project/quote mentions');

  // 3) Independent hidePersonal only
  const persOnly = applyReportPrivacy(sample, { hideUsd: false, hideModels: false, hidePersonal: true });
  assert.equal(persOnly.profile.focus.projects.every(p => p.name === null), true);
  assert.equal(persOnly.profile.privacy.projects_mode, 'anonymized');
  assert.deepEqual(persOnly.profile.collaboration.quotes, []);
  assert.equal(persOnly.profile.privacy.quotes_included, false);
  assert.equal(persOnly.profile.coverage.capabilities.quotes, false);
  assert.equal(persOnly.totals.cost, sample.totals.cost, 'hidePersonal alone keeps cost intact');

  // 4) redactText helper also handles ￥, dollars, and standalone o3
  assert.equal(redactText('spent 125 dollars and ￥123', { hideUsd: true }), 'spent •••• and ••••');
  assert.equal(redactText('using o3 and gpt-5.6-demo', { hideModels: true, redactVendors: true, lang: 'en' }), 'using Top Model and Top Model');

  // 5) Deepseek P2-2: sanitizeReport preserves backend quote shape { text, count, chars, source }
  const sanSample = sanitizeReport(sample);
  assert.deepEqual(sanSample.profile.collaboration.quotes[0], {
    text: 'run o3 check on ￥123 and 125 dollars with claude-opus-5.5',
    count: 3,
    chars: 58,
    source: 'codex'
  });

  // 6) Deepseek P2-3: backend applyProfilePrivacy & frontend applyReportPrivacy produce identical output
  const parityMatrix = [
    { hideUsd: true, hideModels: false, hideProjects: false, hideQuotes: false },
    { hideUsd: false, hideModels: true, hideProjects: false, hideQuotes: false },
    { hideUsd: false, hideModels: false, hideProjects: true, hideQuotes: true },
    { hideUsd: true, hideModels: true, hideProjects: true, hideQuotes: true }
  ];
  for (const opts of parityMatrix) {
    const feOut = applyReportPrivacy(sample, opts);
    const beOut = applyProfilePrivacy(sample, opts);
    assert.deepEqual(feOut, beOut, `backend/frontend privacy parity mismatch for ${JSON.stringify(opts)}`);
  }
});

test('generateSocialCopy integrates persona/keywords truthfully and respects privacy & length limits', () => {
  const xhsDefault = generateSocialCopy(demo, { platform: 'xhs', hideUsd: false, hideModels: false, paidUsd: 1200 });
  assert.ok(xhsDefault.includes('上下文炼金术士'));
  assert.ok(xhsDefault.includes('21:00'));
  assert.ok(xhsDefault.includes('验收'));
  for (const m of xhsDefault.matchAll(/^[12]\)\s*(.+)$/gm)) {
    assert.ok(m[1].length <= 20, `XHS title hook must be <=20 chars: ${m[1]}`);
  }

  const xhsPrivate = generateSocialCopy(demo, { platform: 'xhs', hideUsd: true, hideModels: true, paidUsd: 1200, punchline: '花了 $999 用 claude-opus-5.5 和 o3' });
  assert.equal(/\$999|claude-opus-5\.5|\bo3\b|#ClaudeCode/i.test(xhsPrivate), false);

  const xDefault = generateSocialCopy(demo, { platform: 'x', hideUsd: false, hideModels: false, paidUsd: 1200 });
  assert.ok(xDefault.length <= 280, `X post must be <=280 chars (got ${xDefault.length})`);
  assert.ok(xDefault.includes('npx @emmmtjk/agentreceipt'));
  assert.ok(xDefault.includes('THE CONTEXT ALCHEMIST'));

  // Legacy v0.2.0 report without profile should not fabricate peak hour or keywords
  const legacy = JSON.parse(JSON.stringify(demo));
  delete legacy.profile;
  const xhsLegacy = generateSocialCopy(legacy, { platform: 'xhs', hideUsd: false, hideModels: false });
  assert.equal(xhsLegacy.includes('年度关键词'), false);
  assert.equal(xhsLegacy.includes('峰值 '), false);
});
