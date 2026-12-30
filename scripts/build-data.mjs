// Builds all client/static data for the Bible Timeline app from
// `public/data/vietnamese_traditional_version.json` (build-time-only source)
// + the curated timeline (BibleHub-based).
// Run with: node scripts/build-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const OUT_PUBLIC = path.join(ROOT, 'public', 'data');
const OUT_BOOKS = path.join(OUT_PUBLIC, 'books');
// Source Bible JSON lives next to the generated data, but is only read here
// (and by the ad-hoc check-*.mjs scripts) — never by the running app.
const SOURCE_BIBLE = path.join(OUT_PUBLIC, 'vietnamese_traditional_version.json');

/* ------------------------------------------------------------------ */
/* Book metadata (matches Vietnamese Bible 1926 book names in JSON)    */
/* ------------------------------------------------------------------ */
const BOOK_META = [
  ['Sáng-thế Ký', 'Sáng-thế Ký'],
  ['Xuất Ê-díp-tô Ký', 'Xuất Ê-díp-tô'],
  ['Lê-vi Ký', 'Lê-vi'],
  ['Dân-số Ký', 'Dân-số'],
  ['Phục-truyền Luật-lệ Ký', 'Phục-truyền'],
  ['Giô-suê', 'Giô-suê'],
  ['Các Quan Xét', 'Quan Xét'],
  ['Ru-tơ', 'Ru-tơ'],
  ['I Sa-mu-ên', 'I Sa-mu-ên'],
  ['II Sa-mu-ên', 'II Sa-mu-ên'],
  ['I Các Vua', 'I Các Vua'],
  ['II Các Vua', 'II Các Vua'],
  ['I Sử-ký', 'I Sử-ký'],
  ['II Sử-ký', 'II Sử-ký'],
  ['E-xơ-ra', 'E-xơ-ra'],
  ['Nê-hê-mi', 'Nê-hê-mi'],
  ['Ê-xơ-tê', 'Ê-xơ-tê'],
  ['Gióp', 'Gióp'],
  ['Thi-thiên', 'Thi-thiên'],
  ['Châm-ngôn', 'Châm-ngôn'],
  ['Truyền-đạo', 'Truyền-đạo'],
  ['Nhã-ca', 'Nhã-ca'],
  ['Ê-sai', 'Ê-sai'],
  ['Giê-rê-mi', 'Giê-rê-mi'],
  ['Ca-thương', 'Ca-thương'],
  ['Ê-xê-chi-ên', 'Ê-xê-chi-ên'],
  ['Đa-ni-ên', 'Đa-ni-ên'],
  ['Ô-sê', 'Ô-sê'],
  ['Giô-ên', 'Giô-ên'],
  ['A-mốt', 'A-mốt'],
  ['Áp-đia', 'Áp-đia'],
  ['Giô-na', 'Giô-na'],
  ['Mi-chê', 'Mi-chê'],
  ['Na-hum', 'Na-hum'],
  ['Ha-ba-cúc', 'Ha-ba-cúc'],
  ['Sô-phô-ni', 'Sô-phô-ni'],
  ['A-ghê', 'A-ghê'],
  ['Xa-cha-ri', 'Xa-cha-ri'],
  ['Ma-la-chi', 'Ma-la-chi'],
  ['Ma-thi-ơ', 'Ma-thi-ơ'],
  ['Mác', 'Mác'],
  ['Lu-ca', 'Lu-ca'],
  ['Giăng', 'Giăng'],
  ['Công-vụ các Sứ-đồ', 'Công-vụ'],
  ['Rô-ma', 'Rô-ma'],
  ['I Cô-rinh-tô', 'I Cô-rinh-tô'],
  ['II Cô-rinh-tô', 'II Cô-rinh-tô'],
  ['Ga-la-ti', 'Ga-la-ti'],
  ['Ê-phê-sô', 'Ê-phê-sô'],
  ['Phi-líp', 'Phi-líp'],
  ['Cô-lô-se', 'Cô-lô-se'],
  ['I Tê-sa-lô-ni-ca', 'I Tê-sa-lô-ni-ca'],
  ['II Tê-sa-lô-ni-ca', 'II Tê-sa-lô-ni-ca'],
  ['I Ti-mô-thê', 'I Ti-mô-thê'],
  ['II Ti-mô-thê', 'II Ti-mô-thê'],
  ['Tít', 'Tít'],
  ['Phi-lê-môn', 'Phi-lê-môn'],
  ['Hê-bơ-rơ', 'Hê-bơ-rơ'],
  ['Gia-cơ', 'Gia-cơ'],
  ['I Phi-e-rơ', 'I Phi-e-rơ'],
  ['II Phi-e-rơ', 'II Phi-e-rơ'],
  ['I Giăng', 'I Giăng'],
  ['II Giăng', 'II Giăng'],
  ['III Giăng', 'III Giăng'],
  ['Giu-đe', 'Giu-đe'],
  ['Khải-huyền', 'Khải-huyền'],
];

/* ------------------------------------------------------------------ */
/* Eras (historical periods)                                           */
/* ------------------------------------------------------------------ */
const ERAS = [
  {
    id: 'primordial',
    name: 'Khởi nguyên',
    subtitle: 'Sáng tạo, sa ngã, nước lụt & Tháp Ba-bên',
    rangeLabel: 'Trước 2091 TCN',
    num: 'I',
  },
  {
    id: 'patriarchs',
    name: 'Các Tổ phụ',
    subtitle: 'Áp-ra-ham, Y-sác, Gia-cốp và Giô-sép',
    rangeLabel: '2091 – 1806 TCN',
    num: 'II',
  },
  {
    id: 'exodus',
    name: 'Xuất Ê-díp-tô & Đồng vắng',
    subtitle: 'Môi-se, Giao ước tại Si-nai và hành trình 40 năm',
    rangeLabel: '1806 – 1407 TCN',
    num: 'III',
  },
  {
    id: 'conquest',
    name: 'Tiến vào Đất hứa và Các Quan xét',
    subtitle: 'Giô-suê, các quan xét và buổi đầu của chế độ quân chủ',
    rangeLabel: '1406 – 1043 TCN',
    num: 'IV',
  },
  {
    id: 'united',
    name: 'Vương quốc Thống nhất',
    subtitle: 'Sau-lơ, Đa-vít và Sa-lô-môn',
    rangeLabel: '1043 – 931 TCN',
    num: 'V',
  },
  {
    id: 'divided',
    name: 'Vương quốc Chia đôi',
    subtitle: 'Các vua Y-sơ-ra-ên và Giu-đa; các tiên tri',
    rangeLabel: '931 – 586 TCN',
    num: 'VI',
  },
  {
    id: 'exile',
    name: 'Lưu đày & Hồi hương',
    subtitle: 'Đa-ni-ên, Ê-xê-chi-ên, E-xơ-ra, Nê-hê-mi và Ê-xơ-tê',
    rangeLabel: '586 – 430 TCN',
    num: 'VII',
  },
  {
    id: 'jesus',
    name: 'Chúa Giê-xu & Tin Lành',
    subtitle: 'Giáng sinh, chức vụ, sự chết và sự sống lại',
    rangeLabel: '6 TCN – 30 SCN',
    num: 'VIII',
  },
  {
    id: 'church',
    name: 'Hội Thánh sơ khai',
    subtitle: 'Công-vụ các Sứ-đồ, các thư tín và Khải-huyền',
    rangeLabel: '30 – 95 SCN',
    num: 'IX',
  },
];
const ERA_IDS = ERAS.map((e) => e.id);

/* ------------------------------------------------------------------ */
/* English book aliases in the source timeline -> book id (1..66)      */
/* ------------------------------------------------------------------ */
const ALIASES = [
  ['Genesis', 1], ['Exodus', 2], ['Leviticus', 3], ['Numbers', 4], ['Deuteronomy', 5],
  ['Joshua', 6], ['Judges', 7], ['Ruth', 8], ['1 Samuel', 9], ['2 Samuel', 10],
  ['1 Kings', 11], ['2 Kings', 12], ['1 Chronicles', 13], ['2 Chronicles', 14],
  ['Ezra', 15], ['Nehemiah', 16], ['Esther', 17], ['Job', 18], ['Psalms', 19], ['Psalm', 19],
  ['Proverbs', 20], ['Ecclesiastes', 21], ['Songs', 22], ['Isaiah', 23], ['Jeremiah', 24],
  ['Lamentations', 25], ['Ezekiel', 26], ['Daniel', 27], ['Hosea', 28], ['Joel', 29],
  ['Amos', 30], ['Obadiah', 31], ['Jonah', 32], ['Micah', 33], ['Nahum', 34],
  ['Habakkuk', 35], ['Zephaniah', 36], ['Haggai', 37], ['Zechariah', 38], ['Malachi', 39],
  ['Matthew', 40], ['Mark', 41], ['Luke', 42], ['John', 43], ['Acts', 44], ['Romans', 45],
  ['1 Corinthians', 46], ['2 Corinthians', 47], ['Galatians', 48], ['Ephesians', 49],
  ['Philippians', 50], ['Colossians', 51], ['1 Thess.', 52], ['2 Thess.', 53],
  ['1 Thessalonians', 52], ['2 Thessalonians', 53], ['1 Timothy', 54], ['2 Timothy', 55],
  ['Titus', 56], ['Philemon', 57], ['Hebrews', 58], ['James', 59], ['1 Peter', 60],
  ['2 Peter', 61], ['1 John', 62], ['2 John', 63], ['3 John', 64], ['Jude', 65],
  ['Revelation', 66],
];
// Longest names first; "1 Samuel" before "Samuel"-like partial matches.
const ALIAS_SORTED = [...ALIASES].sort((a, b) => b[0].length - a[0].length);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const BOOK_RE = new RegExp(
  `(?<![A-Za-z0-9])(${ALIAS_SORTED.map(([n]) => escapeRe(n)).join('|')})(?![A-Za-z])`,
  'g',
);
const aliasToId = new Map(ALIAS_SORTED.map(([n, id]) => [n, id]));

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const toAsciiKey = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

const slugify = (s) =>
  toAsciiKey(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function parseYearToken(token, title) {
  const t = token.replace(/\uFEFF/g, '').trim();
  if (/^Before Time$/i.test(t)) return { year: null, before: false, prologue: true };
  let m = t.match(/^Before\s+(\d+)\s+BC$/i);
  if (m) return { year: -Number(m[1]), before: true, prologue: false };
  m = t.match(/^(\d+)\s+BC$/i);
  if (m) return { year: -Number(m[1]), before: false, prologue: false };
  m = t.match(/^(\d+)\s+AD$/i);
  if (m) return { year: Number(m[1]), before: false, prologue: false };
  throw new Error(`Unparseable year token: ${JSON.stringify(token)} (${title})`);
}

/**
 * Parse references into chapter lists and keep explicit verse starts so shared
 * chapters can be divided into non-overlapping event ranges later.
 */
function parseRefString(raw, bookChapterCounts) {
  const matches = [...raw.matchAll(BOOK_RE)];
  if (!matches.length) throw new Error(`No book found in reference: ${raw}`);
  const byBook = new Map();
  const verseStarts = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const bookId = aliasToId.get(m[1]);
    let spec = raw.slice(m.index + m[0].length, i + 1 < matches.length ? matches[i + 1].index : raw.length);
    for (const verseMatch of spec.matchAll(/(\d+)\s*:\s*(\d+)(?:\s*[-–]\s*(\d+))?/g)) {
      const c = Number(verseMatch[1]);
      const start = Number(verseMatch[2]);
      const end = verseMatch[3] ? Number(verseMatch[3]) : start;
      // The source uses "4:44 - 31" to mean chapters 4–31, not verses 44–31.
      if (end < start) {
        if (bookId === 5 && c === 4 && start === 44 && end === 31) {
          verseStarts.push({ b: bookId, c, start, end: start });
        }
        continue;
      }
      verseStarts.push({ b: bookId, c, start, end });
    }
    // Preserve the source's "Deuteronomy 4:44 - 31" chapter-range notation.
    spec = spec.replace(/(\d+)\s*:\s*(\d+)\s*[-–]\s*(\d+)(?!\s*:)/g, (_, c, start, end) =>
      Number(end) < Number(start) ? `${c} - ${end}` : `${c}`,
    );
    // Remove remaining verse designators ("12:10", "4:44 - 45")
    spec = spec.replace(/\s*:\s*\d+(?:\s*[-–]\s*\d+)?/g, '');
    spec = spec.replace(/\([^)]*\)/g, ' ');
    const chs = new Set();
    const numRe = /(\d+)(?:\s*[-–]\s*(\d+))?/g;
    let mm;
    while ((mm = numRe.exec(spec))) {
      const a = Number(mm[1]);
      const b = mm[2] ? Number(mm[2]) : a;
      if (b < a) throw new Error(`Descending chapter range in ${raw}`);
      for (let c = a; c <= b; c++) chs.add(c);
    }
    if (!chs.size) throw new Error(`No chapters parsed for "${m[1]}" in ${raw}`);
    const max = bookChapterCounts[bookId - 1];
    for (const c of chs) {
      if (c < 1 || c > max) throw new Error(`Chapter ${c} out of range for book ${bookId} in ${raw}`);
    }
    if (!byBook.has(bookId)) byBook.set(bookId, new Set());
    for (const c of chs) byBook.get(bookId).add(c);
  }
  return {
    refs: [...byBook.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([b, set]) => ({ b, chs: [...set].sort((x, y) => x - y) })),
    verseStarts: verseStarts.filter((v, i, all) =>
      all.findIndex((item) => item.b === v.b && item.c === v.c && item.start === v.start && item.end === v.end) === i,
    ),
  };
}

function yearLabel(year, before = false) {
  if (year === null) return 'Trước thời gian';
  const abs = Math.abs(year);
  if (year < 0) return before ? `Trước ${abs} TCN` : `${abs} TCN`;
  return `${abs} SCN`;
}

function eraForEvent(ev) {
  if (ev.prologue) return 'primordial';
  if (!ev.extra) {
    if (ev.n >= 524) return 'church';
    if (ev.n >= 474 && ev.n <= 523) return 'jesus';
  }
  const y = ev.year;
  if (y <= -2092) return 'primordial';
  if (y <= -1807) return 'patriarchs';
  if (y <= -1407) return 'exodus';
  if (y <= -1044) return 'conquest'; // 1050 Mizpeh still belongs to the judges era
  if (y <= -932) return 'united'; // 1043 Saul ... 939 Solomon
  if (y <= -587) return 'divided'; // 931 division ... 588 siege
  return 'exile'; // 586 fall ... 430 Malachi
}

/* ------------------------------------------------------------------ */
/* 1. Load & validate the Bible JSON                                   */
/* ------------------------------------------------------------------ */
const rawJson = fs.readFileSync(SOURCE_BIBLE, 'utf8');
const bible = JSON.parse(rawJson);
if (bible.books.length !== 66) throw new Error(`Expected 66 books, got ${bible.books.length}`);

fs.mkdirSync(OUT_BOOKS, { recursive: true });
const bookChapterCounts = [];
const bookStats = [];
let totalChapters = 0;
let totalVerses = 0;
const hash = crypto.createHash('sha256');

for (let i = 0; i < bible.books.length; i++) {
  const src = bible.books[i];
  const [name, short] = BOOK_META[i];
  if (src.name !== name) {
    throw new Error(`Book ${i + 1} name mismatch: JSON="${src.name}" expected="${name}"`);
  }
  const testament = i < 39 ? 'OT' : 'NT';
  const chapters = src.chapters.map((ch) => {
    if (!Array.isArray(ch.verses) || !ch.verses.length) throw new Error(`Empty chapter in ${name} ${ch.chapter}`);
    return {
      c: ch.chapter,
      v: ch.verses.map((v) => {
        if (typeof v.text !== 'string' || typeof v.verse !== 'number') {
          throw new Error(`Bad verse in ${name} ${ch.chapter}`);
        }
        // The source uses Latin capital Eth (Ð U+00D0) in place of Vietnamese Đ (U+0110).
        // Normalise the single letter for correct Vietnamese typography (no text removed).
        // Some verses also carry the source's own verse-number markers, e.g. "(30:2) ..."
        // or "... (20:43) ...". They duplicate the chapter:verse id the app renders
        // (and break the first-letter drop cap when they lead the text), so strip them.
        const text = v.text
          .replace(/\u00D0/g, '\u0110')
          .replace(/^\s*\(\s*\d+\s*[:\-–]\s*\d+\s*\)\s*/, '')
          .replace(/\s*\(\s*\d+\s*[:\-–]\s*\d+\s*\)\s*/g, ' ')
          .trim();
        if (!text) throw new Error(`Empty verse text in ${name} ${ch.chapter}:${v.verse}`);
        if (/\(\s*\d+\s*[:\-–]\s*\d+\s*\)/.test(text)) {
          throw new Error(`Unstripped verse marker in ${name} ${ch.chapter}:${v.verse}`);
        }
        hash.update(`${i}|${ch.chapter}|${v.verse}|${text}\n`);
        return [v.verse, text];
      }),
    };
  });
  // verify chapter numbering is contiguous
  chapters.forEach((c, idx) => {
    if (c.c !== idx + 1) throw new Error(`Chapter numbering gap in ${name}`);
  });
  const chCount = chapters.length;
  const vCount = chapters.reduce((s, c) => s + c.v.length, 0);
  bookChapterCounts.push(chCount);
  bookStats.push({
    id: i + 1,
    name,
    short,
    testament,
    chapters: chCount,
    verses: vCount,
  });
  totalChapters += chCount;
  totalVerses += vCount;
  const payload = { id: i + 1, name, short, testament, chapters };
  fs.writeFileSync(path.join(OUT_BOOKS, `${i + 1}.json`), JSON.stringify(payload), 'utf8');
}
if (totalChapters !== 1189 || totalVerses !== 31102) {
  throw new Error(`Unexpected totals: chapters=${totalChapters} verses=${totalVerses}`);
}
console.log(`Bible: ${bible.books.length} books, ${totalChapters} chapters, ${totalVerses} verses -> public/data/books/*.json`);

/* ------------------------------------------------------------------ */
/* 2. Translation file (Vietnamese titles + optional span end year)    */
/* ------------------------------------------------------------------ */
const viDir = path.join(ROOT, 'scripts', 'vi');
const viLines = [];
for (const f of fs.readdirSync(viDir).filter((f) => /^part\d+\.txt$/.test(f)).sort()) {
  for (const line of fs.readFileSync(path.join(viDir, f), 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    viLines.push(line);
  }
}
const viMap = new Map();
for (const line of viLines) {
  const [idxStr, title, spanStr] = line.split('|');
  const idx = Number(idxStr);
  if (!Number.isInteger(idx)) throw new Error(`Bad translation index in line: ${line}`);
  if (viMap.has(idx)) throw new Error(`Duplicate translation index ${idx}`);
  let endYear = null;
  if (spanStr && spanStr.trim()) {
    endYear = Number(spanStr.trim());
    if (!Number.isFinite(endYear)) throw new Error(`Bad span value "${spanStr}" for #${idx}`);
  }
  viMap.set(idx, { title: (title || '').trim(), endYear });
}

/* ------------------------------------------------------------------ */
/* 3. Parse the source timeline                                        */
/* ------------------------------------------------------------------ */
const srcLines = fs
  .readFileSync(path.join(ROOT, 'scripts', 'timeline-source.txt'), 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.trim());
if (srcLines.length !== 583) throw new Error(`Expected 583 source events, got ${srcLines.length}`);
const missingVi = [];
for (let i = 1; i <= srcLines.length; i++) {
  const v = viMap.get(i);
  if (!v || !v.title) missingVi.push(i);
}
if (missingVi.length) throw new Error(`Missing Vietnamese titles for: ${missingVi.join(', ')}`);

const events = [];
let prevYear = -Infinity;
for (let i = 0; i < srcLines.length; i++) {
  const n = i + 1;
  const [yearTok, titleEn, refRaw] = srcLines[i].split('\t');
  const yt = parseYearToken(yearTok, titleEn);
  if (yt.year !== null) {
    if (yt.year < prevYear) console.warn(`  ! non-monotonic year at #${n}: ${yt.year} < ${prevYear}`);
    prevYear = yt.year;
  }
    const parsedRefs = parseRefString(refRaw, bookChapterCounts);
    const refs = parsedRefs.refs;
  const books = refs.map((r) => r.b);
  const testament = books.every((b) => b <= 39) ? 'OT' : books.every((b) => b >= 40) ? 'NT' : 'MIXED';
  const vi = viMap.get(n);
  let endYear = yt.prologue ? null : yt.year;
  if (!yt.prologue && vi.endYear !== null) {
    if (vi.endYear <= yt.year) throw new Error(`Span end for #${n} must be > start year`);
    endYear = vi.endYear;
  }
  const ev = {
    id: '',
    n,
    year: yt.year,
    endYear,
    before: yt.before,
    prologue: yt.prologue,
    title: vi.title,
      titleEn: titleEn.trim(),
      refRaw: refRaw.trim(),
      refs,
      verseStarts: parsedRefs.verseStarts,
    books,
    testament,
    era: '',
    order: n,
    extra: false,
  };
  ev.era = eraForEvent(ev);
  events.push(ev);
}

/* ------------------------------------------------------------------ */
/* 4. Extra events so that every chapter is covered                    */
/* ------------------------------------------------------------------ */
const extraPath = path.join(viDir, 'extra.txt');
const extras = [];
if (fs.existsSync(extraPath)) {
  for (const line of fs.readFileSync(extraPath, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [afterStr, yearStr, title, refRaw] = line.split('|');
    extras.push({ after: Number(afterStr), year: Number(yearStr), title: title.trim(), refRaw: refRaw.trim() });
  }
}

// map each event's year/order for era computation of extras
let extraSerial = 0;
for (const ex of extras) {
  extraSerial += 1;
    const parsedRefs = parseRefString(ex.refRaw, bookChapterCounts);
    const refs = parsedRefs.refs;
  const books = refs.map((r) => r.b);
  const testament = books.every((b) => b <= 39) ? 'OT' : books.every((b) => b >= 40) ? 'NT' : 'MIXED';
  const ev = {
    id: '',
    n: 1000 + extraSerial,
    year: ex.year,
    endYear: ex.year,
    before: false,
    prologue: false,
    title: ex.title,
      titleEn: '',
      refRaw: ex.refRaw,
      refs,
      verseStarts: parsedRefs.verseStarts,
    books,
    testament,
    era: '',
    order: ex.after + (extraSerial % 100) / 100,
    extra: true,
  };
  ev.era = eraForEvent(ev);
  events.push(ev);
}

/* ------------------------------------------------------------------ */
/* 5. Split shared chapters at explicit verse starts                    */
/* ------------------------------------------------------------------ */
const verseCounts = bible.books.map((book) => book.chapters.map((ch) => ch.verses.length));
const chapterGroups = new Map();
for (const ev of events) {
  for (const ref of ev.refs) {
    for (const c of ref.chs) {
      const anchors = ev.verseStarts.filter((v) => v.b === ref.b && v.c === c);
      for (const anchor of anchors) {
        if (anchor.start < 1 || anchor.end > (verseCounts[ref.b - 1]?.[c - 1] ?? 0)) {
          throw new Error(`Verse range ${ref.b}:${c}:${anchor.start}-${anchor.end} is out of range in ${ev.refRaw}`);
        }
      }
      const key = `${ref.b}:${c}`;
      if (!chapterGroups.has(key)) chapterGroups.set(key, []);
      const starts = anchors.length ? anchors : [{ start: 1, end: 1, b: ref.b, c }];
      for (const anchor of starts) {
        chapterGroups.get(key).push({
          ref,
          b: ref.b,
          c,
          start: anchor.start,
          anchor,
        });
      }
    }
  }
}

for (const entries of chapterGroups.values()) {
  // Psalms collections intentionally overlap individual psalms/authorship groups.
  if (entries[0].b === 19) continue;
  const maxVerse = verseCounts[entries[0].b - 1][entries[0].c - 1];
  const uniqueStarts = [...new Set(entries.map((entry) => entry.start))].sort((a, b) => a - b);
  if (uniqueStarts.length < 2) continue;

  // If all references are verse-specific, the earliest one also owns any
  // preceding verses so the chapter remains completely reachable.
  const hasWholeChapterRef = entries.some((entry) => entry.anchor.start === 1 && entry.anchor.end === 1);
  if (!hasWholeChapterRef && uniqueStarts[0] > 1) {
    const first = uniqueStarts[0];
    for (const entry of entries) if (entry.start === first) entry.start = 1;
  }
  const starts = [...new Set(entries.map((entry) => entry.start))].sort((a, b) => a - b);
  for (const entry of entries) {
    const startIndex = starts.indexOf(entry.start);
    const nextStart = starts[startIndex + 1] ?? maxVerse + 1;
    const explicitEnd = entry.anchor.end > entry.anchor.start ? entry.anchor.end : maxVerse;
    const end = Math.min(nextStart - 1, explicitEnd);
    if (end < entry.start) continue;
    if (!entry.ref.ranges) entry.ref.ranges = [];
    entry.ref.ranges.push({ c: entry.c, start: entry.start, end });
  }
}
for (const ev of events) {
  delete ev.verseStarts;
  for (const ref of ev.refs) {
    if (ref.ranges) ref.ranges.sort((a, b) => a.c - b.c || a.start - b.start);
  }
}

// Sort: prologue first, then year, then order
events.sort((a, b) => {
  if (a.prologue !== b.prologue) return a.prologue ? -1 : 1;
  if (a.year !== null && b.year !== null && a.year !== b.year) return a.year - b.year;
  return a.order - b.order;
});
events.forEach((ev, i) => {
  ev.i = i; // final chronological index
  ev.id = ev.extra ? `x${String(ev.n - 1000).padStart(3, '0')}` : `e${String(ev.n).padStart(3, '0')}`;
  delete ev.n;
});

/* ------------------------------------------------------------------ */
/* 6. Coverage validation                                              */
/* ------------------------------------------------------------------ */
const coverage = Array.from({ length: 66 }, () => new Set());
for (const ev of events) for (const r of ev.refs) for (const c of r.chs) coverage[r.b - 1].add(c);
const missing = [];
for (let b = 0; b < 66; b++) {
  for (let c = 1; c <= bookChapterCounts[b]; c++) {
    if (!coverage[b].has(c)) missing.push(`${BOOK_META[b][0]} ${c}`);
  }
}

/* ------------------------------------------------------------------ */
/* 7. Write timeline.json                                              */
/* ------------------------------------------------------------------ */
fs.mkdirSync(OUT_PUBLIC, { recursive: true });
const timeline = {
  meta: {
    title: 'Thánh Kinh Niên Biểu',
    source: 'public/data/vietnamese_traditional_version.json',
    sourceTimeline: 'biblehub.com/timeline (ước tính)',
    stats: {
      books: 66,
      chapters: totalChapters,
      verses: totalVerses,
      events: events.length,
      eras: ERAS.length,
      oldTestamentBooks: 39,
      newTestamentBooks: 27,
    },
    textHash: hash.digest('hex'),
  },
  eras: ERAS,
  books: bookStats,
  events,
};
fs.writeFileSync(path.join(OUT_PUBLIC, 'timeline.json'), JSON.stringify(timeline), 'utf8');
console.log(`Timeline: ${events.length} events (${extras.length} extra) -> public/data/timeline.json (${(JSON.stringify(timeline).length / 1024).toFixed(0)} KB)`);

if (missing.length) {
  console.error(`UNCOVERED CHAPTERS (${missing.length}): ${missing.join('; ')}`);
  process.exitCode = 1;
} else {
  console.log('Coverage OK: every chapter of all 66 books is referenced by at least one timeline event.');
}

const eraCounts = {};
for (const ev of events) eraCounts[ev.era] = (eraCounts[ev.era] || 0) + 1;
console.log('Events per era:', ERA_IDS.map((id) => `${id}=${eraCounts[id] || 0}`).join(', '));
const spans = events.filter((e) => e.endYear !== null && e.endYear > e.year);
console.log(`Spanning events: ${spans.length}`);
console.log('Example:', JSON.stringify(events[13]));
