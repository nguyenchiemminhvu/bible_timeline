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

const SUGGESTIONS = ['Phao-lô', 'Sáng-thế Ký', '586 TCN', '30 SCN', 'Ba-by-lôn', 'Giăng Báp-tít', 'Thi-thiên'];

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

function yearGroupHint(yq: YearQuery | null): string | null {
  if (!yq) return null;
  if (yq.sign === 'BC') return `Năm ${yq.abs} TCN`;
  if (yq.sign === 'AD') return `Năm ${yq.abs} SCN`;
  return `Năm ${yq.abs} TCN / SCN`;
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
    () => searchEventsLocally(query, events, books, eras, 6),
    [query, events, books, eras],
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
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: ctrl.signal })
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
  }, [trimmed, open]);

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
        label: 'Sự kiện & thời gian',
        hint: yearGroupHint(yearQuery),
        icon: <Sparkles size={12} />,
        items: eventItems,
      });
    }
    const bookItems: PaletteItem[] = bookHits.map((b) => ({ kind: 'book', id: `book:${b.id}`, book: b }));
    if (bookItems.length) {
      groups.push({
        key: 'books',
        label: 'Sách Kinh Thánh',
        icon: <BookMarked size={12} />,
        items: bookItems,
      });
    }
    if (showFilter) {
      groups.push({
        key: 'filter',
        label: 'Hành động',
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
        label: 'Toàn văn Kinh Thánh',
        hint:
          verse.status === 'done'
            ? `${verse.total.toLocaleString('vi-VN')} câu`
            : verse.status === 'loading'
              ? 'đang tra cứu…'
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
          aria-label="Tìm kiếm Kinh Thánh"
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
                placeholder="Tìm sự kiện, sách, nhân vật, câu Kinh Thánh…"
                className="palette-input"
                aria-label="Từ khóa tìm kiếm"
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
                  aria-label="Xóa từ khóa"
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
                    Gợi ý tìm kiếm
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {SUGGESTIONS.map((s) => (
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
                      Gõ từ khóa bất kỳ để tìm đồng thời trong <strong className="font-semibold not-italic text-ink">584 sự kiện</strong> của
                      niên biểu và <strong className="font-semibold not-italic text-ink">toàn bộ 31.102 câu</strong> Kinh Thánh — không phân
                      biệt dấu tiếng Việt.
                    </p>
                    <ul className="mt-3 grid gap-1.5 text-[12px] text-ink-soft sm:grid-cols-2">
                      <li>
                        <span className="font-semibold text-gold-bright">Năm:</span> 586 TCN, 30 SCN, 1445 TCN…
                      </li>
                      <li>
                        <span className="font-semibold text-gold-bright">Sách:</span> Sáng-thế Ký, Thi-thiên, Công-vụ…
                      </li>
                      <li>
                        <span className="font-semibold text-gold-bright">Nhân vật:</span> Phao-lô, Môi-se, Đa-vít…
                      </li>
                      <li>
                        <span className="font-semibold text-gold-bright">Cụm từ:</span> “sự sáng”, “nước hằng sống”…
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
                          Đang tra cứu trong 31.102 câu Kinh Thánh…
                        </div>
                      )}
                      {group.key === 'verses' && verse.status === 'error' && (
                        <div className="px-3 py-3 text-[12.5px] text-wine">
                          Không thể tra cứu toàn văn lúc này. Vui lòng thử lại.
                        </div>
                      )}
                      {group.key === 'verses' && trimmed.length < 2 && (
                        <div className="px-3 py-2 text-[12.5px] text-ink-faint">
                          Nhập thêm ký tự để tìm trong toàn bộ Kinh Thánh.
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
                                  {formatEventYear(ev)} · {shortRefs(ev, booksById)}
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
                                  {b.testament === 'OT' ? 'Cựu Ước' : 'Tân Ước'} · {b.chapters} chương ·{' '}
                                  {b.verses.toLocaleString('vi-VN')} câu — lọc dòng thời gian theo sách này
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
                                  Lọc dòng thời gian theo “{item.q}”
                                </span>
                                <span className="palette-item-sub mt-0.5 block">
                                  Hiển thị mọi sự kiện khớp từ khóa trên dòng thời gian
                                </span>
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
                                {bm?.name ?? `Sách ${v.b}`} {v.c}:{v.v}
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
                            Đang hiển thị {group.items.length} / {verse.total.toLocaleString('vi-VN')} câu — gõ thêm
                            để thu hẹp kết quả.
                          </p>
                        )}
                    </div>
                  ))}

                  {hasAnyLocal === false &&
                    (verse.status === 'done' || verse.status === 'error') &&
                    groups.find((g) => g.key === 'verses')?.items.length === 0 && (
                      <div className="px-4 py-8 text-center">
                        <p className="font-display text-2xl font-semibold text-ink">Không tìm thấy kết quả</p>
                        <p className="mx-auto mt-1.5 max-w-sm font-serif text-[13.5px] italic leading-relaxed text-ink-soft">
                          Không có sự kiện, sách hay câu Kinh Thánh nào khớp với “{trimmed}”. Hãy thử từ khóa ngắn
                          hơn hoặc không dấu.
                        </p>
                      </div>
                    )}
                  {trimmed.length === 1 && hasAnyLocal === false && (
                    <p className="px-4 py-6 text-center font-serif text-[13.5px] italic text-ink-faint">
                      Nhập thêm ký tự để tìm kiếm…
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="palette-footer">
              <span className="hidden items-center gap-1.5 sm:flex">
                <kbd className="kbd">↑</kbd>
                <kbd className="kbd">↓</kbd>
                chọn
              </span>
              <span className="hidden items-center gap-1.5 sm:flex">
                <kbd className="kbd">↵</kbd>
                mở
              </span>
              <span className="ml-auto flex items-center gap-1.5">
                <span>Bản Truyền thống 1926</span>
                <span>·</span>
                <span>584 sự kiện</span>
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
