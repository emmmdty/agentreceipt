import React, { useEffect, useRef, useState } from 'react';
import { Sun, Moon, Languages, Upload, Download } from 'lucide-react';
import { zipStore, crc32 } from '@shared/zip.mjs';
import { DICT, THEMES, normalizeThemeId } from '@/lib/i18n.js';
import { sanitizeReport, applyReportPrivacy } from '@/lib/utils.js';
import { ReportBody, ReportFooter } from '@/components/ReportBody.jsx';
import { ShareStudio } from '@/components/ShareStudio.jsx';

function readEmbeddedReport() {
  try {
    const el = document.getElementById('agentreceipt-data');
    const raw = el && el.textContent ? el.textContent.trim() : '';
    if (raw.startsWith('{')) return sanitizeReport(JSON.parse(raw));
  } catch (e) {
    console.error('Failed to parse embedded report JSON:', e);
  }
  return null;
}

export default function App() {
  const [report, setReport] = useState(() => readEmbeddedReport());
  const [lang, setLang] = useState(() => (report?.meta?.lang === 'en' ? 'en' : 'zh'));
  const [themeId, setThemeId] = useState(() => normalizeThemeId(report?.meta?.style));
  const [darkMode, setDarkMode] = useState(false);
  const [hideUsd, setHideUsd] = useState(false);
  const [hideModels, setHideModels] = useState(false);
  const [hidePersonal, setHidePersonal] = useState(true);
  const [paid, setPaid] = useState(() => (report?.meta?.paid != null ? String(report.meta.paid) : '200'));
  const [roiCurrency, setRoiCurrency] = useState('USD');
  const [handle, setHandle] = useState(() => report?.meta?.handle || '');
  const [draggingJson, setDraggingJson] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const fileInputRef = useRef(null);
  const toastTimer = useRef(0);

  const showToast = msg => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 2600);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeId);
    document.documentElement.classList.toggle('dark', darkMode);
  }, [themeId, darkMode]);

  useEffect(() => {
    if (!report) return;
    window.AgentReceipt = {
      version: report.meta?.tool_version || '0.3.0',
      data: report,
      zipStore,
      crc32,
      setLang,
      setThemeId,
      setStyleId: s => setThemeId(normalizeThemeId(s)),
      setDarkMode
    };
  }, [report]);

  function loadJsonFile(file) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showToast(lang === 'en' ? 'File too large (max 20MB)' : '文件过大（最大 20MB）');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = sanitizeReport(JSON.parse(String(reader.result || '')));
        if (!parsed || !parsed.totals || !parsed.agents.length) {
          showToast(lang === 'en' ? 'Invalid AgentReceipt JSON' : '不是合法的 AgentReceipt JSON');
          return;
        }
        setReport(parsed);
        setLang(parsed.meta.lang === 'en' ? 'en' : 'zh');
        setThemeId(normalizeThemeId(parsed.meta.style));
        setHandle(parsed.meta.handle || '');
        setPaid(parsed.meta.paid != null ? String(parsed.meta.paid) : '200');
        setRoiCurrency('USD');
        setHideUsd(false);
        setHideModels(false);
        setHidePersonal(true);
        showToast(parsed.meta.lang === 'en' ? 'Loaded local JSON (0 uploads)' : '已本地载入 JSON 报告（零上传）');
      } catch {
        showToast(lang === 'en' ? 'JSON parse failed' : 'JSON 解析失败');
      }
    };
    reader.readAsText(file);
  }

  function handleExportJson() {
    if (!report) return;
    const paidNumLocal = Number(paid) || 0;
    const paidUsdLocal = roiCurrency === 'CNY' ? Math.round((paidNumLocal / 7.2) * 100) / 100 : paidNumLocal;
    const snapshot = applyReportPrivacy({
      ...report,
      meta: { ...report.meta, lang, style: themeId, handle: handle.trim(), paid: paidNumLocal > 0 ? paidUsdLocal : null }
    }, { hideUsd, hideModels, hidePersonal });
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agentreceipt-${report.meta.year}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast(lang === 'en' ? 'Report JSON exported' : '报告 JSON 已导出（已应用隐私开关）');
  }

  if (!report) {
    return (
      <div
        onDragOver={e => { e.preventDefault(); setDraggingJson(true); }}
        onDragLeave={() => setDraggingJson(false)}
        onDrop={e => { e.preventDefault(); setDraggingJson(false); loadJsonFile(e.dataTransfer?.files?.[0]); }}
        className="min-h-screen flex items-center justify-center p-8 text-center"
      >
        <div className="border-2 border-[var(--border-strong)] bg-[var(--card)] p-8 max-w-md space-y-4">
          <h1 className="font-display text-2xl font-bold">AgentReceipt</h1>
          <p className="text-[14px] text-[var(--fg-muted)]">
            {lang === 'en' ? 'Drop a local report JSON generated via --json to render offline.' : '拖入或选择由 --json 生成的报告 JSON 即可本地离线渲染。'}
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--fg)] text-[var(--bg)] text-[13px] font-bold cursor-pointer"
          >
            <Upload className="w-4 h-4" /> {lang === 'en' ? 'Load JSON' : '载入报告 JSON'}
          </button>
          <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={e => { loadJsonFile(e.target.files?.[0]); e.target.value = ''; }} className="hidden" />
        </div>
      </div>
    );
  }

  const t = DICT[lang] || DICT.zh;
  const isEn = lang === 'en';
  const paidNum = Number(paid) || 0;
  const paidUsd = roiCurrency === 'CNY' ? paidNum / 7.2 : paidNum;

  return (
    <div
      onDragOver={e => { e.preventDefault(); if (!draggingJson) setDraggingJson(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDraggingJson(false); }}
      onDrop={e => { e.preventDefault(); setDraggingJson(false); loadJsonFile(e.dataTransfer?.files?.[0]); }}
      className="min-h-screen flex flex-col relative"
    >
      {draggingJson && (
        <div className="fixed inset-0 z-50 bg-[var(--bg)]/85 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="border-2 border-dashed border-[var(--accent)] bg-[var(--card)] px-10 py-8 text-center">
            <div className="font-display text-xl font-bold">{isEn ? 'Drop JSON to render locally' : '松开鼠标即可本地载入 JSON'}</div>
          </div>
        </div>
      )}

      <div className="theme-outer-frame flex-1">
        <div className="theme-shell">
          {/* Masthead + 3-Theme Switcher */}
          <header className={`flex flex-wrap items-center justify-between gap-4 py-4 ${themeId === 'zine' ? 'bg-[#0D0D10] text-[#F7EC59] px-5 border-[3px] border-[#0D0D10] mb-6 mt-5' : 'border-b-2 border-[var(--border-strong)]'}`}>
            <div className="flex items-center gap-3">
              <span className="font-mono-num text-[13px] font-extrabold tracking-[0.08em] whitespace-nowrap">
                AGENTRECEIPT / {report.meta.year}
              </span>
              {report.meta.mode === 'demo' && (
                <span className="font-mono-num text-[11px] px-2 py-0.5 border border-current whitespace-nowrap">DEMO</span>
              )}
            </div>

            {/* 3 Cohesive Theme Switcher */}
            <div className="inline-flex border border-current" role="group" aria-label="Theme Switcher">
              {THEMES.map(th => {
                const active = themeId === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    data-theme-btn={th.id}
                    onClick={() => setThemeId(th.id)}
                    className={`px-3 py-1 text-[12px] font-bold cursor-pointer whitespace-nowrap transition border-r border-current last:border-r-0 ${
                      active
                        ? (themeId === 'zine' ? 'bg-[#F7EC59] text-[#0D0D10]' : 'bg-[var(--fg)] text-[var(--bg)]')
                        : 'bg-transparent opacity-80 hover:opacity-100'
                    }`}
                  >
                    {isEn ? th.name_en : th.name_zh}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setLang(l => (l === 'zh' ? 'en' : 'zh'))}
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-current/40 cursor-pointer hover:border-current whitespace-nowrap"
              >
                <Languages className="w-3.5 h-3.5" /> {lang === 'zh' ? 'EN' : '中文'}
              </button>
              <button
                type="button"
                onClick={() => setDarkMode(d => !d)}
                className="inline-flex items-center gap-1 px-2 py-1 border border-current/40 cursor-pointer hover:border-current"
                aria-label="Toggle dark mode"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-current/40 cursor-pointer hover:border-current whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" /> {t.actions.importJson}
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-current/40 cursor-pointer hover:border-current whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" /> {t.actions.exportJson}
              </button>
              <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={e => { loadJsonFile(e.target.files?.[0]); e.target.value = ''; }} className="hidden" />
            </div>
          </header>

          <nav className="report-nav" aria-label={isEn ? 'Report sections' : '报告章节'}>
            <a href="#story">{isEn ? 'Story' : '故事'}</a>
            <a href="#calendar">{t.nav.calendar}</a>
            <a href="#persona">{t.nav.persona}</a>
            <a href="#rhythm">{t.nav.rhythm}</a>
            <a href="#ledger">{t.nav.ledger}</a>
            <a href="#studio">{t.nav.publish}</a>
            <a href="#audit">{isEn ? 'Audit' : '审计'}</a>
          </nav>

          <main>
            <ReportBody
              report={report}
              themeId={themeId}
              lang={lang}
              hideUsd={hideUsd}
              hideModels={hideModels}
              hidePersonal={hidePersonal}
              setHidePersonal={setHidePersonal}
              paid={paid}
              setPaid={setPaid}
              roiCurrency={roiCurrency}
              setRoiCurrency={setRoiCurrency}
              paidUsd={paidUsd}
            />

            <ShareStudio
              report={report}
              themeId={themeId}
              lang={lang}
              hideUsd={hideUsd}
              setHideUsd={setHideUsd}
              hideModels={hideModels}
              setHideModels={setHideModels}
              hidePersonal={hidePersonal}
              setHidePersonal={setHidePersonal}
              paid={paid}
              setPaid={setPaid}
              paidUsd={paidUsd}
              handle={handle}
              setHandle={setHandle}
              onToast={showToast}
              t={t}
            />

            <ReportFooter
              report={report}
              lang={lang}
              hideUsd={hideUsd}
              hideModels={hideModels}
            />
          </main>
        </div>
      </div>

      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[var(--fg)] text-[var(--bg)] px-5 py-2.5 font-mono-num text-[12px] font-bold border border-[var(--border-strong)] shadow-lg whitespace-nowrap">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
