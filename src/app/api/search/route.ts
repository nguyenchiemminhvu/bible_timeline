import fs from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import type { TranslationsCatalog, VerseResult } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DATA_DIR = path.join(process.cwd(), 'public', 'data');

/** Shape of the generated files in `public/data/<id>/books/{1..66}.json`. */
interface BookFile {
  id: number;
  chapters: { c: number; v: [number, string][] }[];
}

interface IndexedVerse extends VerseResult {
  norm: string;
}

interface SearchIndex {
  verses: IndexedVerse[];
}

let catalogCache: { defaultId: string; ids: Set<string> } | null = null;
const indexCache = new Map<string, SearchIndex>();

function getCatalog(): { defaultId: string; ids: Set<string> } {
  if (catalogCache) return catalogCache;
  const fallback = 'vietnamese_traditional_version';
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'translations.json'), 'utf8')) as Partial<TranslationsCatalog>;
    const ids = new Set((raw.translations ?? []).map((t) => t.id).filter(Boolean));
    if (!ids.size) ids.add(fallback);
    const defaultId = raw.default && ids.has(raw.default) ? raw.default : [...ids][0];
    catalogCache = { defaultId, ids };
  } catch {
    catalogCache = { defaultId: fallback, ids: new Set([fallback]) };
  }
  return catalogCache;
}

function foldText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐÐ]/g, 'd')
    .toLowerCase();
}

/**
 * Builds the full-text index from the generated book files in
 * `public/data/<translationId>/books/` (verse text there is already normalised
 * by `scripts/build-data.mjs`). Raw source Bible JSON is never read here.
 */
function getIndex(translationId: string): SearchIndex {
  const existing = indexCache.get(translationId);
  if (existing) return existing;
  const dir = path.join(DATA_DIR, translationId, 'books');
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^\d+\.json$/.test(f))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
  const verses: IndexedVerse[] = [];
  for (const file of files) {
    const b = Number.parseInt(file, 10);
    const book = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as BookFile;
    for (const ch of book.chapters) {
      for (const [v, rawText] of ch.v) {
        const text = rawText.trim();
        verses.push({ b, c: ch.c, v, text, norm: foldText(text) });
      }
    }
  }
  const index = { verses };
  indexCache.set(translationId, index);
  return index;
}

export async function GET(req: NextRequest) {
  const rawQ = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 90).trim();
  const catalog = getCatalog();
  const requested = req.nextUrl.searchParams.get('t');
  const translationId = requested && catalog.ids.has(requested) ? requested : catalog.defaultId;
  if (rawQ.length < 2) {
    return Response.json({ q: rawQ, translation: translationId, total: 0, results: [] satisfies VerseResult[] });
  }
  try {
    const index = getIndex(translationId);
    const folded = foldText(rawQ).replace(/\s+/g, ' ').trim();
    const tokens = [...new Set(folded.split(' ').filter(Boolean))];
    if (!tokens.length) return Response.json({ q: rawQ, translation: translationId, total: 0, results: [] });

    const phraseHits: IndexedVerse[] = [];
    const tokenHits: IndexedVerse[] = [];
    for (const verse of index.verses) {
      let ok = true;
      for (const t of tokens) {
        if (!verse.norm.includes(t)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      if (folded.includes(' ') && verse.norm.includes(folded)) phraseHits.push(verse);
      else tokenHits.push(verse);
    }
    const all = [...phraseHits, ...tokenHits];
    const results: VerseResult[] = all.slice(0, 48).map(({ b, c, v, text }) => ({ b, c, v, text }));
    return Response.json({ q: rawQ, translation: translationId, total: all.length, results });
  } catch (err) {
    console.error('Search failed', err);
    return Response.json({ error: 'search_failed' }, { status: 500 });
  }
}
