'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BookData, BookMeta, Era, ReaderChapterRef, ReaderState, TimelineEvent } from '@/lib/types';
import { loadBook } from '@/lib/bible-client';
import {
  buildChapterRefs,
  eventsForChapter,
  makeBooksById,
  makeErasById,
  overlappingEvents,
} from '@/lib/filters';
import { formatEventYear, formatYearNumber, fullRef, shortRefs } from '@/lib/format';
import { eraStyle, Flourish } from './Ornaments';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface ReaderOverlayProps {
  reader: ReaderState | null;
  events: TimelineEvent[];
  books: BookMeta[];
  eras: Era[];
  onClose: () => void;
  onSelectEvent: (ev: TimelineEvent) => void;
  onSelectVerse: (book: number, chapter: number, verse?: number) => void;
}

/* ---------------- book loader ---------------- */
interface BookState {
  id: number;
  data: BookData | null;
  error: boolean;
}

function useBook(bookId: number | null, retryKey: number): BookState {
  const [state, setState] = useState<BookState>({ id: -1, data: null, error: false });
  useEffect(() => {
    if (bookId === null) return;
    let alive = true;
    setState((prev) => (prev.id === bookId && prev.data ? prev : { id: bookId, data: null, error: false }));
    loadBook(bookId)
      .then((data) => {
        if (alive) setState({ id: bookId, data, error: false });
      })
      .catch(() => {
        if (alive) setState({ id: bookId, data: null, error: true });
      });
    return () => {
      alive = false;
    };
  }, [bookId, retryKey]);
  return state;
}

function VersesSkeleton() {
  return (
    <div className="space-y-3.5 py-4" role="status" aria-label="Đang tải đoạn Kinh Thánh">
      <div className="reader-skeleton h-7 w-2/5" />
      <div className="reader-skeleton mt-5 h-4 w-full" />
      <div className="reader-skeleton h-4 w-[94%]" />
      <div className="reader-skeleton h-4 w-[97%]" />
      <div className="reader-skeleton h-4 w-[88%]" />
      <div className="reader-skeleton h-4 w-full" />
      <div className="reader-skeleton h-4 w-[91%]" />
      <div className="reader-skeleton h-4 w-[72%]" />
      <span className="sr-only">Đang tải…</span>
    </div>
  );
}

function Ornament({ children }: { children?: React.ReactNode }) {
  return (
    <div className="reader-ornament my-5 text-[11px] leading-none">
      <span className="shrink-0">{children ?? '✦'}</span>
    </div>
  );
}

function RelatedCard({
  ev,
  booksById,
  erasById,
  current,
  onSelect,
}: {
  ev: TimelineEvent;
  booksById: Map<number, BookMeta>;
  erasById: Map<string, Era>;
  current?: boolean;
  onSelect: (ev: TimelineEvent) => void;
}) {
  return (
    <button
      type="button"
      className="related-card"
      data-current={current ? 'true' : 'false'}
      style={eraStyle(ev.era)}
      onClick={() => onSelect(ev)}
      title={ev.title}
    >
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[color:var(--era-color)]">
        <span className="era-dot !h-[6px] !w-[6px]" />
        {erasById.get(ev.era)?.num} · {formatEventYear(ev)}
      </span>
      <span className="related-title mt-1.5 block">{ev.title}</span>
      <span className="mt-2 block truncate text-[11px] text-ink-faint">{shortRefs(ev, booksById)}</span>
    </button>
  );
}

/* ---------------- modal ---------------- */
interface ReaderModalProps extends Omit<ReaderOverlayProps, 'reader'> {
  reader: ReaderState;
}

function ReaderModal({
  reader,
  events,
  books,
  eras,
  onClose,
  onSelectEvent,
  onSelectVerse,
}: ReaderModalProps) {
  const booksById = useMemo(() => makeBooksById(books), [books]);
  const erasById = useMemo(() => makeErasById(eras), [eras]);
  const eventsById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const isEvent = reader.mode === 'event';
  const verseReader = reader.mode === 'verse' ? reader : null;
  const ev = reader.mode === 'event' ? eventsById.get(reader.eventId) ?? null : null;

  const activeRefs: ReaderChapterRef[] = useMemo(() => {
    if (ev) return buildChapterRefs(ev);
    if (reader.mode === 'verse') return [{ b: reader.book, c: reader.chapter }];
    return [];
  }, [ev, reader]);

  const [activeIdx, setActiveIdx] = useState(0);
  const safeIdx = Math.max(0, Math.min(activeIdx, activeRefs.length - 1));
  const activeRef = activeRefs[safeIdx];
  const activeBookId = activeRef?.b ?? null;
  const activeChapter = activeRef?.c ?? null;

  const [retryKey, setRetryKey] = useState(0);
  const bookState = useBook(activeBookId, retryKey);
  const book = bookState.id === activeBookId ? bookState.data : null;
  const chapterData = book && activeChapter !== null ? book.chapters.find((ch) => ch.c === activeChapter) : null;
  const visibleVerses = chapterData?.v.filter(([num]) => {
    if (!activeRef?.ranges?.length) return true;
    return activeRef.ranges.some((range) => num >= range.start && num <= range.end);
  });

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const versesRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const prefersReducedRef = useRef(false);
  const [settledHit, setSettledHit] = useState<number | null>(null);

  useEffect(() => {
    prefersReducedRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const hitVerse = reader.mode === 'verse' ? reader.verse ?? null : null;
  const readerKey = reader.mode === 'event' ? `ev:${reader.eventId}:${reader.nonce}` : `v:${reader.book}:${reader.chapter}:${reader.nonce}`;
  const resetKey = reader.mode === 'event' ? `ev:${reader.eventId}` : `v:${reader.book}:${reader.chapter}`;

  // Reset chapter + scroll when the reader target changes
  useEffect(() => {
    setActiveIdx(0);
    setSettledHit(null);
    const el = scrollRef.current;
    if (el) el.scrollTop = 0;
    closeRef.current?.focus({ preventScroll: true });
  }, [resetKey]);

  // Focus close button on first mount
  useEffect(() => {
    const t = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(t);
  }, []);

  // Scroll to highlighted verse once the chapter is rendered
  useEffect(() => {
    if (hitVerse === null || !chapterData) return;
    const t = window.setTimeout(() => {
      const root = scrollRef.current;
      if (!root) return;
      const target = root.querySelector(`[data-verse="${hitVerse}"]`) as HTMLElement | null;
      if (target) {
        target.scrollIntoView({ block: 'center', behavior: prefersReducedRef.current ? 'auto' : 'smooth' });
      }
    }, 480);
    return () => window.clearTimeout(t);
  }, [hitVerse, chapterData]);

  // Remove the gold wash after a few seconds
  useEffect(() => {
    if (hitVerse === null) return;
    const t = window.setTimeout(() => setSettledHit(hitVerse), 3200);
    return () => window.clearTimeout(t);
  }, [hitVerse, resetKey]);

  // Keyboard: Escape closes, ArrowLeft/Right navigate events
  const idxInEvents = ev ? events.findIndex((e) => e.id === ev.id) : -1;
  const prevEv = idxInEvents > 0 ? events[idxInEvents - 1] : null;
  const nextEv = idxInEvents >= 0 && idxInEvents < events.length - 1 ? events[idxInEvents + 1] : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === 'ArrowLeft' && prevEv) {
          e.preventDefault();
          onSelectEvent(prevEv);
        } else if (e.key === 'ArrowRight' && nextEv) {
          e.preventDefault();
          onSelectEvent(nextEv);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onSelectEvent, prevEv, nextEv]);

  const selectChapterIdx = useCallback(
    (idx: number) => {
      setActiveIdx(idx);
      setSettledHit(null);
      window.setTimeout(() => {
        versesRef.current?.scrollIntoView({
          behavior: prefersReducedRef.current ? 'auto' : 'smooth',
          block: 'start',
        });
      }, 40);
    },
    [],
  );

  /* ----- derived header data ----- */
  const era = ev ? erasById.get(ev.era) : undefined;
  const bookMeta = activeBookId !== null ? booksById.get(activeBookId) : undefined;
  const singleBook = new Set(activeRefs.map((r) => r.b)).size === 1;
  const manyChapters = activeRefs.length > 8;
  const related = useMemo(() => {
    if (ev) return overlappingEvents(events, ev, 12).filter((r) => r.id !== ev.id);
    if (reader.mode === 'verse') return eventsForChapter(events, reader.book, reader.chapter).slice(0, 14);
    return [];
  }, [ev, events, reader]);

  const spanYears = ev && ev.year !== null && ev.endYear !== null && ev.endYear > ev.year ? Math.trunc(ev.endYear - ev.year) : 0;

  const title = ev ? ev.title : `${bookMeta?.name ?? 'Kinh Thánh'} ${reader.mode === 'verse' ? reader.chapter : ''}`.trim();
  const kicker = ev && era ? `Thời kỳ ${era.num} · ${era.name}` : 'Tra cứu Kinh Thánh · Bản Truyền thống 1926';
  const wrapperStyle = ev ? eraStyle(ev.era) : ({ '--era-color': 'var(--gold)' } as React.CSSProperties);

  /* ----- chapter selector options ----- */
  const verseMode = reader.mode === 'verse';
  const verseOpts = useMemo(() => {
    if (!verseMode) return [];
    const meta = booksById.get(reader.book);
    const max = meta?.chapters ?? 1;
    return Array.from({ length: max }, (_, i) => ({ value: i + 1, label: `Chương ${i + 1}` }));
  }, [verseMode, booksById, reader]);

  const hitCls = (n: number) => {
    if (hitVerse !== n) return 'verse';
    return settledHit === n ? 'verse verse-hit verse-hit-settled' : 'verse verse-hit';
  };

  return (
    <motion.div
      className="fixed inset-0 z-[70]"
      initial={{ opacity: 1 }}
      exit={{ opacity: 1 }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <motion.div
        className="reader-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.28 } }}
        exit={{ opacity: 0, transition: { duration: 0.25, delay: 0.12 } }}
        onClick={onClose}
      />
      <div className="pointer-events-none absolute inset-0 flex items-start justify-center overflow-hidden sm:px-4">
        <motion.div
          className="reader-shell pointer-events-auto"
          style={wrapperStyle}
          initial={{ opacity: 0, y: 20, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.42, ease: EASE } }}
          exit={{ opacity: 0, y: 16, scale: 0.985, transition: { duration: 0.26, ease: 'easeIn' } }}
        >
          {/* top rod */}
          <motion.div
            className="scroll-rod"
            initial={{ scaleX: 0.45, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1, transition: { delay: 0.06, duration: 0.5, ease: EASE } }}
            exit={{ scaleX: 0.5, opacity: 0, transition: { duration: 0.2 } }}
          />

          {/* unrolling sheet */}
          <motion.div
            className="reader-sheet"
            initial={{ clipPath: 'inset(0% 0% 100% 0%)' }}
            animate={{ clipPath: 'inset(0% 0% 0% 0%)', transition: { duration: 0.62, ease: EASE } }}
            exit={{ clipPath: 'inset(0% 0% 100% 0%)', transition: { duration: 0.34, ease: [0.45, 0, 0.9, 0.6] } }}
          >
            <div className="reader-sheet-edge" aria-hidden="true" />
            <motion.div
              ref={scrollRef}
              className="reader-scroll relative z-[3] h-full overflow-y-auto"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.24, duration: 0.42, ease: EASE } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              {/* sticky top bar */}
              <div className="reader-topbar">
                <button
                  ref={closeRef}
                  type="button"
                  className="btn-soft !h-8 shrink-0 !gap-1.5"
                  onClick={onClose}
                  aria-label="Đóng cuộn sách, trở về dòng thời gian"
                >
                  <X size={14} strokeWidth={2.2} />
                  <span className="hidden sm:inline">Dòng thời gian</span>
                  <span className="sm:hidden">Đóng</span>
                </button>
                <span className="mx-2 min-w-0 flex-1 truncate text-center font-display text-[15px] font-semibold text-ink-soft">
                  {title}
                </span>
                {isEvent ? (
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      className="btn-soft !h-8 !w-8 !p-0"
                      disabled={!prevEv}
                      onClick={() => prevEv && onSelectEvent(prevEv)}
                      aria-label="Sự kiện trước"
                      title={prevEv ? `Trước: ${prevEv.title}` : 'Đã ở sự kiện đầu tiên'}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="hidden w-14 text-center text-[11px] font-semibold tabular-nums text-ink-faint lg:inline">
                      {idxInEvents + 1}/{events.length}
                    </span>
                    <button
                      type="button"
                      className="btn-soft !h-8 !w-8 !p-0"
                      disabled={!nextEv}
                      onClick={() => nextEv && onSelectEvent(nextEv)}
                      aria-label="Sự kiện kế tiếp"
                      title={nextEv ? `Tiếp: ${nextEv.title}` : 'Đã ở sự kiện cuối cùng'}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </span>
                ) : (
                  <span className="hidden shrink-0 items-center gap-1 text-[11px] font-medium text-ink-faint sm:flex">
                    <BookOpen size={12} />
                    {booksById.get(reader.book)?.name ?? ''} · {reader.chapter}
                  </span>
                )}
              </div>

              {/* body */}
              <div className="reader-body">
                <motion.div
                  key={readerKey}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.34, ease: EASE } }}
                >
                  <header className="flex flex-col items-center gap-2.5 text-center">
                    <Flourish width={162} className="text-gold" />
                    <div className="reader-kicker flex items-center gap-2">
                      <span className="era-dot" />
                      {kicker}
                    </div>
                    <h2 className="reader-title">{title}</h2>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {ev ? (
                        <>
                          <span className="reader-yearplate">
                            <CalendarDays size={13} strokeWidth={2} />
                            {formatEventYear(ev)}
                          </span>
                          {spanYears > 0 && (
                            <span className="reader-refpill">
                              <Clock size={12} />
                              Kéo dài {spanYears} năm
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="reader-yearplate">
                          <BookOpen size={13} strokeWidth={2} />
                          {chapterData ? `${chapterData.v.length} câu` : 'Đang tải…'}
                        </span>
                      )}
                    </div>
                    {ev && (
                      <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                        {ev.refs.map((r) => (
                          <span key={r.b} className="reader-refpill">
                            <BookOpen size={11} strokeWidth={2} className="text-[color:var(--era-color)]" />
                            {fullRef(r, booksById)}
                          </span>
                        ))}
                      </div>
                    )}
                  </header>

                  {/* chapter navigation */}
                  {ev ? (
                    activeRefs.length > 0 && (
                      <div className="mt-5 rounded-xl border border-line bg-surface-2/55 px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                            Phân đoạn
                          </span>
                          {manyChapters ? (
                            <div className="flex flex-1 items-center justify-center gap-2">
                              <button
                                type="button"
                                className="btn-soft !h-8 !w-8 !p-0"
                                disabled={safeIdx === 0}
                                onClick={() => selectChapterIdx(safeIdx - 1)}
                                aria-label="Chương trước trong sự kiện"
                              >
                                <ChevronLeft size={15} />
                              </button>
                              <div className="relative flex items-center">
                                <select
                                  className="chapter-select !h-9 !text-[16px]"
                                  value={safeIdx}
                                  onChange={(e) => selectChapterIdx(Number(e.target.value))}
                                  aria-label="Chọn chương"
                                >
                                  {activeRefs.map((r, i) => (
                                    <option key={`${r.b}:${r.c}`} value={i}>
                                      {singleBook
                                        ? `Chương ${r.c}`
                                        : `${booksById.get(r.b)?.short ?? ''} ${r.c}`}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown size={15} className="pointer-events-none absolute right-3 text-ink-faint" />
                              </div>
                              <button
                                type="button"
                                className="btn-soft !h-8 !w-8 !p-0"
                                disabled={safeIdx >= activeRefs.length - 1}
                                onClick={() => selectChapterIdx(safeIdx + 1)}
                                aria-label="Chương kế tiếp trong sự kiện"
                              >
                                <ChevronRight size={15} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-1 flex-wrap items-center gap-1.5">
                              {activeRefs.map((r, i) => (
                                <button
                                  key={`${r.b}:${r.c}`}
                                  type="button"
                                  className="chapter-chip"
                                  data-active={i === safeIdx}
                                  onClick={() => selectChapterIdx(i)}
                                  title={`${booksById.get(r.b)?.name ?? ''} ${r.c}`}
                                  aria-label={`Mở ${booksById.get(r.b)?.name ?? ''} chương ${r.c}`}
                                  aria-pressed={i === safeIdx}
                                >
                                  {singleBook ? r.c : `${booksById.get(r.b)?.short ?? ''} ${r.c}`}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        {singleBook && !manyChapters && activeBookId !== null && (
                          <div className="mt-1.5 text-center font-serif text-[13px] italic text-ink-soft">
                            {booksById.get(activeBookId)?.name} · {activeRefs.length} chương được nhắc trong sự kiện này
                          </div>
                        )}
                      </div>
                    )
                  ) : (
                    verseReader &&
                    bookMeta && (
                      <div className="mt-5 rounded-xl border border-line bg-surface-2/55 px-3 py-2.5">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            className="btn-soft !h-8 !w-8 !p-0"
                            disabled={verseReader.chapter <= 1}
                            onClick={() => onSelectVerse(verseReader.book, verseReader.chapter - 1)}
                            aria-label="Chương trước"
                          >
                            <ChevronLeft size={15} />
                          </button>
                          <div className="relative flex items-center">
                            <select
                              className="chapter-select !h-9 !text-[16px]"
                              value={verseReader.chapter}
                              onChange={(e) => onSelectVerse(verseReader.book, Number(e.target.value))}
                              aria-label="Chọn chương"
                            >
                              {verseOpts.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {bookMeta.name} · {o.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown size={15} className="pointer-events-none absolute right-3 text-ink-faint" />
                          </div>
                          <button
                            type="button"
                            className="btn-soft !h-8 !w-8 !p-0"
                            disabled={verseReader.chapter >= bookMeta.chapters}
                            onClick={() => onSelectVerse(verseReader.book, verseReader.chapter + 1)}
                            aria-label="Chương kế tiếp"
                          >
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </div>
                    )
                  )}

                  {/* scripture */}
                  <div ref={versesRef} className="scroll-mt-[64px]">
                    <Ornament>❦</Ornament>
                    {bookState.error && !book ? (
                      <div className="rounded-xl border border-line bg-surface-2/60 p-6 text-center">
                        <p className="font-serif text-[15px] text-ink-soft">Không thể tải đoạn Kinh Thánh lúc này.</p>
                        <button type="button" className="btn-soft mt-3" onClick={() => setRetryKey((k) => k + 1)}>
                          Thử lại
                        </button>
                      </div>
                    ) : !book || !chapterData || activeChapter === null || !bookMeta ? (
                      <VersesSkeleton />
                    ) : (
                      <>
                        <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2">
                          <h3 className="font-display text-[1.7rem] font-semibold leading-tight text-ink">
                            {book.name}{' '}
                            <span className="text-gold-bright">{activeChapter}</span>
                          </h3>
                          <span className="shrink-0 text-[11px] font-medium tabular-nums text-ink-faint">
                            {visibleVerses?.length ?? 0} câu
                          </span>
                        </div>
                        <p className="verse-text">
                          {visibleVerses?.map(([num, text], i) => {
                            const cls = hitCls(num);
                            if (i === 0) {
                              const chars = Array.from(text);
                              const first = chars[0] ?? '';
                              // Only drop-cap a leading letter/number. Verses that
                              // start with punctuation (e.g. "(...") render normally
                              // so the verse number and text stay intact.
                              if (!/[\p{L}\p{N}]/u.test(first)) {
                                return (
                                  <span key={num} data-verse={num} className={cls}>
                                    <span className="verse-num">{num}</span>
                                    {text}{' '}
                                  </span>
                                );
                              }
                              const rest = chars.slice(1).join('');
                              return (
                                <span key={num} data-verse={num} className={cls}>
                                  <span className="dropcap-float">{first}</span>
                                  <span className="verse-num">{num}</span>
                                  {rest}{' '}
                                </span>
                              );
                            }
                            return (
                              <span key={num} data-verse={num} className={cls}>
                                <span className="verse-num">{num}</span>
                                {text}{' '}
                              </span>
                            );
                          })}
                        </p>
                      </>
                    )}
                  </div>

                  <Ornament>✦ ❦ ✦</Ornament>

                  {/* related events */}
                  <section aria-label="Sự kiện liên quan">
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <div className="reader-kicker">{ev ? 'Cùng thời' : 'Sự kiện liên quan'}</div>
                        <h3 className="mt-0.5 font-display text-[1.65rem] font-semibold leading-tight text-ink">
                          {ev ? 'Những sự kiện chồng lấp' : 'Sự kiện trong phân đoạn này'}
                        </h3>
                      </div>
                      <span className="shrink-0 pb-1 text-[11px] tabular-nums text-ink-faint">
                        {related.length} sự kiện
                      </span>
                    </div>
                    {related.length > 0 ? (
                      <div className="no-scrollbar -mx-1 mt-3 flex gap-2.5 overflow-x-auto px-1 pb-2">
                        {related.map((r) => (
                          <RelatedCard
                            key={r.id}
                            ev={r}
                            booksById={booksById}
                            erasById={erasById}
                            current={!!ev && r.id === ev.id}
                            onSelect={onSelectEvent}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-3 font-serif text-[14px] italic text-ink-faint">
                        {ev
                          ? 'Không có sự kiện nào khác trùng thời gian với sự kiện này trong niên biểu.'
                          : 'Chưa có sự kiện nào trong niên biểu được gắn với phân đoạn này.'}
                      </p>
                    )}
                  </section>

                  {/* prev / next event */}
                  {ev && (
                    <div className="mt-9 grid grid-cols-2 gap-3 border-t border-line pt-5">
                      <button
                        type="button"
                        className="related-card !w-auto"
                        disabled={!prevEv}
                        onClick={() => prevEv && onSelectEvent(prevEv)}
                        style={prevEv ? eraStyle(prevEv.era) : undefined}
                      >
                        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                          <ArrowLeft size={12} />
                          Sự kiện trước
                        </span>
                        <span className="related-title mt-1.5 block">{prevEv ? prevEv.title : '—'}</span>
                        <span className="mt-1 block text-[11px] text-ink-faint">
                          {prevEv ? formatEventYear(prevEv) : ''}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="related-card !w-auto text-right"
                        disabled={!nextEv}
                        onClick={() => nextEv && onSelectEvent(nextEv)}
                        style={nextEv ? eraStyle(nextEv.era) : undefined}
                      >
                        <span className="flex items-center justify-end gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                          Sự kiện kế tiếp
                          <ArrowRight size={12} />
                        </span>
                        <span className="related-title mt-1.5 block">{nextEv ? nextEv.title : '—'}</span>
                        <span className="mt-1 block text-[11px] text-ink-faint">
                          {nextEv ? formatEventYear(nextEv) : ''}
                        </span>
                      </button>
                    </div>
                  )}

                  <p className="mt-7 text-center font-serif text-[11.5px] italic text-ink-faint">
                    Bản Truyền thống (1926) · trọn bộ 66 sách · 1.189 chương · 31.102 câu
                    {ev && ev.endYear !== null && ev.year !== null && ev.endYear > ev.year
                      ? ` · kết thúc ${formatYearNumber(ev.endYear)}`
                      : ''}
                  </p>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>

          {/* bottom rod */}
          <motion.div
            className="scroll-rod"
            initial={{ scaleX: 0.45, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1, transition: { delay: 0.34, duration: 0.46, ease: EASE } }}
            exit={{ scaleX: 0.5, opacity: 0, transition: { duration: 0.2 } }}
          />
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function ReaderOverlay(props: ReaderOverlayProps) {
  const { reader, ...rest } = props;
  return (
    <AnimatePresence>
      {reader && <ReaderModal key="reader-modal" reader={reader} {...rest} />}
    </AnimatePresence>
  );
}
