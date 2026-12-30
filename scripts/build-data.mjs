// Builds all client/static data for the Bible Timeline app from the curated
// canonical timeline (shared structure) + one source Bible JSON per translation.
//
// Layout:
//   scripts/timeline-source.txt            canonical events (year, titleEn, ref)
//   scripts/timeline-structure.json        canonical spans + extra events
//   scripts/translations/<id>/
//     translation.json                     metadata, book names, eras, UI strings
//     part*.txt                            event titles: `eventKey|title`
//     extra.txt                            extra event titles: `x001|title`
//   public/data/<id>/<source>.json         source of truth (read here only)
//   public/data/<id>/timeline.json         generated
//   public/data/<id>/books/<n>.json        generated
//   public/data/translations.json          generated catalog
//
// Run with: node scripts/build-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const PUBLIC_DATA = path.join(ROOT, 'public', 'data');
const TRANSLATIONS_DIR = path.join(ROOT, 'scripts', 'translations');
const SOURCE_TIMELINE = path.join(ROOT, 'scripts', 'timeline-source.txt');
const STRUCTURE_FILE = path.join(ROOT, 'scripts', 'timeline-structure.json');

const ERA_IDS = [
  'primordial',
  'patriarchs',
  'exodus',
  'conquest',
  'united',
  'divided',
  'exile',
  'jesus',
  'church',
];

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
/* 1. Load every translation config + Bible source, validate sources   */
/* ------------------------------------------------------------------ */
const translationDirs = fs
  .readdirSync(TRANSLATIONS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

if (!translationDirs.length) throw new Error('No translations found under scripts/translations');

function signatureOf(normalizedBooks) {
  return normalizedBooks.map((b) => b.chapters.map((c) => c.v.length));
}

function normalizeVerseText(text, where) {
  // The Vietnamese source uses Latin capital Eth (Ð U+00D0) in place of
  // Vietnamese Đ (U+0110). Normalise the single letter for correct typography.
  // Some verses also carry the source's own verse-number markers, e.g. "(30:2) ..."
  // or "... (20:43) ...". They duplicate the chapter:verse id the app renders
  // (and break the first-letter drop cap when they lead the text), so strip them.
  const out = String(text)
    .replace(/\u00D0/g, '\u0110')
    .replace(/^\s*\(\s*\d+\s*[:\-–]\s*\d+\s*\)\s*/, '')
    .replace(/\s*\(\s*\d+\s*[:\-–]\s*\d+\s*\)\s*/g, ' ')
    .trim();
  if (!out) throw new Error(`Empty verse text in ${where}`);
  if (/\(\s*\d+\s*[:\-–]\s*\d+\s*\)/.test(out)) {
    throw new Error(`Unstripped verse marker in ${where}`);
  }
  return out;
}

const translations = [];
for (const dir of translationDirs) {
  const dirPath = path.join(TRANSLATIONS_DIR, dir);
  const configPath = path.join(dirPath, 'translation.json');
  if (!fs.existsSync(configPath)) throw new Error(`Missing translation.json in scripts/translations/${dir}`);
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (config.id !== dir) throw new Error(`Translation id mismatch: folder="${dir}" config="${config.id}"`);
  if (!/^[a-z0-9_]+$/.test(config.id)) {
    throw new Error(`Translation id "${config.id}" must use lowercase letters, digits and underscores only`);
  }
  for (const field of ['language', 'languageName', 'translationName', 'shortName', 'numberLocale', 'sourceFile', 'title', 'pageTitle', 'pageDescription', 'sourceTimeline']) {
    if (typeof config[field] !== 'string' || !config[field].trim()) {
      throw new Error(`Translation ${dir}: missing string field "${field}"`);
    }
  }
  if (!Array.isArray(config.books) || config.books.length !== 66) {
    throw new Error(`Translation ${dir}: expected 66 book names`);
  }
  if (!Array.isArray(config.eras) || config.eras.length !== ERA_IDS.length) {
    throw new Error(`Translation ${dir}: expected ${ERA_IDS.length} eras`);
  }
  config.eras.forEach((era, i) => {
    if (era.id !== ERA_IDS[i]) throw new Error(`Translation ${dir}: era[${i}].id must be "${ERA_IDS[i]}"`);
    for (const f of ['name', 'subtitle', 'rangeLabel', 'num']) {
      if (typeof era[f] !== 'string' || !era[f].trim()) throw new Error(`Translation ${dir}: era ${era.id} missing "${f}"`);
    }
  });
  if (!config.ui || typeof config.ui !== 'object') throw new Error(`Translation ${dir}: missing ui strings`);
  for (const [k, v] of Object.entries(config.ui)) {
    if (typeof v !== 'string' || !v.length) throw new Error(`Translation ${dir}: ui.${k} must be a non-empty string`);
  }
  if (!Array.isArray(config.searchSuggestions) || !config.searchSuggestions.length) {
    throw new Error(`Translation ${dir}: missing searchSuggestions`);
  }

  const dataDir = path.join(PUBLIC_DATA, dir);
  const sourceFile = path.resolve(dataDir, config.sourceFile);
  if (!sourceFile.startsWith(path.resolve(dataDir) + path.sep)) {
    throw new Error(`Translation ${dir}: sourceFile escapes its data folder`);
  }
  const bible = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
  if (!Array.isArray(bible.books) || bible.books.length !== 66) {
    throw new Error(`Translation ${dir}: expected 66 books in source, got ${bible.books?.length}`);
  }

  const hash = crypto.createHash('sha256');
  const normalized = [];
  const bookStats = [];
  let totalChapters = 0;
  let totalVerses = 0;
  let omittedVerses = 0;
  const omittedByChapter = new Map();
  const omittedRefs = [];

  for (let i = 0; i < bible.books.length; i++) {
    const src = bible.books[i];
    // Book entries are either `[name, short]` (source name == display name) or
    // `[sourceName, displayName, shortName]` when the source uses a different
    // language for book names (e.g. Korean KorRV sourced with English names).
    const entry = config.books[i];
    if (!Array.isArray(entry) || (entry.length !== 2 && entry.length !== 3)) {
      throw new Error(`Translation ${dir}: book ${i + 1} must be [name, short] or [sourceName, name, short]`);
    }
    const [sourceName, name, short] =
      entry.length === 3 ? [entry[0], entry[1], entry[2]] : [entry[0], entry[0], entry[1]];
    if (typeof sourceName !== 'string' || !sourceName.trim() || typeof name !== 'string' || !name.trim()) {
      throw new Error(`Translation ${dir}: empty book name for book ${i + 1}`);
    }
    if (typeof short !== 'string' || !short.trim()) throw new Error(`Translation ${dir}: empty short name for book ${i + 1}`);
    if (src.name !== sourceName) {
      throw new Error(`Translation ${dir}: book ${i + 1} name mismatch: JSON="${src.name}" config="${sourceName}"`);
    }
    if (!Array.isArray(src.chapters) || !src.chapters.length) {
      throw new Error(`Translation ${dir}: ${name} has no chapters`);
    }
    const testament = i < 39 ? 'OT' : 'NT';
    const chapters = [];
    src.chapters.forEach((ch, chIdx) => {
      if (ch.chapter !== chIdx + 1) throw new Error(`Chapter numbering gap in ${dir} ${name}`);
      if (!Array.isArray(ch.verses) || !ch.verses.length) throw new Error(`Empty chapter in ${dir} ${name} ${ch.chapter}`);
      const verses = [];
      const omittedHere = [];
      let lastVerse = 0;
      for (const v of ch.verses) {
        if (typeof v.text !== 'string' || !Number.isInteger(v.verse) || v.verse < 1) {
          throw new Error(`Bad verse in ${dir} ${name} ${ch.chapter}`);
        }
        if (v.verse <= lastVerse) {
          throw new Error(`Verse numbering must increase in ${dir} ${name} ${ch.chapter} (${v.verse} after ${lastVerse})`);
        }
        lastVerse = v.verse;
        // Some source editions keep verse numbers for omitted verses with an
        // empty text (e.g. Korean KorRV skips several KJV/VI verses and merges
        // the text into the adjacent verse). Treat those entries as omitted so
        // they never render as blank verses or pollute search/stats. Their verse
        // numbers remain recorded to validate range alignment against the
        // canonical translation.
        if (!v.text.trim()) {
          omittedVerses++;
          omittedHere.push(v.verse);
          omittedRefs.push({ b: i + 1, c: ch.chapter, v: v.verse });
          continue;
        }
        const text = normalizeVerseText(v.text, `${dir} ${name} ${ch.chapter}:${v.verse}`);
        hash.update(`${i}|${ch.chapter}|${v.verse}|${text}\n`);
        verses.push([v.verse, text]);
      }
      if (omittedHere.length) omittedByChapter.set(`${i + 1}:${ch.chapter}`, omittedHere);
      if (!verses.length) throw new Error(`Chapter ${name} ${ch.chapter} has no verse text in ${dir}`);
      chapters.push({ c: ch.chapter, v: verses });
    });
    const chCount = chapters.length;
    const vCount = chapters.reduce((s, c) => s + c.v.length, 0);
    normalized.push({ id: i + 1, name, short, testament, chapters });
    bookStats.push({ id: i + 1, name, short, testament, chapters: chCount, verses: vCount });
    totalChapters += chCount;
    totalVerses += vCount;
  }
  if (totalChapters !== 1189) {
    throw new Error(`Translation ${dir}: expected 1189 chapters, got ${totalChapters}`);
  }

  translations.push({
    config,
    dirPath,
    dataDir,
    normalized,
    bookStats,
    signature: signatureOf(normalized),
    totalChapters,
    totalVerses,
    omittedVerses,
    omittedByChapter,
    omittedRefs,
    verseCountDiffs: [],
    textHash: hash.digest('hex'),
  });
}

// Structural parity: every translation must have the same 66 books and the
// same chapter counts. Verse counts may legitimately differ between Bible
// versions (e.g. 3 John has 15 verses in Korean KorRV vs 14 in VI/EN); those
// differences are allowed as long as they are not in chapters split into
// verse ranges by the shared timeline (validated after the skeleton is built).
const defaults = translations.filter((tr) => tr.config.default === true);
if (defaults.length !== 1) throw new Error(`Expected exactly one translation with "default": true, got ${defaults.length}`);
const canonical = defaults[0];
const bookChapterCounts = canonical.signature.map((chs) => chs.length);
const verseCounts = canonical.signature;
for (const tr of translations) {
  if (tr === canonical) continue;
  if (tr.signature.length !== canonical.signature.length) {
    throw new Error(`Translation ${tr.config.id}: book count differs from ${canonical.config.id}`);
  }
  for (let b = 0; b < canonical.signature.length; b++) {
    const expectedChapters = canonical.signature[b].length;
    const actualChapters = tr.signature[b].length;
    if (actualChapters !== expectedChapters) {
      throw new Error(
        `Translation ${tr.config.id}: chapter count differs from ${canonical.config.id} at book ${b + 1} (${actualChapters} vs ${expectedChapters})`,
      );
    }
    for (let c = 0; c < expectedChapters; c++) {
      const expected = canonical.signature[b][c];
      const actual = tr.signature[b][c];
      if (actual !== expected) {
        tr.verseCountDiffs.push({ b: b + 1, c: c + 1, canonical: expected, actual });
      }
    }
  }
}
console.log(`Sources OK: ${translations.length} translations share 66 books and ${canonical.totalChapters} chapters`);
for (const tr of translations) {
  const notes = [];
  if (tr.omittedVerses) notes.push(`${tr.omittedVerses} empty source verse entries omitted`);
  if (tr.verseCountDiffs.length) {
    notes.push(
      `verse counts differ from ${canonical.config.id}: ${tr.verseCountDiffs
        .map((d) => `${d.b}:${d.c} ${d.actual} vs ${d.canonical}`)
        .join(', ')}`,
    );
  }
  if (notes.length) console.log(`  [${tr.config.id}] ${notes.join('; ')}`);
}

// UI dictionaries must share the same key set (so no string is left behind).
const canonicalUiKeys = Object.keys(canonical.config.ui).sort();
for (const tr of translations) {
  const keys = Object.keys(tr.config.ui).sort();
  if (JSON.stringify(keys) !== JSON.stringify(canonicalUiKeys)) {
    const missing = canonicalUiKeys.filter((k) => !keys.includes(k));
    const extra = keys.filter((k) => !canonicalUiKeys.includes(k));
    throw new Error(`Translation ${tr.config.id}: ui keys mismatch (missing=${missing.join(',')} extra=${extra.join(',')})`);
  }
}
const placeholderNames = (value) => [...String(value).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
for (const key of canonicalUiKeys) {
  const expected = placeholderNames(canonical.config.ui[key]);
  for (const tr of translations) {
    const actual = placeholderNames(tr.config.ui[key]);
    if (actual !== expected) {
      throw new Error(
        `Translation ${tr.config.id}: ui.${key} placeholders mismatch (expected "${expected}", got "${actual}")`,
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/* 2. Parse the canonical structural timeline                          */
/* ------------------------------------------------------------------ */
const structure = JSON.parse(fs.readFileSync(STRUCTURE_FILE, 'utf8'));
const spanMap = new Map(Object.entries(structure.spans ?? {}).map(([k, v]) => [Number(k), Number(v)]));
for (const [n, end] of spanMap) {
  if (!Number.isInteger(n) || n < 1 || n > 583) throw new Error(`Invalid span event index ${n}`);
  if (!Number.isFinite(end)) throw new Error(`Invalid span end year for event ${n}`);
}
const extraDefs = structure.extras ?? [];
if (!Array.isArray(extraDefs)) throw new Error('timeline-structure.json: extras must be an array');
extraDefs.forEach((ex, i) => {
  const expectedId = `x${String(i + 1).padStart(3, '0')}`;
  if (ex.id !== expectedId) throw new Error(`Extra event ${i + 1} must have id ${expectedId}, got ${ex.id}`);
  if (!Number.isInteger(ex.afterIndex) || ex.afterIndex < 0 || ex.afterIndex > 583) {
    throw new Error(`Extra event ${ex.id}: invalid afterIndex ${ex.afterIndex}`);
  }
  if (!Number.isFinite(ex.year)) throw new Error(`Extra event ${ex.id}: invalid year ${ex.year}`);
  if (typeof ex.ref !== 'string' || !ex.ref.trim()) throw new Error(`Extra event ${ex.id}: missing ref`);
});

const srcLines = fs
  .readFileSync(SOURCE_TIMELINE, 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.trim());
if (srcLines.length !== 583) throw new Error(`Expected 583 source events, got ${srcLines.length}`);

const canonicalEvents = [];
let prevYear = -Infinity;
const usedSpans = new Set();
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
  let endYear = yt.prologue ? null : yt.year;
  if (spanMap.has(n)) {
    if (yt.prologue) throw new Error(`Prologue event #${n} cannot have a span end year`);
    const end = spanMap.get(n);
    if (end <= yt.year) throw new Error(`Span end for #${n} must be > start year`);
    endYear = end;
    usedSpans.add(n);
  }
  const ev = {
    id: '',
    n,
    year: yt.year,
    endYear,
    before: yt.before,
    prologue: yt.prologue,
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
  canonicalEvents.push(ev);
}
for (const n of spanMap.keys()) {
  if (!usedSpans.has(n)) throw new Error(`Span defined for unknown event #${n}`);
}

// Extra events so that every chapter is covered.
extraDefs.forEach((ex, i) => {
  const serial = i + 1;
  const parsedRefs = parseRefString(ex.ref, bookChapterCounts);
  const refs = parsedRefs.refs;
  const books = refs.map((r) => r.b);
  const testament = books.every((b) => b <= 39) ? 'OT' : books.every((b) => b >= 40) ? 'NT' : 'MIXED';
  const ev = {
    id: '',
    n: 1000 + serial,
    year: ex.year,
    endYear: ex.year,
    before: false,
    prologue: false,
    titleEn: '',
    refRaw: ex.ref.trim(),
    refs,
    verseStarts: parsedRefs.verseStarts,
    books,
    testament,
    era: '',
    order: ex.afterIndex + (serial % 100) / 100,
    extra: true,
    extraId: ex.id,
  };
  ev.era = eraForEvent(ev);
  canonicalEvents.push(ev);
});

/* ------------------------------------------------------------------ */
/* 3. Split shared chapters at explicit verse starts                   */
/* ------------------------------------------------------------------ */
const chapterGroups = new Map();
for (const ev of canonicalEvents) {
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
        chapterGroups.get(key).push({ ref, b: ref.b, c, start: anchor.start, anchor });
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
for (const ev of canonicalEvents) {
  delete ev.verseStarts;
  for (const ref of ev.refs) {
    if (ref.ranges) ref.ranges.sort((a, b) => a.c - b.c || a.start - b.start);
  }
}

// A chapter that the shared timeline splits into verse ranges must keep the
// same verse numbering across translations, because the reader filters verses
// by those ranges. Omitted (empty) source entries may leave gaps but all other
// verse numbers must match the canonical translation exactly.
const rangedChapters = new Set();
for (const ev of canonicalEvents) {
  for (const ref of ev.refs) {
    if (!ref.ranges) continue;
    for (const range of ref.ranges) rangedChapters.add(`${ref.b}:${range.c}`);
  }
}
for (const tr of translations) {
  for (const key of rangedChapters) {
    const [b, c] = key.split(':').map(Number);
    const canonicalNums = canonical.normalized[b - 1].chapters[c - 1].v.map((v) => v[0]);
    const actualNums = tr.normalized[b - 1].chapters[c - 1].v.map((v) => v[0]);
    const omitted = new Set(tr.omittedByChapter.get(key) ?? []);
    const allowedNums = canonicalNums.filter((n) => !omitted.has(n));
    if (JSON.stringify(actualNums) !== JSON.stringify(allowedNums)) {
      throw new Error(
        `Translation ${tr.config.id}: verse numbering differs from ${canonical.config.id} in chapter ${key}, which is split into verse ranges by the shared timeline (expected [${allowedNums.join(',')}], got [${actualNums.join(',')}])`,
      );
    }
  }
}

// Sort: prologue first, then year, then order
canonicalEvents.sort((a, b) => {
  if (a.prologue !== b.prologue) return a.prologue ? -1 : 1;
  if (a.year !== null && b.year !== null && a.year !== b.year) return a.year - b.year;
  return a.order - b.order;
});
canonicalEvents.forEach((ev, i) => {
  ev.i = i; // final chronological index
  ev.id = ev.extra ? ev.extraId : `e${String(ev.n).padStart(3, '0')}`;
});
for (const ev of canonicalEvents) delete ev.extraId;

// Canonical skeleton (structural fields only) shared by every translation.
const skeleton = canonicalEvents.map((ev) => ({
  id: ev.id,
  year: ev.year,
  endYear: ev.endYear,
  before: ev.before,
  prologue: ev.prologue,
  titleEn: ev.titleEn,
  refRaw: ev.refRaw,
  refs: ev.refs,
  books: ev.books,
  testament: ev.testament,
  era: ev.era,
  order: ev.order,
  extra: ev.extra,
  i: ev.i,
}));
const structuralProjection = (events) =>
  JSON.stringify(
    events.map((ev) => ({
      id: ev.id,
      year: ev.year,
      endYear: ev.endYear,
      before: ev.before,
      prologue: ev.prologue,
      titleEn: ev.titleEn,
      refRaw: ev.refRaw,
      refs: ev.refs,
      books: ev.books,
      testament: ev.testament,
      era: ev.era,
      order: ev.order,
      extra: ev.extra,
      i: ev.i,
    })),
  );
const structureHash = crypto.createHash('sha256').update(structuralProjection(skeleton)).digest('hex');

/* ------------------------------------------------------------------ */
/* 4. Coverage validation (canonical structure)                        */
/* ------------------------------------------------------------------ */
const coverage = Array.from({ length: 66 }, () => new Set());
for (const ev of skeleton) for (const r of ev.refs) for (const c of r.chs) coverage[r.b - 1].add(c);
const missing = [];
for (let b = 0; b < 66; b++) {
  for (let c = 1; c <= bookChapterCounts[b]; c++) {
    const bookEntry = canonical.config.books[b];
    const bookName = bookEntry.length === 3 ? bookEntry[1] : bookEntry[0];
    if (!coverage[b].has(c)) missing.push(`${bookName} ${c}`);
  }
}
if (missing.length) {
  console.error(`UNCOVERED CHAPTERS (${missing.length}): ${missing.join('; ')}`);
  process.exitCode = 1;
} else {
  console.log('Coverage OK: every chapter of all 66 books is referenced by at least one timeline event.');
}

/* ------------------------------------------------------------------ */
/* 5. Load per-translation event titles                                */
/* ------------------------------------------------------------------ */
for (const tr of translations) {
  const { config, dirPath } = tr;
  const titleMap = new Map();
  const partFiles = fs
    .readdirSync(dirPath)
    .filter((f) => /^part\d+\.txt$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  const addLine = (file, line) => {
    const sep = line.indexOf('|');
    if (sep < 0) throw new Error(`Translation ${config.id}: bad title line in ${file}: "${line}"`);
    const key = line.slice(0, sep).trim();
    const title = line.slice(sep + 1).trim();
    if (!key) throw new Error(`Translation ${config.id}: empty key in ${file}`);
    if (!title) throw new Error(`Translation ${config.id}: empty title for ${key} in ${file}`);
    if (titleMap.has(key)) throw new Error(`Translation ${config.id}: duplicate title key ${key}`);
    titleMap.set(key, title);
  };
  for (const f of partFiles) {
    for (const line of fs.readFileSync(path.join(dirPath, f), 'utf8').split(/\r?\n/)) {
      if (line.trim()) addLine(f, line);
    }
  }
  const extraPath = path.join(dirPath, 'extra.txt');
  if (fs.existsSync(extraPath)) {
    for (const line of fs.readFileSync(extraPath, 'utf8').split(/\r?\n/)) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      addLine('extra.txt', line);
    }
  }
  const expectedKeys = new Set(skeleton.map((ev) => (ev.extra ? ev.id : String(Number(ev.id.slice(1))))));
  const missingTitles = [...expectedKeys].filter((k) => !titleMap.has(k));
  if (missingTitles.length) {
    throw new Error(`Translation ${config.id}: missing titles for keys ${missingTitles.slice(0, 20).join(', ')}${missingTitles.length > 20 ? '…' : ''}`);
  }
  const unknownKeys = [...titleMap.keys()].filter((k) => !expectedKeys.has(k));
  if (unknownKeys.length) {
    throw new Error(`Translation ${config.id}: unexpected title keys ${unknownKeys.slice(0, 20).join(', ')}`);
  }
  tr.titleMap = titleMap;
}

/* ------------------------------------------------------------------ */
/* 6. Generate books, timelines and the catalog                        */
/* ------------------------------------------------------------------ */
const catalogEntries = [];
for (const tr of translations) {
  const { config, normalized, bookStats, titleMap } = tr;
  const outDir = path.join(PUBLIC_DATA, config.id);
  const outBooks = path.join(outDir, 'books');
  fs.mkdirSync(outBooks, { recursive: true });

  for (const book of normalized) {
    const payload = {
      id: book.id,
      name: book.name,
      short: book.short,
      testament: book.testament,
      chapters: book.chapters,
    };
    fs.writeFileSync(path.join(outBooks, `${book.id}.json`), JSON.stringify(payload), 'utf8');
  }

  const events = skeleton.map((sk) => {
    const key = sk.extra ? sk.id : String(Number(sk.id.slice(1)));
    return {
      id: sk.id,
      year: sk.year,
      endYear: sk.endYear,
      before: sk.before,
      prologue: sk.prologue,
      title: titleMap.get(key),
      titleEn: sk.titleEn,
      refRaw: sk.refRaw,
      refs: sk.refs,
      books: sk.books,
      testament: sk.testament,
      era: sk.era,
      order: sk.order,
      extra: sk.extra,
      i: sk.i,
    };
  });
  if (structuralProjection(events) !== structuralProjection(skeleton)) {
    throw new Error(`Translation ${config.id}: structural parity check failed`);
  }

  const timeline = {
    meta: {
      id: config.id,
      language: config.language,
      languageName: config.languageName,
      translationName: config.translationName,
      shortName: config.shortName,
      numberLocale: config.numberLocale,
      title: config.title,
      pageTitle: config.pageTitle,
      pageDescription: config.pageDescription,
      source: `public/data/${config.id}/${config.sourceFile}`,
      sourceTimeline: config.sourceTimeline,
      searchSuggestions: config.searchSuggestions,
      ui: config.ui,
      stats: {
        books: 66,
        chapters: tr.totalChapters,
        verses: tr.totalVerses,
        events: events.length,
        eras: config.eras.length,
        oldTestamentBooks: 39,
        newTestamentBooks: 27,
      },
      textHash: tr.textHash,
    },
    eras: config.eras,
    books: bookStats,
    events,
  };
  const timelinePath = path.join(outDir, 'timeline.json');
  fs.writeFileSync(timelinePath, JSON.stringify(timeline), 'utf8');
  tr.eventCount = events.length;

  const entry = {
    id: config.id,
    language: config.language,
    languageName: config.languageName,
    translationName: config.translationName,
    shortName: config.shortName,
    numberLocale: config.numberLocale,
    timeline: `/data/${config.id}/timeline.json`,
    booksBase: `/data/${config.id}/books/`,
    stats: timeline.meta.stats,
  };
  catalogEntries.push(entry);
  console.log(
    `[${config.id}] ${events.length} events (${extraDefs.length} extra), ${tr.totalChapters} chapters, ${tr.totalVerses} verses -> public/data/${config.id}/timeline.json (${(JSON.stringify(timeline).length / 1024).toFixed(0)} KB)`,
  );
}

const defaultId = canonical.config.id;
catalogEntries.sort((a, b) => (a.id === defaultId ? -1 : b.id === defaultId ? 1 : a.id.localeCompare(b.id)));
const catalog = { default: defaultId, structureHash, translations: catalogEntries };
fs.writeFileSync(path.join(PUBLIC_DATA, 'translations.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');
console.log(`Catalog -> public/data/translations.json (default=${defaultId}, structureHash=${structureHash.slice(0, 12)}…)`);

/* ------------------------------------------------------------------ */
/* 7. Summary statistics                                               */
/* ------------------------------------------------------------------ */
const eraCounts = {};
for (const ev of skeleton) eraCounts[ev.era] = (eraCounts[ev.era] || 0) + 1;
console.log('Events per era:', ERA_IDS.map((id) => `${id}=${eraCounts[id] || 0}`).join(', '));
const spans = skeleton.filter((e) => e.endYear !== null && e.endYear > e.year);
console.log(`Spanning events: ${spans.length}`);
