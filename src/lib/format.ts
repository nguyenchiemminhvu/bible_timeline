import type { BookMeta, RefPart, TimelineEvent, UiStrings } from './types';
import { interpolate } from './i18n';

/** Remove diacritics and lowercase (Vietnamese đ → d, Latin accents too). */
export function fold(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐÐ]/g, 'd')
    .toLowerCase();
}

/**
 * Fold text while keeping a map from every folded character back to its
 * original index, so matches can be highlighted in the original text.
 */
export function foldWithMap(input: string): { folded: string; map: number[] } {
  let folded = '';
  const map: number[] = [];
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === 'đ' || ch === 'Đ' || ch === 'Ð') {
      folded += 'd';
      map.push(i);
      continue;
    }
    const decomposed = ch.normalize('NFD');
    for (const part of decomposed) {
      if (/[\u0300-\u036f]/.test(part)) continue;
      const lower = part.toLowerCase();
      for (let k = 0; k < lower.length; k++) {
        folded += lower[k];
        map.push(i);
      }
    }
  }
  return { folded, map };
}

/** Split folded text into highlighted / plain ranges for a list of folded tokens. */
export function highlightRanges(
  text: string,
  foldedTokens: string[],
): { start: number; end: number }[] {
  const tokens = foldedTokens.filter(Boolean);
  if (!tokens.length) return [];
  const { folded, map } = foldWithMap(text);
  const raw: { start: number; end: number }[] = [];
  for (const tok of tokens) {
    let from = 0;
    while (from <= folded.length - tok.length) {
      const idx = folded.indexOf(tok, from);
      if (idx === -1) break;
      const endFold = idx + tok.length - 1;
      raw.push({ start: map[idx], end: map[endFold] + 1 });
      from = idx + tok.length;
    }
  }
  raw.sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  for (const r of raw) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
}

/** "586 BC" / "30 AD"; fractional years are truncated for display. */
export function formatYearNumber(y: number, ui: UiStrings): string {
  const abs = Math.trunc(Math.abs(y));
  return interpolate(y < 0 ? ui.yearBC : ui.yearAD, { year: abs });
}

/** Full label for an event (handles prologue, "Before", and spans). */
export function formatEventYear(
  ev: Pick<TimelineEvent, 'year' | 'endYear' | 'before' | 'prologue'>,
  ui: UiStrings,
): string {
  if (ev.prologue || ev.year === null) return ui.beforeTime;
  const yearLabel = formatYearNumber(ev.year, ui);
  const start = ev.before ? interpolate(ui.beforeYear, { year: yearLabel }) : yearLabel;
  if (ev.endYear !== null && ev.endYear > ev.year) {
    return `${start} – ${formatYearNumber(ev.endYear, ui)}`;
  }
  return start;
}

/** Label for the end of a span (for ribbons). */
export function formatSpanEnd(ev: TimelineEvent, ui: UiStrings): string | null {
  if (ev.prologue || ev.year === null || ev.endYear === null || ev.endYear <= ev.year) return null;
  return formatYearNumber(ev.endYear, ui);
}

/** "1–3, 5, 8–10" */
export function formatChapterList(chs: number[]): string {
  if (!chs.length) return '';
  const sorted = [...chs].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = cur;
    prev = cur;
  }
  return parts.join(', ');
}

/** Short reference summary for cards, e.g. "II Các Vua 15" or "1 Samuel 1 · Mark 1". */
export function shortRefs(ev: TimelineEvent, booksById: Map<number, BookMeta>, ui: UiStrings): string {
  return ev.refs.map((r) => formatRefPart(r, booksById, true, ui)).join(' · ');
}

/** Full book name reference part, e.g. "II Các Vua 15". */
export function fullRef(part: RefPart, booksById: Map<number, BookMeta>, ui: UiStrings): string {
  return formatRefPart(part, booksById, false, ui);
}

function formatRefPart(
  part: RefPart,
  booksById: Map<number, BookMeta>,
  short: boolean,
  ui: UiStrings,
): string {
  const book = booksById.get(part.b);
  const name = short ? book?.short : book?.name;
  const chapters = [...part.chs].sort((a, b) => a - b);
  const labels: string[] = [];
  for (let i = 0; i < chapters.length; ) {
    const chapter = chapters[i];
    const ranges = (part.ranges ?? []).filter((range) => range.c === chapter);
    if (ranges.length) {
      const verses = ranges
        .map((range) => (range.start === range.end ? `${range.start}` : `${range.start}–${range.end}`))
        .join(', ');
      labels.push(`${chapter}:${verses}`);
      i += 1;
      continue;
    }
    let end = i + 1;
    while (
      end < chapters.length &&
      chapters[end] === chapters[end - 1] + 1 &&
      !(part.ranges ?? []).some((range) => range.c === chapters[end])
    ) {
      end += 1;
    }
    labels.push(formatChapterList(chapters.slice(i, end)));
    i = end;
  }
  return `${name ?? interpolate(ui.bookFallback, { n: part.b })} ${labels.join(', ')}`;
}

/** Total number of chapters referenced by an event. */
export function chapterCount(ev: TimelineEvent): number {
  return ev.refs.reduce((sum, r) => sum + r.chs.length, 0);
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
