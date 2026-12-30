'use client';

import { memo } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { BookMeta, TimelineEvent } from '@/lib/types';
import { chapterCount, formatEventYear, shortRefs } from '@/lib/format';
import { testamentLabel } from '@/lib/filters';
import { interpolate, useUi } from '@/lib/i18n';
import { eraStyle } from './Ornaments';

interface EventCardProps {
  ev: TimelineEvent;
  booksById: Map<number, BookMeta>;
  height: number;
  highlighted: boolean;
  onOpen: (ev: TimelineEvent) => void;
}

function EventCardInner({ ev, booksById, height, highlighted, onOpen }: EventCardProps) {
  const ui = useUi();
  const chs = chapterCount(ev);
  const yearLabel = formatEventYear(ev, ui);
  return (
    <button
      type="button"
      onClick={() => onOpen(ev)}
      className={`event-card group flex h-full w-full flex-col justify-between pb-2.5 pt-2.5 ${highlighted ? 'is-highlighted' : ''}`}
      style={{ ...eraStyle(ev.era), height }}
      aria-label={interpolate(ui.eventCardAria, { title: ev.title, year: yearLabel })}
      title={`${ev.title} · ${ev.refRaw}`}
    >
      <span className="flex items-center justify-between gap-2 pl-[17px] pr-1">
        <span className="testament-tag">
          <span className="era-dot" />
          {testamentLabel(ev, ui)}
        </span>
        <span className="year-pill">{yearLabel}</span>
      </span>
      <span className="mt-1.5 block min-h-0 flex-1 pl-[17px] pr-2.5">
        <span className="card-title">{ev.title}</span>
      </span>
      <span className="flex items-center gap-1.5 pl-[17px] pr-1">
        <BookOpen size={12.5} strokeWidth={1.8} className="shrink-0 text-[color:var(--era-color)] opacity-80" />
        <span className="card-refs min-w-0 flex-1">{shortRefs(ev, booksById, ui)}</span>
        <span className="shrink-0 text-[10px] font-semibold tabular-nums text-ink-faint">
          {interpolate(ui.chapterShort, { n: chs })}
        </span>
        <ArrowRight size={13} strokeWidth={1.9} className="card-arrow" />
      </span>
    </button>
  );
}

export const EventCard = memo(EventCardInner);
