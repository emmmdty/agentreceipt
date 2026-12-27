/* ============================================================
   AgentReceipt — app.js
   Local-first AI coding yearbook. No network. No upload.
   ============================================================ */
(function () {
  'use strict';
  // Report JSON may come from a hand-edited --input file. Coerce every value that is
  // interpolated into markup or attributes (numbers, dates, year) before rendering.
  const toNum = v => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
  const cleanText = (v, max) => String(v == null ? '' : v).replace(/[<>&"'`]/g, '').slice(0, max || 80);
  const cleanDate = v => String(v == null ? '' : v).replace(/[^0-9A-Za-z .:+\-_/]/g, '').slice(0, 32);
  function hardenReport(R) {
    if (!R || typeof R !== 'object') return R;
    const T = R.totals = R.totals || {};
    for (const k of ['tokens', 'cost', 'sessions', 'active_days', 'prompts', 'tools', 'fresh', 'cache_read', 'cache_write', 'output', 'cache_share', 'models_count', 'unattributed', 'model_tokens', 'top_model_tokens', 'top_model_share', 'avg_tokens_per_active_day', 'avg_cost_per_active_day']) if (T[k] != null) T[k] = toNum(T[k]);
    R.meta = R.meta || {};
    R.meta.year = cleanText(R.meta.year, 12); R.meta.as_of = cleanDate(R.meta.as_of);
    R.meta.mode = R.meta.mode === 'demo' ? 'demo' : 'local';
    R.meta.timezone = cleanDate(R.meta.timezone || 'UTC'); R.meta.generated_at = cleanDate(R.meta.generated_at);
    if (T.best_streak && typeof T.best_streak === 'object') { T.best_streak.days = toNum(T.best_streak.days); T.best_streak.start = cleanDate(T.best_streak.start); T.best_streak.end = cleanDate(T.best_streak.end); }
    if (T.peak_day && typeof T.peak_day === 'object') { T.peak_day.date = cleanDate(T.peak_day.date); T.peak_day.tokens = toNum(T.peak_day.tokens); T.peak_day.cost = toNum(T.peak_day.cost); }
    if (T.peak_month && typeof T.peak_month === 'object') { T.peak_month.month = cleanDate(T.peak_month.month); T.peak_month.tokens = toNum(T.peak_month.tokens); T.peak_month.cost = toNum(T.peak_month.cost); }
    (Array.isArray(R.agents) ? R.agents : []).forEach(a => {
      if (!a || typeof a !== 'object') return;
      for (const k of ['tokens', 'cost', 'share_tokens', 'share_cost', 'active_days', 'sessions', 'fresh', 'cache_read', 'cache_write', 'output', 'unattributed', 'prompts', 'tools']) if (a[k] != null) a[k] = toNum(a[k]);
      a.start = cleanDate(a.start); a.end = cleanDate(a.end);
      a.monthly_tokens = (Array.isArray(a.monthly_tokens) ? a.monthly_tokens : []).slice(0, 12).map(toNum);
      a.monthly_cost = (Array.isArray(a.monthly_cost) ? a.monthly_cost : []).slice(0, 12).map(toNum);
    });
    (Array.isArray(R.models) ? R.models : []).forEach(m => { if (m && typeof m === 'object') { m.tokens = toNum(m.tokens); m.share = toNum(m.share); } });
    (Array.isArray(R.families) ? R.families : []).forEach(f => { if (f && typeof f === 'object') { f.tokens = toNum(f.tokens); f.share = toNum(f.share); } });
    const FU = R.first_use;
    if (FU && typeof FU === 'object') {
      FU.day_number = toNum(FU.day_number); FU.active_days = toNum(FU.active_days); FU.first_day_tokens = toNum(FU.first_day_tokens);
      FU.first_date = cleanDate(FU.first_date); FU.first_at = cleanDate(FU.first_at || FU.first_date);
      (Array.isArray(FU.milestones) ? FU.milestones : []).forEach(m => { if (m && typeof m === 'object') { m.day = toNum(m.day); m.tokens = toNum(m.tokens); m.active_days = toNum(m.active_days); m.date = cleanDate(m.date); } });
      if (FU.next_milestone && typeof FU.next_milestone === 'object') { FU.next_milestone.day = toNum(FU.next_milestone.day); FU.next_milestone.days_left = toNum(FU.next_milestone.days_left); FU.next_milestone.date = cleanDate(FU.next_milestone.date); }
      (Array.isArray(FU.encounters) ? FU.encounters : []).forEach(e => { if (e && typeof e === 'object') { if (e.day != null) e.day = toNum(e.day); e.date = cleanDate(e.date); e.time = cleanDate(e.time); } });
      if (FU.decade && typeof FU.decade === 'object') for (const k of ['tokens', 'sessions', 'prompts', 'tools', 'cost', 'active_days', 'start_year', 'end_year']) if (FU.decade[k] != null) FU.decade[k] = toNum(FU.decade[k]);
    }
    const M = R.monthly;
    if (M && typeof M === 'object') {
      M.tokens_total = (Array.isArray(M.tokens_total) ? M.tokens_total : []).slice(0, 12).map(toNum);
      M.cost_total = (Array.isArray(M.cost_total) ? M.cost_total : []).slice(0, 12).map(toNum);
      if (M.by_agent && typeof M.by_agent === 'object') for (const k of Object.keys(M.by_agent)) M.by_agent[k] = (Array.isArray(M.by_agent[k]) ? M.by_agent[k] : []).slice(0, 12).map(toNum);
    }
    if (R.audit && Array.isArray(R.audit.sources)) R.audit.sources.forEach(s => { if (s && typeof s === 'object') { s.days = toNum(s.days); s.tokens = toNum(s.tokens); s.cost = toNum(s.cost); } });
    return R;
  }
  const safeColor = (c, fb) => /^#[0-9a-fA-F]{3,8}$/.test(String(c == null ? '' : c)) ? String(c) : (fb || '#5f6979');
  const R = hardenReport(JSON.parse(document.getElementById('report-data').textContent));
  const T = R.totals, FU = R.first_use || {}, MODELS = R.models || [], FAMILIES = R.families || [], MONTHLY = R.monthly || {};
  // Colors come from report JSON (possibly hand-edited via --input): only allow plain hex values.
  const AGENTS = (R.agents || []).map(a => Object.assign({}, a, { color: safeColor(a && a.color) }));
  const SUP = R.superlatives || {}, AUDIT = R.audit || {};
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtInt = n => Math.round(Number(n) || 0).toLocaleString('en-US');
  function fmtTok(n) {
    n = Number(n) || 0;
    if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T';
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
    return Math.round(n).toString();
  }
  function fmtUsd(n, dec) {
    n = Number(n) || 0;
    if (dec === 2) return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (n >= 1000) return '$' + Math.round(n).toLocaleString('en-US');
    return '$' + n.toFixed(2);
  }
  const fmtPct = (x, d) => (Number(x) || 0).toFixed(d == null ? 1 : d) + '%';
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const FAMILY_COLORS = { 'Anthropic': '#de6b3f', 'OpenAI': '#1fa57a', 'DeepSeek': '#5aa9ff', '智谱 GLM': '#f2b84b', 'Google': '#a565e8', '小米 MiMo': '#ff8fb3', 'OpenCode Go · HY4': '#9aa7ff', 'MiniMax': '#f7d154', '系统合成': '#6f7a8e', '月之暗面': '#c7a6ff', '豆包': '#4ad6c4', '其他': '#5f6979' };
  const AGENT_COLOR = { claude: '#e07a4f', codex: '#2bb98a', opencode: '#6f8cff', antigravity: '#b183f2', dsh: '#2bb3c7', pi: '#f47fb2', gemini: '#8aa0ff', copilot: '#8d98a8', codex_manager: '#38b2a3' };
  const familyColor = f => FAMILY_COLORS[f] || '#5f6979';
  const sortedAgents = AGENTS.filter(a => a.tokens > 0).sort((a, b) => b.tokens - a.tokens);
  const topAgent = sortedAgents[0] || { name: '—', key: '', color: '#5f6979', tokens: 0, share_tokens: 0, cost: 0 };
  const topModel = MODELS[0] || { model: '—', tokens: 0, share: 0, family: '其他', agents: [] };
  const MODELS_COUNT = T.models_count || MODELS.length;
  // Sum of the per-model breakdown; may be smaller than totals.tokens when totalTokens has an unattributed residual.
  const MODEL_SUM = MODELS.reduce((s, m) => s + (Number(m.tokens) || 0), 0);

  /* ---------- helpers ---------- */
  const toastEl = $('#toast');
  let toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }
  function fmtCount(v, fmt, dec) {
    switch (fmt) {
      case 'b': return (v / 1e9).toFixed(dec == null ? 2 : dec);
      case 'usd': return '$' + Math.round(v).toLocaleString('en-US');
      case 'usd2': return '$' + (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      case 'int': return Math.round(v).toLocaleString('en-US');
      case 'num': return (Number(v) || 0).toFixed(dec == null ? 1 : dec);
      default: return Math.round(v).toLocaleString('en-US');
    }
  }
  function animateCount(el) {
    const target = parseFloat(el.dataset.count); if (isNaN(target)) return;
    const fmt = el.dataset.fmt || 'int', dec = el.dataset.dec != null ? +el.dataset.dec : null;
    if (reduceMotion) { el.textContent = fmtCount(target, fmt, dec); return; }
    let start = null; const dur = 1500;
    function frame(ts) {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmtCount(target * e, fmt, dec);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function finalizeCounts() { $$('[data-count]').forEach(el => { const t = parseFloat(el.dataset.count); if (!isNaN(t)) el.textContent = fmtCount(t, el.dataset.fmt || 'int', el.dataset.dec != null ? +el.dataset.dec : null); }); }
  let countObs = null;
  if ('IntersectionObserver' in window) {
    countObs = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => { if (en.isIntersecting) { animateCount(en.target); obs.unobserve(en.target); } });
    }, { threshold: 0.35 });
  }
  function initReveal() {
    const els = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) { els.forEach(el => el.classList.add('in')); }
    else {
      const obs = new IntersectionObserver(entries => {
        entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); obs.unobserve(en.target); } });
      }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
      els.forEach(el => obs.observe(el));
    }
    $$('[data-count]').forEach(el => { if (countObs) countObs.observe(el); else animateCount(el); });
  }
  function safe(fn) { try { fn(); } catch (err) { console.error('[agentreceipt]', err); document.documentElement.classList.add('render-failed'); } }
  function shuffleSeeded(arr, seed) {
    const a = arr.slice(); let s = (seed >>> 0) || 1;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // totalTokens is authoritative; the four-part breakdown may not add up to it (e.g. reasoning tokens).
  function tokenEquation() {
    const parts = [`新输入 ${fmtTok(T.fresh)}`, `缓存读取 ${fmtTok(T.cache_read)}`, `缓存写入 ${fmtTok(T.cache_write)}`, `输出 ${fmtTok(T.output)}`];
    const sum4 = (Number(T.fresh) || 0) + (Number(T.cache_read) || 0) + (Number(T.cache_write) || 0) + (Number(T.output) || 0);
    const delta = T.unattributed != null ? (Number(T.unattributed) || 0) : ((Number(T.tokens) || 0) - sum4);
    if (delta > 0) parts.push(`未拆解 / 推理 ${fmtTok(delta)}`);
    else if (delta < 0) parts.push(`口径差 −${fmtTok(-delta)}`);
    return { parts, delta };
  }
  function clipText(ctx, text, maxW) {
    text = String(text == null ? '' : text);
    if (maxW <= 0) return '';
    if (ctx.measureText(text).width <= maxW) return text;
    let lo = 0, hi = text.length;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (ctx.measureText(text.slice(0, mid) + '…').width <= maxW) lo = mid; else hi = mid - 1; }
    return text.slice(0, Math.max(0, lo)) + '…';
  }

  /* ---------- HERO ---------- */
  function renderHero() {
    const year = R.meta.year;
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('brandYear', year); set('panelYear', year); set('heroYear', year);
    if ($('#heroMode')) $('#heroMode').textContent = R.meta.mode === 'demo' ? 'DEMO · 合成演示数据' : 'LOCAL LOGS ONLY';
    set('heroDay', FU.day_number || '—'); set('heroFirstDate', FU.first_date || '—');
    set('heroAgentCount', String(sortedAgents.length || AGENTS.length));
    const totalTok = Number(T.tokens) || 0;
    const yiEl = $('#heroTokensYi');
    if (yiEl) {
      const em = yiEl.parentElement ? yiEl.parentElement.querySelector('em') : null;
      if (totalTok >= 1e8) { const yi = totalTok / 1e8; yiEl.textContent = yi >= 10 ? Math.round(yi).toLocaleString('en-US') : yi.toFixed(1); if (em) em.style.display = ''; }
      else { yiEl.textContent = fmtInt(totalTok); if (em) em.style.display = 'none'; }
    }
    const unit = $('#heroTokensUnit');
    if (totalTok >= 1e9) { set('heroTokensB', (totalTok / 1e9).toFixed(2)); if (unit) unit.textContent = 'B'; }
    else if (totalTok >= 1e6) { set('heroTokensB', (totalTok / 1e6).toFixed(2)); if (unit) unit.textContent = 'M'; }
    else { set('heroTokensB', fmtInt(totalTok)); if (unit) unit.textContent = 'tokens'; }
    set('heroTz', (R.meta.timezone || 'UTC+08').replace('Asia/Shanghai', 'UTC+08'));
    set('heroCost', fmtUsd(T.cost, 2));
    set('heroActive', (T.active_days || 0) + ' 天');
    set('heroSessions', T.sessions != null ? fmtInt(T.sessions) : '—');
    set('heroTokensExact', `${fmtInt(T.tokens)} tokens = ${tokenEquation().parts.join(' + ')}`);
    const leadParts = [`<b>${fmtInt(T.active_days)} 个活跃日</b>`];
    if (T.sessions != null) leadParts.push(`<b>${fmtInt(T.sessions)} 个会话</b>`);
    if (T.prompts) leadParts.push(`<b>${fmtInt(T.prompts)} 条 prompt</b>`);
    const lead = $('#heroLead');
    if (lead) lead.innerHTML = `从 <b>${esc(FU.first_date || '—')}</b> 第一次使用，到 <b>${esc(R.meta.as_of || '—')}</b>：${leadParts.join('、')}。按 API 标价折算约 <em>${fmtUsd(T.cost, 2)}</em>（不是实付）——但每一笔都带收据。`;
    const bars = $('#heroBars');
    if (bars) {
      const top = sortedAgents.slice(0, 5); const max = (top[0] && top[0].tokens) || 1;
      bars.innerHTML = top.map(a => `<div class="hb"><span class="hn"><i style="background:${a.color}"></i>${esc(a.short || a.name)}</span><span class="ht"><span style="--w:${Math.max(3, a.tokens / max * 100)}%;background:${a.color}"></span></span><b>${fmtTok(a.tokens)} · ${fmtPct(a.share_tokens)}</b></div>`).join('');
    }
    const mini = $('#heroMini');
    if (mini) {
      const cards = [
        ['TOP MODEL', esc(topModel.model), `${fmtTok(topModel.tokens)} · ${fmtPct(topModel.share)}`],
        ['LONGEST STREAK', (T.best_streak && T.best_streak.days ? T.best_streak.days : 0) + ' 天', T.best_streak && T.best_streak.start ? `${T.best_streak.start} → ${T.best_streak.end}` : '—'],
        ['PEAK DAY', fmtTok(T.peak_day && T.peak_day.tokens), T.peak_day ? `${T.peak_day.date} · ${fmtUsd(T.peak_day.cost, 2)}` : '—'],
        ['CACHE READ', fmtPct(T.cache_share), `${fmtTok(T.cache_read)} 旧账重读`]
      ];
      mini.innerHTML = cards.map(c => `<div><div class="lk">${c[0]}</div><div class="lv">${c[1]}</div><div class="ln">${esc(c[2])}</div></div>`).join('');
    }
    const tk = $('#tickerTrack');
    if (tk) {
      const items = [
        `TOTAL TOKENS <b>${fmtTok(T.tokens)}</b>`, `EST. API VALUE <b>${fmtUsd(T.cost, 2)}</b>`, `ACTIVE DAYS <b>${T.active_days}</b>`,
        ...(T.sessions != null ? [`SESSIONS <b>${fmtInt(T.sessions)}</b>`] : []), ...(T.prompts ? [`PROMPTS <b>${fmtInt(T.prompts)}</b>`] : []), ...(T.tools ? [`TOOL CALLS <b>${fmtInt(T.tools)}</b>`] : []),
        `TOP MODEL <b>${esc(topModel.model)} · ${fmtPct(topModel.share)}</b>`, `TOP AGENT <b>${esc(topAgent.name)} · ${fmtPct(topAgent.share_tokens)}</b>`,
        `CACHE READ <b>${fmtPct(T.cache_share)}</b>`, `PEAK DAY <b>${T.peak_day ? T.peak_day.date + ' · ' + fmtTok(T.peak_day.tokens) : '—'}</b>`,
        `FIRST USE <b>${esc(FU.first_at || FU.first_date || '—')}</b>`, R.meta.mode === 'demo' ? 'DEMO DATA · <b>SYNTHETIC</b>' : 'LOCAL ONLY · <b>ZERO UPLOAD</b>'
      ];
      tk.innerHTML = items.concat(items).map(x => `<span>${x}</span>`).join('');
    }
    const hero = $('#hero'); if (hero) requestAnimationFrame(() => hero.classList.add('is-in'));
  }

  /* ---------- 00 FIRST USE ---------- */
  function renderFirstUse() {
    if (!FU.first_date) return;
    const byId = id => document.getElementById(id);
    const set = (id, txt) => { const el = byId(id); if (el) el.textContent = txt; };
    const dayEl = byId('firstDay');
    if (dayEl) dayEl.innerHTML = `<span data-count="${FU.day_number}" data-fmt="int">${FU.day_number}</span>`;
    set('firstDayTitle', FU.day_number);
    set('firstAt', FU.first_at || FU.first_date);
    set('firstTzLabel', FU.first_at && FU.first_at.length > 12 ? (R.meta.timezone || 'UTC+08').replace('Asia/Shanghai', 'UTC+08').replace('Asia/', '') : 'DATE');
    set('firstFrom', FU.first_detail || '');
    set('firstFromDate', FU.first_date);
    set('firstToDate', R.meta.as_of);
    set('firstAgent', FU.first_agent_name || topAgent.name || '—');
    set('firstDayOf', `第 1 天 → 第 ${FU.day_number} 天 · ${FU.first_date} → ${R.meta.as_of}`);
    if (FU.next_milestone) set('firstNext', `第 ${FU.next_milestone.day} 天 · ${FU.next_milestone.date}（${FU.next_milestone.days_left} 天后）`);
    const bc = byId('firstBarcode');
    if (bc) {
      const seed = 'first-' + (FU.first_at || FU.first_date) + '-' + FU.day_number; let h = 0;
      for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
      const ws = [2, 2, 4, 6, 2, 8, 2, 3]; let out = '';
      for (let i = 0; i < 46; i++) { h = (h * 1103515245 + 12345) >>> 0; out += `<i style="width:${ws[h % 8]}px"></i>`; }
      bc.innerHTML = out;
    }
    const ENC = byId('firstEncounters');
    if (ENC) ENC.innerHTML = (FU.encounters || []).map(e => {
      const d = (e.date || '').slice(5).replace('-', '.') || e.date;
      const color = safeColor(e.color);
      return `<div class="enc-item ${esc(e.kind || 'real')}">
        <div class="enc-date"><b>${esc(d)}</b><small>第 ${e.day} 天</small></div>
        <div class="enc-rail"><i style="background:${esc(color)}"></i></div>
        <div class="enc-body"><div class="enc-head"><span class="enc-name"><i class="dot" style="background:${esc(color)}"></i>${esc(e.name)}</span><span class="enc-tag">${esc(e.tag || '')}</span>${e.time ? `<span class="enc-time">${esc(e.time)}</span>` : ''}</div><div class="enc-note">${esc(e.note || '')}</div></div>
      </div>`;
    }).join('');
    const MS = byId('firstMilestones');
    if (MS) {
      const totalT = T.tokens || 1;
      const rows = (FU.milestones || []).map(m => {
        const pct = Math.max(1.5, Math.min(100, m.tokens / totalT * 100));
        const lbl = m.day === 1 ? '第一天' : (m.current ? '今天' : '');
        return `<div class="ms-row ${m.current ? 'current' : ''}">
          <div class="ms-day"><b>${m.day}</b><span>天</span></div>
          <div class="ms-main"><div class="ms-top"><b>${esc(m.date)}</b><span>${fmtTok(m.tokens)} tokens${lbl ? ' · ' + lbl : ''}</span></div>
          <div class="ms-bar"><i style="width:${pct}%"></i></div><div class="ms-sub">累计活跃 ${m.active_days} 天 · 占今天 ${(m.tokens / totalT * 100) < 0.1 ? '&lt;0.1' : (m.tokens / totalT * 100).toFixed(1)}%</div></div>
        </div>`;
      });
      if (FU.next_milestone) rows.push(`<div class="ms-row next"><div class="ms-day"><b>${FU.next_milestone.day}</b><span>天</span></div><div class="ms-main"><div class="ms-top"><b>${esc(FU.next_milestone.date)}</b><span>还差 ${FU.next_milestone.days_left} 天</span></div><div class="ms-bar pending"><i></i></div><div class="ms-sub">下一个整百天 · 待续</div></div></div>`);
      MS.innerHTML = rows.join('');
    }
    const DEC = byId('firstDecade'); const D = FU.decade;
    if (DEC && D) {
      const items = [['TOKENS', D.tokens, 'b', 2, 'tokens'], ['SESSIONS', D.sessions, 'int', null, '个会话'], ['PROMPTS', D.prompts, 'int', null, '条 prompt'], ['TOOL CALLS', D.tools, 'int', null, '次调用']];
      DEC.innerHTML = items.filter(it => it[1] != null).map(it => `<div class="dec-item"><div class="dk">${it[0]}</div><div class="dv"><span data-count="${it[1]}" data-fmt="${it[2]}"${it[3] != null ? ` data-dec="${it[3]}"` : ''}>${fmtCount(it[1], it[2], it[3])}</span><small>${it[4]}</small></div></div>`).join('') +
        `<div class="dec-item wide"><div class="dk">EST. API VALUE · 估算费用</div><div class="dv"><span>${fmtUsd(D.cost, 2)}</span><small>${fmtInt(D.active_days)} 个活跃日</small></div></div>`;
      const note = byId('firstDecadeNote');
      if (note) note.textContent = `${D.note || ''} 也就是日均 ${fmtTok(T.avg_tokens_per_active_day)} tokens × ${fmtInt(D.active_days)} 个活跃日 ≈ ${fmtTok(D.tokens)}。`;
    }
  }

  /* ---------- 01 OVERVIEW ---------- */
  function renderOverview() {
    const sub = $('#overviewSub');
    if (sub) sub.textContent = `${R.meta.year}-01-01 至 ${R.meta.as_of}。${sortedAgents.length} 个账本、${MODELS_COUNT} 个模型；${T.active_days} 天有 token${T.prompts ? '，' + fmtInt(T.prompts) + ' 条 prompt' : ''}。总量以 ccusage totalTokens 为准，拆解为四项（不一致时单列差额）；费用是估算/记录费用的混合口径，不是实付；缺数据的月份不补零。`;
    const eq = tokenEquation();
    const tokV = Number(T.tokens) || 0;
    const tokStat = tokV >= 1e9 ? { v: T.tokens, fmt: 'b', dec: 2, unit: 'B tokens' } : tokV >= 1e6 ? { v: tokV / 1e6, fmt: 'num', dec: 2, unit: 'M tokens' } : tokV >= 1e3 ? { v: tokV / 1e3, fmt: 'num', dec: 1, unit: 'K tokens' } : { v: tokV, fmt: 'int', unit: 'tokens' };
    const stats = [
      { k: 'TOTAL TOKENS', ...tokStat, n: `<b>${fmtInt(T.tokens)}</b> = ${eq.parts.join(' + ')}（分项四舍五入）`, accent: true },
      { k: '估算 API 价值 · 非实付', v: T.cost, fmt: 'usd', unit: '', n: '按 API 标价估算 / 记录；不等于账单，不应用来推真实单价' },
      { k: 'ACTIVE DAYS', v: T.active_days, fmt: 'int', unit: '天', n: `覆盖 ${R.meta.year} 年；最长连续 ${T.best_streak ? T.best_streak.days : 0} 天${T.best_streak && T.best_streak.start ? `（${T.best_streak.start} → ${T.best_streak.end}）` : ''}` }
    ];
    if (T.sessions != null) stats.push({ k: 'SESSIONS', v: T.sessions, fmt: 'int', unit: '个', n: T.sessions ? `单会话均值 ${fmtTok(T.tokens / T.sessions)} tokens · 平均每次活跃 ${fmtTok(T.avg_tokens_per_active_day)}` : '—' });
    if (T.prompts) stats.push({ k: 'PROMPTS', v: T.prompts, fmt: 'int', unit: '条', n: `平均每条 prompt 消耗 ${fmtTok(T.tokens / T.prompts)} tokens` });
    if (T.tools) stats.push({ k: 'TOOL CALLS', v: T.tools, fmt: 'int', unit: '次', n: T.prompts ? `平均每条 prompt ${(T.tools / T.prompts).toFixed(1)} 次工具调用` : '工具调用总数' });
    stats.push({ k: 'MODELS USED', v: MODELS_COUNT, fmt: 'int', unit: '个', n: FAMILIES.slice(0, 3).map(f => `${f.family} ${fmtPct(f.share)}`).join(' · ') });
    stats.push({ k: 'CACHE SHARE', v: T.cache_share, fmt: 'num', dec: 1, unit: '%', n: `缓存读取 ${fmtTok(T.cache_read)}，新输入只有 ${fmtTok(T.fresh)}` });
    const grid = $('#statGrid');
    if (grid) grid.innerHTML = stats.map((s, i) => `<div class="stat ${s.accent ? 'accent' : ''} reveal" style="transition-delay:${(i % 4) * 60}ms"><div class="k">${esc(s.k)}</div><div class="v"><span data-count="${s.v}" data-fmt="${s.fmt}"${s.dec != null ? ` data-dec="${s.dec}"` : ''}>${fmtCount(s.v, s.fmt, s.dec)}</span>${s.unit ? `<small>${esc(s.unit)}</small>` : ''}</div><div class="n">${s.n}</div></div>`).join('');

    const note = $('#editorNote');
    if (note) {
      const costTop = sortedAgents.slice().sort((a, b) => b.cost - a.cost)[0] || topAgent; const costShare = costTop.cost / (T.cost || 1) * 100;
      const secondClause = costTop.key === topAgent.key
        ? `<b>${esc(costTop.name)} 既扛量又扛账</b>——${fmtTok(topAgent.tokens)} tokens（${fmtPct(topAgent.share_tokens)}），占 ${fmtPct(costShare)} 的 API 估算价值`
        : `<b>${esc(costTop.name)} 扛账</b>——${fmtTok(costTop.tokens)} tokens（${fmtPct(costTop.share_tokens)}），占 ${fmtPct(costShare)} 的 API 估算价值`;
      note.innerHTML = `<p>先看三笔账：<b>${esc(topAgent.name)} 扛量</b>——${fmtTok(topAgent.tokens)} tokens（${fmtPct(topAgent.share_tokens)}），估算费用 ${fmtUsd(topAgent.cost, 2)}；${secondClause}；<b>大头是缓存</b>——${fmtPct(T.cache_share)} 的 token 是缓存重读。</p>
        <p>主线是“多账本并行”：${sortedAgents.length} 个工具、${MODELS_COUNT} 个模型，第一名 <b>${esc(topModel.model)}</b> 占全年 ${fmtPct(topModel.share)}。这不是谁取代谁的故事，而是一双手同时开了好几个工位。</p>
        <p>边界也要说清：这里只统计本机日志里真实留下的部分；费用是按 API 标价折算的估算，不是账单。完整口径与来源见<a href="#method" style="color:var(--accent);border-bottom:1px solid currentColor">方法章节</a>。</p>`;
    }
    const findings = $('#findings');
    if (findings) {
      const second = sortedAgents[1];
      const dom = FAMILIES.filter(f => !['OpenAI', 'Anthropic', 'Google'].includes(f.family)).reduce((s, f) => s + f.share, 0);
      const list = [
        `<b>${esc(topAgent.name)} 是今年的主力工位</b>：${fmtTok(topAgent.tokens)} tokens（${fmtPct(topAgent.share_tokens)}）${second ? `，第二名 ${esc(second.name)} 以 ${fmtTok(second.tokens)} 紧随其后` : ''}。${T.tools ? `全年触发 <b>${fmtInt(T.tools)}</b> 次工具调用，` : ''}平均每次活跃 ${fmtTok(T.avg_tokens_per_active_day)} tokens。`,
        `<b>${esc(topModel.model)} 当选年度模型</b>：${fmtTok(topModel.tokens)} tokens，占全年 ${fmtPct(topModel.share)}；${FAMILIES[0] ? `${esc(FAMILIES[0].family)} 家族拿下 ${fmtPct(FAMILIES[0].share)}` : ''}，OpenAI / Anthropic / Google 之外合计约 ${dom.toFixed(1)}%。`,
        `<b>${fmtPct(T.cache_share)} 的 token 是旧账重读</b>：缓存读取 ${fmtTok(T.cache_read)}，新输入只有 ${fmtTok(T.fresh)}、输出 ${fmtTok(T.output)}。${T.prompts ? `平均每条 prompt 消耗 ${fmtTok(T.tokens / T.prompts)} tokens；` : ''}上下文越滚越厚，账单被缓存压住了。${eq.delta > 0 ? `另有 ${fmtTok(eq.delta)} 是未拆解 / 推理差额，未混进四项。` : ''}`,
        `<b>节奏有高峰也有断档</b>：峰值月 ${esc(T.peak_month ? T.peak_month.month : '—')} 用了 ${fmtTok(T.peak_month ? T.peak_month.tokens : 0)}（占全年 ${fmtPct(T.peak_month ? T.peak_month.tokens / T.tokens * 100 : 0)}），峰值日 ${esc(T.peak_day ? T.peak_day.date : '—')} 单日 ${fmtTok(T.peak_day ? T.peak_day.tokens : 0)}；最长连续 ${T.best_streak ? T.best_streak.days : 0} 天${SUP.longest_gap ? `，最长断档 ${SUP.longest_gap.days} 天` : ''}。`
      ];
      findings.innerHTML = list.map((t, i) => `<div class="finding reveal" style="transition-delay:${i * 60}ms"><div class="idx">0${i + 1}</div><div class="t">${t}</div></div>`).join('');
    }
    // trend chart
    const modeEl = $('#trendMode');
    function drawTrend(mode) {
      const labels = (MONTHLY.labels || []).map(l => String(l).slice(5));
      const byAgent = MONTHLY.by_agent || {};
      const series = {}; const totals = labels.map(() => 0);
      sortedAgents.forEach(a => { series[a.key] = (mode === 'cost' ? (a.monthly_cost || []) : (byAgent[a.key] || a.monthly_tokens || [])).slice(0, 12); });
      labels.forEach((_, i) => { sortedAgents.forEach(a => { totals[i] += Number(series[a.key][i]) || 0; }); });
      const max = Math.max(1, ...totals);
      const W = 1000, H = 300, padL = 56, padR = 12, padT = 16, padB = 30, cw = (W - padL - padR) / 12, ph = H - padT - padB;
      const fmtAxisTok = v => { if (v <= 0) return '0'; if (v >= 1e9) return (v / 1e9).toFixed(v >= 10e9 ? 0 : 1) + 'B'; if (v >= 1e6) return (v / 1e6).toFixed(v >= 10e6 ? 0 : 1) + 'M'; if (v >= 1e3) return Math.round(v / 1e3) + 'K'; return Math.round(v).toString(); };
      const fmtAxis = v => mode === 'cost' ? (v <= 0 ? '$0' : v >= 1000 ? '$' + (v / 1000).toFixed(1) + 'k' : '$' + (v >= 10 ? Math.round(v) : v.toFixed(2))) : fmtAxisTok(v);
      const grid = [0, 0.25, 0.5, 0.75, 1].map(t => { const y = padT + ph * (1 - t); return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border-soft)"/><text x="${padL - 8}" y="${y + 3}" text-anchor="end" class="axis-label">${fmtAxis(max * t)}</text>`; }).join('');
      let bars = '';
      for (let i = 0; i < 12; i++) {
        const x = padL + i * cw + cw * 0.2, bw = cw * 0.6; let acc = 0;
        sortedAgents.forEach(a => {
          const v = Number(series[a.key][i]) || 0; if (v <= 0) return;
          const h = ph * v / max; const y = padT + ph - (acc + v) / max * ph; acc += v;
          const tip = `${a.name} · ${labels[i]} 月：${mode === 'cost' ? fmtUsd(v, 2) : fmtTok(v)} tokens`;
          bars += `<rect x="${x}" y="${y}" width="${bw}" height="${Math.max(1, h)}" rx="2" fill="${a.color}" opacity=".92"><title>${esc(tip)}</title></rect>`;
        });
        if (totals[i] > 0) bars += `<text x="${x + bw / 2}" y="${padT + ph - acc / max * ph - 6}" text-anchor="middle" class="axis-label" style="fill:var(--muted)">${mode === 'cost' ? fmtUsd(totals[i], totals[i] >= 100 ? 0 : 2) : fmtTok(totals[i])}</text>`;
        bars += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="axis-label">${labels[i]}月</text>`;
      }
      const chart = $('#trendChart');
      if (chart) chart.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" class="chart-svg" role="img" aria-label="月度用量按 Agent 堆叠">${grid}${bars}</svg>`;
      const legend = $('#trendLegend');
      if (legend) legend.innerHTML = sortedAgents.map(a => `<span><i style="background:${a.color}"></i>${esc(a.name)}</span>`).join('');
    }
    drawTrend('tokens');
    if (modeEl) modeEl.addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]'); if (!b) return;
      $$('#trendMode button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      drawTrend(b.dataset.mode);
    });
  }

  /* ---------- donut helper ---------- */
  function makeDonut(el, items, centerBig, centerSmall) {
    if (!el) return;
    const total = items.reduce((s, x) => s + x.value, 0) || 1;
    const r = 70, C = 2 * Math.PI * r; let off = 0;
    const segs = items.map(x => {
      const len = C * x.value / total;
      const seg = `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${x.color}" stroke-width="22" stroke-dasharray="${Math.max(0.5, len - 0.8)} ${C - Math.max(0.5, len - 0.8)}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"><title>${esc(x.label)} · ${fmtTok(x.value)} · ${(x.value / total * 100).toFixed(1)}%</title></circle>`;
      off += len; return seg;
    }).join('');
    el.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="${esc(centerSmall)}"><circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="22"/>${segs}<text x="100" y="98" text-anchor="middle" class="donut-center">${esc(centerBig)}</text><text x="100" y="115" text-anchor="middle" class="donut-sub">${esc(centerSmall)}</text></svg>`;
  }

  /* ---------- 02 AGENTS ---------- */
  let selectedAgent = sortedAgents[0] ? sortedAgents[0].key : null;
  function renderAgents() {
    const sub = $('#agentsSub');
    if (sub) sub.textContent = `${sortedAgents.length} 个账本，合计 ${fmtTok(T.tokens)} tokens、${fmtUsd(T.cost, 2)} 估算价值。累计榜不是同场竞技；点下面任意一张卡片，看它的月度曲线与主力模型。`;
    const rank = $('#agentRank');
    if (rank) {
      const max = (sortedAgents[0] && sortedAgents[0].tokens) || 1;
      rank.innerHTML = sortedAgents.map((a, i) => `<div class="leader-row"><span class="rk">${String(i + 1).padStart(2, '0')}</span><span class="nm"><i style="background:${a.color}"></i>${esc(a.name)}</span><span class="tr"><span style="--w:${Math.max(2, a.tokens / max * 100)}%;background:${a.color}"></span></span><span class="vl">${fmtTok(a.tokens)}<small>${fmtPct(a.share_tokens)}</small></span></div>`).join('');
    }
    makeDonut($('#agentDonut'), sortedAgents.map(a => ({ label: a.name, value: a.tokens, color: a.color })), fmtTok(T.tokens), 'TOKENS');
    const legend = $('#agentLegend');
    if (legend) legend.innerHTML = sortedAgents.map(a => `<div class="legend-item"><i style="background:${a.color}"></i><span class="nm">${esc(a.name)}</span><b>${fmtTok(a.tokens)}</b><span class="pc">${fmtPct(a.share_tokens)}</span></div>`).join('');
    const tabs = $('#agentTabs');
    if (tabs) tabs.innerHTML = sortedAgents.map(a => `<button class="agent-tab ${a.key === selectedAgent ? 'on' : ''}" type="button" role="tab" aria-selected="${a.key === selectedAgent}" data-agent="${esc(a.key)}" style="--ac:${a.color}"><div class="at-top"><span class="at-name"><i></i>${esc(a.name)}</span><span class="at-share">${fmtPct(a.share_tokens)}</span></div><div class="at-val">${fmtTok(a.tokens)}</div><div class="at-sub">${a.active_days} 个活跃日${a.sessions != null ? ` · ${fmtInt(a.sessions)} 个会话` : ''} · ${fmtUsd(a.cost, 2)}</div></button>`).join('');
    if (tabs) tabs.addEventListener('click', e => {
      const b = e.target.closest('.agent-tab'); if (!b) return;
      selectedAgent = b.dataset.agent;
      $$('.agent-tab', tabs).forEach(x => { const on = x.dataset.agent === selectedAgent; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
      renderAgentDetail();
    });
    renderAgentDetail();
  }
  function renderAgentDetail() {
    const el = $('#agentDetail'); const a = sortedAgents.find(x => x.key === selectedAgent) || sortedAgents[0];
    if (!el || !a) return;
    const mmax = Math.max(1, ...(a.monthly_tokens || []).map(Number));
    const spark = (a.monthly_tokens || []).slice(0, 12).map((v, i) => `<div class="sb"><i style="height:${v > 0 ? Math.max(3, v / mmax * 100) : 1.5}%;background:${a.color};opacity:${v > 0 ? 1 : .22}" title="${i + 1} 月 · ${fmtTok(v)} tokens"></i><small>${i + 1}</small></div>`).join('');
    const topM = (a.top_models || []).slice(0, 6); const tmax = Math.max(1, ...topM.map(m => m.tokens));
    const models = topM.map(m => `<div class="mbar"><span class="mn">${esc(m.model)}</span><span class="mt"><span style="width:${Math.max(2, m.tokens / tmax * 100)}%;background:${a.color}"></span></span><span class="mv">${fmtTok(m.tokens)}</span></div>`).join('') || '<div class="tiny">没有模型维度数据。</div>';
    el.style.setProperty('--ac', a.color);
    el.innerHTML = `<div class="ad-head"><div><div class="ad-title"><i></i>${esc(a.name)}</div><div class="ad-desc" style="margin-top:8px">${esc(a.description || '')}</div></div><div class="ad-pills"><span class="pill">${esc(a.start || '—')} → ${esc(a.end || '—')}</span><span class="pill">${a.active_days} 个活跃日</span>${a.sessions != null ? `<span class="pill">${fmtInt(a.sessions)} 个会话</span>` : ''}<span class="pill">日均 ${fmtTok(a.avg_tokens_per_active_day || (a.tokens / Math.max(1, a.active_days)))} tokens</span></div></div>
      <div class="ad-grid">
        <div class="ad-cell"><div class="k">TOKENS</div><div class="v">${fmtTok(a.tokens)}</div></div>
        <div class="ad-cell"><div class="k">EST. VALUE</div><div class="v">${fmtUsd(a.cost, 2)}</div></div>
        <div class="ad-cell"><div class="k">SHARE</div><div class="v">${a.share_tokens.toFixed(1)}<small>%</small></div></div>
        <div class="ad-cell"><div class="k">SESSIONS</div><div class="v">${a.sessions != null ? fmtInt(a.sessions) : '—'}</div></div>
      </div>
      <div class="ad-cols">
        <div class="ad-block"><div class="bk">MONTHLY TOKENS · 2026</div><div class="spark-bars">${spark}</div></div>
        <div class="ad-block"><div class="bk">TOP MODELS · 按日志 model 字段</div>${models}</div>
      </div>`;
  }

  /* ---------- 03 MODELS ---------- */
  function renderModels() {
    const dom = FAMILIES.filter(f => !['OpenAI', 'Anthropic', 'Google'].includes(f.family)).reduce((s, f) => s + f.share, 0);
    const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    set('modelsCount', String(MODELS_COUNT));
    set('modelsDomestic', `国产模型占 ${dom.toFixed(1)}%`);
    const sub = $('#modelsSub');
    if (sub) {
      let txt = `按 token 算，不按次数。${FAMILIES.slice(0, 5).map(f => `${f.family} ${fmtPct(f.share)}`).join(' · ')}。模型归属一律按每条日志里的 model 字段，不按 Agent 名字猜。`;
      const gap = (Number(T.tokens) || 0) - MODEL_SUM;
      if (MODEL_SUM > 0 && Math.abs(gap) >= 1) txt += `模型明细合计 ${fmtTok(MODEL_SUM)}，与全年总量相差 ${fmtTok(Math.abs(gap))}，差额没有归入任何模型。`;
      sub.textContent = txt;
    }
    const fams = FAMILIES.filter(f => f.tokens > 0);
    // Donut slices add up to the model breakdown total, not necessarily to totals.tokens.
    makeDonut($('#familyDonut'), fams.slice(0, 8).map(f => ({ label: f.family, value: f.tokens, color: familyColor(f.family) })), fmtTok(MODEL_SUM > 0 ? MODEL_SUM : T.tokens), 'TOKENS');
    const fl = $('#familyLegend');
    if (fl) fl.innerHTML = fams.slice(0, 8).map(f => `<div class="legend-item"><i style="background:${familyColor(f.family)}"></i><span class="nm">${esc(f.family)}</span><b>${fmtTok(f.tokens)}</b><span class="pc">${fmtPct(f.share)}</span></div>`).join('');
    const king = $('#modelKing');
    if (king) {
      const usedBy = (topModel.agents || []).map(k => { const a = sortedAgents.find(x => x.key === k); return a ? a.name : k; });
      king.innerHTML = `<div><div class="mk-k">MODEL OF THE YEAR · 年度模型</div><div class="mk-name" style="margin-top:8px">${esc(topModel.model)}</div><div class="mk-meta" style="margin-top:10px"><b>${fmtTok(topModel.tokens)}</b> tokens · 占全年 ${fmtPct(topModel.share)} · ${esc(topModel.family || '')}</div></div>
        <div><div class="mk-bar"><span style="width:${Math.max(3, Math.min(100, topModel.share))}%"></span></div><div class="tiny" style="margin-top:8px">${usedBy.length ? '被 ' + usedBy.length + ' 个 Agent 使用：' + esc(usedBy.join(' / ')) : '按日志 model 字段归属'} · 不按 Agent 猜模型</div></div>`;
    }
    const bars = $('#modelBars'); const top = MODELS.slice(0, 10); const max = (top[0] && top[0].tokens) || 1;
    if (bars) bars.innerHTML = top.map(m => `<div class="mbar"><span class="mn" title="${esc(m.model)}">${esc(m.model)}</span><span class="mt"><span style="width:${Math.max(2, m.tokens / max * 100)}%;background:${familyColor(m.family)}"></span></span><span class="mv">${fmtTok(m.tokens)}<small>${fmtPct(m.share)}</small></span></div>`).join('');
  }

  /* ---------- 04 RECEIPT & ROI ---------- */
  function renderReceipt() {
    const el = $('#receiptPaper');
    if (el) {
      const lines = sortedAgents.map(a => `<div class="rp-line"><span class="n"><i style="background:${a.color}"></i>${esc(a.name)}</span><span class="t">${fmtTok(a.tokens)} tok</span><span class="c">${fmtUsd(a.cost, 2)}</span></div>`).join('');
      const yearHtml = esc(R.meta.year), eq = tokenEquation();
      let barcode = ''; const seed = 'agentreceipt-' + R.meta.year + '-' + T.tokens; let h = 0;
      for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
      for (let i = 0; i < 46; i++) { h = (h * 1103515245 + 12345) >>> 0; const w = [2, 2, 4, 6, 2, 8, 2, 3][h % 8]; barcode += `<i style="width:${w}px"></i>`; }
      el.innerHTML = `<div class="rp-head"><div class="rp-brand">AI 打工结算单 · ${yearHtml} 年度</div><div class="rp-sub">AGENTRECEIPT · ONE HUMAN × ${sortedAgents.length} AGENTS</div></div>
        <div class="rp-meta"><span>NO. ${yearHtml}-${String(FU.day_number || 0).padStart(3, '0')}</span><span>${esc(R.meta.as_of)} · 本地生成</span></div>
        <div class="rp-lines">${lines}</div><div class="rp-sep"></div>
        <div class="rp-total"><span>合计 · TOTAL</span><span class="amt">${fmtTok(T.tokens)} · ${fmtUsd(T.cost, 2)}</span></div>
        <div class="rp-kv"><span>其中缓存重读 cache read</span><b>${fmtTok(T.cache_read)} · ${fmtPct(T.cache_share)}</b></div>
        <div class="rp-kv"><span>新输入 fresh input</span><b>${fmtTok(T.fresh)}</b></div>
        <div class="rp-kv"><span>缓存写入 cache write</span><b>${fmtTok(T.cache_write)}</b></div>
        <div class="rp-kv"><span>输出 output</span><b>${fmtTok(T.output)}</b></div>
        ${eq.delta !== 0 ? `<div class="rp-kv"><span>${eq.delta > 0 ? '未拆解 / 推理差额' : '口径差（四项之和大于总量）'}</span><b>${eq.delta > 0 ? '+' : '−'}${fmtTok(Math.abs(eq.delta))}</b></div>` : ''}
        <div class="rp-kv"><span>实付金额</span><b>???（订阅 / 免费额度 / 账号切换）</b></div>
        <div class="rp-sep"></div>
        <div class="rp-kv"><span>活跃天数 / 会话</span><b>${fmtInt(T.active_days)} 天 / ${T.sessions != null ? fmtInt(T.sessions) + ' 个' : '—'}</b></div>
        ${T.prompts ? `<div class="rp-kv"><span>Prompt${T.tools ? ' / 工具调用' : ''}</span><b>${fmtInt(T.prompts)} 条${T.tools ? ` / ${fmtInt(T.tools)} 次` : ''}</b></div>` : ''}
        ${R.meta.mode === 'demo' ? '<div class="rp-kv"><span>数据属性</span><b>合成演示数据（非真实个人日志）</b></div>' : ''}
        <div class="rp-barcode">${barcode}</div>
        <div class="rp-foot">费用为 API 估算/记录费用的混合口径，不代表实际支付；分项四舍五入，合计可能相差 $0.01<br>${R.meta.mode === 'demo' ? 'DEMO DATA · ' : ''}谢谢惠顾，明年少熬点夜。</div>`;
    }
    const note = $('#receiptNote');
    if (note) note.textContent = `${AUDIT.cost_rule || '费用按 API 标价估算，不是实付。'} ${AUDIT.token_rule || ''}`;
    // superlatives
    const supEl = $('#superlatives');
    if (supEl) {
      const sup = [];
      if (SUP.longest_gap) sup.push(['最长断档', `${SUP.longest_gap.days} 天`, `${SUP.longest_gap.from} → ${SUP.longest_gap.to}`]);
      if (SUP.latest_hour != null) sup.push(['最晚收工', `${String(SUP.latest_hour).padStart(2, '0')}:00 后`, `这一小时还有 ${fmtInt(SUP.latest_hour_events || 0)} 条交互事件`]);
      if (SUP.peak_cost_day) sup.push(['最烧钱的一天', fmtUsd(SUP.peak_cost_day.cost, 2), `${SUP.peak_cost_day.date} · 估算 API 价值`]);
      if (SUP.busiest_weekday) sup.push(['最忙的星期', SUP.busiest_weekday, `按全年 token 总量 · ${SUP.busiest_weekday_note || '按星期几（周一至周日）'}汇总`]);
      if (T.sessions) sup.push(['单会话均值', fmtTok(T.tokens / T.sessions), `全年 ${fmtInt(T.sessions)} 个会话`]);
      if (T.best_streak) sup.push(['最长连击', `${T.best_streak.days} 天`, `${T.best_streak.start} → ${T.best_streak.end}`]);
      supEl.innerHTML = sup.slice(0, 4).map(s => `<div class="sup"><div class="sk">${esc(s[0])}</div><div class="sv">${esc(s[1])}</div><div class="sn">${esc(s[2])}</div></div>`).join('');
    }
    // ROI
    const input = $('#roiInput'), cur = $('#roiCur'), out = $('#roiOut'), sym = $('#roiSym');
    function calcRoi() {
      if (!out) return;
      const raw = parseFloat(input ? input.value : '');
      if (!raw || raw <= 0) { out.innerHTML = '填个数字试试：今年到底回本了几倍？'; return; }
      const cost = Number(T.cost) || 0;
      if (cost <= 0) { out.innerHTML = '今年记录到的 API 估算价值是 <b>$0</b>（可能全部走免费 / 套餐额度，或日志没有价格），算不出回本倍数。'; return; }
      const rate = cur && cur.value === 'CNY' ? 7.2 : 1;
      const paidUsd = raw / rate;
      const ratio = cost / paidUsd;
      const verdict = ratio >= 10 ? '血赚，建议给 AI 加鸡腿。' : ratio >= 3 ? '值回票价，明年还能再战。' : ratio >= 1 ? '回本了，刚好没白忙。' : '没回本——但快乐无价。';
      out.innerHTML = `API 估算价值 ${fmtUsd(cost, 2)} ÷ 实付 ${fmtUsd(paidUsd, 2)} ≈ <b>${ratio.toFixed(1)}×</b><br>${verdict}`;
    }
    if (input) input.addEventListener('input', calcRoi);
    if (cur) cur.addEventListener('change', () => { if (sym) sym.textContent = cur.value === 'CNY' ? '¥' : '$'; calcRoi(); });
  }

  /* ---------- 05 GUESS ---------- */
  function renderGuess() {
    const panel = $('#guessPanel'); if (!panel) return;
    const agentsForOpts = sortedAgents.map(a => a.name);
    const topAgentName = topAgent.name;
    const aOpts = shuffleSeeded(agentsForOpts.slice(0, Math.min(4, agentsForOpts.length)), 202601 + agentsForOpts.length);
    const modelNames = MODELS.map(m => m.model);
    const mOpts = shuffleSeeded(modelNames.slice(0, Math.min(4, modelNames.length)), 202602 + modelNames.length);
    const months = (MONTHLY.labels || []).map((lab, i) => ({ lab, i, cost: (MONTHLY.cost_total || [])[i] || 0, tokens: (MONTHLY.tokens_total || [])[i] || 0 })).filter(x => x.tokens > 0 || x.cost > 0);
    const useCostQ = (Number(T.cost) || 0) > 0;
    const sortKey = useCostQ ? 'cost' : 'tokens';
    const byPeak = months.slice().sort((a, b) => b[sortKey] - a[sortKey]); const peakM = byPeak[0] || { lab: '—', cost: 0, tokens: 0, i: 0 };
    const mLabel = lab => `${String(lab).slice(0, 4)} 年 ${parseInt(String(lab).slice(5), 10)} 月`;
    const otherMonths = months.filter(m => m.lab !== peakM.lab).sort((a, b) => b[sortKey] - a[sortKey]).slice(0, 3);
    const monthOpts = shuffleSeeded([peakM].concat(otherMonths).map(m => m.lab), 202603 + months.length);
    const q3 = useCostQ
      ? { k: 'Q3 · BIGGEST BILL', q: '今年估算 API 价值最高的月份是？', opts: monthOpts.map(l => mLabel(l)), a: mLabel(peakM.lab), why: `${mLabel(peakM.lab)} 估算 ${fmtUsd(peakM.cost, 2)}，占全年估算价值的 ${fmtPct(peakM.cost / (T.cost || 1) * 100)}。` }
      : { k: 'Q3 · BUSIEST MONTH', q: '今年 tokens 最多的月份是？', opts: monthOpts.map(l => mLabel(l)), a: mLabel(peakM.lab), why: `${mLabel(peakM.lab)} 用了 ${fmtTok(peakM.tokens)} tokens，占全年 ${fmtPct(peakM.tokens / (T.tokens || 1) * 100)}。今年记录的估算费用为 $0，所以这题改比用量。` };
    let qs = [
      { k: 'Q1 · TOP AGENT', q: '今年 token 最多的 Agent 是？', opts: aOpts, a: topAgentName, why: `${topAgentName} 吃掉 ${fmtTok(topAgent.tokens)} tokens，占全年 ${fmtPct(topAgent.share_tokens)}，估算费用 ${fmtUsd(topAgent.cost, 2)}。` },
      { k: 'Q2 · TOP MODEL', q: '今年用得最多的模型是？', opts: mOpts, a: topModel.model, why: `${topModel.model} 全年 ${fmtTok(topModel.tokens)} tokens，占 ${fmtPct(topModel.share)}；来自 ${esc(topModel.family || '')} 家族。` },
      q3
    ].filter(q => q.opts.length >= 2);
    if (!qs.length) { const sec = $('#guess'); if (sec) sec.style.display = 'none'; return; }
    let picked = qs.map(() => null), revealed = false;
    const qCount = qs.length;
    function render() {
      panel.innerHTML = qs.map((q, i) => `<div class="gq ${revealed ? 'revealed' : ''}" data-q="${i}"><div class="gq-k">${q.k}</div><div class="gq-q">${esc(q.q)}</div><div class="gq-opts">${q.opts.map(o => {
        let cls = '';
        if (revealed) cls = o === q.a ? ' right' : (o === picked[i] ? ' wrong' : '');
        else if (o === picked[i]) cls = ' selected';
        return `<button class="gq-opt${cls}" type="button" data-q="${i}" data-opt="${esc(o)}" ${revealed ? 'disabled' : ''}>${esc(o)}</button>`;
      }).join('')}</div><div class="gq-why">${revealed ? (picked[i] === q.a ? '✓ 答对了。' : '✗ 差一点，正确答案是 ' + esc(q.a) + '。') + ' ' + esc(q.why) : ''}</div></div>`).join('') +
        `<div class="guess-foot"><div class="guess-result" id="guessResult">${revealed ? resultText() : `已选 ${picked.filter(Boolean).length} / ${qCount} · 选完点右边揭晓`}</div><button class="btn btn-accent" id="guessBtn" type="button">${revealed ? '↺ 再猜一次' : '揭晓答案 →'}</button></div>`;
      $$('.gq-opt', panel).forEach(b => b.addEventListener('click', () => { if (revealed) return; picked[+b.dataset.q] = b.dataset.opt; render(); }));
      const btn = $('#guessBtn', panel);
      if (btn) btn.addEventListener('click', () => {
        if (revealed) { revealed = false; picked = qs.map(() => null); render(); return; }
        if (picked.some(x => !x)) { toast(`还有题没选，先选完 ${qCount} 题`); return; }
        revealed = true; render();
      });
    }
    function resultText() {
      const score = qs.filter((q, i) => picked[i] === q.a).length;
      const line = score === qCount ? (qCount >= 3 ? '全对。你比报告还懂你的一年。' : '全对。数据和你心有灵犀。') : score >= Math.ceil(qCount / 2) ? '不错，至少没把自己熬过的夜全忘了。' : score === 1 ? '只对一题——数据替你记着，你负责忘。' : '没事，数据记得就行。';
      return `<b>${score} / ${qCount}</b> · ${line}`;
    }
    render();
  }

  /* ============================================================
     SHARE STUDIO — canvas themes / formats / storyboard / reel
     ============================================================ */
  const THEMES = [
    { id: 'neon', name: 'Neon Ledger', bg: '#07100d', bg2: '#0b1a15', ink: '#f2fff9', sub: '#9fc3b4', dim: '#6f9486', accent: '#8cf5c8', accent2: '#ffcf70', panel: '#0f201a', line: '#1d3b31', track: '#163029' },
    { id: 'paper', name: 'Editorial Paper', bg: '#f3eee2', bg2: '#ebe4d5', ink: '#16140f', sub: '#5c564a', dim: '#857d6d', accent: '#0a7a57', accent2: '#a6540a', panel: '#fbf8f1', line: '#d5cbb7', track: '#e4dccb' },
    { id: 'sunset', name: 'Sunset Tape', bg: '#1a0b0a', bg2: '#2a120d', ink: '#fff4ea', sub: '#d4a98e', dim: '#9b735f', accent: '#ff9d6c', accent2: '#ffd166', panel: '#2b140e', line: '#4a281c', track: '#3a1e14' },
    { id: 'terminal', name: 'Green Terminal', bg: '#020604', bg2: '#04100a', ink: '#b8ffd6', sub: '#6fcf9d', dim: '#3f8f68', accent: '#4dff9e', accent2: '#e9ff70', panel: '#06160e', line: '#0f3a26', track: '#0b2a1c' },
    { id: 'ocean', name: 'Midnight Ocean', bg: '#060b1a', bg2: '#0a1530', ink: '#eef4ff', sub: '#9bb2d9', dim: '#66799f', accent: '#7cc4ff', accent2: '#c7a6ff', panel: '#0d1a38', line: '#1d305c', track: '#14244a' }
  ];
  const FORMATS = { poster: { w: 1080, h: 1440, label: 'POSTER · 3:4' }, story: { w: 1080, h: 1920, label: 'STORY · 9:16' }, square: { w: 1080, h: 1080, label: 'SQUARE · 1:1' } };
  const FONT_SANS = '"Manrope", "Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif';
  const FONT_MONO = '"Geist Mono", "Cascadia Mono", Consolas, "Microsoft YaHei", monospace';
  const FONT_SERIF = '"Iowan Old Style", "Palatino Linotype", Georgia, "Songti SC", "Noto Serif SC", "SimSun", serif';
  const studio = { format: 'poster', theme: 'neon', hideUsd: false, hideModelNames: false };
  const themeById = id => THEMES.find(t => t.id === id) || THEMES[0];
  const MODEL_NAME = () => studio.hideModelNames ? '年度模型' : topModel.model;
  const YEAR = R.meta.year;
  const IS_DEMO = R.meta.mode === 'demo';
  // Apply the studio privacy toggles to any free text that may mention money or model names.
  const MONEY_RE = /(?:[$¥€£]|USD|CNY|RMB)\s?\d[\d,]*(?:\.\d+)?/g;
  const redactText = s => {
    let out = String(s == null ? '' : s);
    if (studio.hideUsd) out = out.replace(MONEY_RE, '••••');
    if (studio.hideModelNames) { for (const m of MODELS) { if (m && m.model) out = out.split(m.model).join('年度模型'); } }
    return out;
  };

  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fitFont(ctx, text, maxW, startPx, weight, family) {
    let size = startPx; ctx.font = `${weight} ${size}px ${family}`;
    while (ctx.measureText(text).width > maxW && size > 14) { size -= 2; ctx.font = `${weight} ${size}px ${family}`; }
    return size;
  }
  function wrapLines(ctx, text, maxW, maxLines) {
    const words = String(text).split(/(?<=\s)|(?<=[，。、；：])/u).filter(Boolean);
    const lines = []; let cur = '';
    for (const w of words) {
      if (ctx.measureText(cur + w).width > maxW && cur) { lines.push(cur); cur = w; if (lines.length >= (maxLines || 2)) break; }
      else cur += w;
    }
    if (cur && lines.length < (maxLines || 2)) lines.push(cur);
    return lines;
  }
  function drawBg(ctx, W, H, p) {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.bg); g.addColorStop(1, p.bg2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.86, H * 0.08, 0, W * 0.86, H * 0.08, W * 0.7);
    glow.addColorStop(0, hexA(p.accent, 0.18)); glow.addColorStop(1, hexA(p.accent, 0)); ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    const glow2 = ctx.createRadialGradient(W * 0.06, H * 0.96, 0, W * 0.06, H * 0.96, W * 0.65);
    glow2.addColorStop(0, hexA(p.accent2, 0.1)); glow2.addColorStop(1, hexA(p.accent2, 0)); ctx.fillStyle = glow2; ctx.fillRect(0, 0, W, H);
    // dot grid
    ctx.fillStyle = hexA(p.ink, 0.07);
    for (let y = 36; y < H; y += 44) for (let x = 36; x < W; x += 44) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill(); }
  }
  function hexA(hex, a) {
    const h = String(hex).replace('#', ''); const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    const r = parseInt(n.slice(0, 2), 16) || 0, g = parseInt(n.slice(2, 4), 16) || 0, b = parseInt(n.slice(4, 6), 16) || 0;
    return `rgba(${r},${g},${b},${a})`;
  }
  function drawBrand(ctx, W, M, p, y) {
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = p.accent; rr(ctx, M, y - 16, 32, 32, 9); ctx.fill();
    ctx.fillStyle = p.bg; ctx.font = `700 17px ${FONT_MONO}`; ctx.fillText('AR', M + 4, y + 1);
    ctx.fillStyle = p.ink; ctx.font = `600 23px ${FONT_MONO}`; ctx.fillText('AGENTRECEIPT', M + 44, y + 1);
    ctx.textAlign = 'right'; ctx.fillStyle = p.sub; ctx.font = `500 21px ${FONT_MONO}`;
    ctx.fillText((IS_DEMO ? 'DEMO · ' : 'LOCAL · ') + YEAR, W - M, y + 1);
    ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(M, y + 34); ctx.lineTo(W - M, y + 34); ctx.stroke();
  }
  function drawFooter(ctx, W, H, M, p, extra) {
    ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(M, H - 102); ctx.lineTo(W - M, H - 102); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.dim; ctx.font = `500 19px ${FONT_MONO}`;
    ctx.fillText(extra || 'LOCAL ONLY · ZERO UPLOAD · NO PROMPTS', M, H - 64);
    ctx.textAlign = 'right'; ctx.fillStyle = p.accent; ctx.fillText('github.com/emmmdty/agentreceipt', W - M, H - 64);
  }
  function drawChips(ctx, x, y, W, p, chips, cols, ch) {
    ch = ch || 108;
    const gap = 12, cw = (W - gap * (cols - 1)) / cols;
    chips.forEach((c, i) => {
      const cx = x + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (ch + gap);
      rr(ctx, cx, cy, cw, ch, 18); ctx.fillStyle = hexA(p.panel, .9); ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.dim; ctx.font = `600 18px ${FONT_MONO}`; ctx.fillText(c[0], cx + 20, cy + 30);
      ctx.fillStyle = p.ink; ctx.font = `700 36px ${FONT_MONO}`; fitFont(ctx, c[1], cw - 40, 36, 700, FONT_MONO); ctx.fillText(c[1], cx + 20, cy + 74);
    });
  }
  function drawAgentBars(ctx, x, y, W, p, maxRows, rowH, barH) {
    const rows = sortedAgents.slice(0, maxRows); const max = (rows[0] && rows[0].tokens) || 1;
    rows.forEach((a, i) => {
      const ry = y + i * rowH;
      ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.font = `700 23px ${FONT_MONO}`;
      const val = `${fmtTok(a.tokens)} · ${fmtPct(a.share_tokens)}`, vw = ctx.measureText(val).width;
      ctx.fillStyle = p.ink; ctx.fillText(val, x + W, ry);
      ctx.textAlign = 'left'; ctx.fillStyle = p.sub; ctx.font = `600 22px ${FONT_SANS}`;
      ctx.fillText(clipText(ctx, a.name, W - vw - 28), x, ry);
      rr(ctx, x, ry + 24, W, barH, barH / 2); ctx.fillStyle = p.track; ctx.fill();
      const bw = Math.max(8, W * a.tokens / max);
      rr(ctx, x, ry + 24, bw, barH, barH / 2); ctx.fillStyle = safeColor(a.color, p.accent); ctx.fill();
    });
  }
  function drawPoster(ctx, W, H, p) {
    const M = 76, story = H > 1600; drawBg(ctx, W, H, p);
    drawBrand(ctx, W, M, p, story ? 100 : 88);
    const demoStamp = IS_DEMO ? 'DEMO DATA · 合成演示' : '';
    // kicker
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.accent; ctx.font = `700 21px ${FONT_MONO}`;
    ctx.fillText(`ANNUAL AI CODING YEARBOOK · ${YEAR}`, M, story ? 228 : 190);
    // headline
    ctx.fillStyle = p.ink; ctx.font = `600 ${story ? 82 : 68}px ${FONT_SERIF}`;
    fitFont(ctx, `与 ${sortedAgents.length} 个 Agent 的一年`, W - M * 2, story ? 82 : 68, 600, FONT_SERIF);
    ctx.fillText(`与 ${sortedAgents.length} 个 Agent 的一年`, M, story ? 332 : 268);
    // huge total (adaptive units: 68.42B / 1.20M / 980K)
    const totalStr = fmtTok(T.tokens);
    ctx.fillStyle = p.accent; ctx.font = `700 ${story ? 206 : 166}px ${FONT_MONO}`;
    fitFont(ctx, totalStr, W - M * 2, story ? 206 : 166, 700, FONT_MONO); ctx.fillText(totalStr, M - 6, story ? 536 : 408);
    ctx.fillStyle = p.sub; ctx.font = `600 23px ${FONT_MONO}`;
    ctx.fillText('TOTAL TOKENS · 全年总量', M, story ? 650 : 506);
    if (!studio.hideUsd) {
      ctx.textAlign = 'right';
      if (story) {
        ctx.fillStyle = p.ink; ctx.font = `700 26px ${FONT_MONO}`; ctx.fillText(`${fmtUsd(T.cost, 2)} · EST. API VALUE`, W - M, 228);
      } else {
        ctx.fillStyle = p.ink; ctx.font = `700 36px ${FONT_MONO}`; ctx.fillText(fmtUsd(T.cost, 2), W - M, 486);
        ctx.fillStyle = p.dim; ctx.font = `500 18px ${FONT_MONO}`; ctx.fillText('EST. API VALUE · 非实付', W - M, 518);
      }
      ctx.textAlign = 'left';
    }
    // chips
    const chips = [['ACTIVE DAYS', `${T.active_days} 天`], ...(T.sessions != null ? [['SESSIONS', fmtInt(T.sessions)]] : []), ['CACHE READ', fmtPct(T.cache_share)], ['FIRST CONTACT', `第 ${FU.day_number || '—'} 天`]];
    drawChips(ctx, M, story ? 704 : 556, W - M * 2, p, chips, chips.length, story ? 124 : 108);
    // agents
    ctx.textAlign = 'left'; ctx.fillStyle = p.accent2; ctx.font = `700 20px ${FONT_MONO}`; ctx.fillText('THE LEDGERS · 谁在替你打工', M, story ? 952 : 786);
    drawAgentBars(ctx, M, story ? 1008 : 832, W - M * 2, p, Math.min(4, sortedAgents.length), story ? 88 : 68, story ? 14 : 12);
    // model of year
    const my = story ? 1420 : 1140;
    rr(ctx, M, my - 34, W - M * 2, 96, 18); ctx.fillStyle = hexA(p.panel, .9); ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = p.dim; ctx.font = `600 18px ${FONT_MONO}`; ctx.fillText('MODEL OF THE YEAR', M + 22, my + 2);
    ctx.fillStyle = p.ink; ctx.font = `700 30px ${FONT_MONO}`; fitFont(ctx, MODEL_NAME(), W - M * 2 - 260, 30, 700, FONT_MONO); ctx.fillText(MODEL_NAME(), M + 22, my + 38);
    ctx.textAlign = 'right'; ctx.fillStyle = p.accent2; ctx.font = `700 24px ${FONT_MONO}`; ctx.fillText(`${fmtTok(topModel.tokens)} · ${fmtPct(topModel.share)}`, W - M - 22, my + 18);
    // persona footer
    const fy = story ? H - 350 : H - 236;
    ctx.strokeStyle = p.line; ctx.beginPath(); ctx.moveTo(M, fy); ctx.lineTo(W - M, fy); ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = p.accent; ctx.font = `700 19px ${FONT_MONO}`; ctx.fillText(`年度人格 · ${(R.persona && R.persona.en) || 'THE ORCHESTRATOR'}`, M, fy + 36);
    const pName = (R.persona && R.persona.name) || '多线编排者';
    ctx.fillStyle = p.ink; ctx.font = `600 54px ${FONT_SERIF}`; fitFont(ctx, pName, W - M * 2, 54, 600, FONT_SERIF); ctx.fillText(pName, M, fy + 96);
    const pTag = redactText((R.persona && R.persona.tagline) || '验证驱动 · 成本敏感 · 多线并行');
    ctx.fillStyle = p.sub; ctx.font = `500 20px ${FONT_MONO}`; ctx.fillText(clipText(ctx, pTag, W - M * 2), M, fy + 140);
    if (demoStamp) { ctx.textAlign = 'right'; ctx.fillStyle = p.accent2; ctx.font = `600 19px ${FONT_MONO}`; ctx.fillText(demoStamp, W - M, fy + 36); }
    drawFooter(ctx, W, H, M, p);
  }
  function drawSquare(ctx, W, H, p) {
    const M = 60; drawBg(ctx, W, H, p); drawBrand(ctx, W, M, p, 70);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.accent; ctx.font = `700 18px ${FONT_MONO}`; ctx.fillText(`ANNUAL AI CODING YEARBOOK · ${YEAR}`, M, 148);
    ctx.fillStyle = p.ink; ctx.font = `600 46px ${FONT_SERIF}`; fitFont(ctx, `与 ${sortedAgents.length} 个 Agent 的一年`, W - M * 2, 46, 600, FONT_SERIF); ctx.fillText(`与 ${sortedAgents.length} 个 Agent 的一年`, M, 204);
    const totalStr = fmtTok(T.tokens);
    ctx.fillStyle = p.accent; ctx.font = `700 132px ${FONT_MONO}`; fitFont(ctx, totalStr, W - M * 2 - (studio.hideUsd ? 0 : 260), 132, 700, FONT_MONO); ctx.fillText(totalStr, M - 4, 314);
    ctx.fillStyle = p.sub; ctx.font = `600 19px ${FONT_MONO}`; ctx.fillText(`TOTAL TOKENS · ${T.active_days} 活跃日${T.sessions != null ? ` · ${fmtInt(T.sessions)} 会话` : ''}`, M, 388);
    if (!studio.hideUsd) { ctx.textAlign = 'right'; ctx.fillStyle = p.ink; ctx.font = `700 30px ${FONT_MONO}`; ctx.fillText(fmtUsd(T.cost, 2), W - M, 300); ctx.fillStyle = p.dim; ctx.font = `500 16px ${FONT_MONO}`; ctx.fillText('EST. API VALUE', W - M, 332); }
    ctx.textAlign = 'left';
    drawAgentBars(ctx, M, 442, W - M * 2, p, Math.min(4, sortedAgents.length), 58, 10);
    // model row + persona
    const fy = 742;
    rr(ctx, M, fy, W - M * 2, 74, 16); ctx.fillStyle = hexA(p.panel, .9); ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = p.dim; ctx.font = `600 16px ${FONT_MONO}`; ctx.fillText('MODEL OF THE YEAR', M + 18, fy + 24);
    ctx.fillStyle = p.ink; ctx.font = `700 26px ${FONT_MONO}`; fitFont(ctx, MODEL_NAME(), W - M * 2 - 240, 26, 700, FONT_MONO); ctx.fillText(MODEL_NAME(), M + 18, fy + 52);
    ctx.textAlign = 'right'; ctx.fillStyle = p.accent2; ctx.font = `700 21px ${FONT_MONO}`; ctx.fillText(`${fmtTok(topModel.tokens)} · ${fmtPct(topModel.share)}`, W - M - 18, fy + 40);
    ctx.textAlign = 'left'; ctx.fillStyle = p.accent; ctx.font = `700 17px ${FONT_MONO}`; ctx.fillText(`年度人格 · ${(R.persona && R.persona.en) || 'THE ORCHESTRATOR'}`, M, fy + 114);
    const sqName = (R.persona && R.persona.name) || '多线编排者';
    ctx.fillStyle = p.ink; ctx.font = `600 44px ${FONT_SERIF}`; fitFont(ctx, sqName, W - M * 2, 44, 600, FONT_SERIF); ctx.fillText(sqName, M, fy + 160);
    if (IS_DEMO) { ctx.textAlign = 'right'; ctx.fillStyle = p.accent2; ctx.font = `600 16px ${FONT_MONO}`; ctx.fillText('DEMO DATA · 合成演示', W - M, fy + 114); }
    ctx.strokeStyle = p.line; ctx.beginPath(); ctx.moveTo(M, H - 74); ctx.lineTo(W - M, H - 74); ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = p.dim; ctx.font = `500 16px ${FONT_MONO}`; ctx.fillText('LOCAL ONLY · ZERO UPLOAD · NO PROMPTS', M, H - 44);
    ctx.textAlign = 'right'; ctx.fillStyle = p.accent; ctx.fillText('github.com/emmmdty/agentreceipt', W - M, H - 44);
  }
  function drawShareCard(ctx, format, p) {
    const f = FORMATS[format] || FORMATS.poster; ctx.clearRect(0, 0, f.w, f.h);
    if (format === 'square') drawSquare(ctx, f.w, f.h, p); else drawPoster(ctx, f.w, f.h, p);
  }
  /* storyboard cards 1080x1440 */
  function drawStoryCard(ctx, idx, p) {
    const W = 1080, H = 1440, M = 76; drawBg(ctx, W, H, p); drawBrand(ctx, W, M, p, 88);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = p.accent; ctx.font = `700 20px ${FONT_MONO}`; ctx.fillText(`0${idx + 1} / 08 · ${['COVER', 'THE NUMBERS', 'THE AGENTS', 'THE MODELS', 'FIRST CONTACT', 'THE MONTHS', 'THE PERSONA', 'OUTRO'][idx]}`, M, 186);
    const title = (txt, y, size) => { ctx.fillStyle = p.ink; ctx.font = `600 ${size || 64}px ${FONT_SERIF}`; fitFont(ctx, txt, W - M * 2, size || 64, 600, FONT_SERIF); ctx.fillText(txt, M, y); };
    const foot = () => drawFooter(ctx, W, H, M, p);
    if (idx === 0) {
      ctx.fillStyle = p.ink; ctx.font = `600 44px ${FONT_MONO}`; ctx.fillText(`一年，${sortedAgents.length} 个 Agent，`, M, 320);
      ctx.fillStyle = p.ink; ctx.font = `600 118px ${FONT_SERIF}`; fitFont(ctx, '把账算清楚。', W - M * 2, 118, 600, FONT_SERIF); ctx.fillText('把账算清楚。', M, 450);
      ctx.fillStyle = p.accent; ctx.font = `700 200px ${FONT_MONO}`; fitFont(ctx, fmtTok(T.tokens), W - M * 2, 200, 700, FONT_MONO); ctx.fillText(fmtTok(T.tokens), M - 6, 700);
      ctx.fillStyle = p.sub; ctx.font = `600 28px ${FONT_MONO}`; ctx.fillText(`TOTAL TOKENS · ${YEAR}`, M, 820);
      ctx.strokeStyle = p.line; ctx.beginPath(); ctx.moveTo(M, 900); ctx.lineTo(W - M, 900); ctx.stroke();
      ctx.fillStyle = p.sub; ctx.font = `500 30px ${FONT_SANS}`;
      ctx.fillText(`${T.active_days} 个活跃日${T.sessions != null ? ` · ${fmtInt(T.sessions)} 个会话` : ''} · ${MODELS_COUNT} 个模型`, M, 960);
      ctx.fillText(`第一次使用：${FU.first_at || FU.first_date}（第 ${FU.day_number} 天）`, M, 1016);
      ctx.fillStyle = p.accent2; ctx.font = `700 28px ${FONT_MONO}`; ctx.fillText('YOUR AI CODING YEAR, WITH RECEIPTS.', M, 1110);
      foot();
    } else if (idx === 1) {
      title('先看三笔账。', 300, 74);
      const rows = [
        ['TOTAL TOKENS', fmtTok(T.tokens), '全年总量，含缓存读取'],
        ...(studio.hideUsd ? [] : [['EST. API VALUE', fmtUsd(T.cost, 2), '估算价值，不是实付']]),
        ['ACTIVE DAYS', `${T.active_days} 天`, `最长连续 ${T.best_streak ? T.best_streak.days : 0} 天`],
        ['CACHE SHARE', fmtPct(T.cache_share), `缓存读取 ${fmtTok(T.cache_read)}`]
      ];
      rows.forEach((r, i) => {
        const y = 420 + i * 170; rr(ctx, M, y, W - M * 2, 140, 20); ctx.fillStyle = hexA(p.panel, .92); ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.stroke();
        ctx.textAlign = 'left'; ctx.fillStyle = p.dim; ctx.font = `600 21px ${FONT_MONO}`; ctx.fillText(r[0], M + 26, y + 38);
        ctx.fillStyle = p.ink; ctx.font = `700 48px ${FONT_MONO}`; ctx.fillText(r[1], M + 26, y + 88);
        ctx.textAlign = 'right'; ctx.fillStyle = p.sub; ctx.font = `500 21px ${FONT_SANS}`; ctx.fillText(r[2], W - M - 24, y + 88);
      });
      ctx.textAlign = 'left'; foot();
    } else if (idx === 2) {
      title('谁在替你打工？', 300, 74);
      ctx.fillStyle = p.sub; ctx.font = `500 26px ${FONT_SANS}`; ctx.fillText(`${sortedAgents.length} 个账本，合计 ${fmtTok(T.tokens)} tokens；点开报告可看每家的月度曲线。`, M, 366);
      drawAgentBars(ctx, M, 470, W - M * 2, p, Math.min(5, sortedAgents.length), 118, 18);
      foot();
    } else if (idx === 3) {
      title('年度模型，是它。', 300, 74);
      ctx.fillStyle = p.accent2; ctx.font = `700 30px ${FONT_MONO}`; ctx.fillText('MODEL OF THE YEAR', M, 420);
      ctx.fillStyle = p.ink; ctx.font = `700 74px ${FONT_MONO}`; fitFont(ctx, MODEL_NAME(), W - M * 2, 74, 700, FONT_MONO); ctx.fillText(MODEL_NAME(), M, 520);
      ctx.fillStyle = p.accent; ctx.font = `700 64px ${FONT_MONO}`; ctx.fillText(`${fmtTok(topModel.tokens)} · ${fmtPct(topModel.share)}`, M, 612);
      ctx.fillStyle = p.sub; ctx.font = `500 24px ${FONT_MONO}`; ctx.fillText(studio.hideModelNames ? '模型家族已隐藏 · 按 token 排序' : `${topModel.family || ''} · 按日志 model 字段归属`, M, 668);
      const top = MODELS.slice(0, 5); const max = (top[0] && top[0].tokens) || 1;
      top.forEach((m, i) => {
        const y = 770 + i * 92;
        const mLabel = studio.hideModelNames ? `模型 #${i + 1}` : m.model;
        ctx.textAlign = 'left'; ctx.fillStyle = p.ink; ctx.font = `600 25px ${FONT_MONO}`; fitFont(ctx, mLabel, 560, 25, 600, FONT_MONO); ctx.fillText(mLabel, M, y);
        ctx.textAlign = 'right'; ctx.fillStyle = p.sub; ctx.font = `600 22px ${FONT_MONO}`; ctx.fillText(`${fmtTok(m.tokens)} · ${fmtPct(m.share)}`, W - M, y);
        rr(ctx, M, y + 22, W - M * 2, 12, 6); ctx.fillStyle = p.track; ctx.fill(); rr(ctx, M, y + 22, Math.max(6, (W - M * 2) * m.tokens / max), 12, 6); ctx.fillStyle = familyColor(m.family); ctx.fill();
      });
      ctx.textAlign = 'left'; foot();
    } else if (idx === 4) {
      ctx.fillStyle = p.accent; ctx.font = `700 28px ${FONT_MONO}`; ctx.fillText('TOGETHER / 已同行', M, 320);
      ctx.fillStyle = p.accent; ctx.font = `700 250px ${FONT_MONO}`; fitFont(ctx, String(FU.day_number || '—'), W - M * 2, 250, 700, FONT_MONO); ctx.fillText(String(FU.day_number || '—'), M - 8, 540);
      ctx.fillStyle = p.ink; ctx.font = `600 66px ${FONT_SERIF}`; fitFont(ctx, `第 ${FU.day_number} 天 · 初遇 ${FU.first_date}`, W - M * 2, 66, 600, FONT_SERIF); ctx.fillText(`第 ${FU.day_number} 天 · 初遇 ${FU.first_date}`, M, 700);
      ctx.fillStyle = p.sub; ctx.font = `500 28px ${FONT_SANS}`;
      const lines = wrapLines(ctx, FU.first_detail || '', W - M * 2, 3); lines.forEach((l, i) => ctx.fillText(l, M, 780 + i * 46));
      ctx.fillStyle = p.accent2; ctx.font = `600 26px ${FONT_MONO}`;
      ctx.fillText(`第一次使用：${FU.first_at || FU.first_date}`, M, 960);
      ctx.fillStyle = p.dim; ctx.font = `500 23px ${FONT_MONO}`;
      ctx.fillText(`第 1 天 → 第 ${FU.day_number} 天 · ${FU.active_days} 个活跃日`, M, 1012);
      if (FU.next_milestone) ctx.fillText(`下一个整百天：第 ${FU.next_milestone.day} 天 · ${FU.next_milestone.date}`, M, 1058);
      foot();
    } else if (idx === 5) {
      title('节奏与峰值。', 300, 74);
      ctx.fillStyle = p.sub; ctx.font = `500 26px ${FONT_SANS}`; ctx.fillText(`峰值月 ${T.peak_month ? T.peak_month.month : '—'} · ${fmtTok(T.peak_month ? T.peak_month.tokens : 0)} tokens · 峰值日 ${T.peak_day ? T.peak_day.date : '—'} · ${fmtTok(T.peak_day ? T.peak_day.tokens : 0)}`, M, 366);
      const vals = (MONTHLY.tokens_total || []).slice(0, 12); const max = Math.max(1, ...vals);
      const baseY = 1090, chartH = 520, bw = (W - M * 2) / 12;
      vals.forEach((v, i) => {
        const h = Math.max(3, v / max * chartH); const x = M + i * bw + bw * 0.16, w = bw * 0.68;
        rr(ctx, x, baseY - h, w, h, 8); ctx.fillStyle = i === vals.indexOf(max) ? p.accent : p.sub; ctx.globalAlpha = i === vals.indexOf(max) ? 1 : .55; ctx.fill(); ctx.globalAlpha = 1;
        ctx.textAlign = 'center'; ctx.fillStyle = p.dim; ctx.font = `500 20px ${FONT_MONO}`; ctx.fillText(`${i + 1}月`, x + w / 2, baseY + 34);
        if (v === max) { ctx.fillStyle = p.accent; ctx.font = `700 24px ${FONT_MONO}`; ctx.fillText(fmtTok(v), x + w / 2, baseY - h - 24); }
      });
      ctx.textAlign = 'left'; foot();
    } else if (idx === 6) {
      ctx.fillStyle = p.accent; ctx.font = `700 28px ${FONT_MONO}`; ctx.fillText(`年度人格 · ${(R.persona && R.persona.en) || 'THE ORCHESTRATOR'}`, M, 330);
      ctx.fillStyle = p.ink; ctx.font = `600 116px ${FONT_SERIF}`; fitFont(ctx, (R.persona && R.persona.name) || '多线编排者', W - M * 2, 116, 600, FONT_SERIF); ctx.fillText((R.persona && R.persona.name) || '多线编排者', M, 490);
      ctx.fillStyle = p.sub; ctx.font = `500 30px ${FONT_SANS}`;
      wrapLines(ctx, redactText((R.persona && R.persona.tagline) || ''), W - M * 2, 2).forEach((l, i) => ctx.fillText(l, M, 590 + i * 48));
      // Traits that quote a currency amount are dropped while "hide USD" is on.
      const traits = ((R.persona && R.persona.traits) || []).filter(t => !studio.hideUsd || !new RegExp(MONEY_RE.source).test(String(t))).map(redactText);
      traits.slice(0, 4).forEach((t, i) => {
        const y = 740 + i * 112; rr(ctx, M, y, W - M * 2, 88, 18); ctx.fillStyle = hexA(p.panel, .92); ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = p.accent; ctx.font = `700 22px ${FONT_MONO}`; ctx.fillText(String(i + 1).padStart(2, '0'), M + 24, y + 44);
        ctx.fillStyle = p.ink; ctx.font = `600 30px ${FONT_SANS}`; fitFont(ctx, t, W - M * 2 - 120, 30, 600, FONT_SANS); ctx.fillText(t, M + 86, y + 44);
      });
      foot();
    } else {
      title('这本账，带收据。', 340, 88);
      ctx.fillStyle = p.sub; ctx.font = `500 32px ${FONT_SANS}`;
      const msg = '100% 本地生成 · 零上传 · 不需要 API Key · 开源 MIT。所有数字都能回到本地日志复算，缺的月份不补零。';
      wrapLines(ctx, msg, W - M * 2, 3).forEach((l, i) => ctx.fillText(l, M, 480 + i * 52));
      const rows = [['✓', '本地日志 → 单文件 HTML'], ['✓', '3 种版式 × 5 套配色 × 故事套图'], ['✓', '6 秒 Reel · 本地录制'], ['✓', '口径、来源、隐私全部写明']];
      rows.forEach((r, i) => { const y = 720 + i * 92; ctx.fillStyle = p.accent; ctx.font = `700 36px ${FONT_MONO}`; ctx.fillText(r[0], M, y); ctx.fillStyle = p.ink; ctx.font = `600 31px ${FONT_SANS}`; ctx.fillText(r[1], M + 60, y); });
      ctx.fillStyle = p.accent; ctx.font = `700 34px ${FONT_MONO}`; ctx.fillText('npx github:emmmdty/agentreceipt', M, 1150);
      ctx.fillStyle = p.dim; ctx.font = `500 23px ${FONT_MONO}`; ctx.fillText('生成你的同款年度报告 →', M, 1198);
      foot();
    }
  }
  function makeDonutCanvas(ctx, x, y, R0, items, p) {
    const total = items.reduce((s, it) => s + it.v, 0) || 1; let a0 = -Math.PI / 2;
    items.forEach(it => { const a1 = a0 + Math.PI * 2 * it.v / total; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R0, a0, a1); ctx.closePath(); ctx.fillStyle = it.c; ctx.fill(); a0 = a1; });
    ctx.beginPath(); ctx.arc(x, y, R0 * .62, 0, Math.PI * 2); ctx.fillStyle = p.bg; ctx.fill();
  }

  /* ---------- studio UI ---------- */
  let studioCanvas, studioCtx;
  function drawStudio() {
    if (!studioCanvas || !studioCtx) return;
    const f = FORMATS[studio.format]; if (studioCanvas.width !== f.w || studioCanvas.height !== f.h) { studioCanvas.width = f.w; studioCanvas.height = f.h; }
    const p = themeById(studio.theme); drawShareCard(studioCtx, studio.format, p);
    const label = $('#studioPreviewLabel'); if (label) label.textContent = `${f.label} · ${p.name.toUpperCase()}${studio.hideUsd ? ' · NO USD' : ''}${studio.hideModelNames ? ' · NO MODEL NAMES' : ''}`;
    $$('#formatTabs button').forEach(b => { const on = b.dataset.format === studio.format; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    $$('#themeList .theme-btn').forEach(b => { const on = b.dataset.theme === studio.theme; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function initStudio() {
    studioCanvas = $('#shareCanvas'); if (!studioCanvas) return; studioCtx = studioCanvas.getContext('2d');
    const themesEl = $('#themeList');
    if (themesEl) themesEl.innerHTML = THEMES.map(t => `<button class="theme-btn" type="button" data-theme="${t.id}" aria-pressed="false" title="${esc(t.name)}"><span class="theme-dot" style="background:${t.bg};border-color:${t.line}"><i style="background:${t.accent}"></i></span>${esc(t.name)}</button>`).join('');
    if (themesEl) themesEl.addEventListener('click', e => { const b = e.target.closest('.theme-btn'); if (!b) return; studio.theme = b.dataset.theme; drawStudio(); });
    const fmtEl = $('#formatTabs');
    if (fmtEl) fmtEl.addEventListener('click', e => { const b = e.target.closest('button[data-format]'); if (!b) return; studio.format = b.dataset.format; drawStudio(); });
    const hideUsd = $('#hideUsd'); if (hideUsd) hideUsd.addEventListener('change', () => { studio.hideUsd = hideUsd.checked; drawStudio(); });
    const hideModel = $('#hideModelNames'); if (hideModel) hideModel.addEventListener('change', () => { studio.hideModelNames = hideModel.checked; drawStudio(); });
    const dl = $('#downloadPng'); if (dl) dl.addEventListener('click', () => {
      const f = FORMATS[studio.format], p = themeById(studio.theme);
      const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; drawShareCard(c.getContext('2d'), studio.format, p);
      c.toBlob(blob => { if (!blob) return; downloadBlob(blob, `agentreceipt-${YEAR}-${p.id}-${studio.format}.png`); toast('PNG 已生成'); }, 'image/png');
    });
    const zipBtn = $('#downloadZip'); if (zipBtn) zipBtn.addEventListener('click', async () => {
      zipBtn.disabled = true; const old = zipBtn.textContent; zipBtn.textContent = '正在绘制 8 张…';
      try {
        const p = themeById(studio.theme); const files = [];
        for (let i = 0; i < 8; i++) {
          const c = document.createElement('canvas'); c.width = 1080; c.height = 1440; const ctx = c.getContext('2d'); drawStoryCard(ctx, i, p);
          const blob = await new Promise(res => c.toBlob(res, 'image/png')); const buf = new Uint8Array(await blob.arrayBuffer());
          files.push({ name: `agentreceipt-${YEAR}-${String(i + 1).padStart(2, '0')}.png`, data: buf });
        }
        const zip = zipStore(files); downloadBlob(new Blob([zip], { type: 'application/zip' }), `agentreceipt-${YEAR}-story-cards.zip`); toast('8 张故事套图 ZIP 已生成');
      } catch (err) { console.error(err); toast('生成失败，请重试'); }
      zipBtn.disabled = false; zipBtn.textContent = old;
    });
    drawStudio();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawStudio(); });
  }
  function downloadBlob(blob, filename) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ---------- zip (store method, pure JS) ---------- */
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zipStore(files) {
    const enc = new TextEncoder(); const chunks = []; const central = []; let offset = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255]; const u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    const now = new Date(); const time = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31); const date = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    files.forEach(f => {
      const name = enc.encode(f.name); const data = f.data; const crc = crc32(data);
      const local = new Uint8Array([].concat([0x50, 0x4B, 0x03, 0x04], u16(20), u16(0), u16(0), u16(time), u16(date), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0)));
      chunks.push(local, name, data);
      central.push(new Uint8Array([].concat([0x50, 0x4B, 0x01, 0x02], u16(20), u16(20), u16(0), u16(0), u16(time), u16(date), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), name);
      offset += local.length + name.length + data.length;
    });
    const centralStart = offset; let centralSize = 0; central.forEach(c => { chunks.push(c); centralSize += c.length; });
    chunks.push(new Uint8Array([].concat([0x50, 0x4B, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(centralSize), u32(centralStart), u16(0))));
    const total = chunks.reduce((s, c) => s + c.length, 0); const out = new Uint8Array(total); let pos = 0; chunks.forEach(c => { out.set(c, pos); pos += c.length; }); return out;
  }

  /* ---------- 6s REEL ---------- */
  const REEL_DURATION = 6.4;
  const reel = { raf: 0, playing: false, recording: false, recorder: null, chunks: [], audioCtx: null, stream: null };
  function drawReelFrame(ctx, W, H, t, p) {
    drawBg(ctx, W, H, p);
    const M = 44; const prog = Math.min(1, t / REEL_DURATION);
    // persistent chrome
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = p.accent; ctx.font = `700 15px ${FONT_MONO}`; ctx.fillText('AGENTRECEIPT', M, 52);
    ctx.textAlign = 'right'; ctx.fillStyle = p.sub; ctx.font = `500 14px ${FONT_MONO}`; ctx.fillText(`DAY ${FU.day_number || '—'} · ${YEAR}`, W - M, 52);
    ctx.strokeStyle = p.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(M, 76); ctx.lineTo(W - M, 76); ctx.stroke();
    const cx = W / 2;
    // scene transitions helper
    const sceneAlpha = (start, end) => Math.max(0, Math.min(1, (t - start) / 0.35)) * Math.max(0, Math.min(1, (end - t) / 0.35));
    // S1: 0 - 1.2 brand lockup
    if (t < 1.3) {
      const a = sceneAlpha(0, 1.3); ctx.globalAlpha = a;
      const slide = (1 - Math.min(1, t / 0.6)) * 26; ctx.textAlign = 'center';
      ctx.fillStyle = p.accent; rr(ctx, cx - 44, 320 + slide, 88, 88, 22); ctx.fill();
      ctx.fillStyle = p.bg; ctx.font = `700 46px ${FONT_MONO}`; ctx.fillText('AR', cx, 366 + slide);
      ctx.fillStyle = p.ink; ctx.font = `600 46px ${FONT_SERIF}`; ctx.fillText('一年，', cx, 520 + slide);
      ctx.fillText(`${sortedAgents.length} 个 Agent。`, cx, 582 + slide);
      ctx.fillStyle = p.sub; ctx.font = `500 19px ${FONT_MONO}`; ctx.fillText(`AI CODING YEARBOOK · ${YEAR}`, cx, 660 + slide);
      ctx.globalAlpha = 1;
    }
    // S2: 1.2 - 2.6 total tokens
    if (t >= 1.2 && t < 2.7) {
      const a = sceneAlpha(1.2, 2.7); ctx.globalAlpha = a; const k = Math.min(1, (t - 1.2) / 0.9), e = 1 - Math.pow(1 - k, 3);
      ctx.textAlign = 'center'; ctx.fillStyle = p.sub; ctx.font = `600 18px ${FONT_MONO}`; ctx.fillText('TOTAL TOKENS · 全年总量', cx, 320);
      const val = T.tokens * e; ctx.fillStyle = p.accent; ctx.font = `700 88px ${FONT_MONO}`; fitFont(ctx, fmtTok(val), W - 88, 88, 700, FONT_MONO); ctx.fillText(fmtTok(val), cx, 430);
      ctx.fillStyle = p.ink; ctx.font = `500 22px ${FONT_SANS}`; ctx.fillText(`${T.active_days} 个活跃日${T.sessions != null ? ` · ${fmtInt(T.sessions)} 个会话` : ''} · ${MODELS_COUNT} 个模型`, cx, 520);
      if (!studio.hideUsd) { ctx.fillStyle = p.sub; ctx.font = `600 20px ${FONT_MONO}`; ctx.fillText(`EST. API VALUE ${fmtUsd(T.cost, 2)} · 非实付`, cx, 568); }
      ctx.globalAlpha = 1;
    }
    // S3: 2.6 - 4.1 agents
    if (t >= 2.6 && t < 4.2) {
      const a = sceneAlpha(2.6, 4.2); ctx.globalAlpha = a; const k = Math.min(1, (t - 2.6) / 0.8), e = 1 - Math.pow(1 - k, 3);
      ctx.textAlign = 'left'; ctx.fillStyle = p.accent; ctx.font = `700 16px ${FONT_MONO}`; ctx.fillText('THE LEDGERS · 谁在替你打工', M + 8, 310);
      const rows = sortedAgents.slice(0, 4); const max = (rows[0] && rows[0].tokens) || 1;
      rows.forEach((ag, i) => {
        const y = 376 + i * 112;
        ctx.textAlign = 'right'; ctx.fillStyle = p.accent; ctx.font = `700 22px ${FONT_MONO}`;
        const val = `${fmtTok(ag.tokens)} · ${fmtPct(ag.share_tokens)}`, vw = ctx.measureText(val).width;
        ctx.fillText(val, W - M - 8, y);
        ctx.textAlign = 'left'; ctx.fillStyle = p.ink; ctx.font = `700 25px ${FONT_SANS}`;
        ctx.fillText(clipText(ctx, ag.name, W - M * 2 - 16 - vw - 24), M + 8, y);
        rr(ctx, M + 8, y + 24, W - M * 2 - 16, 16, 8); ctx.fillStyle = p.track; ctx.fill();
        rr(ctx, M + 8, y + 24, Math.max(10, (W - M * 2 - 16) * ag.tokens / max * e), 16, 8); ctx.fillStyle = safeColor(ag.color, p.accent); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    // S4: 4.1 - 5.3 model + stats
    if (t >= 4.1 && t < 5.4) {
      const a = sceneAlpha(4.1, 5.4); ctx.globalAlpha = a; ctx.textAlign = 'center';
      ctx.fillStyle = p.accent2; ctx.font = `700 17px ${FONT_MONO}`; ctx.fillText('MODEL OF THE YEAR', cx, 330);
      ctx.fillStyle = p.ink; ctx.font = `700 40px ${FONT_MONO}`; fitFont(ctx, MODEL_NAME(), W - 80, 40, 700, FONT_MONO); ctx.fillText(MODEL_NAME(), cx, 402);
      ctx.fillStyle = p.accent; ctx.font = `700 44px ${FONT_MONO}`; ctx.fillText(`${fmtTok(topModel.tokens)} · ${fmtPct(topModel.share)}`, cx, 486);
      ctx.fillStyle = p.sub; ctx.font = `500 20px ${FONT_SANS}`; ctx.fillText(`缓存重读 ${fmtPct(T.cache_share)} · 第 ${FU.day_number} 天 · 初遇 ${FU.first_date}`, cx, 556);
      const vals = (MONTHLY.tokens_total || []).slice(0, 12); const mx = Math.max(1, ...vals);
      const bw = 26; vals.forEach((v, i) => { const h = Math.max(4, 120 * v / mx); const x = cx - 6 * bw + i * bw; rr(ctx, x, 740 - h, 18, h, 5); ctx.fillStyle = v === mx ? p.accent : p.sub; ctx.globalAlpha = a * (v === mx ? 1 : .5); ctx.fill(); });
      ctx.globalAlpha = 1;
    }
    // S5: 5.3 - 6.4 persona / outro
    if (t >= 5.3) {
      const a = sceneAlpha(5.3, 7); ctx.globalAlpha = a; ctx.textAlign = 'center';
      ctx.fillStyle = p.accent; ctx.font = `700 17px ${FONT_MONO}`; ctx.fillText(`年度人格 · ${(R.persona && R.persona.en) || 'THE ORCHESTRATOR'}`, cx, 340);
      ctx.fillStyle = p.ink; ctx.font = `600 58px ${FONT_SERIF}`; fitFont(ctx, (R.persona && R.persona.name) || '多线编排者', W - 80, 58, 600, FONT_SERIF); ctx.fillText((R.persona && R.persona.name) || '多线编排者', cx, 426);
      ctx.fillStyle = p.sub; ctx.font = `500 21px ${FONT_SANS}`; wrapLines(ctx, redactText((R.persona && R.persona.tagline) || ''), W - 110, 2).forEach((l, i) => ctx.fillText(l, cx, 496 + i * 32));
      ctx.fillStyle = p.accent; ctx.font = `700 24px ${FONT_MONO}`; ctx.fillText('这本账，带收据。', cx, 620);
      ctx.fillStyle = p.sub; ctx.font = `500 16px ${FONT_MONO}`; ctx.fillText('LOCAL ONLY · ZERO UPLOAD · OPEN SOURCE', cx, 758);
      ctx.fillStyle = p.ink; ctx.font = `600 17px ${FONT_MONO}`; ctx.fillText('github.com/emmmdty/agentreceipt', cx, 792);
      ctx.globalAlpha = 1;
    }
    // progress bar
    ctx.fillStyle = p.track; ctx.fillRect(M, H - 58, W - M * 2, 5); ctx.fillStyle = p.accent; ctx.fillRect(M, H - 58, (W - M * 2) * prog, 5);
    ctx.textAlign = 'left'; ctx.fillStyle = p.dim; ctx.font = `500 13px ${FONT_MONO}`; ctx.fillText(IS_DEMO ? 'DEMO DATA · SYNTHETIC' : 'LOCAL LOGS ONLY', M, H - 32);
    ctx.textAlign = 'right'; ctx.fillText(`${YEAR} · AGENTRECEIPT`, W - M, H - 32);
  }
  function startReelPreview(scroll) {
    const c = $('#reelCanvas'); if (!c) return; const ctx = c.getContext('2d'); const W = 540, H = 960; const p = themeById(studio.theme);
    if (reel.recording) return;
    cancelAnimationFrame(reel.raf); reel.playing = true;
    const status = $('#reelStatus'); if (status) status.textContent = '▶ 预览中…（6 秒）';
    const start = performance.now();
    function frame(now) {
      const t = (now - start) / 1000; drawReelFrame(ctx, W, H, Math.min(t, REEL_DURATION), p);
      if (t < REEL_DURATION) reel.raf = requestAnimationFrame(frame);
      else { reel.playing = false; if (status) status.textContent = '预览结束。点“录制 6 秒 Reel”可导出 WebM。'; }
    }
    reel.raf = requestAnimationFrame(frame);
  }
  function pickMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    const list = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    for (const m of list) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) {} }
    return '';
  }
  // Single cleanup path for success, encoder error, start failure and re-entry: cancels the
  // loop, stops every media track, closes the AudioContext (killing oscillators) and resets UI.
  function cleanupReel() {
    cancelAnimationFrame(reel.raf); reel.playing = false; reel.recording = false;
    if (reel.stream) {
      try { reel.stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} }); } catch (e) {}
      reel.stream = null;
    }
    if (reel.audioCtx) { try { reel.audioCtx.close(); } catch (e) {} reel.audioCtx = null; }
    reel.recorder = null;
    const btn = $('#recordReel'); if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label || '● 录制 6 秒 Reel'; }
  }
  async function recordReel() {
    const c = $('#reelCanvas'); const status = $('#reelStatus'); if (!c || reel.recording) return;
    cancelAnimationFrame(reel.raf); reel.playing = false;
    if (typeof MediaRecorder === 'undefined' || !c.captureStream) { if (status) status.textContent = '当前浏览器不支持画布录制，请用 Chrome / Edge / Firefox，或先下载故事套图 ZIP。'; toast('当前浏览器不支持录制'); return; }
    const mime = pickMime(); if (!mime) { if (status) status.textContent = '没有可用的视频编码器，请换 Chrome / Edge / Firefox 再试。'; return; }
    const p = themeById(studio.theme); const ctx = c.getContext('2d'); const W = c.width, H = c.height;
    let stream; try { stream = c.captureStream(30); } catch (e) { if (status) status.textContent = '无法捕获画布流：' + e.message; return; }
    let audioCtx = null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC(); const dest = audioCtx.createMediaStreamDestination(); const gain = audioCtx.createGain(); gain.gain.value = 0.06; gain.connect(dest);
        [220, 330, 440].forEach((f, i) => { const o = audioCtx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f; const g = audioCtx.createGain(); g.gain.value = 0.35; o.connect(g); g.connect(gain); o.start(); o.stop(audioCtx.currentTime + REEL_DURATION); });
        stream = new MediaStream([...stream.getVideoTracks(), ...dest.stream.getAudioTracks()]);
      }
    } catch (e) {
      audioCtx = null;
      try { stream.getTracks().forEach(t => t.stop()); } catch (x) {}
      stream = c.captureStream(30);
    }
    let recorder;
    try { recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 }); }
    catch (e) {
      try { recorder = new MediaRecorder(stream); }
      catch (e2) {
        try { stream.getTracks().forEach(t => t.stop()); } catch (x) {}
        try { if (audioCtx) audioCtx.close(); } catch (x) {}
        if (status) status.textContent = '录制初始化失败：' + e2.message;
        toast('录制初始化失败');
        return;
      }
    }
    reel.recording = true; reel.chunks = []; reel.recorder = recorder; reel.audioCtx = audioCtx; reel.stream = stream;
    const btn = $('#recordReel'); if (btn) { btn.disabled = true; btn.dataset.label = btn.dataset.label || btn.textContent; btn.textContent = '● 录制中 0.0s'; }
    let start = 0, failed = false;
    const tick = () => { if (btn && reel.recording) btn.textContent = `● 录制中 ${Math.min(REEL_DURATION, (performance.now() - start) / 1000).toFixed(1)}s`; };
    recorder.ondataavailable = e => { if (e.data && e.data.size) reel.chunks.push(e.data); };
    recorder.onerror = e => {
      failed = true; const msg = (e && e.error && e.error.message) || '未知错误';
      if (status) status.textContent = '录制出错：' + msg + '。请换 Chrome / Edge / Firefox，或先下载故事套图 ZIP。'; toast('Reel 录制失败');
      try { if (recorder.state !== 'inactive') recorder.stop(); } catch (x) {}
      cleanupReel();
    };
    recorder.onstop = () => {
      if (!failed) {
        const blob = new Blob(reel.chunks, { type: mime.split(';')[0] }); const ext = mime.includes('mp4') ? 'mp4' : 'webm';
        if (blob.size > 0) { downloadBlob(blob, `agentreceipt-${YEAR}-reel.${ext}`); if (status) status.textContent = `✓ 已导出 ${ext.toUpperCase()}（${(blob.size / 1024 / 1024).toFixed(1)} MB），已开始下载。`; toast('Reel 已生成'); }
        else if (status) status.textContent = '录制结果为空，请换浏览器或降低页面负载后重试。';
      }
      cleanupReel();
    };
    try { drawReelFrame(ctx, W, H, 0, p); recorder.start(200); }
    catch (e) { if (status) status.textContent = '无法开始录制：' + e.message; toast('Reel 录制失败'); cleanupReel(); return; }
    start = performance.now();
    function loop(now) { if (!reel.recording) return; const t = (now - start) / 1000; drawReelFrame(ctx, W, H, Math.min(t, REEL_DURATION), p); tick(); if (t < REEL_DURATION) reel.raf = requestAnimationFrame(loop); else { try { recorder.stop(); } catch (e) { failed = true; cleanupReel(); } } }
    reel.raf = requestAnimationFrame(loop);
  }
  function initReel() {
    const c = $('#reelCanvas'); if (c) drawReelFrame(c.getContext('2d'), c.width, c.height, 0, themeById(studio.theme));
    const prev = $('#previewReel'); if (prev) prev.addEventListener('click', () => startReelPreview());
    const rec = $('#recordReel'); if (rec) rec.addEventListener('click', recordReel);
    const toStudio = $('#reelToStudio'); if (toStudio) toStudio.addEventListener('click', () => { const c2 = $('#reelCanvas'); drawReelFrame(c2.getContext('2d'), c2.width, c2.height, 0, themeById(studio.theme)); toast('已套用当前配色，封面已更新'); });
    const go = () => { const studioSec = $('#studio'); if (studioSec) studioSec.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); setTimeout(() => startReelPreview(), reduceMotion ? 80 : 650); };
    const top = $('#topReel'); if (top) top.addEventListener('click', go);
    const heroBtn = $('#heroReel'); if (heroBtn) heroBtn.addEventListener('click', go);
  }

  /* ---------- 07 METHOD ---------- */
  function renderMethod() {
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set('auditTokenRule', AUDIT.token_rule || 'total 以 ccusage totalTokens 为准；四项拆解 = 新输入 + 缓存读取 + 缓存写入 + 输出，差额单列为未拆解 / 推理。');
    set('auditCostRule', AUDIT.cost_rule || '费用按 API 标价估算，不是实付。');
    const checks = $('#auditChecks');
    if (checks) checks.innerHTML = (AUDIT.checks || []).map(c => `<div class="audit-check"><i>✓</i><span><b>${esc(c.label)}</b> ${esc(c.value)}</span></div>`).join('');
    const sources = $('#auditSources');
    if (sources) sources.innerHTML = (AUDIT.sources || []).map(s => `<tr><td><b>${esc(s.name)}</b><br><span class="tiny">${esc(s.key)}</span></td><td class="num ${s.status === 'counted' ? 'ok' : 'muted-cell'}">${s.status === 'counted' ? '已计入' : '未检测到'}</td><td class="num">${s.days || 0}</td><td class="num">${s.tokens ? fmtTok(s.tokens) : '—'}</td><td class="num">${s.cost != null && s.cost !== 0 ? fmtUsd(s.cost, 2) : (s.status === 'counted' ? '$0.00' : '—')}</td><td>${esc(s.note || '')}</td></tr>`).join('');
    const limits = $('#auditLimits');
    if (limits) limits.innerHTML = (AUDIT.limitations || []).map(x => `<div class="audit-limit">${esc(x)}</div>`).join('');
    set('footAsOf', R.meta.as_of); set('footTime', R.meta.generated_at);
    set('footMode', R.meta.mode === 'demo' ? 'DEMO MODE · 数据为合成演示，非真实个人日志；同款可用 `npx github:emmmdty/agentreceipt` 生成' : `LOCAL MODE · 原始日志未上传；本页为自包含单文件，可离线打开 · ${R.meta.tool_version || ''}`);
    const reuse = $('#reuseCmd'); if (reuse) reuse.textContent = `npx github:emmmdty/agentreceipt --year ${YEAR}`;
    document.title = `AgentReceipt · ${YEAR} AI 编程年度报告${R.meta.mode === 'demo' ? '（演示）' : ''}`;
  }

  /* ---------- navigation / scroll ---------- */
  function initChrome() {
    const progress = $('#progress'), toTop = $('#toTop');
    const links = $$('#navLinks a'); const sections = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    if (toTop) toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
    let ticking = false;
    function onScroll() {
      const st = window.scrollY || document.documentElement.scrollTop; const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progress) progress.style.width = (max > 0 ? st / max * 100 : 0) + '%';
      if (toTop) toTop.classList.toggle('show', st > 700);
      let cur = sections[0]; for (const s of sections) { if (s.offsetTop - 140 <= st) cur = s; }
      links.forEach(a => a.classList.toggle('active', !!(cur && a.getAttribute('href') === '#' + cur.id)));
      ticking = false;
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    // native smooth anchor offset handled by scroll-padding-top
  }

  function init() {
    safe(renderHero); safe(renderFirstUse); safe(renderOverview); safe(renderAgents); safe(renderModels); safe(renderReceipt); safe(renderGuess); safe(initStudio); safe(initReel); safe(renderMethod); safe(initChrome);
    safe(initReveal);
    window.addEventListener('beforeprint', finalizeCounts);
    // expose a small debug API for tests and power users
    window.AgentReceipt = { version: (R.meta && R.meta.tool_version) || '0.1.0', data: R, themes: THEMES, formats: FORMATS, zipStore, crc32, drawShareCard, drawStoryCard, drawReelFrame, state: studio, redraw: drawStudio };
  }
  document.addEventListener('DOMContentLoaded', () => { if (!window.__agentreceiptInit) { window.__agentreceiptInit = true; init(); } });
  if (document.readyState !== 'loading') { if (!window.__agentreceiptInit) { window.__agentreceiptInit = true; init(); } }
})();
