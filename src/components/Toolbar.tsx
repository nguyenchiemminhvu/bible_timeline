'use client';

import { ChevronDown, Maximize2, Minimize2, Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { BookMeta, Era } from '@/lib/types';
import { ZOOM_MAX, ZOOM_MIN } from '@/lib/layout';
import { eraStyle } from './Ornaments';

type TestamentFilter = 'ALL' | 'OT' | 'NT';

interface ToolbarProps {
  testament: TestamentFilter;
  onTestament: (t: TestamentFilter) => void;
  eras: Era[];
  era: string | null;
  onEra: (era: string | null) => void;
  books: BookMeta[];
  bookId: number | null;
  onBook: (id: number | null) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
  filterActive: boolean;
  onClearFilters: () => void;
  hasStackable: boolean;
  allGroupsExpanded: boolean;
  onToggleExpandAll: () => void;
}

function SegmentedControl({
  testament,
  onTestament,
  dense = false,
}: {
  testament: TestamentFilter;
  onTestament: (t: TestamentFilter) => void;
  dense?: boolean;
}) {
  const items: { id: TestamentFilter; label: string }[] = [
    { id: 'ALL', label: 'Tất cả' },
    { id: 'OT', label: 'Cựu Ước' },
    { id: 'NT', label: 'Tân Ước' },
  ];
  return (
    <div className="segmented shrink-0" role="group" aria-label="Lọc theo phần Kinh Thánh">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className={`seg-btn ${dense ? '!px-2.5 !text-[11.5px]' : ''}`}
          data-active={testament === it.id}
          aria-pressed={testament === it.id}
          onClick={() => onTestament(it.id)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function EraChips({
  eras,
  era,
  onEra,
}: {
  eras: Era[];
  era: string | null;
  onEra: (era: string | null) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  // Keep the active era chip in view when the filter changes from outside the strip.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !era) return;
    const active = el.querySelector<HTMLElement>('.era-chip[data-active="true"]');
    if (!active) return;
    const ar = active.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    if (ar.left < er.left + 16) el.scrollBy({ left: ar.left - er.left - 24, behavior: 'smooth' });
    else if (ar.right > er.right - 16) el.scrollBy({ left: ar.right - er.right + 24, behavior: 'smooth' });
  }, [era]);

  // Fade only the side(s) that actually hide more chips, and let the mouse
  // wheel scroll the strip horizontally so later eras stay easy to reach.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const left = el.scrollLeft > 3;
      const right = max > 3 && el.scrollLeft < max - 3;
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : 0;
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
      const delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
      if (!delta) return;
      const max = el.scrollWidth - el.clientWidth;
      const next = Math.max(0, Math.min(max, el.scrollLeft + delta));
      if (next !== el.scrollLeft) {
        e.preventDefault();
        el.scrollLeft = next;
      }
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      el.removeEventListener('wheel', onWheel);
      ro.disconnect();
    };
  }, []);

  let mask: string | undefined;
  if (edges.left && edges.right) {
    mask = 'linear-gradient(90deg, transparent 0, #000 22px, #000 calc(100% - 22px), transparent 100%)';
  } else if (edges.left) {
    mask = 'linear-gradient(90deg, transparent 0, #000 22px, #000 100%)';
  } else if (edges.right) {
    mask = 'linear-gradient(90deg, #000 0, #000 calc(100% - 22px), transparent 100%)';
  }

  return (
    <div
      ref={scrollerRef}
      className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto py-1"
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      role="group"
      aria-label="Lọc theo thời kỳ lịch sử"
    >
      <button
        type="button"
        className="era-chip"
        data-active={era === null}
        aria-pressed={era === null}
        onClick={() => onEra(null)}
      >
        Tất cả thời kỳ
      </button>
      {eras.map((e) => (
        <button
          key={e.id}
          type="button"
          className="era-chip"
          style={eraStyle(e.id)}
          data-active={era === e.id}
          aria-pressed={era === e.id}
          onClick={() => onEra(era === e.id ? null : e.id)}
          title={`${e.name} · ${e.rangeLabel}`}
        >
          <span className="era-dot" />
          <span className="era-num">{e.num}</span>
          {e.name}
        </button>
      ))}
    </div>
  );
}

function BookSelect({
  books,
  bookId,
  onBook,
  dense = false,
}: {
  books: BookMeta[];
  bookId: number | null;
  onBook: (id: number | null) => void;
  dense?: boolean;
}) {
  const ot = books.filter((b) => b.testament === 'OT');
  const nt = books.filter((b) => b.testament === 'NT');
  return (
    <div className="select-wrap min-w-0">
      <select
        className={`select-paper ${dense ? '!max-w-[112px] !px-2.5 !text-[11.5px]' : ''}`}
        value={bookId ?? ''}
        onChange={(e) => onBook(e.target.value ? Number(e.target.value) : null)}
        aria-label="Lọc theo sách Kinh Thánh"
        title="Lọc theo sách Kinh Thánh"
      >
        <option value="">Tất cả sách</option>
        <optgroup label="Cựu Ước (39 sách)">
          {ot.map((b) => (
            <option key={b.id} value={b.id}>
              {b.id}. {b.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="Tân Ước (27 sách)">
          {nt.map((b) => (
            <option key={b.id} value={b.id}>
              {b.id}. {b.name}
            </option>
          ))}
        </optgroup>
      </select>
      <ChevronDown size={13} strokeWidth={2.2} />
    </div>
  );
}

function ZoomControls({
  zoom,
  onZoomChange,
  className = '',
}: {
  zoom: number;
  onZoomChange: (z: number) => void;
  className?: string;
}) {
  const clampZ = (v: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(v * 100) / 100));
  return (
    <div
      className={`h-8 items-center gap-0.5 rounded-full border border-line bg-surface-2/70 px-1 ${className}`}
      role="group"
      aria-label="Thu phóng dòng thời gian"
    >
      <button
        type="button"
        className="flex h-6 w-6 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-gold-soft hover:text-gold-bright disabled:opacity-35"
        onClick={() => onZoomChange(clampZ(zoom - 0.15))}
        disabled={zoom <= ZOOM_MIN}
        aria-label="Thu nhỏ"
      >
        <Minus size={13} strokeWidth={2.2} />
      </button>
      <input
        type="range"
        className="slider-gold h-1 w-[76px]"
        min={ZOOM_MIN}
        max={ZOOM_MAX}
        step={0.05}
        value={zoom}
        onChange={(e) => onZoomChange(clampZ(Number(e.target.value)))}
        aria-label="Mức thu phóng"
      />
      <button
        type="button"
        className="flex h-6 w-6 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-gold-soft hover:text-gold-bright disabled:opacity-35"
        onClick={() => onZoomChange(clampZ(zoom + 0.15))}
        disabled={zoom >= ZOOM_MAX}
        aria-label="Phóng to"
      >
        <Plus size={13} strokeWidth={2.2} />
      </button>
      <button
        type="button"
        className="h-6 min-w-[38px] rounded-full px-1 text-[10.5px] font-semibold tabular-nums text-ink-soft transition-colors hover:text-gold-bright"
        onClick={() => onZoomChange(1)}
        title="Đặt lại 100%"
        aria-label={`Mức thu phóng ${Math.round(zoom * 100)} phần trăm. Nhấn để đặt lại.`}
      >
        {Math.round(zoom * 100)}%
      </button>
    </div>
  );
}

function ExpandAllButton({
  hasStackable,
  allGroupsExpanded,
  onToggleExpandAll,
  iconOnly = false,
}: {
  hasStackable: boolean;
  allGroupsExpanded: boolean;
  onToggleExpandAll: () => void;
  iconOnly?: boolean;
}) {
  const label = allGroupsExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả';
  if (iconOnly) {
    return (
      <button
        type="button"
        className="icon-btn !h-8 !w-8 !rounded-full"
        onClick={onToggleExpandAll}
        disabled={!hasStackable}
        aria-label={label}
        title={hasStackable ? label : 'Không có nhóm sự kiện nào để mở rộng'}
      >
        {allGroupsExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
      </button>
    );
  }
  return (
    <button
      type="button"
      className="btn-soft shrink-0 !h-8 disabled:opacity-40"
      onClick={onToggleExpandAll}
      disabled={!hasStackable}
      title={hasStackable ? label : 'Không có nhóm sự kiện nào để mở rộng'}
    >
      {allGroupsExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
      <span className="whitespace-nowrap">
        <span className="hidden xl:inline">{label}</span>
        <span className="xl:hidden">{allGroupsExpanded ? 'Thu gọn' : 'Mở rộng'}</span>
      </span>
    </button>
  );
}

export default function Toolbar(props: ToolbarProps) {
  const {
    testament,
    onTestament,
    eras,
    era,
    onEra,
    books,
    bookId,
    onBook,
    zoom,
    onZoomChange,
    filterActive,
    onClearFilters,
    hasStackable,
    allGroupsExpanded,
    onToggleExpandAll,
  } = props;

  return (
    <div className="glass-strong relative z-30 shrink-0 border-b border-line">
      {/* Desktop */}
      <div className="hidden h-[54px] items-center gap-2.5 px-4 md:flex">
        <SegmentedControl testament={testament} onTestament={onTestament} />
        <span className="divider-v" />
        <div className="min-w-0 flex-1">
          <EraChips eras={eras} era={era} onEra={onEra} />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {filterActive && (
            <button type="button" className="btn-soft !h-8 !border-gold-line !bg-gold-soft !text-gold-bright" onClick={onClearFilters}>
              <X size={13} strokeWidth={2.4} />
              <span className="hidden xl:inline">Xóa bộ lọc</span>
              <span className="xl:hidden">Xóa lọc</span>
            </button>
          )}
          <BookSelect books={books} bookId={bookId} onBook={onBook} />
          <ZoomControls zoom={zoom} onZoomChange={onZoomChange} className="hidden lg:flex" />
          <ExpandAllButton
            hasStackable={hasStackable}
            allGroupsExpanded={allGroupsExpanded}
            onToggleExpandAll={onToggleExpandAll}
          />
        </div>
      </div>

      {/* Mobile */}
      <div className="flex flex-col gap-1 px-3 pb-1.5 pt-2 md:hidden">
        <div className="flex items-center gap-2">
          <SegmentedControl testament={testament} onTestament={onTestament} dense />
          <div className="ml-auto flex min-w-0 items-center gap-1.5">
            {filterActive && (
              <button
                type="button"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold-line bg-gold-soft text-gold-bright"
                onClick={onClearFilters}
                aria-label="Xóa bộ lọc"
              >
                <X size={14} strokeWidth={2.4} />
              </button>
            )}
            <BookSelect books={books} bookId={bookId} onBook={onBook} dense />
            <ExpandAllButton
              hasStackable={hasStackable}
              allGroupsExpanded={allGroupsExpanded}
              onToggleExpandAll={onToggleExpandAll}
              iconOnly
            />
          </div>
        </div>
        <EraChips eras={eras} era={era} onEra={onEra} />
      </div>
    </div>
  );
}
