import React from 'react';
import { fmtTok, fmtUsd, fmtInt, maskModelName, redactText } from '@/lib/utils.js';

const PALETTES = {
  monograph: {
    bg: '#F3F1EC',
    card: '#F9F7F2',
    cardAlt: '#ECE8DF',
    ink: '#121211',
    soft: '#4D4B45',
    dim: '#7B776D',
    accent: '#C9341E',
    accent2: '#121211',
    rule: '#181715',
    line: 'rgba(18,18,17,0.16)',
    heat: ['#E3DFD5', '#C8C3B8', '#7D7970', '#262522', '#C9341E'],
    serif: '"Songti SC", "Noto Serif SC", Georgia, serif',
    sans: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, Menlo, monospace'
  },
  atlas: {
    bg: '#EFEAD8',
    card: '#F6F2E4',
    cardAlt: '#E7DFC8',
    ink: '#0E1525',
    soft: '#3D4A63',
    dim: '#6C778D',
    accent: '#1E3E8A',
    accent2: '#A67936',
    rule: '#1E3E8A',
    line: 'rgba(30,62,138,0.22)',
    heat: ['#DFD8C0', '#B8C4DE', '#6A85BD', '#1E3E8A', '#A67936'],
    serif: '"Songti SC", "Noto Serif SC", Georgia, serif',
    sans: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, Menlo, monospace'
  },
  zine: {
    bg: '#F7EC59',
    card: '#FFFDF7',
    cardAlt: '#2EE59D',
    ink: '#0D0D10',
    soft: '#27272A',
    dim: '#52525B',
    accent: '#4F1CFF',
    accent2: '#FF4F2B',
    rule: '#0D0D10',
    line: 'rgba(13,13,16,0.2)',
    heat: ['#EAE6D9', '#C4B5FD', '#7C5CFF', '#4F1CFF', '#FF4F2B'],
    serif: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    sans: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, Menlo, monospace'
  }
};

function buildCalendarCols(daily = [], year = 2026) {
  const map = new Map((daily || []).map(d => [d.date, Number(d.tokens) || 0]));
  const max = Math.max(...[...map.values()], 1);
  const start = new Date(`${year}-01-01T12:00:00Z`);
  const endIso = daily.length ? daily[daily.length - 1].date : `${year}-12-31`;
  const end = new Date(`${endIso}T12:00:00Z`);
  const cells = [];
  const pad = start.getUTCDay();
  for (let i = 0; i < pad; i++) cells.push({ empty: true });
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    const v = map.get(iso) || 0;
    let lvl = 0;
    if (v > 0) {
      const r = Math.log10(v + 1) / Math.log10(max + 1);
      lvl = r > 0.86 ? 4 : (r > 0.72 ? 3 : (r > 0.56 ? 2 : 1));
    }
    cells.push({ iso, v, lvl });
  }
  return cells;
}

function MiniHeatmap({ daily, year, heat, cellHeight = 14 }) {
  const cells = buildCalendarCols(daily, year);
  const cols = Math.ceil(cells.length / 7);
  return (
    <div style={{
      display: 'grid',
      gridAutoFlow: 'column',
      gridTemplateRows: 'repeat(7, 1fr)',
      gridTemplateColumns: `repeat(${cols}, 1fr)`,
      gap: 3,
      height: cellHeight * 7 + 18
    }}>
      {cells.map((c, idx) => (
        <div
          key={idx}
          style={{
            background: c.empty ? 'transparent' : heat[c.lvl],
            borderRadius: 1
          }}
        />
      ))}
    </div>
  );
}

function Mini24h({ hourly = [], peakHour = 10, P, height = 110 }) {
  const arr = hourly.length === 24 ? hourly : Array(24).fill(0);
  const max = Math.max(...arr, 1);
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(24, 1fr)', gap: 4, alignItems: 'end', height, borderBottom: `2px solid ${P.rule}` }}>
        {arr.map((v, i) => (
          <div
            key={i}
            style={{
              height: `${Math.max(5, Math.round((v / max) * 100))}%`,
              background: i === peakHour ? P.accent2 : (i < 5 ? P.dim : P.ink)
            }}
          />
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: P.mono, fontSize: 16, color: P.dim, marginTop: 8 }}>
        <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span>
      </div>
    </div>
  );
}

function AtlasOrbitalMark({ agents = [], cacheShare = 0, P, size = 240 }) {
  const orbits = [
    { r: 34, ang: -0.7, sz: 7.5, col: P.accent2 },
    { r: 54, ang: 0.65, sz: 6, col: P.accent },
    { r: 74, ang: 2.3, sz: 5, col: P.accent },
    { r: 94, ang: -2.2, sz: 4, col: P.soft },
    { r: 94, ang: 1.45, sz: 4, col: P.soft },
    { r: 74, ang: -1.45, sz: 3, col: P.dim }
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 220 220" style={{ display: 'block', flexShrink: 0 }}>
      <line x1="12" y1="110" x2="208" y2="110" stroke={P.line} strokeWidth="1" />
      <line x1="110" y1="12" x2="110" y2="208" stroke={P.line} strokeWidth="1" />
      {[34, 54, 74, 94].map((r, i) => (
        <circle key={r} cx="110" cy="110" r={r} fill="none" stroke={P.accent} strokeWidth={i === 3 ? 1.5 : 1} strokeDasharray={i === 1 ? '4 4' : undefined} opacity={i === 3 ? 0.85 : 0.45} />
      ))}
      <ellipse cx="110" cy="110" rx="98" ry="38" transform="rotate(-24 110 110)" fill="none" stroke={P.accent2} strokeWidth="1.4" />
      <circle cx="110" cy="110" r="18" fill={P.accent} />
      <text x="110" y="114" fill={P.bg} fontSize="10" fontFamily={P.mono} fontWeight="700" textAnchor="middle">{Number(cacheShare).toFixed(0)}%</text>
      {agents.slice(0, 6).map((a, idx) => {
        const o = orbits[idx];
        const x = 110 + Math.cos(o.ang) * o.r;
        const y = 110 + Math.sin(o.ang) * o.r;
        return <circle key={a.key || idx} cx={x} cy={y} r={o.sz} fill={o.col} />;
      })}
    </svg>
  );
}

export function ShareCardCanvas({
  report: R,
  themeId = 'monograph',
  kind = 'cover',
  lang = 'zh',
  hideUsd = false,
  hideModels = false,
  hidePersonal = true,
  handle = '',
  paidUsd = 0,
  width = 1080,
  height = 1440
}) {
  const isEn = lang === 'en';
  const P = PALETTES[themeId] || PALETTES.monograph;
  const isZine = themeId === 'zine';
  const isAtlas = themeId === 'atlas';
  const T = R.totals || {};
  const agents = R.agents || [];
  const models = R.models || [];
  const periodLbl = isEn ? (R.meta?.period?.label_en || String(R.meta?.year)) : (R.meta?.period?.label_zh || `${R.meta?.year} 年度`);
  const personaName = isEn ? (R.persona?.en || 'THE STEADY BUILDER') : (R.persona?.name || '稳健建造者');
  const secondaryName = R.persona?.secondary ? (isEn ? R.persona.secondary.en : R.persona.secondary.name) : '';
  const topModel = maskModelName(T.top_model, 0, { hideModels, lang });
  const roi = (!hideUsd && paidUsd > 0 && T.cost > 0) ? (T.cost / paidUsd) : 0;
  const peakHour = R.profile?.rhythm?.peak_hour;
  const peakStr = peakHour != null ? `${String(peakHour).padStart(2, '0')}:00` : '—';
  const latestNight = R.profile?.rhythm?.latest_night || '—';
  const toolsTotal = R.profile?.collaboration?.tool_calls_total;
  const subagentsTotal = R.profile?.collaboration?.subagents_total;
  const highReason = R.profile?.collaboration?.reasoning_effort?.high_share;
  const quotes = hidePersonal ? [] : (R.profile?.collaboration?.quotes || []).slice(0, 3);
  const tagline = redactText(isEn ? (R.persona?.tagline_en || R.persona?.tagline) : R.persona?.tagline, { hideUsd, hideModels, models, lang, redactVendors: hideModels });

  const outerStyle = {
    width,
    height: kind === 'long' ? 'auto' : height,
    minHeight: kind === 'long' ? 2200 : height,
    background: P.bg,
    color: P.ink,
    fontFamily: P.sans,
    padding: kind === 'landscape' ? '44px 56px' : (kind === 'long' ? '56px 52px' : '52px 52px'),
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden'
  };

  const frameBox = isZine
    ? { background: P.card, border: `4px solid ${P.rule}`, boxShadow: `8px 8px 0 ${P.rule}`, padding: 32 }
    : (isAtlas
      ? { background: P.card, border: `2px solid ${P.rule}`, padding: 30 }
      : { background: 'transparent', borderTop: `2px solid ${P.rule}`, borderBottom: `2px solid ${P.rule}`, padding: '26px 0' });

  const HeaderStrip = ({ rightText }) => (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      paddingBottom: 18,
      borderBottom: isZine ? `4px solid ${P.rule}` : `2px solid ${P.rule}`,
      fontFamily: P.mono, fontSize: 18, fontWeight: 700,
      color: isAtlas ? P.accent : P.ink
    }}>
      <span>{isZine ? 'AGENTRECEIPT ZINE' : (isAtlas ? 'AGENTRECEIPT ATLAS' : 'AGENTRECEIPT MONOGRAPH')} · {R.meta?.year}</span>
      <span>{rightText || (handle ? handle : periodLbl)}</span>
    </div>
  );

  const FooterStrip = () => (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      paddingTop: 18,
      borderTop: isZine ? `4px solid ${P.rule}` : `1.5px solid ${P.rule}`,
      fontFamily: P.mono, fontSize: 17, color: P.dim
    }}>
      <span>{isEn ? '100% LOCAL · ZERO UPLOAD' : '100% 本地只读 · 零上传'}</span>
      <span style={{ color: P.ink, fontWeight: 700 }}>npx github:emmmdty/agentreceipt</span>
    </div>
  );

  /* ==================== 1. LANDSCAPE 16:9 (X / YouTube / Blog) ==================== */
  if (kind === 'landscape') {
    return (
      <div style={outerStyle}>
        <HeaderStrip />
        <div style={{ display: 'grid', gridTemplateColumns: '1.22fr 0.78fr', gap: 40, alignItems: 'center', flex: 1, padding: '20px 0' }}>
          <div style={isZine ? { background: P.accent, color: '#fff', border: `4px solid ${P.rule}`, boxShadow: `8px 8px 0 ${P.rule}`, padding: 32 } : {}}>
            <div style={{ fontFamily: P.mono, fontSize: 16, color: isZine ? '#F7EC59' : P.dim, marginBottom: 10 }}>
              {isEn ? `${periodLbl} AI COMPUTE LEDGER` : `${periodLbl} · AI 算力账本`}
            </div>
            <div style={{
              fontFamily: P.serif, fontSize: 112, fontWeight: 900, lineHeight: 0.92, letterSpacing: '-0.045em',
              color: isZine ? '#F7EC59' : P.accent, whiteSpace: 'nowrap'
            }}>
              {fmtTok(T.tokens, lang)}
            </div>
            <div style={{ fontFamily: P.serif, fontSize: 38, fontWeight: 800, marginTop: 18, color: isZine ? '#fff' : P.ink }}>
              {personaName}
            </div>
            <div style={{ fontSize: 20, marginTop: 12, color: isZine ? '#E4E4E7' : P.soft, lineHeight: 1.5 }}>
              {agents.slice(0, 3).map(a => `${a.name} ${a.share_tokens}%`).join(' · ')}
            </div>
          </div>

          <div style={{
            ...(isZine ? { background: P.card, border: `4px solid ${P.rule}`, boxShadow: `8px 8px 0 ${P.rule}`, padding: 26 } : { borderLeft: `1.5px solid ${P.line}`, paddingLeft: 32 }),
            display: 'flex', flexDirection: 'column', gap: 14, fontFamily: P.mono
          }}>
            {[
              { k: isEn ? 'ACTIVE DAYS' : '活跃天数', v: `${T.active_days}d · ${T.best_streak?.days || 0}d streak` },
              { k: isEn ? 'CACHE REUSE' : '缓存重读', v: `${Number(T.cache_share).toFixed(1)}%`, hi: true },
              !hideUsd ? { k: isEn ? 'EST. API VALUE' : 'API 估算价值', v: roi >= 1.2 ? `${fmtUsd(T.cost, 0)} (${roi.toFixed(1)}×)` : fmtUsd(T.cost, 0) } : null,
              toolsTotal ? { k: isEn ? 'TOOL CALLS' : '工具调用', v: fmtInt(toolsTotal) } : null,
              subagentsTotal ? { k: isEn ? 'SUBAGENTS' : '子代理调度', v: fmtInt(subagentsTotal) } : null,
              !hideModels ? { k: isEn ? 'TOP MODEL' : '主力模型', v: topModel } : null
            ].filter(Boolean).map(r => (
              <div key={r.k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: `1px solid ${P.line}`, paddingBottom: 10 }}>
                <span style={{ fontSize: 15, color: P.dim }}>{r.k}</span>
                <b style={{ fontSize: 22, color: r.hi ? P.accent : P.ink, whiteSpace: 'nowrap' }}>{r.v}</b>
              </div>
            ))}
          </div>
        </div>
        <FooterStrip />
      </div>
    );
  }

  /* ==================== 2. LONG-SCROLL FULL YEARBOOK PNG (1080px wide) ==================== */
  if (kind === 'long') {
    const maxA = Math.max(...agents.map(a => a.tokens), 1);
    const letter = R.profile?.narrative?.ai_letter;
    const paras = letter ? (isEn ? letter.paragraphs_en : letter.paragraphs) || [] : [];
    return (
      <div style={outerStyle}>
        <HeaderStrip rightText={isEn ? 'FULL ANNUAL SCROLL' : '年度一图流长卷'} />

        {/* Block 1: Hero */}
        <div style={{ marginTop: 34, ...(isZine ? { background: P.accent, color: '#fff', border: `4px solid ${P.rule}`, boxShadow: `8px 8px 0 ${P.rule}`, padding: 36 } : {}) }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
            <div>
              <div style={{ fontFamily: P.mono, fontSize: 18, color: isZine ? '#F7EC59' : P.dim }}>
                {periodLbl} · {R.meta?.period?.since} — {R.meta?.period?.until}
              </div>
              <div style={{
                fontFamily: P.serif, fontSize: 132, fontWeight: 900, lineHeight: 0.92, letterSpacing: '-0.045em',
                color: isZine ? '#F7EC59' : P.accent, marginTop: 14, whiteSpace: 'nowrap'
              }}>
                {fmtTok(T.tokens, lang)}
              </div>
              <div style={{ fontFamily: P.serif, fontSize: 44, fontWeight: 800, marginTop: 18 }}>
                {personaName}
              </div>
              {secondaryName && (
                <div style={{ fontSize: 22, fontWeight: 700, color: isZine ? '#2EE59D' : P.accent2, marginTop: 8 }}>
                  {isEn ? `Runner-up: ${secondaryName}` : `次原型：${secondaryName}`}
                </div>
              )}
            </div>
            {isAtlas && <AtlasOrbitalMark agents={agents} cacheShare={T.cache_share} P={P} size={230} />}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginTop: 30 }}>
            {[
              { k: isEn ? 'Active Days' : '活跃天数', v: `${T.active_days} 天` },
              { k: isEn ? 'Cache Read' : '缓存重读', v: `${Number(T.cache_share).toFixed(1)}%` },
              { k: hideUsd ? (isEn ? 'Best Streak' : '最长连击') : (isEn ? 'Est. API' : 'API 估算'), v: hideUsd ? `${T.best_streak?.days || 0} 天` : fmtUsd(T.cost, 0) },
              { k: isEn ? 'Subagents' : '子代理', v: subagentsTotal ? fmtInt(subagentsTotal) : `${agents.length} Agents` }
            ].map(item => (
              <div key={item.k} style={{
                background: isZine ? P.card : P.cardAlt,
                color: P.ink,
                border: isZine ? `3px solid ${P.rule}` : `1px solid ${P.line}`,
                padding: '16px 18px'
              }}>
                <div style={{ fontFamily: P.mono, fontSize: 15, color: P.dim }}>{item.k}</div>
                <div style={{ fontFamily: P.mono, fontSize: 30, fontWeight: 800, marginTop: 6, whiteSpace: 'nowrap' }}>{item.v}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Block 2: 365-day Heatmap */}
        <div style={{ marginTop: 38, ...frameBox }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 18 }}>
            <b style={{ fontFamily: P.serif, fontSize: 28 }}>{isEn ? '365-Day Activity Wall' : '全年 365 天肝度日历'}</b>
            <span style={{ fontFamily: P.mono, fontSize: 17, color: P.dim }}>
              {isEn ? `Peak ${fmtTok(T.peak_day?.tokens || 0, 'en')} (${T.peak_day?.date || ''})` : `单日峰值 ${fmtTok(T.peak_day?.tokens || 0, 'zh')}（${T.peak_day?.date || ''}）`}
            </span>
          </div>
          <MiniHeatmap daily={R.daily} year={R.meta?.year} heat={P.heat} cellHeight={14} />
        </div>

        {/* Block 3: Agents */}
        <div style={{ marginTop: 34, ...frameBox }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 18 }}>
            <b style={{ fontFamily: P.serif, fontSize: 28 }}>{isEn ? 'Agent Breakdown' : '主力 AI 工位账目'}</b>
            <span style={{ fontFamily: P.mono, fontSize: 17, color: P.dim }}>{agents.length} Agents · {T.models_count} Models</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {agents.slice(0, 6).map((a, idx) => (
              <div key={a.key} style={{ display: 'grid', gridTemplateColumns: '210px 1fr 165px', gap: 16, alignItems: 'center' }}>
                <b style={{ fontSize: 20, whiteSpace: 'nowrap' }}>{a.name}</b>
                <div style={{ height: 18, background: P.cardAlt, border: isZine ? `2px solid ${P.rule}` : 'none' }}>
                  <div style={{ height: '100%', width: `${Math.max(3, (a.tokens / maxA) * 100)}%`, background: idx === 0 ? P.accent : (idx === 1 && isZine ? P.accent2 : P.ink) }} />
                </div>
                <span style={{ fontFamily: P.mono, fontSize: 19, fontWeight: 700, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {fmtTok(a.tokens, lang)} · {a.share_tokens}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Block 4: 24h Rhythm + Behavior */}
        <div style={{ marginTop: 34, ...frameBox }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 18 }}>
            <b style={{ fontFamily: P.serif, fontSize: 28 }}>{isEn ? '24h Cadence & Telemetry' : '24 小时作息与协作指纹'}</b>
            <span style={{ fontFamily: P.mono, fontSize: 17, color: P.accent }}>
              {isEn ? `Peak ${peakStr} · Latest ${latestNight}` : `峰值 ${peakStr} · 最晚 ${latestNight}`}
            </span>
          </div>
          <Mini24h hourly={R.profile?.rhythm?.hourly} peakHour={peakHour} P={P} height={116} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 22, fontFamily: P.mono }}>
            <div style={{ padding: 14, background: P.cardAlt }}><div style={{ fontSize: 14, color: P.dim }}>{isEn ? 'TOOL CALLS' : '工具调用'}</div><b style={{ fontSize: 26 }}>{toolsTotal ? fmtInt(toolsTotal) : '—'}</b></div>
            <div style={{ padding: 14, background: P.cardAlt }}><div style={{ fontSize: 14, color: P.dim }}>{isEn ? 'HIGH REASONING' : '高推理线程'}</div><b style={{ fontSize: 26 }}>{highReason != null ? `${highReason}%` : '—'}</b></div>
            <div style={{ padding: 14, background: P.cardAlt }}><div style={{ fontSize: 14, color: P.dim }}>{isEn ? 'TOP MODEL' : '主力模型'}</div><b style={{ fontSize: 20, wordBreak: 'break-all' }}>{topModel}</b></div>
          </div>
        </div>

        {/* Block 5: Letter & Quotes */}
        {paras.length > 0 && (
          <div style={{ marginTop: 34, ...frameBox }}>
            <b style={{ fontFamily: P.serif, fontSize: 26, display: 'block', marginBottom: 14 }}>
              {isEn ? 'Year-End Receipt Note' : '年度回执信'}
            </b>
            {paras.slice(0, 3).map((p, i) => (
              <p key={i} style={{ fontFamily: P.serif, fontSize: 20, lineHeight: 1.78, color: P.soft, marginBottom: 12 }}>
                {redactText(p, { hideUsd, hideModels, models, lang, redactVendors: hideModels })}
              </p>
            ))}
            {quotes.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
                {quotes.map((q, i) => (
                  <span key={i} style={{ background: isZine ? P.bg : P.cardAlt, border: isZine ? `2px solid ${P.rule}` : `1px solid ${P.line}`, padding: '8px 14px', fontSize: 17, fontWeight: 700 }}>
                    「{q.text}」×{q.count}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div style={{ marginTop: 36 }}><FooterStrip /></div>
      </div>
    );
  }

  /* ==================== 3. RECEIPT (3:4 or 9:16 Thermal POS) ==================== */
  if (kind === 'receipt') {
    const isTall = height > width * 1.5;
    return (
      <div style={{
        ...outerStyle,
        background: isZine ? P.ink : P.bg,
        padding: isTall ? '72px 64px' : '48px 54px',
        justifyContent: 'center',
        alignItems: 'center'
      }}>
        <div style={{
          width: '100%',
          height: '100%',
          background: '#FCFBF7',
          color: '#111114',
          border: isZine ? '5px solid #0D0D10' : `2px solid ${P.rule}`,
          boxShadow: isZine ? `12px 12px 0 ${P.bg}` : '0 18px 40px rgba(0,0,0,0.08)',
          padding: isTall ? '58px 50px' : '44px 44px',
          fontFamily: P.mono,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}>
          <div style={{ textAlign: 'center', borderBottom: '2.5px dashed #111', paddingBottom: 24 }}>
            <div style={{ fontSize: 17, color: '#666', letterSpacing: '0.18em' }}>*** AI COMPUTE POS ***</div>
            <div style={{ fontSize: 42, fontWeight: 900, letterSpacing: '0.12em', marginTop: 8 }}>AGENTRECEIPT</div>
            <div style={{ fontSize: 18, color: '#555', marginTop: 8 }}>
              {R.meta?.period?.since} — {R.meta?.period?.until}{handle ? ` · ${handle}` : ''}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: isTall ? 20 : 14, margin: '20px 0' }}>
            {agents.slice(0, 5).map(a => (
              <div key={a.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 22, paddingBottom: 12, borderBottom: '1.5px dotted #CCC7BA' }}>
                <span>{a.name} <small style={{ color: '#666', fontSize: 17 }}>({a.active_days}d)</small></span>
                <b style={{ whiteSpace: 'nowrap' }}>{fmtTok(a.tokens, lang)}{!hideUsd ? ` · ${fmtUsd(a.cost, 0)}` : ''}</b>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, paddingBottom: 12, borderBottom: '1.5px dotted #CCC7BA' }}>
              <span>CACHE REUSE</span>
              <b>{Number(T.cache_share).toFixed(1)}%</b>
            </div>
            {subagentsTotal != null && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, paddingBottom: 12, borderBottom: '1.5px dotted #CCC7BA' }}>
                <span>SUBAGENTS / TOOLS</span>
                <b>{fmtInt(subagentsTotal)} / {fmtInt(toolsTotal || 0)}</b>
              </div>
            )}
            {!hideModels && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20 }}>
                <span>TOP MODEL</span>
                <b>{topModel}</b>
              </div>
            )}
          </div>

          <div>
            <div style={{ borderTop: '3px solid #111', borderBottom: '3px solid #111', padding: '20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>TOTAL TOKENS</div>
                <div style={{ fontSize: 16, color: '#555', marginTop: 4 }}>{T.active_days}d · STREAK {T.best_streak?.days || 0}d</div>
              </div>
              <b style={{ fontSize: 58, fontWeight: 900, color: isAtlas ? P.accent : (isZine ? P.accent2 : P.accent), whiteSpace: 'nowrap' }}>
                {fmtTok(T.tokens, lang)}
              </b>
            </div>

            <div style={{
              marginTop: 22, padding: '18px 22px',
              background: isZine ? P.ink : (isAtlas ? P.accent : '#121211'),
              color: isZine ? '#F7EC59' : '#FAF8F4',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 22, fontWeight: 800
            }}>
              <span>{personaName}</span>
              <span style={{ whiteSpace: 'nowrap' }}>
                {hideUsd ? `PEAK ${peakStr}` : (roi >= 1.2 ? `ROI ${roi.toFixed(1)}×` : fmtUsd(T.cost, 0))}
              </span>
            </div>

            <div style={{
              height: 52, marginTop: 24,
              background: 'repeating-linear-gradient(90deg, #111 0 3px, transparent 3px 6px, #111 6px 11px, transparent 11px 14px, #111 14px 16px, transparent 16px 21px)'
            }} />
            <div style={{ textAlign: 'center', fontSize: 15, color: '#666', marginTop: 10 }}>
              npx github:emmmdty/agentreceipt · 0 UPLOAD
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== 4. 3:4 / 1:1 / 9:16 CAROUSEL & COVER SLIDES ==================== */
  const isSquare = Math.abs(width - height) < 40;
  const maxA = Math.max(...agents.map(a => a.tokens), 1);

  if (kind === 'heatmap') {
    const activeMonths = (R.monthly?.labels || []).map((m, i) => ({ m, t: Number(R.monthly.tokens_total?.[i]) || 0 })).filter(x => x.t > 0);
    const maxM = Math.max(...activeMonths.map(x => x.t), 1);
    return (
      <div style={outerStyle}>
        <HeaderStrip rightText={isEn ? '02 / HEATMAP & ARC' : '02 / 肝度与演进'} />
        <div style={{ margin: '26px 0' }}>
          <div style={{ fontFamily: P.serif, fontSize: 56, fontWeight: 900, lineHeight: 1.05, color: isAtlas ? P.accent : P.ink }}>
            {isEn ? `${T.active_days} Active Days` : `${T.active_days} 个并肩作战的日子`}
          </div>
          <div style={{ fontSize: 24, color: P.soft, marginTop: 10 }}>
            {isEn ? `Best streak ${T.best_streak?.days || 0} days · Peak day ${fmtTok(T.peak_day?.tokens || 0, 'en')}` : `最长连续 ${T.best_streak?.days || 0} 天不间断 · 单日峰值 ${fmtTok(T.peak_day?.tokens || 0, 'zh')}`}
          </div>
        </div>
        <div style={frameBox}>
          <MiniHeatmap daily={R.daily} year={R.meta?.year} heat={P.heat} cellHeight={isSquare ? 12 : 16} />
        </div>
        <div style={{ ...frameBox, marginTop: 22 }}>
          <div style={{ fontFamily: P.mono, fontSize: 16, color: P.dim, marginBottom: 14 }}>{isEn ? 'MONTHLY TRAJECTORY' : '月度消耗爬坡'}</div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, activeMonths.length)}, 1fr)`, gap: 12, alignItems: 'end', height: isSquare ? 130 : 210, borderBottom: `2px solid ${P.rule}` }}>
            {activeMonths.map(x => (
              <div key={x.m} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                <span style={{ fontFamily: P.mono, fontSize: 14, color: P.soft, marginBottom: 6 }}>{(x.t / 1e8).toFixed(0)}</span>
                <div style={{ width: '100%', height: `${Math.max(6, Math.round((x.t / maxM) * (isSquare ? 95 : 165)))}px`, background: x.t === maxM ? P.accent : P.ink }} />
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, activeMonths.length)}, 1fr)`, gap: 12, textAlign: 'center', fontFamily: P.mono, fontSize: 14, color: P.dim, marginTop: 8 }}>
            {activeMonths.map(x => <span key={x.m}>{x.m.slice(5)}</span>)}
          </div>
        </div>
        <FooterStrip />
      </div>
    );
  }

  if (kind === 'agents') {
    return (
      <div style={outerStyle}>
        <HeaderStrip rightText={isEn ? '03 / AGENTS & MODELS' : '03 / 工位与模型'} />
        <div style={{ margin: '24px 0' }}>
          <div style={{ fontFamily: P.serif, fontSize: 54, fontWeight: 900, lineHeight: 1.05, color: isAtlas ? P.accent : P.ink }}>
            {isEn ? `${agents.length} Coding Agents` : `${agents.length} 个 AI 工位真实排行`}
          </div>
          <div style={{ fontSize: 22, color: P.soft, marginTop: 10 }}>
            {isEn ? `${T.models_count} models merged across local logs` : `跨工具合并 ${T.models_count} 个模型 · 缓存重读 ${Number(T.cache_share).toFixed(1)}%`}
          </div>
        </div>
        <div style={{ ...frameBox, display: 'flex', flexDirection: 'column', gap: 22 }}>
          {agents.slice(0, 5).map((a, idx) => (
            <div key={a.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, fontWeight: 800, marginBottom: 8 }}>
                <span>{a.name} <small style={{ fontFamily: P.mono, fontSize: 16, color: P.dim }}>{a.active_days}d</small></span>
                <span style={{ fontFamily: P.mono, color: idx === 0 ? P.accent : P.ink }}>{fmtTok(a.tokens, lang)} · {a.share_tokens}%</span>
              </div>
              <div style={{ height: 22, background: P.cardAlt, border: isZine ? `3px solid ${P.rule}` : 'none' }}>
                <div style={{ height: '100%', width: `${Math.max(3, (a.tokens / maxA) * 100)}%`, background: idx === 0 ? P.accent : (idx === 1 && isZine ? P.accent2 : P.ink) }} />
              </div>
            </div>
          ))}
        </div>
        {!hideModels && (
          <div style={{ ...frameBox, marginTop: 22, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {models.slice(0, 4).map((m, idx) => (
              <div key={m.model} style={{ padding: '12px 14px', background: P.cardAlt, border: isZine ? `2px solid ${P.rule}` : `1px solid ${P.line}` }}>
                <div style={{ fontFamily: P.mono, fontSize: 14, color: P.dim }}>#{idx + 1} MODEL</div>
                <div style={{ fontFamily: P.mono, fontSize: 19, fontWeight: 800, marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.model}</div>
                <div style={{ fontFamily: P.mono, fontSize: 16, color: P.accent, marginTop: 4 }}>{fmtTok(m.tokens, lang)} · {m.share}%</div>
              </div>
            ))}
          </div>
        )}
        <FooterStrip />
      </div>
    );
  }

  if (kind === 'rhythm') {
    return (
      <div style={outerStyle}>
        <HeaderStrip rightText={isEn ? '04 / RHYTHM & CRAFT' : '04 / 作息与协作'} />
        <div style={{ margin: '24px 0' }}>
          <div style={{ fontFamily: P.serif, fontSize: 54, fontWeight: 900, lineHeight: 1.05, color: isAtlas ? P.accent : P.ink }}>
            {isEn ? `Peak ${peakStr} · Latest ${latestNight}` : `峰值 ${peakStr} · 最晚 ${latestNight}`}
          </div>
          <div style={{ fontSize: 22, color: P.soft, marginTop: 10 }}>
            {isEn ? `High reasoning ${highReason ?? 0}% · ${fmtInt(toolsTotal || 0)} tool calls` : `高推理线程 ${highReason ?? 0}% · ${fmtInt(toolsTotal || 0)} 次工具调用`}
          </div>
        </div>
        <div style={frameBox}>
          <Mini24h hourly={R.profile?.rhythm?.hourly} peakHour={peakHour} P={P} height={isSquare ? 150 : 210} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginTop: 22 }}>
          {[
            { k: isEn ? 'Tool Calls' : '工具调用', v: toolsTotal ? fmtInt(toolsTotal) : '—' },
            { k: isEn ? 'Subagents' : '调度子代理', v: subagentsTotal ? fmtInt(subagentsTotal) : '—' },
            { k: isEn ? 'Multi-Agent Days' : '同日多工位', v: `${R.profile?.rhythm?.parallel_agent_share ?? 0}%` },
            { k: isEn ? 'Longest Session' : '最长单会话', v: R.profile?.rhythm?.longest_session_min ? `${(R.profile.rhythm.longest_session_min / 60).toFixed(1)}h` : '—' }
          ].map((x, idx) => (
            <div key={x.k} style={{
              background: isZine && idx === 0 ? P.cardAlt : P.card,
              border: isZine ? `3px solid ${P.rule}` : `1.5px solid ${P.line}`,
              boxShadow: isZine ? `5px 5px 0 ${P.rule}` : 'none',
              padding: '22px 24px'
            }}>
              <div style={{ fontFamily: P.mono, fontSize: 16, color: P.dim }}>{x.k}</div>
              <div style={{ fontFamily: P.mono, fontSize: 42, fontWeight: 900, marginTop: 8, color: idx === 0 ? P.accent : P.ink }}>{x.v}</div>
            </div>
          ))}
        </div>
        <FooterStrip />
      </div>
    );
  }

  if (kind === 'persona') {
    return (
      <div style={outerStyle}>
        <HeaderStrip rightText={isEn ? '05 / ARCHETYPE CARD' : '05 / 年度人格卡'} />
        <div style={{
          margin: '24px 0',
          ...(isZine ? { background: P.accent2, border: `4px solid ${P.rule}`, boxShadow: `8px 8px 0 ${P.rule}`, padding: 34 } : {})
        }}>
          <div style={{ fontFamily: P.mono, fontSize: 17, fontWeight: 800, color: isZine ? P.ink : P.accent }}>
            {isEn ? 'ANNUAL COLLABORATION ARCHETYPE' : '年度 AI 协作人格盖章'}
          </div>
          <div style={{ fontFamily: P.serif, fontSize: isSquare ? 64 : 76, fontWeight: 900, lineHeight: 1.02, marginTop: 12 }}>
            {personaName}
          </div>
          {secondaryName && (
            <div style={{ fontSize: 24, fontWeight: 700, color: isZine ? P.card : P.accent2, marginTop: 14 }}>
              {isEn ? `Secondary: ${secondaryName}` : `次原型：${secondaryName}`}
            </div>
          )}
          <p style={{ fontFamily: P.serif, fontSize: 23, lineHeight: 1.6, marginTop: 20, color: isZine ? P.ink : P.soft }}>
            “{tagline}”
          </p>
        </div>

        <div style={{ ...frameBox, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
          {(R.persona?.evidence || []).slice(0, 4).map(ev => (
            <div key={ev.key} style={{ padding: '14px 16px', background: P.cardAlt }}>
              <div style={{ fontFamily: P.mono, fontSize: 15, color: P.dim }}>{isEn ? ev.label_en : ev.label}</div>
              <div style={{ fontFamily: P.mono, fontSize: 34, fontWeight: 900, color: P.accent, marginTop: 6 }}>{ev.value}</div>
              <div style={{ fontSize: 15, color: P.soft, marginTop: 4 }}>{isEn ? ev.detail_en : ev.detail}</div>
            </div>
          ))}
        </div>

        {quotes.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
            {quotes.map((q, i) => (
              <span key={i} style={{ background: P.card, border: isZine ? `3px solid ${P.rule}` : `1px solid ${P.line}`, padding: '10px 16px', fontSize: 18, fontWeight: 700 }}>
                「{q.text}」×{q.count}
              </span>
            ))}
          </div>
        )}
        <FooterStrip />
      </div>
    );
  }

  /* ==================== DEFAULT: COVER HERO POSTER (3:4 / 1:1 / 9:16) ==================== */
  return (
    <div style={outerStyle}>
      <HeaderStrip rightText={periodLbl} />

      <div style={{
        margin: '24px 0',
        ...(isZine ? { background: P.accent, color: '#fff', border: `4px solid ${P.rule}`, boxShadow: `10px 10px 0 ${P.rule}`, padding: 38 } : {})
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: P.mono, fontSize: 18, color: isZine ? '#F7EC59' : P.dim }}>
              {isEn ? 'ANNUAL AI COMPUTE LEDGER' : '年度 AI 算力账本'}
            </div>
            <div style={{
              fontFamily: P.serif, fontSize: isSquare ? 108 : 134, fontWeight: 900, lineHeight: 0.9, letterSpacing: '-0.05em',
              color: isZine ? '#F7EC59' : P.accent, marginTop: 14, whiteSpace: 'nowrap'
            }}>
              {fmtTok(T.tokens, lang)}
            </div>
            <div style={{ fontFamily: P.serif, fontSize: isSquare ? 40 : 48, fontWeight: 800, marginTop: 20, color: isZine ? '#fff' : P.ink }}>
              {personaName}
            </div>
            <div style={{ fontSize: 22, marginTop: 12, color: isZine ? '#E4E4E7' : P.soft, lineHeight: 1.55, textWrap: 'balance' }}>
              {tagline}
            </div>
          </div>
          {isAtlas && !isSquare && <AtlasOrbitalMark agents={agents} cacheShare={T.cache_share} P={P} size={220} />}
        </div>
      </div>

      {!isSquare && (
        <div style={frameBox}>
          <MiniHeatmap daily={R.daily} year={R.meta?.year} heat={P.heat} cellHeight={14} />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 18, marginTop: 20 }}>
        {[
          { k: isEn ? 'ACTIVE DAYS' : '活跃天数 / 连击', v: `${T.active_days}d · ${T.best_streak?.days || 0}d` },
          { k: hideUsd ? (isEn ? 'CACHE REUSE' : '缓存重读率') : (isEn ? 'EST. API VALUE' : 'API 估算价值'), v: hideUsd ? `${Number(T.cache_share).toFixed(1)}%` : (roi >= 1.2 ? `${fmtUsd(T.cost, 0)} (${roi.toFixed(1)}×)` : fmtUsd(T.cost, 0)) },
          { k: isEn ? 'TOOL CALLS' : '工具调用', v: toolsTotal ? fmtInt(toolsTotal) : `${T.sessions || 0} sess` },
          { k: isEn ? 'SUBAGENTS / PEAK' : '子代理 / 峰值时段', v: subagentsTotal ? `${fmtInt(subagentsTotal)} · ${peakStr}` : peakStr }
        ].map((c, idx) => (
          <div key={c.k} style={{
            background: isZine && idx === 1 ? P.cardAlt : P.card,
            border: isZine ? `3px solid ${P.rule}` : `1.5px solid ${P.line}`,
            boxShadow: isZine ? `5px 5px 0 ${P.rule}` : 'none',
            padding: '20px 24px'
          }}>
            <div style={{ fontFamily: P.mono, fontSize: 15, color: P.dim }}>{c.k}</div>
            <div style={{ fontFamily: P.mono, fontSize: 34, fontWeight: 900, marginTop: 6, color: idx === 1 ? P.accent : P.ink, whiteSpace: 'nowrap' }}>{c.v}</div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 24 }}><FooterStrip /></div>
    </div>
  );
}
