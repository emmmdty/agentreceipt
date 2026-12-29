import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as ReTooltip, Cell
} from 'recharts';
import {
  Sparkles, Clock, Moon, Sun, MessageSquare, Wrench, Terminal, Brain, Compass,
  FolderLock, Award, Mail, ChevronDown, ChevronUp, Shuffle, ShieldAlert,
  GitBranch, Quote, Layers, ArrowRight, EyeOff, Eye, Flame
} from 'lucide-react';
import { Badge, Button, SectionHeader, Switch } from '@/components/ui/primitives.jsx';
import { fmtInt, fmtTok, fmtDuration, redactText } from '@/lib/utils.js';

const SIGNAL_META = {
  directive: { zh: '直接指令', en: 'Directives', color: '#059669' },
  verification: { zh: '测试与验收', en: 'Verification / QA', color: '#10b981' },
  correction: { zh: '纠偏重做', en: 'Corrections', color: '#f59e0b' },
  polite: { zh: '礼貌措辞', en: 'Polite Markers', color: '#3b82f6' },
  delegation: { zh: '并行派单', en: 'Delegation', color: '#8b5cf6' },
  urgency: { zh: '加速催促', en: 'Urgency', color: '#ea580c' },
  frustration: { zh: '情绪波动', en: 'Friction', color: '#ef4444' }
};

const TIER_STYLES = {
  legendary: 'border-amber-500/45 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  epic: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  rare: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  common: 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg-muted)]'
};

const TIER_LABELS = {
  legendary: { zh: '传奇', en: 'LEGENDARY' },
  epic: { zh: '史诗', en: 'EPIC' },
  rare: { zh: '稀有', en: 'RARE' },
  common: { zh: '达成', en: 'UNLOCKED' }
};

const TOOL_CAT_COLORS = {
  shell: '#059669',
  read_search: '#3b82f6',
  edit_write: '#ea580c',
  delegation: '#8b5cf6',
  planning: '#06b6d4',
  web_mcp: '#ec4899',
  other: '#64748b'
};

const LANG_COLORS = ['#059669', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

const REASONING_COLORS = {
  ultra: '#7c3aed',
  max: '#6366f1',
  xhigh: '#059669',
  high: '#10b981',
  medium: '#f59e0b',
  low: '#94a3b8'
};

function WeekdayHourMatrix({ matrix, lang, darkMode }) {
  const isEn = lang === 'en';
  const [hovered, setHovered] = useState(null);
  const days = isEn
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    : ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  const maxVal = useMemo(() => {
    let m = 0;
    for (const row of matrix) {
      for (const v of row) if (v > m) m = v;
    }
    return Math.max(1, m);
  }, [matrix]);

  const palette = darkMode
    ? ['#161c24', '#064e3b', '#047857', '#10b981', '#34d399']
    : ['#ece9e0', '#a7f3d0', '#34d399', '#059669', '#065f46'];

  const cellColor = v => {
    if (!v) return palette[0];
    const ratio = v / maxVal;
    if (ratio >= 0.75) return palette[4];
    if (ratio >= 0.48) return palette[3];
    if (ratio >= 0.22) return palette[2];
    return palette[1];
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[var(--fg)]">
          {isEn ? '7×24 Weekday × Hour Matrix' : '7×24 星期 × 小时活跃矩阵'}
        </div>
        <div className="font-mono text-[11px] text-[var(--fg-muted)] min-h-[16px]">
          {hovered
            ? `${days[hovered.d]} ${String(hovered.h).padStart(2, '0')}:00 · ${fmtInt(hovered.v)} ${isEn ? 'events' : '条事件'}`
            : (isEn ? 'Hover cells to inspect weekday/hour intensity' : '悬停网格查看具体时段活跃事件数')}
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[520px] space-y-1">
          <div className="grid grid-cols-[40px_repeat(24,minmax(0,1fr))] gap-1 items-center">
            <div />
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="font-mono text-[9px] text-center text-[var(--fg-dim)]">
                {h % 3 === 0 ? String(h).padStart(2, '0') : ''}
              </div>
            ))}
          </div>
          {matrix.map((row, d) => (
            <div key={d} className="grid grid-cols-[40px_repeat(24,minmax(0,1fr))] gap-1 items-center">
              <div className="font-mono text-[10px] text-[var(--fg-dim)] pr-1 text-right">{days[d]}</div>
              {row.map((v, h) => (
                <button
                  key={h}
                  type="button"
                  aria-label={`${days[d]} ${String(h).padStart(2, '0')}:00 — ${v}`}
                  onMouseEnter={() => setHovered({ d, h, v })}
                  onFocus={() => setHovered({ d, h, v })}
                  onMouseLeave={() => setHovered(null)}
                  onBlur={() => setHovered(null)}
                  style={{ backgroundColor: cellColor(v) }}
                  className="aspect-square w-full rounded-[3px] transition-transform hover:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 font-mono text-[10px] text-[var(--fg-dim)]">
        <span>{isEn ? 'Less' : '少'}</span>
        {palette.map((c, idx) => (
          <span key={idx} className="w-2.5 h-2.5 rounded-[2px] inline-block" style={{ backgroundColor: c }} />
        ))}
        <span>{isEn ? 'More' : '多'}</span>
      </div>
    </div>
  );
}

export function PersonaSection({
  report: R,
  lang,
  darkMode,
  hideUsd,
  hideModels,
  hidePersonal,
  setHidePersonal,
  onOpenPersonaCard,
  t
}) {
  const profile = R?.profile;
  if (!profile) return null;

  const isEn = lang === 'en';
  const P = R.persona || {};
  const cov = profile.coverage || {};
  const caps = cov.capabilities || {};
  const rhythm = profile.rhythm || {};
  const collab = profile.collaboration || {};
  const focus = profile.focus || {};
  const narr = profile.narrative || {};
  const isTokensOnly = P.basis === 'tokens_only' || cov.level === 'tokens_only';

  const redactOpts = useMemo(
    () => ({ hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels }),
    [hideUsd, hideModels, R.models, lang]
  );
  const clean = s => redactText(s, redactOpts);

  const [roastIdx, setRoastIdx] = useState(0);
  const [showAllRoasts, setShowAllRoasts] = useState(false);
  const [letterOpen, setLetterOpen] = useState(true);

  const roastsRaw = (isEn ? narr.roasts?.en : narr.roasts?.zh) || [];
  const roasts = roastsRaw.map(clean).filter(Boolean);
  const safeRoastIdx = roasts.length ? (roastIdx % roasts.length) : 0;

  const confidenceLabel = P.confidence === 'high'
    ? (isEn ? 'High Confidence' : '高置信度')
    : P.confidence === 'medium'
      ? (isEn ? 'Medium Confidence' : '中等置信度')
      : (isEn ? 'Basic (Tokens Only)' : '基础画像');

  const basisLabel = P.basis === 'full_signals'
    ? (isEn ? 'Full Local Signals' : '全量本地信号')
    : P.basis === 'partial_signals'
      ? (isEn ? 'Partial Local Signals' : '部分本地信号')
      : (isEn ? 'Tokens-Only Fallback' : '仅 Token 降级');

  const hourlyChartData = useMemo(() => {
    if (!Array.isArray(rhythm.hourly) || rhythm.hourly.length !== 24) return [];
    return rhythm.hourly.map((count, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}`,
      count,
      isPeak: rhythm.peak_hour === hour,
      isLate: hour >= 0 && hour <= 4
    }));
  }, [rhythm.hourly, rhythm.peak_hour]);

  const signalRows = useMemo(() => {
    if (!collab.signals) return [];
    return Object.entries(SIGNAL_META)
      .map(([k, meta]) => {
        const v = collab.signals[k];
        if (!v) return null;
        return { key: k, ...meta, count: v.count, rate: v.rate };
      })
      .filter(Boolean)
      .sort((a, b) => b.rate - a.rate);
  }, [collab.signals]);

  const hasCollabContent = Boolean(
    caps.chat_style || caps.tool_calls || caps.subagents || caps.slash_commands ||
    caps.reasoning_effort || (collab.agent_migrations && collab.agent_migrations.length > 0) ||
    (collab.quotes && collab.quotes.length > 0)
  );
  const hasFocusContent = Boolean(
    caps.domains_keywords || (focus.languages && focus.languages.length > 0) || caps.projects
  );
  const hasNarrativeContent = Boolean(
    (narr.monthly_highlights && narr.monthly_highlights.length > 0) ||
    (narr.achievements && narr.achievements.length > 0) ||
    roasts.length > 0 ||
    narr.ai_letter
  );

  const maxKwCount = Math.max(1, ...(focus.keywords || []).map(k => k.count || 0));
  const agentColorMap = useMemo(() => new Map((R.agents || []).map(a => [a.key, a.color])), [R.agents]);
  const agentNameMap = useMemo(() => new Map((R.agents || []).map(a => [a.key, a.short || a.name])), [R.agents]);

  const hasPersonalFields = Boolean(
    (focus.projects || []).some(p => p.name) || (collab.quotes && collab.quotes.length > 0)
  );

  return (
    <section id="persona" className="scroll-mt-24 space-y-8">
      <SectionHeader
        eyebrow={t.sections.personaEyebrow}
        title={t.sections.personaTitle}
        sub={isEn
          ? 'Every trait, rhythm metric, and narrative line is computed deterministically from your local read-only logs — zero external LLMs, zero fabrication.'
          : '每一条人设标签、作息节奏与年度叙事，均由本机只读日志确定性算出——零外调大模型、零编造、每条可追溯。'}
        action={
          <div className="flex flex-wrap items-center gap-3">
            {hasPersonalFields && (
              <Switch
                id="sw-persona-hide-personal"
                checked={hidePersonal}
                onChange={setHidePersonal}
                label={t.studio.hidePersonal}
              />
            )}
            <Button variant="primary" size="md" onClick={onOpenPersonaCard}>
              <Sparkles className="w-4 h-4" />
              {isEn ? 'Persona Share Card' : '生成人物分享卡'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        }
      />

      {/* A. HERO ARCHETYPE POSTER CARD */}
      <div className="bento-card relative overflow-hidden p-6 sm:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)' }}
        />

        {isTokensOnly && (
          <div className="mb-6 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">
                {isEn ? 'Tokens-Only Fallback Profile' : '仅 Token 降级画像模式'}
              </div>
              <div className="opacity-90 leading-relaxed">
                {isEn
                  ? 'No local prompt/event logs were scanned (or --no-profile was enabled). Modules requiring transcript or tool logs are intentionally hidden — zero data fabricated.'
                  : '当前未解析本机对话/事件日志（或开启了 --no-profile）。需要对话正文或工具日志的模块已自动隐藏，绝不编造缺失维度。'}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start relative">
          {/* Left: Poster Identity + Evidence Chain */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {(isEn ? P.badge_en : P.badge) && (
                <Badge variant="accent">
                  <Sparkles className="w-3 h-3" />
                  {isEn ? P.badge_en : P.badge}
                </Badge>
              )}
              <Badge variant="default">{confidenceLabel}</Badge>
              <Badge variant={isTokensOnly ? 'warm' : 'default'}>{basisLabel}</Badge>
            </div>

            <div>
              <h3 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--fg)] leading-[1.08]">
                {isEn ? (P.en || P.name) : P.name}
              </h3>
              {!isEn && P.en && (
                <div className="font-mono text-xs sm:text-sm tracking-[0.2em] uppercase text-[var(--accent)] mt-2 font-semibold">
                  {P.en}
                </div>
              )}
              <p className="mt-4 text-base sm:text-lg text-[var(--fg-muted)] leading-relaxed font-medium">
                “{clean(isEn ? (P.tagline_en || P.tagline) : P.tagline)}”
              </p>
            </div>

            {P.secondary && (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] px-4 py-2.5 text-xs">
                <span className="font-mono uppercase tracking-wider text-[var(--fg-dim)]">
                  {isEn ? 'Secondary' : '次原型'}
                </span>
                <strong className="text-[var(--fg)]">
                  {isEn ? (P.secondary.en || P.secondary.name) : P.secondary.name}
                </strong>
                <span className="text-[var(--fg-muted)]">
                  · {clean(isEn ? P.secondary.reason_en : P.secondary.reason)}
                </span>
              </div>
            )}

            {/* Evidence Chain */}
            {Array.isArray(P.evidence) && P.evidence.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--fg-dim)]">
                  {isEn ? 'VERIFIED EVIDENCE CHAIN' : '可核验证据链'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {P.evidence.slice(0, 5).map((ev, idx, arr) => (
                    <div
                      key={ev.key}
                      className={`rounded-2xl bg-[var(--bg-subtle)]/90 border border-[var(--border)] p-3.5 flex flex-col justify-between gap-1 ${arr.length % 2 === 1 && idx === arr.length - 1 ? 'sm:col-span-2' : ''}`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--fg-dim)]">
                          {isEn ? ev.label_en : ev.label}
                        </span>
                        <span className="font-mono text-lg font-extrabold text-[var(--accent)] whitespace-nowrap">
                          {clean(ev.value)}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--fg-muted)] leading-snug">
                        {clean(isEn ? ev.detail_en : ev.detail)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Candidate Archetype Scores */}
          <div className="lg:col-span-5 rounded-2xl bg-[var(--bg-subtle)]/80 border border-[var(--border)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-dim)]">
                {isEn ? 'ARCHETYPE MATCH SCORES' : '候选原型匹配得分'}
              </span>
              <span className="font-mono text-[11px] text-[var(--fg-dim)]">0 – 100</span>
            </div>

            {Array.isArray(P.scores) && P.scores.length > 0 ? (
              <div className="space-y-3.5">
                {P.scores.slice(0, 5).map((sc, idx) => (
                  <div key={sc.id + idx} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className={`font-bold truncate ${idx === 0 ? 'text-[var(--fg)]' : 'text-[var(--fg-muted)]'}`}>
                        <span className="font-mono text-[var(--fg-dim)] mr-1.5">0{idx + 1}</span>
                        {isEn ? (sc.en || sc.name) : sc.name}
                      </span>
                      <span className={`font-mono font-bold shrink-0 ${idx === 0 ? 'text-[var(--accent)]' : 'text-[var(--fg-muted)]'}`}>
                        {Math.round(sc.score)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--card)] border border-[var(--border)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(6, Math.min(100, sc.score))}%`,
                          background: idx === 0 ? 'var(--accent)' : (idx === 1 ? 'var(--warm)' : 'var(--fg-dim)')
                        }}
                      />
                    </div>
                    <div className="text-[11px] text-[var(--fg-dim)] leading-snug">
                      {clean(isEn ? sc.matched_rule_en : sc.matched_rule)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-[var(--fg-muted)]">
                {isEn ? 'Derived directly from token & cadence summary.' : '基于当前周期的 token 与活跃日形态得出。'}
              </div>
            )}

            {/* Quick trait chips */}
            {(isEn ? P.traits_en : P.traits)?.length > 0 && (
              <div className="pt-3 border-t border-[var(--border)] space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
                  {isEn ? 'KEY SIGNATURES' : '核心特征'}
                </div>
                <ul className="space-y-1 text-xs text-[var(--fg-muted)]">
                  {(isEn ? P.traits_en : P.traits).slice(0, 4).map((tr, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-1.5 shrink-0" />
                      <span>{clean(tr)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* B. WORK RHYTHM */}
      <div className="bento-card p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)] font-semibold">
              <Clock className="w-3.5 h-3.5" />
              <span>{isEn ? 'WORK RHYTHM & CADENCE' : '工作节奏与作息指纹'}</span>
            </div>
            <h3 className="text-xl font-bold text-[var(--fg)]">
              {rhythm.chronotype_label
                ? (isEn ? rhythm.chronotype_label_en : rhythm.chronotype_label)
                : (isEn ? 'Cadence & Multi-Agent Rhythm' : '活跃节奏与多工位协同')}
            </h3>
          </div>
          {rhythm.peak_window_label && (
            <Badge variant="accent">
              {rhythm.peak_hour != null && `${String(rhythm.peak_hour).padStart(2, '0')}:00 · `}
              {isEn ? rhythm.peak_window_label_en : rhythm.peak_window_label}
            </Badge>
          )}
        </div>

        {/* Rhythm KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {caps.hourly_rhythm && (
            <>
              <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)] flex items-center gap-1">
                  <Flame className="w-3 h-3 text-[var(--accent)]" /> {isEn ? 'Peak Hour' : '峰值时段'}
                </div>
                <div className="font-mono text-2xl font-extrabold mt-1">
                  {rhythm.peak_hour != null ? `${String(rhythm.peak_hour).padStart(2, '0')}:00` : '—'}
                </div>
                <div className="text-[11px] text-[var(--fg-muted)] truncate mt-0.5">
                  {isEn ? (rhythm.peak_window_label_en || '—') : (rhythm.peak_window_label || '—')}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)] flex items-center gap-1">
                  <Moon className="w-3 h-3 text-indigo-500" /> {isEn ? 'Late Night' : '深夜 00–04'}
                </div>
                <div className="font-mono text-2xl font-extrabold mt-1">
                  {rhythm.late_night_share != null ? `${rhythm.late_night_share}%` : '—'}
                </div>
                <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                  {rhythm.latest_night
                    ? (isEn ? `Latest ${rhythm.latest_night}` : `最晚 ${rhythm.latest_night}`)
                    : (isEn ? '00:00–04:59' : '凌晨事件占比')}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)] flex items-center gap-1">
                  <Sun className="w-3 h-3 text-amber-500" /> {isEn ? 'Early AM' : '清晨 05–08'}
                </div>
                <div className="font-mono text-2xl font-extrabold mt-1">
                  {rhythm.early_morning_share != null ? `${rhythm.early_morning_share}%` : '—'}
                </div>
                <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                  {isEn ? '05:00–08:59 share' : '早起开工占比'}
                </div>
              </div>
            </>
          )}

          <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
              {isEn ? 'Weekend Share' : '周末占比'}
            </div>
            <div className="font-mono text-2xl font-extrabold mt-1">
              {rhythm.weekend_share != null ? `${rhythm.weekend_share}%` : '—'}
            </div>
            <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
              {rhythm.weekend_basis === 'events'
                ? (isEn ? 'By timestamped events' : '按时间戳事件统计')
                : (isEn ? 'By daily tokens' : '按日 Token 统计')}
            </div>
          </div>

          {caps.session_duration && (
            <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
                {isEn ? 'Longest Session' : '最长单会话'}
              </div>
              <div className="font-mono text-2xl font-extrabold mt-1">
                {fmtDuration(rhythm.longest_session_min, lang)}
              </div>
              <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                {isEn
                  ? `Med ${fmtDuration(rhythm.median_session_min, 'en')}${rhythm.long_session_count != null ? ` · ${rhythm.long_session_count} ≥1h` : ''}`
                  : `中位 ${fmtDuration(rhythm.median_session_min, 'zh')}${rhythm.long_session_count != null ? ` · ≥1h ${rhythm.long_session_count}次` : ''}`}
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
              {isEn ? 'Multi-Agent Days' : '并行 Agent 天数'}
            </div>
            <div className="font-mono text-2xl font-extrabold mt-1">
              {rhythm.parallel_agent_days}{isEn ? 'd' : '天'}
            </div>
            <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
              {rhythm.parallel_agent_share}% · {isEn ? `max ${rhythm.max_agents_same_day}/day` : `单日最高 ${rhythm.max_agents_same_day} 个`}
            </div>
          </div>

          {(!caps.hourly_rhythm || !caps.session_duration) && (
            <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
                {isEn ? 'Streaks & Comebacks' : '连击与回归'}
              </div>
              <div className="font-mono text-2xl font-extrabold mt-1">
                {rhythm.active_streaks?.best_days || 0}{isEn ? 'd' : '天'}
              </div>
              <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                {isEn
                  ? `Gap ${rhythm.active_streaks?.longest_gap_days || 0}d · ${rhythm.active_streaks?.comeback_count || 0} comebacks`
                  : `最长断档 ${rhythm.active_streaks?.longest_gap_days || 0}天 · 回归 ${rhythm.active_streaks?.comeback_count || 0}次`}
              </div>
            </div>
          )}
        </div>

        {/* Streak/Gap footnote when all 6 KPIs above are filled */}
        {caps.hourly_rhythm && caps.session_duration && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs text-[var(--fg-muted)]">
            <span>{isEn ? `Best streak: ${rhythm.active_streaks?.best_days || 0}d` : `最长连击：${rhythm.active_streaks?.best_days || 0} 天`}</span>
            <span>{isEn ? `Current streak: ${rhythm.active_streaks?.current_days || 0}d` : `当前连击：${rhythm.active_streaks?.current_days || 0} 天`}</span>
            <span>{isEn ? `Longest gap: ${rhythm.active_streaks?.longest_gap_days || 0}d` : `最长中断：${rhythm.active_streaks?.longest_gap_days || 0} 天`}</span>
            <span>{isEn ? `Comebacks (≥5d gap): ${rhythm.active_streaks?.comeback_count || 0}` : `中断 ≥5 天后回归：${rhythm.active_streaks?.comeback_count || 0} 次`}</span>
          </div>
        )}

        {/* 24h Bar Chart + 7x24 Matrix */}
        {caps.hourly_rhythm && hourlyChartData.length === 24 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            <div className={rhythm.weekday_hourly ? 'lg:col-span-6 space-y-2' : 'lg:col-span-12 space-y-2'}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--fg)]">
                  {isEn ? '24-Hour Activity Profile' : '24 小时活跃分布'}
                </span>
                <span className="font-mono text-[11px] text-[var(--fg-dim)]">
                  {isEn ? 'Local timezone · Emerald = Peak' : '本地时区 · 高亮为峰值小时'}
                </span>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyChartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                    <XAxis dataKey="label" interval={2} tick={{ fill: 'var(--fg-dim)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--fg-dim)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <ReTooltip
                      contentStyle={{
                        background: 'var(--card)',
                        border: '1px solid var(--border)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: 'var(--fg)'
                      }}
                      labelFormatter={lbl => `${lbl}:00 – ${lbl}:59`}
                      formatter={v => [fmtInt(v), isEn ? 'Events' : '事件数']}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {hourlyChartData.map(entry => (
                        <Cell
                          key={entry.hour}
                          fill={entry.isPeak ? (darkMode ? '#34d399' : '#059669') : (entry.isLate ? '#6366f1' : (darkMode ? '#334155' : '#94a3b8'))}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {rhythm.weekday_hourly && (
              <div className="lg:col-span-6">
                <WeekdayHourMatrix matrix={rhythm.weekday_hourly} lang={lang} darkMode={darkMode} />
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--fg-muted)]">
            {isEn
              ? 'Hourly timestamps were not available from scanned local logs; showing daily cadence and multi-agent metrics only.'
              : '本次扫描未获取到小时级事件时间戳，仅展示基于日历与多 Agent 日表的节奏指标。'}
          </div>
        )}
      </div>

      {/* C. COLLABORATION FINGERPRINT */}
      {hasCollabContent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Prompt Style & Behavioral Signals */}
          {caps.chat_style && (
            <div className={`bento-card p-6 space-y-5 ${(caps.tool_calls || caps.subagents || caps.slash_commands || caps.reasoning_effort) ? 'lg:col-span-6' : 'lg:col-span-12'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <MessageSquare className="w-4 h-4 text-[var(--accent)]" />
                  <span>{isEn ? 'Prompt & Collaboration Fingerprint' : '协作沟通指纹'}</span>
                </div>
                <Badge variant="default">
                  {isEn
                    ? `Sample ${fmtInt(collab.messages_analyzed)} / ${fmtInt(collab.messages_total)}`
                    : `抽样 ${fmtInt(collab.messages_analyzed)} / ${fmtInt(collab.messages_total)} 条`}
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { k: isEn ? 'Avg / Median' : '均值 / 中位字数', v: `${fmtInt(collab.avg_chars)} / ${fmtInt(collab.median_chars)}` },
                  { k: isEn ? 'Short ≤24c' : '短指令 ≤24字', v: `${collab.short_command_share ?? 0}%` },
                  { k: isEn ? 'Long ≥300c' : '长文 Spec', v: `${collab.long_spec_share ?? 0}%` },
                  { k: isEn ? 'Questions' : '提问占比', v: `${collab.question_share ?? 0}%` }
                ].map(m => (
                  <div key={m.k} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)] truncate">{m.k}</div>
                    <div className="font-mono text-base font-bold mt-1 whitespace-nowrap">{m.v}</div>
                  </div>
                ))}
              </div>

              {collab.style_tags?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {collab.style_tags.map(tag => (
                    <div
                      key={tag.id}
                      className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 px-3 py-1.5"
                    >
                      <div className="text-xs font-bold text-[var(--accent)]">
                        {isEn ? tag.label_en : tag.label}
                      </div>
                      <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                        {clean(isEn ? tag.evidence_en : tag.evidence)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {signalRows.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
                    {isEn ? 'BEHAVIORAL SIGNALS (% OF ANALYZED PROMPTS)' : '协作行为信号（占分析样本比例及条数）'}
                  </div>
                  {signalRows.map(sig => (
                    <div key={sig.key} className="space-y-1">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-[var(--fg)] font-semibold">{isEn ? sig.en : sig.zh}</span>
                        <span className="text-[var(--fg-muted)]">
                          <strong className="text-[var(--fg)]">{sig.rate}%</strong> · {fmtInt(sig.count)} {isEn ? 'msgs' : '条'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(3, Math.min(100, sig.rate * 3.2))}%`, backgroundColor: sig.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Quotes (Privacy-gated!) */}
              {collab.quotes?.length > 0 && (
                <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)] flex items-center gap-1.5">
                      <Quote className="w-3 h-3" />
                      {isEn ? 'SCRUBBED SHORT QUOTES' : '脱敏短引语'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHidePersonal(!hidePersonal)}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      {hidePersonal ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {hidePersonal ? (isEn ? 'Reveal' : '显示') : (isEn ? 'Hide' : '隐藏')}
                    </button>
                  </div>
                  {hidePersonal ? (
                    <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] px-3.5 py-2.5 text-xs text-[var(--fg-muted)]">
                      {isEn
                        ? `${collab.quotes.length} scrubbed prompt snippet(s) hidden by "Hide Personal".`
                        : `已按「隐藏项目与引语」默认隐藏 ${collab.quotes.length} 条脱敏短引语。`}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {collab.quotes.map((q, i) => {
                        const sourceLabels = {
                          claude: 'Claude Code',
                          codex: 'Codex',
                          opencode: 'OpenCode',
                          antigravity: 'Antigravity',
                          dsh: 'DeepSeek Harness',
                          multi: isEn ? 'Multi-agent' : '多 Agent'
                        };
                        const srcLabel = q.source ? (sourceLabels[q.source] || q.source) : '';
                        const metaParts = [
                          srcLabel,
                          q.count > 0 ? (isEn ? `${q.count}×` : `出现 ${q.count} 次`) : '',
                          q.chars > 0 ? `${q.chars} ${isEn ? 'chars' : '字'}` : ''
                        ].filter(Boolean);
                        return (
                          <blockquote
                            key={i}
                            className="rounded-xl bg-[var(--bg-subtle)] border-l-2 border-[var(--accent)] px-3.5 py-2 text-xs text-[var(--fg)]"
                          >
                            <div>“{clean(q.text)}”</div>
                            {metaParts.length > 0 && (
                              <div className="font-mono text-[10px] text-[var(--fg-dim)] mt-1">
                                {metaParts.join(' · ')}
                              </div>
                            )}
                          </blockquote>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Tooling, Subagents, Slash Commands, Reasoning Effort & Migrations */}
          {(caps.tool_calls || caps.subagents || caps.slash_commands || caps.reasoning_effort || collab.agent_migrations?.length > 0) && (
            <div className={`bento-card p-6 space-y-5 ${caps.chat_style ? 'lg:col-span-6' : 'lg:col-span-12'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Wrench className="w-4 h-4 text-[var(--accent)]" />
                  <span>{isEn ? 'Tools, Subagents & Reasoning' : '工具流、子代理与推理档位'}</span>
                </div>
                {collab.tool_calls_total != null && (
                  <Badge variant="accent">
                    {fmtInt(collab.tool_calls_total)} {isEn ? 'tool calls' : '次工具调用'}
                  </Badge>
                )}
              </div>

              {/* Tool Categories */}
              {caps.tool_calls && collab.tool_categories?.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
                    <span>{isEn ? 'TOOL CATEGORIES' : '工具分类占比'}</span>
                    {collab.tool_sessions_scanned != null && (
                      <span>
                        {isEn
                          ? `${fmtInt(collab.tool_sessions_scanned)} tool sessions`
                          : `${fmtInt(collab.tool_sessions_scanned)} 个工具会话`}
                      </span>
                    )}
                  </div>
                  <div className="flex h-3 rounded-full overflow-hidden gap-0.5 bg-[var(--bg-subtle)]">
                    {collab.tool_categories.map(cat => (
                      <div
                        key={cat.key}
                        style={{ width: `${Math.max(2, cat.share)}%`, backgroundColor: TOOL_CAT_COLORS[cat.key] || '#64748b' }}
                        title={`${isEn ? cat.label_en : cat.label}: ${cat.share}%`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {collab.tool_categories.map(cat => (
                      <span key={cat.key} className="inline-flex items-center gap-1.5 text-[var(--fg-muted)]">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: TOOL_CAT_COLORS[cat.key] || '#64748b' }} />
                        <span className="text-[var(--fg)] font-medium">{isEn ? cat.label_en : cat.label}</span>
                        <span className="font-mono text-[11px]">{cat.share}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Top Tools */}
              {caps.tool_calls && collab.top_tools?.length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
                    {isEn ? 'TOP VERIFIED TOOLS' : '高频工具（安全白名单）'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {collab.top_tools.slice(0, 8).map(tool => (
                      <span
                        key={tool.name}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1 font-mono text-xs"
                      >
                        <Terminal className="w-3 h-3 text-[var(--accent)]" />
                        <span className="font-semibold text-[var(--fg)]">{tool.name}</span>
                        <span className="text-[var(--fg-dim)]">{fmtInt(tool.count)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Subagents + Slash Commands */}
              {(caps.subagents || caps.slash_commands) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {caps.subagents && (
                    <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)] flex items-center gap-1">
                        <Layers className="w-3 h-3 text-[var(--accent)]" /> {isEn ? 'Subagents Dispatched' : '子代理 / 支线会话'}
                      </div>
                      <div className="font-mono text-2xl font-extrabold mt-1">
                        {fmtInt(collab.subagents_total)}
                      </div>
                      <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                        {isEn ? 'Deduplicated across logs' : '跨日志去重后统计'}
                      </div>
                    </div>
                  )}
                  {caps.slash_commands && (
                    <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3.5">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
                        {isEn ? 'Slash Commands' : 'Slash 命令'} ({fmtInt(collab.slash_commands_total)})
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {(collab.top_slash_commands || []).slice(0, 6).map(sc => (
                          <span key={sc.command} className="rounded-md bg-[var(--card)] border border-[var(--border)] px-2 py-0.5 font-mono text-[11px]">
                            {sc.command} <span className="text-[var(--fg-dim)]">{sc.count}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Reasoning Effort */}
              {caps.reasoning_effort && collab.reasoning_effort && (
                <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <Brain className="w-3.5 h-3.5 text-[var(--accent)]" />
                      {isEn ? 'Reasoning Effort' : '推理强度分布'}
                    </span>
                    <span className="font-mono text-xs text-[var(--accent)] font-bold">
                      {isEn
                        ? `${collab.reasoning_effort.high_share}% high+ (${fmtInt(collab.reasoning_effort.total)} threads)`
                        : `高推理占比 ${collab.reasoning_effort.high_share}%（${fmtInt(collab.reasoning_effort.total)} 线程）`}
                    </span>
                  </div>
                  <div className="flex h-2.5 rounded-full overflow-hidden gap-0.5 bg-[var(--card)]">
                    {collab.reasoning_effort.distribution.map(d => (
                      <div
                        key={d.level}
                        style={{ width: `${Math.max(3, d.share)}%`, backgroundColor: REASONING_COLORS[d.level] || '#64748b' }}
                        title={`${d.level}: ${d.count} (${d.share}%)`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-3 font-mono text-[11px] text-[var(--fg-muted)]">
                    {collab.reasoning_effort.distribution.map(d => (
                      <span key={d.level} className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: REASONING_COLORS[d.level] || '#64748b' }} />
                        <span>{d.level}</span>
                        <strong className="text-[var(--fg)]">{d.share}%</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Agent Migrations */}
              {collab.agent_migrations?.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)] flex items-center gap-1.5">
                    <GitBranch className="w-3 h-3" />
                    {isEn ? 'AGENT MIGRATIONS & ARRIVALS' : 'Agent 工位迁移与入场'}
                  </div>
                  <div className="space-y-1.5">
                    {collab.agent_migrations.slice(0, 6).map((m, i) => (
                      <div key={m.month + m.to + i} className="flex items-start gap-2.5 text-xs">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border)] text-[var(--fg-dim)] shrink-0">
                          {m.month}
                        </span>
                        <span className="text-[var(--fg-muted)] leading-snug pt-0.5">
                          {clean(isEn ? m.summary_en : m.summary)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* D. FOCUS & DOMAINS */}
      {hasFocusContent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Keywords & Domains */}
          {(focus.keywords?.length > 0 || focus.domains?.length > 0) && (
            <div className={`bento-card p-6 space-y-5 ${(focus.languages?.length > 0 || caps.projects) ? 'lg:col-span-6' : 'lg:col-span-12'}`}>
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Compass className="w-4 h-4 text-[var(--accent)]" />
                <span>{isEn ? 'Annual Keywords & Focus Domains' : '年度关键词与关注领域'}</span>
              </div>

              {focus.keywords?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {focus.keywords.slice(0, 14).map((kw, idx) => {
                    const weight = kw.count / maxKwCount;
                    const sizeCls = weight >= 0.75
                      ? 'text-base px-3.5 py-1.5 font-extrabold border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                      : weight >= 0.45
                        ? 'text-sm px-3 py-1 font-bold border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--fg)]'
                        : 'text-xs px-2.5 py-1 font-medium border-[var(--border)] bg-[var(--card)] text-[var(--fg-muted)]';
                    return (
                      <span
                        key={kw.term + idx}
                        className={`inline-flex items-baseline gap-1.5 rounded-full border ${sizeCls}`}
                      >
                        <span>{clean(kw.term)}</span>
                        <span className="font-mono text-[10px] opacity-70">{fmtInt(kw.count)}</span>
                      </span>
                    );
                  })}
                </div>
              )}

              {focus.domains?.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">
                    {isEn ? 'DOMAIN DISTRIBUTION' : '领域信号分布'}
                  </div>
                  {focus.domains.slice(0, 6).map(d => (
                    <div key={d.key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-[var(--fg)]">{isEn ? d.label_en : d.label}</span>
                        <span className="font-mono text-[var(--fg-muted)]">{d.share}% · {fmtInt(d.signals)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.max(4, d.share)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Languages & Projects */}
          {(focus.languages?.length > 0 || caps.projects) && (
            <div className={`bento-card p-6 space-y-5 ${(focus.keywords?.length > 0 || focus.domains?.length > 0) ? 'lg:col-span-6' : 'lg:col-span-12'}`}>
              {focus.languages?.length > 0 && (
                <div className="space-y-3">
                  <div className="font-semibold text-sm">
                    {isEn ? 'Language Preferences' : '高频语言偏好'}
                  </div>
                  <div className="flex h-3 rounded-full overflow-hidden gap-0.5 bg-[var(--bg-subtle)]">
                    {focus.languages.slice(0, 6).map((l, idx) => (
                      <div
                        key={l.name}
                        style={{ width: `${Math.max(3, l.share)}%`, backgroundColor: LANG_COLORS[idx % LANG_COLORS.length] }}
                        title={`${l.name}: ${l.share}%`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {focus.languages.slice(0, 6).map((l, idx) => (
                      <span key={l.name} className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: LANG_COLORS[idx % LANG_COLORS.length] }} />
                        <span className="font-semibold text-[var(--fg)]">{l.name}</span>
                        <span className="font-mono text-[var(--fg-muted)]">{l.share}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {caps.projects && focus.projects?.length > 0 && (
                <div className={`space-y-3 ${focus.languages?.length > 0 ? 'pt-4 border-t border-[var(--border)]' : ''}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm flex items-center gap-1.5">
                      <FolderLock className="w-4 h-4 text-[var(--accent)]" />
                      {isEn ? 'Workspaces & Projects' : '项目工作区分布'}
                    </span>
                    <Badge variant="default">
                      {focus.projects_count != null
                        ? (isEn ? `${focus.projects_count} workspaces` : `${focus.projects_count} 个工作区`)
                        : `${focus.projects.length}`}
                      {' · '}
                      {(hidePersonal || profile.privacy?.projects_mode === 'anonymized')
                        ? (isEn ? 'Anonymized' : '已匿名')
                        : (isEn ? 'Sanitized names' : '脱敏短名')}
                    </Badge>
                  </div>
                  <div className="space-y-2.5">
                    {focus.projects.slice(0, 5).map((p, idx) => {
                      const showRealName = !hidePersonal && Boolean(p.name);
                      const displayTitle = showRealName
                        ? clean(p.name)
                        : (isEn ? p.slot : p.slot_zh);
                      const dom = isEn ? p.domain : (p.domain_zh || p.domain);
                      return (
                        <div key={p.slot + idx} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[var(--fg)] truncate">{displayTitle}</span>
                              {dom && (
                                <span className="text-[11px] text-[var(--fg-dim)] truncate hidden sm:inline">· {dom}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              {(p.agents || []).map(ak => (
                                <span key={ak} className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fg-muted)]">
                                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: agentColorMap.get(ak) || '#64748b' }} />
                                  {agentNameMap.get(ak) || ak}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="text-right font-mono shrink-0">
                            <div className="text-xs font-bold text-[var(--fg)]">{p.share}%</div>
                            <div className="text-[10px] text-[var(--fg-dim)]">
                              {fmtInt(p.sessions)} {isEn ? 'sess' : '会话'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* E. ANNUAL NARRATIVE: Monthly Timeline, Achievements, Roasts, AI Receipt Letter */}
      {hasNarrativeContent && (
        <div className="space-y-5">
          {/* Monthly Highlights Timeline */}
          {narr.monthly_highlights?.length > 0 && (
            <div className="bento-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">
                  {isEn ? 'Monthly Turning Points & Highlights' : '月度高光与转折时间线'}
                </span>
                <span className="font-mono text-[11px] text-[var(--fg-dim)]">
                  {narr.monthly_highlights.length} {isEn ? 'active months' : '个活跃月份'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {narr.monthly_highlights.map(mh => {
                  const isPeak = mh.tag_en === 'Peak Month' || mh.tag_en === 'Breakout Surge';
                  return (
                    <div
                      key={mh.month}
                      className={`rounded-2xl p-3.5 border transition ${isPeak ? 'border-[var(--accent)]/45 bg-[var(--accent-soft)]/50' : 'border-[var(--border)] bg-[var(--bg-subtle)]/70'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-extrabold text-[var(--fg)]">{mh.month}</span>
                        <Badge variant={isPeak ? 'accent' : 'default'}>
                          {isEn ? mh.tag_en : mh.tag}
                        </Badge>
                      </div>
                      <div className="font-mono text-sm font-bold text-[var(--accent)] mt-2">
                        {fmtTok(mh.tokens, lang)}
                      </div>
                      <p className="text-xs text-[var(--fg-muted)] mt-1 leading-snug">
                        {clean(isEn ? mh.summary_en : mh.summary)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Achievements Wall */}
          {narr.achievements?.length > 0 && (
            <div className="bento-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm flex items-center gap-2">
                  <Award className="w-4 h-4 text-[var(--accent)]" />
                  {isEn ? 'Unlocked Achievements' : '年度成就徽章墙'}
                </span>
                <Badge variant="default">{narr.achievements.length} {isEn ? 'badges' : '枚徽章'}</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {narr.achievements.map(ach => (
                  <div key={ach.id} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]/75 p-4 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${TIER_STYLES[ach.tier] || TIER_STYLES.common}`}>
                        {isEn ? (TIER_LABELS[ach.tier]?.en || 'UNLOCKED') : (TIER_LABELS[ach.tier]?.zh || '达成')}
                      </span>
                      <Award className="w-4 h-4 text-[var(--fg-dim)]" />
                    </div>
                    <div>
                      <div className="font-bold text-sm text-[var(--fg)]">{isEn ? ach.title_en : ach.title}</div>
                      <div className="text-xs text-[var(--fg-muted)] mt-1 leading-snug">
                        {clean(isEn ? ach.evidence_en : ach.evidence)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Roasts + Collectible AI Receipt Letter */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {roasts.length > 0 && (
              <div className={`bento-card p-6 space-y-4 ${narr.ai_letter ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">
                    {isEn ? 'Dry-Humor Receipt Roasts' : '本地日志冷幽默吐槽'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRoastIdx(i => i + 1)}
                      aria-label={isEn ? 'Next roast' : '换一条吐槽'}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                    >
                      <Shuffle className="w-3 h-3" />
                      {safeRoastIdx + 1}/{roasts.length}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAllRoasts(v => !v)}
                      className="rounded-full border border-[var(--border)] px-2.5 py-1 font-mono text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                    >
                      {showAllRoasts ? (isEn ? 'Single' : '单条') : (isEn ? 'All' : '全部')}
                    </button>
                  </div>
                </div>

                {showAllRoasts ? (
                  <ul className="space-y-2.5">
                    {roasts.map((line, idx) => (
                      <li key={idx} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] px-4 py-3 text-sm text-[var(--fg)] leading-relaxed">
                        <span className="font-mono text-xs text-[var(--accent)] font-bold mr-2">0{idx + 1}</span>
                        {line}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-2xl bg-neutral-950 text-neutral-100 dark:bg-[#0b1210] border border-emerald-500/25 p-5 space-y-3">
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-400">
                      RECEIPT NOTE #{safeRoastIdx + 1}
                    </div>
                    <p className="text-sm sm:text-base leading-relaxed font-medium">
                      “{roasts[safeRoastIdx]}”
                    </p>
                  </div>
                )}
              </div>
            )}

            {narr.ai_letter && (
              <div className={`bento-card overflow-hidden ${roasts.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
                <button
                  type="button"
                  aria-expanded={letterOpen}
                  onClick={() => setLetterOpen(o => !o)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-3 text-left bg-[var(--bg-subtle)]/60 hover:bg-[var(--bg-subtle)] transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Mail className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    <span className="font-bold text-sm text-[var(--fg)] truncate">
                      {clean(isEn ? narr.ai_letter.title_en : narr.ai_letter.title)}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--fg-muted)] shrink-0">
                    {letterOpen ? (isEn ? 'Collapse' : '收起') : (isEn ? 'Read Letter' : '展开回执信')}
                    {letterOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </button>

                {letterOpen && (
                  <div className="p-6 sm:p-8 paper-grain bg-[#fbfaf5] dark:bg-[#10151c] border-t border-[var(--border)] space-y-4">
                    <div className="flex items-center justify-between font-mono text-[11px] text-[var(--fg-dim)] border-b border-dashed border-[var(--border-strong)] pb-3">
                      <span>AGENTRECEIPT LETTER</span>
                      <span>{R.meta.period?.since} → {R.meta.period?.until}</span>
                    </div>
                    <div className="space-y-3.5 text-sm leading-7 text-[var(--fg)] font-serif">
                      {(isEn ? narr.ai_letter.paragraphs_en : narr.ai_letter.paragraphs).map((p, i) => (
                        <p key={i}>{clean(p)}</p>
                      ))}
                    </div>
                    <div className="pt-4 border-t border-dashed border-[var(--border-strong)] font-mono text-xs text-[var(--fg-muted)] text-right">
                      — {clean(isEn ? narr.ai_letter.signoff_en : narr.ai_letter.signoff)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
