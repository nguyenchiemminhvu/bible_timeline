'use client';

import { memo } from 'react';
import { ChevronRight, Layers } from 'lucide-react';
import type { TimelineEvent } from '@/lib/types';
import { formatEventYear } from '@/lib/format';
import { testamentLabel } from '@/lib/filters';
import { interpolate, useUi } from '@/lib/i18n';
import { eraStyle } from './Ornaments';

interface StackCardProps {
  events: TimelineEvent[];
  height: number;
  width: number;
  highlighted: boolean;
  onExpand: () => void;
}

function StackCardInner({ events, height, width, highlighted, onExpand }: StackCardProps) {
  const ui = useUi();
  const first = events[0];
  const count = events.length;
  const dateLabel = formatEventYear({ ...first, endYear: null }, ui);
  // Compact (mobile) cards leave room for two titles plus the “more” line;
  // taller desktop cards can list all three titles for a 3-event group.
  const compact = height < 140;
  const previewCount = !compact && count === 3 ? 3 : 2;
  const preview = events.slice(0, previewCount);
  const rest = count - preview.length;
  return (
    <button
      type="button"
      onClick={onExpand}
      className={`stack-card group flex h-full flex-col justify-between pb-2.5 pt-2.5 ${highlighted ? 'is-highlighted' : ''}`}
      style={{ ...eraStyle(first.era), height, width }}
      aria-label={interpolate(ui.stackAria, { count, date: dateLabel })}
      title={interpolate(ui.stackTitle, { count })}
    >
      <span className="flex items-center justify-between gap-2 pl-[17px] pr-1">
        <span className="testament-tag min-w-0">
          <Layers size={11} strokeWidth={2} className="shrink-0 text-[color:var(--era-color)]" />
          <span className="truncate">
            {interpolate(ui.stackCount, { count })}
            <span className="hidden sm:inline"> · {testamentLabel(first, ui)}</span>
          </span>
        </span>
        <span className="year-pill">{dateLabel}</span>
      </span>
      <span className="mt-1.5 flex min-h-0 flex-1 items-start gap-2.5 overflow-hidden pl-[17px] pr-2.5">
        <span className="stack-count shrink-0">{count}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-[3px] pt-0.5">
          {preview.map((ev) => (
            <span key={ev.id} className="truncate font-serif text-[12px] leading-snug text-ink-soft">
              {ev.title}
            </span>
          ))}
          {rest > 0 && (
            <span className="text-[10.5px] font-medium text-ink-faint">
              {interpolate(ui.stackMore, { rest })}
            </span>
          )}
        </span>
      </span>
      <span className="flex items-center justify-between gap-2 pl-[17px] pr-1.5">
        <span className="stack-expand-hint">
          <Layers size={11} strokeWidth={2} />
          {ui.stackExpand}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="stack-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <ChevronRight size={14} strokeWidth={2} className="card-arrow" />
        </span>
      </span>
    </button>
  );
}

export const StackCard = memo(StackCardInner);
