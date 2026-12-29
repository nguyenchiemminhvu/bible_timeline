'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Info, Moon, Search, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BrandMark } from './Ornaments';

interface SiteHeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenAbout: () => void;
  stats: { books: number; chapters: number; verses: number };
}

export default function SiteHeader({
  theme,
  onToggleTheme,
  onOpenSearch,
  onOpenAbout,
  stats,
}: SiteHeaderProps) {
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
            Thánh Kinh <span className="text-gold-bright">Niên Biểu</span>
          </h1>
          <p className="brand-sub mt-1 hidden truncate sm:block">
            Dòng thời gian Kinh Thánh
            <span className="hidden xl:inline">
              {' '}
              · {stats.books} sách · {stats.chapters.toLocaleString('vi-VN')} chương ·{' '}
              {stats.verses.toLocaleString('vi-VN')} câu
            </span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden sm:block">
          <button
            type="button"
            className="search-trigger"
            onClick={onOpenSearch}
            aria-label="Mở tìm kiếm (Ctrl hoặc Command + K)"
          >
            <Search size={15} strokeWidth={2} />
            <span className="hidden md:inline xl:mr-10">Tìm sự kiện, sách, câu Kinh Thánh…</span>
            <span className="md:hidden">Tìm kiếm…</span>
            <kbd className="kbd">{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
        </span>
        <span className="sm:hidden">
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenSearch}
            aria-label="Tìm kiếm Kinh Thánh"
          >
            <Search size={16} strokeWidth={2} />
          </button>
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenAbout}
          aria-label="Giới thiệu và hướng dẫn sử dụng"
          title="Giới thiệu & hướng dẫn"
        >
          <Info size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          className="icon-btn overflow-hidden"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Chuyển sang giao diện giấy da sáng' : 'Chuyển sang giao diện bản thảo tối'}
          title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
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
