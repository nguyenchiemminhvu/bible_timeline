'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Layers,
  MousePointerClick,
  MoveHorizontal,
  Search,
  SunMoon,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { BrandMark, Flourish } from './Ornaments';

interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
  stats: { books: number; chapters: number; verses: number; events: number; eras: number };
  onOpenSearch: () => void;
}

const TIPS = [
  {
    icon: MoveHorizontal,
    title: 'Cuộn dọc & kéo ngang',
    text: 'Dòng thời gian chảy từ trên xuống. Giữ chuột và kéo ngang (grab) để xem các nhánh sự kiện song song cùng thời kỳ.',
  },
  {
    icon: ZoomIn,
    title: 'Thu phóng',
    text: 'Ctrl + cuộn chuột (hoặc pinch trên trackpad) để thay đổi mật độ; dùng nút − / + trên thanh công cụ.',
  },
  {
    icon: MousePointerClick,
    title: 'Mở cuộn sách',
    text: 'Nhấn một thẻ sự kiện để mở “cuộn sách” đọc trọn các chương được nhắc đến, kèm các sự kiện chồng lấp cùng thời.',
  },
  {
    icon: Layers,
    title: 'Mở rộng nhóm',
    text: 'Các thẻ xếp lớp “N sự kiện” gom những sự kiện cùng năm. Nhấn để trải chúng ra thành các nhánh ngang riêng biệt.',
  },
  {
    icon: Search,
    title: 'Tìm kiếm toàn văn',
    text: 'Nhấn Ctrl / ⌘ + K (hoặc “/”) để tìm theo từ khóa, tên sách, nhân vật hay năm (vd: 586 TCN, 30 SCN) trên cả 31.102 câu.',
  },
  {
    icon: SunMoon,
    title: 'Hai chất liệu',
    text: 'Chuyển giữa “giấy da sáng” và “bản thảo tối” ở góc trên bên phải; lựa chọn được ghi nhớ cho lần sau.',
  },
];

export default function AboutDialog({ open, onClose, stats, onOpenSearch }: AboutDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 60);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="about-root"
          className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Giới thiệu Thánh Kinh Niên Biểu"
        >
          <motion.div
            className="reader-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.22 } }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            onClick={onClose}
          />
          <motion.div
            className="palette-panel !max-h-[88dvh] !w-[min(760px,calc(100vw-24px))]"
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: 12, scale: 0.985, transition: { duration: 0.2 } }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-7 sm:py-5">
              <div className="flex items-center gap-3">
                <BrandMark size={40} className="shrink-0 text-ink" />
                <div>
                  <div className="reader-kicker">Giới thiệu & hướng dẫn</div>
                  <h2 className="font-display text-[1.7rem] font-bold leading-tight text-ink">
                    Thánh Kinh <span className="text-gold-bright">Niên Biểu</span>
                  </h2>
                </div>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="icon-btn !h-8 !w-8 shrink-0"
                onClick={onClose}
                aria-label="Đóng phần giới thiệu"
              >
                <X size={15} />
              </button>
            </div>

            <div className="palette-list !px-5 !py-5 sm:!px-7">
              <div className="flex justify-center text-gold">
                <Flourish width={170} />
              </div>
              <p className="mx-auto mt-3 max-w-xl text-center font-serif text-[15px] italic leading-relaxed text-ink-soft">
                Dòng thời gian tương tác đưa bạn đi từ Sáng-thế Ký đến Khải-huyền: mỗi sự kiện là một cuộn sách mở
                ra trọn vẹn các chương Kinh Thánh liên quan, còn những phân đoạn chồng lấp nhau về thời gian được
                xếp thành các nhánh song song để bạn nhìn thấy “ai đang ở cùng thời với ai”.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { n: stats.books, l: 'sách' },
                  { n: stats.chapters.toLocaleString('vi-VN'), l: 'chương' },
                  { n: stats.verses.toLocaleString('vi-VN'), l: 'câu Kinh Thánh' },
                  { n: stats.events, l: 'sự kiện · 9 thời kỳ' },
                ].map((s) => (
                  <div
                    key={s.l}
                    className="rounded-xl border border-line bg-surface-2/55 px-3 py-3 text-center"
                  >
                    <div className="font-display text-[1.65rem] font-bold leading-none text-gold-bright">{s.n}</div>
                    <div className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                      {s.l}
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="mt-6 font-display text-[1.3rem] font-semibold text-ink">Cách khám phá</h3>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {TIPS.map((tip) => (
                  <div
                    key={tip.title}
                    className="flex gap-3 rounded-xl border border-line-soft bg-surface-2/40 p-3"
                  >
                    <span className="palette-icon !mt-0">
                      <tip.icon size={15} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-[17px] font-semibold leading-tight text-ink">
                        {tip.title}
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{tip.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="mt-6 font-display text-[1.3rem] font-semibold text-ink">Về dữ liệu</h3>
              <div className="mt-2 space-y-2 rounded-xl border border-line-soft bg-surface-2/40 p-4 text-[12.5px] leading-relaxed text-ink-soft">
                <p className="flex gap-2.5">
                  <BookOpen size={15} className="mt-0.5 shrink-0 text-gold-bright" />
                  <span>
                    <strong className="font-semibold text-ink">Văn bản Kinh Thánh:</strong> bản Truyền thống (1926),
                    đầy đủ 66 sách, 1.189 chương và 31.102 câu — không lược bỏ bất kỳ câu nào. Chữ “Ð” trong tệp gốc
                    được chuẩn hóa thành “Đ” để hiển thị tiếng Việt đúng chính tả.
                  </span>
                </p>
                <p className="flex gap-2.5">
                  <Layers size={15} className="mt-0.5 shrink-0 text-gold-bright" />
                  <span>
                    <strong className="font-semibold text-ink">Niên biểu:</strong> 583 sự kiện theo dòng thời gian
                    tham khảo BibleHub (ước tính, mang tính tương đối) cùng 1 sự kiện bổ sung về Lê-vi Ký 24–27 để
                    toàn bộ các chương đều được bao phủ. Các mốc “Trước … TCN” là ước lệ; khoảng thời gian của triều
                    đại và chức vụ tiên tri được nối dài để làm rõ sự chồng lấp.
                  </span>
                </p>
              </div>

              <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-line pt-4 sm:flex-row">
                <p className="font-serif text-[12px] italic text-ink-faint">
                  “Lời Ngài là ngọn đèn cho chân tôi, ánh sáng cho đường lối tôi.” — Thi-thiên 119:105
                </p>
                <button
                  type="button"
                  className="btn-primary shrink-0"
                  onClick={() => {
                    onClose();
                    onOpenSearch();
                  }}
                >
                  <Search size={14} />
                  Tìm kiếm Kinh Thánh
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
