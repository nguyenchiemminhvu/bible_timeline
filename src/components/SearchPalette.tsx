'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  BookMarked,
  ChevronRight,
  Filter,
  History,
  LoaderCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BookMeta, Era, TimelineEvent, VerseResult } from '@/lib/types';
import {
  searchBooksLocally,
  searchEventsLocally,
  type YearQuery,
} from '@/lib/filters';
import { fold, formatEventYear, highlightRanges, shortRefs } from '@/lib/format';
import { makeBooksById } from '@/lib/filters';
import { formatNumber, interpolate, useMeta } from '@/lib/i18n';
import type { UiStrings } from '@/lib/types';
import { eraStyle } from './Ornaments';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
  events: TimelineEvent[];
  books: BookMeta[];
  eras: Era[];
  onPickEvent: (ev: TimelineEvent) => void;
  onPickBook: (book: BookMeta) => void;
  onPickVerse: (b: number, c: number, v: number) => void;
  onFilterTimeline: (q: string) => void;
}

type PaletteItem =
  | { kind: 'event'; id: string; ev: TimelineEvent }
  | { kind: 'book'; id: string; book: BookMeta }
  | { kind: 'filter'; id: string; q: string }
  | { kind: 'verse'; id: string; verse: VerseResult };

interface VerseState {
  status: 'idle' | 'loading' | 'done' | 'error';
  results: VerseResult[];
  total: number;
}

function HighlightedText({ text, tokens }: { text: string; tokens: string[] }) {
  const ranges = useMemo(() => highlightRanges(text, tokens), [text, tokens]);
  if (!ranges.length) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let pos = 0;
  ranges.forEach((r, i) => {
    if (r.start > pos) out.push(text.slice(pos, r.start));
    out.push(<mark key={i}>{text.slice(r.start, r.end)}</mark>);
    pos = r.end;
  });
  if (pos < text.length) out.push(text.slice(pos));
  return <>{out}</>;
}

function yearGroupHint(yq: YearQuery | null, ui: UiStrings): string | null {
  if (!yq) return null;
  if (yq.sign === 'BC') return interpolate(ui.searchYearBC, { year: yq.abs });
  if (yq.sign === 'AD') return interpolate(ui.searchYearAD, { year: yq.abs });
  return interpolate(ui.searchYearBoth, { year: yq.abs });
}

function renderIntro(template: string, values: Record<string, string>): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const re = /\{(\w+)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(template))) {
    if (m.index > last) nodes.push(template.slice(last, m.index));
    const key = m[1];
    nodes.push(
      <strong key={`${m.index}-${key}`} className="font-semibold not-italic text-ink">
        {values[key] ?? m[0]}
      </strong>,
    );
    last = m.index + m[0].length;
  }
  if (last < template.length) nodes.push(template.slice(last));
  return nodes;
}

export default function SearchPalette({
  open,
  onClose,
  events,
  books,
  eras,
  onPickEvent,
  onPickBook,
  onPickVerse,
  onFilterTimeline,
}: SearchPaletteProps) {
  const meta = useMeta();
  const ui = meta.ui;
  const locale = meta.numberLocale;
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [verse, setVerse] = useState<VerseState>({ status: 'idle', results: [], total: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const booksById = useMemo(() => makeBooksById(books), [books]);

  // Reset when opened
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    setVerse({ status: 'idle', results: [], total: 0 });
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  // Escape anywhere closes
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const trimmed = query.trim();
  const tokens = useMemo(() => fold(trimmed).split(/\s+/).filter(Boolean), [trimmed]);

  const { hits: eventHits, yearQuery } = useMemo(
    () => searchEventsLocally(query, events, books, eras, ui, 6),
    [query, events, books, eras, ui],
  );
  const bookHits = useMemo(() => searchBooksLocally(query, books, 3), [query, books]);

  // Debounced server full-text search
  useEffect(() => {
    if (!open) return;
    if (trimmed.length < 2) {
      setVerse({ status: 'idle', results: [], total: 0 });
      return;
    }
    const ctrl = new AbortController();
    setVerse((prev) => ({ status: 'loading', results: prev.results.length ? prev.results : [], total: prev.total }));
    const t = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}&t=${encodeURIComponent(meta.id)}`, {
        signal: ctrl.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json() as Promise<{ total: number; results: VerseResult[] }>;
        })
        .then((data) => {
          setVerse({ status: 'done', results: data.results ?? [], total: data.total ?? 0 });
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === 'AbortError') return;
          setVerse({ status: 'error', results: [], total: 0 });
        });
    }, 230);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [trimmed, open, meta.id]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  /* ---------------- build groups + flat index ---------------- */
  const showFilter = trimmed.length >= 1;
  const verseTokens = tokens.filter((t) => t.length >= 2);

  const groups: {
    key: string;
    label: string;
    hint?: string | null;
    icon: React.ReactNode;
    items: PaletteItem[];
  }[] = [];
  if (trimmed) {
    const eventItems: PaletteItem[] = eventHits.map((h) => ({ kind: 'event', id: `ev:${h.ev.id}`, ev: h.ev }));
    if (eventItems.length) {
      groups.push({
        key: 'events',
        label: ui.searchGroupEvents,
        hint: yearGroupHint(yearQuery, ui),
        icon: <Sparkles size={12} />,
        items: eventItems,
      });
    }
    const bookItems: PaletteItem[] = bookHits.map((b) => ({ kind: 'book', id: `book:${b.id}`, book: b }));
    if (bookItems.length) {
      groups.push({
        key: 'books',
        label: ui.searchGroupBooks,
        icon: <BookMarked size={12} />,
        items: bookItems,
      });
    }
    if (showFilter) {
      groups.push({
        key: 'filter',
        label: ui.searchGroupActions,
        icon: <Filter size={12} />,
        items: [{ kind: 'filter', id: 'filter', q: trimmed }],
      });
    }
    if (trimmed.length >= 2) {
      const verseItems: PaletteItem[] = verse.results.slice(0, 32).map((v) => ({
        kind: 'verse',
        id: `v:${v.b}:${v.c}:${v.v}`,
        verse: v,
      }));
      groups.push({
        key: 'verses',
        label: ui.searchGroupVerses,
        hint:
          verse.status === 'done'
            ? interpolate(ui.countVerses, { count: formatNumber(verse.total, locale) })
            : verse.status === 'loading'
              ? ui.searchSearchingHint
              : null,
        icon: <Search size={12} />,
        items: verseItems,
      });
    }
  }
  const flat: PaletteItem[] = groups.flatMap((g) => g.items);
  const safeActive = flat.length ? Math.min(activeIndex, flat.length - 1) : -1;

  useEffect(() => {
    if (safeActive < 0) return;
    itemRefs.current[safeActive]?.scrollIntoView({ block: 'nearest' });
  }, [safeActive]);

  const selectItem = (item: PaletteItem) => {
    if (item.kind === 'event') {
      onPickEvent(item.ev);
    } else if (item.kind === 'book') {
      onPickBook(item.book);
    } else if (item.kind === 'filter') {
      onFilterTimeline(item.q);
    } else {
      onPickVerse(item.verse.b, item.verse.c, item.verse.v);
    }
    onClose();
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flat.length) setActiveIndex((i) => Math.min(Math.min(i, flat.length - 1) + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(Math.min(i, flat.length - 1) - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = flat[safeActive];
      if (item) selectItem(item);
    }
  };

  itemRefs.current = [];
  let cursor = 0;
  const hasAnyLocal = groups.some((g) => g.key !== 'verses' && g.items.length > 0);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="palette-root"
          className="fixed inset-0 z-[80] flex items-start justify-center px-3 pt-[8vh] sm:pt-[10vh]"
          role="dialog"
          aria-modal="true"
          aria-label={ui.searchScripture}
        >
          <motion.div
            className="reader-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.22 } }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            onClick={onClose}
          />
          <motion.div
            className="palette-panel"
            initial={{ opacity: 0, y: -14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: EASE } }}
            exit={{ opacity: 0, y: -10, scale: 0.985, transition: { duration: 0.18, ease: 'easeIn' } }}
          >
            <div className="flex items-center gap-3 border-b border-line px-4 sm:px-5">
              <Search size={18} strokeWidth={2.2} className="shrink-0 text-gold-bright" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKeyDown}
                placeholder={ui.searchPlaceholder}
                className="palette-input"
                aria-label={ui.searchInputAria}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
              />
              {query ? (
                <button
                  type="button"
                  className="icon-btn !h-7 !w-7 shrink-0"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label={ui.searchClearAria}
                >
                  <X size={13} strokeWidth={2.2} />
                </button>
              ) : (
                <span className="hidden shrink-0 sm:inline-flex">
                  <kbd className="kbd">Esc</kbd>
                </span>
              )}
            </div>

            <div className="palette-list">
              {!trimmed ? (
                <div className="px-2 py-3 sm:px-3">
                  <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                    <History size={12} />
                    {ui.searchSuggestionsTitle}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {meta.searchSuggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="btn-soft"
                        onClick={() => {
                          setQuery(s);
                          inputRef.current?.focus();
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 rounded-xl border border-line-soft bg-surface-2/50 p-4">
                    <p className="font-serif text-[14px] italic leading-relaxed text-ink-soft">
                      {renderIntro(ui.searchIntro, {
                        events: interpolate(ui.countEvents, {
                          count: formatNumber(meta.stats.events, locale),
                        }),
                        verses: interpolate(ui.searchIntroVerses, {
                          count: formatNumber(meta.stats.verses, locale),
                        }),
                      })}
                    </p>
                    <ul className="mt-3 grid gap-1.5 text-[12px] text-ink-soft sm:grid-cols-2">
                      <li>
                        <span className="font-semibold text-gold-bright">{ui.searchTipYearLabel}</span>{' '}
                        {ui.searchTipYearText}
                      </li>
                      <li>
                        <span className="font-semibold text-gold-bright">{ui.searchTipBookLabel}</span>{' '}
                        {ui.searchTipBookText}
                      </li>
                      <li>
                        <span className="font-semibold text-gold-bright">{ui.searchTipPersonLabel}</span>{' '}
                        {ui.searchTipPersonText}
                      </li>
                      <li>
                        <span className="font-semibold text-gold-bright">{ui.searchTipPhraseLabel}</span>{' '}
                        {ui.searchTipPhraseText}
                      </li>
                    </ul>
                  </div>
                </div>
              ) : (
                <>
                  {groups.map((group) => (
                    <div key={group.key}>
                      <div className="palette-group-label">
                        {group.icon}
                        <span>{group.label}</span>
                        {group.hint && (
                          <span className="ml-auto normal-case tracking-normal text-gold-bright">{group.hint}</span>
                        )}
                      </div>

                      {group.key === 'verses' && verse.status === 'loading' && group.items.length === 0 && (
                        <div className="flex items-center gap-2.5 px-3 py-3 text-[12.5px] text-ink-faint">
                          <LoaderCircle size={15} className="animate-spin text-gold-bright" />
                          {interpolate(ui.searchLoadingText, {
                            verses: formatNumber(meta.stats.verses, locale),
                          })}
                        </div>
                      )}
                      {group.key === 'verses' && verse.status === 'error' && (
                        <div className="px-3 py-3 text-[12.5px] text-wine">{ui.searchLoadError}</div>
                      )}
                      {group.key === 'verses' && trimmed.length < 2 && (
                        <div className="px-3 py-2 text-[12.5px] text-ink-faint">
                          {ui.searchNeedMoreVerse}
                        </div>
                      )}

                      {group.items.map((item, j) => {
                        const absIdx = cursor + j;
                        const active = absIdx === safeActive;
                        if (item.kind === 'event') {
                          const ev = item.ev;
                          return (
                            <button
                              key={item.id}
                              ref={(el) => {
                                itemRefs.current[absIdx] = el;
                              }}
                              type="button"
                              className="palette-item"
                              data-active={active}
                              onMouseEnter={() => setActiveIndex(absIdx)}
                              onClick={() => selectItem(item)}
                              style={eraStyle(ev.era)}
                            >
                              <span className="palette-icon">
                                <span className="era-dot" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="palette-item-title block">{ev.title}</span>
                                <span className="palette-item-sub mt-0.5 block">
                                  {formatEventYear(ev, ui)} · {shortRefs(ev, booksById, ui)}
                                </span>
                              </span>
                              <ChevronRight size={15} className="mt-1.5 shrink-0 text-ink-faint" />
                            </button>
                          );
                        }
                        if (item.kind === 'book') {
                          const b = item.book;
                          return (
                            <button
                              key={item.id}
                              ref={(el) => {
                                itemRefs.current[absIdx] = el;
                              }}
                              type="button"
                              className="palette-item"
                              data-active={active}
                              onMouseEnter={() => setActiveIndex(absIdx)}
                              onClick={() => selectItem(item)}
                            >
                              <span className="palette-icon">
                                <BookMarked size={15} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="palette-item-title block">{b.name}</span>
                                <span className="palette-item-sub mt-0.5 block">
                                  {interpolate(ui.searchBookSub, {
                                    testament: b.testament === 'OT' ? ui.testamentOTLong : ui.testamentNTLong,
                                    chapters: formatNumber(b.chapters, locale),
                                    verses: formatNumber(b.verses, locale),
                                  })}
                                </span>
                              </span>
                              <ChevronRight size={15} className="mt-1.5 shrink-0 text-ink-faint" />
                            </button>
                          );
                        }
                        if (item.kind === 'filter') {
                          return (
                            <button
                              key={item.id}
                              ref={(el) => {
                                itemRefs.current[absIdx] = el;
                              }}
                              type="button"
                              className="palette-item"
                              data-active={active}
                              onMouseEnter={() => setActiveIndex(absIdx)}
                              onClick={() => selectItem(item)}
                            >
                              <span className="palette-icon">
                                <Filter size={15} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="palette-item-title block">
                                  {interpolate(ui.searchFilterTitle, { query: item.q })}
                                </span>
                                <span className="palette-item-sub mt-0.5 block">{ui.searchFilterSub}</span>
                              </span>
                              <ChevronRight size={15} className="mt-1.5 shrink-0 text-ink-faint" />
                            </button>
                          );
                        }
                        const v = item.verse;
                        const bm = booksById.get(v.b);
                        return (
                          <button
                            key={item.id}
                            ref={(el) => {
                              itemRefs.current[absIdx] = el;
                            }}
                            type="button"
                            className="palette-item"
                            data-active={active}
                            onMouseEnter={() => setActiveIndex(absIdx)}
                            onClick={() => selectItem(item)}
                          >
                            <span className="palette-icon">
                              <span className="font-display text-[13px] font-bold leading-none">
                                {v.c}:{v.v}
                              </span>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[11.5px] font-semibold text-gold-bright">
                                {bm?.name ?? interpolate(ui.bookFallback, { n: v.b })} {v.c}:{v.v}
                              </span>
                              <span className="palette-verse-text mt-0.5">
                                <HighlightedText text={v.text} tokens={verseTokens} />
                              </span>
                            </span>
                          </button>
                        );
                      })}

                      {group.key === 'verses' &&
                        verse.status === 'done' &&
                        verse.total > group.items.length &&
                        group.items.length > 0 && (
                          <p className="px-3 pb-1 pt-2 text-[11.5px] text-ink-faint">
                            {interpolate(ui.searchShowing, {
                              shown: formatNumber(group.items.length, locale),
                              total: formatNumber(verse.total, locale),
                            })}
                          </p>
                        )}
                    </div>
                  ))}

                  {hasAnyLocal === false &&
                    (verse.status === 'done' || verse.status === 'error') &&
                    groups.find((g) => g.key === 'verses')?.items.length === 0 && (
                      <div className="px-4 py-8 text-center">
                        <p className="font-display text-2xl font-semibold text-ink">{ui.searchNoResults}</p>
                        <p className="mx-auto mt-1.5 max-w-sm font-serif text-[13.5px] italic leading-relaxed text-ink-soft">
                          {interpolate(ui.searchNoResultsText, { query: trimmed })}
                        </p>
                      </div>
                    )}
                  {trimmed.length === 1 && hasAnyLocal === false && (
                    <p className="px-4 py-6 text-center font-serif text-[13.5px] italic text-ink-faint">
                      {ui.searchNeedMore}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="palette-footer">
              <span className="hidden items-center gap-1.5 sm:flex">
                <kbd className="kbd">↑</kbd>
                <kbd className="kbd">↓</kbd>
                {ui.searchKeyNav}
              </span>
              <span className="hidden items-center gap-1.5 sm:flex">
                <kbd className="kbd">↵</kbd>
                {ui.searchKeyOpen}
              </span>
              <span className="ml-auto flex items-center gap-1.5">
                <span>
                  {interpolate(ui.searchFooter, {
                    translationName: meta.translationName,
                    events: formatNumber(meta.stats.events, locale),
                  })}
                </span>
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
