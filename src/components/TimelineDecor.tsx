'use client';

import type { CSSProperties } from 'react';
import type { Era } from '@/lib/types';
import type { EraHeaderLayout, InterludeLayout, LayoutItem } from '@/lib/layout';
import { ERA_H, INTERLUDE_H } from '@/lib/layout';
import { interpolate, useUi } from '@/lib/i18n';
import { eraStyle, Flourish } from './Ornaments';

export function EraBandView({
  header,
  innerWidth,
}: {
  header: EraHeaderLayout & { era: Era };
  innerWidth: number;
}) {
  const { era } = header;
  const ui = useUi();
  return (
    <div
      className="era-band"
      style={{
        ...eraStyle(era.id),
        top: header.y,
        height: ERA_H,
        width: innerWidth,
      }}
    >
      <div className="era-sticky">
        <div className="era-watermark" aria-hidden="true">
          {era.num}
        </div>
        <div className="flex min-w-0 flex-col gap-[5px]">
          <div className="flex items-center gap-2.5">
            <span className="era-kicker">{interpolate(ui.eraKicker, { num: era.num })}</span>
            <span className="hidden h-px w-7 bg-[var(--era-color)] opacity-60 sm:block" />
            <span className="era-kicker !tracking-[0.14em]" style={{ color: 'var(--ink-faint)' }}>
              {era.rangeLabel}
            </span>
          </div>
          <div className="era-name">{era.name}</div>
          <div className="era-sub">{era.subtitle}</div>
        </div>
      </div>
    </div>
  );
}

export function InterludeView({
  interlude,
  innerWidth,
}: {
  interlude: InterludeLayout;
  innerWidth: number;
}) {
  const ui = useUi();
  return (
    <div
      className="interlude"
      style={{ top: interlude.y, height: INTERLUDE_H, width: innerWidth }}
      aria-hidden="true"
    >
      <div className="interlude-inner">
        <div className="interlude-line">
          <Flourish width={132} className="text-gold shrink-0" />
        </div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold-bright">
          {ui.interludeKicker}
        </div>
        <div className="interlude-title">{ui.interludeTitle}</div>
        <div className="interlude-sub">
          {interpolate(ui.interludeSub, { years: interlude.years })}
        </div>
        <div className="interlude-line">
          <Flourish width={132} className="text-gold shrink-0 rotate-180" />
        </div>
      </div>
    </div>
  );
}

export function SpanRibbonView({ item }: { item: LayoutItem }) {
  const r = item.ribbon;
  if (!r) return null;
  const style = {
    ...eraStyle(item.era),
    left: r.x,
    top: r.top,
    height: r.height,
  } as CSSProperties;
  return (
    <div className="ribbon-thread" style={style}>
      {r.height >= 86 && <span className="ribbon-label">{r.title}</span>}
      <span className="ribbon-endcap">{r.label}</span>
    </div>
  );
}
