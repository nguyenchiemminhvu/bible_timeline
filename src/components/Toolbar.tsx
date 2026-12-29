'use client';

import { ChevronDown, Maximize2, Minimize2, Minus, Plus, X } from 'lucide-react';
import type { BookMeta } from '@/lib/types';
import { ZOOM_MAX, ZOOM_MIN } from '@/lib/layout';

type TestamentFilter = 'ALL' | 'OT' | 'NT';

interface ToolbarProps {
  testament: TestamentFilter;
  onTestament: (t: TestamentFilter) => void;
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
      <div className="hidden h-[54px] items-center justify-between gap-3 px-4 md:flex">
        <SegmentedControl testament={testament} onTestament={onTestament} />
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
      <div className="flex items-center justify-between gap-2 px-3 py-2 md:hidden">
        <SegmentedControl testament={testament} onTestament={onTestament} dense />
        <div className="flex min-w-0 items-center gap-1.5">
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
    </div>
  );
}
