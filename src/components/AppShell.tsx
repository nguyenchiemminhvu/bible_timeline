'use client';

import { Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BookMeta, FilterState, ReaderState, TimelineData, TimelineEvent } from '@/lib/types';
import { filterEvents, isFilterActive } from '@/lib/filters';
import { STACK_MIN } from '@/lib/layout';
import SiteHeader from './SiteHeader';
import Toolbar from './Toolbar';
import TimelineViewport from './TimelineViewport';
import ReaderOverlay from './ReaderOverlay';
import SearchPalette from './SearchPalette';
import AboutDialog from './AboutDialog';

const EMPTY_FILTER: FilterState = { testament: 'ALL', era: null, bookId: null, query: '' };

function bandKeyOf(ev: TimelineEvent): string {
  return ev.prologue || ev.year === null ? 'p' : String(ev.year);
}

export default function AppShell({ data }: { data: TimelineData }) {
  const { meta, eras, books, events } = data;

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [filter, setFilter] = useState<FilterState>(EMPTY_FILTER);
  const [zoom, setZoom] = useState(1);
  const [expandAll, setExpandAll] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [reader, setReader] = useState<ReaderState | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ eventId: string; nonce: number } | null>(null);
  const [resetNonce, setResetNonce] = useState(0);
  const focusNonceRef = useRef(0);

  /* ---------------- theme ---------------- */
  useEffect(() => {
    const cur = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    setTheme(cur);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('ktb-theme', next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  /* ---------------- derived data ---------------- */
  const filtered = useMemo(() => filterEvents(events, books, eras, filter), [events, books, eras, filter]);
  const filterActive = isFilterActive(filter);
  const filteredIdsRef = useRef<Set<string>>(new Set());
  filteredIdsRef.current = useMemo(() => new Set(filtered.map((e) => e.id)), [filtered]);

  const stackableKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of filtered) {
      const k = bandKeyOf(ev);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const out: string[] = [];
    for (const [k, n] of counts) if (n >= STACK_MIN) out.push(k);
    return out;
  }, [filtered]);

  const hasStackable = stackableKeys.length > 0;
  const allGroupsExpanded =
    stackableKeys.length > 0 &&
    stackableKeys.every((k) => (expandAll ? !collapsed.has(k) : expanded.has(k)));

  /* ---------------- filter mutations ---------------- */
  const bumpReset = useCallback(() => {
    setResetNonce((n) => n + 1);
    setHighlightId(null);
  }, []);

  const onTestament = useCallback(
    (t: FilterState['testament']) => {
      setFilter((prev) => ({ ...prev, testament: t }));
      bumpReset();
    },
    [bumpReset],
  );

  const onEra = useCallback(
    (era: string | null) => {
      setFilter((prev) => ({ ...prev, era }));
      bumpReset();
    },
    [bumpReset],
  );

  const onBook = useCallback(
    (bookId: number | null) => {
      setFilter((prev) => ({ ...prev, bookId }));
      bumpReset();
    },
    [bumpReset],
  );

  const clearFilters = useCallback(() => {
    setFilter(EMPTY_FILTER);
    bumpReset();
  }, [bumpReset]);

  const clearQuery = useCallback(() => {
    setFilter((prev) => ({ ...prev, query: '' }));
    bumpReset();
  }, [bumpReset]);

  const applyQueryFilter = useCallback(
    (q: string) => {
      setFilter({ testament: 'ALL', era: null, bookId: null, query: q });
      bumpReset();
    },
    [bumpReset],
  );

  /* ---------------- groups expand/collapse ---------------- */
  const onToggleBand = useCallback(
    (bandKey: string, currentlyExpanded: boolean) => {
      if (expandAll) {
        setCollapsed((prev) => {
          const next = new Set(prev);
          if (currentlyExpanded) next.add(bandKey);
          else next.delete(bandKey);
          return next;
        });
      } else {
        setExpanded((prev) => {
          const next = new Set(prev);
          if (currentlyExpanded) next.delete(bandKey);
          else next.add(bandKey);
          return next;
        });
      }
    },
    [expandAll],
  );

  const onToggleExpandAll = useCallback(() => {
    setExpandAll(!allGroupsExpanded);
    setExpanded(new Set());
    setCollapsed(new Set());
  }, [allGroupsExpanded]);

  /* ---------------- reader + highlight ---------------- */
  const openEvent = useCallback(
    (ev: TimelineEvent) => {
      if (!filteredIdsRef.current.has(ev.id)) {
        // Reveal the event on the timeline if it was hidden by the current filters.
        setFilter(EMPTY_FILTER);
      }
      setSearchOpen(false);
      setAboutOpen(false);
      setHighlightId(ev.id);
      focusNonceRef.current += 1;
      setFocusRequest({ eventId: ev.id, nonce: focusNonceRef.current });
      setReader({ mode: 'event', eventId: ev.id, nonce: focusNonceRef.current });
    },
    [],
  );

  const openVerse = useCallback((book: number, chapter: number, verse?: number) => {
    setSearchOpen(false);
    setHighlightId(null);
    setReader((prev) => ({
      mode: 'verse',
      book,
      chapter,
      verse,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const selectVerseChapter = useCallback((book: number, chapter: number) => {
    setReader({
      mode: 'verse',
      book,
      chapter,
      nonce: Date.now(),
    });
  }, []);

  const closeReader = useCallback(() => setReader(null), []);

  /* ---------------- search pickers ---------------- */
  const pickBook = useCallback(
    (book: BookMeta) => {
      setFilter({ testament: 'ALL', era: null, bookId: book.id, query: '' });
      bumpReset();
      setSearchOpen(false);
    },
    [bumpReset],
  );

  const pickVerse = useCallback(
    (b: number, c: number, v: number) => {
      openVerse(b, c, v);
    },
    [openVerse],
  );

  const pickFilter = useCallback(
    (q: string) => {
      applyQueryFilter(q);
      setSearchOpen(false);
    },
    [applyQueryFilter],
  );

  const openSearchFromAbout = useCallback(() => {
    setAboutOpen(false);
    window.setTimeout(() => setSearchOpen(true), 170);
  }, []);

  /* ---------------- global keyboard shortcuts ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (reader) return;
        setAboutOpen(false);
        setSearchOpen((v) => !v);
        return;
      }
      if (e.key === '/' && !searchOpen && !reader && !aboutOpen && !mod) {
        const t = e.target as HTMLElement | null;
        const tag = t?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reader, searchOpen, aboutOpen]);

  const hasOverlay = !!reader || searchOpen || aboutOpen;
  const stats = useMemo(
    () => ({
      books: meta.stats.books,
      chapters: meta.stats.chapters,
      verses: meta.stats.verses,
      events: events.length,
      eras: eras.length,
    }),
    [meta.stats, events.length, eras.length],
  );

  return (
    <div className="app-canvas relative flex h-dvh flex-col overflow-hidden">
      <div className="grain-overlay" aria-hidden="true" />
      <div className="vignette-overlay" aria-hidden="true" />

      <SiteHeader
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        stats={stats}
      />

      <Toolbar
        testament={filter.testament}
        onTestament={onTestament}
        eras={eras}
        era={filter.era}
        onEra={onEra}
        books={books}
        bookId={filter.bookId}
        onBook={onBook}
        zoom={zoom}
        onZoomChange={setZoom}
        filterActive={filterActive}
        onClearFilters={clearFilters}
        hasStackable={hasStackable}
        allGroupsExpanded={allGroupsExpanded}
        onToggleExpandAll={onToggleExpandAll}
      />

      {filter.query.trim() !== '' && (
        <div className="relative z-20 flex shrink-0 items-center gap-2 border-b border-line bg-surface-2/80 px-3 py-1.5 backdrop-blur sm:px-5">
          <Search size={13} strokeWidth={2.2} className="shrink-0 text-gold-bright" />
          <span className="truncate text-[12px] text-ink-soft">
            <span className="hidden sm:inline">Lọc theo từ khóa </span>
            <span className="font-semibold text-ink">“{filter.query.trim()}”</span>
            <span className="ml-2 tabular-nums text-ink-faint">
              {filtered.length.toLocaleString('vi-VN')} / {events.length.toLocaleString('vi-VN')} sự kiện
            </span>
          </span>
          <button
            type="button"
            className="ml-auto inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-gold-line bg-gold-soft px-2 text-[11px] font-semibold text-gold-bright transition-colors hover:border-gold"
            onClick={clearQuery}
            aria-label="Bỏ lọc theo từ khóa"
          >
            <X size={11} strokeWidth={2.4} />
            Bỏ từ khóa
          </button>
        </div>
      )}

      <main className="relative z-10 min-h-0 flex-1">
        <TimelineViewport
          events={filtered}
          totalCount={events.length}
          eras={eras}
          books={books}
          zoom={zoom}
          onZoomChange={setZoom}
          expandAll={expandAll}
          expanded={expanded}
          collapsed={collapsed}
          onToggleBand={onToggleBand}
          onSelectEvent={openEvent}
          highlightId={highlightId}
          focusRequest={focusRequest}
          resetNonce={resetNonce}
          filterActive={filterActive}
          onClearFilters={clearFilters}
          onOpenSearch={() => setSearchOpen(true)}
        />
      </main>

      {hasOverlay && <div className="sr-only" aria-live="polite">Hộp thoại đang mở</div>}

      <ReaderOverlay
        reader={reader}
        events={events}
        books={books}
        eras={eras}
        onClose={closeReader}
        onSelectEvent={openEvent}
        onSelectVerse={selectVerseChapter}
      />

      <SearchPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        events={events}
        books={books}
        eras={eras}
        onPickEvent={openEvent}
        onPickBook={pickBook}
        onPickVerse={pickVerse}
        onFilterTimeline={pickFilter}
      />

      <AboutDialog
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        stats={stats}
        onOpenSearch={openSearchFromAbout}
      />
    </div>
  );
}
