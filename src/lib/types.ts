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

/** Localized UI strings shipped inside each translation's timeline.json meta. */
export interface UiStrings {
  brandTitle: string;
  brandLead: string;
  brandAccent: string;
  brandSubtitle: string;
  aboutAria: string;
  aboutKicker: string;
  aboutCloseAria: string;
  aboutIntro: string;
  aboutTipsTitle: string;
  aboutQuote: string;
  tip1Title: string;
  tip1Text: string;
  tip2Title: string;
  tip2Text: string;
  tip3Title: string;
  tip3Text: string;
  tip4Title: string;
  tip4Text: string;
  tip5Title: string;
  tip5Text: string;
  tip6Title: string;
  tip6Text: string;
  searchTriggerLong: string;
  searchTriggerShort: string;
  searchOpenAria: string;
  searchScripture: string;
  aboutButtonAria: string;
  aboutButtonTitle: string;
  themeToLightAria: string;
  themeToDarkAria: string;
  themeLightTitle: string;
  themeDarkTitle: string;
  translationSelectAria: string;
  filterByKeyword: string;
  filterCount: string;
  clearKeyword: string;
  clearKeywordAria: string;
  dialogOpenLive: string;
  testamentAll: string;
  testamentOT: string;
  testamentNT: string;
  testamentFilterAria: string;
  bookSelectAria: string;
  allBooks: string;
  otGroupLabel: string;
  ntGroupLabel: string;
  zoomGroupAria: string;
  zoomOut: string;
  zoomIn: string;
  zoomResetTitle: string;
  zoomLevelAria: string;
  collapseAll: string;
  expandAll: string;
  noGroupsToExpand: string;
  collapseShort: string;
  expandShort: string;
  clearFilters: string;
  clearFiltersShort: string;
  testamentOTLong: string;
  testamentNTLong: string;
  testamentMixed: string;
  chapterShort: string;
  eventCardAria: string;
  timelineRegionAria: string;
  yearBC: string;
  yearAD: string;
  beforeTime: string;
  beforeYear: string;
  bc: string;
  ad: string;
  collapsePillAria: string;
  collapsePill: string;
  emptyTitle: string;
  emptyText: string;
  eventProgress: string;
  hintDrag: string;
  hintZoom: string;
  backToTop: string;
  zoomInTimelineAria: string;
  zoomResetAria: string;
  zoomOutTimelineAria: string;
  eraKicker: string;
  interludeKicker: string;
  interludeTitle: string;
  interludeSub: string;
  ribbonStackTitle: string;
  stackAria: string;
  stackTitle: string;
  stackCount: string;
  stackMore: string;
  stackExpand: string;
  readerLoadingBookAria: string;
  loading: string;
  readerCloseAria: string;
  readerBack: string;
  readerClose: string;
  readerPrevEventAria: string;
  readerNextEventAria: string;
  readerPrevEventTitle: string;
  readerNextEventTitle: string;
  readerFirstEvent: string;
  readerLastEvent: string;
  readerEventKicker: string;
  readerVerseKicker: string;
  readerSpanDuration: string;
  countVerses: string;
  countEvents: string;
  readerSectionLabel: string;
  readerPrevChapterInEventAria: string;
  readerNextChapterInEventAria: string;
  readerSelectChapterAria: string;
  chapterN: string;
  readerOpenChapterAria: string;
  readerChaptersInEvent: string;
  readerPrevChapterAria: string;
  readerNextChapterAria: string;
  readerLoadError: string;
  retry: string;
  readerRelatedAria: string;
  readerRelatedKickerEvent: string;
  readerRelatedKickerChapter: string;
  readerRelatedTitleEvent: string;
  readerRelatedTitleChapter: string;
  readerRelatedEmptyEvent: string;
  readerRelatedEmptyChapter: string;
  readerPrevEventLabel: string;
  readerNextEventLabel: string;
  readerFooter: string;
  readerEndsAt: string;
  bibleFallback: string;
  bookFallback: string;
  searchPlaceholder: string;
  searchInputAria: string;
  searchClearAria: string;
  searchSuggestionsTitle: string;
  searchIntro: string;
  searchIntroVerses: string;
  searchTipYearLabel: string;
  searchTipYearText: string;
  searchTipBookLabel: string;
  searchTipBookText: string;
  searchTipPersonLabel: string;
  searchTipPersonText: string;
  searchTipPhraseLabel: string;
  searchTipPhraseText: string;
  searchGroupEvents: string;
  searchGroupBooks: string;
  searchGroupActions: string;
  searchGroupVerses: string;
  searchYearBC: string;
  searchYearAD: string;
  searchYearBoth: string;
  searchSearchingHint: string;
  searchLoadingText: string;
  searchLoadError: string;
  searchNeedMoreVerse: string;
  searchNeedMore: string;
  searchNoResults: string;
  searchNoResultsText: string;
  searchBookSub: string;
  searchFilterTitle: string;
  searchFilterSub: string;
  searchShowing: string;
  searchFooter: string;
  searchKeyNav: string;
  searchKeyOpen: string;
}

export interface TimelineStats {
  books: number;
  chapters: number;
  verses: number;
  events: number;
  eras: number;
  oldTestamentBooks: number;
  newTestamentBooks: number;
}

export interface TimelineMeta {
  id: string;
  language: string;
  languageName: string;
  translationName: string;
  shortName: string;
  numberLocale: string;
  title: string;
  pageTitle: string;
  pageDescription: string;
  source: string;
  sourceTimeline: string;
  searchSuggestions: string[];
  ui: UiStrings;
  stats: TimelineStats;
  textHash: string;
}

export interface TimelineData {
  meta: TimelineMeta;
  eras: Era[];
  books: BookMeta[];
  events: TimelineEvent[];
}

export interface TranslationCatalogEntry {
  id: string;
  language: string;
  languageName: string;
  translationName: string;
  shortName: string;
  numberLocale: string;
  timeline: string;
  booksBase: string;
  stats: TimelineStats;
}

export interface TranslationsCatalog {
  default: string;
  structureHash: string;
  translations: TranslationCatalogEntry[];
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
