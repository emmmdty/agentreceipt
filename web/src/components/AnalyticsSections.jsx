import React, { useMemo, useState } from 'react';
import { ActivityCalendar } from 'react-activity-calendar';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as ReTooltip, PieChart, Pie, Cell
} from 'recharts';
import {
  CalendarDays, Flame, Cpu, Layers, Receipt, HelpCircle, CheckCircle2, XCircle, ShieldCheck, ArrowUpRight
} from 'lucide-react';
import { Badge, Button, SectionHeader } from '@/components/ui/primitives.jsx';
import {
  fmtTok, fmtUsd, fmtInt, buildHeatmapData, maskModelName, maskFamilyName, redactText, lifeScale
} from '@/lib/utils.js';

export function AnalyticsSections({
  report: R,
  lang,
  darkMode,
  hideUsd,
  hideModels,
  paid,
  setPaid,
  roiCurrency,
  setRoiCurrency,
  paidUsd,
  onJumpToReceiptStudio,
  t
}) {
  const isEn = lang === 'en';
  const T = R.totals;
  const [chartMetric, setChartMetric] = useState('tokens');
  const [selectedAgent, setSelectedAgent] = useState(R.agents[0]?.key || '');
  const [hoveredDay, setHoveredDay] = useState(null);
  const effMetric = hideUsd ? 'tokens' : chartMetric;

  const heatmapData = useMemo(
    () => buildHeatmapData(R.daily, R.meta.period?.since, R.meta.period?.until),
    [R.daily, R.meta.period?.since, R.meta.period?.until]
  );

  // Use daily chart for short ranges (<= 45 days), monthly stacked chart for longer spans
  const useDailyBars = (R.meta.period?.span_days || 365) <= 45 && R.daily.length > 0;

  const timelineData = useMemo(() => {
    if (useDailyBars) {
      const map = new Map(R.daily.map(d => [d.date, d]));
      const startStr = R.meta.period?.since || R.daily[0]?.date;
      const endStr = R.meta.period?.until || R.daily[R.daily.length - 1]?.date;
      const rows = [];
      let cur = new Date(startStr + 'T00:00:00Z');
      const end = new Date(endStr + 'T00:00:00Z');
      let guard = 0;
      while (cur <= end && guard++ < 60) {
        const iso = cur.toISOString().slice(0, 10);
        const rec = map.get(iso);
        rows.push({ label: iso.slice(5), tokens: rec ? rec.tokens : 0, cost: rec ? rec.cost : 0 });
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
      return rows;
    }
    const labels = R.monthly?.labels || [];
    const spansMultipleYears = labels.length > 1 && new Set(labels.map(l => l.slice(0, 4))).size > 1;
    return labels.map((lbl, idx) => {
      const displayLbl = lbl.length === 7
        ? (spansMultipleYears ? `${lbl.slice(2, 4)}/${lbl.slice(5)}` : (isEn ? lbl.slice(5) : `${Number(lbl.slice(5))}月`))
        : lbl;
      const row = {
        label: displayLbl,
        totalTokens: R.monthly.tokens_total?.[idx] || 0,
        totalCost: R.monthly.cost_total?.[idx] || 0
      };
      for (const a of R.agents) {
        row[a.key] = effMetric === 'tokens'
          ? (a.monthly_tokens?.[idx] || 0)
          : (a.monthly_cost?.[idx] || 0);
      }
      return row;
    });
  }, [R, useDailyBars, effMetric, isEn]);

  const activeAgent = R.agents.find(a => a.key === selectedAgent) || R.agents[0];

  // Quiz state
  const questions = useMemo(() => {
    const qs = [];
    if (R.agents.length >= 2) {
      const opts = R.agents.slice(0, 4).map(a => a.name);
      qs.push({
        id: 'agent',
        q: isEn ? 'Which AI agent burned the most tokens?' : '哪个 AI Agent 消耗了最多 Token？',
        options: [...opts].sort(),
        answer: R.agents[0].name,
        explain: isEn
          ? `${R.agents[0].name} led with ${fmtTok(R.agents[0].tokens, lang)} (${R.agents[0].share_tokens}%).`
          : `${R.agents[0].name} 排名第一，共 ${fmtTok(R.agents[0].tokens, lang)}（占 ${R.agents[0].share_tokens}%）。`
      });
    }
    if (R.models.length >= 2 && !hideModels) {
      const opts = R.models.slice(0, 4).map(m => m.model);
      qs.push({
        id: 'model',
        q: isEn ? 'Which model carried the highest token volume?' : '你用得最多的是哪个模型？',
        options: [...opts].sort(),
        answer: R.models[0].model,
        explain: isEn
          ? `${R.models[0].model} accounted for ${R.models[0].share}% of total volume.`
          : `${R.models[0].model} 占全量 ${R.models[0].share}%（${fmtTok(R.models[0].tokens, lang)}）。`
      });
    }
    if (R.monthly?.labels?.length >= 2) {
      const hasCost = (R.monthly.cost_total || []).some(c => c > 0) && !hideUsd;
      const arr = hasCost ? R.monthly.cost_total : R.monthly.tokens_total;
      const ranked = R.monthly.labels.map((lbl, i) => ({ lbl, val: arr[i] || 0 })).filter(x => x.val > 0).sort((a, b) => b.val - a.val);
      if (ranked.length >= 2) {
        qs.push({
          id: 'peak',
          q: hasCost
            ? (isEn ? 'Which month had the highest API-equivalent value?' : '哪个月的 API 估算价值最高？')
            : (isEn ? 'Which month burned the most tokens?' : '哪个月消耗的 Token 最多？'),
          options: ranked.slice(0, 4).map(x => x.lbl).sort(),
          answer: ranked[0].lbl,
          explain: hasCost
            ? (isEn ? `${ranked[0].lbl} topped at ${fmtUsd(ranked[0].val)}.` : `${ranked[0].lbl} 居首，估算价值 ${fmtUsd(ranked[0].val)}。`)
            : (isEn ? `${ranked[0].lbl} peaked at ${fmtTok(ranked[0].val, lang)} tokens.` : `${ranked[0].lbl} 峰值达到 ${fmtTok(ranked[0].val, lang)} tokens。`)
        });
      }
    }
    return qs;
  }, [R, isEn, lang, hideModels, hideUsd]);

  const [answers, setAnswers] = useState({});
  const [revealed, setRevealed] = useState(false);

  const roiMultiple = paidUsd > 0 && T.cost > 0 ? T.cost / paidUsd : null;
  const scaleCards = lifeScale(T.tokens, T.cost, lang, { hideUsd });

  function handleCurrencySwitch(nextCur) {
    if (nextCur === roiCurrency) return;
    const curVal = Number(paid);
    if (Number.isFinite(curVal) && curVal > 0) {
      const converted = nextCur === 'CNY' ? Math.round(curVal * 7.2) : Math.round((curVal / 7.2) * 100) / 100;
      setPaid(String(converted));
    }
    setRoiCurrency(nextCur);
  }

  return (
    <div className="space-y-20">
      {/* 01 · HEATMAP & TIMELINE */}
      <section id="heatmap" className="scroll-mt-24">
        <SectionHeader
          eyebrow={t.sections.heatmapEyebrow}
          title={t.sections.heatmapTitle}
          sub={isEn
            ? `${T.active_days} active days · Best streak ${T.best_streak?.days || 0} days · Peak day ${T.peak_day?.date || '—'} (${fmtTok(T.peak_day?.tokens || 0, lang)})`
            : `共 ${T.active_days} 个活跃日 · 最长连续 ${T.best_streak?.days || 0} 天 · 单日峰值 ${T.peak_day?.date || '—'}（${fmtTok(T.peak_day?.tokens || 0, lang)}）`}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Contribution Calendar (react-activity-calendar) */}
          <div className="bento-card p-6 lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CalendarDays className="w-4 h-4 text-[var(--accent)]" />
                <span>{isEn ? 'Daily Coding Intensity' : '每日 AI 编码活跃热力墙'}</span>
              </div>
              <div className="font-mono text-xs text-[var(--fg-muted)] min-h-[18px]">
                {hoveredDay
                  ? `${hoveredDay.date} · ${fmtTok(hoveredDay.count, lang)} tokens`
                  : (isEn ? 'Hover any square to inspect exact daily tokens' : '鼠标悬停任意色块查看当日精确 Token')}
              </div>
            </div>

            {heatmapData.length > 0 ? (
              <div className="overflow-x-auto pb-2">
                <ActivityCalendar
                  data={heatmapData}
                  colorScheme={darkMode ? 'dark' : 'light'}
                  theme={{
                    light: ['#ece9e0', '#a7f3d0', '#34d399', '#059669', '#065f46'],
                    dark: ['#19202a', '#064e3b', '#047857', '#10b981', '#34d399']
                  }}
                  blockSize={13}
                  blockMargin={4}
                  blockRadius={3}
                  fontSize={12}
                  showWeekdayLabels
                  labels={{
                    months: isEn
                      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
                      : ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
                    weekdays: isEn
                      ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                      : ['日', '一', '二', '三', '四', '五', '六'],
                    totalCount: isEn
                      ? `${fmtTok(T.tokens, lang)} tokens across ${T.active_days} active days`
                      : `共 ${T.active_days} 个活跃日 · 累计 ${fmtTok(T.tokens, lang)} tokens`,
                    legend: { less: isEn ? 'Less' : '少', more: isEn ? 'More' : '多' }
                  }}
                  renderBlock={(block, activity) =>
                    React.cloneElement(block, {
                      onMouseEnter: () => setHoveredDay(activity),
                      onMouseLeave: () => setHoveredDay(null)
                    })
                  }
                />
              </div>
            ) : (
              <div className="text-sm text-[var(--fg-muted)] py-8 text-center">
                {isEn ? 'No daily entries' : '当前区间无每日明细'}
              </div>
            )}
          </div>

          {/* Trend Bar Chart (Recharts) */}
          <div className="bento-card p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="font-semibold text-sm flex items-center gap-2">
                <Flame className="w-4 h-4 text-[var(--warm)]" />
                <span>{t.sections.trendTitle} ({useDailyBars ? (isEn ? 'Daily' : '按日') : (isEn ? 'Monthly stacked by Agent' : '按月 · Agent 堆叠')})</span>
              </div>
              {!hideUsd && (
                <div className="inline-flex rounded-full bg-[var(--bg-subtle)] p-0.5 border border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setChartMetric('tokens')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition ${chartMetric === 'tokens' ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs' : 'text-[var(--fg-muted)]'}`}
                  >
                    {t.sections.byTokens}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric('cost')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition ${chartMetric === 'cost' ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs' : 'text-[var(--fg-muted)]'}`}
                  >
                    {t.sections.byCost}
                  </button>
                </div>
              )}
            </div>
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timelineData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <XAxis dataKey="label" minTickGap={28} tick={{ fill: 'var(--fg-dim)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={v => effMetric === 'cost' ? fmtUsd(v, 0) : fmtTok(v, lang)}
                    tick={{ fill: 'var(--fg-dim)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReTooltip
                    contentStyle={{
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: 'var(--fg)'
                    }}
                    formatter={(val, name) => [
                      effMetric === 'cost' ? fmtUsd(val) : fmtTok(val, lang),
                      R.agents.find(a => a.key === name)?.name || (name === 'tokens' ? 'Tokens' : name)
                    ]}
                  />
                  {useDailyBars ? (
                    <Bar dataKey={effMetric === 'cost' ? 'cost' : 'tokens'} fill="var(--accent)" radius={[6, 6, 0, 0]} />
                  ) : (
                    R.agents.map(a => (
                      <Bar key={a.key} dataKey={a.key} stackId="a" fill={a.color} radius={[2, 2, 0, 0]} />
                    ))
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Life-scale Fun Context Cards */}
          <div className="bento-card p-6 lg:col-span-4 flex flex-col justify-between">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-[var(--accent)] mb-1">
                {isEn ? 'HUMAN SCALE' : '体感换算'}
              </div>
              <h3 className="text-lg font-bold">{isEn ? 'What does this volume feel like?' : '这么多 Token 是什么概念？'}</h3>
            </div>
            <div className="space-y-3 my-4">
              {scaleCards.map(sc => (
                <div key={sc.label} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[var(--fg-muted)]">{sc.label}</span>
                    <span className="font-mono text-xl font-bold text-[var(--fg)]">{sc.value}</span>
                  </div>
                  <div className="text-[11px] text-[var(--fg-dim)] mt-1">{sc.sub}</div>
                </div>
              ))}
            </div>
            <div className="text-[11px] font-mono text-[var(--fg-dim)]">
              {isEn ? '4-part split:' : '四段拆解：'}
              {' '}{fmtTok(T.fresh, lang)} + {fmtTok(T.cache_read, lang)} + {fmtTok(T.cache_write, lang)} + {fmtTok(T.output, lang)}
              {T.unattributed !== 0 && ` (Δ ${fmtTok(T.unattributed, lang)})`}
            </div>
          </div>
        </div>
      </section>

      {/* 02 · AGENTS LEDGER */}
      <section id="agents" className="scroll-mt-24">
        <SectionHeader
          eyebrow={t.sections.agentsEyebrow}
          title={t.sections.agentsTitle}
          sub={isEn
            ? `${R.agents.length} active sources · click any agent card to inspect its breakdown.`
            : `共 ${R.agents.length} 个有记录的本地来源 · 点击卡片切换详情。`}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Donut + Ranking */}
          <div className="bento-card p-6 lg:col-span-5 flex flex-col justify-between">
            <div className="h-[220px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={R.agents}
                    dataKey="tokens"
                    nameKey="name"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={2}
                  >
                    {R.agents.map(a => <Cell key={a.key} fill={a.color} />)}
                  </Pie>
                  <ReTooltip
                    contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', fontSize: '12px' }}
                    formatter={v => fmtTok(v, lang)}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <div className="font-mono text-2xl font-extrabold">{fmtTok(T.tokens, lang)}</div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--fg-dim)]">TOKENS</div>
              </div>
            </div>
            <div className="space-y-2.5 mt-2">
              {R.agents.map(a => (
                <button
                  key={a.key}
                  type="button"
                  onClick={() => setSelectedAgent(a.key)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                    activeAgent?.key === a.key
                      ? 'bg-[var(--bg-subtle)] border-[var(--accent)]'
                      : 'border-transparent hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: a.color }} />
                    {a.name}
                  </span>
                  <span className="font-mono text-xs text-[var(--fg-muted)]">
                    <strong className="text-[var(--fg)]">{fmtTok(a.tokens, lang)}</strong> · {a.share_tokens}%
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Selected Agent Deep-Dive */}
          {activeAgent && (
            <div className="bento-card p-6 lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3.5 h-3.5 rounded-full" style={{ background: activeAgent.color }} />
                    <h3 className="text-2xl font-bold">{activeAgent.name}</h3>
                    <Badge variant="accent">{activeAgent.share_tokens}%</Badge>
                  </div>
                  <span className="font-mono text-xs text-[var(--fg-dim)]">{activeAgent.start} → {activeAgent.end}</span>
                </div>
                <p className="text-sm text-[var(--fg-muted)] mt-2">
                  {redactText(
                    isEn ? (activeAgent.description_en || activeAgent.description) : activeAgent.description,
                    { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels }
                  )}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
                  {[
                    { k: isEn ? 'Tokens' : 'Token 量', v: fmtTok(activeAgent.tokens, lang) },
                    { k: isEn ? 'Active Days' : '活跃日', v: `${activeAgent.active_days}` },
                    { k: isEn ? 'Sessions' : '会话数', v: activeAgent.sessions != null ? fmtInt(activeAgent.sessions) : '—' },
                    { k: isEn ? 'Est. API' : 'API 估值', v: hideUsd ? '••••' : fmtUsd(activeAgent.cost) }
                  ].map(m => (
                    <div key={m.k} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">{m.k}</div>
                      <div className="font-mono text-lg font-bold mt-1">{m.v}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--fg-dim)] mb-3">
                  {isEn ? 'Top Models inside this Agent' : '该工位的主力模型'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(activeAgent.top_models || []).slice(0, 6).map((m, idx) => (
                    <span key={m.model} className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1 font-mono text-xs">
                      <Cpu className="w-3 h-3 text-[var(--accent)]" />
                      <span>{maskModelName(m.model, idx, { hideModels, lang })}</span>
                      <span className="text-[var(--fg-dim)]">{fmtTok(m.tokens, lang)}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 03 · MODEL SPECTRUM */}
      <section id="models" className="scroll-mt-24">
        <SectionHeader
          eyebrow={t.sections.modelsEyebrow}
          title={t.sections.modelsTitle}
          sub={isEn
            ? `Same model merged across different agents. Shares computed against total period volume.`
            : `同一模型跨 Agent 自动合并，一律按日志内记录的 model 字段归属。`}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="bento-card p-6 lg:col-span-5">
            <div className="flex items-center gap-2 text-sm font-semibold mb-4">
              <Layers className="w-4 h-4 text-[var(--accent)]" />
              <span>{isEn ? 'Model Families' : '模型家族份额'}</span>
            </div>
            <div className="space-y-3">
              {R.families.slice(0, 8).map((f, idx) => (
                <div key={f.family + idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="flex items-center gap-2 font-semibold text-[var(--fg)]">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: f.color }} />
                      {maskFamilyName(f.family, idx, { hideModels, lang })}
                    </span>
                    <span className="text-[var(--fg-muted)]">{fmtTok(f.tokens, lang)} · {f.share}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(2, f.share)}%`, background: f.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bento-card p-6 lg:col-span-7">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold">{isEn ? 'Top Models (by token)' : 'Top 模型排行（按 Token）'}</span>
              <Badge variant="default">{R.models.length} {isEn ? 'models' : '个模型'}</Badge>
            </div>
            <div className="space-y-3">
              {R.models.slice(0, 8).map((m, idx) => (
                <div key={m.model} className="space-y-1">
                  <div className="flex justify-between items-baseline text-xs font-mono">
                    <span className="font-semibold text-[var(--fg)] truncate max-w-[60%]">
                      <span className="text-[var(--fg-dim)] mr-2">#{idx + 1}</span>
                      {maskModelName(m.model, idx, { hideModels, lang })}
                    </span>
                    <span className="text-[var(--fg-muted)]">{fmtTok(m.tokens, lang)} · {m.share}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(3, (m.tokens / Math.max(1, R.models[0]?.tokens || 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 04 · PLAN ROI CALCULATOR */}
      <section id="receipt" className="scroll-mt-24">
        <SectionHeader
          eyebrow={t.sections.receiptEyebrow}
          title={t.sections.receiptTitle}
          action={
            <Button variant="primary" size="md" onClick={onJumpToReceiptStudio}>
              <Receipt className="w-4 h-4" />
              {isEn ? 'Open Thermal Receipt in Studio' : '在工作室生成热敏小票图'}
              <ArrowUpRight className="w-4 h-4" />
            </Button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="bento-card p-6 lg:col-span-7 space-y-5">
            <div>
              <label className="block text-sm font-semibold mb-2">{t.sections.roiInputLabel}</label>
              <div className="flex gap-2">
                <select
                  value={roiCurrency}
                  onChange={e => handleCurrencySwitch(e.target.value)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2.5 font-mono text-sm text-[var(--fg)]"
                >
                  <option value="USD">USD $</option>
                  <option value="CNY">CNY ¥ (≈7.2)</option>
                </select>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={paid}
                  onChange={e => setPaid(e.target.value)}
                  placeholder="e.g. 200 or 1200"
                  className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5 font-mono text-sm text-[var(--fg)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {[20, 60, 200, 600, 1200].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => { setRoiCurrency('USD'); setPaid(String(preset)); }}
                    className="rounded-full border border-[var(--border)] px-3 py-1 font-mono text-xs text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    ${preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-widest text-[var(--fg-dim)]">{t.sections.roiResult}</div>
                <div className="font-mono text-4xl font-extrabold text-[var(--accent)] mt-1">
                  {hideUsd ? '••••' : (roiMultiple ? `${roiMultiple.toFixed(1)}×` : '—')}
                </div>
              </div>
              <div className="text-xs text-[var(--fg-muted)] max-w-xs leading-relaxed">
                {hideUsd
                  ? (isEn ? 'USD hidden by privacy toggle.' : '当前开启了隐藏金额，关闭后可查看回本倍数。')
                  : (roiMultiple
                    ? (isEn
                      ? `Est. API list value ${fmtUsd(T.cost)} ÷ your input ${fmtUsd(paidUsd)}. Synced live to Share Studio ROI cards.`
                      : `API 估算价值 ${fmtUsd(T.cost)} ÷ 你的实付 ${fmtUsd(paidUsd)}。该数值已实时同步到分享工作室的 ROI 卡片。`)
                    : (isEn ? 'Enter your actual plan spend above to calculate ROI.' : '填入你的订阅实付金额，即可算出回本倍数并同步进分享卡片。'))}
              </div>
            </div>
          </div>

          <div className="bento-card p-6 lg:col-span-5 grid grid-cols-2 gap-3.5">
            {[
              { k: isEn ? 'PEAK DAY' : '单日最烧', v: T.peak_day?.date || '—', sub: fmtTok(T.peak_day?.tokens || 0, lang) },
              { k: isEn ? 'PEAK COST DAY' : '最贵一天', v: R.superlatives?.peak_cost_day?.date || '—', sub: hideUsd ? '••••' : fmtUsd(R.superlatives?.peak_cost_day?.cost || 0) },
              { k: isEn ? 'LONGEST GAP' : '最长断档', v: `${R.superlatives?.longest_gap?.days || 0} ${isEn ? 'days' : '天'}`, sub: R.superlatives?.longest_gap?.from ? `${R.superlatives.longest_gap.from.slice(5)}→${R.superlatives.longest_gap.to.slice(5)}` : '—' },
              { k: isEn ? 'BUSIEST WEEKDAY' : '最肝星期', v: isEn ? (R.superlatives?.busiest_weekday_en || '—') : (R.superlatives?.busiest_weekday || '—'), sub: isEn ? 'By day of week' : '按星期几汇总' }
            ].map(s => (
              <div key={s.k} className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-4 flex flex-col justify-between">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">{s.k}</div>
                <div className="font-mono text-xl font-bold mt-2">{s.v}</div>
                <div className="font-mono text-[11px] text-[var(--fg-muted)] mt-1">{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 05 · GUESS YOUR STATS QUIZ */}
      {questions.length > 0 && (
        <section id="quiz" className="scroll-mt-24">
          <SectionHeader
            eyebrow={t.sections.quizEyebrow}
            title={t.sections.quizTitle}
            action={
              <Button variant="primary" size="md" onClick={() => setRevealed(true)} disabled={revealed}>
                <HelpCircle className="w-4 h-4" />
                {revealed
                  ? `${isEn ? 'Score' : '得分'}: ${questions.filter(q => answers[q.id] === q.answer).length} / ${questions.length}`
                  : (isEn ? 'Reveal Answers' : '揭晓答案')}
              </Button>
            }
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {questions.map((q, qi) => (
              <div key={q.id} className="bento-card p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="font-mono text-[11px] text-[var(--accent)]">Q{qi + 1}</div>
                  <div className="font-semibold text-sm mt-1">{q.q}</div>
                </div>
                <div className="space-y-2">
                  {q.options.map(opt => {
                    const picked = answers[q.id] === opt;
                    const isRight = revealed && opt === q.answer;
                    const isWrong = revealed && picked && opt !== q.answer;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={revealed}
                        onClick={() => setAnswers(prev => ({ ...prev, [q.id]: opt }))}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border font-mono text-xs transition cursor-pointer ${
                          isRight ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold'
                            : isWrong ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                              : picked ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)] font-semibold'
                                : 'border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--fg-muted)]'
                        }`}
                      >
                        <span className="truncate">{opt}</span>
                        {isRight && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                        {isWrong && <XCircle className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {revealed && <div className="text-xs text-[var(--fg-muted)] border-t border-[var(--border)] pt-3">{q.explain}</div>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 06 · METHOD & AUDIT */}
      <section id="audit" className="scroll-mt-24">
        <SectionHeader
          eyebrow={t.sections.auditEyebrow}
          title={t.sections.auditTitle}
          sub={isEn
            ? 'Every number traces directly back to local ccusage logs with zero cloud uploads.'
            : '这是 AgentReceipt 的底牌：不猜数字、不补零、差额单列、全部可复算。'}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="bento-card p-6 lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
              <span>{isEn ? 'Accounting Rules' : '口径说明'}</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
              <strong className="text-[var(--fg)]">{isEn ? 'Tokens: ' : 'Token 口径：'}</strong>
              {isEn ? (R.audit?.token_rule_en || R.audit?.token_rule) : R.audit?.token_rule}
            </p>
            <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
              <strong className="text-[var(--fg)]">{isEn ? 'Est. API Value: ' : '费用口径：'}</strong>
              {isEn ? (R.audit?.cost_rule_en || R.audit?.cost_rule) : R.audit?.cost_rule}
            </p>
            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              {(R.audit?.checks || []).map((c, i) => (
                <div key={i} className="text-xs text-[var(--fg-muted)]">
                  <strong className="text-[var(--fg)]">{isEn ? (c.label_en || c.label) : c.label}</strong>{' '}
                  {isEn ? (c.value_en || c.value) : c.value}
                </div>
              ))}
            </div>
          </div>

          <div className="bento-card p-6 lg:col-span-7 overflow-x-auto">
            <div className="font-semibold text-sm mb-3">{isEn ? 'Scanned Sources' : '本地来源覆盖表'}</div>
            <table className="w-full text-left font-mono text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--fg-dim)]">
                  <th className="py-2 pr-3">{isEn ? 'Source' : '来源'}</th>
                  <th className="py-2 pr-3">{isEn ? 'Status' : '状态'}</th>
                  <th className="py-2 pr-3 text-right">{isEn ? 'Days' : '活跃日'}</th>
                  <th className="py-2 pr-3 text-right">Tokens</th>
                  <th className="py-2 text-right">{isEn ? 'Est. USD' : '估算费用'}</th>
                </tr>
              </thead>
              <tbody>
                {(R.audit?.sources || []).map((s, i) => (
                  <tr key={s.key + i} className="border-b border-[var(--border)]/60">
                    <td className="py-2.5 pr-3 font-semibold text-[var(--fg)]">{s.name}</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant={s.status === 'counted' ? 'accent' : 'default'}>
                        {s.status === 'counted' ? (isEn ? 'counted' : '已计入') : (isEn ? 'not found' : '未发现')}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3 text-right text-[var(--fg-muted)]">{s.days}</td>
                    <td className="py-2.5 pr-3 text-right text-[var(--fg)]">{s.tokens ? fmtTok(s.tokens, lang) : '—'}</td>
                    <td className="py-2.5 text-right text-[var(--fg-muted)]">{hideUsd ? '••••' : (s.cost ? fmtUsd(s.cost) : '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Behavioral Signal Coverage & Disclosures (v0.3.0 Profile Audit) */}
          {R.profile?.coverage && (
            <div className="bento-card p-6 lg:col-span-12 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm">
                    {isEn ? 'Behavioral Profile Coverage & Disclosures' : '人物画像行为信号覆盖与抽样披露'}
                  </div>
                  <div className="text-xs text-[var(--fg-muted)] mt-0.5">
                    {isEn
                      ? 'Shows which local log streams contributed to the Persona chapter, any sampling budgets, and privacy scrubbing counts.'
                      : '明确披露参与人物画像计算的本地日志来源、抽样上限、降级原因与隐私拦截次数。'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={R.profile.coverage.level === 'rich' ? 'accent' : (R.profile.coverage.level === 'partial' ? 'warm' : 'default')}>
                    {isEn ? `Coverage: ${R.profile.coverage.level}` : `覆盖度：${R.profile.coverage.level === 'rich' ? '完整 (rich)' : (R.profile.coverage.level === 'partial' ? '部分 (partial)' : '仅 Token (tokens_only)')}`}
                  </Badge>
                  {R.profile.coverage.sqlite_available != null && (
                    <Badge variant="default">
                      {R.profile.coverage.sqlite_available
                        ? (isEn ? 'node:sqlite read-only ON' : 'node:sqlite 只读已启用')
                        : (isEn ? 'node:sqlite skipped (<22.12)' : 'node:sqlite 已降级跳过')}
                    </Badge>
                  )}
                  {R.profile.privacy && (R.profile.privacy.redacted_secrets_count > 0 || R.profile.privacy.redacted_paths_count > 0) && (
                    <Badge variant="default">
                      {isEn
                        ? `Scrubbed ${R.profile.privacy.redacted_secrets_count} secrets · ${R.profile.privacy.redacted_paths_count} paths`
                        : `扫描拦截 ${R.profile.privacy.redacted_secrets_count} 处密钥 · ${R.profile.privacy.redacted_paths_count} 处路径`}
                    </Badge>
                  )}
                </div>
              </div>

              {Array.isArray(R.profile.coverage.sources_scanned) && R.profile.coverage.sources_scanned.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[var(--fg-dim)]">
                        <th className="py-2 pr-3">{isEn ? 'Behavioral Source' : '行为日志源'}</th>
                        <th className="py-2 pr-3">{isEn ? 'Status' : '状态'}</th>
                        <th className="py-2 pr-3 text-right">{isEn ? 'Sessions' : '会话数'}</th>
                        <th className="py-2 pr-3 text-right">{isEn ? 'Prompts (Sampled/Total)' : '消息 (抽样/总数)'}</th>
                        <th className="py-2">{isEn ? 'Notes' : '说明'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {R.profile.coverage.sources_scanned.map((s, i) => (
                        <tr key={s.key + i} className="border-b border-[var(--border)]/60">
                          <td className="py-2.5 pr-3 font-semibold text-[var(--fg)] whitespace-nowrap">{s.name}</td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <Badge variant={s.status === 'scanned' ? 'accent' : (s.status === 'sampled' ? 'warm' : 'default')}>
                              {s.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-3 text-right text-[var(--fg-muted)]">{s.sessions_scanned ? fmtInt(s.sessions_scanned) : '—'}</td>
                          <td className="py-2.5 pr-3 text-right text-[var(--fg-muted)] whitespace-nowrap">
                            {s.messages_total ? `${fmtInt(s.messages_sampled)} / ${fmtInt(s.messages_total)}` : '—'}
                          </td>
                          <td className="py-2.5 text-[var(--fg-muted)] font-sans text-xs">
                            {redactText(isEn ? (s.note_en || s.note) : (s.note || s.note_en), { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels }) || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {((isEn ? R.profile.coverage.disclosures_en : R.profile.coverage.disclosures) || []).length > 0 && (
                <ul className="space-y-1.5 pt-2 border-t border-[var(--border)] text-xs text-[var(--fg-muted)]">
                  {(isEn ? R.profile.coverage.disclosures_en : R.profile.coverage.disclosures).map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-1.5 shrink-0" />
                      <span>{redactText(line, { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
