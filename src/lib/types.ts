export type Testament = 'OT' | 'NT' | 'MIXED';

export interface RefPart {
  b: number;
  chs: number[];
  ranges?: VerseRange[];
}

export interface VerseRange {
  c: number;
  start: number;
  end: number;
}

export interface TimelineEvent {
  id: string;
  year: number | null;
  endYear: number | null;
  before: boolean;
  prologue: boolean;
  title: string;
  titleEn: string;
  refRaw: string;
  refs: RefPart[];
  books: number[];
  testament: Testament;
  era: string;
  order: number;
  extra: boolean;
  i: number;
}

export interface Era {
  id: string;
  name: string;
  subtitle: string;
  rangeLabel: string;
  num: string;
}

export interface BookMeta {
  id: number;
  name: string;
  short: string;
  testament: 'OT' | 'NT';
  chapters: number;
  verses: number;
}

export interface TimelineMeta {
  title: string;
  source: string;
  sourceTimeline: string;
  stats: {
    books: number;
    chapters: number;
    verses: number;
    events: number;
    eras: number;
    oldTestamentBooks: number;
    newTestamentBooks: number;
  };
  textHash: string;
}

export interface TimelineData {
  meta: TimelineMeta;
  eras: Era[];
  books: BookMeta[];
  events: TimelineEvent[];
}

export interface BookChapter {
  c: number;
  v: [number, string][];
}

export interface BookData {
  id: number;
  name: string;
  short: string;
  testament: 'OT' | 'NT';
  chapters: BookChapter[];
}

export interface VerseResult {
  b: number;
  c: number;
  v: number;
  text: string;
}

export type ReaderState =
  | { mode: 'event'; eventId: string; nonce: number }
  | { mode: 'verse'; book: number; chapter: number; verse?: number; nonce: number };

export interface ReaderChapterRef {
  b: number;
  c: number;
  ranges?: Pick<VerseRange, 'start' | 'end'>[];
}

export interface FilterState {
  testament: 'ALL' | 'OT' | 'NT';
  bookId: number | null;
  query: string;
}
