import React, { useEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { ShareCardCanvas } from '@/components/cards/ShareCardCanvas.jsx';
import { STORY_SLIDES } from '@/lib/i18n.js';

function computeScale() {
  if (typeof window === 'undefined') return 0.45;
  return Math.min((window.innerWidth - 48) / 1080, (window.innerHeight - 136) / 1440, 0.56);
}

/**
 * Full-screen Spotify-Wrapped-style tap-through Story Player.
 * Locks body scroll, reacts to window resize, prevents Space scroll, and uses bilingual labels.
 */
export function StoryOverlay({
  open,
  onClose,
  report,
  styleId,
  cardDark = true,
  lang,
  hideUsd,
  hideModels,
  hidePersonal = true,
  handle,
  paidUsd
}) {
  const [idx, setIdx] = useState(0);
  const [scale, setScale] = useState(computeScale);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setIdx(0);
    setScale(computeScale());
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onResize = () => setScale(computeScale());
    const onKey = e => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setIdx(i => Math.min(STORY_SLIDES.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIdx(i => Math.max(0, i - 1));
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!open) return null;

  const isEn = lang === 'en';
  const slide = STORY_SLIDES[idx];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Story mode player' : '沉浸翻页播放器'}
      className="fixed inset-0 z-[90] bg-black/92 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-6"
    >
      <div className="w-full max-w-xl flex flex-col gap-3">
        <div className="grid grid-cols-8 gap-1.5">
          {STORY_SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setIdx(i)}
              aria-label={isEn ? s.title_en : s.title_zh}
              className={`h-1 rounded-full transition-all cursor-pointer ${i <= idx ? 'bg-emerald-400' : 'bg-white/20'}`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between text-white/80 text-xs font-mono">
          <span>{isEn ? slide.title_en : slide.title_zh} ({idx + 1}/{STORY_SLIDES.length})</span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1 text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            ESC
          </button>
        </div>
      </div>

      <div className="relative flex items-center justify-center gap-4 my-auto">
        <button
          type="button"
          onClick={() => setIdx(i => Math.max(0, i - 1))}
          disabled={idx === 0}
          aria-label={isEn ? 'Previous slide' : '上一页'}
          className="hidden sm:flex w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center disabled:opacity-25 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div
          onClick={() => setIdx(i => (i < STORY_SLIDES.length - 1 ? i + 1 : i))}
          style={{ width: `${Math.round(1080 * scale)}px`, height: `${Math.round(1440 * scale)}px` }}
          className="relative overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/15 cursor-pointer"
        >
          <div style={{ width: '1080px', height: '1440px', transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <ShareCardCanvas
              report={report}
              styleId={styleId}
              formatId="xhs"
              slide={slide.id}
              cardDark={cardDark}
              lang={lang}
              hideUsd={hideUsd}
              hideModels={hideModels}
              hidePersonal={hidePersonal}
              handle={handle}
              paidUsd={paidUsd}
              width={1080}
              height={1440}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIdx(i => Math.min(STORY_SLIDES.length - 1, i + 1))}
          disabled={idx === STORY_SLIDES.length - 1}
          aria-label={isEn ? 'Next slide' : '下一页'}
          className="hidden sm:flex w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center disabled:opacity-25 cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <div className="text-[11px] font-mono text-white/50">
        {isEn ? 'Tap card or use ← → arrow keys · Press ESC to exit' : '点击卡片或按 ← → 键切换 · 按 ESC 退出'}
      </div>
    </div>
  );
}
