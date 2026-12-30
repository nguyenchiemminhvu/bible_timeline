'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { TimelineMeta, UiStrings } from './types';

const TranslationContext = createContext<TimelineMeta | null>(null);

export function TranslationProvider({ meta, children }: { meta: TimelineMeta; children: ReactNode }) {
  return <TranslationContext.Provider value={meta}>{children}</TranslationContext.Provider>;
}

export function useMeta(): TimelineMeta {
  const meta = useContext(TranslationContext);
  if (!meta) throw new Error('useMeta must be used inside TranslationProvider');
  return meta;
}

export function useUi(): UiStrings {
  return useMeta().ui;
}

/** Replace `{name}` placeholders in a localized template string. */
export function interpolate(template: string, values?: Record<string, string | number>): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match,
  );
}

/** Locale-aware integer formatting (e.g. 1.189 vs 1,189). */
export function formatNumber(value: number, locale: string): string {
  return value.toLocaleString(locale);
}
