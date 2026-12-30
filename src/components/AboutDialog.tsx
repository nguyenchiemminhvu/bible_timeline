'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  Layers,
  MousePointerClick,
  MoveHorizontal,
  Search,
  SunMoon,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { interpolate, useUi } from '@/lib/i18n';
import { BrandMark, Flourish } from './Ornaments';

interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
  onOpenSearch: () => void;
}

export default function AboutDialog({ open, onClose, onOpenSearch }: AboutDialogProps) {
  const ui = useUi();
  const closeRef = useRef<HTMLButtonElement>(null);
  const tips = useMemo(
    () => [
      { icon: MoveHorizontal, title: ui.tip1Title, text: ui.tip1Text },
      { icon: ZoomIn, title: ui.tip2Title, text: ui.tip2Text },
      { icon: MousePointerClick, title: ui.tip3Title, text: ui.tip3Text },
      { icon: Layers, title: ui.tip4Title, text: ui.tip4Text },
      { icon: Search, title: ui.tip5Title, text: ui.tip5Text },
      { icon: SunMoon, title: ui.tip6Title, text: ui.tip6Text },
    ],
    [ui],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 60);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="about-root"
          className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={interpolate(ui.aboutAria, { brand: ui.brandTitle })}
        >
          <motion.div
            className="reader-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.22 } }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            onClick={onClose}
          />
          <motion.div
            className="palette-panel !max-h-[88dvh] !w-[min(760px,calc(100vw-24px))]"
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: 12, scale: 0.985, transition: { duration: 0.2 } }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-7 sm:py-5">
              <div className="flex items-center gap-3">
                <BrandMark size={40} className="shrink-0 text-ink" />
                <div>
                  <div className="reader-kicker">{ui.aboutKicker}</div>
                  <h2 className="font-display text-[1.7rem] font-bold leading-tight text-ink">
                    {ui.brandLead} <span className="text-gold-bright">{ui.brandAccent}</span>
                  </h2>
                </div>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="icon-btn !h-8 !w-8 shrink-0"
                onClick={onClose}
                aria-label={ui.aboutCloseAria}
              >
                <X size={15} />
              </button>
            </div>

            <div className="palette-list !px-5 !py-5 sm:!px-7">
              <div className="flex justify-center text-gold">
                <Flourish width={170} />
              </div>
              <p className="mx-auto mt-3 max-w-xl text-center font-serif text-[15px] italic leading-relaxed text-ink-soft">
                {ui.aboutIntro}
              </p>

              <h3 className="mt-6 font-display text-[1.3rem] font-semibold text-ink">{ui.aboutTipsTitle}</h3>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {tips.map((tip) => (
                  <div
                    key={tip.title}
                    className="flex gap-3 rounded-xl border border-line-soft bg-surface-2/40 p-3"
                  >
                    <span className="palette-icon !mt-0">
                      <tip.icon size={15} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-[17px] font-semibold leading-tight text-ink">
                        {tip.title}
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{tip.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-line pt-4 sm:flex-row">
                <p className="font-serif text-[12px] italic text-ink-faint">
                  {ui.aboutQuote}
                </p>
                <button
                  type="button"
                  className="btn-primary shrink-0"
                  onClick={() => {
                    onClose();
                    onOpenSearch();
                  }}
                >
                  <Search size={14} />
                  {ui.searchScripture}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
