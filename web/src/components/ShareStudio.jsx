import React, { useEffect, useRef, useState } from 'react';
import { snapdom } from '@zumer/snapdom';
import { Download, Copy, Archive, Video, Play, RotateCcw, Check, MessageSquareText, Share2 } from 'lucide-react';
import { zipStore } from '@shared/zip.mjs';
import { ShareCardCanvas } from '@/components/cards/ShareCardCanvas.jsx';
import { MULTI_SLIDES, generateSocialCopy } from '@/lib/i18n.js';
import { drawReelFrame, REEL_DURATION_MS } from '@/lib/motionReel.js';

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function ScaledPreview({ width, height, maxW = 380, maxH = 520, children }) {
  const hostRef = useRef(null);
  const [availW, setAvailW] = useState(maxW);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setAvailW(Math.min(maxW, el.clientWidth));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [maxW]);

  const scale = Math.min(availW / width, maxH / height, 1);
  return (
    <div ref={hostRef} className="w-full flex justify-center overflow-hidden">
      <div
        style={{ width: Math.round(width * scale), height: Math.round(height * scale) }}
        className="relative overflow-hidden border border-[var(--border-strong)] shrink-0"
      >
        <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function ShareStudio({
  report: R,
  themeId,
  lang,
  hideUsd,
  setHideUsd,
  hideModels,
  setHideModels,
  hidePersonal,
  setHidePersonal,
  paid,
  setPaid,
  paidUsd,
  handle,
  setHandle,
  onToast,
  t
}) {
  const isEn = lang === 'en';
  const [tab, setTab] = useState('vert'); // vert | land | long | multi | video
  const [vertKind, setVertKind] = useState('cover'); // cover | receipt | persona
  const [vertRatio, setVertRatio] = useState('3:4'); // 3:4 | 9:16 | 1:1
  const [videoAspect, setVideoAspect] = useState('9:16'); // 9:16 | 16:9
  const [selectedSlides, setSelectedSlides] = useState(() => MULTI_SLIDES.map(s => s.id));
  const [activeSlide, setActiveSlide] = useState('cover');
  const [busy, setBusy] = useState('');
  const [captionPreview, setCaptionPreview] = useState(null);

  // Off-screen 1:1 export capture node
  const exportRef = useRef(null);
  const [exportSpec, setExportSpec] = useState({ kind: 'cover', width: 1080, height: 1440 });

  // Live 12s motion preview canvas
  const previewCanvasRef = useRef(null);
  const [playing, setPlaying] = useState(true);
  const [videoSec, setVideoSec] = useState(0);
  const animStartRef = useRef(performance.now());

  useEffect(() => {
    setCaptionPreview(null);
  }, [hideUsd, hideModels, hidePersonal, paidUsd, lang, R]);

  useEffect(() => {
    if (tab !== 'video') return;
    let raf = 0;
    const render = now => {
      const c = previewCanvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        const sec = playing ? (((now - animStartRef.current) % REEL_DURATION_MS) / 1000) : videoSec;
        if (playing) setVideoSec(sec);
        drawReelFrame(ctx, {
          report: R, themeId, lang, aspect: videoAspect, timeSec: sec,
          hideUsd, hideModels, paidUsd, handle
        });
      }
      if (playing) raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [tab, playing, themeId, lang, videoAspect, hideUsd, hideModels, paidUsd, handle, R]);

  const waitFrame = () => new Promise(res => {
    if (typeof document !== 'undefined' && document.hidden) setTimeout(res, 70);
    else requestAnimationFrame(() => requestAnimationFrame(res));
  });

  async function captureSpec({ kind, width, height, scale = 2 }) {
    setExportSpec({ kind, width, height });
    await waitFrame();
    await waitFrame();
    if (!exportRef.current) throw new Error('Export node missing');
    const res = await snapdom(exportRef.current, { scale, embedFonts: true });
    return await res.toBlob({ type: 'png' });
  }

  function dimsForVert() {
    if (vertRatio === '9:16') return { w: 1080, h: 1920 };
    if (vertRatio === '1:1') return { w: 1080, h: 1080 };
    return { w: 1080, h: 1440 };
  }

  async function handleExportPng({ kind, width, height, filename, scale = 2, toast }) {
    if (busy) return;
    setBusy('png');
    try {
      const blob = await captureSpec({ kind, width, height, scale });
      downloadBlob(blob, filename);
      onToast(toast || t.studio.pngSaved);
    } catch (e) {
      onToast((isEn ? 'PNG export failed: ' : '导出失败：') + (e?.message || e));
    } finally {
      setBusy('');
    }
  }

  async function handleCopyCurrent() {
    if (busy) return;
    const { w, h } = tab === 'land' ? { w: 1280, h: 720 } : dimsForVert();
    const kind = tab === 'land' ? 'landscape' : vertKind;
    setBusy('copy');
    try {
      const blob = await captureSpec({ kind, width: w, height: h, scale: 2 });
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          onToast(t.studio.copied);
          return;
        } catch { /* fallback to download */ }
      }
      downloadBlob(blob, `agentreceipt-${R.meta.year}-${themeId}-${kind}.png`);
      onToast(t.studio.pngSaved);
    } catch (e) {
      onToast((isEn ? 'Copy failed: ' : '复制失败：') + (e?.message || e));
    } finally {
      setBusy('');
    }
  }

  async function handleDownloadZip() {
    if (busy) return;
    const picks = MULTI_SLIDES.filter(s => selectedSlides.includes(s.id));
    if (!picks.length) {
      onToast(isEn ? 'Select at least 1 slide' : '请至少勾选 1 张图');
      return;
    }
    setBusy('zip');
    try {
      const files = [];
      for (let i = 0; i < picks.length; i++) {
        const s = picks[i];
        const blob = await captureSpec({ kind: s.id, width: 1080, height: 1440, scale: 2 });
        const buf = new Uint8Array(await blob.arrayBuffer());
        files.push({ name: `agentreceipt-${R.meta.year}-${themeId}-${String(i + 1).padStart(2, '0')}-${s.id}.png`, data: buf });
      }
      const zipBytes = zipStore(files);
      downloadBlob(new Blob([zipBytes], { type: 'application/zip' }), `agentreceipt-${R.meta.year}-${themeId}-pack.zip`);
      onToast(t.studio.zipSaved);
    } catch (e) {
      onToast((isEn ? 'ZIP failed: ' : '打包失败：') + (e?.message || e));
    } finally {
      setBusy('');
    }
  }

  async function handleRecordVideo(aspect) {
    if (busy) return;
    if (typeof MediaRecorder === 'undefined') {
      onToast(isEn ? 'MediaRecorder unsupported in this browser' : '当前浏览器不支持本地视频录制');
      return;
    }
    setBusy(`video-${aspect}`);
    let stream = null;
    let raf = 0;
    try {
      const W = aspect === '16:9' ? 1280 : 720;
      const H = aspect === '16:9' ? 720 : 1280;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      stream = canvas.captureStream(30);

      const mimeCandidates = [
        'video/mp4;codecs=avc1.42E01E',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm'
      ];
      const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 5_000_000 } : undefined);
      const chunks = [];
      recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      const done = new Promise((resolve, reject) => {
        recorder.onstop = () => resolve();
        recorder.onerror = e => reject(e.error || new Error('Recorder error'));
      });

      recorder.start(200);
      const t0 = performance.now();
      await new Promise(resolve => {
        const tick = now => {
          const elapsed = now - t0;
          drawReelFrame(ctx, {
            report: R, themeId, lang, aspect,
            timeSec: Math.min(11.99, elapsed / 1000),
            hideUsd, hideModels, paidUsd, handle
          });
          if (elapsed < REEL_DURATION_MS) raf = requestAnimationFrame(tick);
          else { try { recorder.stop(); } catch { /* ignore */ } resolve(); }
        };
        raf = requestAnimationFrame(tick);
      });
      await done;
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const slug = aspect === '16:9' ? 'landscape' : 'vertical';
      downloadBlob(new Blob(chunks, { type: mimeType || 'video/webm' }), `agentreceipt-${R.meta.year}-${themeId}-${slug}-12s.${ext}`);
      onToast(isEn ? `12s ${aspect} video exported (.${ext})` : `12 秒 ${aspect} 动效视频已导出（.${ext}）`);
    } catch (e) {
      onToast((isEn ? 'Video export failed: ' : '视频录制失败：') + (e?.message || e));
    } finally {
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach(tr => tr.stop());
      setBusy('');
    }
  }

  async function handleCopyCaption(platform) {
    const punchList = (isEn ? R.punchlines?.en : R.punchlines?.zh) || [];
    const text = generateSocialCopy(R, { platform, hideUsd, hideModels, hidePersonal, paidUsd, punchline: punchList[0] || '' });
    setCaptionPreview({ platform, text });
    try {
      await navigator.clipboard.writeText(text);
      onToast(platform === 'xhs' ? (isEn ? 'Xiaohongshu copy copied' : '小红书配文已复制') : (isEn ? 'X post copied' : 'X 短推已复制'));
    } catch {
      onToast(isEn ? 'Preview shown below' : '配文已生成在下方');
    }
  }

  const vDims = dimsForVert();
  const tabCls = active =>
    `px-4 py-2 text-[13px] font-semibold cursor-pointer border-r border-[var(--border-strong)] last:border-r-0 transition whitespace-nowrap ${
      active ? 'bg-[var(--fg)] text-[var(--bg)]' : 'bg-transparent text-[var(--fg)] hover:bg-[var(--bg-subtle)]'
    }`;
  const btnPrimary =
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-bold bg-[var(--fg)] text-[var(--bg)] border border-[var(--border-strong)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] cursor-pointer disabled:opacity-50 whitespace-nowrap transition';
  const btnSecondary =
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-semibold bg-[var(--card)] text-[var(--fg)] border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-50 whitespace-nowrap transition';

  return (
    <section id="studio" className="theme-section scroll-mt-20">
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display text-[26px] font-bold tracking-tight">{t.studio.title}</h2>
          <p className="text-[13px] text-[var(--fg-muted)] mt-1">{t.studio.sub}</p>
        </div>
        {/* Privacy & Signature bar */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-mono-num">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
            <input id="sw-hide-usd" type="checkbox" checked={hideUsd} onChange={e => setHideUsd(e.target.checked)} />
            {t.studio.hideUsd}
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
            <input id="sw-hide-models" type="checkbox" checked={hideModels} onChange={e => setHideModels(e.target.checked)} />
            {t.studio.hideModels}
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
            <input id="sw-hide-personal" type="checkbox" checked={hidePersonal} onChange={e => setHidePersonal(e.target.checked)} />
            {t.studio.hidePersonal}
          </label>
        </div>
      </div>

      {/* Format Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="inline-flex flex-wrap border border-[var(--border-strong)]" role="tablist">
          <button type="button" data-pub-tab="vert" onClick={() => setTab('vert')} className={tabCls(tab === 'vert')}>{t.studio.tabVert}</button>
          <button type="button" data-pub-tab="land" onClick={() => setTab('land')} className={tabCls(tab === 'land')}>{t.studio.tabLand}</button>
          <button type="button" data-pub-tab="long" onClick={() => setTab('long')} className={tabCls(tab === 'long')}>{t.studio.tabLong}</button>
          <button type="button" data-pub-tab="multi" onClick={() => setTab('multi')} className={tabCls(tab === 'multi')}>{t.studio.tabMulti}</button>
          <button type="button" data-pub-tab="video" onClick={() => setTab('video')} className={tabCls(tab === 'video')}>{t.studio.tabVideo}</button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            maxLength={32}
            value={handle}
            onChange={e => setHandle(e.target.value)}
            placeholder={t.studio.handlePlaceholder}
            className="border border-[var(--border-strong)] bg-[var(--card)] px-3 py-1.5 text-[12px] font-mono-num text-[var(--fg)] w-44"
          />
          <div className="inline-flex items-center border border-[var(--border-strong)] bg-[var(--card)] px-2.5 py-1.5 text-[12px] font-mono-num">
            <span className="text-[var(--fg-dim)] mr-1.5">$</span>
            <input
              type="number"
              min="0"
              value={paid}
              onChange={e => setPaid(e.target.value)}
              placeholder="200"
              className="w-16 bg-transparent text-[var(--fg)] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* ===== TAB 1: VERTICAL 3:4 & RECEIPT 9:16 ===== */}
      {tab === 'vert' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-4 bg-[var(--bg-subtle)] p-6 border border-[var(--border)]">
            <div className="w-full flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono-num">
              <div className="flex gap-1.5">
                {[
                  ['cover', isEn ? 'Cover' : '总账封面'],
                  ['receipt', isEn ? 'Receipt' : '晒单小票'],
                  ['persona', isEn ? 'Archetype' : '人物卡']
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    data-vert-kind={k}
                    onClick={() => { setVertKind(k); if (k === 'receipt') setVertRatio('9:16'); }}
                    className={`px-3 py-1 border border-[var(--border-strong)] cursor-pointer font-semibold ${vertKind === k ? 'bg-[var(--fg)] text-[var(--bg)]' : 'bg-[var(--card)] text-[var(--fg)]'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                {['3:4', '9:16', '1:1'].map(r => (
                  <button
                    key={r}
                    type="button"
                    data-vert-ratio={r}
                    onClick={() => setVertRatio(r)}
                    className={`px-2.5 py-1 border border-[var(--border-strong)] cursor-pointer ${vertRatio === r ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-[var(--card)] text-[var(--fg)]'}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <ScaledPreview width={vDims.w} height={vDims.h} maxW={400} maxH={540}>
              <ShareCardCanvas
                report={R} themeId={themeId} kind={vertKind} lang={lang}
                hideUsd={hideUsd} hideModels={hideModels} hidePersonal={hidePersonal}
                handle={handle} paidUsd={paidUsd} width={vDims.w} height={vDims.h}
              />
            </ScaledPreview>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="border border-[var(--border)] bg-[var(--card)] p-5 space-y-3">
              <div className="font-mono-num text-[12px] text-[var(--fg-dim)]">
                {vertRatio} · {vDims.w * 2}×{vDims.h * 2}px (2× Retina PNG)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-export="vert-png"
                  disabled={!!busy}
                  onClick={() => handleExportPng({
                    kind: vertKind, width: vDims.w, height: vDims.h,
                    filename: `agentreceipt-${R.meta.year}-${themeId}-${vertKind}-${vertRatio.replace(':', 'x')}.png`
                  })}
                  className={btnPrimary}
                >
                  <Download className="w-4 h-4" />
                  {busy === 'png' ? (isEn ? 'Rendering…' : '导出中…') : t.studio.downloadPng}
                </button>
                <button type="button" disabled={!!busy} onClick={handleCopyCurrent} className={btnSecondary}>
                  <Copy className="w-4 h-4" />
                  {t.studio.copyImage}
                </button>
              </div>
            </div>

            <CaptionBox onCopy={handleCopyCaption} captionPreview={captionPreview} t={t} isEn={isEn} />
          </div>
        </div>
      )}

      {/* ===== TAB 2: LANDSCAPE 16:9 ===== */}
      {tab === 'land' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-[var(--bg-subtle)] p-6 border border-[var(--border)]">
            <ScaledPreview width={1280} height={720} maxW={740} maxH={440}>
              <ShareCardCanvas
                report={R} themeId={themeId} kind="landscape" lang={lang}
                hideUsd={hideUsd} hideModels={hideModels} hidePersonal={hidePersonal}
                handle={handle} paidUsd={paidUsd} width={1280} height={720}
              />
            </ScaledPreview>
          </div>
          <div className="lg:col-span-4 space-y-4">
            <div className="border border-[var(--border)] bg-[var(--card)] p-5 space-y-3">
              <div className="font-mono-num text-[12px] text-[var(--fg-dim)]">16:9 · 2560×1440px (2× PNG)</div>
              <p className="text-[13px] text-[var(--fg-muted)]">
                {isEn ? 'Tailored for X/Twitter timeline cards, YouTube/Bilibili covers, and README headers.' : '适配 X 信息流横图、B 站 / YouTube 封面与博客头图，不裁切不压缩。'}
              </p>
              <button
                type="button"
                data-export="land-png"
                disabled={!!busy}
                onClick={() => handleExportPng({
                  kind: 'landscape', width: 1280, height: 720,
                  filename: `agentreceipt-${R.meta.year}-${themeId}-16x9.png`
                })}
                className={`${btnPrimary} w-full`}
              >
                <Download className="w-4 h-4" />
                {busy === 'png' ? (isEn ? 'Rendering…' : '导出中…') : t.studio.downloadPng}
              </button>
            </div>
            <CaptionBox onCopy={handleCopyCaption} captionPreview={captionPreview} t={t} isEn={isEn} />
          </div>
        </div>
      )}

      {/* ===== TAB 3: LONG-SCROLL FULL IMAGE ===== */}
      {tab === 'long' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-[var(--bg-subtle)] p-6 border border-[var(--border)] max-h-[640px] overflow-y-auto flex justify-center">
            <div style={{ width: 460 }}>
              <div style={{ width: 1080, transform: 'scale(0.4259)', transformOrigin: 'top left', marginBottom: -1380 }}>
                <ShareCardCanvas
                  report={R} themeId={themeId} kind="long" lang={lang}
                  hideUsd={hideUsd} hideModels={hideModels} hidePersonal={hidePersonal}
                  handle={handle} paidUsd={paidUsd} width={1080} height={2400}
                />
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 space-y-4">
            <div className="border border-[var(--border)] bg-[var(--card)] p-5 space-y-3">
              <div className="font-mono-num text-[12px] text-[var(--fg-dim)]">2160px wide · 2× Long-Scroll PNG</div>
              <p className="text-[13px] text-[var(--fg-muted)]">
                {isEn
                  ? 'Single vertical long-scroll image combining hero stats, 365-day wall, agent ledger, 24h cadence, and receipt note.'
                  : '把年度总账、365 天肝度墙、6 工位账本、24h 作息与年度回执信合成一张超清长图，适合微信朋友圈、公众号或单图留存。'}
              </p>
              <button
                type="button"
                data-export="long-png"
                disabled={!!busy}
                onClick={() => handleExportPng({
                  kind: 'long', width: 1080, height: 2400, scale: 2,
                  filename: `agentreceipt-${R.meta.year}-${themeId}-long-scroll.png`,
                  toast: t.studio.longSaved
                })}
                className={`${btnPrimary} w-full`}
              >
                <Download className="w-4 h-4" />
                {busy === 'png' ? (isEn ? 'Rendering…' : '导出长图中…') : t.studio.downloadLongPng}
              </button>
            </div>
            <CaptionBox onCopy={handleCopyCaption} captionPreview={captionPreview} t={t} isEn={isEn} />
          </div>
        </div>
      )}

      {/* ===== TAB 4: MULTI-SLIDE CAROUSEL ZIP ===== */}
      {tab === 'multi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 bg-[var(--bg-subtle)] p-6 border border-[var(--border)] flex justify-center">
            <ScaledPreview width={1080} height={1440} maxW={390} maxH={520}>
              <ShareCardCanvas
                report={R} themeId={themeId} kind={activeSlide} lang={lang}
                hideUsd={hideUsd} hideModels={hideModels} hidePersonal={hidePersonal}
                handle={handle} paidUsd={paidUsd} width={1080} height={1440}
              />
            </ScaledPreview>
          </div>
          <div className="lg:col-span-6 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {MULTI_SLIDES.map(s => {
                const checked = selectedSlides.includes(s.id);
                const viewing = activeSlide === s.id;
                return (
                  <div
                    key={s.id}
                    className={`border p-3 transition ${viewing ? 'border-[var(--accent)] bg-[var(--card)]' : 'border-[var(--border)] bg-[var(--card)]/70'}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSlides(prev => prev.includes(s.id) ? prev.filter(x => x !== s.id) : [...prev, s.id])}
                        className={`w-4 h-4 border flex items-center justify-center cursor-pointer ${checked ? 'bg-[var(--fg)] text-[var(--bg)] border-[var(--fg)]' : 'border-[var(--border-strong)]'}`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => handleExportPng({
                          kind: s.id, width: 1080, height: 1440,
                          filename: `agentreceipt-${R.meta.year}-${themeId}-${s.id}.png`
                        })}
                        className="text-[var(--fg-dim)] hover:text-[var(--fg)] cursor-pointer"
                        title={isEn ? 'Download slide PNG' : '单独下载此张 PNG'}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSlide(s.id)}
                      className="text-left text-[13px] font-bold text-[var(--fg)] hover:text-[var(--accent)] cursor-pointer w-full truncate"
                    >
                      {isEn ? s.title_en : s.title_zh}
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              data-export="multi-zip"
              disabled={!!busy}
              onClick={handleDownloadZip}
              className={`${btnPrimary} w-full`}
            >
              <Archive className="w-4 h-4" />
              {busy === 'zip'
                ? (isEn ? 'Packing ZIP…' : '正在打包 2× 高清套图…')
                : `${t.studio.downloadSelectedZip} (${selectedSlides.length} · 3:4)`}
            </button>

            <CaptionBox onCopy={handleCopyCaption} captionPreview={captionPreview} t={t} isEn={isEn} />
          </div>
        </div>
      )}

      {/* ===== TAB 5: 12s TRUE KINETIC MOTION VIDEO ===== */}
      {tab === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-[var(--bg-subtle)] p-6 border border-[var(--border)] flex flex-col items-center gap-4">
            <div className="w-full flex items-center justify-between text-[12px] font-mono-num">
              <div className="flex gap-1.5">
                {['9:16', '16:9'].map(a => (
                  <button
                    key={a}
                    type="button"
                    data-video-aspect={a}
                    onClick={() => { setVideoAspect(a); animStartRef.current = performance.now(); setPlaying(true); }}
                    className={`px-3 py-1 border border-[var(--border-strong)] cursor-pointer font-semibold ${videoAspect === a ? 'bg-[var(--fg)] text-[var(--bg)]' : 'bg-[var(--card)] text-[var(--fg)]'}`}
                  >
                    {a === '9:16' ? (isEn ? '9:16 Vertical' : '9:16 竖屏') : (isEn ? '16:9 Landscape' : '16:9 横屏')}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { animStartRef.current = performance.now(); setPlaying(true); }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--border-strong)] bg-[var(--card)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {isEn ? 'Replay' : '重播'}
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying(p => !p)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--border-strong)] bg-[var(--card)] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> {playing ? (isEn ? 'Pause' : '暂停') : (isEn ? 'Play' : '播放')}
                </button>
                <span>{videoSec.toFixed(1).padStart(4, '0')}s / 12.0s</span>
              </div>
            </div>

            <canvas
              ref={previewCanvasRef}
              width={videoAspect === '16:9' ? 1280 : 720}
              height={videoAspect === '16:9' ? 720 : 1280}
              style={{
                width: videoAspect === '16:9' ? '100%' : '290px',
                maxWidth: videoAspect === '16:9' ? '640px' : '290px',
                height: 'auto',
                border: '1.5px solid var(--border-strong)'
              }}
            />
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="border border-[var(--border)] bg-[var(--card)] p-5 space-y-3">
              <div className="font-mono-num text-[12px] text-[var(--fg-dim)]">12s · 4-Act Canvas Motion MP4</div>
              <div className="text-[13px] text-[var(--fg-muted)] space-y-1.5">
                <p>0–3s：{isEn ? 'Total compute counter burst + cache rate' : '年度算力巨字爆发滚动 + 缓存重读率'}</p>
                <p>3–6s：{isEn ? 'Staggered agent bar race' : '主力 AI 工位柱阵逐条弹射展开'}</p>
                <p>6–9s：{isEn ? '24h cadence wave + tools & subagents' : '24h 作息峰值波形 + 工具与子代理卡点'}</p>
                <p>9–12s：{isEn ? 'Archetype lockup cover + CLI hook' : '年度协作人格定格封面 + 命令行引流'}</p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 pt-2">
                <button
                  type="button"
                  data-export="video-916"
                  disabled={!!busy}
                  onClick={() => handleRecordVideo('9:16')}
                  className={btnPrimary}
                >
                  <Video className="w-4 h-4" />
                  {busy === 'video-9:16' ? (isEn ? 'Recording 12s…' : '录制 12 秒竖屏视频中…') : t.studio.recordReel916}
                </button>
                <button
                  type="button"
                  data-export="video-169"
                  disabled={!!busy}
                  onClick={() => handleRecordVideo('16:9')}
                  className={btnSecondary}
                >
                  <Video className="w-4 h-4" />
                  {busy === 'video-16:9' ? (isEn ? 'Recording 12s…' : '录制 12 秒横屏视频中…') : t.studio.recordReel169}
                </button>
              </div>
            </div>
            <CaptionBox onCopy={handleCopyCaption} captionPreview={captionPreview} t={t} isEn={isEn} />
          </div>
        </div>
      )}

      {/* Off-screen unscaled 1:1 DOM node for crisp 2× SnapDOM PNG / Long / ZIP capture */}
      <div aria-hidden="true" style={{ position: 'fixed', left: '-99999px', top: 0, pointerEvents: 'none', zIndex: -1 }}>
        <div ref={exportRef} style={{ width: `${exportSpec.width}px` }}>
          <ShareCardCanvas
            report={R}
            themeId={themeId}
            kind={exportSpec.kind}
            lang={lang}
            hideUsd={hideUsd}
            hideModels={hideModels}
            hidePersonal={hidePersonal}
            handle={handle}
            paidUsd={paidUsd}
            width={exportSpec.width}
            height={exportSpec.height}
          />
        </div>
      </div>
    </section>
  );
}

function CaptionBox({ onCopy, captionPreview, t, isEn }) {
  return (
    <div className="border border-[var(--border)] bg-[var(--card)] p-5 space-y-3">
      <div className="flex items-center justify-between font-mono-num text-[11px] text-[var(--fg-dim)]">
        <span>{isEn ? 'READY-TO-POST CAPTIONS' : '一键发帖配文'}</span>
        {captionPreview?.platform === 'x' && (
          <span className={captionPreview.text.length > 280 ? 'text-rose-500 font-bold' : 'text-[var(--accent)]'}>
            {captionPreview.text.length} / 280
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onCopy('xhs')}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12px] font-semibold border border-[var(--border-strong)] bg-transparent hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
        >
          <MessageSquareText className="w-3.5 h-3.5 text-[var(--accent)]" />
          {t.studio.copyXhsText}
        </button>
        <button
          type="button"
          onClick={() => onCopy('x')}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12px] font-semibold border border-[var(--border-strong)] bg-transparent hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
        >
          <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
          {t.studio.copyXText}
        </button>
      </div>
      {captionPreview && (
        <textarea
          readOnly
          rows={6}
          value={captionPreview.text}
          onFocus={e => e.target.select()}
          className="w-full border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-[12px] text-[var(--fg-muted)] leading-relaxed focus:outline-none"
        />
      )}
    </div>
  );
}
