'use client';

import { Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BookMeta,
  FilterState,
  ReaderState,
  TimelineData,
  TimelineEvent,
  TranslationsCatalog,
} from '@/lib/types';
import { filterEvents, isFilterActive } from '@/lib/filters';
import { formatNumber, interpolate, TranslationProvider } from '@/lib/i18n';
import { STACK_MIN } from '@/lib/layout';
import SiteHeader from './SiteHeader';
import Toolbar from './Toolbar';
import TimelineViewport from './TimelineViewport';
import ReaderOverlay from './ReaderOverlay';
import SearchPalette from './SearchPalette';
import AboutDialog from './AboutDialog';

const EMPTY_FILTER: FilterState = { testament: 'ALL', bookId: null, query: '' };
const TRANSLATION_STORAGE_KEY = 'ktb-translation';

function bandKeyOf(ev: TimelineEvent): string {
  return ev.prologue || ev.year === null ? 'p' : String(ev.year);
}

interface AppShellProps {
  initialData: TimelineData;
  catalog: TranslationsCatalog;
}

export default function AppShell({ initialData, catalog }: AppShellProps) {
  const [data, setData] = useState<TimelineData>(initialData);
  const timelineCacheRef = useRef<Map<string, TimelineData>>(new Map([[initialData.meta.id, initialData]]));
  const activeIdRef = useRef(initialData.meta.id);
  const requestSeqRef = useRef(0);
  const [switching, setSwitching] = useState(false);

  const { eras, books, events, meta } = data;
  const ui = meta.ui;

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

  /* ---------------- translation switching ---------------- */
  const switchTranslation = useCallback(
    (id: string, opts?: { persist?: boolean }) => {
      const entry = catalog.translations.find((t) => t.id === id);
      if (!entry) return;
      if (opts?.persist !== false) {
        try {
          localStorage.setItem(TRANSLATION_STORAGE_KEY, id);
        } catch {
          /* ignore */
        }
      }
      if (id === activeIdRef.current) {
        // Cancel any pending switch to another translation.
        requestSeqRef.current += 1;
        setSwitching(false);
        return;
      }
      requestSeqRef.current += 1;
      const seq = requestSeqRef.current;
      const cached = timelineCacheRef.current.get(id);
      if (cached) {
        activeIdRef.current = id;
        setData(cached);
        setSwitching(false);
        // Keyword filters are language-specific; structural filters/scroll stay.
        setFilter((prev) => (prev.query ? { ...prev, query: '' } : prev));
        return;
      }
      setSwitching(true);
      fetch(entry.timeline)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json() as Promise<TimelineData>;
        })
        .then((next) => {
          timelineCacheRef.current.set(id, next);
          if (requestSeqRef.current !== seq) return;
          activeIdRef.current = id;
          setData(next);
          setSwitching(false);
          setFilter((prev) => (prev.query ? { ...prev, query: '' } : prev));
        })
        .catch(() => {
          if (requestSeqRef.current === seq) setSwitching(false);
        });
    },
    [catalog],
  );

  // Restore the saved translation after hydration (default translation is pre-rendered).
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(TRANSLATION_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    if (saved && saved !== activeIdRef.current) switchTranslation(saved, { persist: false });
  }, [switchTranslation]);

  // Keep the document language, title and description in sync with the active translation.
  useEffect(() => {
    document.documentElement.lang = meta.language;
    document.title = meta.pageTitle;
    let desc = document.querySelector('meta[name="description"]');
    if (!desc) {
      desc = document.createElement('meta');
      desc.setAttribute('name', 'description');
      document.head.appendChild(desc);
    }
    desc.setAttribute('content', meta.pageDescription);
  }, [meta.language, meta.pageTitle, meta.pageDescription]);

  /* ---------------- derived data ---------------- */
  const filtered = useMemo(
    () => filterEvents(events, books, eras, filter, ui),
    [events, books, eras, filter, ui],
  );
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
      setFilter({ testament: 'ALL', bookId: null, query: q });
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
      setFilter({ testament: 'ALL', bookId: book.id, query: '' });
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

  return (
    <TranslationProvider meta={meta}>
      <div className="app-canvas relative flex h-dvh flex-col overflow-hidden">
        <div className="grain-overlay" aria-hidden="true" />
        <div className="vignette-overlay" aria-hidden="true" />

        <SiteHeader
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenAbout={() => setAboutOpen(true)}
          catalog={catalog}
          translationId={meta.id}
          switching={switching}
          onTranslationChange={(id) => switchTranslation(id)}
        />

        <Toolbar
          testament={filter.testament}
          onTestament={onTestament}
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
              <span className="hidden sm:inline">{ui.filterByKeyword} </span>
              <span className="font-semibold text-ink">“{filter.query.trim()}”</span>
              <span className="ml-2 tabular-nums text-ink-faint">
                {interpolate(ui.filterCount, {
                  shown: formatNumber(filtered.length, meta.numberLocale),
                  total: formatNumber(events.length, meta.numberLocale),
                })}
              </span>
            </span>
            <button
              type="button"
              className="ml-auto inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-gold-line bg-gold-soft px-2 text-[11px] font-semibold text-gold-bright transition-colors hover:border-gold"
              onClick={clearQuery}
              aria-label={ui.clearKeywordAria}
            >
              <X size={11} strokeWidth={2.4} />
              {ui.clearKeyword}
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

        {hasOverlay && (
          <div className="sr-only" aria-live="polite">
            {ui.dialogOpenLive}
          </div>
        )}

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
          onOpenSearch={openSearchFromAbout}
        />
      </div>
    </TranslationProvider>
  );
}
