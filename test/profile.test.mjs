import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  scanLocalSignals, scrubSensitiveText, sanitizeProjectBasename, sanitizeModelName,
  normalizeToolForOutput, supportsStrictReadOnlySqlite, cleanUserPromptText, classifySafeError, inferProjectDomain
} from '../src/signals.mjs';
import { pickRichPersona, applyProfilePrivacy } from '../src/persona.mjs';
import { buildReportFromSources } from '../src/data.mjs';
import { renderHtml, ROOT } from '../src/render.mjs';

function makeTempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ar-profile-test-'));
}

function writeJsonl(filePath, rows, { trailingNewline = true } = {}) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const body = rows.map(r => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n');
  fs.writeFileSync(filePath, trailingNewline ? body + '\n' : body, 'utf8');
}

/* ---------- P0-1: Zero default leakage across JSON & HTML (including spaced paths, Unix roots, JSON secrets, usernames, --no-profile) ---------- */
test('P0-1: default report never leaks custom tools, secret slash commands, nested args, or raw source errors in JSON or HTML', async () => {
  const home = makeTempHome();
  try {
    writeJsonl(path.join(home, '.codex', 'sessions', '2026', '06', 'r1.jsonl'), [
      { type: 'session_meta', timestamp: '2026-06-15T10:00:00Z', payload: { id: 'thr-1', cwd: 'C:\\Users\\Alice Smith\\PrivatePayroll' } },
      { type: 'response_item', timestamp: '2026-06-15T10:01:00Z', payload: { type: 'message', role: 'user', content: '/sk-abcdefghijklmnopqrst run check' } },
      { type: 'response_item', timestamp: '2026-06-15T10:02:00Z', payload: { type: 'custom_tool_call', name: 'mcp__PrivateFoo__read', arguments: '{"path":"C:\\\\Users\\\\Alice Smith\\\\PrivatePayroll\\\\secret.env"}' } }
    ]);

    let sqliteMod = null;
    try { sqliteMod = await import('node:sqlite'); } catch { sqliteMod = null; }
    if (sqliteMod && sqliteMod.DatabaseSync && supportsStrictReadOnlySqlite()) {
      const ocPath = path.join(home, '.local', 'share', 'opencode', 'opencode.db');
      fs.mkdirSync(path.dirname(ocPath), { recursive: true });
      const db = new sqliteMod.DatabaseSync(ocPath);
      db.exec(`
        CREATE TABLE session_v2 (id TEXT PRIMARY KEY, parent_id TEXT, directory TEXT, time_created INTEGER, time_updated INTEGER);
        CREATE TABLE session_part (id TEXT PRIMARY KEY, session_id TEXT, message_id TEXT, ordinal INTEGER, type TEXT, time_created INTEGER, data TEXT);
      `);
      const ts = Date.parse('2026-06-15T10:05:00Z');
      db.prepare('INSERT INTO session_v2 VALUES (?,?,?,?,?)').run('s1', null, 'C:\\Users\\Alice Smith\\PrivatePayroll', ts, ts + 600000);
      db.prepare('INSERT INTO session_part VALUES (?,?,?,?,?,?,?)').run('p1', 's1', 'm1', 0, 'tool', ts, JSON.stringify({ input: { name: 'privaterepo' }, tool: 'mcp__PrivateBar__query' }));
      db.close();
    }

    const signals = await scanLocalSignals({
      since: '2026-06-01', until: '2026-06-30', timezone: 'UTC', homeDir: home
    });

    const hostileSources = [
      { key: 'codex', sessionsKnown: true, sessions: [{ totalTokens: 5000 }], daily: [{ date: '2026-06-15', totalTokens: 5000, totalCost: 0.5, inputTokens: 500, outputTokens: 200, cacheReadTokens: 4300, cacheCreationTokens: 0, modelBreakdowns: [{ modelName: '/srv/PrivatePayroll/local-model.gguf', inputTokens: 500, outputTokens: 200, cacheReadTokens: 4300, cacheCreationTokens: 0 }] }] },
      { key: 'claude', sessionsKnown: false, sessions: [], daily: [], error: 'ENOENT: C:\\Users\\Alice Smith\\PrivatePayroll\\log.jsonl' },
      { key: 'pi', sessionsKnown: false, sessions: [], daily: [], error: 'EACCES: /projects/PrivatePayroll/secret.json' },
      { key: 'gemini', sessionsKnown: false, sessions: [], daily: [], error: 'auth failed: {"api_key":"PrivateSecret999"}' },
      { key: 'copilot', sessionsKnown: false, sessions: [], daily: [], error: 'bad token for username PrivateAlice' }
    ];

    // Check BOTH profile-enabled AND --no-profile (profileEnabled: false)!
    for (const [label, rep] of [
      ['with_profile', buildReportFromSources(hostileSources, { year: 2026, timezone: 'UTC', now: new Date('2026-06-20T00:00:00Z'), signals })],
      ['no_profile', buildReportFromSources(hostileSources, { year: 2026, timezone: 'UTC', now: new Date('2026-06-20T00:00:00Z'), signals: null, profileEnabled: false })]
    ]) {
      const jsonStr = JSON.stringify(rep);
      const htmlStr = renderHtml(rep, { assetsDir: path.join(ROOT, 'assets') });
      for (const marker of ['PrivateFoo', 'PrivateBar', 'privaterepo', 'sk-abcdefghijklmnopqrst', 'PrivatePayroll', 'Alice Smith', 'PrivateSecret999', 'PrivateAlice', '/projects/']) {
        assert.equal(jsonStr.includes(marker), false, `${label} JSON must not leak ${marker}`);
        assert.equal(htmlStr.includes(marker), false, `${label} HTML must not leak ${marker}`);
      }
    }
    assert.equal(normalizeToolForOutput('mcp__PrivateFoo__read').name, 'mcp_tool');
    assert.equal(classifySafeError('ENOENT: C:\\Users\\Alice Smith\\x').category, 'log_not_found');
    assert.equal(sanitizeModelName('C:\\Users\\alice\\models\\m.gguf'), 'local-custom-model');
    assert.equal(sanitizeModelName('openai/gpt-5.6'), 'openai/gpt-5.6');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

/* ---------- P1-1: 1-to-1 cross-log dedup, preserves genuine repeats & different sessions, block-level system strip ---------- */
test('P1-1: preserves genuine same-session & cross-session repeats, strips system blocks without dropping user text, and dedups cross-log 1-to-1', async () => {
  assert.equal(
    cleanUserPromptText('<environment_context>cwd=/tmp</environment_context>\n请修复这个报错'),
    '请修复这个报错'
  );
  assert.equal(cleanUserPromptText('<system-reminder>hook only</system-reminder>'), '');

  const home = makeTempHome();
  try {
    // 1) Codex:
    //    - same session s1, two "请跑测试" 1 hour apart (both in rollout + history -> exact 2!)
    //    - different session s2, "请跑测试" 5 seconds after s1's first prompt -> exact +1 (=3!)
    //    - rollout message with <environment_context> + real user prompt -> exact +1 (=4!)
    const t1 = Date.parse('2026-06-15T12:00:00Z');
    const t1b = Date.parse('2026-06-15T13:00:00Z'); // 1 hour later, same session
    const t2 = Date.parse('2026-06-15T12:00:05Z'); // 5 sec later, different session s2
    const t3 = Date.parse('2026-06-15T14:00:00Z'); // env block + real prompt

    writeJsonl(path.join(home, '.codex', 'sessions', '2026', '06', 'r1.jsonl'), [
      { type: 'session_meta', timestamp: new Date(t1).toISOString(), payload: { id: 'codex-s1' } },
      { type: 'response_item', timestamp: new Date(t1).toISOString(), payload: { type: 'message', role: 'user', content: '请跑测试' } },
      { type: 'response_item', timestamp: new Date(t1b).toISOString(), payload: { type: 'message', role: 'user', content: '请跑测试' } },
      { type: 'response_item', timestamp: new Date(t3).toISOString(), payload: { type: 'message', role: 'user', content: '<environment_context>os=win</environment_context>\n请修复这个报错' } }
    ]);
    writeJsonl(path.join(home, '.codex', 'sessions', '2026', '06', 'r2.jsonl'), [
      { type: 'session_meta', timestamp: new Date(t2).toISOString(), payload: { id: 'codex-s2' } },
      { type: 'response_item', timestamp: new Date(t2).toISOString(), payload: { type: 'message', role: 'user', content: '请跑测试' } }
    ]);
    writeJsonl(path.join(home, '.codex', 'history.jsonl'), [
      { session_id: 'codex-s1', ts: Math.floor(t1 / 1000), text: '请跑测试' },
      { session_id: 'codex-s1', ts: Math.floor(t1b / 1000), text: '请跑测试' },
      { session_id: 'codex-s2', ts: Math.floor(t2 / 1000), text: '请跑测试' }
    ]);

    // 2) Claude:
    //    - same session c1, two "跑测试" 1 hour apart (5ms skew in history) -> exact 2!
    //    - different session c2, "跑测试" 5 seconds later -> exact +1 (=3!)
    const tc1 = Date.parse('2026-06-15T15:00:00.000Z');
    const tc1b = Date.parse('2026-06-15T16:00:00.000Z');
    const tc2 = Date.parse('2026-06-15T15:00:05.000Z');
    writeJsonl(path.join(home, '.claude', 'projects', 'p1', 'c1.jsonl'), [
      { type: 'user', isSidechain: false, sessionId: 'cl-s1', cwd: 'D:\\work\\repo1', timestamp: new Date(tc1 + 5).toISOString(), message: { role: 'user', content: '跑测试' } },
      { type: 'user', isSidechain: false, sessionId: 'cl-s1', cwd: 'D:\\work\\repo1', timestamp: new Date(tc1b + 5).toISOString(), message: { role: 'user', content: '跑测试' } },
      { type: 'user', isSidechain: false, sessionId: 'cl-s1', cwd: 'D:\\work\\repo1', timestamp: new Date(tc1 + 500).toISOString(), message: { role: 'user', content: [{ type: 'tool_result', content: 'ok' }] } }
    ]);
    writeJsonl(path.join(home, '.claude', 'projects', 'p1', 'c2.jsonl'), [
      { type: 'user', isSidechain: false, sessionId: 'cl-s2', cwd: 'D:\\work\\repo1', timestamp: new Date(tc2).toISOString(), message: { role: 'user', content: '跑测试' } }
    ]);
    writeJsonl(path.join(home, '.claude', 'history.jsonl'), [
      { display: '跑测试', timestamp: tc1, project: 'D:\\work\\repo1', sessionId: 'cl-s1' },
      { display: '跑测试', timestamp: tc1b, project: 'D:\\work\\repo1', sessionId: 'cl-s1' },
      { display: '跑测试', timestamp: tc2, project: 'D:\\work\\repo1', sessionId: 'cl-s2' }
    ]);

    const sig = await scanLocalSignals({
      since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
      sources: ['codex', 'claude'], homeDir: home, forceNoSqlite: true
    });
    assert.equal(sig.sources_scanned.find(s => s.key === 'codex').messages_total, 4);
    assert.equal(sig.sources_scanned.find(s => s.key === 'claude').messages_total, 3);
    assert.equal(sig.collaboration.messages_total, 7);
    assert.equal(sig.collaboration.signals.verification.count, 6);
    assert.equal(sig.focus.projects[0].sessions, 2); // cl-s1 + cl-s2
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }

  // Round 3 P1-1/P1-3 extensions:
  // 1) 2 duplicate rollouts + matching history = exact 1 msg & 1 hourly event
  // 2) 2 equal-length messages with identical first 120 chars & different endings = exact 2 msgs
  // 3) Claude project JSONL + history.jsonl WITHOUT sessionId at same timestamp & text = exact 1 msg
  const homeR3 = makeTempHome();
  try {
    const t0 = Date.parse('2026-06-15T10:00:00Z');
    const prefix120 = 'A'.repeat(125);
    writeJsonl(path.join(homeR3, '.codex', 'sessions', '2026', '06', 'dup1.jsonl'), [
      { type: 'session_meta', timestamp: new Date(t0).toISOString(), payload: { id: 'thr-r3' } },
      { type: 'response_item', timestamp: new Date(t0).toISOString(), payload: { type: 'message', role: 'user', content: 'run full check' } },
      { type: 'response_item', timestamp: new Date(t0 + 1000).toISOString(), payload: { type: 'message', role: 'user', content: prefix120 + '_END_ONE' } },
      { type: 'response_item', timestamp: new Date(t0 + 2000).toISOString(), payload: { type: 'message', role: 'user', content: prefix120 + '_END_TWO' } }
    ]);
    writeJsonl(path.join(homeR3, '.codex', 'sessions', '2026', '06', 'dup2.jsonl'), [
      { type: 'session_meta', timestamp: new Date(t0).toISOString(), payload: { id: 'thr-r3' } },
      { type: 'response_item', timestamp: new Date(t0).toISOString(), payload: { type: 'message', role: 'user', content: 'run full check' } }
    ]);
    writeJsonl(path.join(homeR3, '.codex', 'history.jsonl'), [
      { session_id: 'thr-r3', ts: Math.floor(t0 / 1000), text: 'run full check' }
    ]);

    writeJsonl(path.join(homeR3, '.claude', 'projects', 'p1', 'c1.jsonl'), [
      { type: 'user', isSidechain: false, sessionId: 'cl-nosid', timestamp: new Date(t0 + 5000).toISOString(), message: { role: 'user', content: 'same text without sid' } }
    ]);
    writeJsonl(path.join(homeR3, '.claude', 'history.jsonl'), [
      { display: 'same text without sid', timestamp: t0 + 5000 } // intentionally NO sessionId!
    ]);

    const sigR3 = await scanLocalSignals({
      since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
      sources: ['codex', 'claude'], homeDir: homeR3, forceNoSqlite: true
    });
    assert.equal(sigR3.sources_scanned.find(s => s.key === 'codex').messages_total, 3, '2 dup rollouts + history = 1, plus 2 different-suffix msgs = 3');
    assert.equal(sigR3.sources_scanned.find(s => s.key === 'claude').messages_total, 1, 'Claude history without sessionId dedups against project JSONL');
    assert.equal(sigR3.rhythm.hourly_events_total, 4);
  } finally {
    fs.rmSync(homeR3, { recursive: true, force: true });
  }
});

/* ---------- P1-2, P1-5, P1-7, P1-8 (OpenCode SQLite): exact timezone window, zero out-of-window pollution, role>256, 17 parts, v1/v2 dedup, query count ---------- */
test('P1-2 + P1-5 + P1-7 + P1-8: OpenCode exact timezone filter, out-of-window isolation, role>256, 17+ parts, v1/v2 dedup, and bounded part queries', async t => {
  let sqliteMod = null;
  try { sqliteMod = await import('node:sqlite'); } catch { sqliteMod = null; }
  if (!sqliteMod || !sqliteMod.DatabaseSync || !supportsStrictReadOnlySqlite()) {
    t.skip('strict read-only node:sqlite unavailable');
    return;
  }

  assert.equal(supportsStrictReadOnlySqlite('20.18.0'), false);
  assert.equal(supportsStrictReadOnlySqlite('22.11.0'), false);
  assert.equal(supportsStrictReadOnlySqlite('22.12.0'), true);
  assert.equal(supportsStrictReadOnlySqlite('22.13.0'), true);

  const home = makeTempHome();
  try {
    const ocPath = path.join(home, '.local', 'share', 'opencode', 'opencode.db');
    fs.mkdirSync(path.dirname(ocPath), { recursive: true });
    const db = new sqliteMod.DatabaseSync(ocPath);
    db.exec(`
      CREATE TABLE session_v2 (id TEXT PRIMARY KEY, parent_id TEXT, directory TEXT, time_created INTEGER, time_updated INTEGER);
      CREATE TABLE session_message (id TEXT PRIMARY KEY, session_id TEXT, type TEXT, time_created INTEGER, data TEXT);
      CREATE TABLE session_part (id TEXT PRIMARY KEY, session_id TEXT, message_id TEXT, ordinal INTEGER, type TEXT, time_created INTEGER, data TEXT);
      CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, data TEXT);
      CREATE TABLE part (id TEXT PRIMARY KEY, message_id TEXT, data TEXT);
    `);

    const beforeWin = Date.parse('2026-06-14T15:59:00Z'); // 06-14 23:59 Taipei (OUT)
    const insideWin = Date.parse('2026-06-14T16:00:00Z'); // 06-15 00:00 Taipei (IN)
    const afterWin = Date.parse('2026-06-15T16:00:00Z');  // 06-16 00:00 Taipei (OUT)

    // Prior-day 8 messages + 1 malformed JSON must NOT distort stride or fail OpenCode!
    for (let i = 0; i < 8; i++) {
      db.prepare('INSERT INTO session_message VALUES (?,?,?,?,?)').run(`prior-${i}`, 's0', 'user', beforeWin - i * 1000, JSON.stringify({ text: `prior ${i}` }));
    }
    db.prepare('INSERT INTO session_message VALUES (?,?,?,?,?)').run('prior-bad', 's0', 'user', beforeWin - 99999, '{bad json');

    // 2 in-window v2 messages (cap = 2 -> BOTH must be analyzed!)
    db.prepare('INSERT INTO session_message VALUES (?,?,?,?,?)').run('v2-m1', 's1', 'user', insideWin + 1000, JSON.stringify({ text: '请验收第一条' }));
    db.prepare('INSERT INTO session_message VALUES (?,?,?,?,?)').run('v2-m2', 's1', 'user', insideWin + 2000, JSON.stringify({ text: '第二条消息' }));

    // Duplicate of v2-m1 in legacy v1 message+part -> must NOT double-count!
    db.prepare('INSERT INTO message VALUES (?,?,?,?)').run('v2-m1', 's1', insideWin + 1000, JSON.stringify({ role: 'user' }));
    db.prepare('INSERT INTO part VALUES (?,?,?)').run('vp-dup', 'v2-m1', JSON.stringify({ type: 'text', text: '请验收第一条' }));

    // Many out-of-window non-tool parts before 1 in-window tool call -> tool call MUST still be found!
    const insPart = db.prepare('INSERT INTO session_part VALUES (?,?,?,?,?,?,?)');
    for (let i = 0; i < 600; i++) {
      insPart.run(`out-p-${i}`, 's0', 'm0', i, 'text', beforeWin - 5000, JSON.stringify({ text: 'old' }));
    }
    insPart.run('tp-out-1', 's0', 'm0', 0, 'tool', beforeWin, JSON.stringify({ tool: 'bash' }));
    insPart.run('tp-in-1', 's1', 'v2-m1', 1, 'tool', insideWin + 500, JSON.stringify({ tool: 'bash' }));
    insPart.run('tp-out-2', 's1', 'v2-m1', 2, 'tool', afterWin, JSON.stringify({ tool: 'bash' }));
    db.close();

    // Node 22.12 no-iterate wrapper
    const noIterateWrapper = {
      DatabaseSync: class {
        constructor(p, opts) { this._db = new sqliteMod.DatabaseSync(p, opts); }
        prepare(sql) {
          const st = this._db.prepare(sql);
          return { all: (...a) => st.all(...a), get: (...a) => st.get(...a) };
        }
        close() { this._db.close(); }
      }
    };

    const sig = await scanLocalSignals({
      since: '2026-06-15', until: '2026-06-15', timezone: 'Asia/Taipei',
      sources: ['opencode'], homeDir: home, maxMessagesPerSource: 2,
      sqliteLoader: async () => noIterateWrapper
    });
    const oc = sig.sources_scanned[0];
    assert.equal(oc.status, 'scanned');
    assert.equal(oc.messages_total, 2, 'v1 duplicate of v2-m1 excluded; 8 prior-day msgs excluded');
    assert.equal(oc.messages_sampled, 2, 'prior-day msgs must not inflate sampling stride');
    assert.equal(sig.collaboration.tool_calls_total, 1, 'only 1 in-window tool call counted');
    assert.equal(sig.collaboration.signals.verification.count, 1);

    // Mid-scan OpenCode failure rollback check (broken session_part after valid session_v2)
    const homeBadOc = makeTempHome();
    try {
      const badDbPath = path.join(homeBadOc, '.local', 'share', 'opencode', 'opencode.db');
      fs.mkdirSync(path.dirname(badDbPath), { recursive: true });
      const bdb = new sqliteMod.DatabaseSync(badDbPath);
      bdb.exec('CREATE TABLE session_v2 (id TEXT PRIMARY KEY, parent_id TEXT, directory TEXT, time_created INTEGER, time_updated INTEGER); CREATE TABLE session_part (id TEXT PRIMARY KEY, bad_col TEXT);');
      bdb.prepare('INSERT INTO session_v2 VALUES (?,?,?,?,?)').run('s1', null, 'D:\\work\\repo', insideWin, insideWin + 60000);
      bdb.close();
      const sigBad = await scanLocalSignals({ since: '2026-06-15', until: '2026-06-15', timezone: 'Asia/Taipei', sources: ['opencode'], homeDir: homeBadOc });
      assert.equal(sigBad.sources_scanned[0].status, 'unavailable');
      assert.equal(sigBad.rhythm.hourly, null);
      assert.equal(sigBad.focus.projects_count, null);
    } finally {
      fs.rmSync(homeBadOc, { recursive: true, force: true });
    }

    // Separate v1 DB test: role after byte 300, 17 short text parts (verification in #17), and 100 msgs with maxMessages=1 -> bounded part queries!
    const homeV1 = makeTempHome();
    try {
      const ocV1 = path.join(homeV1, '.local', 'share', 'opencode', 'opencode.db');
      fs.mkdirSync(path.dirname(ocV1), { recursive: true });
      const db1 = new sqliteMod.DatabaseSync(ocV1);
      db1.exec(`
        CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, data TEXT);
        CREATE TABLE part (id TEXT PRIMARY KEY, message_id TEXT, data TEXT);
      `);
      // Message 1: role appears AFTER 300-char padding, and has 17 short text parts with verification in #17!
      db1.prepare('INSERT INTO message VALUES (?,?,?,?)').run('m-001', 's1', insideWin + 1000, JSON.stringify({ pad: 'x'.repeat(320), role: 'user' }));
      for (let p = 1; p <= 16; p++) {
        db1.prepare('INSERT INTO part VALUES (?,?,?)').run(`p-${String(p).padStart(2, '0')}`, 'm-001', JSON.stringify({ type: 'text', text: `seg ${p}` }));
      }
      db1.prepare('INSERT INTO part VALUES (?,?,?)').run('p-17', 'm-001', JSON.stringify({ type: 'text', text: '请验收测试' }));
      // Plus 99 more in-window user messages
      for (let m = 2; m <= 100; m++) {
        db1.prepare('INSERT INTO message VALUES (?,?,?,?)').run(`m-${String(m).padStart(3, '0')}`, 's1', insideWin + m * 1000, JSON.stringify({ role: 'user' }));
        db1.prepare('INSERT INTO part VALUES (?,?,?)').run(`pm-${m}`, `m-${String(m).padStart(3, '0')}`, JSON.stringify({ type: 'text', text: `msg ${m}` }));
      }
      db1.close();

      let partQueries = 0;
      const countingWrapper = {
        DatabaseSync: class {
          constructor(p, opts) { this._db = new sqliteMod.DatabaseSync(p, opts); }
          prepare(sql) {
            const st = this._db.prepare(sql);
            const isPartQ = /FROM\s+part\b/i.test(sql);
            return {
              all: (...a) => { if (isPartQ) partQueries++; return st.all(...a); },
              get: (...a) => st.get(...a)
            };
          }
          close() { this._db.close(); }
        }
      };

      const sigV1 = await scanLocalSignals({
        since: '2026-06-15', until: '2026-06-15', timezone: 'Asia/Taipei',
        sources: ['opencode'], homeDir: homeV1, maxMessagesPerSource: 1,
        sqliteLoader: async () => countingWrapper
      });
      assert.equal(sigV1.sources_scanned[0].messages_total, 100);
      assert.equal(sigV1.sources_scanned[0].messages_sampled, 1);
      assert.equal(sigV1.sources_scanned[0].truncated, true);
      assert.equal(sigV1.collaboration.signals.verification.count, 1, 'role>256 and 17th text part both read');
      assert.equal(sigV1.rhythm.hourly_events_total, 100, 'all 100 eligible v1 messages record timestamps independent of sampling');
      assert.ok(partQueries <= 3, `bounded part queries (got ${partQueries})`);
    } finally {
      fs.rmSync(homeV1, { recursive: true, force: true });
    }

    // Deepseek P1-2 regression: 300 two-part v1 messages with cap=1 must have bounded part queries (not 301!)
    const homeV1Multi = makeTempHome();
    try {
      const ocV1M = path.join(homeV1Multi, '.local', 'share', 'opencode', 'opencode.db');
      fs.mkdirSync(path.dirname(ocV1M), { recursive: true });
      const dbM = new sqliteMod.DatabaseSync(ocV1M);
      dbM.exec(`
        CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, data TEXT);
        CREATE TABLE part (id TEXT PRIMARY KEY, message_id TEXT, data TEXT);
      `);
      const insM = dbM.prepare('INSERT INTO message VALUES (?,?,?,?)');
      const insP = dbM.prepare('INSERT INTO part VALUES (?,?,?)');
      for (let m = 1; m <= 300; m++) {
        const mid = `mm-${String(m).padStart(3, '0')}`;
        insM.run(mid, 's-multi', insideWin + m * 1000, JSON.stringify({ role: 'user' }));
        insP.run(`pa-${m}`, mid, JSON.stringify({ type: 'text', text: m === 1 ? '请验收第一条' : `two-part msg ${m}` }));
        insP.run(`pb-${m}`, mid, JSON.stringify({ type: 'text', text: `second part ${m}` }));
      }
      dbM.close();

      let multiPartQueries = 0;
      const countingMulti = {
        DatabaseSync: class {
          constructor(p, opts) { this._db = new sqliteMod.DatabaseSync(p, opts); }
          prepare(sql) {
            const st = this._db.prepare(sql);
            const isPartQ = /FROM\s+part\b/i.test(sql);
            return {
              all: (...a) => { if (isPartQ) multiPartQueries++; return st.all(...a); },
              get: (...a) => st.get(...a)
            };
          }
          close() { this._db.close(); }
        }
      };

      const sigMulti = await scanLocalSignals({
        since: '2026-06-15', until: '2026-06-15', timezone: 'Asia/Taipei',
        sources: ['opencode'], homeDir: homeV1Multi, maxMessagesPerSource: 1,
        sqliteLoader: async () => countingMulti
      });
      assert.equal(sigMulti.sources_scanned[0].messages_total, 300);
      assert.equal(sigMulti.sources_scanned[0].messages_sampled, 1);
      assert.equal(sigMulti.sources_scanned[0].truncated, true);
      assert.equal(sigMulti.rhythm.hourly_events_total, 300);
      assert.equal(sigMulti.collaboration.signals.verification.count, 1);
      assert.ok(multiPartQueries <= 3, `300 two-part v1 msgs with cap=1 must stay bounded (got ${multiPartQueries} part queries)`);
    } finally {
      fs.rmSync(homeV1Multi, { recursive: true, force: true });
    }

    // Round 3 P1-2 + P1-5 + P1-6 OpenCode edge cases:
    // - tool field after >400-char input
    // - v1/v2 same session/time/text with DIFFERENT migration IDs under cap=1 and cap=2 -> always total=1
    // - pure system-reminder in v1 -> 0 msgs
    // - session + session_v2 duplicate session -> 1 hourly event; 2001 no-msg sessions -> 2001 hourly events
    // - SQLITE_IOERR in part query -> status 'unavailable', NOT 'sampled' 0/1!
    const homeR3Oc = makeTempHome();
    try {
      const ocR3 = path.join(homeR3Oc, '.local', 'share', 'opencode', 'opencode.db');
      fs.mkdirSync(path.dirname(ocR3), { recursive: true });
      const db3 = new sqliteMod.DatabaseSync(ocR3);
      db3.exec(`
        CREATE TABLE session (id TEXT PRIMARY KEY, parent_id TEXT, directory TEXT, time_created INTEGER, time_updated INTEGER);
        CREATE TABLE session_v2 (id TEXT PRIMARY KEY, parent_id TEXT, directory TEXT, time_created INTEGER, time_updated INTEGER);
        CREATE TABLE session_message (id TEXT PRIMARY KEY, session_id TEXT, type TEXT, time_created INTEGER, data TEXT);
        CREATE TABLE session_part (id TEXT PRIMARY KEY, session_id TEXT, message_id TEXT, ordinal INTEGER, type TEXT, time_created INTEGER, data TEXT);
        CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, data TEXT);
        CREATE TABLE part (id TEXT PRIMARY KEY, message_id TEXT, data TEXT);
      `);
      // Tool name AFTER 500-char input field
      db3.prepare('INSERT INTO session_part VALUES (?,?,?,?,?,?,?)').run('tp-long', 's1', 'm1', 0, 'tool', insideWin + 100, JSON.stringify({ input: 'x'.repeat(500), tool: 'Bash' }));
      // v2 msg + migrated v1 copy with DIFFERENT ID + pure system-reminder in v1
      db3.prepare('INSERT INTO session_message VALUES (?,?,?,?,?)').run('v2-id', 's1', 'user', insideWin + 1000, JSON.stringify({ text: 'migrated prompt' }));
      db3.prepare('INSERT INTO message VALUES (?,?,?,?)').run('v1-diff-id', 's1', insideWin + 1000, JSON.stringify({ role: 'user' }));
      db3.prepare('INSERT INTO part VALUES (?,?,?)').run('p-mig', 'v1-diff-id', JSON.stringify({ type: 'text', text: 'migrated prompt' }));
      db3.prepare('INSERT INTO message VALUES (?,?,?,?)').run('v1-sys', 's1', insideWin + 2000, JSON.stringify({ role: 'user' }));
      db3.prepare('INSERT INTO part VALUES (?,?,?)').run('p-sys', 'v1-sys', JSON.stringify({ type: 'text', text: '<system-reminder>hook</system-reminder>' }));
      db3.close();

      for (const cap of [1, 2]) {
        const s = await scanLocalSignals({ since: '2026-06-15', until: '2026-06-15', timezone: 'Asia/Taipei', sources: ['opencode'], homeDir: homeR3Oc, maxMessagesPerSource: cap });
        assert.equal(s.sources_scanned[0].messages_total, 1, `cap=${cap}: migrated v1/v2 duplicate and pure system-reminder must yield exact 1`);
        assert.equal(s.collaboration.tool_calls_total, 1, 'tool after >400-char input recognized');
        assert.equal(s.collaboration.top_tools[0].name, 'Bash');
      }

      // 2001 no-msg sessions + 1 duplicate across session & session_v2 -> exact 2001 hourly events
      const homeNoMsg = makeTempHome();
      try {
        const ocNM = path.join(homeNoMsg, '.local', 'share', 'opencode', 'opencode.db');
        fs.mkdirSync(path.dirname(ocNM), { recursive: true });
        const dbNM = new sqliteMod.DatabaseSync(ocNM);
        dbNM.exec(`
          CREATE TABLE session (id TEXT PRIMARY KEY, parent_id TEXT, directory TEXT, time_created INTEGER, time_updated INTEGER);
          CREATE TABLE session_v2 (id TEXT PRIMARY KEY, parent_id TEXT, directory TEXT, time_created INTEGER, time_updated INTEGER);
        `);
        dbNM.prepare('INSERT INTO session VALUES (?,?,?,?,?)').run('dup-s', null, null, insideWin + 1000, insideWin + 61000);
        dbNM.prepare('INSERT INTO session_v2 VALUES (?,?,?,?,?)').run('dup-s', null, null, insideWin + 1000, insideWin + 61000);
        const insS = dbNM.prepare('INSERT INTO session_v2 VALUES (?,?,?,?,?)');
        for (let i = 1; i <= 2000; i++) insS.run(`nm-${i}`, null, null, insideWin + 2000 + i, insideWin + 62000 + i);
        dbNM.close();
        const sigNM = await scanLocalSignals({ since: '2026-06-15', until: '2026-06-15', timezone: 'Asia/Taipei', sources: ['opencode'], homeDir: homeNoMsg });
        assert.equal(sigNM.sources_scanned[0].sessions_scanned, 2001);
        assert.equal(sigNM.rhythm.hourly_events_total, 2001, 'no-msg sessions deduplicated and not capped at 2000');
      } finally {
        fs.rmSync(homeNoMsg, { recursive: true, force: true });
      }

      // Simulated SQLITE_IOERR during v1 part query -> MUST return unavailable, NOT sampled 0/1!
      const ioErrWrapper = {
        DatabaseSync: class {
          constructor(p, opts) { this._db = new sqliteMod.DatabaseSync(p, opts); }
          prepare(sql) {
            const st = this._db.prepare(sql);
            if (/FROM\s+message\s+m/i.test(sql)) {
              return { all: () => { throw new Error('SQLITE_IOERR: disk I/O error'); }, get: () => { throw new Error('SQLITE_IOERR'); } };
            }
            return { all: (...a) => st.all(...a), get: (...a) => st.get(...a) };
          }
          close() { this._db.close(); }
        }
      };
      const sigErr = await scanLocalSignals({
        since: '2026-06-15', until: '2026-06-15', timezone: 'Asia/Taipei',
        sources: ['opencode'], homeDir: homeR3Oc, sqliteLoader: async () => ioErrWrapper
      });
      assert.equal(sigErr.sources_scanned[0].status, 'unavailable');
      assert.equal(sigErr.collaboration.messages_total, null);
    } finally {
      fs.rmSync(homeR3Oc, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

/* ---------- P1-3 + P1-4: Multi-rollout same session_meta.id, Claude spawn+sidechain dedup, Codex SQLite+rollout merge, tool_sessions Set ---------- */
test('P1-3 + P1-4: deduplicates multi-rollout thread timestamps & tool sessions, links Claude spawn+sidechain, merges Codex SQLite+rollout subagents', async () => {
  let sqliteMod = null;
  try { sqliteMod = await import('node:sqlite'); } catch { sqliteMod = null; }
  const home = makeTempHome();
  try {
    // 1) Claude: same parent has sidechain A ('ag-A') AND creates another Agent explicitly returning ID 'ag-B' -> exact 2 subagents!
    writeJsonl(path.join(home, '.claude', 'projects', 'p1', 'main.jsonl'), [
      { type: 'user', isSidechain: false, sessionId: 'cl-parent', timestamp: '2026-06-15T08:15:00Z', message: { role: 'user', content: '/compact' } },
      { type: 'assistant', isSidechain: false, sessionId: 'cl-parent', timestamp: '2026-06-15T08:16:00Z', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'tu-1', name: 'Agent', input: {} }, { type: 'tool_use', id: 'tu-2', name: 'TaskList', input: {} }] } },
      { type: 'user', isSidechain: false, sessionId: 'cl-parent', timestamp: '2026-06-15T08:16:05Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu-1', content: '{"agent_id":"ag-B"}' }] } }
    ]);
    writeJsonl(path.join(home, '.claude', 'projects', 'p1', 'side-1.jsonl'), [
      { type: 'user', isSidechain: true, sessionId: 'cl-parent', agentId: 'ag-A', timestamp: '2026-06-15T08:16:10Z', message: { role: 'user', content: 'subagent prompt' } }
    ]);

    // 2) Codex:
    //    - 2 rollout files sharing SAME session_meta.id ('thr-shared'), same user msg, AND same tool call_id ('dup-call-1') -> 1 msg, 1 tool call!
    //    - 5 rollout files for SAME thread 'thr-tools' with 600 unique tool calls -> exact 1 tool session (NOT 5!)
    //    - SAME parent 'thr-A' has SQLite child 'thr-A-child-1' AND rollout spawn_agent returning 'thr-A-child-2' -> exact 2 Codex subagents!
    const t0 = Date.parse('2026-06-15T14:00:00Z');
    writeJsonl(path.join(home, '.codex', 'sessions', '2026', '06', 'dup-a.jsonl'), [
      { type: 'session_meta', timestamp: new Date(t0).toISOString(), payload: { id: 'thr-shared' } },
      { type: 'response_item', timestamp: new Date(t0 + 1000).toISOString(), payload: { type: 'message', role: 'user', content: 'same msg' } },
      { type: 'response_item', timestamp: new Date(t0 + 2000).toISOString(), payload: { type: 'function_call', call_id: 'dup-call-1', name: 'exec_command', arguments: '{}' } }
    ]);
    writeJsonl(path.join(home, '.codex', 'sessions', '2026', '06', 'dup-b.jsonl'), [
      { type: 'session_meta', timestamp: new Date(t0).toISOString(), payload: { id: 'thr-shared' } },
      { type: 'response_item', timestamp: new Date(t0 + 1000).toISOString(), payload: { type: 'message', role: 'user', content: 'same msg' } },
      { type: 'response_item', timestamp: new Date(t0 + 2000).toISOString(), payload: { type: 'function_call', call_id: 'dup-call-1', name: 'exec_command', arguments: '{}' } }
    ]);

    for (let f = 0; f < 5; f++) {
      const lines = [{ type: 'session_meta', timestamp: new Date(t0 + f * 60000).toISOString(), payload: { id: 'thr-tools' } }];
      for (let k = 0; k < 120; k++) {
        lines.push({ type: 'response_item', timestamp: new Date(t0 + f * 60000 + k * 100).toISOString(), payload: { type: 'custom_tool_call', call_id: `tc-${f}-${k}`, name: 'exec_command', arguments: '{}' } });
      }
      writeJsonl(path.join(home, '.codex', 'sessions', '2026', '06', `tools-${f}.jsonl`), lines);
    }

    writeJsonl(path.join(home, '.codex', 'sessions', '2026', '06', 'parent-a.jsonl'), [
      { type: 'session_meta', timestamp: new Date(t0).toISOString(), payload: { id: 'thr-A' } },
      { type: 'response_item', timestamp: new Date(t0 + 5000).toISOString(), payload: { type: 'function_call', call_id: 'sp-a2', name: 'spawn_agent', arguments: '{}' } },
      { type: 'response_item', timestamp: new Date(t0 + 5500).toISOString(), payload: { type: 'function_call_output', call_id: 'sp-a2', output: '{"thread_id":"thr-A-child-2"}' } },
      { type: 'response_item', timestamp: new Date(t0 + 6000).toISOString(), payload: { type: 'function_call', call_id: 'wt-a1', name: 'wait_agent', arguments: '{}' } }
    ]);

    let expectCodexSubagents = 1;
    if (sqliteMod && sqliteMod.DatabaseSync && supportsStrictReadOnlySqlite()) {
      const cxPath = path.join(home, '.codex', 'state_5.sqlite');
      const db = new sqliteMod.DatabaseSync(cxPath);
      db.exec('CREATE TABLE threads (id TEXT PRIMARY KEY, created_at INTEGER, updated_at INTEGER, cwd TEXT, created_at_ms INTEGER, updated_at_ms INTEGER, reasoning_effort TEXT, attached_thread_parent_id TEXT, agent_role TEXT)');
      db.prepare('INSERT INTO threads VALUES (?,?,?,?,?,?,?,?,?)').run('thr-A-child-1', Math.floor(t0 / 1000), Math.floor(t0 / 1000) + 60, null, t0, t0 + 60000, 'high', 'thr-A', null);
      db.close();
      expectCodexSubagents = 2; // SAME parent thr-A: SQLite child thr-A-child-1 + rollout spawn thr-A-child-2 = 2!
    }

    const sig = await scanLocalSignals({
      since: '2026-06-15', until: '2026-06-15', timezone: 'UTC',
      sources: ['claude', 'codex'], homeDir: home
    });

    assert.equal(sig.collaboration.subagents_total, 2 + expectCodexSubagents, '2 distinct Claude subagents + merged Codex subagents under same parent');
    // Claude (1) + Codex thr-shared (1) + thr-tools (1) + thr-A (1) = 4 tool sessions
    assert.equal(sig.collaboration.tool_sessions_scanned, 4);
    // Tool calls: Claude 2 + dup-call-1 (1, NOT 2!) + thr-tools 600 + thr-A 2 (spawn+wait) = 605
    assert.equal(sig.collaboration.tool_calls_total, 605, 'duplicate call_id across rollouts counted once');
    assert.equal(sig.sources_scanned.find(s => s.key === 'codex').messages_total, 1);
    assert.equal(sig.rhythm.hourly_events_total, 4);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

/* ---------- P1-6: Codex SQLite mid-pagination failure rollback + bilingual disclosure ---------- */
test('P1-6: Codex SQLite mid-pagination failure rolls back partial rows and discloses in both zh and en', async t => {
  let sqliteMod = null;
  try { sqliteMod = await import('node:sqlite'); } catch { sqliteMod = null; }
  if (!sqliteMod || !sqliteMod.DatabaseSync || !supportsStrictReadOnlySqlite()) {
    t.skip('strict read-only node:sqlite unavailable');
    return;
  }
  const home = makeTempHome();
  try {
    const cxPath = path.join(home, '.codex', 'state_5.sqlite');
    fs.mkdirSync(path.dirname(cxPath), { recursive: true });
    const db = new sqliteMod.DatabaseSync(cxPath);
    db.exec('CREATE TABLE threads (id TEXT PRIMARY KEY, created_at INTEGER, updated_at INTEGER, cwd TEXT, reasoning_effort TEXT)');
    const t0 = Math.floor(Date.parse('2026-06-15T10:00:00Z') / 1000);
    const ins = db.prepare('INSERT INTO threads VALUES (?,?,?,?,?)');
    for (let i = 1; i <= 500; i++) {
      ins.run(`t-${String(i).padStart(4, '0')}`, t0, t0 + 60, null, 'high');
    }
    // Row 501 has an integer beyond JS MAX_SAFE_INTEGER -> throws on batch 2 read!
    db.exec(`INSERT INTO threads VALUES ('t-0501', 9223372036854775807, ${t0 + 60}, NULL, 'high')`);
    db.close();

    const sig = await scanLocalSignals({
      since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
      sources: ['codex'], homeDir: home
    });
    const cx = sig.sources_scanned[0];
    assert.equal(cx.status, 'unavailable');
    assert.equal(cx.sessions_scanned, 0, 'all 500 partial SQLite rows must be rolled back');
    assert.equal(sig.collaboration.reasoning_effort, null, 'zero leaked reasoning rows from failed DB');
    assert.match(cx.note, /回滚跳过/);
    assert.match(cx.note_en, /rolled back/);

    // Deepseek P2-1: Real unreadable rollout file alongside valid rollout must set truncated=true & disclose count in both zh/en
    const homeFileErr = makeTempHome();
    try {
      const okFile = path.join(homeFileErr, '.codex', 'sessions', '2026', '06', 'ok.jsonl');
      const badFile = path.join(homeFileErr, '.codex', 'sessions', '2026', '06', 'bad.jsonl');
      writeJsonl(okFile, [
        { type: 'session_meta', timestamp: '2026-06-15T10:00:00Z', payload: { id: 'ok-1' } },
        { type: 'response_item', timestamp: '2026-06-15T10:01:00Z', payload: { type: 'message', role: 'user', content: 'hello world' } }
      ]);
      writeJsonl(badFile, [
        { type: 'session_meta', timestamp: '2026-06-15T10:02:00Z', payload: { id: 'bad-1' } }
      ]);
      const failBadOpen = (p, flags) => {
        if (path.basename(p) === 'bad.jsonl') {
          const err = new Error(`EACCES: permission denied, open '${p}'`);
          err.code = 'EACCES';
          throw err;
        }
        return fs.openSync(p, flags);
      };
      const partialSig = await scanLocalSignals({
        since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
        sources: ['codex'], homeDir: homeFileErr, forceNoSqlite: true, openFile: failBadOpen
      });
      const pcx = partialSig.sources_scanned[0];
      assert.equal(pcx.status, 'sampled');
      assert.equal(pcx.truncated, true);
      assert.equal(pcx.messages_total, 1);
      assert.match(pcx.note, /1 个文件读取受限已跳过/);
      assert.match(pcx.note_en, /1 unreadable files skipped/);
      assert.equal(pcx.note.includes('bad.jsonl') || pcx.note_en.includes('EACCES'), false, 'must not leak raw path or raw error');

      // When ALL files fail to open, status degrades cleanly to unavailable with zh/en count disclosure
      const failAllOpen = (p) => {
        const err = new Error(`EACCES: permission denied, open '${p}'`);
        err.code = 'EACCES';
        throw err;
      };
      const allFailSig = await scanLocalSignals({
        since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
        sources: ['codex'], homeDir: homeFileErr, forceNoSqlite: true, openFile: failAllOpen
      });
      const fcx = allFailSig.sources_scanned[0];
      assert.equal(fcx.status, 'unavailable');
      assert.equal(fcx.truncated, true);
      assert.match(fcx.note, /2 个文件不可读/);
      assert.match(fcx.note_en, /2 file errors/);
    } finally {
      fs.rmSync(homeFileErr, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

/* ---------- P1-8: Oversize line does NOT drop trailing valid line without newline; global newest-N files ---------- */
test('P1-8: oversize >256KB line keeps valid trailing line without newline, enforces byte budget, and picks global newest files', async () => {
  const home = makeTempHome();
  try {
    const hugeLine = JSON.stringify({ display: '中'.repeat(95000), timestamp: Date.parse('2026-06-15T10:00:00Z'), sessionId: 's1' });
    const validTrailing = JSON.stringify({ display: '有效末行消息', timestamp: Date.parse('2026-06-15T10:05:00Z'), sessionId: 's1' });
    writeJsonl(path.join(home, '.claude', 'history.jsonl'), [hugeLine, validTrailing], { trailingNewline: false });

    const sig = await scanLocalSignals({
      since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
      sources: ['claude'], homeDir: home, forceNoSqlite: true
    });
    assert.equal(sig.sources_scanned[0].truncated, true, 'oversize line recorded as truncated');
    assert.equal(sig.collaboration.messages_total, 1, 'valid trailing line without newline must NOT be dropped');

    // Byte budget = 1 still drops everything cleanly
    const sig1 = await scanLocalSignals({
      since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
      sources: ['claude'], homeDir: home, maxBytesPerSource: 1, forceNoSqlite: true
    });
    assert.equal(sig1.sources_scanned[0].truncated, true);
    assert.equal(sig1.collaboration.messages_total, null);

    // Global newest-N file selection: 15 files, newest is z-newest.jsonl at end, maxFilesPerSource = 1
    const homeFiles = makeTempHome();
    try {
      const baseTs = Date.parse('2026-06-15T10:00:00Z');
      for (let i = 0; i < 14; i++) {
        const fp = path.join(homeFiles, '.claude', 'projects', 'p1', `a-${String(i).padStart(2, '0')}.jsonl`);
        writeJsonl(fp, [{ type: 'user', isSidechain: false, sessionId: `old-${i}`, timestamp: new Date(baseTs + i * 1000).toISOString(), message: { role: 'user', content: 'old msg' } }]);
        const d = new Date(baseTs + i * 1000);
        fs.utimesSync(fp, d, d);
      }
      const newestPath = path.join(homeFiles, '.claude', 'projects', 'p1', 'z-newest.jsonl');
      writeJsonl(newestPath, [{ type: 'user', isSidechain: false, sessionId: 'newest-sid', timestamp: new Date(baseTs + 900000).toISOString(), message: { role: 'user', content: '请验收最新文件' } }]);
      const dNew = new Date(baseTs + 900000);
      fs.utimesSync(newestPath, dNew, dNew);

      const sigNew = await scanLocalSignals({
        since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
        sources: ['claude'], homeDir: homeFiles, maxFilesPerSource: 1, forceNoSqlite: true
      });
      assert.equal(sigNew.sources_scanned[0].truncated, true);
      assert.equal(sigNew.collaboration.messages_total, 1);
      assert.equal(sigNew.collaboration.signals.verification.count, 1, 'newest file at end of walk must be selected');
    } finally {
      fs.rmSync(homeFiles, { recursive: true, force: true });
    }

    // Deepseek P1-1 performance regression: 40,000 identical SAME-TIMESTAMP messages in one Codex rollout must stay O(n) (no O(n^2) bucket blowup)!
    const homePerf = makeTempHome();
    try {
      const baseTs = Date.parse('2026-06-15T10:00:00Z');
      const iso = new Date(baseTs).toISOString();
      const lines = [{ type: 'session_meta', timestamp: iso, payload: { id: 'perf-1' } }];
      for (let i = 0; i < 40000; i++) {
        lines.push({ type: 'response_item', timestamp: iso, payload: { type: 'message', role: 'user', content: 'repeat same command' } });
      }
      writeJsonl(path.join(homePerf, '.codex', 'sessions', '2026', '06', 'perf.jsonl'), lines);
      const tStart = Date.now();
      const sigPerf = await scanLocalSignals({
        since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
        sources: ['codex'], homeDir: homePerf, maxMessagesPerSource: 1, forceNoSqlite: true
      });
      const elapsed = Date.now() - tStart;
      assert.equal(sigPerf.sources_scanned[0].messages_total, 40000);
      assert.ok(elapsed < 3000, `40,000 identical same-timestamp messages must stay O(n), took ${elapsed}ms`);
    } finally {
      fs.rmSync(homePerf, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

/* ---------- P1-9: Conservative quote path filter, embedded-secret project basename, independent applyProfilePrivacy switches ---------- */
test('P1-9: drops Unicode/dotfile paths in quotes, rejects normalized-secret project names, and validates independent hideUsd/hideModels switches', async () => {
  assert.equal(sanitizeProjectBasename('C:\\Users\\alice\\alice-payroll', new Set(['alice'])), null);
  assert.equal(sanitizeProjectBasename('D:\\work\\repo-sk-abcdefghijklmnop', new Set(['alice'])), null);
  assert.equal(sanitizeProjectBasename('D:\\work\\repo+sk-abcdefghijklmnop', new Set(['alice'])), null);
  assert.equal(sanitizeProjectBasename('D:\\work\\agentreceipt', new Set(['alice'])), 'agentreceipt');

  const home = makeTempHome();
  try {
    writeJsonl(path.join(home, '.claude', 'history.jsonl'), [
      { display: 'check src/payroll', timestamp: Date.parse('2026-06-15T10:00:00Z'), sessionId: 's1', project: 'D:\\work\\gpt-5.6-demo' },
      { display: '打开/客户/工资单', timestamp: Date.parse('2026-06-15T10:01:00Z'), sessionId: 's1', project: 'D:\\work\\gpt-5.6-demo' },
      { display: 'check src/工资单', timestamp: Date.parse('2026-06-15T10:02:00Z'), sessionId: 's1', project: 'D:\\work\\gpt-5.6-demo' },
      { display: 'review .env', timestamp: Date.parse('2026-06-15T10:03:00Z'), sessionId: 's1', project: 'D:\\work\\gpt-5.6-demo' },
      { display: 'Use o3 for 125 dollars', timestamp: Date.parse('2026-06-15T10:04:00Z'), sessionId: 's1', project: 'D:\\work\\gpt-5.6-demo' },
      { display: '测试 ￥123', timestamp: Date.parse('2026-06-15T10:05:00Z'), sessionId: 's1', project: 'D:\\work\\gpt-5.6-demo' }
    ]);
    const sig = await scanLocalSignals({
      since: '2026-06-01', until: '2026-06-30', timezone: 'UTC',
      sources: ['claude'], homeDir: home, includeProjects: true, includeQuotes: true, forceNoSqlite: true
    });
    assert.equal(sig.collaboration.quotes.length, 2);
    assert.deepEqual(sig.collaboration.quotes.map(q => q.text).sort(), ['Use o3 for 125 dollars', '测试 ￥123']);
    // Deepseek P2-2: unified quote contract { text, count, chars, source }
    for (const q of sig.collaboration.quotes) {
      assert.equal(q.count, 1);
      assert.equal(q.chars, q.text.length);
      assert.equal(q.source, 'claude');
    }

    const rep = buildReportFromSources([
      { key: 'claude', sessionsKnown: false, sessions: [], daily: [{ date: '2026-06-15', totalTokens: 5000, totalCost: 125, inputTokens: 1000, outputTokens: 500, cacheReadTokens: 3500, cacheCreationTokens: 0, modelBreakdowns: [{ modelName: 'gpt-5.6', inputTokens: 1000, outputTokens: 500, cacheReadTokens: 3500, cacheCreationTokens: 0 }] }] }
    ], { year: 2026, timezone: 'UTC', now: new Date('2026-06-20T00:00:00Z'), signals: sig });

    // 1) hideModels ONLY: scrubs o3 and gpt-5.6-demo, KEEPS cost & dollar amounts!
    const onlyModels = applyProfilePrivacy(rep, { hideModels: true });
    assert.equal(onlyModels.totals.cost, 125);
    assert.equal(JSON.stringify(onlyModels.profile.focus.projects).includes('gpt-5.6'), false);
    assert.equal(JSON.stringify(onlyModels.profile.collaboration.quotes).includes('o3'), false);
    assert.equal(JSON.stringify(onlyModels.profile.collaboration.quotes).includes('125 dollars'), true);

    // 2) hideUsd ONLY: scrubs 125 dollars, ￥123 & cost, KEEPS model names!
    const onlyUsd = applyProfilePrivacy(rep, { hideUsd: true });
    assert.equal(onlyUsd.totals.cost, null);
    assert.equal(onlyUsd.totals.top_model, 'gpt-5.6');
    const usdQuotes = JSON.stringify(onlyUsd.profile.collaboration.quotes);
    assert.equal(usdQuotes.includes('125 dollars'), false);
    assert.equal(usdQuotes.includes('￥123'), false);
    assert.equal(usdQuotes.includes('o3'), true);

    // 3) BOTH hideUsd & hideModels (without hideQuotes)
    const both = applyProfilePrivacy(rep, { hideUsd: true, hideModels: true });
    const bothQuotes = JSON.stringify(both.profile.collaboration.quotes);
    assert.equal(/o3|125 dollars|￥123/i.test(bothQuotes), false);
    assert.equal(JSON.stringify(both.profile.focus.projects).includes('gpt-5.6'), false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }

  // Full demo redaction
  const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'demo-data.json'), 'utf8'));
  demo.profile.focus.projects[0].name = 'secret-proj';
  const redacted = applyProfilePrivacy(demo, { hideUsd: true, hideModels: true, hideProjects: true, hideQuotes: true });
  assert.equal(redacted.totals.cost, null);
  assert.equal(redacted.totals.top_model, 'Model #1');
  const fullJson = JSON.stringify(redacted);
  assert.equal(/claude-opus-5\.5|gpt-5\.6-sol|deepseek-v4\.1-flash|secret-proj|\$0|\$24,480/i.test(fullJson), false);
});

/* ---------- P2: No fabricated parallelism in persona OR punchlines, weekend-hacker sample guard, all 12 deterministic archetypes ---------- */
test('P2: no fabricated parallelism across persona & punchlines, weekend-hacker event guard, and all 12 deterministic archetypes', () => {
  const disjoint = buildReportFromSources([
    { key: 'claude', sessionsKnown: false, sessions: [], daily: [{ date: '2026-03-01', totalTokens: 5000, totalCost: 1, inputTokens: 2000, outputTokens: 1000, cacheReadTokens: 2000, cacheCreationTokens: 0 }] },
    { key: 'codex', sessionsKnown: false, sessions: [], daily: [{ date: '2026-03-02', totalTokens: 5000, totalCost: 1, inputTokens: 2000, outputTokens: 1000, cacheReadTokens: 2000, cacheCreationTokens: 0 }] },
    { key: 'opencode', sessionsKnown: false, sessions: [], daily: [{ date: '2026-03-03', totalTokens: 5000, totalCost: 0, inputTokens: 2000, outputTokens: 1000, cacheReadTokens: 2000, cacheCreationTokens: 0 }] }
  ], { year: 2026, timezone: 'UTC', now: new Date('2026-04-01T00:00:00Z'), profileEnabled: false });
  assert.equal(disjoint.profile.rhythm.parallel_agent_days, 0);
  const allCopy = JSON.stringify([disjoint.persona, disjoint.punchlines, disjoint.profile.narrative]);
  assert.equal(/同时开|同时雇|side by side|at once/i.test(allCopy), false, 'disjoint agents must never claim simultaneous usage');

  // 10 active days + 1 single weekend message (100% weekend events, hourlyEventsTotal=1) must NOT trigger weekend-hacker!
  const tenDays = Array.from({ length: 10 }, (_, i) => ({
    date: `2026-06-${String(i + 1).padStart(2, '0')}`,
    totalTokens: 1000, totalCost: 0.2, inputTokens: 300, outputTokens: 200, cacheReadTokens: 500, cacheCreationTokens: 0
  }));
  const oneWeekendSignal = {
    sqlite_available: true,
    privacy: { projects_mode: 'anonymized', quotes_included: false, redacted_secrets_count: 0, redacted_paths_count: 0 },
    sources_scanned: [{ key: 'claude', name: 'Claude Code', status: 'scanned', capabilities: ['timestamps', 'messages'], sessions_scanned: 1, messages_total: 1, messages_sampled: 1, truncated: false, note: '', note_en: '' }],
    rhythm: { hourly: Array.from({ length: 24 }, (_, h) => (h === 10 ? 1 : 0)), weekday_hourly: Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => (d === 0 && h === 10 ? 1 : 0))), hourly_events_total: 1, peak_hour: 10, late_night_share: 0, early_morning_share: 0, weekend_events_share: 100, latest_night: null, longest_session_min: null, median_session_min: null, long_session_count: null },
    collaboration: { messages_total: 1, messages_analyzed: 1, avg_chars: 10, median_chars: 10, short_command_share: 100, long_spec_share: 0, question_share: 0, bilingual_en_share: 0, signals: null, tool_calls_total: null, tool_sessions_scanned: null, top_tools: [], tool_categories: [], subagents_total: null, slash_commands_total: null, top_slash_commands: [], reasoning_effort: null, quotes: [] },
    focus: { keywords: [], domains: [], languages: [], projects_count: null, projects: [] }
  };
  const rWk = buildReportFromSources([
    { key: 'claude', sessionsKnown: false, sessions: [], daily: tenDays },
    { key: 'codex', sessionsKnown: false, sessions: [], daily: [{ date: '2026-06-05', totalTokens: 500, totalCost: 0.1, inputTokens: 100, outputTokens: 100, cacheReadTokens: 300, cacheCreationTokens: 0 }] }
  ], { since: '2026-06-01', until: '2026-06-30', timezone: 'UTC', now: new Date('2026-06-30T00:00:00Z'), signals: oneWeekendSignal });
  assert.notEqual(rWk.persona.id, 'weekend-hacker', '1 single weekend prompt must not trigger weekend-hacker');
  assert.equal(rWk.profile.coverage.level, 'partial');

  // All 12 archetypes reachable & deterministic
  const cases = [
    ['context-alchemist', { hasSignals: true, agentsCount: 4, cacheShare: 96, topShare: 45, activeDays: 120, tokens: 20e9 }],
    ['multi-agent-conductor', { hasSignals: true, agentsCount: 4, cacheShare: 80, topShare: 40, activeDays: 100, tokens: 5e9, parallelDays: 60, parallelShare: 60 }],
    ['subagent-foreman', { hasSignals: true, agentsCount: 2, cacheShare: 80, topShare: 60, activeDays: 50, tokens: 1e9, subagentsTotal: 250 }],
    ['pit-crew', { hasSignals: true, agentsCount: 2, cacheShare: 75, topShare: 60, activeDays: 50, tokens: 1e9, toolCallsTotal: 12000, toolSessionsScanned: 100 }],
    ['midnight-architect', { hasSignals: true, agentsCount: 2, cacheShare: 75, topShare: 60, activeDays: 50, tokens: 1e9, lateNightShare: 28, hourlyEventsTotal: 200, latestNight: '03:50', peakHour: 2 }],
    ['deep-thinker', { hasSignals: true, agentsCount: 2, cacheShare: 75, topShare: 60, activeDays: 40, tokens: 1e9, reasoningHighShare: 90, reasoningTotal: 50 }],
    ['verification-commander', { hasSignals: true, agentsCount: 2, cacheShare: 75, topShare: 60, activeDays: 40, tokens: 1e9, verificationRate: 25, verificationCount: 60, messagesAnalyzed: 240, medianChars: 45 }],
    ['sprint-shipper', { hasSignals: true, agentsCount: 2, cacheShare: 75, topShare: 60, activeDays: 30, tokens: 1e9, peakMonthShare: 80, activeMonthsCount: 4 }],
    ['weekend-hacker', { hasSignals: true, agentsCount: 2, cacheShare: 75, topShare: 60, activeDays: 30, tokens: 1e9, weekendShare: 52, weekendBasis: 'events', hourlyEventsTotal: 60 }],
    ['loyalist', { hasSignals: true, agentsCount: 1, cacheShare: 75, topShare: 100, activeDays: 30, tokens: 1e9 }],
    ['relentless-shipper', { hasSignals: true, agentsCount: 2, cacheShare: 75, topShare: 60, activeDays: 240, bestStreak: 45, tokens: 1e9 }],
    ['steady-builder', { hasSignals: true, agentsCount: 2, cacheShare: 75, topShare: 60, activeDays: 20, tokens: 1e8 }]
  ];
  for (const [expectedId, inp] of cases) {
    const p1 = pickRichPersona(inp);
    const p2 = pickRichPersona(inp);
    assert.equal(p1.id, expectedId, `expected ${expectedId}, got ${p1.id}`);
    assert.deepEqual(p1, p2, `determinism for ${expectedId}`);
  }
});

/* ---------- v0.4.0: inferProjectDomain null fallback, 12-archetype catalog & score spread, clean AI letter ---------- */
test('v0.4.0: inferProjectDomain returns null for unknown names, persona exports full 12-archetype catalog with spread scores, and AI letter omits disclaimer boilerplate', () => {
  assert.equal(inferProjectDomain('D:\\work\\mystery-box'), null);
  assert.equal(inferProjectDomain('D:\\work\\alpha_v2'), null);
  assert.equal(inferProjectDomain('D:\\work\\agent-orchestrator'), 'ai_agents');
  assert.equal(inferProjectDomain('D:\\work\\react-dashboard'), 'frontend_ui');
  assert.equal(inferProjectDomain('D:\\work\\postgres-api-gateway'), 'backend_systems');

  const heavy = pickRichPersona({
    hasSignals: true, agentsCount: 6, cacheShare: 96.7, topShare: 62,
    activeDays: 251, tokens: 84e9, parallelDays: 140, parallelShare: 56,
    subagentsTotal: 2778, toolCallsTotal: 45467, toolSessionsScanned: 1800,
    lateNightShare: 21, hourlyEventsTotal: 6000, latestNight: '03:58', peakHour: 22,
    reasoningHighShare: 74, reasoningTotal: 320, verificationRate: 18, verificationCount: 650,
    messagesAnalyzed: 3500, medianChars: 42, bestStreak: 54
  });
  assert.equal(Array.isArray(heavy.catalog), true);
  assert.equal(heavy.catalog.length, 12, 'catalog must list all 12 archetypes');
  for (const item of heavy.catalog) {
    assert.ok(item.summary && item.summary_en && item.criteria && item.criteria_en, `${item.id} must carry bilingual summary & criteria`);
  }
  assert.ok(heavy.scores[0].score <= 98 && heavy.scores[0].score >= 85, `top score stays realistic (${heavy.scores[0].score})`);
  assert.ok(heavy.scores[0].score - heavy.scores[4].score >= 15, `top-5 scores spread cleanly (${heavy.scores.map(s => s.score).join('/')})`);

  const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'demo-data.json'), 'utf8'));
  const letterText = JSON.stringify(demo.profile.narrative.ai_letter);
  assert.equal(/先说清口径|已默认匿名处理|Before anything else: this receipt/i.test(letterText), false, 'AI letter must omit boilerplate disclaimer prose');
});
