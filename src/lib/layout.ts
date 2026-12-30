import type { Era, TimelineEvent, UiStrings } from './types';
import { formatSpanEnd, formatYearNumber } from './format';
import { interpolate } from './i18n';

export const STACK_MIN = 3;
export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 2;
export const ZOOM_STEP = 0.1;

export const TOP_PAD = 24;
export const ERA_H = 116;
export const ERA_LEAD = 66;
export const HEADER_GAP = 30;
export const INTERLUDE_H = 150;
export const BOTTOM_PAD = 200;
export const BASE_GAP = 58;
export const LANE_GAP_V = 18;
export const RAIL_PAD_RIGHT = 44;

export interface Dims {
  rail: number;
  cardW: number;
  cardH: number;
  gapX: number;
  colW: number;
}

export function getDims(compact: boolean): Dims {
  if (compact) return { rail: 64, cardW: 268, cardH: 134, gapX: 14, colW: 282 };
  return { rail: 88, cardW: 318, cardH: 146, gapX: 18, colW: 336 };
}

export interface LayoutOptions {
  zoom: number;
  compact: boolean;
  vw: number;
  expandAll: boolean;
  expanded: Set<string>;
  collapsed: Set<string>;
  ui: UiStrings;
}

export interface RibbonLayout {
  top: number;
  height: number;
  endY: number;
  label: string;
  title: string;
  x: number;
}

export interface LayoutItem {
  key: string;
  kind: 'event' | 'stack';
  bandKey: string;
  era: string;
  x: number;
  y: number;
  lane: number;
  events: TimelineEvent[];
  event: TimelineEvent | null;
  ribbon: RibbonLayout | null;
}

export interface CollapsePill {
  key: string;
  bandKey: string;
  x: number;
  y: number;
  count: number;
}

export interface EraHeaderLayout {
  era: Era;
  eraIndex: number;
  y: number;
}

export interface InterludeLayout {
  y: number;
  years: number;
}

export interface Tick {
  key: string;
  y: number;
  primary: string;
  secondary: string;
  kind: 'before' | 'bc' | 'ad';
  era: string;
}

export interface Band {
  key: string;
  year: number | null;
  era: string;
  events: TimelineEvent[];
  top: number;
  stacked: boolean;
}

export interface Layout {
  items: LayoutItem[];
  pills: CollapsePill[];
  headers: EraHeaderLayout[];
  interlude: InterludeLayout | null;
  ticks: Tick[];
  bands: Band[];
  totalHeight: number;
  innerWidth: number;
  maxLane: number;
  dims: Dims;
  zoom: number;
  gap: number;
}

export function bandKeyForEvent(ev: TimelineEvent): string {
  return ev.prologue || ev.year === null ? 'p' : String(ev.year);
}

export function isBandExpanded(
  key: string,
  expandAll: boolean,
  expanded: Set<string>,
  collapsed: Set<string>,
): boolean {
  return expandAll ? !collapsed.has(key) : expanded.has(key);
}

export function stackableBandKeys(bands: Band[]): string[] {
  return bands.filter((b) => b.events.length >= STACK_MIN).map((b) => b.key);
}

function tickFor(band: Band, ui: UiStrings): { primary: string; secondary: string; kind: Tick['kind'] } {
  if (band.year === null) return { primary: '∞', secondary: ui.beforeTime, kind: 'before' };
  const abs = Math.abs(band.year);
  return band.year < 0
    ? { primary: String(abs), secondary: ui.bc, kind: 'bc' }
    : { primary: String(abs), secondary: ui.ad, kind: 'ad' };
}

/**
 * Computes the full vertical/horizontal geometry for a filtered list of events.
 * Bands are grouped by year; same-year events occupy horizontal lanes (first-fit).
 * Spans reserve their lane until their interpolated end position.
 */
export function computeLayout(
  events: TimelineEvent[],
  eras: Era[],
  opts: LayoutOptions,
): Layout {
  const dims = getDims(opts.compact);
  const ui = opts.ui;
  const eraIndexById = new Map(eras.map((e, i) => [e.id, i]));
  const gap = BASE_GAP * opts.zoom;
  const bandMap = new Map<string, Band>();

  for (const ev of events) {
    const key = bandKeyForEvent(ev);
    let band = bandMap.get(key);
    if (!band) {
      band = { key, year: ev.prologue ? null : ev.year, era: ev.era, events: [], top: 0, stacked: false };
      bandMap.set(key, band);
    }
    band.events.push(ev);
  }
  const bands = [...bandMap.values()].sort((a, b) => {
    if (a.year === null && b.year === null) return 0;
    if (a.year === null) return -1;
    if (b.year === null) return 1;
    return a.year - b.year;
  });

  const headers: EraHeaderLayout[] = [];
  const ticks: Tick[] = [];
  let interlude: InterludeLayout | null = null;

  // ---- Pass 1: vertical positions (eras + interlude + bands) ----
  let cursor = TOP_PAD;
  let currentEra: string | null = null;
  let hasContentInEra = false;
  let prevYear: number | null = null;
  const jesusEraIdx = eraIndexById.get('jesus') ?? 7;

  for (const band of bands) {
    if (band.era !== currentEra) {
      if (currentEra !== null && hasContentInEra) {
        const prevIdx = eraIndexById.get(currentEra) ?? 0;
        const nextIdx = eraIndexById.get(band.era) ?? 0;
        if (prevIdx < jesusEraIdx && nextIdx >= jesusEraIdx && prevYear !== null && prevYear <= -100) {
          cursor += 28;
          const nextYear = band.year ?? 0;
          interlude = { y: cursor, years: Math.max(1, Math.trunc(nextYear - prevYear)) };
          cursor += INTERLUDE_H + ERA_LEAD;
        } else {
          cursor += ERA_LEAD;
        }
      }
      headers.push({
        era: eras[eraIndexById.get(band.era) ?? 0],
        eraIndex: eraIndexById.get(band.era) ?? 0,
        y: cursor,
      });
      cursor += ERA_H + HEADER_GAP;
      currentEra = band.era;
      hasContentInEra = true;
    }
    band.top = cursor;
    const tk = tickFor(band, ui);
    ticks.push({ key: band.key, y: cursor, primary: tk.primary, secondary: tk.secondary, kind: tk.kind, era: band.era });
    prevYear = band.year;
    cursor += dims.cardH + gap;
  }

  // ---- year -> y interpolation ----
  const anchors = bands.filter((b): b is Band & { year: number } => b.year !== null);
  const yearToY = (year: number): number => {
    if (!anchors.length) return TOP_PAD;
    if (year <= anchors[0].year) return anchors[0].top;
    const last = anchors[anchors.length - 1];
    if (year >= last.year) return last.top;
    let lo = 0;
    let hi = anchors.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (anchors[mid].year <= year) lo = mid;
      else hi = mid;
    }
    const a = anchors[lo];
    const b = anchors[hi];
    if (a.year === b.year) return a.top;
    const t = (year - a.year) / (b.year - a.year);
    return a.top + (b.top - a.top) * t;
  };

  // ---- Pass 2: lane packing ----
  const laneBottom: number[] = [];
  const place = (top: number, bottom: number): number => {
    for (let l = 0; l < laneBottom.length; l++) {
      if (laneBottom[l] + LANE_GAP_V <= top) {
        laneBottom[l] = Math.max(laneBottom[l], bottom);
        return l;
      }
    }
    laneBottom.push(bottom);
    return laneBottom.length - 1;
  };

  const items: LayoutItem[] = [];
  const pills: CollapsePill[] = [];
  const { rail, cardH, colW } = dims;

  for (const band of bands) {
    const top = band.top;
    const count = band.events.length;
    const isStackable = count >= STACK_MIN;
    const expanded = isStackable && isBandExpanded(band.key, opts.expandAll, opts.expanded, opts.collapsed);
    const stacked = isStackable && !expanded;
    band.stacked = stacked;

    const spanEnd = (ev: TimelineEvent): number => {
      if (ev.prologue || ev.year === null || ev.endYear === null || ev.endYear <= ev.year) return top + cardH;
      return Math.max(top + cardH, yearToY(ev.endYear));
    };

    if (stacked) {
      let endY = top + cardH;
      let endEv: TimelineEvent | null = null;
      for (const ev of band.events) {
        const y = spanEnd(ev);
        if (y > endY) {
          endY = y;
          endEv = ev;
        }
      }
      const lane = place(top, endY);
      const x = rail + lane * colW;
      const ribbon: RibbonLayout | null =
        endEv && endY - (top + cardH) >= 10
          ? {
              top: top + cardH + 4,
              height: endY - (top + cardH) - 4,
              endY,
              label: formatSpanEnd(endEv, ui) ?? formatYearNumber(endEv.endYear ?? 0, ui),
              title: interpolate(ui.ribbonStackTitle, { count, end: formatSpanEnd(endEv, ui) ?? '' }).trim(),
              x: x + 24,
            }
          : null;
      items.push({
        key: `stack:${band.key}`,
        kind: 'stack',
        bandKey: band.key,
        era: band.era,
        x,
        y: top,
        lane,
        events: band.events,
        event: null,
        ribbon,
      });
      continue;
    }

    let firstX: number | null = null;
    for (const ev of band.events) {
      const endY = spanEnd(ev);
      const lane = place(top, endY);
      const x = rail + lane * colW;
      if (firstX === null || x < firstX) firstX = x;
      const spanLabel = formatSpanEnd(ev, ui);
      const ribbon: RibbonLayout | null =
        spanLabel && endY - (top + cardH) >= 10
          ? {
              top: top + cardH + 4,
              height: endY - (top + cardH) - 4,
              endY,
              label: spanLabel,
              title: ev.title,
              x: x + 24,
            }
          : null;
      items.push({
        key: ev.id,
        kind: 'event',
        bandKey: band.key,
        era: band.era,
        x,
        y: top,
        lane,
        events: [ev],
        event: ev,
        ribbon,
      });
    }
    if (expanded && firstX !== null) {
      pills.push({
        key: `pill:${band.key}`,
        bandKey: band.key,
        x: firstX,
        y: top - 27,
        count,
      });
    }
  }

  const maxLane = Math.max(1, laneBottom.length);
  const contentWidth = rail + maxLane * colW - dims.gapX + RAIL_PAD_RIGHT;
  const innerWidth = Math.max(opts.vw || 1280, contentWidth);
  const totalHeight = bands.length ? bands[bands.length - 1].top + cardH + gap + BOTTOM_PAD : 0;

  return {
    items,
    pills,
    headers,
    interlude,
    ticks,
    bands,
    totalHeight,
    innerWidth,
    maxLane,
    dims,
    zoom: opts.zoom,
    gap,
  };
}
