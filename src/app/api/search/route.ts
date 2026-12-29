import fs from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import type { VerseResult } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Shape of the generated files in `public/data/books/{1..66}.json`. */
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

let cached: SearchIndex | null = null;

function foldText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐÐ]/g, 'd')
    .toLowerCase();
}

/**
 * Builds the full-text index from the generated book files in
 * `public/data/books/` (verse text there is already normalised by
 * `scripts/build-data.mjs`). The original `vietnamese_traditional_version.json`
 * is only a build-time source for that script and is never read here.
 */
function getIndex(): SearchIndex {
  if (cached) return cached;
  const dir = path.join(process.cwd(), 'public', 'data', 'books');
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
  cached = { verses };
  return cached;
}

export async function GET(req: NextRequest) {
  const rawQ = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 90).trim();
  if (rawQ.length < 2) {
    return Response.json({ q: rawQ, total: 0, results: [] satisfies VerseResult[] });
  }
  try {
    const index = getIndex();
    const folded = foldText(rawQ).replace(/\s+/g, ' ').trim();
    const tokens = [...new Set(folded.split(' ').filter(Boolean))];
    if (!tokens.length) return Response.json({ q: rawQ, total: 0, results: [] });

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
    return Response.json({ q: rawQ, total: all.length, results });
  } catch (err) {
    console.error('Search failed', err);
    return Response.json({ error: 'Không thể tìm kiếm lúc này.' }, { status: 500 });
  }
}
