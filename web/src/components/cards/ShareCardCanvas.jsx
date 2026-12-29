import React from 'react';
import {
  fmtTok, fmtTokParts, fmtUsd, fmtInt, redactText, maskModelName, lifeScale, buildHeatmapData
} from '@/lib/utils.js';

function BarcodeSvg({ seed = 'AGENTRECEIPT-2026', color = '#111318', height = 40, className = '' }) {
  const bars = [];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let x = 0;
  for (let i = 0; i < 44; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const w = (h % 3) + 1;
    const gap = ((h >>> 4) % 2) + 1;
    bars.push(<rect key={i} x={x} y={0} width={w} height={height} fill={color} />);
    x += w + gap;
  }
  return (
    <svg viewBox={`0 0 ${x} ${height}`} height={height} className={className} preserveAspectRatio="none" aria-hidden="true">
      {bars}
    </svg>
  );
}

function MiniHeatmap({ daily, since, until, palette, cols = 36, cellSize = 18, gap = 4, fill = false }) {
  const full = buildHeatmapData(daily, since, until);
  const maxCells = cols * 7;
  const cells = full.length > maxCells ? full.slice(full.length - maxCells) : full;
  if (fill) {
    const actualCols = Math.max(1, Math.ceil(cells.length / 7));
    return (
      <div
        style={{
          display: 'grid',
          gridAutoFlow: 'column',
          gridTemplateRows: 'repeat(7, minmax(0, 1fr))',
          gridTemplateColumns: `repeat(${actualCols}, minmax(0, 1fr))`,
          gap: `${gap}px`,
          width: '100%'
        }}
      >
        {cells.map((c, idx) => (
          <div
            key={c.date || idx}
            style={{
              width: '100%',
              aspectRatio: '1 / 1',
              borderRadius: '2px',
              backgroundColor: palette[c.level] || palette[0]
            }}
          />
        ))}
      </div>
    );
  }
  return (
    <div
      style={{
        display: 'grid',
        gridAutoFlow: 'column',
        gridTemplateRows: `repeat(7, ${cellSize}px)`,
        gap: `${gap}px`,
        width: 'fit-content'
      }}
    >
      {cells.map((c, idx) => (
        <div
          key={c.date || idx}
          style={{
            width: `${cellSize}px`,
            height: `${cellSize}px`,
            borderRadius: '2px',
            backgroundColor: palette[c.level] || palette[0]
          }}
        />
      ))}
    </div>
  );
}

function asciiBar(share, width = 14) {
  const filled = Math.max(1, Math.min(width, Math.round((share / 100) * width)));
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

function buildRealCliCmd(R) {
  const p = R.meta?.period;
  if (!p || p.kind === 'year') return `npx github:emmmdty/agentreceipt --year ${R.meta?.year || 2026}`;
  if (p.kind === 'custom') {
    const parts = ['npx github:emmmdty/agentreceipt'];
    if (p.since) parts.push(`--since ${p.since}`);
    if (p.until) parts.push(`--until ${p.until}`);
    return parts.join(' ');
  }
  return `npx github:emmmdty/agentreceipt --range ${p.kind}`;
}

function TokenDisplay({ parts, unitColor, unitSize = '0.56em' }) {
  return (
    <>
      <span>{parts.value}</span>
      {parts.unit && (
        <span
          style={{
            color: unitColor,
            fontSize: unitSize,
            fontFamily: 'var(--font-sans)',
            fontWeight: 800,
            marginLeft: '0.08em'
          }}
        >
          {parts.unit}
        </span>
      )}
    </>
  );
}

export function ShareCardCanvas({
  report: R,
  styleId = 'bento',
  formatId = 'xhs',
  slide = 'hero',
  cardDark = false,
  lang = 'zh',
  hideUsd = false,
  hideModels = false,
  hidePersonal = true,
  handle = '',
  paidUsd = 0,
  customHeadline = '',
  punchline = '',
  width = 1080,
  height = 1440
}) {
  const T = R.totals;
  const isEn = lang === 'en';
  const isWide = formatId === 'x';
  const isSquare = formatId === 'square';
  const isStory = formatId === 'story';
  const isDemo = R.meta.mode === 'demo';
  const dayUnit = isEn ? 'd' : '天';
  const periodLabel = isEn
    ? (R.meta.period?.label_en || `${R.meta.year} Year in Review`)
    : (R.meta.period?.label_zh || `${R.meta.year} 年度`);
  const periodRange = `${R.meta.period?.since || `${R.meta.year}-01-01`} → ${R.meta.period?.until || R.meta.as_of}`;
  const tokParts = fmtTokParts(T.tokens, lang);
  const tokDisplay = fmtTok(T.tokens, lang);
  const topModelName = maskModelName(T.top_model, 0, { hideModels, lang });
  const roiVal = !hideUsd && Number(paidUsd) > 0 && T.cost > 0 ? (T.cost / Number(paidUsd)) : null;

  const redactOpts = { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels };
  const safeCustomHeadline = customHeadline.trim() ? redactText(customHeadline.trim(), redactOpts) : '';
  const safePunchline = redactText(
    punchline || (isEn ? R.punchlines?.en?.[0] : R.punchlines?.zh?.[0]) || '',
    redactOpts
  );
  const activeHeadline = safeCustomHeadline || safePunchline;

  const personaName = isEn ? (R.persona?.en || R.persona?.name || 'BUILDER') : (R.persona?.name || '稳健建造者');
  const personaBadge = isEn ? (R.persona?.badge_en || R.persona?.badge || '') : (R.persona?.badge || '');
  const personaTag = redactText(
    isEn ? (R.persona?.tagline_en || R.persona?.tagline || '') : (R.persona?.tagline || ''),
    redactOpts
  );
  const personaTraits = (isEn ? (R.persona?.traits_en || R.persona?.traits || []) : (R.persona?.traits || []))
    .map(t => redactText(t, redactOpts));
  const personaEvidence = Array.isArray(R.persona?.evidence)
    ? R.persona.evidence.slice(0, 4).map(ev => ({
      key: ev.key,
      label: isEn ? (ev.label_en || ev.label) : ev.label,
      value: redactText(ev.value, redactOpts),
      detail: redactText(isEn ? (ev.detail_en || ev.detail) : ev.detail, redactOpts)
    }))
    : [];
  const personaSecondary = R.persona?.secondary
    ? {
      name: isEn ? (R.persona.secondary.en || R.persona.secondary.name) : R.persona.secondary.name,
      reason: redactText(isEn ? (R.persona.secondary.reason_en || R.persona.secondary.reason) : R.persona.secondary.reason, redactOpts)
    }
    : null;
  const rhythmPeakHour = R.profile?.rhythm?.peak_hour;
  const rhythmChrono = isEn ? R.profile?.rhythm?.chronotype_label_en : R.profile?.rhythm?.chronotype_label;
  const styleTagPills = Array.isArray(R.profile?.collaboration?.style_tags)
    ? R.profile.collaboration.style_tags.slice(0, 3).map(st => isEn ? (st.label_en || st.label) : st.label).filter(Boolean)
    : [];
  const focusKeywordPills = Array.isArray(R.profile?.focus?.keywords)
    ? R.profile.focus.keywords.slice(0, 4)
      .map(kw => redactText(kw?.term || '', redactOpts).trim())
      .filter(k => k && k !== '••••' && k !== '主力模型' && k !== 'Top Model')
    : [];
  void hidePersonal; // Cards never render raw quotes or real project names
  const scaleItems = lifeScale(T.tokens, T.cost, lang, { hideUsd });
  const autoCoverTitle = safeCustomHeadline || (isEn
    ? `${R.agents.length} AI Agents. ${fmtTok(T.tokens, 'en')} Tokens.`
    : `${periodLabel}，和 ${R.agents.length} 个 AI 烧了 ${tokDisplay} Token`);
  const displayHandle = handle.trim() ? (handle.trim().startsWith('@') ? handle.trim() : `@${handle.trim()}`) : '';
  const topAgents = R.agents.slice(0, isWide ? 4 : 5);
  const topModels = R.models.slice(0, isWide ? 4 : 5);
  const stampText = `${isDemo ? 'DEMO · ' : ''}VERIFIED LOCAL LOGS · 0 UPLOAD`;
  const realCliCmd = buildRealCliCmd(R);
  const prettyText = { textWrap: 'pretty', lineBreak: 'strict' };

  const renderSlideBody = ({ ink, muted, accent, panelBg, borderCol, mono }) => {
    if (slide === 'cover') {
      const hmPal = cardDark
        ? ['#1b232e', '#064e3b', '#047857', '#10b981', '#34d399']
        : ['#e7e4dc', '#a7f3d0', '#34d399', '#059669', '#065f46'];
      return (
        <div className="flex flex-col justify-between h-full gap-7">
          <div className="space-y-5">
            <div style={{ color: accent, fontFamily: mono }} className="text-[24px] font-bold tracking-[0.16em] uppercase">
              {periodLabel} · {isEn ? 'AI CODING RECEIPT' : 'AI 编程账单'}
            </div>
            <div
              style={{
                color: ink,
                lineHeight: isEn ? 1.08 : 1.2,
                fontFamily: styleId === 'editorial' ? 'var(--font-serif)' : 'var(--font-sans)'
              }}
              className="text-[76px] font-extrabold tracking-tight"
            >
              {autoCoverTitle}
            </div>
            <div style={{ color: muted, fontFamily: 'var(--font-sans)', ...prettyText }} className="text-[30px] leading-snug max-w-[96%]">
              {safePunchline}
            </div>
          </div>

          {/* Middle visual anchor: agent mix bar + mini activity strip (eliminates empty void in Story Mode) */}
          <div style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-3xl p-7 space-y-5">
            <div className="flex items-center justify-between font-mono text-[20px]" style={{ color: muted }}>
              <span>{isEn ? 'ACTIVITY PULSE' : '年度热力脉冲'}</span>
              <span>{R.agents.length} AGENTS · {T.models_count} MODELS</span>
            </div>
            <MiniHeatmap daily={R.daily} since={R.meta.period?.since} until={R.meta.period?.until} palette={hmPal} cols={36} gap={4} fill />
            <div className="space-y-2.5 pt-1">
              <div className="flex h-3.5 rounded-full overflow-hidden gap-1">
                {R.agents.slice(0, 6).map(a => (
                  <div key={a.key} style={{ width: `${Math.max(3, a.share_tokens)}%`, background: a.color }} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[18px]" style={{ color: muted }}>
                {R.agents.slice(0, 4).map(a => (
                  <span key={a.key} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: a.color }} />
                    <strong style={{ color: ink }}>{a.short}</strong> {a.share_tokens}%
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-5">
            {[
              { k: isEn ? 'TOTAL TOKENS' : '总 TOKEN', v: tokDisplay },
              { k: isEn ? 'ACTIVE DAYS' : '活跃天数', v: `${T.active_days}${dayUnit}` },
              { k: hideUsd ? (isEn ? 'CACHE HIT' : '缓存重读') : (roiVal ? (isEn ? 'PLAN ROI' : '回本倍数') : (isEn ? 'EST. API' : 'API 估值')), v: hideUsd ? `${T.cache_share.toFixed(1)}%` : (roiVal ? `${roiVal.toFixed(1)}×` : fmtUsd(T.cost, 0)) }
            ].map(item => (
              <div key={item.k} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-6">
                <div style={{ color: muted, fontFamily: mono }} className="text-[19px] tracking-wider uppercase">{item.k}</div>
                <div style={{ color: ink, fontFamily: mono }} className="text-[44px] font-extrabold mt-2 tracking-tight whitespace-nowrap">{item.v}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (slide === 'numbers') {
      const kpis = [
        { k: isEn ? 'TOTAL TOKENS' : '总计 TOKEN', v: tokDisplay, sub: isEn ? `${fmtInt(T.tokens)} exact` : `精确累计 ${fmtInt(T.tokens)}` },
        !hideUsd
          ? { k: isEn ? 'EST. API VALUE' : 'API 估算价值', v: fmtUsd(T.cost, 0), sub: isEn ? 'List-price estimate' : '标价估算，非订阅实付' }
          : { k: isEn ? 'AVG / ACTIVE DAY' : '活跃日均', v: fmtTok(T.avg_tokens_per_active_day, lang), sub: isEn ? 'Per active day' : '仅计有记录活跃日' },
        { k: isEn ? 'ACTIVE DAYS' : '活跃天数', v: `${T.active_days}${dayUnit}`, sub: isEn ? `Best streak ${T.best_streak?.days || 0}d` : `最长连续 ${T.best_streak?.days || 0} 天` },
        { k: isEn ? 'CACHE READ' : '缓存重读占比', v: `${T.cache_share.toFixed(1)}%`, sub: isEn ? `${fmtTok(T.cache_read, 'en')} cached` : `缓存重读 ${fmtTok(T.cache_read, 'zh')}` }
      ];
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div style={{ color: accent, fontFamily: mono }} className="text-[24px] tracking-[0.16em] uppercase">02 / {isEn ? 'THE NUMBERS' : '核心总账'}</div>
            <div style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[56px] font-extrabold tracking-tight mt-2">{isEn ? 'Every token accounted for.' : '把这段时间的账摊开。'}</div>
          </div>
          <div className="grid grid-cols-2 gap-6 my-6">
            {kpis.map(item => (
              <div key={item.k} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-3xl p-7">
                <div style={{ color: muted, fontFamily: mono }} className="text-[20px] tracking-wider uppercase">{item.k}</div>
                <div style={{ color: ink, fontFamily: mono }} className="text-[58px] font-extrabold tracking-tight mt-3 whitespace-nowrap">{item.v}</div>
                <div style={{ color: muted, fontFamily: 'var(--font-sans)' }} className="text-[21px] mt-2 truncate">{item.sub}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-4">
            {scaleItems.map(s => (
              <div key={s.label} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-5">
                <div style={{ color: muted, fontFamily: 'var(--font-sans)' }} className="text-[20px]">{s.label}</div>
                <div style={{ color: accent, fontFamily: mono }} className="text-[34px] font-bold mt-1 whitespace-nowrap">{s.value}</div>
                <div style={{ color: muted, fontFamily: 'var(--font-sans)' }} className="text-[17px] mt-1 leading-snug">{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (slide === 'heatmap') {
      const hmPal = cardDark
        ? ['#1b232e', '#064e3b', '#047857', '#10b981', '#34d399']
        : ['#eae7de', '#a7f3d0', '#34d399', '#059669', '#065f46'];
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div style={{ color: accent, fontFamily: mono }} className="text-[24px] tracking-[0.16em] uppercase">03 / {isEn ? 'ACTIVITY WALL' : '肝度热力墙'}</div>
            <div style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[56px] font-extrabold tracking-tight mt-2">
              {isEn ? `${T.active_days} days shipped with AI.` : `${T.active_days} 天和 AI 并肩写代码。`}
            </div>
          </div>
          <div style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-3xl p-8 flex flex-col justify-center">
            <MiniHeatmap daily={R.daily} since={R.meta.period?.since} until={R.meta.period?.until} palette={hmPal} cols={40} gap={4} fill />
            <div style={{ color: muted, fontFamily: mono }} className="w-full flex justify-between text-[19px] mt-6">
              <span>{R.meta.period?.since}</span>
              <span>{isEn ? 'PEAK' : '峰值'}: {T.peak_day?.date} ({fmtTok(T.peak_day?.tokens, lang)})</span>
              <span>{R.meta.period?.until}</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-5">
            {[
              { k: isEn ? 'BEST STREAK' : '最长连续', v: `${T.best_streak?.days || 0}${dayUnit}` },
              { k: isEn ? 'BUSIEST DAY' : '最肝星期', v: isEn ? (R.superlatives?.busiest_weekday_en || 'Thu') : (R.superlatives?.busiest_weekday || '周四') },
              { k: isEn ? 'DAILY AVG' : '活跃日均', v: fmtTok(T.avg_tokens_per_active_day, lang) }
            ].map(x => (
              <div key={x.k} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-6">
                <div style={{ color: muted, fontFamily: mono }} className="text-[19px] uppercase tracking-wider">{x.k}</div>
                <div style={{ color: ink, fontFamily: mono }} className="text-[42px] font-extrabold mt-2 whitespace-nowrap">{x.v}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (slide === 'agents') {
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div style={{ color: accent, fontFamily: mono }} className="text-[24px] tracking-[0.16em] uppercase">04 / {isEn ? 'AGENT ROSTER' : '谁在替你打工'}</div>
            <div style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[54px] font-extrabold tracking-tight mt-2">
              {isEn ? `${R.agents.length} coding agents in rotation.` : `${R.agents.length} 个 AI 工位真实排行。`}
            </div>
          </div>
          <div className="space-y-4 my-5">
            {topAgents.map((a, idx) => (
              <div key={a.key} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span style={{ background: a.color }} className="w-4 h-4 rounded-full inline-block shrink-0" />
                    <span style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[30px] font-bold truncate">0{idx + 1} · {a.name}</span>
                  </div>
                  <div style={{ color: ink, fontFamily: mono }} className="text-[28px] font-bold whitespace-nowrap shrink-0">
                    {fmtTok(a.tokens, lang)} <span style={{ color: muted }} className="text-[22px] font-normal">({a.share_tokens}%)</span>
                  </div>
                </div>
                <div style={{ background: borderCol }} className="h-3.5 w-full rounded-full overflow-hidden">
                  <div style={{ width: `${Math.max(3, a.share_tokens)}%`, background: a.color }} className="h-full rounded-full" />
                </div>
                <div style={{ color: muted, fontFamily: mono }} className="flex justify-between text-[19px] mt-2.5">
                  <span>{a.active_days}{dayUnit}{a.sessions != null ? ` · ${fmtInt(a.sessions)} ${isEn ? 'sessions' : '会话'}` : ''}</span>
                  {!hideUsd && <span>{fmtUsd(a.cost, 0)}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (slide === 'models') {
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div style={{ color: accent, fontFamily: mono }} className="text-[24px] tracking-[0.16em] uppercase">05 / {isEn ? 'MODEL SPECTRUM' : '年度模型货架'}</div>
            <div style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[52px] font-extrabold tracking-tight mt-2 truncate">
              {isEn ? `Model #1: ${topModelName}` : `年度主力：${topModelName}`}
            </div>
            <div style={{ color: muted, fontFamily: 'var(--font-sans)' }} className="text-[25px] mt-2">
              {isEn
                ? `${fmtTok(T.top_model_tokens, 'en')} tokens · ${T.top_model_share}% share across ${T.models_count} models`
                : `${fmtTok(T.top_model_tokens, 'zh')} tokens · 占全量 ${T.top_model_share}% · 共 ${T.models_count} 个模型`}
            </div>
          </div>
          <div className="space-y-4 my-5">
            {topModels.map((m, idx) => (
              <div key={m.model} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2.5 gap-3">
                  <span style={{ color: ink, fontFamily: mono }} className="text-[27px] font-bold truncate">
                    #{idx + 1} {maskModelName(m.model, idx, { hideModels, lang })}
                  </span>
                  <span style={{ color: accent, fontFamily: mono }} className="text-[25px] font-bold whitespace-nowrap shrink-0">
                    {fmtTok(m.tokens, lang)} · {m.share}%
                  </span>
                </div>
                <div style={{ background: borderCol }} className="h-3.5 rounded-full overflow-hidden">
                  <div style={{ width: `${Math.max(4, (m.tokens / Math.max(1, topModels[0]?.tokens || 1)) * 100)}%`, background: accent }} className="h-full rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (slide === 'roi') {
      const hasPaid = Number(paidUsd) > 0;
      const effectivePaid = hasPaid ? Number(paidUsd) : 200;
      const mult = T.cost > 0 ? (T.cost / effectivePaid).toFixed(1) : '—';
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div style={{ color: accent, fontFamily: mono }} className="text-[24px] tracking-[0.16em] uppercase">06 / {isEn ? 'SUBSCRIPTION ROI' : '订阅回本账单'}</div>
            <div style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[52px] font-extrabold tracking-tight mt-2">
              {hideUsd
                ? (isEn ? 'Cache efficiency paid off.' : '缓存重读把账单压了下来。')
                : (isEn ? 'Did your AI plans pay for themselves?' : '这一期 AI 订阅到底值不值？')}
            </div>
          </div>
          <div style={{ background: panelBg, border: `2px solid ${accent}` }} className="rounded-3xl p-11 text-center my-5">
            <div style={{ color: muted, fontFamily: mono }} className="text-[22px] uppercase tracking-[0.18em]">
              {hideUsd
                ? (isEn ? 'PROMPT CACHE RATIO' : '缓存重读占比')
                : (hasPaid
                  ? (isEn ? 'ESTIMATED VALUE MULTIPLE' : '按 API 标价估算回本倍数')
                  : (isEn ? 'SAMPLE ROI (ASSUMING $200 PLAN)' : '示例回本倍数（按 $200 订阅估算）'))}
            </div>
            <div style={{ color: accent, fontFamily: mono }} className="text-[148px] font-black leading-none my-4 tracking-tighter">
              {hideUsd ? `${T.cache_share.toFixed(1)}%` : `${mult}×`}
            </div>
            <div style={{ color: muted, fontFamily: 'var(--font-sans)' }} className="text-[25px]">
              {hideUsd
                ? (isEn ? `${fmtTok(T.cache_read, 'en')} tokens served from cache` : `${fmtTok(T.cache_read, 'zh')} tokens 来自缓存重读`)
                : (isEn
                  ? `${fmtUsd(T.cost, 0)} est. API value ÷ ${fmtUsd(effectivePaid, 0)} ${hasPaid ? 'your input' : 'sample plan'}`
                  : `API 估算价值 ${fmtUsd(T.cost, 0)} ÷ ${hasPaid ? '折合实付' : '示例订阅'} ${fmtUsd(effectivePaid, 0)}`)}
            </div>
          </div>
          <div style={{ color: muted, fontFamily: 'var(--font-sans)', ...prettyText }} className="text-[25px] text-center leading-snug">
            {activeHeadline}
          </div>
        </div>
      );
    }

    if (slide === 'persona') {
      const hasEvidence = personaEvidence.length > 0;
      const rhythmChips = [
        rhythmPeakHour != null ? `${isEn ? 'PEAK' : '峰值'} ${String(rhythmPeakHour).padStart(2, '0')}:00` : null,
        rhythmChrono || null,
        R.profile?.rhythm?.parallel_agent_days > 0
          ? (isEn ? `${R.profile.rhythm.parallel_agent_days}d multi-agent` : `${R.profile.rhythm.parallel_agent_days}天多工位`)
          : null,
        ...styleTagPills.slice(0, 2)
      ].filter(Boolean).slice(0, 4);

      if (isWide) {
        return (
          <div className="grid grid-cols-12 gap-7 h-full items-center">
            <div className="col-span-6 flex flex-col justify-between h-full py-1">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span style={{ color: accent, fontFamily: mono }} className="text-[19px] font-bold tracking-[0.14em] uppercase">
                    07 / {isEn ? 'CODING ARCHETYPE' : 'AI 协作人格'}
                  </span>
                  {personaBadge && (
                    <span style={{ background: panelBg, border: `1px solid ${accent}`, color: accent, fontFamily: mono }} className="rounded-full px-3 py-0.5 text-[15px] font-bold">
                      {personaBadge}
                    </span>
                  )}
                </div>
                <div style={{ color: ink, fontFamily: styleId === 'editorial' ? 'var(--font-serif)' : 'var(--font-sans)' }} className="text-[54px] font-extrabold tracking-tight mt-2.5 leading-[1.06]">
                  {personaName}
                </div>
                {!isEn && R.persona?.en && (
                  <div style={{ color: accent, fontFamily: mono }} className="text-[17px] tracking-[0.14em] uppercase mt-1.5">
                    {R.persona.en}
                  </div>
                )}
                {personaSecondary && (
                  <div style={{ color: muted, fontFamily: mono }} className="text-[17px] mt-2 truncate">
                    {isEn ? 'SECONDARY:' : '次原型：'} <strong style={{ color: ink }}>{personaSecondary.name}</strong>
                  </div>
                )}
              </div>

              <div style={{ color: muted, fontFamily: 'var(--font-sans)', ...prettyText }} className="text-[23px] leading-snug my-3">
                “{personaTag}”
              </div>

              {(rhythmChips.length > 0 || focusKeywordPills.length > 0) && (
                <div className="flex flex-wrap gap-2">
                  {rhythmChips.map(ch => (
                    <span key={ch} style={{ background: panelBg, border: `1px solid ${borderCol}`, color: ink, fontFamily: mono }} className="rounded-full px-3.5 py-1 text-[16px] font-semibold whitespace-nowrap">
                      {ch}
                    </span>
                  ))}
                  {focusKeywordPills.slice(0, 3).map(kw => (
                    <span key={kw} style={{ background: panelBg, border: `1px solid ${accent}`, color: accent, fontFamily: mono }} className="rounded-full px-3 py-1 text-[15px] font-bold whitespace-nowrap">
                      #{kw}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="col-span-6 grid grid-cols-2 gap-4 content-center">
              {hasEvidence ? (
                personaEvidence.slice(0, 4).map(ev => (
                  <div key={ev.key} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-5 flex flex-col justify-between gap-1.5">
                    <div style={{ color: muted, fontFamily: mono }} className="text-[16px] uppercase tracking-wider truncate">{ev.label}</div>
                    <div style={{ color: accent, fontFamily: mono }} className="text-[36px] font-black leading-none tracking-tight whitespace-nowrap">{ev.value}</div>
                    <div style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[18px] leading-snug line-clamp-2">{ev.detail}</div>
                  </div>
                ))
              ) : (
                personaTraits.slice(0, 4).map((tr, i) => (
                  <div key={i} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-5 flex items-start gap-2.5">
                    <span style={{ color: accent, fontFamily: mono }} className="text-[20px] font-bold">0{i + 1}</span>
                    <span style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[20px] leading-snug font-medium">{tr}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      }

      if (isSquare) {
        return (
          <div className="flex flex-col justify-between h-full gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: accent, fontFamily: mono }} className="text-[18px] font-bold tracking-[0.14em] uppercase">
                  07 / {isEn ? 'CODING ARCHETYPE' : 'AI 协作人格'}
                </span>
                {personaBadge && (
                  <span style={{ background: panelBg, border: `1px solid ${accent}`, color: accent, fontFamily: mono }} className="rounded-full px-3.5 py-0.5 text-[15px] font-bold">
                    {personaBadge}
                  </span>
                )}
              </div>
              <div style={{ color: ink, fontFamily: styleId === 'editorial' ? 'var(--font-serif)' : 'var(--font-sans)' }} className="text-[56px] font-extrabold tracking-tight mt-2 leading-[1.08]">
                {personaName}
              </div>
              {personaSecondary && (
                <div style={{ color: muted, fontFamily: mono }} className="text-[17px] mt-1.5 truncate">
                  {isEn ? 'SECONDARY:' : '次原型：'} <strong style={{ color: ink }}>{personaSecondary.name}</strong> · {personaSecondary.reason}
                </div>
              )}
              <div style={{ color: muted, fontFamily: 'var(--font-sans)', ...prettyText }} className="text-[22px] leading-snug mt-3">
                “{personaTag}”
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              {hasEvidence ? (
                personaEvidence.slice(0, 4).map(ev => (
                  <div key={ev.key} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-4 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span style={{ color: muted, fontFamily: mono }} className="text-[15px] uppercase tracking-wider truncate">{ev.label}</span>
                      <span style={{ color: accent, fontFamily: mono }} className="text-[28px] font-black leading-none whitespace-nowrap">{ev.value}</span>
                    </div>
                    <div style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[17px] leading-snug line-clamp-2">{ev.detail}</div>
                  </div>
                ))
              ) : (
                personaTraits.slice(0, 4).map((tr, i) => (
                  <div key={i} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-4 flex items-start gap-2.5">
                    <span style={{ color: accent, fontFamily: mono }} className="text-[19px] font-bold">0{i + 1}</span>
                    <span style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[19px] leading-snug font-medium">{tr}</span>
                  </div>
                ))
              )}
            </div>

            {(rhythmChips.length > 0 || focusKeywordPills.length > 0) && (
              <div className="flex flex-wrap gap-2">
                {rhythmChips.slice(0, 3).map(ch => (
                  <span key={ch} style={{ background: panelBg, border: `1px solid ${borderCol}`, color: ink, fontFamily: mono }} className="rounded-full px-3 py-1 text-[16px] font-semibold">
                    {ch}
                  </span>
                ))}
                {focusKeywordPills.slice(0, 3).map(kw => (
                  <span key={kw} style={{ background: panelBg, border: `1px solid ${accent}`, color: accent, fontFamily: mono }} className="rounded-full px-3 py-1 text-[15px] font-bold">
                    #{kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      }

      const hourlyArr = Array.isArray(R.profile?.rhythm?.hourly) && R.profile.rhythm.hourly.length === 24
        ? R.profile.rhythm.hourly
        : null;
      const hourlyMax = hourlyArr ? Math.max(1, ...hourlyArr) : 1;
      const topScores = Array.isArray(R.persona?.scores) ? R.persona.scores.slice(0, 3) : [];

      return (
        <div className="flex flex-col justify-between h-full gap-5">
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between gap-3">
                <div style={{ color: accent, fontFamily: mono }} className="text-[22px] font-bold tracking-[0.16em] uppercase">
                  07 / {isEn ? 'CODING ARCHETYPE' : 'AI 协作人格'}
                </div>
                {personaBadge && (
                  <span style={{ background: panelBg, border: `1.5px solid ${accent}`, color: accent, fontFamily: mono }} className="rounded-full px-4 py-1 text-[18px] font-bold whitespace-nowrap">
                    {personaBadge}
                  </span>
                )}
              </div>
              <div style={{ color: ink, fontFamily: styleId === 'editorial' ? 'var(--font-serif)' : 'var(--font-sans)' }} className="text-[68px] font-extrabold tracking-tight mt-2.5 leading-[1.06]">
                {personaName}
              </div>
              <div style={{ color: accent, fontFamily: mono }} className="text-[19px] tracking-[0.15em] uppercase mt-1.5">
                {isEn ? `${periodLabel} · ${R.agents.length} AGENTS · ${T.active_days}D ACTIVE` : R.persona?.en}
              </div>
              {personaSecondary && (
                <div style={{ background: panelBg, border: `1px solid ${borderCol}`, color: muted, fontFamily: mono }} className="inline-flex items-center gap-2 rounded-full px-4 py-1 text-[17px] mt-2.5 max-w-full">
                  <span>{isEn ? 'SECONDARY' : '次原型'}</span>
                  <strong style={{ color: ink }} className="truncate">{personaSecondary.name}</strong>
                </div>
              )}
            </div>

            <div style={{ color: muted, fontFamily: 'var(--font-sans)', ...prettyText }} className="text-[27px] leading-snug">
              “{personaTag}”
            </div>
          </div>

          {/* Mid-band visual anchor: 24h rhythm sparkline (or archetype score meters) to balance 3:4 & 9:16 cards */}
          {hourlyArr ? (
            <div style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl px-6 py-4 space-y-2.5">
              <div style={{ color: muted, fontFamily: mono }} className="text-[16px] uppercase tracking-[0.14em] flex items-center justify-between gap-2">
                <span>{isEn ? '24H RHYTHM PULSE' : '24 小时活跃节奏'}</span>
                <span style={{ color: ink }} className="font-semibold">
                  {rhythmPeakHour != null ? `${isEn ? 'PEAK' : '峰值'} ${String(rhythmPeakHour).padStart(2, '0')}:00` : ''}
                  {rhythmChrono ? ` · ${rhythmChrono}` : ''}
                </span>
              </div>
              <div className="flex items-end gap-1.5 h-[54px] pt-1">
                {hourlyArr.map((v, h) => {
                  const pctH = v > 0 ? Math.max(12, Math.round((v / hourlyMax) * 100)) : 6;
                  const isPeak = h === rhythmPeakHour;
                  const isLate = h >= 0 && h <= 4;
                  const barCol = isPeak ? accent : (v > 0 ? (isLate ? '#6366f1' : muted) : borderCol);
                  return (
                    <div key={h} className="flex-1 h-full flex items-end">
                      <div
                        style={{
                          height: `${pctH}%`,
                          background: barCol,
                          opacity: isPeak ? 1 : (v > 0 ? 0.65 : 0.45)
                        }}
                        className="w-full rounded-t-[3px]"
                      />
                    </div>
                  );
                })}
              </div>
              <div style={{ color: muted, fontFamily: mono }} className="flex justify-between text-[14px]">
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>23:00</span>
              </div>
            </div>
          ) : topScores.length > 0 ? (
            <div style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl px-6 py-4 space-y-2.5">
              <div style={{ color: muted, fontFamily: mono }} className="text-[16px] uppercase tracking-[0.14em]">
                {isEn ? 'ARCHETYPE MATCH SCORES' : '原型匹配得分'}
              </div>
              <div className="space-y-2">
                {topScores.map((sc, idx) => (
                  <div key={sc.id || idx} className="flex items-center gap-3">
                    <span style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[18px] font-semibold w-[220px] truncate">
                      {isEn ? (sc.en || sc.name) : sc.name}
                    </span>
                    <div style={{ background: borderCol }} className="flex-1 h-2.5 rounded-full overflow-hidden">
                      <div style={{ width: `${Math.max(6, Math.min(100, Number(sc.score) || 0))}%`, background: idx === 0 ? accent : muted }} className="h-full rounded-full" />
                    </div>
                    <span style={{ color: idx === 0 ? accent : muted, fontFamily: mono }} className="text-[17px] font-bold w-[44px] text-right">
                      {Math.round(Number(sc.score) || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3.5">
            {hasEvidence ? (
              personaEvidence.slice(0, 4).map(ev => (
                <div key={ev.key} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-5 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span style={{ color: muted, fontFamily: mono }} className="text-[16px] uppercase tracking-wider truncate">{ev.label}</span>
                    <span style={{ color: accent, fontFamily: mono }} className="text-[36px] font-black leading-none whitespace-nowrap">{ev.value}</span>
                  </div>
                  <div style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[20px] leading-snug font-medium line-clamp-2">{ev.detail}</div>
                </div>
              ))
            ) : (
              personaTraits.slice(0, 4).map((tr, i) => (
                <div key={i} style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl p-5 flex items-start gap-3">
                  <span style={{ color: accent, fontFamily: mono }} className="text-[21px] font-bold">0{i + 1}</span>
                  <span style={{ color: ink, fontFamily: 'var(--font-sans)' }} className="text-[21px] leading-snug font-medium">{tr}</span>
                </div>
              ))
            )}
          </div>

          {(rhythmChips.length > 0 || focusKeywordPills.length > 0) && (
            <div style={{ background: panelBg, border: `1.5px solid ${borderCol}` }} className="rounded-2xl px-6 py-4 space-y-2.5">
              <div style={{ color: muted, fontFamily: mono }} className="text-[16px] uppercase tracking-[0.14em] flex justify-between">
                <span>{isEn ? 'RHYTHM & FOCUS FINGERPRINT' : '作息与关键词指纹'}</span>
                <span>{tokDisplay} · {T.active_days}{dayUnit}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {rhythmChips.map(ch => (
                  <span key={ch} style={{ border: `1px solid ${borderCol}`, color: ink, fontFamily: mono }} className="rounded-full px-3.5 py-1 text-[17px] font-semibold">
                    {ch}
                  </span>
                ))}
                {focusKeywordPills.slice(0, 4).map(kw => (
                  <span key={kw} style={{ border: `1px solid ${accent}`, color: accent, fontFamily: mono }} className="rounded-full px-3.5 py-1 text-[16px] font-bold">
                    #{kw}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  /* ============================================================================
     STYLE 2: THERMAL RECEIPT (Adaptive dense mode for 16:9 & 1:1 — zero clipping)
     ============================================================================ */
  if (styleId === 'receipt' || slide === 'receipt') {
    const backdrop = cardDark
      ? 'linear-gradient(155deg, #14181f 0%, #0a0c10 100%)'
      : 'linear-gradient(155deg, #e7e2d8 0%, #d5cec0 100%)';
    const dense = isWide || isSquare;
    const receiptWidth = isWide ? '1140px' : (isSquare ? '880px' : '940px');

    if (styleId === 'receipt' && slide !== 'hero' && slide !== 'receipt') {
      return (
        <div
          style={{ width: `${width}px`, height: `${height}px`, background: backdrop, fontFamily: 'var(--font-mono)' }}
          className={`relative flex flex-col items-center justify-center select-none overflow-hidden ${dense ? 'p-6' : 'p-10'}`}
        >
          <div style={{ width: isWide ? '1380px' : (isSquare ? '960px' : receiptWidth), filter: 'drop-shadow(0 28px 45px rgba(0,0,0,0.22))' }} className="flex flex-col h-full">
            <div className="receipt-zig-top w-full shrink-0" />
            <div className={`bg-[#fbfaf6] text-[#141413] paper-grain flex-1 flex flex-col justify-between overflow-hidden ${dense ? 'px-9 py-5' : 'px-11 py-7'}`}>
              <div className="border-b-2 border-dashed border-[#141413]/25 pb-3 flex justify-between items-center text-[18px] text-[#57534e] shrink-0">
                <span className="font-bold text-[#141413]">AGENTRECEIPT POS</span>
                <span>{displayHandle || periodLabel}</span>
              </div>
              <div className="flex-1 py-4 min-h-0">
                {renderSlideBody({ ink: '#141413', muted: '#57534e', accent: '#059669', panelBg: 'rgba(20,20,19,0.035)', borderCol: 'rgba(20,20,19,0.16)', mono: 'var(--font-mono)' })}
              </div>
              <div className="border-t-2 border-dashed border-[#141413]/25 pt-3 flex justify-between text-[16px] text-[#78716c] uppercase shrink-0">
                <span>{stampText}</span>
                <span>{periodRange}</span>
              </div>
            </div>
            <div className="receipt-zig-bottom w-full shrink-0" />
          </div>
        </div>
      );
    }

    const receiptAgents = topAgents.slice(0, isWide ? 3 : (isSquare ? 4 : 5));
    return (
      <div
        style={{ width: `${width}px`, height: `${height}px`, background: backdrop, fontFamily: 'var(--font-mono)' }}
        className={`relative flex flex-col items-center justify-center select-none overflow-hidden ${dense ? 'px-10 py-6' : 'px-10 pt-20 pb-10'}`}
      >
        {!dense && (
          <div
            className="absolute top-6 left-10 right-10 flex items-center justify-between text-[19px] font-semibold tracking-[0.14em] uppercase"
            style={{ color: cardDark ? '#94a3b8' : '#57534e' }}
          >
            <span>AGENTRECEIPT · {periodLabel}</span>
            <span>{displayHandle || stampText}</span>
          </div>
        )}

        <div style={{ width: receiptWidth, filter: 'drop-shadow(0 28px 45px rgba(0,0,0,0.22))' }} className="flex flex-col">
          <div className="receipt-zig-top w-full shrink-0" />
          <div className={`bg-[#fbfaf6] text-[#141413] paper-grain ${dense ? 'px-10 py-5' : 'px-11 py-8'}`}>
            <div className={`text-center border-b-2 border-dashed border-[#141413]/25 ${dense ? 'pb-3' : 'pb-5'}`}>
              <div className={`${dense ? 'text-[16px]' : 'text-[20px]'} tracking-[0.26em] uppercase text-[#57534e] font-bold`}>*** AI COMPUTE POS ***</div>
              <div className={`${dense ? 'text-[38px]' : 'text-[48px]'} font-black tracking-tight mt-0.5 leading-none`}>AGENTRECEIPT</div>
              <div className={`${dense ? 'text-[18px]' : 'text-[21px]'} text-[#57534e] mt-1`}>
                {periodRange} {displayHandle ? `· ${displayHandle}` : ''}
              </div>
            </div>

            {/* Line Items */}
            <div className={`border-b-2 border-dashed border-[#141413]/25 ${dense ? 'py-3 space-y-1.5 text-[21px]' : 'py-5 space-y-3 text-[24px]'}`}>
              <div className={`flex justify-between tracking-widest text-[#78716c] uppercase ${dense ? 'text-[15px] pb-0.5' : 'text-[18px] pb-1'}`}>
                <span>ITEM / AGENT</span>
                <span>{hideUsd ? 'TOKENS / SHARE' : 'TOKENS · EST. API'}</span>
              </div>
              {receiptAgents.map(a => (
                <div key={a.key} className="flex items-baseline justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: a.color }} />
                    <span className="font-bold truncate">{a.name}</span>
                    <span className={`text-[#78716c] shrink-0 ${dense ? 'text-[17px]' : 'text-[19px]'}`}>({a.active_days}{dayUnit})</span>
                  </div>
                  <div className="shrink-0 font-bold whitespace-nowrap">
                    {fmtTok(a.tokens, lang)}{!hideUsd ? ` · ${fmtUsd(a.cost, 0)}` : ` · ${a.share_tokens}%`}
                  </div>
                </div>
              ))}
            </div>

            {/* Totals Block */}
            <div className={`border-b-2 border-dashed border-[#141413]/25 ${dense ? 'py-3 space-y-1.5' : 'py-5 space-y-2.5'}`}>
              <div className="flex justify-between items-baseline gap-4">
                <div>
                  <div className={`${dense ? 'text-[19px]' : 'text-[22px]'} font-bold text-[#57534e]`}>TOTAL TOKENS</div>
                  <div className={`${dense ? 'text-[17px]' : 'text-[20px]'} text-[#78716c] mt-0.5`}>{T.active_days}{dayUnit} · {T.cache_share.toFixed(1)}% CACHE</div>
                </div>
                <span className="font-black tracking-tighter leading-none whitespace-nowrap" style={{ fontSize: isWide ? '64px' : (isSquare ? '72px' : '90px') }}>
                  <TokenDisplay parts={tokParts} unitColor="#059669" unitSize="0.54em" />
                </span>
              </div>
              {!hideUsd && (
                <div className={`flex justify-between items-baseline ${dense ? 'text-[22px]' : 'text-[26px] pt-1'}`}>
                  <span className="text-[#57534e] font-semibold">EST. API VALUE</span>
                  <span className="font-black">{fmtUsd(T.cost, 2)}</span>
                </div>
              )}
              {roiVal && (
                <div className={`flex justify-between items-baseline text-[#059669] font-black ${dense ? 'text-[23px]' : 'text-[28px]'}`}>
                  <span>SUBSCRIPTION ROI</span>
                  <span>{roiVal.toFixed(1)}× VALUE</span>
                </div>
              )}
              <div className={`flex justify-between text-[#57534e] ${dense ? 'text-[16px]' : 'text-[19px] pt-1'}`}>
                <span className="truncate max-w-[60%]">TOP MODEL: {topModelName}</span>
                <span className="shrink-0">STREAK: {T.best_streak?.days || 0}{dayUnit}</span>
              </div>
              <div className={`flex justify-between text-[#059669] font-bold ${dense ? 'text-[16px]' : 'text-[19px]'}`}>
                <span className="truncate max-w-[64%]">PERSONA: {personaName}</span>
                <span className="shrink-0">{rhythmPeakHour != null ? `PEAK ${String(rhythmPeakHour).padStart(2, '0')}:00` : `${R.agents.length} AGENTS`}</span>
              </div>
            </div>

            {/* Punchline / Custom Headline Box */}
            <div
              style={prettyText}
              className={`bg-[#141413] text-[#fbfaf6] rounded-xl font-sans font-semibold leading-snug ${dense ? 'mt-3 px-5 py-3 text-[20px]' : 'mt-5 px-6 py-4 text-[24px]'}`}
            >
              <span className="text-[#34d399] font-mono font-bold mr-2">&gt;</span>
              {activeHeadline}
            </div>

            {/* Barcode Footer */}
            <div className={`flex flex-col items-center ${dense ? 'mt-3 gap-1.5' : 'mt-5 gap-2'}`}>
              <BarcodeSvg seed={`AR-${R.meta.year}-${T.tokens}-${T.active_days}`} color="#141413" height={dense ? 36 : 56} className="w-[78%]" />
              <div className={`${dense ? 'text-[14px]' : 'text-[17px]'} tracking-[0.2em] text-[#78716c] uppercase`}>
                {stampText}
              </div>
            </div>
          </div>
          <div className="receipt-zig-bottom w-full shrink-0" />
        </div>
      </div>
    );
  }

  /* ============================================================================
     STYLE 3: EDITORIAL SWISS (Dedicated 1:1 grid, full-width Heatmap, zero overflow)
     ============================================================================ */
  if (styleId === 'editorial') {
    const bg = cardDark ? '#141311' : '#f5f0e6';
    const ink = cardDark ? '#f5f0e6' : '#141311';
    const muted = cardDark ? '#a8a29e' : '#57534e';
    const border = cardDark ? 'rgba(245,240,230,0.22)' : 'rgba(20,19,17,0.22)';
    const accent = '#d9480f';
    const panel = cardDark ? 'rgba(255,255,255,0.04)' : 'rgba(20,19,17,0.03)';
    const hmPal = cardDark
      ? ['#262320', '#7c2d12', '#9a3412', '#c2410c', '#ea580c']
      : ['#e5dfd2', '#fed7aa', '#fb923c', '#ea580c', '#9a3412'];

    if (slide !== 'hero') {
      const compactPad = isWide || isSquare;
      return (
        <div style={{ width: `${width}px`, height: `${height}px`, background: bg }} className={`${compactPad ? 'p-9' : 'p-14'} flex flex-col justify-between paper-grain select-none overflow-hidden`}>
          <div style={{ borderBottom: `2px solid ${ink}` }} className="pb-3 flex justify-between items-center font-mono text-[19px] tracking-[0.16em] uppercase shrink-0">
            <span style={{ color: ink }} className="font-bold">AGENTRECEIPT / ISSUE {R.meta.year}</span>
            <span style={{ color: muted }}>{displayHandle || periodLabel}</span>
          </div>
          <div className={`flex-1 min-h-0 ${compactPad ? 'py-5' : 'py-8'}`}>
            {renderSlideBody({ ink, muted, accent, panelBg: panel, borderCol: border, mono: 'var(--font-mono)' })}
          </div>
          <div style={{ borderTop: `1.5px solid ${border}`, color: muted }} className="pt-3 flex justify-between font-mono text-[17px] tracking-widest uppercase shrink-0">
            <span>{stampText}</span>
            <span>{periodRange}</span>
          </div>
        </div>
      );
    }

    return (
      <div
        style={{ width: `${width}px`, height: `${height}px`, background: bg, color: ink }}
        className={`${isSquare ? 'p-10' : 'p-12'} flex flex-col justify-between paper-grain select-none overflow-hidden`}
      >
        {/* Masthead */}
        <div style={{ borderBottom: `2.5px solid ${ink}` }} className={`${isSquare ? 'pb-3' : 'pb-4'} flex items-end justify-between shrink-0`}>
          <div>
            <div style={{ color: accent }} className="font-mono text-[18px] font-bold tracking-[0.2em] uppercase">
              ARCHIVE EDITION · {periodLabel}
            </div>
            <div className={`font-serif ${isSquare ? 'text-[40px]' : 'text-[48px]'} font-bold tracking-tight leading-none mt-1`}>AgentReceipt</div>
          </div>
          <div className="text-right font-mono text-[19px]" style={{ color: muted }}>
            <div>{displayHandle || (isEn ? 'LOCAL LEDGER' : '本地可审计账本')}</div>
            <div>{periodRange}</div>
          </div>
        </div>

        {/* Main Swiss Grid — dedicated balanced layout for 1:1 square so zero overflow */}
        {isSquare ? (
          <div className="flex flex-col justify-between flex-1 py-4 gap-4 min-h-0">
            <div className="grid grid-cols-12 gap-6 items-center">
              <div className="col-span-7 space-y-2.5">
                <div className="font-mono text-[17px] uppercase tracking-[0.16em]" style={{ color: muted }}>
                  01 / {isEn ? 'TOTAL COMPUTE' : '周期总算力消耗'}
                </div>
                <div className="font-serif font-bold tracking-tighter leading-[0.92]" style={{ fontSize: '124px' }}>
                  <TokenDisplay parts={tokParts} unitColor={accent} unitSize="0.46em" />
                </div>
                <div className="text-[23px] leading-snug font-semibold" style={{ color: muted, ...prettyText }}>
                  {activeHeadline}
                </div>
              </div>
              <div className="col-span-5 pl-6 space-y-3" style={{ borderLeft: `1.5px solid ${border}` }}>
                {[
                  { k: isEn ? 'ACTIVE DAYS' : '活跃天数', v: `${T.active_days}${dayUnit}` },
                  { k: isEn ? 'CACHE HIT' : '缓存重读', v: `${T.cache_share.toFixed(1)}%` },
                  { k: hideUsd ? (isEn ? 'BEST STREAK' : '最长连击') : (roiVal ? (isEn ? 'PLAN ROI' : '回本倍数') : 'EST. API'), v: hideUsd ? `${T.best_streak?.days || 0}${dayUnit}` : (roiVal ? `${roiVal.toFixed(1)}×` : fmtUsd(T.cost, 0)) }
                ].map(m => (
                  <div key={m.k} className="flex items-baseline justify-between gap-2 pb-2" style={{ borderBottom: `1px solid ${border}` }}>
                    <span className="font-mono text-[16px] uppercase tracking-wider" style={{ color: muted }}>{m.k}</span>
                    <span className="font-mono text-[32px] font-extrabold whitespace-nowrap">{m.v}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Full-width aligned Swiss heatmap */}
            <div style={{ borderTop: `1.5px solid ${border}`, borderBottom: `1.5px solid ${border}` }} className="py-3.5 space-y-2">
              <div className="flex justify-between font-mono text-[16px] uppercase tracking-[0.14em]" style={{ color: muted }}>
                <span>02 / {isEn ? 'ACTIVITY HEATMAP' : '肝度贡献热力墙'}</span>
                <span>{isEn ? 'PEAK' : '单日峰值'}: {T.peak_day?.date} ({fmtTok(T.peak_day?.tokens, lang)})</span>
              </div>
              <MiniHeatmap daily={R.daily} since={R.meta.period?.since} until={R.meta.period?.until} palette={hmPal} cols={40} gap={4} fill />
            </div>

            {/* Bottom row: Agents + Model/Persona */}
            <div className="grid grid-cols-12 gap-6 items-end">
              <div className="col-span-7 space-y-2.5">
                <div className="font-mono text-[16px] uppercase tracking-[0.14em]" style={{ color: muted }}>
                  03 / {isEn ? 'AGENT LEDGERS' : '主力 AGENT 占比'}
                </div>
                {topAgents.slice(0, 3).map((a, idx) => (
                  <div key={a.key} className="space-y-1">
                    <div className="flex justify-between font-mono text-[20px] gap-2">
                      <span className="font-bold truncate">0{idx + 1} {a.name}</span>
                      <span className="whitespace-nowrap shrink-0">{fmtTok(a.tokens, lang)} · {a.share_tokens}%</span>
                    </div>
                    <div style={{ background: border }} className="h-2.5 w-full">
                      <div style={{ width: `${Math.max(4, a.share_tokens)}%`, background: idx === 0 ? accent : ink }} className="h-full" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="col-span-5 pl-6 space-y-3" style={{ borderLeft: `1.5px solid ${border}` }}>
                <div>
                  <div className="font-mono text-[15px] uppercase tracking-wider" style={{ color: muted }}>{isEn ? 'TOP MODEL' : '主力模型'}</div>
                  <div className="font-mono text-[23px] font-bold mt-0.5 truncate">{topModelName}</div>
                </div>
                <div>
                  <div className="font-mono text-[15px] uppercase tracking-wider" style={{ color: muted }}>{isEn ? 'ARCHETYPE' : '人格标签'}</div>
                  <div className="font-serif text-[25px] font-bold mt-0.5 truncate" style={{ color: accent }}>{personaName}</div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className={isWide ? 'grid grid-cols-12 gap-10 flex-1 py-7 items-center' : 'flex flex-col justify-between flex-1 py-6 gap-6'}>
            <div className={isWide ? 'col-span-7 space-y-5' : 'space-y-5'}>
              <div className="font-mono text-[20px] uppercase tracking-[0.16em]" style={{ color: muted }}>
                01 / {isEn ? 'TOTAL COMPUTE CONSUMED' : '周期总算力消耗'}
              </div>
              <div className="font-serif font-bold tracking-tighter leading-[0.9]" style={{ fontSize: isWide ? '138px' : '168px' }}>
                <TokenDisplay parts={tokParts} unitColor={accent} unitSize="0.45em" />
              </div>
              <div className="text-[28px] leading-snug font-semibold" style={{ color: muted, ...prettyText }}>
                {activeHeadline}
              </div>
              <div style={{ borderTop: `1.5px solid ${border}`, borderBottom: `1.5px solid ${border}` }} className="grid grid-cols-3 divide-x py-5">
                {[
                  { k: isEn ? 'ACTIVE DAYS' : '活跃天数', v: `${T.active_days}${dayUnit}` },
                  { k: isEn ? 'CACHE HIT' : '缓存重读', v: `${T.cache_share.toFixed(1)}%` },
                  { k: hideUsd ? (isEn ? 'BEST STREAK' : '最长连击') : (roiVal ? (isEn ? 'PLAN ROI' : '回本倍数') : 'EST. API'), v: hideUsd ? `${T.best_streak?.days || 0}${dayUnit}` : (roiVal ? `${roiVal.toFixed(1)}×` : fmtUsd(T.cost, 0)) }
                ].map((m, i) => (
                  <div key={m.k} style={{ borderColor: border }} className={i > 0 ? 'pl-6' : ''}>
                    <div className="font-mono text-[18px] uppercase tracking-wider" style={{ color: muted }}>{m.k}</div>
                    <div className="font-mono text-[42px] font-extrabold mt-1 whitespace-nowrap">{m.v}</div>
                  </div>
                ))}
              </div>
            </div>

            {!isWide && (
              <div style={{ borderBottom: `1.5px solid ${border}` }} className="pb-5 flex flex-col gap-3">
                <div className="flex justify-between font-mono text-[18px] uppercase tracking-[0.16em]" style={{ color: muted }}>
                  <span>02 / {isEn ? 'ACTIVITY HEATMAP' : '肝度贡献热力墙'}</span>
                  <span>{isEn ? 'PEAK' : '单日峰值'}: {T.peak_day?.date} ({fmtTok(T.peak_day?.tokens, lang)})</span>
                </div>
                <MiniHeatmap daily={R.daily} since={R.meta.period?.since} until={R.meta.period?.until} palette={hmPal} cols={40} gap={4} fill />
              </div>
            )}

            <div className={isWide ? 'col-span-5 pl-8 space-y-5' : 'space-y-4'} style={isWide ? { borderLeft: `1.5px solid ${border}` } : {}}>
              <div className="font-mono text-[20px] uppercase tracking-[0.16em]" style={{ color: muted }}>
                {isWide ? '02' : '03'} / {isEn ? 'AGENT LEDGERS' : '主力 AGENT 占比'}
              </div>
              <div className="space-y-3.5">
                {topAgents.slice(0, 4).map((a, idx) => (
                  <div key={a.key} className="space-y-1.5">
                    <div className="flex justify-between font-mono text-[23px] gap-3">
                      <span className="font-bold truncate">0{idx + 1} {a.name}</span>
                      <span className="whitespace-nowrap shrink-0">{fmtTok(a.tokens, lang)} · {a.share_tokens}%</span>
                    </div>
                    <div style={{ background: border }} className="h-3 w-full">
                      <div style={{ width: `${Math.max(4, a.share_tokens)}%`, background: idx === 0 ? accent : ink }} className="h-full" />
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ borderTop: `1.5px solid ${border}` }} className="pt-4 flex items-baseline justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-mono text-[17px] uppercase tracking-wider" style={{ color: muted }}>{isEn ? 'TOP MODEL' : '主力模型'}</div>
                  <div className="font-mono text-[27px] font-bold mt-1 truncate">{topModelName}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-[17px] uppercase tracking-wider" style={{ color: muted }}>{isEn ? 'ARCHETYPE' : '人格标签'}</div>
                  <div className="font-serif text-[27px] font-bold mt-1" style={{ color: accent }}>{personaName}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div style={{ borderTop: `2px solid ${ink}`, color: muted }} className={`${isSquare ? 'pt-3 text-[16px]' : 'pt-4 text-[18px]'} flex justify-between font-mono tracking-[0.14em] uppercase shrink-0`}>
          <span>{stampText}</span>
          <span>{R.agents.length} AGENTS · {T.models_count} MODELS</span>
        </div>
      </div>
    );
  }

  /* ============================================================================
     STYLE 4: BOARDING PASS (Perforated Travel Ticket / Time Pass)
     ============================================================================ */
  if (styleId === 'boarding') {
    const outerBg = cardDark
      ? 'linear-gradient(145deg, #0b1120 0%, #111827 100%)'
      : 'linear-gradient(145deg, #dbeafe 0%, #e0e7ff 50%, #f3e8ff 100%)';
    const cardBg = cardDark ? '#141c2f' : '#ffffff';
    const ink = cardDark ? '#f8fafc' : '#0f172a';
    const muted = cardDark ? '#94a3b8' : '#64748b';
    const accent = cardDark ? '#38bdf8' : '#2563eb';
    const notchBg = cardDark ? '#0d1424' : '#e0e7ff';
    const border = cardDark ? 'rgba(148,163,184,0.22)' : '#e2e8f0';

    if (slide !== 'hero') {
      const compactPad = isWide || isSquare;
      return (
        <div style={{ width: `${width}px`, height: `${height}px`, background: outerBg }} className={`${compactPad ? 'p-8' : 'p-12'} flex items-center justify-center select-none overflow-hidden`}>
          <div style={{ background: cardBg, border: `1.5px solid ${border}` }} className={`w-full h-full rounded-[36px] ${compactPad ? 'p-9' : 'p-12'} flex flex-col justify-between shadow-2xl overflow-hidden`}>
            <div className="flex justify-between items-center font-mono text-[19px] tracking-[0.16em] uppercase shrink-0" style={{ color: accent }}>
              <span>✈ AGENTRECEIPT PASS · {periodLabel}</span>
              <span style={{ color: muted }}>{displayHandle || `DAY ${R.first_use?.day_number || T.active_days}`}</span>
            </div>
            <div className={`flex-1 min-h-0 ${compactPad ? 'py-5' : 'py-8'}`}>
              {renderSlideBody({ ink, muted, accent, panelBg: cardDark ? 'rgba(255,255,255,0.04)' : '#f8fafc', borderCol: border, mono: 'var(--font-mono)' })}
            </div>
            <div className="flex justify-between items-center font-mono text-[17px] shrink-0" style={{ color: muted }}>
              <span>{stampText}</span>
              <span>{periodRange}</span>
            </div>
          </div>
        </div>
      );
    }

    const fromCode = (R.meta.period?.since || '2026-01-01').slice(5).replace('-', '.');
    const toCode = (R.meta.period?.until || '2026-12-27').slice(5).replace('-', '.');
    const dayTag = R.first_use?.in_window
      ? `WINDOW · ${T.active_days}D`
      : `DAY ${R.first_use?.day_number || T.active_days}`;

    return (
      <div style={{ width: `${width}px`, height: `${height}px`, background: outerBg }} className="p-10 flex flex-col items-center justify-center select-none overflow-hidden">
        <div
          style={{ background: cardBg, color: ink, boxShadow: '0 32px 70px rgba(15,23,42,0.18)' }}
          className={isWide ? 'w-full h-full rounded-[36px] grid grid-cols-12 overflow-hidden relative' : 'w-full h-full rounded-[36px] flex flex-col justify-between overflow-hidden relative'}
        >
          <div className={isWide ? 'col-span-8 p-10 flex flex-col justify-between' : `flex-1 ${isSquare ? 'p-8' : 'p-11'} flex flex-col justify-between`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div style={{ background: accent }} className="w-12 h-12 rounded-2xl text-white font-mono font-black text-[22px] flex items-center justify-center">AR</div>
                <div>
                  <div className="font-mono text-[20px] font-bold tracking-[0.14em] uppercase" style={{ color: accent }}>BOARDING PASS · {periodLabel}</div>
                  <div className="text-[19px]" style={{ color: muted }}>{isEn ? 'AI CODING LOGBOOK' : 'AI 编程时光登机牌'}</div>
                </div>
              </div>
              <div className="font-mono text-[20px] font-bold px-4 py-1.5 rounded-full whitespace-nowrap" style={{ background: cardDark ? 'rgba(56,189,248,0.15)' : '#eff6ff', color: accent }}>
                {dayTag}
              </div>
            </div>

            {/* Route Display */}
            <div className="flex items-center justify-between my-4">
              <div>
                <div className="font-mono text-[17px] tracking-widest uppercase" style={{ color: muted }}>FROM</div>
                <div className={`font-mono ${isSquare ? 'text-[64px]' : 'text-[76px]'} font-black tracking-tighter leading-none mt-1`}>{fromCode}</div>
                <div className="font-mono text-[19px] mt-1" style={{ color: muted }}>{R.first_use?.first_agent_name || topAgents[0]?.name}</div>
              </div>
              <div className="flex-1 px-7 flex flex-col items-center">
                <div className="font-mono text-[24px] font-bold mb-2 whitespace-nowrap" style={{ color: accent }}>✈ {T.active_days}{dayUnit}</div>
                <div className="w-full border-t-2 border-dashed" style={{ borderColor: accent }} />
                <div className="font-mono text-[18px] mt-2" style={{ color: muted }}>{R.agents.length} AGENTS · {T.models_count} MODELS</div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[17px] tracking-widest uppercase" style={{ color: muted }}>TO</div>
                <div className={`font-mono ${isSquare ? 'text-[64px]' : 'text-[76px]'} font-black tracking-tighter leading-none mt-1`}>{toCode}</div>
                <div className="font-mono text-[19px] mt-1" style={{ color: muted }}>{R.meta.year}</div>
              </div>
            </div>

            {/* Ticket Grid Fields */}
            <div className={`grid grid-cols-3 gap-5 ${isSquare ? 'py-4' : 'py-6'} border-y border-dashed`} style={{ borderColor: border }}>
              <div>
                <div className="font-mono text-[16px] tracking-wider uppercase" style={{ color: muted }}>PASSENGER</div>
                <div className="font-mono text-[26px] font-bold mt-1 truncate">{displayHandle || (isEn ? 'BUILDER' : '代码建造者')}</div>
              </div>
              <div>
                <div className="font-mono text-[16px] tracking-wider uppercase" style={{ color: muted }}>TOKENS</div>
                <div className="font-mono text-[40px] font-black leading-none mt-1 whitespace-nowrap" style={{ color: accent }}>
                  <TokenDisplay parts={tokParts} unitColor={accent} unitSize="0.58em" />
                </div>
              </div>
              <div>
                <div className="font-mono text-[16px] tracking-wider uppercase" style={{ color: muted }}>{hideUsd ? 'CACHE HIT' : (roiVal ? 'PLAN ROI' : 'EST. FARE')}</div>
                <div className="font-mono text-[40px] font-black leading-none mt-1 whitespace-nowrap">{hideUsd ? `${T.cache_share.toFixed(1)}%` : (roiVal ? `${roiVal.toFixed(1)}×` : fmtUsd(T.cost, 0))}</div>
              </div>
              <div>
                <div className="font-mono text-[16px] tracking-wider uppercase" style={{ color: muted }}>GATE (AGENT)</div>
                <div className="font-mono text-[24px] font-bold mt-1 truncate">{topAgents[0]?.name}</div>
              </div>
              <div className="col-span-2">
                <div className="font-mono text-[16px] tracking-wider uppercase" style={{ color: muted }}>SEAT (MODEL)</div>
                <div className="font-mono text-[24px] font-bold mt-1 truncate">{topModelName}</div>
              </div>
            </div>

            <div className={`${isSquare ? 'text-[22px]' : 'text-[25px]'} leading-snug font-medium mt-3`} style={{ color: muted, ...prettyText }}>
              {activeHeadline}
            </div>
          </div>

          <div
            style={{
              background: cardDark ? '#0f172a' : '#f8fafc',
              borderLeft: isWide ? `3px dashed ${border}` : 'none',
              borderTop: isWide ? 'none' : `3px dashed ${border}`
            }}
            className={isWide ? 'col-span-4 p-9 flex flex-col justify-between relative' : `${isSquare ? 'px-8 py-6' : 'p-10'} flex items-center justify-between gap-6 relative`}
          >
            {!isWide && (
              <>
                <div style={{ background: notchBg }} className="w-10 h-10 rounded-full absolute -top-5 -left-5" />
                <div style={{ background: notchBg }} className="w-10 h-10 rounded-full absolute -top-5 -right-5" />
              </>
            )}
            <div className="space-y-3">
              <div className="font-mono text-[20px] font-bold uppercase tracking-[0.14em]" style={{ color: accent }}>{personaName}</div>
              <div className="space-y-1.5 font-mono text-[19px]">
                {topAgents.slice(0, 3).map(a => (
                  <div key={a.key} className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: a.color }} />
                    <span className="font-bold">{a.short}</span>
                    <span style={{ color: muted }}>{a.share_tokens}%</span>
                  </div>
                ))}
              </div>
              {isWide && (
                <div className="pt-4 space-y-2 border-t border-dashed font-mono text-[17px]" style={{ borderColor: border, color: muted }}>
                  <div className="flex justify-between"><span>CACHE</span><strong style={{ color: ink }}>{T.cache_share.toFixed(1)}%</strong></div>
                  <div className="flex justify-between"><span>STREAK</span><strong style={{ color: ink }}>{T.best_streak?.days || 0}{dayUnit}</strong></div>
                  <div className="flex justify-between"><span>PEAK</span><strong style={{ color: ink }}>{fmtTok(T.peak_day?.tokens || 0, lang)}</strong></div>
                </div>
              )}
            </div>
            <div className={isWide ? 'space-y-2.5' : 'flex flex-col items-end space-y-2'}>
              <BarcodeSvg seed={`PASS-${R.meta.year}-${T.tokens}`} color={ink} height={isSquare ? 52 : 64} className={isWide ? 'w-full' : 'w-[280px]'} />
              <div className="font-mono text-[13px] tracking-[0.12em] uppercase whitespace-nowrap" style={{ color: muted }}>{stampText}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     STYLE 5: CYBER TERMINAL (Real CLI cmd, clear STREAK label, zero overflow)
     ============================================================================ */
  if (styleId === 'terminal') {
    const bg = '#050907';
    const panel = '#0a140f';
    const ink = '#d1fae5';
    const accent = '#34d399';
    const amber = '#fbbf24';
    const border = '#143828';
    const monthlyBars = (R.monthly?.tokens_total || []).slice(-12);
    const maxM = Math.max(1, ...monthlyBars);
    const blocks = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
    const sparkline = monthlyBars.map(v => blocks[Math.min(7, Math.floor((v / maxM) * 7.99))]).join(' ');

    if (slide !== 'hero') {
      const compactPad = isWide || isSquare;
      return (
        <div style={{ width: `${width}px`, height: `${height}px`, background: bg, fontFamily: 'var(--font-mono)' }} className={`${compactPad ? 'p-8' : 'p-12'} flex flex-col justify-between crt-scanlines select-none overflow-hidden`}>
          <div style={{ borderBottom: `1.5px solid ${border}` }} className="pb-3 flex justify-between items-center text-[19px] shrink-0">
            <span style={{ color: accent }}>AGENTRECEIPT // {slide.toUpperCase()}</span>
            <span style={{ color: amber }}>{displayHandle || periodLabel}</span>
          </div>
          <div className={`flex-1 min-h-0 ${compactPad ? 'py-5' : 'py-7'}`}>
            {renderSlideBody({ ink, muted: '#86efac', accent, panelBg: panel, borderCol: border, mono: 'var(--font-mono)' })}
          </div>
          <div style={{ borderTop: `1.5px solid ${border}`, color: '#4ade80' }} className="pt-3 flex justify-between text-[17px] shrink-0">
            <span>[OK] {stampText}</span>
            <span>{periodRange}</span>
          </div>
        </div>
      );
    }

    return (
      <div
        style={{ width: `${width}px`, height: `${height}px`, background: bg, color: ink, fontFamily: 'var(--font-mono)' }}
        className={`${isSquare ? 'p-7' : 'p-10'} flex flex-col justify-between crt-scanlines select-none overflow-hidden`}
      >
        <div style={{ background: panel, border: `1.5px solid ${border}` }} className={`rounded-3xl ${isSquare ? 'p-8' : 'p-10'} flex-1 flex flex-col justify-between overflow-hidden`}>
          <div>
            <div style={{ borderBottom: `1px solid ${border}` }} className={`${isSquare ? 'pb-3 mb-4' : 'pb-4 mb-6'} flex items-center justify-between text-[20px]`}>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-full bg-rose-500/80" />
                <span className="w-3.5 h-3.5 rounded-full bg-amber-400/80" />
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-400/80" />
                <span className="ml-3 text-[#6ee7b7]">~/agentreceipt — {periodLabel}</span>
              </div>
              <span style={{ color: amber }}>{displayHandle || '100% LOCAL'}</span>
            </div>

            <div className={`${isSquare ? 'text-[19px] mb-3' : 'text-[21px] mb-4'} text-[#6ee7b7] truncate`}>$ {realCliCmd}</div>
            <div className={isWide ? 'grid grid-cols-12 gap-8 items-start mt-4' : `${isSquare ? 'space-y-4 mt-2' : 'space-y-7 mt-4'}`}>
              <div className={isWide ? 'col-span-5 space-y-5' : `${isSquare ? 'space-y-3' : 'space-y-5'}`}>
                <div>
                  <div className="text-[18px] text-[#6ee7b7] uppercase tracking-widest">TOTAL_TOKENS</div>
                  <div style={{ color: accent, fontSize: isWide ? '110px' : (isSquare ? '112px' : '140px') }} className="font-black leading-none tracking-tighter mt-1">
                    <TokenDisplay parts={tokParts} unitColor={accent} unitSize="0.54em" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3.5">
                  <div style={{ border: `1px solid ${border}` }} className="p-3.5 rounded-xl">
                    <div className="text-[16px] text-[#6ee7b7]">ACTIVE_DAYS</div>
                    <div className="text-[32px] font-bold mt-1 whitespace-nowrap">
                      {T.active_days}{dayUnit}
                    </div>
                    <div className="text-[15px] text-[#fbbf24] mt-0.5">STREAK {T.best_streak?.days || 0}{dayUnit}</div>
                  </div>
                  <div style={{ border: `1px solid ${border}` }} className="p-3.5 rounded-xl">
                    <div className="text-[16px] text-[#6ee7b7]">{hideUsd ? 'CACHE_READ' : (roiVal ? 'PLAN_ROI' : 'EST_API_USD')}</div>
                    <div className="text-[32px] font-bold mt-1 whitespace-nowrap" style={{ color: amber }}>
                      {hideUsd ? `${T.cache_share.toFixed(1)}%` : (roiVal ? `${roiVal.toFixed(1)}×` : fmtUsd(T.cost, 0))}
                    </div>
                    <div className="text-[15px] text-[#6ee7b7] mt-0.5">CACHE {T.cache_share.toFixed(1)}%</div>
                  </div>
                </div>
              </div>

              <div className={isWide ? 'col-span-7 space-y-3.5' : `${isSquare ? 'space-y-2.5' : 'space-y-4'}`}>
                <div className="text-[18px] text-[#6ee7b7] uppercase tracking-widest">AGENTS_BREAKDOWN</div>
                {topAgents.slice(0, isWide ? 4 : (isSquare ? 4 : 5)).map(a => (
                  <div key={a.key} className={`${isSquare ? 'text-[20px]' : 'text-[22px]'} flex items-center justify-between gap-4`}>
                    <span className="w-[180px] truncate text-white shrink-0">{a.name}</span>
                    <span style={{ color: accent }} className="tracking-tighter shrink-0">{asciiBar(a.share_tokens, isWide ? 12 : 14)}</span>
                    <span className="text-right text-[#a7f3d0] whitespace-nowrap shrink-0 min-w-[185px]">{fmtTok(a.tokens, lang)} · {a.share_tokens}%</span>
                  </div>
                ))}
                <div style={{ borderTop: `1px dashed ${border}` }} className="pt-3 text-[19px] text-[#a7f3d0] flex justify-between gap-4">
                  <span className="truncate">TOP_MODEL={topModelName}</span>
                  <span className="whitespace-nowrap shrink-0">MODELS={T.models_count}</span>
                </div>
                {monthlyBars.length >= 2 && (
                  <div style={{ border: `1px solid ${border}`, background: 'rgba(52,211,153,0.04)' }} className="rounded-xl px-4 py-2.5 flex items-center justify-between text-[18px]">
                    <span className="text-[#6ee7b7]">TREND_PULSE</span>
                    <span style={{ color: accent }} className="tracking-[0.2em]">{sparkline}</span>
                    <span className="text-[#fbbf24]">PEAK {fmtTok(T.peak_day?.tokens || 0, lang)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className={`${isSquare ? 'space-y-3 mt-3' : 'space-y-4 mt-5'}`}>
            <div style={{ border: `1px solid ${border}`, background: 'rgba(52,211,153,0.08)', ...prettyText }} className={`rounded-xl ${isSquare ? 'p-4 text-[21px]' : 'p-5 text-[24px]'} leading-snug text-[#ecfdf5] font-sans font-medium`}>
              <span style={{ color: amber }} className="font-mono mr-2">&gt;</span>
              {activeHeadline}
            </div>
            <div className="flex justify-between text-[17px] text-[#6ee7b7]">
              <span>[PASS] {stampText}</span>
              <span className="truncate max-w-[46%] text-right">PERSONA: {personaName} · {periodRange}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
     STYLE 1 (DEFAULT): BENTO MINIMAL (Adaptive 1:1 layout, full-width Heatmap)
     ============================================================================ */
  const bg = cardDark ? '#090c10' : '#f6f5f0';
  const tileBg = cardDark ? '#12171f' : '#ffffff';
  const border = cardDark ? '#232c38' : '#e5e2d9';
  const ink = cardDark ? '#f8fafc' : '#111318';
  const muted = cardDark ? '#94a3b8' : '#64748b';
  const accent = cardDark ? '#34d399' : '#059669';
  const accentSoft = cardDark ? 'rgba(52,211,153,0.12)' : 'rgba(5,150,105,0.09)';
  const hmPalette = cardDark
    ? ['#1b232e', '#064e3b', '#047857', '#10b981', '#34d399']
    : ['#ece9e0', '#a7f3d0', '#34d399', '#059669', '#065f46'];

  if (slide !== 'hero') {
    const compactPad = isWide || isSquare;
    return (
      <div style={{ width: `${width}px`, height: `${height}px`, background: bg, color: ink }} className={`${compactPad ? 'p-9' : 'p-14'} flex flex-col justify-between select-none overflow-hidden`}>
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div style={{ background: accent, color: cardDark ? '#052e21' : '#ffffff' }} className="w-11 h-11 rounded-xl font-mono font-extrabold text-[20px] flex items-center justify-center">AR</div>
            <span className="font-mono text-[22px] font-bold tracking-wider">AGENTRECEIPT</span>
          </div>
          <span style={{ background: tileBg, border: `1.5px solid ${border}`, color: muted }} className="rounded-full px-5 py-1.5 font-mono text-[19px]">
            {displayHandle || periodLabel}
          </span>
        </div>
        <div className={`flex-1 min-h-0 ${compactPad ? 'py-5' : 'py-7'}`}>
          {renderSlideBody({ ink, muted, accent, panelBg: tileBg, borderCol: border, mono: 'var(--font-mono)' })}
        </div>
        <div className="flex justify-between items-center font-mono text-[17px] shrink-0" style={{ color: muted }}>
          <span>{stampText}</span>
          <span>{periodRange}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ width: `${width}px`, height: `${height}px`, background: bg, color: ink }}
      className={`${isWide ? 'p-10' : (isSquare ? 'p-8' : 'p-10')} flex flex-col justify-between select-none overflow-hidden`}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3.5">
          <div style={{ background: accent, color: cardDark ? '#052e21' : '#ffffff' }} className="w-12 h-12 rounded-2xl font-mono font-black text-[22px] flex items-center justify-center shadow-sm">AR</div>
          <div>
            <div className="font-mono text-[22px] font-bold tracking-[0.08em]">AGENTRECEIPT</div>
            <div className="font-mono text-[17px]" style={{ color: muted }}>{periodLabel} · {periodRange}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {displayHandle && (
            <span style={{ background: tileBg, border: `1.5px solid ${border}`, color: ink }} className="rounded-full px-5 py-2 font-mono text-[19px] font-semibold">
              {displayHandle}
            </span>
          )}
          <span style={{ background: accentSoft, color: accent }} className="rounded-full px-5 py-2 font-mono text-[18px] font-bold">
            {personaName}
          </span>
        </div>
      </div>

      {/* Bento Modular Grid */}
      <div className={`grid grid-cols-12 ${isSquare ? 'gap-4 my-4' : 'gap-5 my-5'} flex-1 min-h-0`}>
        {/* Hero Token Tile */}
        <div
          style={{ background: tileBg, border: `1.5px solid ${border}` }}
          className={`${isWide ? 'col-span-7 p-8' : (isSquare ? 'col-span-12 p-6' : 'col-span-12 p-7')} rounded-[28px] flex flex-col justify-between`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-mono text-[18px] uppercase tracking-[0.14em]" style={{ color: muted }}>
                {isEn ? 'TOTAL TOKENS CONSUMED' : '总计消耗 TOKEN'}
              </div>
              <div className="font-mono font-black tracking-tighter leading-none mt-1.5" style={{ fontSize: isWide ? '118px' : (isSquare ? '106px' : '132px'), color: accent }}>
                <TokenDisplay parts={tokParts} unitColor={accent} unitSize="0.54em" />
              </div>
            </div>
            {!hideUsd && (
              <div className="text-right shrink-0">
                <div className="font-mono text-[17px] uppercase tracking-wider" style={{ color: muted }}>
                  {roiVal ? (isEn ? 'PLAN ROI' : '回本倍数') : (isEn ? 'EST. API VALUE' : 'API 估算价值')}
                </div>
                <div className={`font-mono ${isSquare ? 'text-[46px]' : 'text-[52px]'} font-black leading-none mt-2 whitespace-nowrap`} style={{ color: ink }}>
                  {roiVal ? `${roiVal.toFixed(1)}×` : fmtUsd(T.cost, 0)}
                </div>
                {roiVal && <div className="font-mono text-[18px] mt-1" style={{ color: muted }}>{fmtUsd(T.cost, 0)} API</div>}
              </div>
            )}
          </div>

          <div className={`${isSquare ? 'text-[22px] mt-2' : 'text-[26px] mt-3'} leading-snug font-semibold`} style={{ color: muted, ...prettyText }}>
            {activeHeadline}
          </div>

          <div className={`grid grid-cols-4 gap-3 ${isSquare ? 'mt-3' : 'mt-4'}`}>
            {[
              { k: isEn ? 'ACTIVE' : '活跃天数', v: `${T.active_days}${dayUnit}` },
              { k: isEn ? 'STREAK' : '最长连击', v: `${T.best_streak?.days || 0}${dayUnit}` },
              { k: isEn ? 'CACHE' : '缓存重读', v: `${T.cache_share.toFixed(1)}%` },
              { k: isEn ? 'MODELS' : '模型数', v: `${T.models_count}` }
            ].map(s => (
              <div key={s.k} style={{ background: bg, border: `1px solid ${border}` }} className={`${isSquare ? 'p-3' : 'p-3.5'} rounded-2xl`}>
                <div className="font-mono text-[16px] uppercase tracking-wider" style={{ color: muted }}>{s.k}</div>
                <div className={`font-mono ${isSquare ? 'text-[28px]' : 'text-[32px]'} font-extrabold mt-0.5 whitespace-nowrap`}>{s.v}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Agent Roster Tile */}
        <div
          style={{ background: tileBg, border: `1.5px solid ${border}` }}
          className={`${isWide ? 'col-span-5 p-8' : (isSquare ? 'col-span-6 p-5' : 'col-span-12 p-7')} rounded-[28px] flex flex-col justify-between`}
        >
          <div className="flex justify-between items-center mb-2">
            <span className="font-mono text-[17px] uppercase tracking-[0.14em]" style={{ color: muted }}>
              {isEn ? 'AGENT BREAKDOWN' : 'AGENT 账本排行'}
            </span>
            <span className="font-mono text-[17px] font-bold" style={{ color: accent }}>{R.agents.length} AGENTS</span>
          </div>
          <div className={isSquare ? 'space-y-2.5' : 'space-y-3.5'}>
            {topAgents.slice(0, isSquare ? 3 : 4).map(a => (
              <div key={a.key} className="space-y-1">
                <div className={`flex justify-between items-baseline font-mono ${isSquare ? 'text-[20px]' : 'text-[23px]'} gap-2`}>
                  <span className="flex items-center gap-2 font-bold truncate">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: a.color }} />
                    {a.name}
                  </span>
                  <span style={{ color: muted }} className={`${isSquare ? 'text-[18px]' : 'text-[20px]'} whitespace-nowrap shrink-0`}>
                    <strong style={{ color: ink }}>{fmtTok(a.tokens, lang)}</strong> · {a.share_tokens}%
                  </span>
                </div>
                <div style={{ background: bg }} className="h-3 rounded-full overflow-hidden">
                  <div style={{ width: `${Math.max(4, a.share_tokens)}%`, background: a.color }} className="h-full rounded-full" />
                </div>
              </div>
            ))}
          </div>
          <div style={{ borderTop: `1px solid ${border}` }} className={`pt-3 mt-3 flex justify-between items-center font-mono ${isSquare ? 'text-[17px]' : 'text-[20px]'} gap-2`}>
            <span style={{ color: muted }} className="shrink-0">{isEn ? 'TOP MODEL' : '主力模型'}</span>
            <span className="font-bold truncate">{topModelName} ({T.top_model_share}%)</span>
          </div>
        </div>

        {/* Mini Activity Heatmap Strip (Full width in portrait; right side in 1:1 square!) */}
        {!isWide && (
          <div
            style={{ background: tileBg, border: `1.5px solid ${border}` }}
            className={`${isSquare ? 'col-span-6 p-5' : 'col-span-12 p-6'} rounded-[28px] flex flex-col justify-between`}
          >
            <div className="flex justify-between items-center mb-3 gap-2">
              <span className="font-mono text-[17px] uppercase tracking-[0.14em]" style={{ color: muted }}>
                {isEn ? 'CONTRIBUTION WALL' : '肝度贡献热力墙'}
              </span>
              <span className="font-mono text-[16px] truncate" style={{ color: muted }}>
                {isEn ? 'PEAK' : '峰值'}: <strong style={{ color: ink }}>{fmtTok(T.peak_day?.tokens, lang)}</strong>
              </span>
            </div>
            <div className="w-full my-auto">
              <MiniHeatmap
                daily={R.daily}
                since={R.meta.period?.since}
                until={R.meta.period?.until}
                palette={hmPalette}
                cols={isSquare ? 22 : (isStory ? 38 : 40)}
                gap={isSquare ? 4 : 4}
                fill
              />
            </div>
            {isSquare && (
              <div className="font-mono text-[15px] flex justify-between pt-3 mt-2" style={{ borderTop: `1px solid ${border}`, color: muted }}>
                <span>{R.meta.period?.since}</span>
                <span>{R.meta.period?.until}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Verified Footer */}
      <div className="flex items-center justify-between font-mono text-[17px] shrink-0" style={{ color: muted }}>
        <span className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: accent }} />
          {stampText}
        </span>
        <span>npx github:emmmdty/agentreceipt</span>
      </div>
    </div>
  );
}
