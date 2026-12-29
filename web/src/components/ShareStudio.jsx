import React, { useEffect, useRef, useState } from 'react';
import { snapdom } from '@zumer/snapdom';
import {
  Download, Copy, Archive, Video, Shuffle, Check, Moon, Sun, Sparkles, Grid, Maximize2, MessageSquareText, Share2, UserCheck
} from 'lucide-react';
import { zipStore } from '@shared/zip.mjs';
import { ShareCardCanvas } from '@/components/cards/ShareCardCanvas.jsx';
import { Button, Badge, Switch, SectionHeader } from '@/components/ui/primitives.jsx';
import { STYLES, FORMATS, STORY_SLIDES, generateSocialCopy } from '@/lib/i18n.js';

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

/**
 * Responsive scaled preview wrapper: measures container width via ResizeObserver
 * so mobile 390px viewports never overflow horizontally!
 */
function ScaledCardPreview({ width, height, maxW = 460, maxH = 560, children }) {
  const hostRef = useRef(null);
  const [availW, setAvailW] = useState(maxW);
  const [availH, setAvailH] = useState(maxH);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setAvailW(Math.min(maxW, w));
      if (typeof window !== 'undefined') {
        const vhLimit = window.innerWidth < 640 ? Math.max(320, Math.round(window.innerHeight * 0.62)) : maxH;
        setAvailH(Math.min(maxH, vhLimit));
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      window.addEventListener('resize', measure);
      return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [maxW, maxH]);

  const scale = Math.min(availW / width, availH / height, 1);
  return (
    <div ref={hostRef} className="w-full flex justify-center overflow-hidden">
      <div
        style={{ width: `${Math.round(width * scale)}px`, height: `${Math.round(height * scale)}px` }}
        className="relative overflow-hidden rounded-2xl shadow-2xl ring-1 ring-black/10 dark:ring-white/10 shrink-0"
      >
        <div
          style={{
            width: `${width}px`,
            height: `${height}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left'
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function ShareStudio({
  report: R,
  lang,
  styleId,
  setStyleId,
  viewMode: controlledViewMode,
  setViewMode: setControlledViewMode,
  cardDark,
  setCardDark,
  hideUsd,
  setHideUsd,
  hideModels,
  setHideModels,
  hidePersonal = true,
  setHidePersonal,
  paid,
  setPaid,
  roiCurrency,
  paidUsd,
  handle,
  setHandle,
  onToast,
  t
}) {
  const isEn = lang === 'en';
  const [formatId, setFormatId] = useState('xhs');
  const [internalViewMode, setInternalViewMode] = useState('single'); // 'single' | 'persona' | 'gallery'
  const viewMode = controlledViewMode ?? internalViewMode;
  const setViewMode = setControlledViewMode ?? setInternalViewMode;
  const [activeSlide, setActiveSlide] = useState('hero');
  const [selectedSlides, setSelectedSlides] = useState(() => STORY_SLIDES.map(s => s.id));
  const [customHeadline, setCustomHeadline] = useState('');
  const [punchIdx, setPunchIdx] = useState(0);
  const [busy, setBusy] = useState('');
  const [captionPreview, setCaptionPreview] = useState(null);

  // Clear stale caption preview whenever privacy/data/language toggles change
  useEffect(() => {
    setCaptionPreview(null);
  }, [hideUsd, hideModels, hidePersonal, paidUsd, lang, punchIdx, R]);

  const exportRef = useRef(null);
  const [exportOverride, setExportOverride] = useState(null);

  const fmt = FORMATS.find(f => f.id === formatId) || FORMATS[0];
  const punchList = (isEn ? R.punchlines?.en : R.punchlines?.zh) || [];
  const safePunchIdx = punchList.length ? (punchIdx % punchList.length) : 0;
  const currentPunchline = punchList.length ? punchList[safePunchIdx] : '';

  const effectiveSlide = viewMode === 'single'
    ? 'hero'
    : (viewMode === 'persona' ? 'persona' : (activeSlide === 'hero' ? 'cover' : activeSlide));
  const targetW = viewMode === 'gallery' ? 1080 : fmt.w;
  const targetH = viewMode === 'gallery' ? 1440 : fmt.h;
  const renderSpec = exportOverride || {
    styleId,
    formatId: viewMode === 'gallery' ? 'xhs' : formatId,
    slide: effectiveSlide,
    width: targetW,
    height: targetH
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && window.AgentReceipt) {
      window.AgentReceipt.studio = { styleId, formatId, viewMode, cardDark, hideUsd, hideModels, hidePersonal };
    }
  }, [styleId, formatId, viewMode, cardDark, hideUsd, hideModels, hidePersonal]);

  const waitFrame = () => new Promise(res => {
    if (typeof document !== 'undefined' && document.hidden) {
      setTimeout(res, 60);
    } else {
      requestAnimationFrame(() => requestAnimationFrame(res));
    }
  });

  async function captureCurrentNode(scale = 2) {
    if (!exportRef.current) throw new Error('Export node missing');
    const result = await snapdom(exportRef.current, { scale, embedFonts: true });
    return await result.toBlob({ type: 'png' });
  }

  async function handleDownloadPng(slideOverride = null) {
    if (busy) return;
    setBusy('png');
    try {
      if (slideOverride) {
        setExportOverride({ styleId, formatId: 'xhs', slide: slideOverride, width: 1080, height: 1440 });
        await waitFrame();
      }
      const blob = await captureCurrentNode(2);
      const slug = slideOverride || `${styleId}-${viewMode === 'persona' ? 'persona-' : ''}${formatId}`;
      downloadBlob(blob, `agentreceipt-${R.meta.year}-${slug}.png`);
      onToast(t.studio.pngSaved);
    } catch (e) {
      onToast((isEn ? 'PNG export failed: ' : '导出失败：') + (e?.message || e));
    } finally {
      setExportOverride(null);
      setBusy('');
    }
  }

  async function handleCopyImage() {
    if (busy) return;
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      onToast(isEn ? 'Clipboard image not supported; downloading PNG instead.' : '当前浏览器不支持直接复制图片，已转为下载 PNG');
      return handleDownloadPng();
    }
    setBusy('copy');
    try {
      const blob = await captureCurrentNode(2);
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        onToast(t.studio.copied);
      } catch {
        downloadBlob(blob, `agentreceipt-${R.meta.year}-${styleId}-${formatId}.png`);
        onToast(isEn ? 'Clipboard blocked; downloaded 2× PNG instead.' : '剪贴板受限，已为你直接下载 2× PNG');
      }
    } catch (e) {
      onToast((isEn ? 'Copy failed: ' : '复制失败：') + (e?.message || e));
    } finally {
      setBusy('');
    }
  }

  async function handleDownloadZip() {
    if (busy) return;
    const picks = STORY_SLIDES.filter(s => selectedSlides.includes(s.id));
    if (!picks.length) {
      onToast(isEn ? 'Select at least 1 slide first' : '请至少勾选 1 张卡片');
      return;
    }
    setBusy('zip');
    try {
      const files = [];
      for (let i = 0; i < picks.length; i++) {
        const s = picks[i];
        setExportOverride({ styleId, formatId: 'xhs', slide: s.id, width: 1080, height: 1440 });
        await waitFrame();
        // Consistent 2x Retina export across both single PNG and ZIP carousel
        const blob = await captureCurrentNode(2);
        const buf = new Uint8Array(await blob.arrayBuffer());
        files.push({ name: `agentreceipt-${R.meta.year}-${String(i + 1).padStart(2, '0')}-${s.id}.png`, data: buf });
      }
      const zipBytes = zipStore(files);
      downloadBlob(new Blob([zipBytes], { type: 'application/zip' }), `agentreceipt-${R.meta.year}-${styleId}-xhs-pack.zip`);
      onToast(t.studio.zipSaved);
    } catch (e) {
      onToast((isEn ? 'ZIP export failed: ' : '套图打包失败：') + (e?.message || e));
    } finally {
      setExportOverride(null);
      setBusy('');
    }
  }

  async function handleRecordReel() {
    if (busy) return;
    if (typeof MediaRecorder === 'undefined') {
      onToast(isEn ? 'Video recording is not supported in this browser.' : '当前浏览器不支持本地视频录制');
      return;
    }
    setBusy('reel');
    let stream = null;
    let raf = 0;
    try {
      // Keep every frame consistent with the user's selected style (no forced style jump on slide 4)
      const reelSlides = styleId === 'receipt'
        ? ['cover', 'numbers', 'agents', 'receipt']
        : ['cover', 'numbers', 'agents', 'persona'];
      const frames = [];
      for (const s of reelSlides) {
        setExportOverride({ styleId, formatId: 'story', slide: s, width: 1080, height: 1920 });
        await waitFrame();
        const res = await snapdom(exportRef.current, { scale: 2 / 3, embedFonts: true });
        const frameCanvas = await res.toCanvas();
        frames.push(frameCanvas);
      }
      setExportOverride(null);

      const W = 720, H = 1280;
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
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
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 4_500_000 } : undefined);
      const chunks = [];
      recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };

      const done = new Promise((resolve, reject) => {
        recorder.onstop = () => resolve();
        recorder.onerror = e => reject(e.error || new Error('Recorder error'));
      });

      const DURATION = 6000;
      const seg = DURATION / frames.length;
      recorder.start(200);
      const t0 = performance.now();

      await new Promise(resolve => {
        function draw(now) {
          const elapsed = now - t0;
          const idx = Math.min(frames.length - 1, Math.floor(elapsed / seg));
          const localP = Math.min(1, (elapsed - idx * seg) / seg);
          const zoom = 1 + localP * 0.03;
          ctx.fillStyle = '#090c10';
          ctx.fillRect(0, 0, W, H);
          ctx.save();
          ctx.translate(W / 2, H / 2);
          ctx.scale(zoom, zoom);
          ctx.drawImage(frames[idx], -W / 2, -H / 2, W, H);
          ctx.restore();
          if (idx < frames.length - 1 && localP > 0.84) {
            const alpha = (localP - 0.84) / 0.16;
            ctx.save();
            ctx.globalAlpha = Math.min(1, alpha);
            ctx.drawImage(frames[idx + 1], 0, 0, W, H);
            ctx.restore();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(48, 32, W - 96, 8);
          ctx.fillStyle = '#34d399';
          ctx.fillRect(48, 32, (W - 96) * Math.min(1, elapsed / DURATION), 8);

          if (elapsed < DURATION) raf = requestAnimationFrame(draw);
          else { try { recorder.stop(); } catch { /* ignore */ } resolve(); }
        }
        raf = requestAnimationFrame(draw);
      });

      await done;
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      downloadBlob(blob, `agentreceipt-${R.meta.year}-${styleId}-reel.${ext}`);
      onToast(isEn ? `6s HD Reel exported (.${ext})` : `6 秒高清竖屏视频已导出（.${ext}）`);
    } catch (e) {
      onToast((isEn ? 'Reel export failed: ' : '视频录制失败：') + (e?.message || e));
    } finally {
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach(tr => tr.stop());
      setExportOverride(null);
      setBusy('');
    }
  }

  async function handleCopyCaption(platform) {
    const text = generateSocialCopy(R, { platform, hideUsd, hideModels, hidePersonal, paidUsd, punchline: currentPunchline });
    setCaptionPreview({ platform, text });
    try {
      await navigator.clipboard.writeText(text);
      onToast(platform === 'xhs' ? (isEn ? 'XHS caption copied' : '小红书标题与配文已复制') : (isEn ? 'X post (≤280 chars) copied' : 'X 短推草稿已复制'));
    } catch {
      onToast(isEn ? 'Preview opened below — copy manually' : '已生成配文，可在下方直接复制');
    }
  }

  const toggleSlideSelect = id => {
    setSelectedSlides(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <section id="studio" className="scroll-mt-24">
      <SectionHeader
        eyebrow={t.studio.eyebrow}
        title={t.studio.title}
        sub={t.studio.sub}
        action={
          <div className="inline-flex flex-wrap rounded-full bg-[var(--card)] border border-[var(--border)] p-1 gap-0.5">
            <button
              type="button"
              data-view="single"
              onClick={() => { setViewMode('single'); setActiveSlide('hero'); }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition ${viewMode === 'single' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'}`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              {t.studio.singleCard}
            </button>
            <button
              type="button"
              data-view="persona"
              onClick={() => { setViewMode('persona'); setActiveSlide('persona'); }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition ${viewMode === 'persona' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'}`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              {t.studio.personaCard}
            </button>
            <button
              type="button"
              data-view="gallery"
              onClick={() => { setViewMode('gallery'); if (activeSlide === 'hero') setActiveSlide('cover'); }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition ${viewMode === 'gallery' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'}`}
            >
              <Grid className="w-3.5 h-3.5" />
              {t.studio.galleryMode}
            </button>
          </div>
        }
      />

      {/* Style Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-6">
        {STYLES.map(st => {
          const active = styleId === st.id;
          return (
            <button
              key={st.id}
              type="button"
              data-style={st.id}
              onClick={() => setStyleId(st.id)}
              className={`group text-left rounded-2xl p-3.5 border transition cursor-pointer ${
                active
                  ? 'bg-[var(--card)] border-[var(--accent)] ring-2 ring-[var(--ring)] shadow-sm'
                  : 'bg-[var(--card)]/70 border-[var(--border)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <span className="text-[13px] font-bold text-[var(--fg)] leading-tight">{isEn ? st.name_en : st.name_zh}</span>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--fg-muted)] whitespace-nowrap shrink-0">
                  {isEn ? st.tag_en : st.tag_zh}
                </span>
              </div>
              <div className="text-[11px] text-[var(--fg-muted)] mt-1.5 leading-snug">
                {isEn ? st.desc_en : st.desc_zh}
              </div>
            </button>
          );
        })}
      </div>

      {/* Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Preview Stage */}
        <div className="lg:col-span-7 bento-card p-4 sm:p-7 flex flex-col items-center justify-center bg-[var(--bg-subtle)]/70 min-h-0 sm:min-h-[500px] min-w-0">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-5">
            <Badge variant="default">
              <Sparkles className="w-3 h-3 text-[var(--accent)]" />
              {viewMode === 'gallery' ? '3:4 · 2160×2880 (2×)' : `${fmt.ratio} · ${fmt.w * 2}×${fmt.h * 2} (2×)`} · {styleId.toUpperCase()}
            </Badge>
            <div className="flex items-center gap-2">
              {styleId !== 'terminal' && (
                <button
                  type="button"
                  onClick={() => setCardDark(d => !d)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer whitespace-nowrap"
                >
                  {cardDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  {cardDark ? t.studio.darkCard : t.studio.lightCard}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPunchIdx(i => i + 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" />
                {t.studio.shufflePunchline} {punchList.length > 0 ? `${safePunchIdx + 1}/${punchList.length}` : ''}
              </button>
            </div>
          </div>

          <ScaledCardPreview
            width={targetW}
            height={targetH}
            maxW={viewMode !== 'gallery' && formatId === 'x' ? 600 : 420}
            maxH={560}
          >
            <ShareCardCanvas
              report={R}
              styleId={styleId}
              formatId={viewMode === 'gallery' ? 'xhs' : formatId}
              slide={effectiveSlide}
              cardDark={cardDark}
              lang={lang}
              hideUsd={hideUsd}
              hideModels={hideModels}
              hidePersonal={hidePersonal}
              handle={handle}
              paidUsd={paidUsd}
              customHeadline={customHeadline}
              punchline={currentPunchline}
              width={targetW}
              height={targetH}
            />
          </ScaledCardPreview>

          {/* 8-Slide Pickable Gallery Strip */}
          {viewMode === 'gallery' && (
            <div className="w-full mt-6 pt-5 border-t border-[var(--border)]">
              <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] mb-3">
                <span>{isEn ? `Selected ${selectedSlides.length} / ${STORY_SLIDES.length} slides for 2× ZIP` : `已选 ${selectedSlides.length} / ${STORY_SLIDES.length} 张（点击预览，勾选打包，或单独下载）`}</span>
                <button
                  type="button"
                  onClick={() => setSelectedSlides(selectedSlides.length === STORY_SLIDES.length ? ['cover', 'receipt'] : STORY_SLIDES.map(s => s.id))}
                  className="font-mono text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {selectedSlides.length === STORY_SLIDES.length ? (isEn ? 'Pick essentials' : '仅选精华') : (isEn ? 'Select all' : '全选')}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {STORY_SLIDES.map(s => {
                  const picked = selectedSlides.includes(s.id);
                  const viewing = effectiveSlide === s.id;
                  return (
                    <div
                      key={s.id}
                      className={`rounded-xl border p-2.5 transition ${viewing ? 'border-[var(--accent)] bg-[var(--card)] shadow-xs' : 'border-[var(--border)] bg-[var(--card)]/60'}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => toggleSlideSelect(s.id)}
                          aria-label={isEn ? s.title_en : s.title_zh}
                          className={`w-4 h-4 rounded flex items-center justify-center border cursor-pointer ${picked ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]' : 'border-[var(--border-strong)]'}`}
                        >
                          {picked && <Check className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPng(s.id)}
                          disabled={!!busy}
                          title={isEn ? 'Download this slide 2× PNG' : '单张下载 2× PNG'}
                          className="text-[var(--fg-dim)] hover:text-[var(--fg)] cursor-pointer p-0.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSlide(s.id)}
                        className="w-full text-left mt-2 text-xs font-semibold text-[var(--fg)] hover:text-[var(--accent)] cursor-pointer truncate"
                      >
                        {isEn ? s.title_en : s.title_zh}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Control Dock */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          {viewMode !== 'gallery' && (
            <div className="bento-card p-5 space-y-3">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-dim)]">
                {t.studio.formatLabel}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {FORMATS.map(f => (
                  <button
                    key={f.id}
                    type="button"
                    data-format={f.id}
                    onClick={() => setFormatId(f.id)}
                    className={`text-left rounded-xl px-3.5 py-2.5 border transition cursor-pointer ${
                      formatId === f.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]'
                        : 'border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--fg-muted)]'
                    }`}
                  >
                    <div className="text-xs font-bold">{isEn ? f.label_en : f.label_zh}</div>
                    <div className="font-mono text-[10px] text-[var(--fg-dim)] mt-0.5 truncate">
                      {f.w}×{f.h} · {isEn ? f.platform_en : f.platform_zh}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Personalization & Privacy */}
          <div className="bento-card p-5 space-y-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-dim)]">
              {isEn ? 'PERSONALIZE & PRIVACY' : '个性化与隐私脱敏'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                maxLength={40}
                value={handle}
                onChange={e => setHandle(e.target.value)}
                placeholder={t.studio.handlePlaceholder}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--accent)]"
              />
              <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 focus-within:border-[var(--accent)]">
                <span className="font-mono text-[11px] text-[var(--fg-dim)] mr-2 shrink-0">
                  {t.studio.paidPlaceholder} ({roiCurrency})
                </span>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={paid}
                  onChange={e => setPaid(e.target.value)}
                  placeholder="200"
                  className="w-full bg-transparent py-2 text-xs font-mono text-[var(--fg)] focus:outline-none"
                />
              </div>
            </div>
            <input
              type="text"
              maxLength={80}
              value={customHeadline}
              onChange={e => setCustomHeadline(e.target.value)}
              placeholder={t.studio.headlinePlaceholder}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)] focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-1">
              <Switch id="sw-hide-usd" checked={hideUsd} onChange={setHideUsd} label={t.studio.hideUsd} />
              <Switch id="sw-hide-models" checked={hideModels} onChange={setHideModels} label={t.studio.hideModels} />
              {setHidePersonal && (
                <Switch id="sw-hide-personal" checked={hidePersonal} onChange={setHidePersonal} label={t.studio.hidePersonal} />
              )}
            </div>
          </div>

          {/* Export Actions */}
          <div className="bento-card p-5 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="primary" size="lg" onClick={() => handleDownloadPng()} disabled={!!busy} className="w-full">
                <Download className="w-4 h-4" />
                {busy === 'png' ? (isEn ? 'Rendering…' : '导出中…') : t.studio.downloadPng}
              </Button>
              <Button variant="secondary" size="lg" onClick={handleCopyImage} disabled={!!busy} className="w-full">
                <Copy className="w-4 h-4" />
                {busy === 'copy' ? '…' : t.studio.copyImage}
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" size="md" onClick={handleDownloadZip} disabled={!!busy} title="3:4 (2160×2880)" className="w-full">
                <Archive className="w-4 h-4" />
                {busy === 'zip' ? (isEn ? 'Packing…' : '打包中…') : `${t.studio.downloadSelectedZip} (${selectedSlides.length} · 3:4)`}
              </Button>
              <Button variant="secondary" size="md" onClick={handleRecordReel} disabled={!!busy} title="9:16 (720×1280)" className="w-full">
                <Video className="w-4 h-4" />
                {busy === 'reel' ? (isEn ? 'Recording 6s…' : '录制 6s 中…') : `${t.studio.recordReel} (9:16)`}
              </Button>
            </div>

            <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--fg-dim)]">
                <span>{isEn ? 'ONE-CLICK POST CAPTIONS' : '一键生成发帖配文 + 标签'}</span>
                {captionPreview?.platform === 'x' && (
                  <span className={captionPreview.text.length > 280 ? 'text-rose-500 font-bold' : 'text-[var(--accent)]'}>
                    {captionPreview.text.length} / 280
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="ghost" size="sm" onClick={() => handleCopyCaption('xhs')} className="border border-[var(--border)] w-full">
                  <MessageSquareText className="w-3.5 h-3.5 text-rose-500" />
                  {t.studio.copyXhsText}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleCopyCaption('x')} className="border border-[var(--border)] w-full">
                  <Share2 className="w-3.5 h-3.5 text-sky-500" />
                  {t.studio.copyXText}
                </Button>
              </div>
              {captionPreview && (
                <textarea
                  readOnly
                  rows={6}
                  value={captionPreview.text}
                  onFocus={e => e.target.select()}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--fg-muted)] font-sans leading-relaxed focus:outline-none"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Off-screen unscaled 1:1 DOM node captured crisply by SnapDOM */}
      <div
        aria-hidden="true"
        style={{ position: 'fixed', left: '-99999px', top: 0, pointerEvents: 'none', zIndex: -1 }}
      >
        <div ref={exportRef} style={{ width: `${renderSpec.width}px`, height: `${renderSpec.height}px` }}>
          <ShareCardCanvas
            report={R}
            styleId={renderSpec.styleId}
            formatId={renderSpec.formatId}
            slide={renderSpec.slide}
            cardDark={cardDark}
            lang={lang}
            hideUsd={hideUsd}
            hideModels={hideModels}
            hidePersonal={hidePersonal}
            handle={handle}
            paidUsd={paidUsd}
            customHeadline={customHeadline}
            punchline={currentPunchline}
            width={renderSpec.width}
            height={renderSpec.height}
          />
        </div>
      </div>
    </section>
  );
}
