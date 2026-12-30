'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, ChevronsDown, Minus, Plus, Search } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { BookMeta, Era, TimelineEvent } from '@/lib/types';
import {
  computeLayout,
  ERA_H,
  INTERLUDE_H,
  ZOOM_MAX,
  ZOOM_MIN,
  type Layout,
} from '@/lib/layout';
import { clamp } from '@/lib/format';
import { makeBooksById, makeErasById } from '@/lib/filters';
import { interpolate, useUi } from '@/lib/i18n';
import { EventCard } from './EventCard';
import { StackCard } from './StackCard';
import { EraBandView, InterludeView, SpanRibbonView } from './TimelineDecor';
import { eraStyle, Flourish } from './Ornaments';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const OVERSCAN = 420;
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface FocusRequest {
  eventId: string;
  nonce: number;
}

interface TimelineViewportProps {
  events: TimelineEvent[];
  totalCount: number;
  eras: Era[];
  books: BookMeta[];
  zoom: number;
  onZoomChange: (z: number) => void;
  expandAll: boolean;
  expanded: Set<string>;
  collapsed: Set<string>;
  onToggleBand: (bandKey: string, currentlyExpanded: boolean) => void;
  onSelectEvent: (ev: TimelineEvent) => void;
  highlightId: string | null;
  focusRequest: FocusRequest | null;
  resetNonce: number;
  filterActive: boolean;
  onClearFilters: () => void;
  onOpenSearch: () => void;
}

function statusLabel(primary: string, secondary: string, ui: ReturnType<typeof useUi>): string {
  if (secondary === ui.bc) return interpolate(ui.yearBC, { year: primary });
  if (secondary === ui.ad) return interpolate(ui.yearAD, { year: primary });
  return ui.beforeTime;
}

export default function TimelineViewport(props: TimelineViewportProps) {
  const {
    events,
    totalCount,
    eras,
    books,
    zoom,
    onZoomChange,
    expandAll,
    expanded,
    collapsed,
    onToggleBand,
    onSelectEvent,
    highlightId,
    focusRequest,
    resetNonce,
    filterActive,
    onClearFilters,
    onOpenSearch,
  } = props;
  const ui = useUi();

  const scrollerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ vw: 0, vh: 0 });
  const [scroll, setScroll] = useState({ top: 0, left: 0 });
  const [dragging, setDragging] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const prefersReducedRef = useRef(false);

  const booksById = useMemo(() => makeBooksById(books), [books]);
  const erasById = useMemo(() => makeErasById(eras), [eras]);

  const compact = viewport.vw > 0 ? viewport.vw < 640 : false;

  const layout = useMemo(
    () =>
      computeLayout(events, eras, {
        zoom,
        compact,
        vw: viewport.vw,
        expandAll,
        expanded,
        collapsed,
        ui,
      }),
    [events, eras, zoom, compact, viewport.vw, expandAll, expanded, collapsed, ui],
  );
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  /* ---------------- viewport measurement ---------------- */
  useIsoLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const measure = () => {
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      setViewport((prev) => (prev.vw === vw && prev.vh === vh ? prev : { vw, vh }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    prefersReducedRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  /* ---------------- career hint toast ---------------- */
  const hideHint = useCallback(() => {
    setShowHint(false);
    try {
      sessionStorage.setItem('ktb-hint', '1');
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('ktb-hint') === '1';
    } catch {
      /* ignore */
    }
    if (seen) return;
    setShowHint(true);
    const t = window.setTimeout(hideHint, 10000);
    return () => window.clearTimeout(t);
  }, [hideHint]);

  /* ---------------- smooth scroll helper ---------------- */
  const scrollAnimRef = useRef<number | null>(null);
  const cancelScrollAnim = useCallback(() => {
    if (scrollAnimRef.current !== null) {
      cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = null;
    }
  }, []);
  const smoothScrollTo = useCallback(
    (el: HTMLElement, top: number, left: number, duration: number) => {
      cancelScrollAnim();
      if (duration <= 0) {
        el.scrollTop = top;
        el.scrollLeft = left;
        return;
      }
      const startTop = el.scrollTop;
      const startLeft = el.scrollLeft;
      const dTop = top - startTop;
      const dLeft = left - startLeft;
      if (Math.abs(dTop) < 1 && Math.abs(dLeft) < 1) return;
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        el.scrollTop = startTop + dTop * e;
        el.scrollLeft = startLeft + dLeft * e;
        if (p < 1) scrollAnimRef.current = requestAnimationFrame(step);
        else scrollAnimRef.current = null;
      };
      scrollAnimRef.current = requestAnimationFrame(step);
    },
    [cancelScrollAnim],
  );
  useEffect(() => () => cancelScrollAnim(), [cancelScrollAnim]);

  /* ---------------- scroll state (rAF throttled) ---------------- */
  const rafRef = useRef(0);
  const onScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const el = scrollerRef.current;
      if (!el) return;
      setScroll((prev) =>
        Math.abs(prev.top - el.scrollTop) < 0.5 && Math.abs(prev.left - el.scrollLeft) < 0.5
          ? prev
          : { top: el.scrollTop, left: el.scrollLeft },
      );
    });
  }, []);
  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  /* ---------------- zoom anchoring ---------------- */
  const prevLayoutRef = useRef(layout);
  const zoomAnchorRef = useRef<{ bandKey: string; offset: number } | null>(null);

  useIsoLayoutEffect(() => {
    const prev = prevLayoutRef.current;
    const cur = layout;
    const el = scrollerRef.current;
    if (el && prev !== cur && prev.zoom !== cur.zoom) {
      let anchorKey: string | null = null;
      let offset = 0;
      const pending = zoomAnchorRef.current;
      zoomAnchorRef.current = null;
      const vh = viewport.vh || el.clientHeight || 800;
      if (pending) {
        anchorKey = pending.bandKey;
        offset = pending.offset;
      } else if (prev.bands.length) {
        const focusLine = el.scrollTop + Math.min(vh * 0.32, 210);
        let band = prev.bands[0];
        for (const b of prev.bands) {
          if (b.top <= focusLine) band = b;
          else break;
        }
        anchorKey = band.key;
        offset = clamp(band.top - el.scrollTop, -30, vh * 0.6);
      }
      if (anchorKey) {
        const nb = cur.bands.find((b) => b.key === anchorKey);
        if (nb) el.scrollTop = Math.max(0, nb.top - offset);
      }
      setScroll((s) => ({ ...s, top: el.scrollTop }));
    }
    prevLayoutRef.current = cur;
  });

  // Ctrl / Cmd + wheel (and trackpad pinch) => zoom anchored to pointer
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const cur = layoutRef.current;
      const curZoom = cur.zoom;
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      const factor = Math.exp(-clamp(dy, -260, 260) * 0.002);
      const next = clamp(Math.round(curZoom * factor * 1000) / 1000, ZOOM_MIN, ZOOM_MAX);
      if (next === curZoom) {
        zoomAnchorRef.current = null;
        return;
      }
      const rect = el.getBoundingClientRect();
      const pointerY = e.clientY - rect.top;
      const contentY = el.scrollTop + pointerY;
      let band = cur.bands[0];
      for (const b of cur.bands) {
        if (b.top <= contentY) band = b;
        else break;
      }
      zoomAnchorRef.current = band ? { bandKey: band.key, offset: band.top - el.scrollTop } : null;
      onZoomChangeRef.current(next);
    };
    const onUserScroll = () => cancelScrollAnim();
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('wheel', onUserScroll, { passive: true });
    el.addEventListener('touchstart', onUserScroll, { passive: true });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('wheel', onUserScroll);
      el.removeEventListener('touchstart', onUserScroll);
    };
  }, [cancelScrollAnim]);

  /* ---------------- focus request (scroll to event) ---------------- */
  const focusNonceRef = useRef(0);
  useEffect(() => {
    if (!focusRequest || focusNonceRef.current === focusRequest.nonce) return;
    focusNonceRef.current = focusRequest.nonce;
    const el = scrollerRef.current;
    if (!el) return;
    const cur = layoutRef.current;
    const item = cur.items.find((it) => it.events.some((ev) => ev.id === focusRequest.eventId));
    if (!item) return;
    const vh = el.clientHeight || 800;
    const top = Math.max(0, item.y - Math.min(vh * 0.42, 340));
    const visibleLeft = el.scrollLeft + cur.dims.rail;
    const itemRight = item.x + cur.dims.cardW;
    let left = el.scrollLeft;
    if (item.x < visibleLeft + 6 || itemRight > el.scrollLeft + el.clientWidth - 24) {
      left = Math.max(0, item.x - cur.dims.rail - 20);
    }
    smoothScrollTo(el, top, left, prefersReducedRef.current ? 0 : 660);
  }, [focusRequest, smoothScrollTo]);

  /* ---------------- reset to top-left when filters change ---------------- */
  const resetNonceRef = useRef(resetNonce);
  useEffect(() => {
    if (resetNonceRef.current === resetNonce) return;
    resetNonceRef.current = resetNonce;
    const el = scrollerRef.current;
    if (!el) return;
    smoothScrollTo(el, 0, 0, prefersReducedRef.current ? 0 : 520);
  }, [resetNonce, smoothScrollTo]);

  /* ---------------- grab & drag horizontal pan (mouse) ---------------- */
  const dragRef = useRef<{ pointerId: number; startX: number; startLeft: number; dragging: boolean } | null>(null);
  const suppressClickUntilRef = useRef(0);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-no-drag]')) return;
    const el = scrollerRef.current;
    if (!el) return;
    cancelScrollAnim();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startLeft: el.scrollLeft,
      dragging: false,
    };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = scrollerRef.current;
    if (!d || !el || e.pointerId !== d.pointerId) return;
    const dx = e.clientX - d.startX;
    if (!d.dragging) {
      if (Math.abs(dx) < 5) return;
      d.dragging = true;
      d.startLeft = el.scrollLeft; // cancel any residual
      d.startX = e.clientX;
      setDragging(true);
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      if (showHint) hideHint();
      return;
    }
    el.scrollLeft = d.startLeft - (e.clientX - d.startX);
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = scrollerRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    if (d.dragging) {
      suppressClickUntilRef.current = performance.now() + 180;
      try {
        el?.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      setDragging(false);
    }
    dragRef.current = null;
  };
  const onClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (performance.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  /* ---------------- visible window ---------------- */
  const vh = viewport.vh || 900;
  const visTop = scroll.top - OVERSCAN;
  const visBottom = scroll.top + vh + OVERSCAN;

  const visibleItems = useMemo(
    () => layout.items.filter((it) => it.y + layout.dims.cardH + 6 >= visTop && it.y <= visBottom),
    [layout, visTop, visBottom],
  );
  const visibleRibbons = useMemo(
    () =>
      layout.items.filter(
        (it) => it.ribbon && it.ribbon.endY + 18 >= visTop && it.ribbon.top <= visBottom,
      ),
    [layout, visTop, visBottom],
  );
  const visiblePills = useMemo(
    () => layout.pills.filter((p) => p.y + 24 >= visTop && p.y <= visBottom),
    [layout, visTop, visBottom],
  );
  const visibleHeaders = useMemo(
    () => layout.headers.filter((h) => h.y + ERA_H >= scroll.top - 140 && h.y <= scroll.top + vh + 140),
    [layout.headers, scroll.top, vh],
  );
  const visibleInterlude =
    layout.interlude &&
    layout.interlude.y + INTERLUDE_H >= scroll.top - 160 &&
    layout.interlude.y <= scroll.top + vh + 160
      ? layout.interlude
      : null;
  const visibleTicks = useMemo(
    () => layout.ticks.filter((t) => t.y >= scroll.top - 70 && t.y <= scroll.top + vh + 70),
    [layout.ticks, scroll.top, vh],
  );

  const currentTick = useMemo(() => {
    if (!layout.ticks.length) return null;
    const focus = scroll.top + Math.min(vh * 0.34, 260);
    let found = layout.ticks[0];
    for (const t of layout.ticks) {
      if (t.y <= focus) found = t;
      else break;
    }
    return found;
  }, [layout.ticks, scroll.top, vh]);

  const railStyle = { '--rail': `${layout.dims.rail}px` } as CSSProperties;
  const zoomByStep = (delta: number) => onZoomChange(clamp(Math.round((zoom + delta) * 100) / 100, ZOOM_MIN, ZOOM_MAX));
  const resetZoom = () => onZoomChange(1);

  return (
    <div className="relative h-full min-h-0">
      <div
        ref={scrollerRef}
        tabIndex={0}
        role="region"
        aria-label={ui.timelineRegionAria}
        className={`timeline-scroller absolute inset-0 overflow-auto outline-none ${dragging ? 'is-dragging' : ''}`}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onClickCapture={onClickCapture}
      >
        {layout.bands.length > 0 ? (
          <div className="relative" style={{ width: layout.innerWidth, height: layout.totalHeight }}>
            {visibleRibbons.map((it) => (
              <SpanRibbonView key={`ribbon:${it.key}`} item={it} />
            ))}

            {visibleInterlude && <InterludeView interlude={visibleInterlude} innerWidth={layout.innerWidth} />}

            {visibleHeaders.map((h) => (
              <EraBandView key={`era:${h.era.id}`} header={h} innerWidth={layout.innerWidth} />
            ))}

            <AnimatePresence initial={false}>
              {visibleItems.map((item) => (
                <motion.div
                  key={item.key}
                  className="absolute left-0 top-0"
                  style={{ width: layout.dims.cardW }}
                  initial={{ opacity: 0, x: item.x, y: item.y + 8, scale: 0.975 }}
                  animate={{ opacity: 1, x: item.x, y: item.y, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.16 } }}
                  transition={{
                    x: { duration: 0.42, ease: EASE },
                    y: { duration: 0.42, ease: EASE },
                    opacity: { duration: 0.24 },
                    scale: { duration: 0.24, ease: EASE },
                  }}
                >
                  {item.kind === 'stack' ? (
                    <StackCard
                      events={item.events}
                      height={layout.dims.cardH - 6}
                      width={layout.dims.cardW - 14}
                      highlighted={!!highlightId && item.events.some((ev) => ev.id === highlightId)}
                      onExpand={() => onToggleBand(item.bandKey, false)}
                    />
                  ) : (
                    item.event && (
                      <EventCard
                        ev={item.event}
                        booksById={booksById}
                        height={layout.dims.cardH}
                        highlighted={item.event.id === highlightId}
                        onOpen={onSelectEvent}
                      />
                    )
                  )}
                </motion.div>
              ))}
            </AnimatePresence>

            {visiblePills.map((p) => (
              <div
                key={p.key}
                className="absolute z-10"
                style={{
                  left: p.x,
                  top: p.y,
                  transition: `left 0.42s cubic-bezier(${EASE.join(',')}), top 0.42s cubic-bezier(${EASE.join(',')})`,
                }}
              >
                <button
                  type="button"
                  className="collapse-pill"
                  onClick={() => onToggleBand(p.bandKey, true)}
                  aria-label={interpolate(ui.collapsePillAria, { count: p.count })}
                >
                  <ChevronsDown size={11} strokeWidth={2.2} />
                  {interpolate(ui.collapsePill, { count: p.count })}
                </button>
              </div>
            ))}

            <div className="axis-rail" style={{ ...railStyle, height: layout.totalHeight }} aria-hidden="true">
              {visibleTicks.map((t) => (
                <div key={t.key} className="tick" style={{ top: t.y - 1 }}>
                  <span className="tick-primary">{t.primary}</span>
                  <span className="tick-secondary">{t.secondary}</span>
                </div>
              ))}
              {visibleTicks.map((t) => (
                <span key={`dot:${t.key}`} className="tick-dot" style={{ top: t.y + 8 }} />
              ))}
            </div>
          </div>
        ) : (
          <div className="h-full w-full" />
        )}
      </div>

      {/* Empty state */}
      {layout.bands.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center p-5">
          <div className="empty-state pointer-events-auto w-full max-w-md p-8 text-center">
            <div className="flex justify-center text-gold">
              <Flourish width={150} />
            </div>
            <h2 className="mt-3 font-display text-[2rem] font-semibold leading-tight text-ink">
              {ui.emptyTitle}
            </h2>
            <p className="mt-2 font-serif text-[14.5px] leading-relaxed text-ink-soft">
              {ui.emptyText}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {filterActive && (
                <button type="button" className="btn-primary" onClick={onClearFilters}>
                  {ui.clearFilters}
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={onOpenSearch}>
                <Search size={14} />
                {ui.searchScripture}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-left status pill */}
      {layout.bands.length > 0 && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-40 flex max-w-[calc(100%-76px)] items-center gap-2 sm:bottom-4 sm:left-4">
          <div className="hint-toast !py-1.5">
            {currentTick && (
              <>
                <span
                  className="era-dot"
                  style={{ '--era-color': `var(--era-${currentTick.era})` } as CSSProperties}
                />
                <span className="hidden max-w-[150px] truncate font-semibold text-ink sm:inline">
                  {erasById.get(currentTick.era)?.name}
                </span>
                <span className="hidden text-ink-faint sm:inline">·</span>
                <span className="tabular-nums font-semibold text-ink">
                  {statusLabel(currentTick.primary, currentTick.secondary, ui)}
                </span>
                <span className="hidden text-ink-faint md:inline">·</span>
                <span className="hidden tabular-nums text-ink-soft md:inline">
                  {interpolate(ui.eventProgress, { shown: events.length, total: totalCount })}
                </span>
              </>
            )}
          </div>
          {showHint && (
            <span className="hidden lg:inline-flex">
              <div className="hint-toast !py-1.5">
                <span>{ui.hintDrag}</span>
                <span className="text-ink-faint">·</span>
                <span>
                  <kbd className="kbd">Ctrl</kbd> + {ui.hintZoom}
                </span>
              </div>
            </span>
          )}
        </div>
      )}

      {/* Bottom-right floating controls */}
      {layout.bands.length > 0 && (
        <div className="absolute bottom-3 right-3 z-40 flex flex-col items-center gap-2 sm:bottom-4 sm:right-4">
          {scroll.top > 500 && (
            <button
              type="button"
              className="float-btn"
              onClick={() => {
                const el = scrollerRef.current;
                if (el) smoothScrollTo(el, 0, el.scrollLeft, prefersReducedRef.current ? 0 : 560);
              }}
              aria-label={ui.backToTop}
              title={ui.backToTop}
            >
              <ArrowUp size={17} strokeWidth={2} />
            </button>
          )}
          <div className="flex flex-col overflow-hidden rounded-full border border-line-strong bg-[var(--glass-strong)] shadow-[0_10px_24px_-12px_rgba(30,18,6,0.5)] backdrop-blur lg:hidden">
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center text-ink-soft transition-colors hover:text-gold-bright disabled:opacity-35"
              onClick={() => zoomByStep(0.15)}
              disabled={zoom >= ZOOM_MAX}
              aria-label={ui.zoomInTimelineAria}
            >
              <Plus size={15} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className="h-7 w-9 border-y border-line text-[9.5px] font-semibold tabular-nums text-ink-faint transition-colors hover:text-gold-bright"
              onClick={resetZoom}
              aria-label={ui.zoomResetAria}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center text-ink-soft transition-colors hover:text-gold-bright disabled:opacity-35"
              onClick={() => zoomByStep(-0.15)}
              disabled={zoom <= ZOOM_MIN}
              aria-label={ui.zoomOutTimelineAria}
            >
              <Minus size={15} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
