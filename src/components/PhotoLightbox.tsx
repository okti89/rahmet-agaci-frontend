import { useEffect, useRef, type TouchEvent } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface LightboxPhoto {
  id: string | number;
  src: string;
  alt: string;
  caption?: string;
}

export function PhotoLightbox({
  photos,
  activeIndex,
  onChangeIndex,
  onClose,
}: {
  photos: LightboxPhoto[];
  activeIndex: number | null;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const current = activeIndex !== null ? photos[activeIndex] ?? null : null;

  useEffect(() => {
    if (activeIndex === null || !current) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (photos.length <= 1) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onChangeIndex((activeIndex + 1) % photos.length);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, current, onChangeIndex, onClose, photos.length]);

  if (activeIndex === null || !current) return null;

  const hasMultiple = photos.length > 1;
  const goPrev = () => onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
  const goNext = () => onChangeIndex((activeIndex + 1) % photos.length);

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !hasMultiple) return;

    const touch = event.changedTouches[0];
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fotoğraf galerisi"
      className="fixed inset-0 z-[60] flex flex-col bg-[#09120e]/95 text-white backdrop-blur-md"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 px-4 pt-4 pb-2 sm:px-6">
        <span className="inline-flex items-center rounded-full bg-white/12 px-3.5 py-1 font-display text-xs font-bold tracking-wide text-lime-brand tabular-nums">
          {activeIndex + 1} / {photos.length}
        </span>

        <button
          type="button"
          onClick={onClose}
          aria-label="Galeriyi kapat"
          className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Image Stage */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
        className="relative flex flex-1 items-center justify-center px-3 py-2 sm:px-14"
      >
        {hasMultiple && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Önceki fotoğraf"
            className="absolute left-3 z-10 flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-ink/70 text-white shadow-lg transition-colors hover:bg-pine hover:text-lime-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand sm:left-5"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
        )}

        <figure className="flex max-h-full max-w-full flex-col items-center justify-center">
          <img
            key={current.id}
            src={current.src}
            alt={current.alt}
            className="max-h-[70dvh] max-w-[92vw] rounded-2xl object-contain shadow-2xl transition-opacity duration-200 sm:max-w-[82vw]"
          />
          {current.caption && (
            <figcaption className="mt-3 max-w-xl px-4 text-center text-sm leading-relaxed text-white/90">
              {current.caption}
            </figcaption>
          )}
        </figure>

        {hasMultiple && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Sonraki fotoğraf"
            className="absolute right-3 z-10 flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-ink/70 text-white shadow-lg transition-colors hover:bg-pine hover:text-lime-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand sm:right-5"
          >
            <ChevronRight className="size-6" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      {hasMultiple && (
        <div className="px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-3xl items-center justify-center gap-2 overflow-x-auto py-1">
            {photos.map((photo, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onChangeIndex(index)}
                  aria-label={`${index + 1}. fotoğrafı göster`}
                  aria-current={selected ? 'true' : undefined}
                  className={`size-12 shrink-0 cursor-pointer overflow-hidden rounded-xl border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand sm:size-14 ${
                    selected
                      ? 'border-lime-brand opacity-100 ring-2 ring-lime-brand'
                      : 'border-white/20 opacity-55 hover:opacity-90'
                  }`}
                >
                  <img
                    src={photo.src}
                    alt=""
                    className="size-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
