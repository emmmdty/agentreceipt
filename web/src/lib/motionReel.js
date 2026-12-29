// True 12-second 60fps Canvas Motion Reel Engine (supports 9:16 Vertical & 16:9 Landscape)
// Renders theme-cohesive 4-act animated sequences for Monograph, Celestial Atlas, and Zine Cutout.
import { fmtTok, fmtInt, fmtUsd, maskModelName } from './utils.js';

const THEME_PALETTES = {
  monograph: {
    bg: '#F3F1EC',
    bgAlt: '#E8E4DB',
    ink: '#121211',
    muted: '#57544C',
    accent: '#C9341E',
    accent2: '#121211',
    barBg: '#E1DDD3',
    serif: 'Georgia, "Songti SC", "Noto Serif SC", serif',
    sans: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  },
  atlas: {
    bg: '#EFEAD8',
    bgAlt: '#E4DDC6',
    ink: '#0E1525',
    muted: '#3D4A63',
    accent: '#1E3E8A',
    accent2: '#A67936',
    barBg: '#DBD3BC',
    serif: 'Georgia, "Songti SC", "Noto Serif SC", serif',
    sans: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  },
  zine: {
    bg: '#F7EC59',
    bgAlt: '#FFFDF7',
    ink: '#0D0D10',
    muted: '#27272A',
    accent: '#4F1CFF',
    accent2: '#FF4F2B',
    mint: '#2EE59D',
    barBg: '#E6E0CC',
    serif: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    sans: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  }
};

const easeOutCubic = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
const easeOutQuart = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 4);

export const REEL_DURATION_MS = 12000;

export function drawReelFrame(ctx, {
  report: R,
  themeId = 'monograph',
  lang = 'zh',
  aspect = '9:16',
  timeSec = 0,
  hideUsd = false,
  hideModels = false,
  paidUsd = 0,
  handle = ''
}) {
  const isEn = lang === 'en';
  const P = THEME_PALETTES[themeId] || THEME_PALETTES.monograph;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const isLand = aspect === '16:9' || W > H;
  const pad = isLand ? 68 : 48;
  const t = ((timeSec % 12) + 12) % 12;

  const T = R.totals || {};
  const agents = (R.agents || []).slice(0, 5);
  const maxAgent = Math.max(...agents.map(a => Number(a.tokens) || 0), 1);
  const hourly = R.profile?.rhythm?.hourly || Array(24).fill(0);
  const maxH = Math.max(...hourly, 1);
  const peakHour = R.profile?.rhythm?.peak_hour ?? 10;
  const latestNight = R.profile?.rhythm?.latest_night;
  const toolsTotal = R.profile?.collaboration?.tool_calls_total || 0;
  const subagentsTotal = R.profile?.collaboration?.subagents_total || 0;
  const highReason = R.profile?.collaboration?.reasoning_effort?.high_share;
  const roi = (!hideUsd && paidUsd > 0 && T.cost > 0) ? (T.cost / paidUsd) : 0;
  const periodLbl = isEn ? (R.meta?.period?.label_en || String(R.meta?.year)) : (R.meta?.period?.label_zh || `${R.meta?.year} 年度`);

  // Base background
  ctx.save();
  if (themeId === 'zine' && t >= 9) {
    ctx.fillStyle = P.accent;
  } else if (themeId === 'zine' && t >= 6 && t < 9) {
    ctx.fillStyle = P.accent2;
  } else {
    ctx.fillStyle = P.bg;
  }
  ctx.fillRect(0, 0, W, H);

  // Outer theme framing
  if (themeId === 'monograph') {
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(24, 24, W - 48, H - 48);
  } else if (themeId === 'atlas') {
    ctx.strokeStyle = P.accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(22, 22, W - 44, H - 44);
    ctx.strokeStyle = 'rgba(30,62,138,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(32, 32, W - 64, H - 64);
  } else if (themeId === 'zine') {
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, W - 36, H - 36);
  }

  // Header strip
  const headColor = (themeId === 'zine' && t >= 9) ? '#F7EC59' : P.ink;
  ctx.fillStyle = headColor;
  ctx.font = `700 ${isLand ? 16 : 15}px ${P.mono}`;
  ctx.textAlign = 'left';
  ctx.fillText(`AGENTRECEIPT // ${R.meta?.year || 2026}`, pad, pad + 18);
  ctx.textAlign = 'right';
  ctx.fillText(handle ? handle : periodLbl, W - pad, pad + 18);
  ctx.textAlign = 'left';

  // Top horizontal hairline
  ctx.fillStyle = themeId === 'atlas' ? P.accent : headColor;
  ctx.fillRect(pad, pad + 32, W - pad * 2, themeId === 'zine' ? 4 : 1.5);

  // ==================== ACT 1 (0 - 3s): Hero Counter Explosion ====================
  if (t < 3) {
    const p = easeOutQuart(t / 2.0);
    const p2 = easeOutCubic((t - 0.5) / 1.4);
    const curTok = (Number(T.tokens) || 0) * p;
    const tokStr = fmtTok(curTok, lang);

    if (themeId === 'atlas') {
      // Subtle animated orbital rings
      const ox = isLand ? W * 0.76 : W * 0.5;
      const oy = isLand ? H * 0.52 : H * 0.30;
      const rBase = isLand ? 165 : 155;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(t * 0.14);
      [0.4, 0.7, 1].forEach((f, idx) => {
        ctx.strokeStyle = idx === 2 ? 'rgba(30,62,138,0.45)' : 'rgba(30,62,138,0.22)';
        ctx.lineWidth = idx === 2 ? 2 : 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, rBase * f * p, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.strokeStyle = P.accent2;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rBase * 1.08 * p, rBase * 0.42 * p, -0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = P.accent;
      ctx.beginPath();
      ctx.arc(0, 0, 26 * p, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const numY = isLand ? H * 0.50 : (themeId === 'atlas' ? H * 0.62 : H * 0.46);
    ctx.fillStyle = P.muted;
    ctx.font = `600 ${isLand ? 24 : 22}px ${P.sans}`;
    ctx.fillText(isEn ? 'TOTAL AI COMPUTE VOLUME' : '年度 AI 算力总消耗', pad, numY - (isLand ? 110 : 120));

    ctx.fillStyle = themeId === 'zine' ? P.accent : P.accent;
    ctx.font = `900 ${isLand ? 118 : 112}px ${P.serif}`;
    ctx.fillText(tokStr, pad - 4, numY);

    ctx.fillStyle = P.ink;
    ctx.fillRect(pad, numY + 34, (isLand ? W * 0.55 : W - pad * 2) * p, themeId === 'zine' ? 6 : 2.5);

    ctx.globalAlpha = p2;
    ctx.fillStyle = P.ink;
    ctx.font = `700 ${isLand ? 26 : 25}px ${P.sans}`;
    const line1 = isEn
      ? `${T.active_days || 0} active days · ${R.agents?.length || 1} agents · ${(Number(T.cache_share) || 0).toFixed(1)}% cache reuse`
      : `${T.active_days || 0} 个活跃日 · ${R.agents?.length || 1} 个 AI 工位 · 缓存重读 ${(Number(T.cache_share) || 0).toFixed(1)}%`;
    ctx.fillText(line1, pad, numY + 86);

    if (!hideUsd) {
      ctx.fillStyle = themeId === 'zine' ? P.accent2 : P.accent2;
      ctx.font = `800 ${isLand ? 28 : 26}px ${P.mono}`;
      const usdLine = roi >= 1.2
        ? (isEn ? `EST. API ${fmtUsd(T.cost, 0)}  ·  ${roi.toFixed(1)}× ROI` : `估算 API 价值 ${fmtUsd(T.cost, 0)}  ·  回本 ${roi.toFixed(1)}×`)
        : (isEn ? `EST. API VALUE ${fmtUsd(T.cost, 0)}` : `估算 API 价值 ${fmtUsd(T.cost, 0)}`);
      ctx.fillText(usdLine, pad, numY + 136);
    }
    ctx.globalAlpha = 1;
  }

  // ==================== ACT 2 (3 - 6s): Staggered Agent Bars ====================
  else if (t < 6) {
    const lt = t - 3;
    ctx.fillStyle = P.ink;
    ctx.font = `800 ${isLand ? 44 : 42}px ${P.serif}`;
    ctx.fillText(isEn ? 'Who Carried Your Year' : '主力工位真实排行', pad, pad + (isLand ? 105 : 118));

    const startY = pad + (isLand ? 175 : 210);
    const rowGap = isLand ? 84 : 118;
    const barW = W - pad * 2;
    agents.forEach((a, i) => {
      const p = easeOutCubic((lt - i * 0.18) / 0.85);
      const y = startY + i * rowGap;
      ctx.globalAlpha = Math.min(1, p * 1.4);
      ctx.fillStyle = P.ink;
      ctx.font = `700 ${isLand ? 22 : 24}px ${P.sans}`;
      ctx.fillText(a.name, pad, y);

      ctx.textAlign = 'right';
      ctx.font = `700 ${isLand ? 20 : 21}px ${P.mono}`;
      ctx.fillStyle = i === 0 ? P.accent : P.muted;
      ctx.fillText(`${fmtTok(a.tokens, lang)} · ${a.share_tokens}%`, W - pad, y);
      ctx.textAlign = 'left';

      const bh = isLand ? 18 : 24;
      ctx.fillStyle = P.barBg;
      ctx.fillRect(pad, y + 14, barW, bh);
      ctx.fillStyle = i === 0 ? P.accent : (themeId === 'zine' && i === 1 ? P.accent2 : P.ink);
      ctx.fillRect(pad, y + 14, Math.max(8, barW * (a.tokens / maxAgent) * p), bh);
      if (themeId === 'zine') {
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(pad, y + 14, barW, bh);
      }
      ctx.globalAlpha = 1;
    });
  }

  // ==================== ACT 3 (6 - 9s): 24h Rhythm + Tool & Subagent Punch ====================
  else if (t < 9) {
    const lt = t - 6;
    const fg = themeId === 'zine' ? '#0D0D10' : P.ink;
    ctx.fillStyle = fg;
    ctx.font = `800 ${isLand ? 42 : 40}px ${P.serif}`;
    const title3 = isEn
      ? `Peak ${String(peakHour).padStart(2, '0')}:00${latestNight ? ` · Latest ${latestNight}` : ''}`
      : `峰值 ${String(peakHour).padStart(2, '0')}:00${latestNight ? ` · 最晚 ${latestNight}` : ''}`;
    ctx.fillText(title3, pad, pad + (isLand ? 105 : 118));

    // 24h bar burst
    const chartW = isLand ? W * 0.52 : W - pad * 2;
    const chartH = isLand ? 280 : 280;
    const baseY = isLand ? H - 150 : 530;
    const colW = chartW / 24;
    hourly.forEach((v, i) => {
      const p = easeOutCubic((lt - i * 0.025) / 0.55);
      const bh = Math.max(6, (v / maxH) * chartH * p);
      ctx.fillStyle = i === peakHour
        ? (themeId === 'zine' ? '#F7EC59' : (themeId === 'atlas' ? P.accent2 : P.accent))
        : (i < 5 ? (themeId === 'zine' ? '#FFFDF7' : P.muted) : fg);
      ctx.fillRect(pad + i * colW, baseY - bh, Math.max(4, colW - 4), bh);
    });
    ctx.fillStyle = fg;
    ctx.fillRect(pad, baseY + 2, chartW, 2);

    // Big behavioral numbers
    const statX = isLand ? pad + chartW + 56 : pad;
    const statY = isLand ? 260 : 630;
    const pStat = easeOutCubic((lt - 0.35) / 0.7);
    ctx.globalAlpha = pStat;

    const kpis = [
      toolsTotal ? { v: fmtInt(toolsTotal), l: isEn ? 'TOOL CALLS' : '次工具调用' } : null,
      subagentsTotal ? { v: fmtInt(subagentsTotal), l: isEn ? 'SUBAGENTS DISPATCHED' : '个子代理并行调度' } : null,
      highReason != null ? { v: `${highReason}%`, l: isEn ? 'HIGH-REASONING THREADS' : '高推理档位线程占比' } : null
    ].filter(Boolean);

    kpis.forEach((k, idx) => {
      const y = statY + idx * (isLand ? 120 : 108);
      if (themeId === 'zine') {
        ctx.fillStyle = idx === 0 ? '#0D0D10' : '#FFFDF7';
        ctx.fillRect(statX, y - 48, isLand ? W - statX - pad : W - pad * 2, 84);
        ctx.fillStyle = idx === 0 ? '#F7EC59' : '#0D0D10';
        ctx.font = `900 ${isLand ? 44 : 46}px ${P.mono}`;
        ctx.fillText(k.v, statX + 18, y + 6);
        ctx.fillStyle = idx === 0 ? '#FFFDF7' : '#27272A';
        ctx.font = `700 18px ${P.sans}`;
        ctx.fillText(k.l, statX + (isLand ? 200 : 210), y + 2);
      } else {
        ctx.fillStyle = idx === 0 ? P.accent : P.ink;
        ctx.font = `800 ${isLand ? 48 : 50}px ${P.mono}`;
        ctx.fillText(k.v, statX, y);
        ctx.fillStyle = P.muted;
        ctx.font = `600 20px ${P.sans}`;
        ctx.fillText(k.l, statX, y + 32);
      }
    });
    ctx.globalAlpha = 1;
  }

  // ==================== ACT 4 (9 - 12s): Archetype Lockup Cover ====================
  else {
    const lt = t - 9;
    const p = easeOutCubic(lt / 0.8);
    ctx.globalAlpha = p;
    const fg = themeId === 'zine' ? '#FFFFFF' : P.ink;
    const hi = themeId === 'zine' ? '#F7EC59' : P.accent;

    const topY = isLand ? 210 : 270;
    ctx.fillStyle = hi;
    ctx.fillRect(pad, topY - 46, 110, 8);

    ctx.fillStyle = themeId === 'zine' ? '#2EE59D' : P.muted;
    ctx.font = `700 18px ${P.mono}`;
    ctx.fillText(isEn ? 'YOUR 2026 AI COLLABORATION ARCHETYPE' : '年度 AI 协作人格', pad, topY);

    ctx.fillStyle = themeId === 'zine' ? '#F7EC59' : P.ink;
    ctx.font = `900 ${isLand ? 84 : 76}px ${P.serif}`;
    const pName = isEn ? (R.persona?.en || 'THE CONTEXT ALCHEMIST') : (R.persona?.name || '上下文炼金术士');
    ctx.fillText(pName, pad, topY + (isLand ? 102 : 108));

    if (R.persona?.secondary?.name) {
      ctx.fillStyle = themeId === 'zine' ? '#FFFDF7' : P.accent2;
      ctx.font = `700 ${isLand ? 24 : 25}px ${P.sans}`;
      const secTxt = isEn
        ? `Runner-up: ${R.persona.secondary.en}`
        : `次原型：${R.persona.secondary.name}`;
      ctx.fillText(secTxt, pad, topY + (isLand ? 156 : 168));
    }

    // Summary ledger line
    ctx.fillStyle = fg;
    ctx.font = `700 ${isLand ? 22 : 22}px ${P.mono}`;
    const sumLine = `${fmtTok(T.tokens, lang)} TOKENS · ${T.active_days || 0}D · ${(Number(T.cache_share) || 0).toFixed(1)}% CACHE${!hideUsd ? ` · ${fmtUsd(T.cost, 0)}` : ''}`;
    ctx.fillText(sumLine, pad, topY + (isLand ? 228 : 260));

    if (!hideModels && T.top_model) {
      ctx.fillStyle = themeId === 'zine' ? '#2EE59D' : P.muted;
      ctx.font = `600 19px ${P.mono}`;
      ctx.fillText(`TOP: ${agents[0]?.name || ''} × ${maskModelName(T.top_model, 0, { hideModels, lang })}`, pad, topY + (isLand ? 268 : 304));
    }

    // Bottom CLI CTA bar
    const barY = H - pad - 62;
    ctx.fillStyle = themeId === 'zine' ? '#0D0D10' : P.ink;
    ctx.fillRect(pad, barY, W - pad * 2, 56);
    ctx.fillStyle = themeId === 'zine' ? '#F7EC59' : P.bg;
    ctx.font = `700 ${isLand ? 20 : 18}px ${P.mono}`;
    ctx.textAlign = 'center';
    ctx.fillText('npx github:emmmdty/agentreceipt', W / 2, barY + 35);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Bottom hairline progress indicator (subtle)
  ctx.fillStyle = themeId === 'zine' ? 'rgba(0,0,0,0.2)' : 'rgba(128,128,128,0.2)';
  ctx.fillRect(0, H - 6, W, 6);
  ctx.fillStyle = themeId === 'zine' ? '#2EE59D' : P.accent;
  ctx.fillRect(0, H - 6, W * (t / 12), 6);
  ctx.restore();
}
