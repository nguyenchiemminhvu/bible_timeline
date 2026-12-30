import type {
  BookMeta,
  Era,
  FilterState,
  ReaderChapterRef,
  TimelineEvent,
  UiStrings,
} from './types';
import { fold, formatEventYear } from './format';

export function makeBooksById(books: BookMeta[]): Map<number, BookMeta> {
  return new Map(books.map((b) => [b.id, b]));
}

export function makeErasById(eras: Era[]): Map<string, Era> {
  return new Map(eras.map((e) => [e.id, e]));
}

export function testamentLabel(ev: TimelineEvent, ui: UiStrings): string {
  if (ev.testament === 'OT') return ui.testamentOT;
  if (ev.testament === 'NT') return ui.testamentNT;
  return ui.testamentMixed;
}

export function eventHaystack(
  ev: TimelineEvent,
  booksById: Map<number, BookMeta>,
  erasById: Map<string, Era>,
  ui: UiStrings,
): string {
  const era = erasById.get(ev.era);
  const bookNames = ev.books
    .map((id) => {
      const b = booksById.get(id);
      return b ? `${b.name} ${b.short}` : '';
    })
    .join(' ');
  const yearBits = ev.prologue
    ? ''
    : `${ev.year} ${Math.abs(ev.year ?? 0)} ${ev.year !== null && ev.year < 0 ? 'tcn bc bce' : 'scn ad ce'} ${
        ev.endYear !== null ? Math.abs(ev.endYear) : ''
      }`;
  return fold(
    [
      ev.title,
      ev.titleEn,
      ev.refRaw,
      formatEventYear(ev, ui),
      era?.name ?? '',
      era?.num ?? '',
      testamentLabel(ev, ui),
      ev.testament === 'OT' ? ui.testamentOTLong : ev.testament === 'NT' ? ui.testamentNTLong : '',
      bookNames,
      yearBits,
    ].join(' | '),
  );
}

export function filterEvents(
  events: TimelineEvent[],
  books: BookMeta[],
  eras: Era[],
  filter: FilterState,
  ui: UiStrings,
): TimelineEvent[] {
  const booksById = makeBooksById(books);
  const erasById = makeErasById(eras);
  const tokens = fold(filter.query).split(/\s+/).filter(Boolean);
  return events.filter((ev) => {
    if (filter.testament === 'OT' && ev.testament === 'NT') return false;
    if (filter.testament === 'NT' && ev.testament === 'OT') return false;
    if (filter.bookId !== null && !ev.books.includes(filter.bookId)) return false;
    if (tokens.length) {
      const hay = eventHaystack(ev, booksById, erasById, ui);
      for (const t of tokens) if (!hay.includes(t)) return false;
    }
    return true;
  });
}

export function isFilterActive(f: FilterState): boolean {
  return f.testament !== 'ALL' || f.bookId !== null || f.query.trim() !== '';
}

/** Flatten an event's references into an ordered list of (book, chapter). */
export function buildChapterRefs(ev: TimelineEvent): ReaderChapterRef[] {
  const out: ReaderChapterRef[] = [];
  for (const r of ev.refs) {
    for (const c of r.chs) {
      out.push({
        b: r.b,
        c,
        ranges: r.ranges
          ?.filter((item) => item.c === c)
          .map(({ start, end }) => ({ start, end })),
      });
    }
  }
  return out;
}

const chapterKey = (b: number, c: number) => `${b}:${c}`;

export function eventCoversChapter(ev: TimelineEvent, b: number, c: number): boolean {
  for (const r of ev.refs) {
    if (r.b === b && r.chs.includes(c)) return true;
  }
  return false;
}

export function eventsForChapter(events: TimelineEvent[], b: number, c: number): TimelineEvent[] {
  return events.filter((ev) => eventCoversChapter(ev, b, c));
}

/** Events whose time interval overlaps the target event's interval. */
export function overlappingEvents(events: TimelineEvent[], target: TimelineEvent, limit = 10): TimelineEvent[] {
  if (target.prologue || target.year === null) return [];
  const aStart = target.year;
  const aEnd = target.endYear ?? target.year;
  const out: TimelineEvent[] = [];
  for (const ev of events) {
    if (ev.id === target.id || ev.prologue || ev.year === null) continue;
    const bStart = ev.year;
    const bEnd = ev.endYear ?? ev.year;
    if (aStart <= bEnd && bStart <= aEnd) out.push(ev);
  }
  out.sort((x, y) => (x.year! - y.year!) || x.order - y.order);
  return out.slice(0, limit);
}

/** All event-chapter pairs (used for coverage stats). */
export function chapterKeySet(events: TimelineEvent[]): Set<string> {
  const s = new Set<string>();
  for (const ev of events) for (const r of ev.refs) for (const c of r.chs) s.add(chapterKey(r.b, c));
  return s;
}

export interface YearQuery {
  abs: number;
  sign: 'BC' | 'AD' | 'ANY';
  explicit: boolean;
}

/** Parse queries like "586", "586 TCN", "năm 30 SCN", "586 BC", "year 30 AD", "기원전 586년", "서기 30년". */
export function parseYearQuery(q: string): YearQuery | null {
  const t = fold(q).replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const m = t.match(
    /^(?:(기원전|주전|서기|주후)\s*)?(?:nam\s+|year\s+)?(\d{1,4})(?:\s*년)?\s*(tcn|bc|bce|scn|ad|ce|sau cong nguyen|truoc cong nguyen|before christ|anno domini|기원전|주전|서기|주후)?$/,
  );
  if (!m) return null;
  const abs = Number(m[2]);
  if (!Number.isFinite(abs)) return null;
  const unit = m[3] || m[1] || '';
  if (unit === 'tcn' || unit === 'bc' || unit === 'bce' || unit === 'truoc cong nguyen' || unit === 'before christ' || unit === '기원전' || unit === '주전') {
    return { abs, sign: 'BC', explicit: true };
  }
  if (unit === 'scn' || unit === 'ad' || unit === 'ce' || unit === 'sau cong nguyen' || unit === 'anno domini' || unit === '서기' || unit === '주후') {
    return { abs, sign: 'AD', explicit: true };
  }
  return { abs, sign: 'ANY', explicit: false };
}

export function eventMatchesYear(ev: TimelineEvent, yq: YearQuery): boolean {
  if (ev.year === null) return false;
  const lo = Math.min(ev.year, ev.endYear ?? ev.year);
  const hi = Math.max(ev.year, ev.endYear ?? ev.year);
  if (yq.sign === 'BC') {
    const target = -yq.abs;
    return target >= lo && target <= hi ? true : ev.year === target || (ev.endYear ?? ev.year) === target;
  }
  if (yq.sign === 'AD') {
    const target = yq.abs;
    return target >= lo && target <= hi ? true : ev.year === target || (ev.endYear ?? ev.year) === target;
  }
  const bc = -yq.abs;
  const ad = yq.abs;
  return [bc, ad].some((target) => target >= lo && target <= hi);
}

export interface LocalEventHit {
  ev: TimelineEvent;
  score: number;
}

/** Lightweight client-side event search (diacritics-insensitive, token AND). */
export function searchEventsLocally(
  q: string,
  events: TimelineEvent[],
  books: BookMeta[],
  eras: Era[],
  ui: UiStrings,
  limit = 8,
): { hits: LocalEventHit[]; yearQuery: YearQuery | null } {
  const query = fold(q).trim();
  if (!query) return { hits: [], yearQuery: null };
  const yearQuery = parseYearQuery(q);
  const tokens = query.split(/\s+/).filter(Boolean);
  const booksById = makeBooksById(books);
  const erasById = makeErasById(eras);
  const hits: LocalEventHit[] = [];
  for (const ev of events) {
    let score = 0;
    if (yearQuery && eventMatchesYear(ev, yearQuery)) score += yearQuery.explicit ? 120 : 70;
    const title = fold(ev.title);
    const titleEn = fold(ev.titleEn);
    const ref = fold(ev.refRaw);
    if (title === query) score += 100;
    else if (title.startsWith(query)) score += 55;
    else if (title.includes(query)) score += 38;
    if (titleEn.includes(query)) score += 25;
    if (ref.includes(query)) score += 20;
    if (tokens.length > 1 || score === 0) {
      const hay = eventHaystack(ev, booksById, erasById, ui);
      let ok = true;
      for (const t of tokens) {
        if (!hay.includes(t)) {
          ok = false;
          break;
        }
      }
      if (!ok) score = 0;
      else if (score === 0) {
        // whole-query hit on haystack
        score += 12;
        // bonus if all tokens appear in title
        if (tokens.every((t) => title.includes(t))) score += 18;
      }
    }
    if (score > 0) hits.push({ ev, score });
  }
  hits.sort((a, b) => b.score - a.score || a.ev.order - b.ev.order);
  return { hits: hits.slice(0, limit), yearQuery };
}

export function searchBooksLocally(q: string, books: BookMeta[], limit = 4): BookMeta[] {
  const query = fold(q).trim();
  if (!query) return [];
  const tokens = query.split(/\s+/).filter(Boolean);
  const out: { b: BookMeta; score: number }[] = [];
  for (const b of books) {
    const name = fold(b.name);
    const short = fold(b.short);
    let score = 0;
    if (name === query || short === query) score += 90;
    else if (name.startsWith(query) || short.startsWith(query)) score += 50;
    else if (name.includes(query) || short.includes(query)) score += 30;
    if (tokens.length > 1 && tokens.every((t) => name.includes(t) || short.includes(t))) score += 25;
    // "1 samuel", "2 kings" style numeric prefixes
    if (score > 0) out.push({ b, score });
  }
  out.sort((a, b) => b.score - a.score || a.b.id - b.b.id);
  return out.slice(0, limit).map((x) => x.b);
}
