import type { BookData } from './types';

const cache = new Map<number, Promise<BookData>>();

/** Lazily fetch and cache one book of the Bible (content never changes). */
export function loadBook(id: number): Promise<BookData> {
  let pending = cache.get(id);
  if (!pending) {
    pending = fetch(`/data/books/${id}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Không tải được sách (${res.status})`);
        return res.json() as Promise<BookData>;
      })
      .catch((err) => {
        cache.delete(id);
        throw err;
      });
    cache.set(id, pending);
  }
  return pending;
}
