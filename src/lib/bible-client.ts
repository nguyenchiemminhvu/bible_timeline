import type { BookData } from './types';

const cache = new Map<string, Promise<BookData>>();

/** Lazily fetch and cache one book of the Bible for a given translation. */
export function loadBook(translationId: string, id: number): Promise<BookData> {
  const key = `${translationId}:${id}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = fetch(`/data/${encodeURIComponent(translationId)}/books/${id}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load book (${res.status})`);
        return res.json() as Promise<BookData>;
      })
      .catch((err) => {
        cache.delete(key);
        throw err;
      });
    cache.set(key, pending);
  }
  return pending;
}
