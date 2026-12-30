'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Info, Moon, Search, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TranslationsCatalog } from '@/lib/types';
import { useUi } from '@/lib/i18n';
import { BrandMark } from './Ornaments';

interface SiteHeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenAbout: () => void;
  catalog: TranslationsCatalog;
  translationId: string;
  switching: boolean;
  onTranslationChange: (id: string) => void;
}

export default function SiteHeader({
  theme,
  onToggleTheme,
  onOpenSearch,
  onOpenAbout,
  catalog,
  translationId,
  switching,
  onTranslationChange,
}: SiteHeaderProps) {
  const ui = useUi();
  const [isMac, setIsMac] = useState(false);
  useEffect(() => {
    const platform = navigator.platform || navigator.userAgent || '';
    setIsMac(/Mac|iPod|iPhone|iPad/i.test(platform));
  }, []);

  return (
    <header className="glass relative z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <BrandMark size={36} className="shrink-0 text-ink" />
        <div className="min-w-0 leading-none">
          <h1 className="wordmark truncate text-[1.2rem] text-ink sm:text-[1.42rem]">
            {ui.brandLead} <span className="text-gold-bright">{ui.brandAccent}</span>
          </h1>
          <p className="brand-sub mt-1 hidden whitespace-nowrap sm:block">{ui.brandSubtitle}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="select-wrap shrink-0" title={ui.translationSelectAria}>
          <select
            className="select-paper !max-w-[80px] !pl-2.5 !pr-6 lg:hidden"
            value={translationId}
            onChange={(e) => onTranslationChange(e.target.value)}
            aria-label={ui.translationSelectAria}
            aria-busy={switching}
            disabled={switching}
          >
            {catalog.translations.map((t) => (
              <option key={t.id} value={t.id}>
                {t.shortName}
              </option>
            ))}
          </select>
          <select
            className="select-paper hidden !max-w-[224px] lg:block"
            value={translationId}
            onChange={(e) => onTranslationChange(e.target.value)}
            aria-label={ui.translationSelectAria}
            aria-busy={switching}
            disabled={switching}
          >
            {catalog.translations.map((t) => (
              <option key={t.id} value={t.id}>
                {t.translationName}
              </option>
            ))}
          </select>
          <ChevronDown size={13} strokeWidth={2.2} />
        </div>
        <span className="hidden sm:block">
          <button
            type="button"
            className="search-trigger"
            onClick={onOpenSearch}
            aria-label={ui.searchOpenAria}
          >
            <Search size={15} strokeWidth={2} />
            <span className="hidden md:inline xl:mr-10">{ui.searchTriggerLong}</span>
            <span className="md:hidden">{ui.searchTriggerShort}</span>
            <kbd className="kbd">{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
        </span>
        <span className="sm:hidden">
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenSearch}
            aria-label={ui.searchScripture}
          >
            <Search size={16} strokeWidth={2} />
          </button>
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenAbout}
          aria-label={ui.aboutButtonAria}
          title={ui.aboutButtonTitle}
        >
          <Info size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          className="icon-btn overflow-hidden"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? ui.themeToLightAria : ui.themeToDarkAria}
          title={theme === 'dark' ? ui.themeLightTitle : ui.themeDarkTitle}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={theme}
              className="inline-flex"
              initial={{ y: 14, opacity: 0, rotate: -45 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              exit={{ y: -14, opacity: 0, rotate: 45 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {theme === 'dark' ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
    </header>
  );
}
