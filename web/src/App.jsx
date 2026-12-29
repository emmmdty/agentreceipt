import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles, Play, Receipt, Sun, Moon, Languages, Upload, Download, ShieldCheck, ArrowRight, Flame, Cpu, Layers
} from 'lucide-react';
import { zipStore, crc32 } from '@shared/zip.mjs';
import { DICT } from '@/lib/i18n.js';
import { sanitizeReport, applyReportPrivacy, fmtTokParts, fmtUsd, fmtInt, maskModelName, redactText } from '@/lib/utils.js';
import { Button, Badge, NumberTicker, Toast } from '@/components/ui/primitives.jsx';
import { PersonaSection } from '@/components/PersonaSection.jsx';
import { ShareStudio } from '@/components/ShareStudio.jsx';
import { AnalyticsSections } from '@/components/AnalyticsSections.jsx';
import { StoryOverlay } from '@/components/StoryOverlay.jsx';

function readEmbeddedReport() {
  try {
    const el = document.getElementById('agentreceipt-data');
    const raw = el && el.textContent ? el.textContent.trim() : '';
    if (raw.startsWith('{')) {
      return sanitizeReport(JSON.parse(raw));
    }
  } catch (e) {
    console.error('Failed to parse embedded report JSON:', e);
  }
  return null;
}

export default function App() {
  const [report, setReport] = useState(() => readEmbeddedReport());
  const [reportRev, setReportRev] = useState(0);
  const [lang, setLang] = useState(() => report?.meta?.lang === 'en' ? 'en' : 'zh');
  const [darkMode, setDarkMode] = useState(false);
  const [styleId, setStyleId] = useState(() => report?.meta?.style || 'bento');
  const [cardDark, setCardDark] = useState(false);
  const [hideUsd, setHideUsd] = useState(false);
  const [hideModels, setHideModels] = useState(false);
  const [hidePersonal, setHidePersonal] = useState(true);
  const [studioViewMode, setStudioViewMode] = useState('single'); // 'single' | 'persona' | 'gallery'
  const [paid, setPaid] = useState(() => report?.meta?.paid != null ? String(report.meta.paid) : '');
  const [roiCurrency, setRoiCurrency] = useState('USD');
  const [handle, setHandle] = useState(() => report?.meta?.handle || '');
  const [storyOpen, setStoryOpen] = useState(false);
  const [draggingJson, setDraggingJson] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const fileInputRef = useRef(null);
  const closeStory = useCallback(() => setStoryOpen(false), []);

  const toastTimer = useRef(0);
  const showToast = msg => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 2600);
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (!report) return;
    window.AgentReceipt = {
      version: report.meta?.tool_version || '0.2.0',
      data: report,
      zipStore,
      crc32,
      setLang,
      setStyleId,
      setDarkMode
    };
  }, [report]);

  function loadJsonFile(file) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showToast(lang === 'en' ? 'File too large (max 20MB)' : '文件过大（最大支持 20MB）');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      showToast(lang === 'en' ? 'Failed to read file' : '读取文件失败');
    };
    reader.onload = () => {
      try {
        const parsed = sanitizeReport(JSON.parse(String(reader.result || '')));
        if (!parsed || !parsed.totals || !parsed.agents.length) {
          showToast(lang === 'en' ? 'Invalid AgentReceipt JSON file' : '文件不是合法的 AgentReceipt JSON');
          return;
        }
        setReport(parsed);
        setReportRev(v => v + 1);
        setLang(parsed.meta.lang === 'en' ? 'en' : 'zh');
        setStyleId(parsed.meta.style || 'bento');
        setHandle(parsed.meta.handle || '');
        setPaid(parsed.meta.paid != null ? String(parsed.meta.paid) : '');
        setRoiCurrency('USD');
        setHideUsd(false);
        setHideModels(false);
        setHidePersonal(true);
        setStudioViewMode('single');
        showToast(parsed.meta.lang === 'en' ? 'Loaded local report JSON (0 uploads)' : '已本地载入你的 JSON 报告（全程零上传）');
      } catch {
        showToast(lang === 'en' ? 'Failed to parse JSON' : 'JSON 解析失败');
      }
    };
    reader.readAsText(file);
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    loadJsonFile(file);
    e.target.value = '';
  }

  function handleDragOver(e) {
    e.preventDefault();
    if (!draggingJson) setDraggingJson(true);
  }

  function handleDragLeave(e) {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDraggingJson(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDraggingJson(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) loadJsonFile(file);
  }

  function handleExportJson() {
    if (!report) return;
    const paidNumLocal = Number(paid) || 0;
    const paidUsdLocal = roiCurrency === 'CNY' ? Math.round((paidNumLocal / 7.2) * 100) / 100 : paidNumLocal;
    const rawSnapshot = {
      ...report,
      meta: {
        ...report.meta,
        lang,
        style: styleId,
        handle: handle.trim(),
        paid: paidNumLocal > 0 ? paidUsdLocal : null
      }
    };
    const snapshot = applyReportPrivacy(rawSnapshot, { hideUsd, hideModels, hidePersonal });
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agentreceipt-${report.meta.year}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast(lang === 'en' ? 'Report JSON exported (privacy switches applied)' : '报告 JSON 已导出（已按隐私开关裁剪）');
  }

  if (!report) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="min-h-screen flex items-center justify-center p-8 text-center"
      >
        <div className="bento-card p-8 max-w-md space-y-4">
          <h1 className="text-xl font-bold">AgentReceipt</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            {lang === 'en'
              ? 'No embedded report data found. Drop or load a report JSON generated with --json.'
              : '未找到内嵌报告数据。拖入或选择由 --json 生成的报告 JSON 文件即可本地离线渲染。'}
          </p>
          <Button variant="primary" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-4 h-4" /> {lang === 'en' ? 'Load Report JSON' : '载入报告 JSON'}
          </Button>
          <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={handleImportFile} className="hidden" />
        </div>
      </div>
    );
  }

  const t = DICT[lang] || DICT.zh;
  const isEn = lang === 'en';
  const T = report.totals;
  const isDemo = report.meta.mode === 'demo';
  const periodLabel = isEn
    ? (report.meta.period?.label_en || `${report.meta.year}`)
    : (report.meta.period?.label_zh || `${report.meta.year} 年度`);
  const navBadgeText = isDemo ? `${report.meta.year} · DEMO` : (report.meta.period?.kind === 'year' ? String(report.meta.year) : periodLabel);
  const tokParts = fmtTokParts(T.tokens, lang);
  const paidNum = Number(paid) || 0;
  const paidUsd = roiCurrency === 'CNY' ? paidNum / 7.2 : paidNum;

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="min-h-screen flex flex-col relative"
    >
      {draggingJson && (
        <div className="fixed inset-0 z-[95] bg-[var(--bg)]/85 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none">
          <div className="bento-card border-2 border-dashed border-[var(--accent)] px-10 py-8 text-center space-y-2 shadow-2xl">
            <Upload className="w-8 h-8 text-[var(--accent)] mx-auto" />
            <div className="text-lg font-bold">
              {isEn ? 'Drop your AgentReceipt JSON here' : '松手即可本地载入 AgentReceipt JSON'}
            </div>
            <div className="font-mono text-xs text-[var(--fg-muted)]">
              {isEn ? '100% browser-local rendering · 0 uploads' : '100% 浏览器本地渲染 · 零云端上传'}
            </div>
          </div>
        </div>
      )}
      {/* Sticky Modern Floating Glass Navbar — strict single-line whitespace-nowrap */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-mono font-black text-xs flex items-center justify-center shrink-0">
              AR
            </div>
            <span className="font-mono text-xs sm:text-sm font-bold tracking-wider whitespace-nowrap">AGENTRECEIPT</span>
            <Badge variant={isDemo ? 'warm' : 'accent'} className="hidden xl:inline-flex whitespace-nowrap shrink-0">
              {navBadgeText}
            </Badge>
          </div>

          <nav className="hidden md:flex items-center gap-0.5 text-xs font-semibold text-[var(--fg-muted)]">
            {[
              ...(report.profile ? [['#persona', t.nav.persona]] : []),
              ['#studio', t.nav.studio],
              ['#heatmap', t.nav.heatmap],
              ['#agents', t.nav.agents],
              ['#models', t.nav.models],
              ['#receipt', t.nav.receipt],
              ['#audit', t.nav.audit]
            ].map(([href, label]) => (
              <a key={href} href={href} className="px-2 py-1.5 rounded-full hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)] transition whitespace-nowrap shrink-0">
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang(l => l === 'zh' ? 'en' : 'zh')}
              title="Switch Chinese / English"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 font-mono text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Languages className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'zh' ? 'EN' : '中文'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode(d => !d)}
              title="Toggle Light / Dark"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer shrink-0"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t.actions.importJson}
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">{t.actions.importJson}</span>
            </button>
            <Button variant="primary" size="sm" onClick={() => setStoryOpen(true)} className="whitespace-nowrap shrink-0">
              <Play className="w-3.5 h-3.5 fill-current" />
              {t.actions.storyMode}
            </Button>
          </div>
        </div>
      </header>

      <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-10 pb-24 space-y-20">
        {/* HERO — Crisp Modern Bento First Screen (Zero legal-text clutter) */}
        <section id="overview" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant={isDemo ? 'warm' : 'accent'}>
                <ShieldCheck className="w-3.5 h-3.5" />
                {isDemo ? t.demoBadge : t.localBadge}
              </Badge>
              <span className="font-mono text-xs text-[var(--fg-dim)]">
                {report.meta.period?.since} → {report.meta.period?.until}
              </span>
            </div>
            <span className="font-mono text-xs text-[var(--fg-dim)]">
              {report.first_use?.in_window
                ? (isEn ? `Day ${report.first_use?.day_number || T.active_days} in window` : `本周期第 ${report.first_use?.day_number || T.active_days} 天`)
                : (isEn ? `Day ${report.first_use?.day_number || T.active_days} since first log` : `初遇第 ${report.first_use?.day_number || T.active_days} 天`)}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Hero Left Statement + CTAs */}
            <div className="bento-card p-7 sm:p-10 lg:col-span-7 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="font-mono text-xs font-semibold tracking-[0.16em] uppercase text-[var(--accent)]">
                  {periodLabel} · {t.hero.kicker}
                </div>
                <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.02] text-[var(--fg)]">
                  <span className="block text-xl sm:text-2xl font-semibold text-[var(--fg-muted)] mb-2">
                    {isEn
                      ? `${report.agents.length} AI coding agents · ${T.active_days} active days`
                      : `${periodLabel}，${report.agents.length} 个 Agent 并肩作战`}
                  </span>
                  <NumberTicker
                    value={Number(String(tokParts.value).replace(/,/g, ''))}
                    format={v => {
                      if (tokParts.value.includes('.')) return v.toFixed(tokParts.value.split('.')[1].length);
                      return Math.round(v).toLocaleString('en-US');
                    }}
                    className="font-mono tracking-tighter"
                  />
                  {tokParts.unit && (
                    <span className="text-[var(--accent)] ml-1 font-sans font-extrabold text-[0.68em] align-baseline">{tokParts.unit}</span>
                  )}
                  <span className="ml-2 text-2xl sm:text-4xl font-bold text-[var(--fg-muted)]">tokens</span>
                </h1>
                <p className="text-sm sm:text-base text-[var(--fg-muted)] leading-relaxed max-w-xl">
                  {redactText(
                    isEn ? (report.persona?.tagline_en || report.persona?.tagline) : (report.persona?.tagline || ''),
                    { hideUsd, hideModels, models: report.models, lang, redactVendors: hideModels }
                  )}
                </p>
              </div>

              <div className="space-y-5 mt-8">
                <div className="flex flex-wrap gap-2.5">
                  <a href="#studio">
                    <Button variant="primary" size="lg">
                      <Sparkles className="w-4 h-4" />
                      {t.hero.ctaStudio}
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </a>
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => {
                      setStyleId('receipt');
                      document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    <Receipt className="w-4 h-4" />
                    {t.hero.ctaReceipt}
                  </Button>
                  <Button variant="ghost" size="lg" onClick={() => setStoryOpen(true)}>
                    <Play className="w-4 h-4" />
                    {t.hero.ctaStory}
                  </Button>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[11px] text-[var(--fg-dim)]">
                  {t.hero.trust.map(item => (
                    <span key={item} className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Hero Right Bento KPI Grid */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              <div className="bento-card p-5 flex flex-col justify-between col-span-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--fg-dim)]">
                    {t.hero.costLabel}
                  </span>
                  <Badge variant="accent">
                    {isEn ? report.persona?.en : report.persona?.name}
                  </Badge>
                </div>
                <div className="flex items-baseline justify-between mt-3">
                  <div className="font-mono text-3xl sm:text-4xl font-extrabold text-[var(--fg)]">
                    {hideUsd ? '••••' : fmtUsd(T.cost, 2)}
                  </div>
                  <div className="font-mono text-xs text-[var(--fg-muted)]">
                    {t.hero.cacheRate}: <strong className="text-[var(--accent)]">{T.cache_share.toFixed(1)}%</strong>
                  </div>
                </div>
                <div className="flex gap-1.5 h-2.5 mt-4 rounded-full overflow-hidden bg-[var(--bg-subtle)]">
                  {report.agents.slice(0, 6).map(a => (
                    <div key={a.key} style={{ width: `${Math.max(2, a.share_tokens)}%`, background: a.color }} title={`${a.name} ${a.share_tokens}%`} />
                  ))}
                </div>
              </div>

              <div className="bento-card p-5 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--fg-dim)]">
                  <Flame className="w-3.5 h-3.5 text-[var(--warm)]" />
                  {t.hero.activeDays}
                </div>
                <div className="font-mono text-3xl font-extrabold mt-2">{T.active_days}</div>
                <div className="font-mono text-[11px] text-[var(--fg-muted)] mt-1">
                  {t.hero.streak}: {T.best_streak?.days || 0}d
                </div>
              </div>

              <div className="bento-card p-5 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--fg-dim)]">
                  <Layers className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {t.hero.sessions}
                </div>
                <div className="font-mono text-3xl font-extrabold mt-2">
                  {T.sessions != null ? fmtInt(T.sessions) : '—'}
                </div>
                <div className="font-mono text-[11px] text-[var(--fg-muted)] mt-1">
                  {T.models_count} {isEn ? 'models' : '个模型'}
                </div>
              </div>

              <div className="bento-card p-5 col-span-2 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)]">{t.hero.topAgent}</div>
                  <div className="font-bold text-base truncate mt-0.5">{report.agents[0]?.name} ({report.agents[0]?.share_tokens}%)</div>
                </div>
                <div className="h-8 w-px bg-[var(--border)] shrink-0" />
                <div className="min-w-0 text-right">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-dim)] flex items-center justify-end gap-1">
                    <Cpu className="w-3 h-3" /> {t.hero.topModel}
                  </div>
                  <div className="font-mono font-bold text-sm truncate mt-0.5">
                    {maskModelName(T.top_model, 0, { hideModels, lang })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PERSONA YEARBOOK CHAPTER (Front-and-center right after Hero when profile exists!) */}
        {report.profile && (
          <PersonaSection
            key={`persona-${reportRev}`}
            report={report}
            lang={lang}
            darkMode={darkMode}
            hideUsd={hideUsd}
            hideModels={hideModels}
            hidePersonal={hidePersonal}
            setHidePersonal={setHidePersonal}
            onOpenPersonaCard={() => {
              setStudioViewMode('persona');
              document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
            }}
            t={t}
          />
        )}

        {/* FRONT-AND-CENTER SHARE STUDIO */}
        <ShareStudio
          key={`studio-${reportRev}`}
          report={report}
          lang={lang}
          styleId={styleId}
          setStyleId={setStyleId}
          viewMode={studioViewMode}
          setViewMode={setStudioViewMode}
          cardDark={cardDark}
          setCardDark={setCardDark}
          hideUsd={hideUsd}
          setHideUsd={setHideUsd}
          hideModels={hideModels}
          setHideModels={setHideModels}
          hidePersonal={hidePersonal}
          setHidePersonal={setHidePersonal}
          paid={paid}
          setPaid={setPaid}
          roiCurrency={roiCurrency}
          paidUsd={paidUsd}
          handle={handle}
          setHandle={setHandle}
          onToast={showToast}
          t={t}
        />

        {/* DEEP ANALYTICS, HEATMAP, AGENTS, MODELS, ROI, QUIZ, AUDIT */}
        <AnalyticsSections
          key={`analytics-${reportRev}`}
          report={report}
          lang={lang}
          darkMode={darkMode}
          hideUsd={hideUsd}
          hideModels={hideModels}
          paid={paid}
          setPaid={setPaid}
          roiCurrency={roiCurrency}
          setRoiCurrency={setRoiCurrency}
          paidUsd={paidUsd}
          onJumpToReceiptStudio={() => {
            setStyleId('receipt');
            document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
          }}
          t={t}
        />
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--fg-dim)] font-mono">
          <div>
            AgentReceipt v{report.meta.tool_version} · {isEn ? '100% Local Offline HTML · Zero External Requests' : '100% 本地离线单文件 HTML · 零外部请求'}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={handleExportJson} className="inline-flex items-center gap-1 hover:text-[var(--fg)] cursor-pointer">
              <Download className="w-3.5 h-3.5" /> {t.actions.exportJson}
            </button>
            <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1 hover:text-[var(--fg)] cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {t.actions.importJson}
            </button>
          </div>
        </div>
      </footer>

      <StoryOverlay
        open={storyOpen}
        onClose={closeStory}
        report={report}
        styleId={styleId}
        cardDark={cardDark}
        lang={lang}
        hideUsd={hideUsd}
        hideModels={hideModels}
        hidePersonal={hidePersonal}
        handle={handle}
        paidUsd={paidUsd}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
