import React, { useMemo, useState } from 'react';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { fmtTok, fmtTokParts, fmtUsd, fmtInt, maskModelName, redactText } from '@/lib/utils.js';

const SIGNAL_META = [
  ['verification', '验收测试', 'Verification'],
  ['directive', '直接指令', 'Direct Orders'],
  ['delegation', '并行委派', 'Delegation'],
  ['correction', '纠偏回滚', 'Corrections'],
  ['polite', '礼貌致谢', 'Politeness'],
  ['urgency', '催促加急', 'Urgency'],
  ['frustration', '吐槽情绪', 'Frustration']
];

const DAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const FALLBACK_CATALOG = [
  { id: 'context-alchemist', name: '上下文炼金术士', en: 'THE CONTEXT ALCHEMIST', summary: '极度擅长复用长上下文与 prompt cache，在多工位高算力下把边际成本压到极低。', summary_en: 'Turns prompt caching into leverage across multiple agents.', criteria: '≥3 个 Agent 且缓存重读 ≥92%', criteria_en: '3+ agents with ≥92% cache read' },
  { id: 'subagent-foreman', name: '子代理总包工头', en: 'THE SUBAGENT FOREMAN', summary: '高频拆解任务并调度大量子代理 / 支线会话并行干活。', summary_en: 'Dispatches parallel subagents like a production foreman.', criteria: '日志记录 ≥30 个子代理 / 子会话', criteria_en: '30+ logged subagents' },
  { id: 'pit-crew', name: '工具链维修站长', en: 'THE PIT CREW CHIEF', summary: '让 Agent 深度接管终端、文件检索、补丁与测试执行。', summary_en: 'Drives agents through shell, search, patch, and test loops.', criteria: '累计 ≥500 次工具调用', criteria_en: '500+ tool executions' },
  { id: 'multi-agent-conductor', name: '多线编排指挥官', en: 'THE MULTI-AGENT CONDUCTOR', summary: '同时驾驭多个编程 Agent，高频同日协同推进。', summary_en: 'Orchestrates multiple coding agents with same-day overlap.', criteria: '≥3 个 Agent 或同日多工位 ≥35%', criteria_en: '3+ agents or ≥35% multi-agent days' },
  { id: 'relentless-shipper', name: '全年在线选手', en: 'THE RELENTLESS SHIPPER', summary: '把 AI 编程融入日常基础设施，全年稳定在线推进。', summary_en: 'Ships relentlessly across the calendar.', criteria: '活跃日 ≥180 天', criteria_en: '≥180 active days' },
  { id: 'deep-thinker', name: '高推理深度控', en: 'THE DEEP REASONER', summary: '长期把推理档位推到 high / xhigh / max / ultra。', summary_en: 'Prefers deep reasoning modes over fast replies.', criteria: '高推理档位线程占比 ≥55%', criteria_en: '≥55% high-effort threads' },
  { id: 'verification-commander', name: '验收驱动指挥官', en: 'THE VERIFICATION COMMANDER', summary: '坚持先证据后放行，高频要求单测、核验与回归。', summary_en: 'Demands tests and proof before accepting output.', criteria: '验收 / 测试指令占比 ≥10%', criteria_en: '≥10% verification prompts' },
  { id: 'midnight-architect', name: '深夜值守架构师', en: 'THE MIDNIGHT ARCHITECT', summary: '午夜到凌晨五点灵感最旺，习惯深夜攻克硬骨头。', summary_en: 'Does deepest work between midnight and 5 AM.', criteria: '00–04 时活跃占比 ≥14%', criteria_en: '≥14% late-night activity' },
  { id: 'sprint-shipper', name: '脉冲冲刺选手', en: 'THE SPRINT SHIPPER', summary: '平时蓄力筹备，关键交付月火力全开。', summary_en: 'Surges to carry half the period in one peak month.', criteria: '峰值单月占比 ≥50%', criteria_en: 'Peak month ≥50% share' },
  { id: 'weekend-hacker', name: '周末暗黑建造者', en: 'THE WEEKEND BUILDER', summary: '把周末变成不受打扰的深度建造窗口。', summary_en: 'Turns weekends into deep-building sprints.', criteria: '周末活跃占比 ≥34%', criteria_en: '≥34% weekend share' },
  { id: 'loyalist', name: '专一主力派', en: 'THE LOYALIST', summary: '认准一个主力 Agent 打磨到极致，零切换摩擦。', summary_en: 'Commits to one primary agent until muscle memory.', criteria: '仅 1 个 Agent 且占比 ≥85%', criteria_en: '1 agent with ≥85% share' },
  { id: 'steady-builder', name: '稳健建造者', en: 'THE STEADY BUILDER', summary: '不追浮夸峰值，按清晰节奏稳定交付。', summary_en: 'Ships steady, intentional code without vanity spikes.', criteria: '稳健推进基线画像', criteria_en: 'Baseline steady archetype' }
];

function stripDisclaimerLead(p) {
  return String(p || '')
    .replace(/^先说清口径：[^。]*。/, '')
    .replace(/^Up front on scope:[^.]*\.\s*/i, '')
    .replace(/（已默认匿名处理）/g, '')
    .replace(/\s*\(anonymized by default\)/gi, '')
    .trim();
}

function stripLeadingMonth(summary, month) {
  let s = String(summary || '').trim();
  if (month && s.startsWith(month)) {
    s = s.slice(month.length).replace(/^[\s:：·—-]+/, '');
  }
  return s;
}

function formatMigrationText(text) {
  // Keep numbers + units together so "tokens)" never drops onto an orphan line
  return String(text || '').replace(/(\d[\d.,]*(?:亿|万|[BMK])?)\s*(tokens?)/gi, '$1\u00A0$2');
}

function buildCalendarData(daily = [], year = 2026) {
  const map = new Map((daily || []).map(d => [d.date, Number(d.tokens) || 0]));
  const max = Math.max(...[...map.values()], 1);
  const start = new Date(`${year}-01-01T12:00:00Z`);
  const endIso = daily.length ? daily[daily.length - 1].date : `${year}-12-31`;
  const end = new Date(`${endIso}T12:00:00Z`);
  const cells = [];
  const padStart = start.getUTCDay();
  for (let i = 0; i < padStart; i++) cells.push({ empty: true });
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    const v = map.get(iso) || 0;
    let lvl = 0;
    if (v > 0) {
      const r = Math.log10(v + 1) / Math.log10(max + 1);
      lvl = r > 0.86 ? 4 : (r > 0.72 ? 3 : (r > 0.56 ? 2 : 1));
    }
    cells.push({ iso, v, lvl, month: Number(iso.slice(5, 7)) });
  }
  const cols = Math.ceil(cells.length / 7);
  // Month label column indices
  const monthMarks = [];
  const seen = new Set();
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < 7; r++) {
      const cell = cells[c * 7 + r];
      if (cell && !cell.empty && !seen.has(cell.month)) {
        seen.add(cell.month);
        monthMarks.push({ col: c, month: cell.month });
      }
    }
  }
  return { cells, cols, monthMarks };
}

function AtlasHeroOrbit({ agents = [], cacheShare = 0 }) {
  const orbits = [
    { r: 58, ang: -0.68, sz: 11, col: 'var(--accent-2)' },
    { r: 96, ang: 0.62, sz: 8.5, col: 'var(--accent)' },
    { r: 132, ang: 2.38, sz: 7, col: 'var(--accent)' },
    { r: 164, ang: -2.25, sz: 5.5, col: 'var(--fg-muted)' },
    { r: 164, ang: 1.48, sz: 5.5, col: 'var(--fg-muted)' },
    { r: 132, ang: -1.42, sz: 4, col: 'var(--fg-dim)' }
  ];
  const shortName = a => (a.key === 'dsh' ? 'DSH' : (a.key === 'claude' ? 'Claude' : a.name));
  return (
    <div className="w-full max-w-[440px] mx-auto">
      <svg viewBox="-56 0 532 420" className="w-full h-auto block">
        <line x1="20" y1="210" x2="400" y2="210" stroke="var(--border)" strokeWidth="1" />
        <line x1="210" y1="20" x2="210" y2="400" stroke="var(--border)" strokeWidth="1" />
        {[58, 96, 132, 164].map((r, i) => (
          <circle
            key={r} cx="210" cy="210" r={r} fill="none" stroke="var(--accent)"
            strokeWidth={i === 3 ? 1.4 : 0.9}
            strokeDasharray={i === 1 ? '4 4' : undefined}
            opacity={i === 3 ? 0.85 : 0.42}
          />
        ))}
        <ellipse cx="210" cy="210" rx="176" ry="70" transform="rotate(-24 210 210)" fill="none" stroke="var(--accent-2)" strokeWidth="1.2" />
        <ellipse cx="210" cy="210" rx="176" ry="70" transform="rotate(38 210 210)" fill="none" stroke="var(--accent)" strokeWidth="0.9" strokeDasharray="3 3" opacity="0.45" />
        <circle cx="210" cy="210" r="24" fill="var(--accent)" />
        <text x="210" y="214" fill="var(--accent-fg)" fontSize="11" fontFamily="var(--font-mono)" fontWeight="700" textAnchor="middle">
          {Number(cacheShare).toFixed(1)}%
        </text>
        {agents.slice(0, 6).map((a, idx) => {
          const o = orbits[idx];
          const x = 210 + Math.cos(o.ang) * o.r;
          const y = 210 + Math.sin(o.ang) * o.r;
          return (
            <g key={a.key || idx}>
              <circle cx={x} cy={y} r={o.sz} fill={o.col} />
              <text
                x={x + (x >= 210 ? 12 : -12)}
                y={y + 4}
                fill="var(--fg)"
                fontSize="11"
                fontFamily="var(--font-mono)"
                textAnchor={x >= 210 ? 'start' : 'end'}
              >
                {shortName(a)} {a.share_tokens}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ReportBody({
  report: R,
  themeId,
  lang,
  hideUsd,
  hideModels,
  hidePersonal,
  setHidePersonal,
  paid,
  setPaid,
  roiCurrency,
  setRoiCurrency,
  paidUsd
}) {
  const isEn = lang === 'en';
  const isZine = themeId === 'zine';
  const isAtlas = themeId === 'atlas';
  const T = R.totals || {};
  const tokStr = fmtTok(T.tokens, lang);
  const periodLbl = isEn ? (R.meta?.period?.label_en || `${R.meta?.year}`) : (R.meta?.period?.label_zh || `${R.meta?.year} 年度`);
  const topAgent = R.agents?.[0];
  const topModel = maskModelName(T.top_model, 0, { hideModels, lang });
  const roi = (!hideUsd && paidUsd > 0 && T.cost > 0) ? (T.cost / paidUsd) : 0;

  const cal = useMemo(() => buildCalendarData(R.daily, R.meta?.year || 2026), [R.daily, R.meta?.year]);
  const activeMonths = useMemo(() => {
    const labels = R.monthly?.labels || [];
    const totals = R.monthly?.tokens_total || [];
    return labels.map((month, i) => ({ month, tokens: Number(totals[i]) || 0 })).filter(x => x.tokens > 0);
  }, [R.monthly]);
  const maxMonthTok = Math.max(...activeMonths.map(x => x.tokens), 1);

  const migrations = R.profile?.collaboration?.agent_migrations || [];
  const scores = R.persona?.scores || [];
  const achievements = R.profile?.narrative?.achievements || [];
  const roasts = (isEn ? R.profile?.narrative?.roasts?.en : R.profile?.narrative?.roasts?.zh) || [];
  const [roastIdx, setRoastIdx] = useState(0);

  const letterObj = R.profile?.narrative?.ai_letter;
  const letterParas = useMemo(() => {
    const raw = letterObj ? ((isEn ? letterObj.paragraphs_en : letterObj.paragraphs) || []) : [];
    return raw.map(p => redactText(stripDisclaimerLead(p), { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels })).filter(Boolean);
  }, [letterObj, isEn, hideUsd, hideModels, R.models, lang]);

  const hourly = R.profile?.rhythm?.hourly || [];
  const maxH = Math.max(...hourly, 1);
  const peakHour = R.profile?.rhythm?.peak_hour;
  const weekdayHourly = R.profile?.rhythm?.weekday_hourly || [];
  const maxWh = Math.max(...weekdayHourly.flat(), 1);
  const signals = R.profile?.collaboration?.signals || null;
  const toolCats = R.profile?.collaboration?.tool_categories || [];
  const reasonDist = R.profile?.collaboration?.reasoning_effort?.distribution || [];
  const reasonHigh = R.profile?.collaboration?.reasoning_effort?.high_share;
  const quotes = hidePersonal ? [] : (R.profile?.collaboration?.quotes || []);
  const projects = R.profile?.focus?.projects || [];
  const languages = R.profile?.focus?.languages || [];
  const keywords = (R.profile?.focus?.keywords || []).slice(0, 12);
  const maxAgentTok = Math.max(...(R.agents || []).map(a => a.tokens), 1);
  const maxModelTok = Math.max(...(R.models || []).map(m => m.tokens), 1);
  const maxLangCnt = Math.max(...languages.map(l => l.count), 1);
  const maxProjSess = Math.max(...projects.map(p => p.sessions), 1);

  const storyChapters = useMemo(() => {
    const peakMonth = R.monthly?.labels?.[R.monthly?.tokens_total?.indexOf(Math.max(...(R.monthly?.tokens_total || [0])))] || T.peak_month?.month || '—';
    const peakMonthTokens = T.peak_month?.tokens || Math.max(...(R.monthly?.tokens_total || [0]));
    const firstDate = R.first_use?.first_date || R.meta?.period?.since || '—';
    const rhythm = R.profile?.rhythm || {};
    const toolCalls = R.profile?.collaboration?.tool_calls_total || 0;
    const chapterText = [
      {
        number: '01',
        kicker: isEn ? 'THE FIRST TRACE' : '第一次留下轨迹',
        title: isEn ? `Day ${R.first_use?.day_number || 1} of the run` : `从第 ${R.first_use?.day_number || 1} 天开始`,
        body: isEn
          ? `${firstDate} is the first local trace in this report. ${R.first_use?.first_agent_name || topAgent?.name || 'Your first agent'} opened the yearbook.`
          : `${firstDate} 是这份报告里最早的本地记录。${R.first_use?.first_agent_name || topAgent?.name || '第一个 Agent'} 在这里打开了这一年的年鉴。`,
        stat: R.first_use?.first_day_tokens ? fmtTok(R.first_use.first_day_tokens, lang) : '—',
        statLabel: isEn ? 'tokens on day one' : '首日 tokens'
      },
      {
        number: '02',
        kicker: isEn ? 'THE TURNING POINT' : '年度转折点',
        title: isEn ? `${peakMonth} carried the heaviest load` : `${peakMonth} 扛下了最大算力`,
        body: isEn
          ? `${fmtTok(peakMonthTokens, 'en')} tokens landed in the peak month, making the quiet months part of the same story.`
          : `峰值月份留下 ${fmtTok(peakMonthTokens, 'zh')} tokens，前面的低谷也因此成为同一条叙事线。`,
        stat: peakMonth,
        statLabel: isEn ? 'peak month' : '峰值月份'
      },
      {
        number: '03',
        kicker: isEn ? 'THE CREW ARRIVES' : '工位陆续入场',
        title: isEn ? `${R.agents.length} agents, one working rhythm` : `${R.agents.length} 个 Agent，合成一套节奏`,
        body: isEn
          ? `${migrations.length || R.agents.length} onboarding beats mark how the workflow expanded from one cockpit into a small local fleet.`
          : `从单一工位到多工位舰队，${migrations.length || R.agents.length} 个入场节点记录了工作流如何逐渐展开。`,
        stat: `${R.agents.length}`,
        statLabel: isEn ? 'agent tracks' : '代理轨道'
      },
      {
        number: '04',
        kicker: isEn ? 'THE WORKING FINGERPRINT' : '协作指纹',
        title: isEn ? (R.persona?.en || 'A local working style') : (R.persona?.name || '一套本地工作方式'),
        body: isEn
          ? `${fmtInt(toolCalls)} tool calls, ${rhythm.parallel_agent_days || 0} multi-agent days, and a ${rhythm.chronotype_label_en || 'distinct cadence'} shape the evidence behind this persona.`
          : `${fmtInt(toolCalls)} 次工具调用、${rhythm.parallel_agent_days || 0} 天同日多工位，以及「${rhythm.chronotype_label || '独特节奏'}」共同构成这份画像的证据。`,
        stat: R.persona?.confidence === 'high' ? (isEn ? 'HIGH' : '高') : (R.persona?.confidence || '—'),
        statLabel: isEn ? 'confidence' : '置信度'
      }
    ];
    return chapterText;
  }, [R, T, isEn, lang, migrations.length, topAgent?.name]);

  const heatBg = lvl => `var(--heat-${lvl})`;
  const reasonColors = isAtlas
    ? ['var(--accent)', 'var(--accent-2)', '#4B6DB5', '#7B96CC', '#B2C2E0', '#D4DEC8']
    : (isZine
      ? ['var(--accent)', 'var(--accent-2)', '#0D0D10', '#2EE59D', '#7C5CFF', '#D4D0C0']
      : ['var(--accent)', 'var(--fg)', '#6E6A61', '#A6A196', '#C8C3B7', '#DDD9CE']);

  // Full 12-archetype catalog and audit drawers are rendered by ReportFooter below ShareStudio
  return (
    <>
      {/* ==================== HERO ==================== */}
      {isZine ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
          <div className="lg:col-span-7 bg-[var(--accent)] text-white border-[3px] border-[var(--border-strong)] p-7 sm:p-9 flex flex-col justify-between" style={{ boxShadow: 'var(--shadow)' }}>
            <div>
              <span className="inline-block bg-[#0D0D10] text-[#F7EC59] font-mono-num text-[12px] font-extrabold px-2.5 py-1 mb-4">
                {periodLbl} · {R.meta?.period?.since} — {R.meta?.period?.until}
              </span>
              <div className="font-display font-black text-[clamp(62px,8.5vw,118px)] leading-[0.9] tracking-[-0.045em] text-[#F7EC59] whitespace-nowrap">
                {tokStr}
              </div>
              <p className="text-[19px] font-bold mt-5 leading-snug text-white/95 max-w-xl">
                {isEn
                  ? `${T.active_days} active days across ${R.agents.length} agents & ${T.models_count} models. ${Number(T.cache_share).toFixed(1)}% prompt cache reused.`
                  : `${T.active_days}\u00A0天 × ${R.agents.length}\u00A0个 Agent × ${T.models_count}\u00A0个模型。缓存重读 ${Number(T.cache_share).toFixed(1)}%，${R.profile?.collaboration?.subagents_total ? `累计调度 ${fmtInt(R.profile.collaboration.subagents_total)}\u00A0个子代理` : `共 ${fmtInt(T.sessions || 0)}\u00A0次会话`}。`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 mt-6">
              <span className="bg-[#F7EC59] text-[#0D0D10] border-2 border-[#0D0D10] px-3 py-1 font-extrabold text-[13px] whitespace-nowrap">
                #{isEn ? R.persona?.en : R.persona?.name}
              </span>
              <span className="bg-[#2EE59D] text-[#0D0D10] border-2 border-[#0D0D10] px-3 py-1 font-extrabold text-[13px] whitespace-nowrap">
                #{T.best_streak?.days || 0}{isEn ? 'd Streak' : '天连击'}
              </span>
              {R.profile?.rhythm?.latest_night && (
                <span className="bg-[#FF4F2B] text-[#0D0D10] border-2 border-[#0D0D10] px-3 py-1 font-extrabold text-[13px] whitespace-nowrap">
                  #{isEn ? 'Latest ' : '最晚'}{R.profile.rhythm.latest_night}
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="bg-[var(--bg)] border-[3px] border-[var(--border-strong)] p-5 flex flex-col justify-between" style={{ boxShadow: '4px 4px 0 var(--border-strong)' }}>
              <span className="text-[12px] font-bold text-[var(--fg-muted)]">{isEn ? 'Est. API Value' : 'API 估算价值'}</span>
              <b className="font-mono-num text-[30px] font-black leading-none mt-2 whitespace-nowrap">{hideUsd ? '••••' : fmtUsd(T.cost, 0)}</b>
            </div>
            <div className="bg-[#2EE59D] text-[#0D0D10] border-[3px] border-[var(--border-strong)] p-5 flex flex-col justify-between" style={{ boxShadow: '4px 4px 0 var(--border-strong)' }}>
              <span className="text-[12px] font-bold">{isEn ? 'Cache Read' : '缓存重读率'}</span>
              <b className="font-mono-num text-[30px] font-black leading-none mt-2 whitespace-nowrap">{Number(T.cache_share).toFixed(1)}%</b>
            </div>
            <div className="bg-[var(--card)] border-[3px] border-[var(--border-strong)] p-5 flex flex-col justify-between" style={{ boxShadow: '4px 4px 0 var(--border-strong)' }}>
              <span className="text-[12px] font-bold text-[var(--fg-muted)]">{isEn ? 'Tool Calls' : '工具调用次数'}</span>
              <b className="font-mono-num text-[30px] font-black leading-none mt-2 whitespace-nowrap">{R.profile?.collaboration?.tool_calls_total ? fmtInt(R.profile.collaboration.tool_calls_total) : fmtInt(T.sessions || 0)}</b>
            </div>
            <div className="bg-[var(--card)] border-[3px] border-[var(--border-strong)] p-5 flex flex-col justify-between" style={{ boxShadow: '4px 4px 0 var(--border-strong)' }}>
              <span className="text-[12px] font-bold text-[var(--fg-muted)]">{isEn ? 'Subagents' : '调度子代理'}</span>
              <b className="font-mono-num text-[30px] font-black leading-none mt-2 whitespace-nowrap">{R.profile?.collaboration?.subagents_total ? fmtInt(R.profile.collaboration.subagents_total) : `${R.agents.length}`}</b>
            </div>
            <a
              href="#studio"
              className="col-span-2 bg-[#0D0D10] text-[#FFFDF7] border-[3px] border-[var(--border-strong)] p-5 flex items-center justify-between no-underline hover:bg-[#1C1C24] transition"
              style={{ boxShadow: '4px 4px 0 var(--border-strong)' }}
            >
              <div>
                <div className="text-[12px] font-mono-num text-[#F7EC59] font-bold">{isEn ? 'PUBLISH CENTER' : '直达全格式发布台'}</div>
                <div className="text-[14px] font-bold mt-1">{isEn ? 'Posters, Long Scroll, ZIP & 12s MP4' : '长图 · 竖图 · 横图 · 多图 · 12 秒动效视频'}</div>
              </div>
              <b className="font-mono-num text-[26px] text-[#2EE59D] whitespace-nowrap">{roi >= 1.2 ? `${roi.toFixed(1)}×` : `${T.active_days}d`}</b>
            </a>
          </div>
        </section>
      ) : isAtlas ? (
        <section className="theme-section grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="font-mono-num text-[12px] tracking-[0.14em] text-[var(--accent)] mb-3">
              PLATE I · {periodLbl} · {R.meta?.period?.since} — {R.meta?.period?.until}
            </div>
            <h1 className="font-display text-[clamp(54px,6.8vw,96px)] font-bold leading-[0.96] tracking-[-0.03em] text-[var(--accent)]">
              <span className="whitespace-nowrap">{tokStr}</span>
              <span className="block text-[clamp(28px,3.6vw,48px)] text-[var(--fg)] mt-2">
                {isEn ? 'Personal Compute Atlas' : '年度算力观测年鉴'}
              </span>
            </h1>
            <p className="font-display text-[18px] leading-[1.7] text-[var(--fg-muted)] mt-5 max-w-xl">
              {isEn
                ? `Since ${R.first_use?.first_date || R.meta?.period?.since}, ${T.active_days} active days across ${R.agents.length} agent orbits and ${T.models_count} models.`
                : `自 ${R.first_use?.first_date || R.meta?.period?.since} 首次记录起，${T.active_days}\u00A0个活跃日、${R.agents.length}\u00A0条代理轨道与 ${T.models_count}\u00A0个模型留下轨迹。缓存重读 ${Number(T.cache_share).toFixed(1)}%。`}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 pt-5 border-t border-[var(--border)]">
              <div>
                <b className="font-mono-num text-[22px] block whitespace-nowrap">{hideUsd ? '••••' : fmtUsd(T.cost, 0)}</b>
                <span className="text-[12px] text-[var(--fg-dim)]">{isEn ? 'Est. API Value' : 'API 估算价值'}</span>
              </div>
              <div>
                <b className="font-mono-num text-[22px] block whitespace-nowrap">{T.active_days}{isEn ? 'd' : '\u00A0天'}</b>
                <span className="text-[12px] text-[var(--fg-dim)]">{isEn ? `Streak ${T.best_streak?.days || 0}d` : `最长连击 ${T.best_streak?.days || 0}d`}</span>
              </div>
              <div>
                <b className="font-mono-num text-[22px] block whitespace-nowrap">{R.profile?.collaboration?.tool_calls_total ? fmtInt(R.profile.collaboration.tool_calls_total) : fmtInt(T.sessions || 0)}</b>
                <span className="text-[12px] text-[var(--fg-dim)]">{isEn ? 'Tool Calls' : '工具调用'}</span>
              </div>
              <div>
                <b className="font-mono-num text-[22px] block whitespace-nowrap">{R.profile?.collaboration?.subagents_total ? fmtInt(R.profile.collaboration.subagents_total) : `${R.agents.length}`}</b>
                <span className="text-[12px] text-[var(--fg-dim)]">{isEn ? 'Subagents' : '子代理调度'}</span>
              </div>
            </div>
          </div>
          <div className="lg:col-span-5">
            <AtlasHeroOrbit agents={R.agents} cacheShare={T.cache_share} />
          </div>
        </section>
      ) : (
        /* MONOGRAPH Default Hero */
        <section className="theme-section grid grid-cols-1 lg:grid-cols-12 gap-0 !py-0">
          <div className="lg:col-span-8 py-12 lg:pr-12 lg:border-r border-[var(--border)]">
            <div className="font-display text-[14px] text-[var(--fg-muted)] mb-3">
              {periodLbl} · {R.meta?.period?.since} — {R.meta?.period?.until}
              {R.meta?.sources_note ? ` · ${R.meta.sources_note}` : ''}
            </div>
            <div className="font-display font-bold text-[clamp(66px,8.6vw,126px)] leading-[0.92] tracking-[-0.045em] text-[var(--accent)] font-mono-num">
              <span className="whitespace-nowrap">{tokStr}</span>
              <span className="text-[clamp(22px,2.8vw,38px)] text-[var(--fg)] font-normal ml-2.5 tracking-normal whitespace-nowrap">tokens</span>
            </div>
            <p className="font-display text-[21px] leading-[1.5] text-[var(--fg)] mt-6 max-w-2xl">
              {isEn
                ? `${T.active_days} active days, ${R.agents.length} coding agents, ${T.models_count} models. ${Number(T.cache_share).toFixed(1)}% context reused via prompt cache.`
                : `${T.active_days}\u00A0个活跃日、${R.agents.length}\u00A0个 AI 编程代理、${T.models_count}\u00A0个模型${R.profile?.collaboration?.tool_calls_total ? `、${fmtInt(R.profile.collaboration.tool_calls_total)}\u00A0次工具调用` : ''}。把 ${Number(T.cache_share).toFixed(1)}% 的上下文反复回炉，写完这一年的代码长跑。`}
            </p>
            <div className="flex flex-wrap gap-3 mt-7">
              <a href="#studio" className="inline-block px-4 py-2.5 bg-[var(--fg)] text-[var(--bg)] border border-[var(--border-strong)] text-[13px] font-semibold no-underline hover:bg-[var(--accent)] hover:border-[var(--accent)] transition whitespace-nowrap">
                {isEn ? 'Open Publishing Studio' : '直达全格式发布（长图 / 竖图 / 横图 / 多图 / 视频）'}
              </a>
              <a href="#persona" className="inline-block px-4 py-2.5 border border-[var(--border-strong)] text-[var(--fg)] text-[13px] font-semibold no-underline hover:bg-[var(--bg-subtle)] transition whitespace-nowrap">
                {isEn ? 'Read Persona Dossier' : '查看人物档案与回执信'}
              </a>
            </div>
          </div>

          <div className="lg:col-span-4 py-10 lg:py-12 lg:pl-10 flex flex-col justify-between border-t lg:border-t-0 border-[var(--border)]">
            <div className="divide-y divide-[var(--border)]">
              <div className="flex justify-between items-baseline pb-3">
                <span className="text-[13px] text-[var(--fg-muted)]">{isEn ? 'Est. API Value (not bill)' : 'API 估算价值（非实付）'}</span>
                <b className="font-mono-num text-[21px] text-[var(--accent)] whitespace-nowrap">{hideUsd ? '••••' : fmtUsd(T.cost, 0)}</b>
              </div>
              <div className="flex justify-between items-baseline py-3">
                <span className="text-[13px] text-[var(--fg-muted)]">{isEn ? 'Active Days / Streak' : '活跃天数 / 最长连击'}</span>
                <b className="font-mono-num text-[20px] whitespace-nowrap">{T.active_days}{isEn ? 'd' : '\u00A0天'} / {T.best_streak?.days || 0}d</b>
              </div>
              <div className="flex justify-between items-baseline py-3">
                <span className="text-[13px] text-[var(--fg-muted)]">{isEn ? 'Sessions / Models' : '累计会话 / 调用模型'}</span>
                <b className="font-mono-num text-[20px] whitespace-nowrap">{fmtInt(T.sessions || 0)} / {T.models_count}</b>
              </div>
              <div className="flex justify-between items-baseline py-3">
                <span className="text-[13px] text-[var(--fg-muted)]">{isEn ? 'Cache Read / High Effort' : '缓存重读 / 高推理线程'}</span>
                <b className="font-mono-num text-[20px] whitespace-nowrap">
                  {Number(T.cache_share).toFixed(1)}%{reasonHigh != null ? ` / ${reasonHigh}%` : ''}
                </b>
              </div>
              <div className="flex justify-between items-baseline pt-3">
                <span className="text-[13px] text-[var(--fg-muted)]">{isEn ? 'Tool Calls / Subagents' : '工具调用 / 调度子代理'}</span>
                <b className="font-mono-num text-[20px] whitespace-nowrap">
                  {R.profile?.collaboration?.tool_calls_total ? fmtInt(R.profile.collaboration.tool_calls_total) : '—'}
                  {' / '}
                  {R.profile?.collaboration?.subagents_total ? fmtInt(R.profile.collaboration.subagents_total) : '—'}
                </b>
              </div>
            </div>
            <div className="font-mono-num text-[12px] text-[var(--fg-dim)] mt-5">
              {isEn ? 'Primary: ' : '主力：'}{topAgent?.name || '—'} ({topAgent?.share_tokens || 0}%) × {topModel}
            </div>
          </div>
        </section>
      )}

      {/* ==================== STORY MODE / ANNUAL NARRATIVE ==================== */}
      <section id="story" className="theme-section story-section scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <div className="story-eyebrow font-mono-num text-[11px] tracking-[0.18em] text-[var(--accent)] mb-2">
              {isEn ? 'A YEAR IN FOUR SCENES' : '把年度数据读成四幕故事'}
            </div>
            <h2 className="font-display text-[clamp(30px,4vw,54px)] font-bold leading-[1.02] tracking-[-0.03em]">
              {isEn ? 'The year had a shape.' : '这一年，其实有一条形状。'}
            </h2>
          </div>
          <div className="story-intro max-w-sm text-[13px] leading-relaxed text-[var(--fg-muted)]">
            {isEn
              ? 'A compact reading path from first trace to working fingerprint. Every line is grounded in the local report.'
              : '从第一次记录走到协作指纹。每一幕都来自本地报告里的可核验数字。'}
          </div>
        </div>
        <div className="story-rail" aria-hidden="true"><span /></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
          {storyChapters.map(chapter => (
            <article key={chapter.number} className="story-card group relative bg-[var(--card)] border border-[var(--border)] p-5 sm:p-6 min-h-[220px] flex flex-col justify-between">
              <div className="flex items-start justify-between gap-4">
                <span className="story-number font-mono-num text-[12px] font-bold text-[var(--accent)]">{chapter.number}</span>
                <span className="font-mono-num text-[10px] tracking-[0.13em] text-[var(--fg-dim)] text-right">{chapter.kicker}</span>
              </div>
              <div className="mt-8">
                <h3 className="font-display text-[23px] sm:text-[27px] font-bold leading-tight tracking-[-0.02em]">{chapter.title}</h3>
                <p className="mt-3 text-[13px] leading-relaxed text-[var(--fg-muted)] max-w-[38ch]">{chapter.body}</p>
              </div>
              <div className="mt-7 pt-3 border-t border-[var(--border)] flex items-end justify-between gap-4">
                <strong className="story-stat font-mono-num text-[24px] leading-none text-[var(--accent)]">{chapter.stat}</strong>
                <span className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[var(--fg-dim)] text-right">{chapter.statLabel}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ==================== 1. CALENDAR HEATMAP + EQUAL-HEIGHT MONTHLY & TIMELINE ==================== */}
      <section id="calendar" className="theme-section scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-5">
          <h2 className="font-display text-[26px] font-bold tracking-tight">
            {isEn ? 'Activity Wall & Monthly Trajectory' : '全年肝度日历与月度演进'}
          </h2>
          <span className="font-mono-num text-[12px] text-[var(--fg-dim)]">
            {isEn ? `365-day density · Peak ${fmtTok(T.peak_day?.tokens || 0, 'en')} (${T.peak_day?.date || ''})` : `365 天每日算力密度 · 单日峰值 ${fmtTok(T.peak_day?.tokens || 0, 'zh')}（${T.peak_day?.date || ''}）`}
          </span>
        </div>

        {/* Standard 7-row x N-col column-flowing heatmap with month axis */}
        <div className="overflow-x-auto pb-1">
          <div style={{ minWidth: 680 }}>
            <div
              className="grid font-mono-num text-[11px] text-[var(--fg-dim)] mb-1.5"
              style={{ gridTemplateColumns: `repeat(${cal.cols}, 1fr)` }}
            >
              {Array.from({ length: cal.cols }).map((_, ci) => {
                const mk = cal.monthMarks.find(m => m.col === ci);
                return <span key={ci} className="whitespace-nowrap">{mk ? (isEn ? `${mk.month}m` : `${mk.month}月`) : ''}</span>;
              })}
            </div>
            <div
              className="grid gap-[3px]"
              style={{
                gridAutoFlow: 'column',
                gridTemplateRows: 'repeat(7, minmax(0, 1fr))',
                gridTemplateColumns: `repeat(${cal.cols}, minmax(0, 1fr))`
              }}
            >
              {cal.cells.map((c, i) => (
                <div
                  key={i}
                  title={c.empty ? '' : `${c.iso}: ${fmtTok(c.v, lang)}`}
                  style={{
                    aspectRatio: '1',
                    background: c.empty ? 'transparent' : heatBg(c.lvl)
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* 4 Superlatives */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[var(--border)] mt-5 pt-4 gap-y-4">
          <div className="lg:pr-5 lg:border-r border-[var(--border)]">
            <div className="font-mono-num text-[12px] text-[var(--fg-dim)]">{isEn ? 'Peak Day' : '单日峰值'}</div>
            <b className="font-mono-num text-[22px] text-[var(--accent)] block mt-1 whitespace-nowrap">{fmtTok(T.peak_day?.tokens || 0, lang)}</b>
            <span className="text-[12px] text-[var(--fg-muted)] font-mono-num whitespace-nowrap">{T.peak_day?.date || '—'}</span>
          </div>
          <div className="lg:px-5 lg:border-r border-[var(--border)]">
            <div className="font-mono-num text-[12px] text-[var(--fg-dim)]">{isEn ? 'Peak Cost Day' : '最贵一天'}</div>
            <b className="font-mono-num text-[22px] block mt-1 whitespace-nowrap">
              {hideUsd ? '••••' : fmtUsd(R.superlatives?.peak_cost_day?.cost || 0, 2)}
            </b>
            <span className="text-[12px] text-[var(--fg-muted)] font-mono-num whitespace-nowrap">{R.superlatives?.peak_cost_day?.date || '—'}</span>
          </div>
          <div className="lg:px-5 lg:border-r border-[var(--border)]">
            <div className="font-mono-num text-[12px] text-[var(--fg-dim)]">{isEn ? 'Best Streak / Gap' : '最长连击 / 断档'}</div>
            <b className="font-mono-num text-[22px] block mt-1 whitespace-nowrap">
              {T.best_streak?.days || 0}{isEn ? 'd' : '\u00A0天'} / {R.superlatives?.longest_gap?.days || 0}{isEn ? 'd' : '\u00A0天'}
            </b>
            <span className="text-[12px] text-[var(--fg-muted)] font-mono-num whitespace-nowrap">
              {T.best_streak?.start ? `${T.best_streak.start.slice(5)} → ${T.best_streak.end.slice(5)}` : '—'}
            </span>
          </div>
          <div className="lg:pl-5">
            <div className="font-mono-num text-[12px] text-[var(--fg-dim)]">{isEn ? 'Busiest Weekday' : '最肝星期'}</div>
            <b className="font-mono-num text-[22px] block mt-1 whitespace-nowrap">
              {isEn ? (R.superlatives?.busiest_weekday_en || '—') : (R.superlatives?.busiest_weekday || '—')}
            </b>
            <span className="text-[12px] text-[var(--fg-muted)] whitespace-nowrap">
              {isEn ? `Weekend ${R.profile?.rhythm?.weekend_share ?? 0}%` : `周末占比 ${R.profile?.rhythm?.weekend_share ?? 0}%`}
            </span>
          </div>
        </div>

        {/* EQUAL-HEIGHT Monthly Curve & Agent Onboarding Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mt-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex justify-between items-baseline pb-2.5 border-b border-[var(--border-strong)] mb-4">
              <h3 className="font-display text-[17px] font-bold">{isEn ? 'Monthly Compute Curve' : '月度消耗曲线'}</h3>
              <span className="font-mono-num text-[12px] text-[var(--fg-dim)] whitespace-nowrap">{isEn ? 'Billions of tokens' : '单位：亿 tokens'}</span>
            </div>
            <div className="flex-1 flex flex-col justify-end min-h-[250px]">
              <div
                className="flex-1 grid gap-2.5 items-end border-b border-[var(--border-strong)] pt-4"
                style={{ gridTemplateColumns: `repeat(${Math.max(1, activeMonths.length)}, minmax(0, 1fr))` }}
              >
                {activeMonths.map(m => {
                  const barPx = Math.max(8, Math.round((m.tokens / maxMonthTok) * 210));
                  const isPeak = m.tokens === maxMonthTok;
                  return (
                    <div key={m.month} className="flex flex-col justify-end items-center">
                      <span className="font-mono-num text-[11px] font-bold text-[var(--fg-muted)] mb-1 whitespace-nowrap">
                        {isEn ? (m.tokens / 1e9).toFixed(1) : (m.tokens / 1e8).toFixed(0)}
                      </span>
                      <div
                        className="w-full transition-all"
                        style={{
                          height: `${barPx}px`,
                          background: isPeak ? 'var(--accent)' : 'var(--fg)',
                          border: isZine ? '2px solid var(--border-strong)' : 'none'
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                className="grid gap-2.5 text-center font-mono-num text-[12px] text-[var(--fg-dim)] pt-2"
                style={{ gridTemplateColumns: `repeat(${Math.max(1, activeMonths.length)}, minmax(0, 1fr))` }}
              >
                {activeMonths.map(m => (
                  <span key={m.month} className="whitespace-nowrap">{isEn ? m.month.slice(5) : `${m.month.slice(5)}月`}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <div className="flex justify-between items-baseline pb-2.5 border-b border-[var(--border-strong)] mb-4">
              <h3 className="font-display text-[17px] font-bold">{isEn ? 'Agent Onboarding Timeline' : '工位入场编年'}</h3>
              <span className="font-mono-num text-[12px] text-[var(--fg-dim)] whitespace-nowrap">{R.agents.length} Agents</span>
            </div>
            <div className="flex-1 flex flex-col justify-between divide-y divide-[var(--border)] border-b border-[var(--border-strong)]">
              {(migrations.length ? migrations : R.agents.map(a => ({
                month: (a.start || '').slice(0, 7) || '—',
                summary: `${a.name}（累计 ${fmtTok(a.tokens, 'zh')}\u00A0tokens）`,
                summary_en: `${a.name} (${fmtTok(a.tokens, 'en')}\u00A0tokens)`
              }))).map((x, i) => {
                const rawText = isEn ? (x.summary_en || x.summary) : x.summary;
                const cleanText = formatMigrationText(redactText(stripLeadingMonth(rawText, x.month), { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels }));
                return (
                  <div key={i} className="grid grid-cols-[68px_1fr] gap-3 py-3 items-baseline text-[13px]">
                    <code className="font-mono-num text-[12px] font-bold text-[var(--accent)] whitespace-nowrap">{x.month}</code>
                    <div className="text-[var(--fg)] leading-snug">{cleanText}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 2. PERSONA DOSSIER, LETTER, CLEAN SCORES & ACHIEVEMENTS ==================== */}
      <section id="persona" className="theme-section scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-6">
          <h2 className="font-display text-[26px] font-bold tracking-tight">
            {isEn ? 'Collaboration Archetype & Achievements' : '年度协作人格与成就档案'}
          </h2>
          <a href="#archetype-catalog" className="font-mono-num text-[12px] text-[var(--accent)] no-underline hover:underline whitespace-nowrap">
            {isEn ? 'View all 12 archetypes & scoring rules ▾' : '查看全部 12 种角色说明与量化规则 ▾'}
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7">
            <div className="font-display font-bold text-[clamp(38px,4.5vw,60px)] leading-[1.04] tracking-[-0.025em]">
              {isEn ? R.persona?.en : R.persona?.name}
            </div>
            {R.persona?.secondary?.name && (
              <div className="text-[15px] font-bold text-[var(--accent)] mt-2.5">
                {isEn
                  ? `Runner-up: ${R.persona.secondary.en} (${R.persona.secondary.reason_en})`
                  : `次原型：${R.persona.secondary.name}（${R.persona.secondary.reason}）`}
              </div>
            )}

            {letterParas.length > 0 && (
              <div className="mt-6 p-6 bg-[var(--card-alt)] border-l-[3px] border-[var(--accent)] font-display text-[15px] leading-[1.85] text-[var(--fg)] space-y-2.5">
                {letterParas.map((p, idx) => <p key={idx}>{p}</p>)}
                {letterObj?.signoff && (
                  <div className="text-right font-mono-num text-[12px] text-[var(--fg-dim)] pt-2">
                    — {isEn ? letterObj.signoff_en : letterObj.signoff}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="flex justify-between items-baseline pb-2.5 border-b border-[var(--border-strong)] mb-3">
              <h3 className="font-display text-[17px] font-bold">{isEn ? 'Archetype Fit Scores' : '候选原型量化匹配'}</h3>
              <span className="font-mono-num text-[12px] text-[var(--fg-dim)]">Top {scores.length} / 12</span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {scores.map((s, idx) => (
                <div key={s.id} className="py-2.5">
                  <div className="flex items-baseline justify-between gap-3 text-[13px] mb-1.5">
                    <strong className="leading-snug">{isEn ? s.en : s.name}</strong>
                    <span className="font-mono-num text-[13px] font-bold whitespace-nowrap shrink-0">{s.score}</span>
                  </div>
                  <div className="h-[6px] bg-[var(--bg-subtle)]">
                    <div
                      className="h-full"
                      style={{
                        width: `${s.score}%`,
                        background: idx === 0 ? 'var(--accent)' : 'var(--fg)'
                      }}
                    />
                  </div>
                  <div className="text-[11px] text-[var(--fg-dim)] mt-1">
                    {redactText(isEn ? s.matched_rule_en : s.matched_rule, { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels })}
                  </div>
                </div>
              ))}
            </div>

            {roasts.length > 0 && (
              <div className="mt-5 p-4 border border-[var(--border-strong)] bg-[var(--card)] flex items-center justify-between gap-4">
                <span className="font-display text-[14px] leading-relaxed">
                  {redactText(roasts[roastIdx % roasts.length], { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels })}
                </span>
                {roasts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRoastIdx(i => i + 1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[var(--border-strong)] text-[12px] font-semibold cursor-pointer hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> {isEn ? 'Next' : '换一条'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Achievements Grid */}
        {achievements.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-8">
            {achievements.map(a => (
              <div
                key={a.id}
                className="p-4 border bg-[var(--card)]"
                style={{
                  borderColor: a.tier === 'legendary' ? 'var(--accent)' : 'var(--border)',
                  borderWidth: isZine ? 2 : 1,
                  boxShadow: isZine ? '3px 3px 0 var(--border-strong)' : 'none'
                }}
              >
                <div className="font-bold text-[14px]">{isEn ? a.title_en : a.title}</div>
                <div className="text-[12px] text-[var(--fg-muted)] mt-1">
                  {redactText(isEn ? a.evidence_en : a.evidence, { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ==================== 3. RHYTHM MATRIX & COLLABORATION FINGERPRINT ==================== */}
      {R.profile && (
        <section id="rhythm" className="theme-section scroll-mt-20">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-6">
            <h2 className="font-display text-[26px] font-bold tracking-tight">
              {isEn ? 'Cadence Matrix & Collaboration Fingerprint' : '作息节奏矩阵与协作指纹'}
            </h2>
            <span className="font-mono-num text-[12px] text-[var(--fg-dim)]">
              {peakHour != null ? `${isEn ? 'Peak' : '峰值'} ${String(peakHour).padStart(2, '0')}:00` : ''}
              {R.profile.rhythm?.latest_night ? ` · ${isEn ? 'Latest' : '最晚'} ${R.profile.rhythm.latest_night}` : ''}
              {R.profile.rhythm?.longest_session_min ? ` · ${isEn ? 'Longest' : '最长单会话'} ${(R.profile.rhythm.longest_session_min / 60).toFixed(1)}h` : ''}
              {R.profile.rhythm?.parallel_agent_days ? ` · ${isEn ? 'Multi-agent' : '同日多工位'} ${R.profile.rhythm.parallel_agent_days}${isEn ? 'd' : '天'} (${R.profile.rhythm.parallel_agent_share}%)` : ''}
            </span>
          </div>

          {hourly.length === 24 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-5 flex flex-col">
                <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mb-3">
                  <h3 className="font-display text-[16px] font-bold">{isEn ? '24-Hour Distribution' : '24 小时活跃分布'}</h3>
                  <span className="font-mono-num text-[11px] text-[var(--fg-dim)] whitespace-nowrap">
                    {isEn ? `Late night ${R.profile.rhythm.late_night_share ?? 0}%` : `00–04 深夜 ${R.profile.rhythm.late_night_share ?? 0}%`}
                  </span>
                </div>
                <div className="flex-1 flex flex-col justify-end min-h-[140px]">
                  <div className="flex-1 grid grid-cols-24 gap-[3px] items-end border-b border-[var(--border-strong)] pt-3">
                    {hourly.map((v, i) => (
                      <div
                        key={i}
                        title={`${String(i).padStart(2, '0')}:00 · ${v}`}
                        style={{
                          height: `${Math.max(5, Math.round((v / maxH) * 100))}%`,
                          background: i === peakHour ? 'var(--accent)' : (i < 5 ? 'var(--fg-dim)' : 'var(--fg)')
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between font-mono-num text-[11px] text-[var(--fg-dim)] pt-1.5">
                    <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col">
                <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mb-3">
                  <h3 className="font-display text-[16px] font-bold">{isEn ? '7×24 Weekday × Hour Matrix' : '7×24 星期×小时热力矩阵'}</h3>
                  <span className="font-mono-num text-[11px] text-[var(--fg-dim)] whitespace-nowrap">00:00 — 23:00</span>
                </div>
                <div className="flex-1 flex flex-col justify-center">
                  <div className="grid gap-[3px] items-center" style={{ gridTemplateColumns: '32px repeat(24, minmax(0, 1fr))' }}>
                    {weekdayHourly.map((row, di) => (
                      <React.Fragment key={di}>
                        <span className="font-mono-num text-[11px] text-[var(--fg-dim)] whitespace-nowrap">
                          {isEn ? DAYS_EN[di] : `周${DAYS_ZH[di]}`}
                        </span>
                        {row.map((v, hi) => {
                          const r = v / maxWh;
                          const lvl = r > 0.7 ? 4 : (r > 0.42 ? 3 : (r > 0.18 ? 2 : (v > 0 ? 1 : 0)));
                          return (
                            <div
                              key={hi}
                              title={`${isEn ? DAYS_EN[di] : `周${DAYS_ZH[di]}`} ${String(hi).padStart(2, '0')}:00 · ${v}`}
                              style={{ aspectRatio: '1.35', background: heatBg(lvl) }}
                            />
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3-Column Collaboration Deep Dive */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-9 mt-10">
            {/* Signals */}
            <div>
              <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mb-4">
                <h3 className="font-display text-[16px] font-bold">{isEn ? '7 Behavioral Signals' : '7 维指令行为信号'}</h3>
                <span className="font-mono-num text-[11px] text-[var(--fg-dim)] whitespace-nowrap">
                  {R.profile.collaboration?.messages_analyzed ? `${fmtInt(R.profile.collaboration.messages_analyzed)} / ${fmtInt(R.profile.collaboration.messages_total)}` : '—'}
                </span>
              </div>
              {signals ? (
                <div className="space-y-2.5">
                  {SIGNAL_META.map(([k, zh, en], idx) => {
                    const item = signals[k] || { count: 0, rate: 0 };
                    return (
                      <div key={k}>
                        <div className="flex justify-between text-[13px] mb-1">
                          <span className="font-semibold">{isEn ? en : zh}</span>
                          <span className="font-mono-num text-[12px] text-[var(--fg-muted)] whitespace-nowrap">{item.rate}% ({fmtInt(item.count)})</span>
                        </div>
                        <div className="h-[7px] bg-[var(--bg-subtle)]">
                          <div className="h-full" style={{ width: `${Math.min(100, Math.max(2, item.rate * 2.4))}%`, background: idx === 0 ? 'var(--accent)' : 'var(--fg)' }} />
                        </div>
                      </div>
                    );
                  })}
                  <div className="font-mono-num text-[12px] text-[var(--fg-dim)] pt-2">
                    {isEn
                      ? `Avg ${fmtInt(R.profile.collaboration.avg_chars)}c · Median ${fmtInt(R.profile.collaboration.median_chars)}c · Short ${R.profile.collaboration.short_command_share}% · Questions ${R.profile.collaboration.question_share}%`
                      : `均值 ${fmtInt(R.profile.collaboration.avg_chars)}\u00A0字 · 中位 ${fmtInt(R.profile.collaboration.median_chars)}\u00A0字 · 短指令 ${R.profile.collaboration.short_command_share}% · 提问 ${R.profile.collaboration.question_share}%`}
                  </div>
                </div>
              ) : (
                <div className="text-[13px] text-[var(--fg-dim)]">{isEn ? 'No prompt text signals in this report.' : '当前报告未包含提示词行为样本。'}</div>
              )}
            </div>

            {/* Tools & Reasoning */}
            <div>
              <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mb-4">
                <h3 className="font-display text-[16px] font-bold">{isEn ? 'Tool Flow & Reasoning' : '工具流与推理档位'}</h3>
                <span className="font-mono-num text-[11px] text-[var(--fg-dim)] whitespace-nowrap">
                  {R.profile.collaboration?.tool_calls_total ? `${fmtInt(R.profile.collaboration.tool_calls_total)} calls` : '—'}
                </span>
              </div>
              <div className="space-y-2.5">
                {toolCats.slice(0, 5).map((tc, idx) => (
                  <div key={tc.key}>
                    <div className="flex justify-between text-[13px] mb-1">
                      <span>{isEn ? tc.label_en : tc.label}</span>
                      <span className="font-mono-num text-[12px] text-[var(--fg-muted)] whitespace-nowrap">{tc.share}% ({fmtInt(tc.count)})</span>
                    </div>
                    <div className="h-[7px] bg-[var(--bg-subtle)]">
                      <div className="h-full" style={{ width: `${Math.max(2, tc.share)}%`, background: idx === 0 ? 'var(--accent)' : 'var(--fg)' }} />
                    </div>
                  </div>
                ))}
              </div>
              {reasonDist.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[var(--border)]">
                  <div className="flex justify-between text-[13px] font-bold mb-2">
                    <span>{isEn ? 'Reasoning Effort' : '线程推理档位'}</span>
                    <span className="font-mono-num text-[var(--accent)] whitespace-nowrap">{isEn ? `High ${reasonHigh}%` : `高推理 ${reasonHigh}%`}</span>
                  </div>
                  <div className="flex h-3.5 overflow-hidden mb-2.5">
                    {reasonDist.map((it, idx) => (
                      <div key={it.level} style={{ width: `${it.share}%`, background: reasonColors[idx % reasonColors.length] }} title={`${it.level}: ${it.share}%`} />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono-num text-[11px] text-[var(--fg-muted)]">
                    {reasonDist.map((it, idx) => (
                      <span key={it.level} className="inline-flex items-center gap-1 whitespace-nowrap">
                        <i className="w-2 h-2 inline-block" style={{ background: reasonColors[idx % reasonColors.length] }} />
                        {it.level} {it.share}%
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Quotes */}
            <div>
              <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mb-4">
                <h3 className="font-display text-[16px] font-bold">{isEn ? 'Recurring Short Phrases' : '高频脱敏口头禅'}</h3>
                <label className="font-mono-num text-[11px] text-[var(--fg-dim)] cursor-pointer select-none whitespace-nowrap">
                  <input type="checkbox" checked={hidePersonal} onChange={e => setHidePersonal(e.target.checked)} className="mr-1" />
                  {isEn ? 'Hide' : '隐藏'}
                </label>
              </div>
              {quotes.length > 0 ? (
                <div className="divide-y divide-[var(--border)]">
                  {quotes.map((q, i) => (
                    <div key={i} className="py-2.5 flex justify-between items-baseline gap-3 text-[13px]">
                      <span className="break-words">「{redactText(q.text, { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels })}」</span>
                      <em className="not-italic font-mono-num text-[12px] font-bold text-[var(--accent)] whitespace-nowrap">×{q.count}</em>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[13px] text-[var(--fg-dim)] py-3">
                  {hidePersonal
                    ? (isEn ? 'Hidden by privacy switch. Uncheck "Hide" to view scrubbed snippets.' : '已开启隐私隐藏；取消勾选「隐藏」即可查看脱敏短句。')
                    : (isEn ? 'No quotes captured (run with --include-quotes to opt in).' : '当前报告未收录口头禅（CLI 加 --include-quotes 可启用）。')}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ==================== 4. AGENTS, MODELS, WORKSPACES, LANGUAGES & ROI ==================== */}
      <section id="ledger" className="theme-section scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-6">
          <h2 className="font-display text-[26px] font-bold tracking-tight">
            {isEn ? 'Agents, Models & Workspaces' : '工位账本、模型货架与工作区'}
          </h2>
          <span className="font-mono-num text-[12px] text-[var(--fg-dim)]">
            {R.agents.length} Agents · {T.models_count} Models{R.profile?.focus?.projects_count ? ` · ${R.profile.focus.projects_count} ${isEn ? 'Workspaces' : '个工作区'}` : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
            <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mb-3">
              <h3 className="font-display text-[16px] font-bold">{isEn ? 'Coding Agents' : 'AI 工位排行'}</h3>
              <span className="font-mono-num text-[11px] text-[var(--fg-dim)]">{isEn ? 'Token Share' : 'Token 占比'}</span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {R.agents.map((a, idx) => (
                <div key={a.key} className="grid grid-cols-[135px_1fr_82px_54px] gap-3 items-center py-2.5 text-[13px]">
                  <span className="font-bold truncate">{a.name}</span>
                  <div className="h-[8px] bg-[var(--bg-subtle)]">
                    <div className="h-full" style={{ width: `${Math.max(2, (a.tokens / maxAgentTok) * 100)}%`, background: idx === 0 ? 'var(--accent)' : 'var(--fg)' }} />
                  </div>
                  <span className="font-mono-num text-[12px] font-bold text-right whitespace-nowrap">{fmtTok(a.tokens, lang)}</span>
                  <span className="font-mono-num text-[11px] text-[var(--fg-dim)] text-right whitespace-nowrap">{a.share_tokens}%</span>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mt-8 mb-3">
              <h3 className="font-display text-[16px] font-bold">{isEn ? 'Top 8 Models' : 'Top 8 模型货架'}</h3>
              <span className="font-mono-num text-[11px] text-[var(--fg-dim)]">{T.models_count} total</span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {R.models.slice(0, 8).map((m, idx) => (
                <div key={m.model} className="grid grid-cols-[155px_1fr_82px_50px] gap-3 items-center py-2.5 text-[13px]">
                  <span className="font-mono-num text-[12px] font-semibold truncate">{maskModelName(m.model, idx, { hideModels, lang })}</span>
                  <div className="h-[8px] bg-[var(--bg-subtle)]">
                    <div className="h-full" style={{ width: `${Math.max(2, (m.tokens / maxModelTok) * 100)}%`, background: idx === 0 ? 'var(--accent)' : 'var(--fg)' }} />
                  </div>
                  <span className="font-mono-num text-[12px] font-bold text-right whitespace-nowrap">{fmtTok(m.tokens, lang)}</span>
                  <span className="font-mono-num text-[11px] text-[var(--fg-dim)] text-right whitespace-nowrap">{m.share}%</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mb-3">
              <h3 className="font-display text-[16px] font-bold">
                {isEn ? `Top Workspaces (${R.profile?.focus?.projects_count || projects.length})` : `主力工作区（Top ${Math.min(6, projects.length)} / 共 ${R.profile?.focus?.projects_count || projects.length}）`}
              </h3>
              <label className="font-mono-num text-[11px] text-[var(--fg-dim)] cursor-pointer select-none whitespace-nowrap">
                <input type="checkbox" checked={hidePersonal} onChange={e => setHidePersonal(e.target.checked)} className="mr-1" />
                {isEn ? 'Anonymize' : '匿名槽位'}
              </label>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {projects.slice(0, 6).map((p, idx) => {
                const label = (hidePersonal || !p.name)
                  ? (isEn ? p.slot : (p.slot_zh || p.slot))
                  : redactText(p.name, { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels });
                const agentsBit = (p.agents || []).slice(0, 3).join(' · ');
                return (
                  <div key={p.slot + idx} className="grid grid-cols-[165px_1fr_76px] gap-3 items-center py-2.5 text-[13px]">
                    <div className="min-w-0">
                      <div className="font-mono-num text-[12px] font-bold truncate">{label}</div>
                      {agentsBit && <div className="font-mono-num text-[11px] text-[var(--fg-dim)] truncate">{agentsBit}</div>}
                    </div>
                    <div className="h-[8px] bg-[var(--bg-subtle)]">
                      <div className="h-full" style={{ width: `${Math.max(4, (p.sessions / maxProjSess) * 100)}%`, background: idx === 0 ? 'var(--accent)' : 'var(--fg)' }} />
                    </div>
                    <span className="font-mono-num text-[12px] font-bold text-right whitespace-nowrap">{fmtInt(p.sessions)}{isEn ? ' sess' : '\u00A0会话'}</span>
                  </div>
                );
              })}
            </div>

            {languages.length > 0 && (
              <>
                <div className="flex justify-between items-baseline pb-2 border-b border-[var(--border-strong)] mt-8 mb-3">
                  <h3 className="font-display text-[16px] font-bold">{isEn ? 'Languages & Annual Keywords' : '高频编程语言与年度关键词'}</h3>
                  <span className="font-mono-num text-[11px] text-[var(--fg-dim)]">Top 5</span>
                </div>
                <div className="divide-y divide-[var(--border)]">
                  {languages.slice(0, 5).map((l, idx) => (
                    <div key={l.name} className="grid grid-cols-[110px_1fr_68px_50px] gap-3 items-center py-2 text-[13px]">
                      <span className="font-bold whitespace-nowrap">{l.name}</span>
                      <div className="h-[7px] bg-[var(--bg-subtle)]">
                        <div className="h-full" style={{ width: `${Math.max(3, (l.count / maxLangCnt) * 100)}%`, background: idx === 0 ? 'var(--accent)' : 'var(--fg)' }} />
                      </div>
                      <span className="font-mono-num text-[12px] text-right whitespace-nowrap">{fmtInt(l.count)}</span>
                      <span className="font-mono-num text-[11px] text-[var(--fg-dim)] text-right whitespace-nowrap">{l.share}%</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {keywords.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {keywords.map((k, idx) => (
                  <span
                    key={k.term}
                    className="font-mono-num text-[12px] px-2.5 py-1 border whitespace-nowrap"
                    style={{
                      borderColor: idx < 3 ? 'var(--accent)' : 'var(--border)',
                      color: idx < 3 ? 'var(--accent)' : 'var(--fg)',
                      fontWeight: idx < 3 ? 700 : 500
                    }}
                  >
                    {redactText(k.term, { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels })} · {k.count}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Interactive Subscription ROI Calculator */}
        <div className="mt-9 p-5 border border-[var(--border-strong)] bg-[var(--card)] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-bold text-[15px]">{isEn ? 'Subscription Plan ROI Calculator' : '订阅回本倍数计算器'}</div>
            <div className="text-[13px] text-[var(--fg-muted)] mt-0.5">
              {hideUsd
                ? (isEn ? 'USD hidden by privacy toggle.' : '当前已隐藏金额，取消「隐藏金额」可查看回本倍数。')
                : (isEn ? `Compare your real plan spend against ${fmtUsd(T.cost, 0)} API list value (synced to share cards).` : `输入本周期订阅实付金额，对比 ${fmtUsd(T.cost, 0)} API 估算价值（实时同步进小票与海报）。`)}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={roiCurrency}
              onChange={e => setRoiCurrency(e.target.value)}
              className="border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1.5 font-mono-num text-[13px] text-[var(--fg)]"
            >
              <option value="USD">USD $</option>
              <option value="CNY">CNY ¥</option>
            </select>
            <input
              type="number"
              min="0"
              value={paid}
              onChange={e => setPaid(e.target.value)}
              placeholder="200"
              className="w-24 border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-1.5 font-mono-num text-[14px] font-bold text-[var(--fg)]"
            />
            <div className="flex gap-1.5">
              {[20, 60, 200, 600].map(v => (
                <button
                  key={v}
                  type="button"
                  onClick={() => { setRoiCurrency('USD'); setPaid(String(v)); }}
                  className="px-2 py-1 border border-[var(--border)] font-mono-num text-[11px] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                >
                  ${v}
                </button>
              ))}
            </div>
            <b className="font-mono-num text-[30px] font-extrabold text-[var(--accent)] ml-2 whitespace-nowrap">
              {hideUsd ? '••••' : (roi > 0 ? `${roi.toFixed(1)}×` : '—')}
            </b>
          </div>
        </div>
      </section>

      {/* Footer drawers rendered below ShareStudio via ReportFooter */}
    </>
  );
}

export function ReportFooter({ report: R, lang, hideUsd, hideModels }) {
  const isEn = lang === 'en';
  const coverage = R.profile?.coverage || {};
  const persona = R.persona || {};
  const evidence = Array.isArray(persona.evidence) ? persona.evidence : [];
  const confidenceLabel = persona.confidence === 'high'
    ? (isEn ? 'High confidence' : '高置信度')
    : persona.confidence === 'medium'
      ? (isEn ? 'Medium confidence' : '中置信度')
      : (isEn ? 'Basic confidence' : '基础置信度');
  const basisLabel = persona.basis === 'full_signals'
    ? (isEn ? 'Full local signals' : '完整本地信号')
    : persona.basis === 'partial_signals'
      ? (isEn ? 'Partial local signals' : '部分本地信号')
      : (isEn ? 'Token-only fallback' : '仅 Token 降级');
  const sourceCount = Array.isArray(coverage.sources_scanned)
    ? coverage.sources_scanned.filter(s => s?.status && !['not_found', 'unavailable'].includes(s.status)).length
    : R.agents.length;
  const capabilities = Array.isArray(coverage.capabilities) ? coverage.capabilities : [];
  const mergeNote = R.profile?.merge_note || R.meta?.merge?.approximate_fields?.length
    ? (isEn ? 'Cross-machine merge includes weighted approximations where raw event distributions were unavailable.' : '跨机器合并时，部分事件分布使用加权近似，原始事件不可用。')
    : null;
  const mergeWarning = R.meta?.merge?.overlap_warning
    ? (isEn
      ? `Overlapping dates detected across bundles (${R.meta.merge.overlap_dates?.length || 0} days). Totals may double-count shared logs.`
      : `发现跨 bundle 重叠日期（${R.meta.merge.overlap_dates?.length || 0} 天），共享日志可能被重复计入。`)
    : null;
  const fullCatalog = useMemo(() => {
    if (Array.isArray(R.persona?.catalog) && R.persona.catalog.length >= 6) return R.persona.catalog;
    const scoreMap = new Map((R.persona?.scores || []).map(s => [s.id, s]));
    return FALLBACK_CATALOG.map(item => {
      const hit = scoreMap.get(item.id);
      return {
        ...item,
        score: hit ? hit.score : (R.persona?.id === item.id ? 92 : 0),
        qualified: Boolean(hit || R.persona?.id === item.id),
        matched_rule: hit?.matched_rule || '',
        matched_rule_en: hit?.matched_rule_en || ''
      };
    }).sort((a, b) => b.score - a.score);
  }, [R.persona]);

  const mergedAuditRows = useMemo(() => {
    const behMap = new Map((R.profile?.coverage?.sources_scanned || []).map(s => [s.key, s]));
    return (R.audit?.sources || []).map(s => {
      const b = behMap.get(s.key);
      return {
        key: s.key,
        name: s.name,
        status: s.status,
        days: s.days,
        tokens: s.tokens,
        cost: s.cost,
        behStatus: b?.status || null,
        behSessions: b?.sessions_scanned || 0,
        behSampled: b?.messages_sampled || 0,
        behTotal: b?.messages_total || 0
      };
    });
  }, [R.audit, R.profile]);

  return (
    <>
      <div id="archetype-catalog" className="scroll-mt-20" />
      <footer className="py-6 space-y-3 text-[12px] font-mono-num text-[var(--fg-muted)]">
        {/* Drawer 1: Full 12 Archetypes Reference & Quantified Scoring */}
        <details className="border-b border-[var(--border)] pb-3 group">
          <summary className="list-none cursor-pointer flex flex-wrap justify-between items-center gap-2 py-1.5 select-none">
            <span>
              {isEn
                ? `12 Collaboration Archetypes & Quantified Scoring Rules — Your match: ${R.persona?.en}`
                : `全部 12 种协作人格说明与量化评分规则 — 当前主原型：${R.persona?.name}`}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--accent)] font-bold whitespace-nowrap">
              {isEn ? 'Expand 12 Archetypes' : '展开 12 种角色图鉴'} <ChevronDown className="w-3.5 h-3.5" />
            </span>
          </summary>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-4 font-sans">
            {fullCatalog.map(item => {
              const isWin = item.id === R.persona?.id;
              return (
                <div
                  key={item.id}
                  className="p-3.5 border bg-[var(--card)] flex flex-col justify-between gap-2"
                  style={{ borderColor: isWin ? 'var(--accent)' : 'var(--border)' }}
                >
                  <div>
                    <div className="flex justify-between items-baseline gap-2">
                      <strong className="text-[14px] text-[var(--fg)]">
                        {isEn ? item.en : item.name}
                        {isWin && <span className="ml-1.5 text-[11px] font-mono-num text-[var(--accent)]">★</span>}
                      </strong>
                      <span className="font-mono-num text-[13px] font-bold whitespace-nowrap" style={{ color: isWin ? 'var(--accent)' : 'var(--fg-muted)' }}>
                        {item.score} / 100
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--fg-muted)] mt-1 leading-relaxed">
                      {isEn ? item.summary_en : item.summary}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[var(--border)] text-[11px] font-mono-num text-[var(--fg-dim)] space-y-0.5">
                    <div>{isEn ? 'Rule: ' : '规则：'}{isEn ? item.criteria_en : item.criteria}</div>
                    {(item.matched_rule || item.matched_rule_en) && (
                      <div className="text-[var(--fg-muted)]">
                        {isEn ? 'Yours: ' : '当前：'}{redactText(isEn ? item.matched_rule_en : item.matched_rule, { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </details>

        {/* Drawer 2: Evidence-led persona dossier */}
        <details className="border-b border-[var(--border)] pb-3 group">
          <summary className="list-none cursor-pointer flex flex-wrap justify-between items-center gap-2 py-1.5 select-none">
            <span>
              {isEn
                ? `Persona evidence ledger — ${persona.en || 'No persona'}`
                : `画像证据账本 — ${persona.name || '暂无画像'}`}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--accent)] font-bold whitespace-nowrap">
              {isEn ? 'Show evidence & coverage' : '展开证据与覆盖范围'} <ChevronDown className="w-3.5 h-3.5" />
            </span>
          </summary>
          <div className="pt-4 grid grid-cols-1 lg:grid-cols-12 gap-8 font-sans">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="inline-flex items-center px-2 py-1 border border-[var(--accent)] text-[11px] font-mono-num font-bold text-[var(--accent)]">{confidenceLabel}</span>
                <span className="inline-flex items-center px-2 py-1 border border-[var(--border)] text-[11px] font-mono-num">{basisLabel}</span>
                <span className="inline-flex items-center px-2 py-1 border border-[var(--border)] text-[11px] font-mono-num">
                  {isEn ? `${sourceCount} local sources` : `${sourceCount} 个本地来源`}
                </span>
              </div>
              {evidence.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {evidence.map((item, idx) => (
                    <div key={item.key || idx} className="p-3 border border-[var(--border)] bg-[var(--card)]">
                      <div className="flex items-baseline justify-between gap-2">
                        <strong className="text-[13px]">{isEn ? (item.label_en || item.label) : item.label}</strong>
                        <span className="font-mono-num text-[13px] font-bold text-[var(--accent)] whitespace-nowrap">{item.value || '—'}</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--fg-muted)] mt-1.5">
                        {isEn ? (item.detail_en || item.detail) : item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] text-[var(--fg-dim)]">{isEn ? 'This report has no structured persona evidence.' : '当前报告没有结构化画像证据。'}</p>
              )}
            </div>
            <div className="lg:col-span-5 space-y-3 text-[12px] text-[var(--fg-muted)]">
              <div className="p-3 border border-[var(--border)] bg-[var(--card-alt)]">
                <div className="font-mono-num text-[10px] tracking-[0.12em] uppercase text-[var(--fg-dim)] mb-1.5">{isEn ? 'What this means' : '如何理解这份画像'}</div>
                <p className="leading-relaxed m-0">
                  {isEn
                    ? 'Scores describe observed local usage patterns. They are a compact reading of evidence, not a psychological diagnosis.'
                    : '分数描述的是本地日志里可观察到的使用模式，是证据摘要，不是心理诊断。'}
                </p>
              </div>
              {capabilities.length > 0 && (
                <div className="p-3 border border-[var(--border)]">
                  <div className="font-mono-num text-[10px] tracking-[0.12em] uppercase text-[var(--fg-dim)] mb-1.5">{isEn ? 'Observed capabilities' : '已覆盖能力'}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {capabilities.slice(0, 8).map((cap, idx) => <span key={`${cap}-${idx}`} className="px-2 py-0.5 bg-[var(--bg-subtle)] text-[11px] font-mono-num">{cap}</span>)}
                  </div>
                </div>
              )}
              {mergeWarning && (
                <div className="p-3 border-l-2 border-[#d97706] bg-[var(--card-alt)] leading-relaxed text-[#a14f00]">{mergeWarning}</div>
              )}
              {mergeNote && (
                <div className="p-3 border-l-2 border-[var(--accent-2)] bg-[var(--card-alt)] leading-relaxed">
                  <strong className="text-[var(--fg)]">{isEn ? 'Merge note. ' : '合并说明。 '}</strong>{mergeNote}
                </div>
              )}
              {Array.isArray(coverage[isEn ? 'disclosures_en' : 'disclosures']) && coverage[isEn ? 'disclosures_en' : 'disclosures'].length > 0 && (
                <div className="p-3 border border-[var(--border)] leading-relaxed">
                  <div className="font-mono-num text-[10px] tracking-[0.12em] uppercase text-[var(--fg-dim)] mb-1.5">{isEn ? 'Coverage notes' : '覆盖说明'}</div>
                  <ul className="list-disc pl-4 m-0 space-y-1">
                    {coverage[isEn ? 'disclosures_en' : 'disclosures'].slice(0, 4).map((note, idx) => <li key={idx}>{note}</li>)}
                  </ul>
                </div>
              )}
              {persona.secondary?.name && (
                <div className="p-3 border border-[var(--border)] leading-relaxed">
                  <strong className="text-[var(--fg)]">{isEn ? 'Observed tension. ' : '观察到的张力。 '}</strong>
                  {isEn
                    ? `Primary ${persona.en || persona.name} and runner-up ${persona.secondary.en || persona.secondary.name} reflect two coexisting work modes.`
                    : `主原型「${persona.name}」与次原型「${persona.secondary.name}」代表两种同时存在的工作模式。`}
                </div>
              )}
            </div>
          </div>
        </details>

        {/* Drawer 2: Compact Merged Local Source Audit */}
        <details id="audit" className="pb-4">
          <summary className="list-none cursor-pointer flex flex-wrap justify-between items-center gap-2 py-1.5 select-none">
            <span>
              {isEn
                ? `Local Read-Only Verification: ${R.agents.length} active sources · 0 upload${R.profile?.privacy ? ` · scrubbed ${R.profile.privacy.redacted_secrets_count} secrets & ${R.profile.privacy.redacted_paths_count} paths` : ''}`
                : `本地只读核验：${R.agents.length} 个活跃来源 · 零上传${R.profile?.privacy ? ` · 拦截 ${R.profile.privacy.redacted_secrets_count} 处密钥与 ${R.profile.privacy.redacted_paths_count} 处路径` : ''}`}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--accent)] font-bold whitespace-nowrap">
              {isEn ? 'Expand Audit Ledger' : '展开来源与口径明细'} <ChevronDown className="w-3.5 h-3.5" />
            </span>
          </summary>
          <div className="pt-4 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--border-strong)] text-[var(--fg-dim)]">
                    <th className="py-2 pr-3">{isEn ? 'Source' : '来源'}</th>
                    <th className="py-2 pr-3 text-right">{isEn ? 'Days' : '活跃日'}</th>
                    <th className="py-2 pr-3 text-right">Tokens</th>
                    <th className="py-2 pr-3 text-right">{isEn ? 'Est. USD' : 'API 估值'}</th>
                    <th className="py-2 text-right">{isEn ? 'Behavioral Sample' : '行为日志抽样'}</th>
                  </tr>
                </thead>
                <tbody>
                  {mergedAuditRows.map(s => (
                    <tr key={s.key} className="border-b border-[var(--border)]">
                      <td className="py-2 pr-3 font-bold text-[var(--fg)] whitespace-nowrap">{s.name}</td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">{s.days || '—'}</td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap text-[var(--fg)]">{s.tokens ? fmtTok(s.tokens, lang) : '—'}</td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">{hideUsd ? '••••' : (s.cost ? fmtUsd(s.cost, 0) : '—')}</td>
                      <td className="py-2 text-right whitespace-nowrap text-[var(--fg-dim)]">
                        {s.behTotal ? `${fmtInt(s.behSampled)} / ${fmtInt(s.behTotal)}` : (s.behStatus === 'metadata_only' ? `${s.behSessions} meta` : '—')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="lg:col-span-4 font-sans text-[12px] leading-relaxed text-[var(--fg-muted)] space-y-2">
              <p><strong className="text-[var(--fg)]">{isEn ? 'Tokens: ' : 'Token 口径：'}</strong>{isEn ? R.audit?.token_rule_en : R.audit?.token_rule}</p>
              <p><strong className="text-[var(--fg)]">{isEn ? 'API Value: ' : '费用口径：'}</strong>{isEn ? R.audit?.cost_rule_en : R.audit?.cost_rule}</p>
            </div>
          </div>
        </details>
      </footer>
    </>
  );
}
