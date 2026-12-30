import fs from 'node:fs';
import path from 'node:path';
import type { TimelineData, TranslationsCatalog } from './types';

const DATA_DIR = path.join(process.cwd(), 'public', 'data');

export function loadJsonData<T>(relativePath: string): T {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, relativePath), 'utf8')) as T;
}

export function loadCatalog(): TranslationsCatalog {
  return loadJsonData<TranslationsCatalog>('translations.json');
}

export function loadDefaultTimeline(catalog: TranslationsCatalog): TimelineData {
  const defaultEntry =
    catalog.translations.find((t) => t.id === catalog.default) ?? catalog.translations[0];
  if (!defaultEntry) throw new Error('No translations found in public/data/translations.json');
  const timelinePath = defaultEntry.timeline.replace(/^\/?data\//, '');
  return loadJsonData<TimelineData>(timelinePath);
}
