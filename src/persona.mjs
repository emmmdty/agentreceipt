// Deterministic, evidence-driven bilingual persona, behavioral profile & narrative builder.
// Zero network calls, zero external LLM calls. Every claim cites verified local metrics.
import { normalizeToolForOutput } from './signals.mjs';

const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const round1 = n => Math.round(num(n) * 10) / 10;
const pct = (a, b) => (b > 0 ? round1((a / b) * 100) : 0);

function fmtTokShort(n) {
  n = num(n);
  if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T';
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return Math.round(n).toString();
}

function fmtTokZh(n) {
  n = num(n);
  if (n >= 1e8) {
    const yi = n / 1e8;
    return (yi >= 1000 ? Math.round(yi).toString() : yi.toFixed(1)) + '亿';
  }
  if (n >= 1e4) {
    const wan = n / 1e4;
    return (wan >= 1000 ? Math.round(wan).toString() : wan.toFixed(1)) + '万';
  }
  return Math.round(n).toLocaleString('en-US');
}

function fmtInt(n) {
  return Math.round(num(n)).toLocaleString('en-US');
}

function fmtMinutesZh(m) {
  m = Math.round(num(m));
  if (m >= 60) {
    const h = (m / 60).toFixed(1).replace(/\.0$/, '');
    return `${h} 小时`;
  }
  return `${m} 分钟`;
}

function fmtMinutesEn(m) {
  m = Math.round(num(m));
  if (m >= 60) {
    const h = (m / 60).toFixed(1).replace(/\.0$/, '');
    return `${h}h`;
  }
  return `${m}m`;
}

/* ---------- Rhythm helpers ---------- */
function classifyPeakWindow(hour) {
  if (hour == null) return { id: null, zh: null, en: null };
  if (hour >= 0 && hour <= 4) return { id: 'late_night', zh: '深夜档 (00–04 时)', en: 'Late Night (00:00–04:59)' };
  if (hour >= 5 && hour <= 8) return { id: 'early_morning', zh: '清晨档 (05–08 时)', en: 'Early Morning (05:00–08:59)' };
  if (hour >= 9 && hour <= 12) return { id: 'morning', zh: '上午档 (09–12 时)', en: 'Morning (09:00–12:59)' };
  if (hour >= 13 && hour <= 17) return { id: 'afternoon', zh: '午后档 (13–17 时)', en: 'Afternoon (13:00–17:59)' };
  if (hour >= 18 && hour <= 21) return { id: 'evening', zh: '晚间档 (18–21 时)', en: 'Evening (18:00–21:59)' };
  return { id: 'night', zh: '夜深档 (22–23 时)', en: 'Night Shift (22:00–23:59)' };
}

function classifyChronotype(hourly, lateNightShare, earlyMorningShare) {
  if (!Array.isArray(hourly) || hourly.length !== 24) return { id: null, zh: null, en: null };
  const total = hourly.reduce((s, v) => s + v, 0);
  if (total <= 0) return { id: null, zh: null, en: null };
  const nightTotal = hourly.slice(22, 24).reduce((s, v) => s + v, 0) + hourly.slice(0, 5).reduce((s, v) => s + v, 0);
  const daytimeTotal = hourly.slice(9, 18).reduce((s, v) => s + v, 0);
  const nightPct = (nightTotal / total) * 100;
  const dayPct = (daytimeTotal / total) * 100;
  if ((lateNightShare || 0) >= 14 || nightPct >= 34) {
    return { id: 'night_owl', zh: '夜航型开发者', en: 'Night Owl Builder' };
  }
  if ((earlyMorningShare || 0) >= 18) {
    return { id: 'early_bird', zh: '清晨开工派', en: 'Early Bird Shipper' };
  }
  if (dayPct >= 58) {
    return { id: 'daytime_pro', zh: '白昼主战派', en: 'Daytime Operator' };
  }
  return { id: 'all_day', zh: '全天候在线派', en: 'Round-the-Clock Builder' };
}

/* ---------- Style tags ---------- */
function buildStyleTags(collab) {
  const tags = [];
  if (!collab || !collab.messages_analyzed) return tags;
  const sig = collab.signals || {};
  if ((collab.short_command_share || 0) >= 22) {
    tags.push({
      id: 'concise-commander',
      label: '短指令指挥官',
      label_en: 'Concise Commander',
      evidence: `${collab.short_command_share}% 的消息 ≤24 字`,
      evidence_en: `${collab.short_command_share}% of prompts ≤24 chars`
    });
  }
  if ((collab.long_spec_share || 0) >= 10 || (collab.avg_chars || 0) >= 450) {
    tags.push({
      id: 'spec-writer',
      label: '长文 Spec 派',
      label_en: 'Spec Writer',
      evidence: `平均 ${fmtInt(collab.avg_chars)} 字 · ${collab.long_spec_share}% 为 ≥300 字长指令`,
      evidence_en: `Avg ${fmtInt(collab.avg_chars)} chars · ${collab.long_spec_share}% ≥300-char specs`
    });
  }
  if ((sig.verification?.rate || 0) >= 8) {
    tags.push({
      id: 'verification-hawk',
      label: '验收控',
      label_en: 'Verification Hawk',
      evidence: `${sig.verification.count} 条消息含测试/验收/核验要求（${sig.verification.rate}%）`,
      evidence_en: `${sig.verification.count} prompts asked to verify/test (${sig.verification.rate}%)`
    });
  }
  if ((sig.delegation?.rate || 0) >= 3 || (collab.subagents_total || 0) >= 20) {
    const evZh = (collab.subagents_total || 0) >= 20
      ? `调度 ${fmtInt(collab.subagents_total)} 个子代理/支线会话`
      : `${sig.delegation.count} 条消息主动派发并行/子代理任务`;
    const evEn = (collab.subagents_total || 0) >= 20
      ? `Dispatched ${fmtInt(collab.subagents_total)} subagents/child sessions`
      : `${sig.delegation.count} prompts delegated parallel/subagent work`;
    tags.push({ id: 'delegator', label: '包工头编排', label_en: 'Subagent Foreman', evidence: evZh, evidence_en: evEn });
  }
  if ((collab.question_share || 0) >= 28) {
    tags.push({
      id: 'inquisitive',
      label: '追问型协作',
      label_en: 'Socratic Prober',
      evidence: `${collab.question_share}% 的消息以提问或确认展开`,
      evidence_en: `${collab.question_share}% of prompts are questions or checks`
    });
  }
  if ((sig.polite?.rate || 0) >= 6) {
    tags.push({
      id: 'courteous',
      label: '礼貌派甲方',
      label_en: 'Polite Collaborator',
      evidence: `${sig.polite.count} 次请/谢谢（${sig.polite.rate}%）`,
      evidence_en: `${sig.polite.count} polite markers (${sig.polite.rate}%)`
    });
  }
  if ((sig.correction?.rate || 0) >= 6 || (sig.urgency?.rate || 0) >= 2.5) {
    tags.push({
      id: 'strict-reviewer',
      label: '严苛审稿人',
      label_en: 'Strict Reviewer',
      evidence: `${sig.correction?.count || 0} 次纠偏/重做 · ${sig.urgency?.count || 0} 次催促`,
      evidence_en: `${sig.correction?.count || 0} corrections · ${sig.urgency?.count || 0} urgency nudges`
    });
  }
  if ((collab.bilingual_en_share || 0) >= 20 && (collab.bilingual_en_share || 0) <= 80) {
    tags.push({
      id: 'bilingual',
      label: '中英混血指令',
      label_en: 'Bilingual Prompter',
      evidence: `${collab.bilingual_en_share}% 英文为主，其余中文协作`,
      evidence_en: `${collab.bilingual_en_share}% English-dominant prompts`
    });
  }
  return tags.slice(0, 5);
}

/* ---------- Agent / Model Migrations & Monthly Highlights ---------- */
function buildAgentMigrations({ agents = [], monthly = null }) {
  const migrations = [];
  if (!monthly || !Array.isArray(monthly.labels) || !monthly.labels.length || !agents.length) return migrations;
  const labels = monthly.labels;
  const byAgent = monthly.by_agent || {};
  const agentNames = new Map(agents.map(a => [a.key, a.name]));

  let prevTop = null;
  const firstSeenMonth = new Map();
  for (let i = 0; i < labels.length; i++) {
    const m = labels[i];
    let bestKey = null;
    let bestTok = 0;
    let monthTotal = 0;
    for (const a of agents) {
      const v = num(byAgent[a.key]?.[i]);
      monthTotal += v;
      if (v > 0 && !firstSeenMonth.has(a.key)) firstSeenMonth.set(a.key, m);
      if (v > bestTok) { bestTok = v; bestKey = a.key; }
    }
    if (monthTotal <= 0 || !bestKey) continue;
    const share = round1((bestTok / monthTotal) * 100);
    if (prevTop && prevTop !== bestKey && share >= 45) {
      const fromName = agentNames.get(prevTop) || prevTop;
      const toName = agentNames.get(bestKey) || bestKey;
      migrations.push({
        month: m,
        kind: 'agent_shift',
        from: fromName,
        to: toName,
        summary: `${m} 主力工位从 ${fromName} 切换至 ${toName}（占当月 ${share}%）`,
        summary_en: `${m}: primary cockpit shifted from ${fromName} to ${toName} (${share}% of month)`
      });
    }
    prevTop = bestKey;
  }

  const sortedArrivals = [...firstSeenMonth.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  if (sortedArrivals.length > 1) {
    const firstMonth = sortedArrivals[0][1];
    for (const [key, m] of sortedArrivals.slice(1)) {
      if (m === firstMonth) continue;
      const name = agentNames.get(key) || key;
      const ag = agents.find(a => a.key === key);
      migrations.push({
        month: m,
        kind: 'new_agent',
        from: null,
        to: name,
        summary: `${m} 新工位 ${name} 入场（累计 ${fmtTokZh(ag?.tokens || 0)} tokens）`,
        summary_en: `${m}: ${name} joined the workflow (${fmtTokShort(ag?.tokens || 0)} tokens total)`
      });
    }
  }

  return migrations.sort((a, b) => a.month.localeCompare(b.month)).slice(0, 10);
}

function buildMonthlyHighlights({ agents = [], monthly = null }) {
  if (!monthly || !Array.isArray(monthly.labels) || !monthly.labels.length) return [];
  const labels = monthly.labels;
  const totals = monthly.tokens_total || [];
  const byAgent = monthly.by_agent || {};
  const agentNames = new Map(agents.map(a => [a.key, a.name]));

  const activeIndices = [];
  for (let i = 0; i < labels.length; i++) {
    if (num(totals[i]) > 0) activeIndices.push(i);
  }
  if (!activeIndices.length) return [];

  let peakIdx = activeIndices[0];
  let quietIdx = activeIndices[0];
  let jumpIdx = -1;
  let bestJumpRatio = 0;
  const firstMonthOfAgent = new Map();

  for (const i of activeIndices) {
    if (totals[i] > totals[peakIdx]) peakIdx = i;
    if (totals[i] < totals[quietIdx]) quietIdx = i;
    for (const a of agents) {
      if (num(byAgent[a.key]?.[i]) > 0 && !firstMonthOfAgent.has(a.key)) firstMonthOfAgent.set(a.key, i);
    }
  }
  for (let k = 1; k < activeIndices.length; k++) {
    const prevI = activeIndices[k - 1];
    const curI = activeIndices[k];
    if (totals[prevI] > 0) {
      const ratio = totals[curI] / totals[prevI];
      if (ratio >= 1.8 && ratio > bestJumpRatio) {
        bestJumpRatio = ratio;
        jumpIdx = curI;
      }
    }
  }

  const out = [];
  for (const i of activeIndices) {
    const m = labels[i];
    const tok = Math.round(num(totals[i]));
    let topKey = null;
    let topVal = 0;
    const newcomers = [];
    for (const a of agents) {
      const v = num(byAgent[a.key]?.[i]);
      if (v > topVal) { topVal = v; topKey = a.key; }
      if (firstMonthOfAgent.get(a.key) === i && i !== activeIndices[0]) newcomers.push(a.name);
    }
    const topAgent = agentNames.get(topKey) || topKey || '—';
    const topShare = tok > 0 ? round1((topVal / tok) * 100) : 0;

    let tag = '稳定推进';
    let tagEn = 'Steady Month';
    if (i === peakIdx) { tag = '峰值月份'; tagEn = 'Peak Month'; }
    else if (i === activeIndices[0]) { tag = '起点月份'; tagEn = 'Opening Month'; }
    else if (i === jumpIdx) { tag = '放量转折'; tagEn = 'Breakout Surge'; }
    else if (newcomers.length > 0) { tag = '新工位入场'; tagEn = 'New Agent Joined'; }
    else if (i === quietIdx && activeIndices.length >= 3) { tag = '低谷蓄力'; tagEn = 'Quiet Month'; }

    const newcomerNoteZh = newcomers.length ? `；新加入 ${newcomers.join(' / ')}` : '';
    const newcomerNoteEn = newcomers.length ? `; added ${newcomers.join(' / ')}` : '';
    const jumpNoteZh = i === jumpIdx ? `（环比 ${bestJumpRatio.toFixed(1)}×）` : '';
    const jumpNoteEn = i === jumpIdx ? ` (${bestJumpRatio.toFixed(1)}× vs prior active month)` : '';

    out.push({
      month: m,
      tokens: tok,
      top_agent: topAgent,
      top_agent_share: topShare,
      tag,
      tag_en: tagEn,
      summary: `${fmtTokZh(tok)} tokens${jumpNoteZh}，主力 ${topAgent}（${topShare}%）${newcomerNoteZh}`,
      summary_en: `${fmtTokShort(tok)} tokens${jumpNoteEn}, led by ${topAgent} (${topShare}%)${newcomerNoteEn}`
    });
  }
  return out;
}

/* ---------- 12 Deterministic Archetypes ---------- */
const ARCHETYPES = {
  'context-alchemist': {
    id: 'context-alchemist', name: '上下文炼金术士', en: 'THE CONTEXT ALCHEMIST',
    badge: '缓存大师', badge_en: 'Cache Master'
  },
  'multi-agent-conductor': {
    id: 'multi-agent-conductor', name: '多线编排指挥官', en: 'THE MULTI-AGENT CONDUCTOR',
    badge: '多工位编排', badge_en: 'Multi-Agent'
  },
  'multi-agent-legacy': {
    id: 'multi-agent-conductor', name: '多线编排者', en: 'THE MULTI-AGENT CONDUCTOR',
    badge: '多线编排', badge_en: 'Multi-Agent'
  },
  'subagent-foreman': {
    id: 'subagent-foreman', name: '子代理总包工头', en: 'THE SUBAGENT FOREMAN',
    badge: '并行派单', badge_en: 'Agent Foreman'
  },
  'pit-crew': {
    id: 'pit-crew', name: '工具链维修站长', en: 'THE PIT CREW CHIEF',
    badge: '高频工具流', badge_en: 'Tool Heavy'
  },
  'midnight-architect': {
    id: 'midnight-architect', name: '深夜值守架构师', en: 'THE MIDNIGHT ARCHITECT',
    badge: '深夜主场', badge_en: 'Night Owl'
  },
  'deep-thinker': {
    id: 'deep-thinker', name: '高推理深度控', en: 'THE DEEP REASONER',
    badge: '高推理偏好', badge_en: 'High Effort'
  },
  'verification-commander': {
    id: 'verification-commander', name: '验收驱动指挥官', en: 'THE VERIFICATION COMMANDER',
    badge: '严格验收', badge_en: 'Spec & QA'
  },
  'sprint-shipper': {
    id: 'sprint-shipper', name: '脉冲冲刺选手', en: 'THE SPRINT SHIPPER',
    badge: '高密冲刺', badge_en: 'Burst Mode'
  },
  'weekend-hacker': {
    id: 'weekend-hacker', name: '周末暗黑建造者', en: 'THE WEEKEND BUILDER',
    badge: '周末主力', badge_en: 'Weekend Crew'
  },
  'loyalist': {
    id: 'loyalist', name: '专一主力派', en: 'THE LOYALIST',
    badge: '单一主力', badge_en: 'Single Cockpit'
  },
  'relentless-shipper': {
    id: 'relentless-shipper', name: '全年在线选手', en: 'THE RELENTLESS SHIPPER',
    badge: '高频在线', badge_en: 'Always On'
  },
  'steady-builder': {
    id: 'steady-builder', name: '稳健建造者', en: 'THE STEADY BUILDER',
    badge: '稳健节奏', badge_en: 'Steady Cadence'
  }
};

function safeTopToolName(raw) {
  if (!raw) return null;
  const norm = normalizeToolForOutput(raw);
  return norm ? norm.name : null;
}

function buildPersonaDetails(arch, ctx) {
  const tokStr = fmtTokShort(ctx.tokens);
  const tokZh = fmtTokZh(ctx.tokens);
  const cacheStr = num(ctx.cacheShare).toFixed(1);
  const topShareStr = num(ctx.topShare).toFixed(1);
  const safeTool = safeTopToolName(ctx.topTool);
  const evidence = [];
  const traits = [];
  const traits_en = [];

  const pushEv = (key, label, label_en, value, detail, detail_en) => {
    evidence.push({ key, label, label_en, value: String(value), detail, detail_en });
  };

  if (ctx.agentsCount >= 2 && (ctx.parallelDays || 0) > 0 && (ctx.parallelShare || 0) >= 20) {
    pushEv('parallel', '同日多工位', 'Multi-Agent Days', `${ctx.parallelShare}%`,
      `${ctx.parallelDays}/${ctx.activeDays} 个活跃日记录了 ≥2 个 Agent`,
      `${ctx.parallelDays}/${ctx.activeDays} active days logged 2+ agents`);
  } else {
    pushEv('agents', '工位规模', 'Agents', `${ctx.agentsCount}`,
      `共 ${ctx.agentsCount} 个 Agent，主力占比 ${topShareStr}%`,
      `${ctx.agentsCount} coding agent(s), primary share ${topShareStr}%`);
  }

  pushEv('cache', '缓存重读', 'Cache Share', `${cacheStr}%`,
    `总计 ${tokZh} tokens 中 ${cacheStr}% 来自 prompt cache 复用`,
    `${cacheStr}% of ${tokStr} tokens served via prompt cache`);

  if (ctx.peakHour != null) {
    const hr = `${String(ctx.peakHour).padStart(2, '0')}:00`;
    pushEv('rhythm', '峰值时段', 'Peak Hour', hr,
      ctx.lateNightShare >= 12 ? `00–04 时深夜占比 ${ctx.lateNightShare}%` : `周末占比 ${ctx.weekendShare}%`,
      ctx.lateNightShare >= 12 ? `${ctx.lateNightShare}% late-night (00:00–04:59)` : `${ctx.weekendShare}% weekend activity`);
  } else {
    pushEv('cadence', '活跃节奏', 'Active Days', `${ctx.activeDays}d`,
      `最长连续 ${ctx.bestStreak || ctx.activeDays} 天 · 周末占比 ${ctx.weekendShare ?? 0}%`,
      `Best streak ${ctx.bestStreak || ctx.activeDays}d · ${ctx.weekendShare ?? 0}% weekend share`);
  }

  if (ctx.toolCallsTotal) {
    pushEv('tools', '工具调用', 'Tool Calls', fmtInt(ctx.toolCallsTotal),
      safeTool ? `最常用工具 ${safeTool}` : `共记录 ${fmtInt(ctx.toolCallsTotal)} 次工具执行`,
      safeTool ? `Top tool: ${safeTool}` : `${fmtInt(ctx.toolCallsTotal)} tool executions logged`);
  } else if (ctx.messagesAnalyzed) {
    pushEv('prompts', '协作消息', 'Prompts', fmtInt(ctx.messagesTotal),
      `中位长度 ${ctx.medianChars} 字 · 提问占比 ${ctx.questionShare}%`,
      `Median ${ctx.medianChars} chars · ${ctx.questionShare}% questions`);
  }

  if (ctx.subagentsTotal) {
    pushEv('subagents', '子代理调度', 'Subagents', fmtInt(ctx.subagentsTotal),
      `日志记录 ${fmtInt(ctx.subagentsTotal)} 个子代理/支线会话`,
      `${fmtInt(ctx.subagentsTotal)} subagents / child sessions logged`);
  } else if (ctx.reasoningHighShare != null) {
    pushEv('reasoning', '高推理占比', 'High Reasoning', `${ctx.reasoningHighShare}%`,
      `high/xhigh/max/ultra 档位占线程记录的 ${ctx.reasoningHighShare}%`,
      `high/xhigh/max/ultra accounted for ${ctx.reasoningHighShare}% of threads`);
  }

  let tagline = '';
  let tagline_en = '';

  switch (arch.id) {
    case 'context-alchemist':
      tagline = `把 ${cacheStr}% 的上下文反复回炉，用缓存把 ${tokZh} token 压成一张能看的账单。`;
      tagline_en = `Recycled ${cacheStr}% of context via prompt cache, compressing ${tokStr} tokens into a survivable bill.`;
      traits.push(`缓存重读：${cacheStr}% 的 token 来自旧上下文复用`, `多工具轮换：使用 ${ctx.agentsCount} 个 Agent`, `活跃记录：${ctx.activeDays} 个活跃日持续推进`);
      traits_en.push(`Cache maximizer: ${cacheStr}% context reused relentlessly`, `Multi-agent rig: ${ctx.agentsCount} coding agents in rotation`, `Consistent shipping: ${ctx.activeDays} logged active days`);
      break;
    case 'multi-agent-conductor':
      // P2-1: Never fabricate simultaneous/parallel claims when parallelDays === 0!
      tagline = ctx.parallelDays > 0
        ? `${ctx.agentsCount} 个工位轮流上阵，${ctx.parallelShare}% 的活跃日记录了多个 Agent 协同。`
        : `在 ${ctx.agentsCount} 个 Agent 之间按任务轮换切换，让不同工具各干各的活。`;
      tagline_en = ctx.parallelDays > 0
        ? `Using ${ctx.agentsCount} coding agents — ${ctx.parallelShare}% of active days logged 2+ agents.`
        : `Rotating across ${ctx.agentsCount} coding agents across tasks — assigning each tool where it fits best.`;
      traits.push(
        ctx.parallelDays > 0 ? `多工具协作：${ctx.agentsCount} 个 Agent，${ctx.parallelDays} 天同日使用 ≥2 个` : `多工具轮换：${ctx.agentsCount} 个 Agent 交替使用`,
        `主力占比：${topShareStr}%`,
        `缓存重读：${cacheStr}%`
      );
      traits_en.push(
        ctx.parallelDays > 0 ? `${ctx.agentsCount} agents (${ctx.parallelDays} multi-agent days)` : `Rotated across ${ctx.agentsCount} coding agents`,
        `Primary agent share: ${topShareStr}%`,
        `Cache read ratio: ${cacheStr}%`
      );
      break;
    case 'subagent-foreman':
      tagline = `不只自己敲提示词，还把 ${fmtInt(ctx.subagentsTotal)} 个子代理/支线会话排成一条流水线。`;
      tagline_en = `You don't just prompt one agent — you dispatched ${fmtInt(ctx.subagentsTotal)} subagents like a production foreman.`;
      traits.push(`子代理调度：累计 ${fmtInt(ctx.subagentsTotal)} 个子代理/子会话`, `多工具协作：${ctx.agentsCount} 个 Agent`, `缓存重读：${cacheStr}%`);
      traits_en.push(`Subagent dispatch: ${fmtInt(ctx.subagentsTotal)} child sessions/agents`, `Multi-agent stack: ${ctx.agentsCount} agents active`, `Cache read ratio: ${cacheStr}%`);
      break;
    case 'pit-crew':
      tagline = `累计 ${fmtInt(ctx.toolCallsTotal)} 次工具执行，让 Agent 直接在终端和代码库里跑完流程。`;
      tagline_en = `${fmtInt(ctx.toolCallsTotal)} tool executions logged — you run agents straight through terminals, patches, and tests.`;
      traits.push(`高频工具流：累计 ${fmtInt(ctx.toolCallsTotal)} 次工具调用`, safeTool ? `头号工具：${safeTool}` : `活跃日：${ctx.activeDays} 天`, `缓存重读：${cacheStr}%`);
      traits_en.push(`Heavy tool flow: ${fmtInt(ctx.toolCallsTotal)} tool calls`, safeTool ? `Top tool: ${safeTool}` : `Active days: ${ctx.activeDays}d`, `Cache read ratio: ${cacheStr}%`);
      break;
    case 'midnight-architect':
      tagline = `凌晨 00–04 时贡献了 ${ctx.lateNightShare}% 的活跃事件${ctx.latestNight ? `，最晚记录停在 ${ctx.latestNight}` : ''}。`;
      tagline_en = `${ctx.lateNightShare}% of logged activity landed between midnight and 5 AM${ctx.latestNight ? ` (latest at ${ctx.latestNight})` : ''}.`;
      traits.push(`深夜活跃：00–04 时占比 ${ctx.lateNightShare}%`, ctx.latestNight ? `最晚记录：${ctx.latestNight}` : `峰值小时：${String(ctx.peakHour ?? 0).padStart(2, '0')}:00`, `累计 ${tokZh} tokens · ${ctx.activeDays} 个活跃日`);
      traits_en.push(`Late-night share: ${ctx.lateNightShare}% (00:00–04:59)`, ctx.latestNight ? `Latest timestamp: ${ctx.latestNight}` : `Peak hour: ${String(ctx.peakHour ?? 0).padStart(2, '0')}:00`, `${tokStr} tokens across ${ctx.activeDays} active days`);
      break;
    case 'deep-thinker':
      tagline = `${ctx.reasoningHighShare}% 的线程推理档位拉到 high/xhigh/max/ultra，宁可多等半分钟，也要一次想透。`;
      tagline_en = `${ctx.reasoningHighShare}% of recorded reasoning threads ran at high/xhigh/max/ultra — trading speed for depth.`;
      traits.push(`高推理偏好：${ctx.reasoningHighShare}% 为 high/xhigh/max/ultra`, `总用量 ${tokZh} tokens`, `缓存重读：${cacheStr}%`);
      traits_en.push(`High reasoning effort: ${ctx.reasoningHighShare}% of threads`, `Total volume: ${tokStr} tokens`, `Cache read ratio: ${cacheStr}%`);
      break;
    case 'verification-commander':
      tagline = `${ctx.verificationRate}% 的消息在要求测试、核验或验收；活交给 Agent 干，结果必须拿证据说话。`;
      tagline_en = `${ctx.verificationRate}% of your prompts demanded tests, checks, or verification — trust nothing without receipts.`;
      traits.push(`验收驱动：${fmtInt(ctx.verificationCount)} 条消息含验证/测试要求`, `中位指令长度 ${ctx.medianChars} 字`, `活跃日 ${ctx.activeDays} 天`);
      traits_en.push(`Verification-first: ${fmtInt(ctx.verificationCount)} verification prompts`, `Median prompt: ${ctx.medianChars} chars`, `${ctx.activeDays} active days`);
      break;
    case 'sprint-shipper':
      tagline = `峰值单月扛下 ${ctx.peakMonthShare}% 的周期 token，平时收着打，一到交付窗口直接拉满。`;
      tagline_en = `Your peak month carried ${ctx.peakMonthShare}% of period tokens — quiet prep followed by full-throttle sprints.`;
      traits.push(`单月爆发：峰值月占总量 ${ctx.peakMonthShare}%`, `累计 ${tokZh} tokens`, `缓存重读：${cacheStr}%`);
      traits_en.push(`Peak month burst: ${ctx.peakMonthShare}% of total tokens`, `${tokStr} tokens logged`, `Cache read ratio: ${cacheStr}%`);
      break;
    case 'weekend-hacker':
      tagline = `周末贡献了 ${ctx.weekendShare}% 的节奏份额，别人休息的时间正是你跟 Agent 推进项目的窗口。`;
      tagline_en = `${ctx.weekendShare}% of your activity landed on Saturdays and Sundays — prime time for uninterrupted shipping.`;
      traits.push(`周末占比：${ctx.weekendShare}%`, `活跃日 ${ctx.activeDays} 天`, `累计 ${tokZh} tokens`);
      traits_en.push(`Weekend share: ${ctx.weekendShare}%`, `${ctx.activeDays} active days`, `${tokStr} tokens logged`);
      break;
    case 'loyalist':
      tagline = '一个工位干到底，把熟悉的工具用成基础设施。';
      tagline_en = 'One cockpit from start to finish — turning a single agent into muscle memory.';
      traits.push(`单一主力：${topShareStr}%`, `缓存重读 ${cacheStr}%`, '流程稳定，切换成本低', '账单集中，也更容易看懂');
      traits_en.push(`Single primary agent (${topShareStr}%)`, `Cache read ratio: ${cacheStr}%`, 'Zero tool-switching friction', 'Clean, unified receipt');
      break;
    case 'relentless-shipper':
      tagline = `累计 ${ctx.activeDays} 个活跃日，把 AI 用成日常基础设施。`;
      tagline_en = `${ctx.activeDays} active days logged — AI is no longer an experiment, it is your compiler.`;
      traits.push(`活跃日 ${ctx.activeDays} 天`, `缓存重读 ${cacheStr}%`, '稳定输出，偶尔爆发', '不用工具反而不习惯');
      traits_en.push(`${ctx.activeDays} active days`, `Cache read: ${cacheStr}%`, 'High baseline cadence with bursts', 'Ships every week without drama');
      break;
    default:
      tagline = '不追求最猛的单日峰值，按自己的节奏把活干完。';
      tagline_en = 'No vanity token spikes — steady, intentional sessions that get real code shipped.';
      traits.push(`活跃日 ${ctx.activeDays} 天`, `${ctx.agentsCount} 个 Agent 协作`, `缓存重读 ${cacheStr}%`, '用得上就用，不迷信模型');
      traits_en.push(`${ctx.activeDays} active days`, `${ctx.agentsCount} agents in the workflow`, `Cache read: ${cacheStr}%`, 'Pragmatic, model-agnostic builder');
      break;
  }

  if (ctx.hasSignals && traits.length < 4) {
    if (ctx.shortCommandShare != null && ctx.shortCommandShare >= 22) {
      traits.push(`短指令派：${ctx.shortCommandShare}% 消息不超过 24 字`);
      traits_en.push(`Concise prompter: ${ctx.shortCommandShare}% prompts ≤24 chars`);
    } else if (ctx.questionShare != null && ctx.questionShare >= 25) {
      traits.push(`追问协作：${ctx.questionShare}% 消息带问号或确认`);
      traits_en.push(`Inquisitive flow: ${ctx.questionShare}% questions & checks`);
    }
  }
  if (ctx.hasSignals && traits.length < 5 && ctx.longestSessionMin != null && ctx.longestSessionMin >= 60) {
    traits.push(`长战续航：最长单会话 ${fmtMinutesZh(ctx.longestSessionMin)}`);
    traits_en.push(`Marathon stamina: longest session ${fmtMinutesEn(ctx.longestSessionMin)}`);
  }

  return {
    id: arch.id,
    name: arch.name,
    en: arch.en,
    badge: arch.badge,
    badge_en: arch.badge_en,
    tagline,
    tagline_en,
    traits: traits.slice(0, 5),
    traits_en: traits_en.slice(0, 5),
    evidence: evidence.slice(0, 5)
  };
}

/**
 * Deterministic, explainable bilingual persona classifier.
 * Backward compatible with legacy 5-number calls while unlocking 12 behavioral archetypes
 * when local signal data is provided.
 */
export function pickRichPersona(input = {}) {
  const agentsCount = num(input.agentsCount);
  const cacheShare = num(input.cacheShare);
  const topShare = num(input.topShare);
  const activeDays = num(input.activeDays);
  const tokens = num(input.tokens);
  const bestStreak = num(input.bestStreak);
  const parallelDays = num(input.parallelDays);
  const parallelShare = num(input.parallelShare);
  const weekendShare = input.weekendShare != null ? num(input.weekendShare) : null;
  const weekendBasis = input.weekendBasis || null;
  const peakMonthShare = input.peakMonthShare != null ? num(input.peakMonthShare) : null;
  const activeMonthsCount = input.activeMonthsCount != null ? num(input.activeMonthsCount) : null;
  const peakHour = input.peakHour != null ? input.peakHour : null;
  const hourlyEventsTotal = input.hourlyEventsTotal != null ? num(input.hourlyEventsTotal) : null;
  const lateNightShare = input.lateNightShare != null ? num(input.lateNightShare) : null;
  const latestNight = input.latestNight || null;
  const longestSessionMin = input.longestSessionMin != null ? num(input.longestSessionMin) : null;
  const messagesTotal = input.messagesTotal != null ? num(input.messagesTotal) : null;
  const messagesAnalyzed = input.messagesAnalyzed != null ? num(input.messagesAnalyzed) : null;
  const medianChars = input.medianChars != null ? num(input.medianChars) : null;
  const shortCommandShare = input.shortCommandShare != null ? num(input.shortCommandShare) : null;
  const questionShare = input.questionShare != null ? num(input.questionShare) : null;
  const verificationCount = num(input.verificationCount);
  const verificationRate = input.verificationRate != null ? num(input.verificationRate) : null;
  const toolCallsTotal = input.toolCallsTotal != null ? num(input.toolCallsTotal) : null;
  const toolSessionsScanned = input.toolSessionsScanned != null ? num(input.toolSessionsScanned) : null;
  const topTool = input.topTool || null;
  const subagentsTotal = input.subagentsTotal != null ? num(input.subagentsTotal) : null;
  const reasoningHighShare = input.reasoningHighShare != null ? num(input.reasoningHighShare) : null;
  const reasoningTotal = input.reasoningTotal != null ? num(input.reasoningTotal) : null;
  const hasSignals = Boolean(input.hasSignals);

  const ctx = {
    agentsCount, cacheShare, topShare, activeDays, tokens, bestStreak,
    parallelDays, parallelShare, weekendShare, peakMonthShare, activeMonthsCount,
    peakHour, hourlyEventsTotal, lateNightShare, latestNight, longestSessionMin,
    messagesTotal, messagesAnalyzed, medianChars, shortCommandShare, questionShare,
    verificationCount, verificationRate, toolCallsTotal, toolSessionsScanned,
    topTool, subagentsTotal, reasoningHighShare, reasoningTotal, hasSignals
  };

  // Legacy token-only path
  if (!hasSignals) {
    let primaryKey = 'steady-builder';
    let secondaryKey = null;
    if (agentsCount >= 3 && cacheShare >= 92) {
      primaryKey = 'context-alchemist';
      secondaryKey = (parallelDays > 0 && parallelShare >= 25) ? 'multi-agent-conductor' : (activeDays >= 200 ? 'relentless-shipper' : null);
    } else if (agentsCount >= 3) {
      primaryKey = 'multi-agent-legacy';
      secondaryKey = activeDays >= 200 ? 'relentless-shipper' : null;
    } else if (agentsCount === 1 && topShare >= 85) {
      primaryKey = 'loyalist';
      secondaryKey = activeDays >= 200 ? 'relentless-shipper' : null;
    } else if (activeDays >= 200) {
      primaryKey = 'relentless-shipper';
      secondaryKey = agentsCount >= 2 && parallelDays > 0 ? 'multi-agent-conductor' : null;
    }
    const primary = buildPersonaDetails(ARCHETYPES[primaryKey], ctx);
    const secArch = secondaryKey ? ARCHETYPES[secondaryKey] : null;
    return {
      ...primary,
      confidence: 'basic',
      basis: 'tokens_only',
      secondary: secArch ? {
        id: secArch.id, name: secArch.name, en: secArch.en,
        reason: secArch.id === 'multi-agent-conductor' ? `${agentsCount} 个 Agent，${parallelShare}% 活跃日同日使用 ≥2 个` : `累计 ${activeDays} 个活跃日`,
        reason_en: secArch.id === 'multi-agent-conductor' ? `${agentsCount} agents active (${parallelShare}% multi-agent days)` : `${activeDays} active days logged`
      } : null,
      scores: [{ id: primary.id, name: primary.name, en: primary.en, score: 100, matched_rule: '基于 token / Agent / 活跃日形态判定', matched_rule_en: 'Derived from token, agent & cadence shape' }]
    };
  }

  // Full evidence-driven 12-archetype scorer with P2-2 minimum sample guards
  const candidates = [];
  const addScore = (key, score, ruleZh, ruleEn) => {
    if (score <= 0) return;
    const arch = ARCHETYPES[key];
    candidates.push({ key, id: arch.id, name: arch.name, en: arch.en, score: Math.round(score), matched_rule: ruleZh, matched_rule_en: ruleEn });
  };

  // 1. Context Alchemist
  if (agentsCount >= 3 && cacheShare >= 92) {
    const sc = 80 + Math.min(14, (cacheShare - 92) * 3) + (tokens >= 10e9 ? 6 : 0);
    addScore('context-alchemist', sc, `缓存重读 ${cacheShare.toFixed(1)}% 且使用 ${agentsCount} 个 Agent`, `${cacheShare.toFixed(1)}% cache read across ${agentsCount} agents`);
  }
  // 2. Multi-Agent Conductor (P2-1: only score parallel bonus when parallelDays > 0!)
  if (agentsCount >= 3 || (parallelDays >= 5 && parallelShare >= 35)) {
    const sc = 60 + (parallelDays > 0 ? Math.min(22, parallelShare * 0.45) : 0) + Math.min(12, agentsCount * 2.5);
    const ruleZh = parallelDays > 0
      ? `${agentsCount} 个 Agent，${parallelShare}% 活跃日同日使用 ≥2 个`
      : `跨 ${agentsCount} 个 Agent 轮换使用`;
    const ruleEn = parallelDays > 0
      ? `${agentsCount} agents, ${parallelShare}% multi-agent days`
      : `Rotated across ${agentsCount} coding agents`;
    addScore('multi-agent-conductor', sc, ruleZh, ruleEn);
  }
  // 3. Subagent Foreman
  if (subagentsTotal >= 30) {
    const sc = 68 + Math.min(28, Math.log10(subagentsTotal) * 10);
    addScore('subagent-foreman', sc, `累计调度 ${fmtInt(subagentsTotal)} 个子代理/子会话`, `${fmtInt(subagentsTotal)} subagents/child sessions dispatched`);
  }
  // 4. Pit Crew Chief (P2-3: ONLY compute per-session average from matched toolSessionsScanned >= 5!)
  if (toolCallsTotal >= 500) {
    const perSess = (toolSessionsScanned != null && toolSessionsScanned >= 5) ? toolCallsTotal / toolSessionsScanned : null;
    const sc = 62 + Math.min(24, Math.log10(toolCallsTotal) * 5) + (perSess != null && perSess >= 25 ? 10 : 0);
    addScore(
      'pit-crew', sc,
      `累计 ${fmtInt(toolCallsTotal)} 次工具调用${perSess != null && perSess >= 10 ? `（均 ${Math.round(perSess)} 次/工具会话）` : ''}`,
      `${fmtInt(toolCallsTotal)} tool calls${perSess != null && perSess >= 10 ? ` (~${Math.round(perSess)}/tool session)` : ''}`
    );
  }
  // 5. Midnight Architect (P2-2: require >= 20 hourly events when hourlyEventsTotal is known)
  if (lateNightShare != null && lateNightShare >= 14 && (hourlyEventsTotal == null || hourlyEventsTotal >= 20)) {
    const sc = 66 + Math.min(28, (lateNightShare - 12) * 1.4);
    addScore('midnight-architect', sc, `00–04 时深夜活跃占比 ${lateNightShare}%`, `${lateNightShare}% late-night activity (00:00–04:59)`);
  }
  // 6. Deep Reasoner (require >= 5 threads when reasoningTotal is known)
  if (reasoningHighShare != null && reasoningHighShare >= 55 && (reasoningTotal == null || reasoningTotal >= 5)) {
    const sc = 66 + Math.min(26, (reasoningHighShare - 50) * 0.6);
    addScore('deep-thinker', sc, `${reasoningHighShare}% 线程推理档位处于 high/xhigh/max/ultra`, `${reasoningHighShare}% threads ran at high/xhigh/max/ultra effort`);
  }
  // 7. Verification Commander (P2-2: require >= 20 analyzed prompts when known)
  if (verificationRate != null && verificationRate >= 10 && verificationCount >= 15 && (messagesAnalyzed == null || messagesAnalyzed >= 20)) {
    const sc = 64 + Math.min(24, verificationRate * 1.1);
    addScore('verification-commander', sc, `${verificationRate}% 消息包含测试/验收/核验指令`, `${verificationRate}% prompts requested verification/testing`);
  }
  // 8. Sprint Shipper (P2-2: require >= 2 active months when known so single-month reports never trivially trigger 100%!)
  if (peakMonthShare != null && peakMonthShare >= 50 && activeDays >= 10 && (activeMonthsCount == null || activeMonthsCount >= 2)) {
    const sc = 60 + Math.min(22, (peakMonthShare - 45) * 0.6);
    addScore('sprint-shipper', sc, `峰值单月占总量 ${peakMonthShare}%`, `Peak month accounted for ${peakMonthShare}% of total`);
  }
  // 9. Weekend Builder (P2-2: when based on hourly events, require >= 20 events so 1 weekend prompt cannot hijack!)
  const weekendSampleOk = weekendBasis !== 'events' || hourlyEventsTotal == null || hourlyEventsTotal >= 20;
  if (weekendShare != null && weekendShare >= 34 && activeDays >= 10 && weekendSampleOk) {
    const sc = 60 + Math.min(24, (weekendShare - 30) * 1.1);
    addScore('weekend-hacker', sc, `周末活跃占比 ${weekendShare}%`, `${weekendShare}% weekend activity share`);
  }
  // 10. Loyalist
  if (agentsCount === 1 && topShare >= 85) {
    addScore('loyalist', 76, `单一主力 Agent 占比 ${topShare.toFixed(1)}%`, `Single primary agent (${topShare.toFixed(1)}%)`);
  }
  // 11. Relentless Shipper
  if (activeDays >= 180) {
    const sc = 64 + Math.min(22, (activeDays - 170) * 0.25) + (bestStreak >= 30 ? 8 : 0);
    addScore('relentless-shipper', sc, `${activeDays} 个活跃日，最长连击 ${bestStreak} 天`, `${activeDays} active days, ${bestStreak}-day best streak`);
  }
  // 12. Steady Builder (always baseline)
  addScore('steady-builder', 52, `${activeDays} 个活跃日稳健推进`, `Steady cadence across ${activeDays} active days`);

  candidates.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const top = candidates[0];
  const second = candidates.find(c => c.id !== top.id) || null;
  const primary = buildPersonaDetails(ARCHETYPES[top.key], ctx);

  // P2-2: Align confidence & basis with actual sample sufficiency
  const isRichSample = Boolean(
    (messagesAnalyzed == null || messagesAnalyzed >= 20) &&
    messagesAnalyzed > 0 &&
    toolCallsTotal > 0 &&
    peakHour != null &&
    (hourlyEventsTotal == null || hourlyEventsTotal >= 20) &&
    activeDays >= 5
  );
  return {
    ...primary,
    confidence: isRichSample ? 'high' : 'medium',
    basis: isRichSample ? 'full_signals' : 'partial_signals',
    secondary: second ? {
      id: second.id,
      name: second.name,
      en: second.en,
      reason: second.matched_rule,
      reason_en: second.matched_rule_en
    } : null,
    scores: candidates.slice(0, 5).map(({ id, name, en, score, matched_rule, matched_rule_en }) => ({
      id, name, en, score, matched_rule, matched_rule_en
    }))
  };
}

/* ---------- Achievements ---------- */
function buildAchievements({ totals, agents, rhythm, collab }) {
  const list = [];
  const add = (id, tier, title, title_en, evidence, evidence_en) => {
    list.push({ id, tier, title, title_en, evidence, evidence_en });
  };
  const tok = num(totals?.tokens);
  if (tok >= 50e9) add('fifty-billion', 'legendary', '五百亿 Token 俱乐部', '50B Token Club', `累计 ${fmtTokZh(tok)} tokens`, `${fmtTokShort(tok)} tokens logged`);
  else if (tok >= 10e9) add('ten-billion', 'epic', '百亿 Token 俱乐部', '10B Token Club', `累计 ${fmtTokZh(tok)} tokens`, `${fmtTokShort(tok)} tokens logged`);
  else if (tok >= 1e9) add('billion-club', 'rare', '十亿 Token 俱乐部', 'Billion Token Club', `累计 ${fmtTokZh(tok)} tokens`, `${fmtTokShort(tok)} tokens logged`);

  if (num(totals?.cache_share) >= 92) {
    add('cache-alchemist', 'epic', '缓存炼金大师', 'Cache Alchemist', `缓存重读占比 ${num(totals.cache_share).toFixed(1)}%`, `${num(totals.cache_share).toFixed(1)}% cache read ratio`);
  }
  const streak = num(totals?.best_streak?.days);
  if (streak >= 30) add('iron-streak', 'epic', '三十日不间断', '30-Day Iron Streak', `最长连续 ${streak} 天`, `${streak}-day consecutive streak`);
  else if (streak >= 14) add('two-week-streak', 'rare', '双周连击', '14-Day Streak', `最长连续 ${streak} 天`, `${streak}-day consecutive streak`);
  else if (streak >= 7) add('week-streak', 'common', '七日不断档', 'Week Streak', `最长连续 ${streak} 天`, `${streak}-day consecutive streak`);

  if ((agents?.length || 0) >= 4) {
    add('multi-rig', 'epic', '多工位舰队', 'Agent Fleet', `共使用 ${agents.length} 个 Agent`, `${agents.length} coding agents active`);
  } else if ((rhythm?.parallel_agent_days || 0) >= 10) {
    add('dual-wield', 'rare', '双刀流开发者', 'Dual Wielder', `${rhythm.parallel_agent_days} 天同日使用 ≥2 个 Agent`, `${rhythm.parallel_agent_days} multi-agent days`);
  }

  if ((collab?.subagents_total || 0) >= 50) {
    add('subagent-commander', 'epic', '子代理指挥官', 'Subagent Commander', `调度 ${fmtInt(collab.subagents_total)} 个子代理/子会话`, `${fmtInt(collab.subagents_total)} subagents dispatched`);
  }
  if ((collab?.tool_calls_total || 0) >= 10000) {
    add('tool-powerhouse', 'epic', '万次工具流', '10K Tool Calls', `累计 ${fmtInt(collab.tool_calls_total)} 次工具调用`, `${fmtInt(collab.tool_calls_total)} tool executions`);
  } else if ((collab?.tool_calls_total || 0) >= 1000) {
    add('tool-driver', 'rare', '千次工具流', '1K Tool Calls', `累计 ${fmtInt(collab.tool_calls_total)} 次工具调用`, `${fmtInt(collab.tool_calls_total)} tool executions`);
  }
  if (rhythm?.latest_night && (rhythm.late_night_share || 0) >= 5) {
    add('past-midnight', 'rare', '午夜留痕', 'Past Midnight', `最晚记录 ${rhythm.latest_night}（00–04 时占 ${rhythm.late_night_share}%）`, `Latest log at ${rhythm.latest_night} (${rhythm.late_night_share}% late night)`);
  }
  if ((rhythm?.longest_session_min || 0) >= 180) {
    add('marathon-session', 'rare', '马拉松会话', 'Marathon Session', `单会话最长 ${fmtMinutesZh(rhythm.longest_session_min)}`, `Longest session ${fmtMinutesEn(rhythm.longest_session_min)}`);
  }
  if ((collab?.messages_total || 0) >= 1000) {
    add('thousand-prompts', 'rare', '千条指令达成', 'Thousand Prompts', `记录 ${fmtInt(collab.messages_total)} 条用户消息`, `${fmtInt(collab.messages_total)} user prompts logged`);
  }
  if ((collab?.reasoning_effort?.high_share || 0) >= 60 && (collab?.reasoning_effort?.total || 0) >= 5) {
    add('deep-thinker', 'rare', '高推理常客', 'High-Effort Thinker', `${collab.reasoning_effort.high_share}% 线程为 high/xhigh/max/ultra`, `${collab.reasoning_effort.high_share}% high/xhigh/max/ultra threads`);
  }
  return list.slice(0, 8);
}

/* ---------- Roasts & AI-POV Letter (zero fabrication, privacy-safe) ---------- */
function buildRoasts({ totals, agents, rhythm, collab }) {
  const zh = [];
  const en = [];
  const cacheShare = num(totals?.cache_share);
  const tokens = num(totals?.tokens);
  const topAgent = agents?.[0]?.name || '主力 Agent';

  if (collab?.messages_analyzed >= 10 && collab.avg_chars && collab.median_chars && collab.avg_chars > collab.median_chars * 4) {
    zh.push(`消息均值 ${fmtInt(collab.avg_chars)} 字、中位数却只有 ${fmtInt(collab.median_chars)} 字——要么一句话甩活，要么直接贴整篇说明书。`);
    en.push(`Average prompt is ${fmtInt(collab.avg_chars)} chars while median is just ${fmtInt(collab.median_chars)} — either one-line orders or full specs.`);
  }
  if (collab?.messages_analyzed >= 10 && collab?.short_command_share >= 20) {
    zh.push(`${collab.short_command_share}% 的消息不超过 24 个字：能五个字说清的事，绝不跟 AI 多聊一句。`);
    en.push(`${collab.short_command_share}% of your prompts are ≤24 chars — why explain when a terse command gets it moving?`);
  }
  if (collab?.signals?.verification?.count >= 10) {
    zh.push(`你在 ${fmtInt(collab.signals.verification.count)} 条消息里点名要求测试或验收：信任可以给，证据必须交。`);
    en.push(`You asked for tests or verification in ${fmtInt(collab.signals.verification.count)} prompts — trust is earned with receipts.`);
  }
  if (collab?.subagents_total >= 10) {
    zh.push(`单打独斗已经满足不了你了，本地日志里记下了 ${fmtInt(collab.subagents_total)} 个子代理/支线会话。`);
    en.push(`One agent wasn't enough: your local logs recorded ${fmtInt(collab.subagents_total)} subagents and child sessions.`);
  }
  if (rhythm?.latest_night) {
    zh.push(`本地日志最晚停在 ${rhythm.latest_night}，00–04 时占比 ${rhythm.late_night_share}%——熬夜改代码时只有终端陪你亮着。`);
    en.push(`Latest timestamp hit ${rhythm.latest_night} (${rhythm.late_night_share}% between midnight and 5 AM) — only the terminal stayed awake with you.`);
  }
  if (rhythm?.parallel_agent_days >= 5) {
    zh.push(`有 ${rhythm.parallel_agent_days} 天同日用到了 ≥2 个 Agent（单日最高 ${rhythm.max_agents_same_day} 个），赛博工地轮番开工。`);
    en.push(`${rhythm.parallel_agent_days} days logged 2+ agents on the same day (up to ${rhythm.max_agents_same_day} in one day) — a multi-lane factory floor.`);
  }
  if (zh.length < 3) {
    zh.push(`缓存占比 ${cacheShare.toFixed(1)}%，${topAgent} 已经把你的上下文翻得比你自己还熟。`);
    en.push(`${cacheShare.toFixed(1)}% prompt cache hit — ${topAgent} has re-read your repo more times than you ever will.`);
  }
  if (zh.length < 4) {
    zh.push(`合计 ${fmtTokZh(tokens)} tokens，全部有本地日志作证：你可以嘴硬“没怎么用 AI”，但记录不会撒谎。`);
    en.push(`${fmtTokShort(tokens)} tokens verified from local logs — you can claim you barely used AI, but the receipts disagree.`);
  }
  return { zh: zh.slice(0, 5), en: en.slice(0, 5) };
}

function buildAiLetter({ meta, totals, agents, persona, rhythm, collab, coverage, focus }) {
  const periodZh = meta?.period?.label_zh || `${meta?.year} 年度`;
  const periodEn = meta?.period?.label_en || `${meta?.year}`;
  const topAgent = agents?.[0]?.name || 'Agent';
  const tokZh = fmtTokZh(totals?.tokens || 0);
  const tokEn = fmtTokShort(totals?.tokens || 0);
  const activeDays = num(totals?.active_days);
  const bestStreak = num(totals?.best_streak?.days);
  const pZh = [];
  const pEn = [];

  const covNoteZh = coverage.level === 'tokens_only'
    ? '先说清口径：这份回执只读到了本机的 token 用量账单，没有解析你的对话正文，所以只写账单里确凿可见的你。'
    : (coverage.level === 'partial'
      ? '先说清口径：部分工具仅提供了会话或抽样记录，下面每一句都只基于本机实际读到的日志，不脑补缺失的月份。'
      : '先说清口径：这封回执全部从你本机的只读日志里整理出来，没联网、没上传，也绝不编造日志里没出现过的事。');
  const covNoteEn = coverage.level === 'tokens_only'
    ? 'Up front on scope: this note is built strictly from local token receipts without reading prompt transcripts, so it only speaks to what the ledger proves.'
    : (coverage.level === 'partial'
      ? 'Up front on scope: some local tools only exposed metadata or sampled logs; every sentence below stays strictly inside observed evidence.'
      : 'Up front on scope: this note was assembled 100% locally from read-only logs — zero cloud uploads, zero invented stories.');

  pZh.push(`${covNoteZh}在${periodZh}里，你在 ${activeDays} 个活跃日里跑出了 ${tokZh} tokens，主力是 ${topAgent}，最长连续推进了 ${bestStreak} 天。`);
  pEn.push(`${covNoteEn} Across ${periodEn}, you logged ${tokEn} tokens over ${activeDays} active days — anchored by ${topAgent} with a ${bestStreak}-day best streak.`);

  const rhythmBitsZh = [];
  const rhythmBitsEn = [];
  if (rhythm.peak_hour != null) {
    rhythmBitsZh.push(`你最常在 ${String(rhythm.peak_hour).padStart(2, '0')}:00 前后开工`);
    rhythmBitsEn.push(`your peak hour landed around ${String(rhythm.peak_hour).padStart(2, '0')}:00`);
  }
  if (rhythm.parallel_agent_days >= 5) {
    rhythmBitsZh.push(`有 ${rhythm.parallel_agent_days} 天同日用到了多个 Agent`);
    rhythmBitsEn.push(`${rhythm.parallel_agent_days} days logged multiple agents`);
  }
  if (collab.messages_analyzed) {
    rhythmBitsZh.push(`在分析到的 ${fmtInt(collab.messages_analyzed)} 条消息里，中位长度 ${collab.median_chars} 字、提问占比 ${collab.question_share}%`);
    rhythmBitsEn.push(`across ${fmtInt(collab.messages_analyzed)} analyzed prompts, median length was ${collab.median_chars} chars with ${collab.question_share}% questions`);
  }
  if (collab.tool_calls_total) {
    rhythmBitsZh.push(`一共触发了 ${fmtInt(collab.tool_calls_total)} 次工具调用`);
    rhythmBitsEn.push(`triggering ${fmtInt(collab.tool_calls_total)} logged tool calls`);
  }
  if (rhythmBitsZh.length) {
    pZh.push(`从节奏和协作方式看，${rhythmBitsZh.join('，')}。因此本地证据把你归类为「${persona.name}」。`);
    pEn.push(`Looking at your cadence and workflow, ${rhythmBitsEn.join(', ')}. That evidence puts you squarely in "${persona.en}".`);
  } else {
    pZh.push(`你的缓存重读占比达到 ${num(totals?.cache_share).toFixed(1)}%，一共动用了 ${agents?.length || 1} 个 Agent。按这份账单形态，本地规则把你归为「${persona.name}」。`);
    pEn.push(`With ${num(totals?.cache_share).toFixed(1)}% prompt cache reuse across ${agents?.length || 1} agent(s), your receipt profile lands on "${persona.en}".`);
  }

  const topDomain = focus?.domains?.[0];
  const topLangs = (focus?.languages || []).slice(0, 3).map(l => l.name);
  if (topDomain || topLangs.length) {
    const focusZh = [
      topDomain ? `重心落在「${topDomain.label}」` : '',
      topLangs.length ? `高频语言集中在 ${topLangs.join(' / ')}` : '',
      focus.projects_count ? `跨了 ${focus.projects_count} 个本地项目目录（已默认匿名处理）` : ''
    ].filter(Boolean).join('，');
    const focusEn = [
      topDomain ? `most signals centered on ${topDomain.label_en}` : '',
      topLangs.length ? `frequently touching ${topLangs.join(' / ')}` : '',
      focus.projects_count ? `spanning ${focus.projects_count} local project workspaces (anonymized by default)` : ''
    ].filter(Boolean).join(', ');
    pZh.push(`这一段周期里，你把精力花得很明确：${focusZh}。下一个周期，愿你的单测一次绿、上下文不白烧、每次交接都清清爽爽。`);
    pEn.push(`Your focus was unmistakable: ${focusEn}. Here is to greener tests, cleaner context windows, and smoother handoffs ahead.`);
  } else {
    pZh.push(`下一个周期，愿你的构建一次过、缓存命中继续稳在 ${num(totals?.cache_share).toFixed(0)}% 以上，少踩环境坑，多交付自己满意的作品。`);
    pEn.push(`Here is to clean builds, steady cache hits, fewer environment surprises, and more work you are proud to ship.`);
  }

  return {
    title: '来自本地日志的一封回执',
    title_en: 'A Note From Your Local Logs',
    paragraphs: pZh,
    paragraphs_en: pEn,
    signoff: `你的本地 Coding Agents · 仅基于本机日志（${periodZh}）`,
    signoff_en: `Your Local Coding Agents · Strictly from local logs (${periodEn})`
  };
}

/* ---------- Main Profile Builder ---------- */
export function buildProfileAndPersona({
  meta,
  totals,
  agents = [],
  monthly = null,
  daily = [],
  perSourceDailyDates = null,
  signals = null,
  profileEnabled = true
}) {
  let weekendTokens = 0;
  let totalDailyTokens = 0;
  for (const d of daily) {
    const dow = new Date(`${d.date}T12:00:00Z`).getUTCDay();
    totalDailyTokens += num(d.tokens);
    if (dow === 0 || dow === 6) weekendTokens += num(d.tokens);
  }
  const weekendTokensShare = pct(weekendTokens, totalDailyTokens);

  let parallelDays = 0;
  let maxAgentsSameDay = agents.length > 0 ? 1 : 0;
  if (perSourceDailyDates instanceof Map && perSourceDailyDates.size > 0) {
    for (const set of perSourceDailyDates.values()) {
      const sz = set.size;
      if (sz >= 2) parallelDays++;
      if (sz > maxAgentsSameDay) maxAgentsSameDay = sz;
    }
  } else if (agents.length === 1) {
    maxAgentsSameDay = 1;
  }
  const activeDays = Math.max(1, num(totals?.active_days));
  const parallelShare = pct(parallelDays, activeDays);

  let comebackCount = 0;
  let longestGapDays = 0;
  for (let i = 1; i < daily.length; i++) {
    const a = Date.parse(`${daily[i - 1].date}T00:00:00Z`);
    const b = Date.parse(`${daily[i].date}T00:00:00Z`);
    const gap = Math.round((b - a) / 86400000) - 1;
    if (gap > longestGapDays) longestGapDays = gap;
    if (gap >= 5) comebackCount++;
  }

  const mTotals = monthly?.tokens_total || [];
  const activeMonthsCount = mTotals.filter(v => num(v) > 0).length;
  const peakMonthTok = mTotals.length ? Math.max(...mTotals.map(num)) : 0;
  const peakMonthShare = pct(peakMonthTok, num(totals?.tokens));

  const sigR = signals?.rhythm || null;
  const sigC = signals?.collaboration || null;
  const sigF = signals?.focus || null;
  const sourcesScanned = Array.isArray(signals?.sources_scanned) ? signals.sources_scanned : [];
  const hasScannedSource = sourcesScanned.some(s => s.status === 'scanned' || s.status === 'sampled');
  const hasMetadataSource = sourcesScanned.some(s => s.status === 'metadata_only');
  const hourlyEventsTotal = num(sigR?.hourly_events_total);
  const hasHourly = Boolean(sigR && Array.isArray(sigR.hourly) && sigR.hourly.length === 24 && hourlyEventsTotal > 0);
  const hasChatStyle = Boolean(sigC && sigC.messages_analyzed > 0);
  const hasTools = Boolean(sigC && sigC.tool_calls_total > 0);

  const peakWin = classifyPeakWindow(hasHourly ? sigR.peak_hour : null);
  const chrono = classifyChronotype(hasHourly ? sigR.hourly : null, sigR?.late_night_share, sigR?.early_morning_share);

  const rhythm = {
    hourly: hasHourly ? sigR.hourly : null,
    weekday_hourly: hasHourly && Array.isArray(sigR.weekday_hourly) ? sigR.weekday_hourly : null,
    peak_hour: hasHourly ? sigR.peak_hour : null,
    peak_window: peakWin.id,
    peak_window_label: peakWin.zh,
    peak_window_label_en: peakWin.en,
    chronotype: chrono.id,
    chronotype_label: chrono.zh,
    chronotype_label_en: chrono.en,
    late_night_share: hasHourly ? sigR.late_night_share : null,
    early_morning_share: hasHourly ? sigR.early_morning_share : null,
    weekend_share: hasHourly && sigR.weekend_events_share != null ? sigR.weekend_events_share : weekendTokensShare,
    weekend_basis: hasHourly && sigR.weekend_events_share != null ? 'events' : 'tokens',
    latest_night: hasHourly ? (sigR?.latest_night || null) : null,
    longest_session_min: sigR?.longest_session_min ?? null,
    median_session_min: sigR?.median_session_min ?? null,
    long_session_count: sigR?.long_session_count ?? null,
    parallel_agent_days: parallelDays,
    parallel_agent_share: parallelShare,
    max_agents_same_day: maxAgentsSameDay,
    active_streaks: {
      best_days: num(totals?.best_streak?.days),
      current_days: num(totals?.current_streak),
      longest_gap_days: longestGapDays,
      comeback_count: comebackCount
    }
  };

  const agentMigrations = buildAgentMigrations({ agents, monthly });
  const collaboration = {
    messages_total: sigC?.messages_total ?? null,
    messages_analyzed: sigC?.messages_analyzed ?? null,
    avg_chars: sigC?.avg_chars ?? null,
    median_chars: sigC?.median_chars ?? null,
    short_command_share: sigC?.short_command_share ?? null,
    long_spec_share: sigC?.long_spec_share ?? null,
    question_share: sigC?.question_share ?? null,
    bilingual_en_share: sigC?.bilingual_en_share ?? null,
    signals: sigC?.signals || null,
    style_tags: [],
    tool_calls_total: sigC?.tool_calls_total ?? null,
    tool_sessions_scanned: sigC?.tool_sessions_scanned ?? null,
    top_tools: Array.isArray(sigC?.top_tools) ? sigC.top_tools : [],
    tool_categories: Array.isArray(sigC?.tool_categories) ? sigC.tool_categories : [],
    subagents_total: sigC?.subagents_total ?? null,
    slash_commands_total: sigC?.slash_commands_total ?? null,
    top_slash_commands: Array.isArray(sigC?.top_slash_commands) ? sigC.top_slash_commands : [],
    reasoning_effort: sigC?.reasoning_effort || null,
    agent_migrations: agentMigrations,
    quotes: Array.isArray(sigC?.quotes) ? sigC.quotes : []
  };
  collaboration.style_tags = buildStyleTags(collaboration);

  const focus = {
    keywords: Array.isArray(sigF?.keywords) ? sigF.keywords : [],
    domains: Array.isArray(sigF?.domains) ? sigF.domains : [],
    languages: Array.isArray(sigF?.languages) ? sigF.languages : [],
    projects_count: sigF?.projects_count ?? null,
    projects: Array.isArray(sigF?.projects) ? sigF.projects : []
  };

  const capabilities = {
    hourly_rhythm: hasHourly,
    session_duration: rhythm.longest_session_min != null,
    parallel_agents: perSourceDailyDates instanceof Map ? perSourceDailyDates.size > 0 : agents.length > 0,
    chat_style: hasChatStyle,
    tool_calls: hasTools,
    subagents: collaboration.subagents_total != null,
    slash_commands: collaboration.slash_commands_total != null,
    reasoning_effort: collaboration.reasoning_effort != null,
    domains_keywords: focus.keywords.length > 0 || focus.domains.length > 0,
    projects: focus.projects.length > 0,
    quotes: collaboration.quotes.length > 0
  };

  // P2-2: Require minimum sample thresholds for 'rich' coverage (1 message is 'partial', not 'rich')
  let coverageLevel = 'tokens_only';
  if (hasScannedSource && hasChatStyle && hasHourly && (collaboration.messages_analyzed || 0) >= 10 && hourlyEventsTotal >= 10) {
    coverageLevel = 'rich';
  } else if (hasScannedSource || hasMetadataSource || hasHourly || hasTools || hasChatStyle) {
    coverageLevel = 'partial';
  }

  const disclosures = [];
  const disclosures_en = [];
  if (!profileEnabled) {
    disclosures.push('已通过 --no-profile 跳过本地行为日志扫描；画像仅基于 ccusage token 汇总生成。');
    disclosures_en.push('Behavioral log scan disabled via --no-profile; persona derived from ccusage token summaries only.');
  } else if (signals && signals.__scanError) {
    const errZh = typeof signals.__scanError === 'object' ? signals.__scanError.zh : '本地来源暂不可用';
    const errEn = typeof signals.__scanError === 'object' ? signals.__scanError.en : 'Local source unavailable';
    disclosures.push(`本地行为信号扫描异常，已自动降级为纯 token 模式（${errZh}）。`);
    disclosures_en.push(`Local behavioral signal scan failed and degraded to tokens-only mode (${errEn}).`);
  } else if (coverageLevel === 'tokens_only') {
    disclosures.push('未扫描到可解析的本地对话/事件明细，画像已优雅降级为纯 token 与日历节奏维度，绝不编造缺失项。');
    disclosures_en.push('No local prompt/event logs parsed; profile gracefully degraded to token & calendar dimensions with zero fabrication.');
  }
  if (signals && signals.sqlite_available === false) {
    disclosures.push('当前 Node 运行环境不支持严格只读 node:sqlite（需 Node ≥22.12），OpenCode/Codex SQLite 行为维度已自动降级跳过。');
    disclosures_en.push('Strict read-only node:sqlite unavailable in this Node version (requires Node >=22.12); SQLite behavioral sources were gracefully skipped.');
  }
  const sampledSources = sourcesScanned.filter(s => s.status === 'sampled' || s.truncated);
  if (sampledSources.length > 0) {
    const names = sampledSources.map(s => s.name).join('、');
    const namesEn = sampledSources.map(s => s.name).join(', ');
    disclosures.push(`${names} 日志体量较大，已按有界字节流/索引上限抽样分析，确保低内存占用。`);
    disclosures_en.push(`${namesEn} exceeded single-pass budgets and were sampled deterministically to keep memory bounded.`);
  }
  const metaOnly = sourcesScanned.filter(s => s.status === 'metadata_only');
  if (metaOnly.length > 0) {
    const names = metaOnly.map(s => s.name).join('、');
    const namesEn = metaOnly.map(s => s.name).join(', ');
    disclosures.push(`${names} 仅读取目录/会话时间元数据，未解析正文或二进制附件。`);
    disclosures_en.push(`${namesEn} contributed timestamp/session metadata only (no prompt text or binary attachments read).`);
  }
  const privacy = signals?.privacy || {
    projects_mode: 'anonymized',
    quotes_included: false,
    redacted_secrets_count: 0,
    redacted_paths_count: 0
  };
  if (privacy.projects_mode === 'anonymized') {
    disclosures.push('隐私保护：报告默认不写入真实项目名、路径与原始对话正文（项目以匿名槽位 Project A/B 呈现）。');
    disclosures_en.push('Privacy: real project names, paths, and raw prompts are excluded by default (projects shown as anonymized slots Project A/B).');
  }

  const coverage = {
    level: coverageLevel,
    profile_enabled: Boolean(profileEnabled),
    sqlite_available: signals ? Boolean(signals.sqlite_available) : null,
    sources_scanned: sourcesScanned,
    capabilities,
    disclosures,
    disclosures_en
  };

  const topAgent = agents[0] || { share_tokens: 0, name: 'Agent' };
  const persona = pickRichPersona({
    agentsCount: agents.length,
    cacheShare: num(totals?.cache_share),
    topShare: num(topAgent.share_tokens),
    activeDays: num(totals?.active_days),
    tokens: num(totals?.tokens),
    bestStreak: num(totals?.best_streak?.days),
    parallelDays,
    parallelShare,
    weekendShare: rhythm.weekend_share,
    weekendBasis: rhythm.weekend_basis,
    peakMonthShare,
    activeMonthsCount,
    peakHour: rhythm.peak_hour,
    hourlyEventsTotal: hasHourly ? hourlyEventsTotal : 0,
    lateNightShare: rhythm.late_night_share,
    latestNight: rhythm.latest_night,
    longestSessionMin: rhythm.longest_session_min,
    messagesTotal: collaboration.messages_total,
    messagesAnalyzed: collaboration.messages_analyzed,
    medianChars: collaboration.median_chars,
    shortCommandShare: collaboration.short_command_share,
    questionShare: collaboration.question_share,
    verificationCount: collaboration.signals?.verification?.count || 0,
    verificationRate: collaboration.signals?.verification?.rate ?? null,
    toolCallsTotal: collaboration.tool_calls_total,
    toolSessionsScanned: collaboration.tool_sessions_scanned,
    topTool: collaboration.top_tools?.[0]?.name || null,
    subagentsTotal: collaboration.subagents_total,
    reasoningHighShare: collaboration.reasoning_effort?.high_share ?? null,
    reasoningTotal: collaboration.reasoning_effort?.total ?? null,
    hasSignals: coverageLevel !== 'tokens_only'
  });

  const monthly_highlights = buildMonthlyHighlights({ agents, monthly });
  const achievements = buildAchievements({ totals, agents, rhythm, collab: collaboration });
  const roasts = buildRoasts({ totals, agents, rhythm, collab: collaboration });
  const ai_letter = buildAiLetter({ meta, totals, agents, persona, rhythm, collab: collaboration, coverage, focus });

  const profile = {
    schema_version: 1,
    privacy,
    coverage,
    rhythm,
    collaboration,
    focus,
    narrative: {
      monthly_highlights,
      achievements,
      roasts,
      ai_letter
    }
  };

  return { persona, profile };
}

/* ---------- Complete Report Privacy Redaction Helper (P1-9) ---------- */
const MONEY_RE = /(?:(?:[$¥￥€£]|USD|CNY|RMB)\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\d[\d,]*(?:\.\d+)?\s?(?:dollars?|bucks?|eur|gbp|美元|美金|人民币|元|USD|CNY|RMB))/gi;
const VENDOR_MODEL_RE = /\b(?:claude[\w.-]*|opus[\w.-]*|sonnet[\w.-]*|haiku[\w.-]*|gpt-[\w.-]+|o[134](?:-[\w.-]+)?|deepseek[\w.-]*|gemini[\w.-]*|glm[\w.-]*|minimax[\w.-]*|kimi[\w.-]*|mimo[\w.-]*|doubao[\w.-]*|hy4[\w.-]*)\b/gi;

/**
 * Deeply redact a full AgentReceipt report according to privacy switches.
 * Covers ALL structured fields, derived copy, totals, agents, models, persona, punchlines, and profile.
 */
export function applyProfilePrivacy(report, { hideUsd = false, hideModels = false, hideProjects = false, hideQuotes = false } = {}) {
  if (!report || typeof report !== 'object') return report;
  const r = structuredClone ? structuredClone(report) : JSON.parse(JSON.stringify(report));

  const modelNamesRanked = Array.isArray(r.models)
    ? r.models.filter(m => m && m.model).map(m => String(m.model))
    : [];
  const modelMap = new Map(modelNamesRanked.map((m, i) => [m, `Model #${i + 1}`]));
  const modelNamesByLen = modelNamesRanked.slice().sort((a, b) => b.length - a.length);
  const familyNames = Array.isArray(r.families)
    ? r.families.filter(f => f && f.family).map(f => String(f.family))
    : [];
  const familyMap = new Map(familyNames.map((f, i) => [f, `Family #${i + 1}`]));

  const scrubStr = s => {
    let out = String(s == null ? '' : s);
    if (hideUsd) out = out.replace(MONEY_RE, '••••');
    if (hideModels) {
      for (const name of modelNamesByLen) out = out.split(name).join(modelMap.get(name) || 'Model');
      out = out.replace(VENDOR_MODEL_RE, 'Model');
    }
    return out;
  };
  const scrubArr = arr => (Array.isArray(arr) ? arr.map(scrubStr) : arr);

  if (hideUsd) {
    if (r.meta) r.meta.paid = null;
    if (r.totals) {
      r.totals.cost = null;
      r.totals.avg_cost_per_active_day = null;
      if (r.totals.peak_day) r.totals.peak_day.cost = null;
      if (r.totals.peak_month) r.totals.peak_month.cost = null;
    }
    if (Array.isArray(r.agents)) {
      for (const a of r.agents) {
        a.cost = null;
        a.share_cost = null;
        a.monthly_avg_cost = null;
        if (Array.isArray(a.monthly_cost)) a.monthly_cost = a.monthly_cost.map(() => null);
      }
    }
    if (r.monthly && Array.isArray(r.monthly.cost_total)) r.monthly.cost_total = r.monthly.cost_total.map(() => null);
    if (Array.isArray(r.daily)) {
      for (const d of r.daily) d.cost = null;
    }
    if (r.superlatives) r.superlatives.peak_cost_day = null;
    if (r.first_use?.decade) r.first_use.decade.cost = null;
    if (Array.isArray(r.audit?.sources)) {
      for (const s of r.audit.sources) s.cost = null;
    }
  }

  if (hideModels) {
    if (r.totals) r.totals.top_model = modelMap.get(r.totals.top_model) || 'Model #1';
    if (Array.isArray(r.models)) {
      r.models.forEach((m, i) => {
        m.model = modelMap.get(m.model) || `Model #${i + 1}`;
        m.family = familyMap.get(m.family) || `Family #${i + 1}`;
      });
    }
    if (Array.isArray(r.families)) {
      r.families.forEach((f, i) => { f.family = familyMap.get(f.family) || `Family #${i + 1}`; });
    }
    if (Array.isArray(r.agents)) {
      for (const a of r.agents) {
        if (Array.isArray(a.top_models)) {
          a.top_models.forEach((tm, i) => {
            tm.model = modelMap.get(tm.model) || `Model #${i + 1}`;
            tm.family = familyMap.get(tm.family) || `Family #${i + 1}`;
          });
        }
      }
    }
  }

  if (hideUsd || hideModels) {
    if (r.persona) {
      r.persona.tagline = scrubStr(r.persona.tagline);
      r.persona.tagline_en = scrubStr(r.persona.tagline_en);
      r.persona.traits = scrubArr(r.persona.traits);
      r.persona.traits_en = scrubArr(r.persona.traits_en);
      if (Array.isArray(r.persona.evidence)) {
        for (const ev of r.persona.evidence) {
          ev.value = scrubStr(ev.value);
          ev.detail = scrubStr(ev.detail);
          ev.detail_en = scrubStr(ev.detail_en);
        }
      }
      if (r.persona.secondary) {
        r.persona.secondary.reason = scrubStr(r.persona.secondary.reason);
        r.persona.secondary.reason_en = scrubStr(r.persona.secondary.reason_en);
      }
      if (Array.isArray(r.persona.scores)) {
        for (const sc of r.persona.scores) {
          sc.matched_rule = scrubStr(sc.matched_rule);
          sc.matched_rule_en = scrubStr(sc.matched_rule_en);
        }
      }
    }
    if (r.punchlines) {
      r.punchlines.zh = scrubArr(r.punchlines.zh);
      r.punchlines.en = scrubArr(r.punchlines.en);
    }
    if (Array.isArray(r.agents)) {
      for (const a of r.agents) {
        if (a.description) a.description = scrubStr(a.description);
        if (a.description_en) a.description_en = scrubStr(a.description_en);
      }
    }
    if (Array.isArray(r.first_use?.encounters)) {
      for (const e of r.first_use.encounters) {
        if (e.note) e.note = scrubStr(e.note);
      }
    }
    if (Array.isArray(r.audit?.sources)) {
      for (const s of r.audit.sources) {
        if (s.note) s.note = scrubStr(s.note);
      }
    }
  }

  if (r.profile) {
    if (hideProjects && r.profile.focus && Array.isArray(r.profile.focus.projects)) {
      r.profile.focus.projects = r.profile.focus.projects.map(p => ({ ...p, name: null }));
      if (r.profile.privacy) r.profile.privacy.projects_mode = 'anonymized';
    }
    if (hideQuotes && r.profile.collaboration) {
      r.profile.collaboration.quotes = [];
      if (r.profile.privacy) r.profile.privacy.quotes_included = false;
      if (r.profile.coverage?.capabilities) r.profile.coverage.capabilities.quotes = false;
    }
    if (hideUsd || hideModels) {
      // P1-9: Scrub retained quotes, style_tags, retained project names, keywords & all narrative free text!
      if (Array.isArray(r.profile.collaboration?.quotes)) {
        for (const q of r.profile.collaboration.quotes) {
          if (q && q.text != null) q.text = scrubStr(q.text);
        }
      }
      if (Array.isArray(r.profile.collaboration?.style_tags)) {
        for (const tag of r.profile.collaboration.style_tags) {
          if (!tag || typeof tag !== 'object') continue;
          if (tag.evidence != null) tag.evidence = scrubStr(tag.evidence);
          if (tag.evidence_en != null) tag.evidence_en = scrubStr(tag.evidence_en);
        }
      }
      if (Array.isArray(r.profile.focus?.projects)) {
        for (const p of r.profile.focus.projects) {
          if (p && p.name != null) p.name = scrubStr(p.name);
        }
      }
      if (Array.isArray(r.profile.focus?.keywords)) {
        for (const kw of r.profile.focus.keywords) {
          if (kw && kw.term != null) kw.term = scrubStr(kw.term);
        }
      }
      if (r.profile.narrative?.roasts) {
        r.profile.narrative.roasts.zh = scrubArr(r.profile.narrative.roasts.zh);
        r.profile.narrative.roasts.en = scrubArr(r.profile.narrative.roasts.en);
      }
      if (r.profile.narrative?.ai_letter) {
        if (r.profile.narrative.ai_letter.title) r.profile.narrative.ai_letter.title = scrubStr(r.profile.narrative.ai_letter.title);
        if (r.profile.narrative.ai_letter.title_en) r.profile.narrative.ai_letter.title_en = scrubStr(r.profile.narrative.ai_letter.title_en);
        r.profile.narrative.ai_letter.paragraphs = scrubArr(r.profile.narrative.ai_letter.paragraphs);
        r.profile.narrative.ai_letter.paragraphs_en = scrubArr(r.profile.narrative.ai_letter.paragraphs_en);
        if (r.profile.narrative.ai_letter.signoff) r.profile.narrative.ai_letter.signoff = scrubStr(r.profile.narrative.ai_letter.signoff);
        if (r.profile.narrative.ai_letter.signoff_en) r.profile.narrative.ai_letter.signoff_en = scrubStr(r.profile.narrative.ai_letter.signoff_en);
      }
      if (Array.isArray(r.profile.narrative?.achievements)) {
        for (const a of r.profile.narrative.achievements) {
          a.evidence = scrubStr(a.evidence);
          a.evidence_en = scrubStr(a.evidence_en);
        }
      }
      if (Array.isArray(r.profile.narrative?.monthly_highlights)) {
        for (const h of r.profile.narrative.monthly_highlights) {
          h.summary = scrubStr(h.summary);
          h.summary_en = scrubStr(h.summary_en);
        }
      }
      if (Array.isArray(r.profile.collaboration?.agent_migrations)) {
        for (const m of r.profile.collaboration.agent_migrations) {
          m.summary = scrubStr(m.summary);
          m.summary_en = scrubStr(m.summary_en);
        }
      }
    }
  }
  return r;
}
