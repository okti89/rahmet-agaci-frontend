import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import lokma from '../assets/ikramlar/lokma.webp';
import anitkabir from '../assets/vefa/anitkabir.webp';
import fatih from '../assets/vefa/fatih.webp';
import hzMuhammed from '../assets/vefa/hz-muhammed.webp';
import sehitlerimiz from '../assets/vefa/sehitlerimiz.webp';
import { fetchCharityOccasions, type CharityOccasion } from '../lib/charity';

const fallbackPhotos = [fatih, hzMuhammed, anitkabir, sehitlerimiz] as const;

export const occasionCategoryLabels: Record<string, string> = {
  religious_day: 'Mübarek Gün / Kandil',
  dedication: 'Vefa İthafı',
  commemoration: 'Anma Günü',
  campaign: 'Dayanışma Kampanyası',
};

function occasionFallbackPhoto(item: CharityOccasion, index: number) {
  const haystack = `${item.slug} ${item.title} ${item.dedicated_to}`.toLocaleLowerCase('tr-TR');
  if (haystack.includes('muhammed') || haystack.includes('peygamber')) return hzMuhammed;
  if (haystack.includes('atatürk') || haystack.includes('ataturk')) return anitkabir;
  if (haystack.includes('şehit') || haystack.includes('sehit')) return sehitlerimiz;
  if (haystack.includes('ramazan') || haystack.includes('iftar')) return lokma;
  if (item.category === 'religious_day' || haystack.includes('kandil')) return fatih;
  return fallbackPhotos[index % fallbackPhotos.length];
}

function normalizePhotoUrl(raw: string | null) {
  if (!raw) return null;
  try {
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const parsed = new URL(raw);
      return `${parsed.pathname}${parsed.search}`;
    }
    return raw;
  } catch {
    return raw;
  }
}

function selectionHref(occasion: CharityOccasion) {
  const query = new URLSearchParams({ vesile: occasion.slug });
  return `/hayir/olustur?${query}`;
}

export function OccasionCard({ occasion, index }: { occasion: CharityOccasion; index: number }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const fallback = occasionFallbackPhoto(occasion, index);
  const apiPhoto = normalizePhotoUrl(occasion.photo_url);
  const src = !photoFailed && apiPhoto ? apiPhoto : fallback;
  const href = selectionHref(occasion);
  const subtitle = occasion.dedicated_to || occasionCategoryLabels[occasion.category] || 'Özel Gün / Vesile';

  return (
    <article className="group flex flex-col justify-between rounded-[24px] bg-canvas p-4 transition-transform duration-200 hover:-translate-y-0.5">
      <div>
        <a
          href={href}
          className="block w-full rounded-[18px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
        >
          <div className="aspect-[4/3] w-full overflow-hidden rounded-[18px] bg-[#ECEEE6]">
            <img
              src={src}
              alt={occasion.title}
              loading="lazy"
              decoding="async"
              onError={src === fallback ? undefined : () => setPhotoFailed(true)}
              className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
            />
          </div>

          <p className="mt-4 text-xs font-semibold text-pine">{subtitle}</p>
          <h3 className="mt-1 font-display text-[19px] leading-snug font-bold tracking-[-0.015em] text-ink transition-colors group-hover:text-pine">
            {occasion.title}
          </h3>
        </a>

        {occasion.summary && (
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#333B35]">{occasion.summary}</p>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-black/8 pt-4">
        <span className="text-xs font-medium text-[#4A534C]">
          {occasion.is_open_for_orders ? 'Talebe Açık' : 'Yakında'}
        </span>

        <a
          href={href}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-pine bg-pine px-4 py-2.5 font-display text-xs font-semibold whitespace-nowrap text-lime-brand transition-colors duration-200 hover:bg-lime-brand hover:text-pine focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
        >
          {occasion.is_open_for_orders ? 'Hayır Başlat' : 'İncele'}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export function VefaSection() {
  const [occasions, setOccasions] = useState<CharityOccasion[]>();
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.location.hash === '#vefa-hayirlari') sectionRef.current?.scrollIntoView();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchCharityOccasions(controller.signal).then(
      (items) => { if (!controller.signal.aborted) setOccasions(items); },
      () => { if (!controller.signal.aborted) setLoadError(true); },
    );
    return () => controller.abort();
  }, [attempt]);

  const items = occasions?.slice(0, 4) ?? [];

  if (occasions && items.length === 0) return null;

  return (
    <section
      ref={sectionRef}
      id="vefa-hayirlari"
      aria-labelledby="vefa-section-title"
      className="w-full scroll-mt-28 px-6 pt-12 pb-8 sm:px-10 lg:px-14 lg:pt-16"
    >
      <div className="w-full rounded-[28px] bg-[#E8DCC6]/55 px-6 py-10 sm:px-10 sm:py-12 lg:px-12 lg:py-14">
        <div className="flex flex-col justify-between gap-5 border-b border-pine/10 pb-9 lg:flex-row lg:items-end">
          <div>
            <p className="font-display text-sm font-semibold text-pine">Vefa &amp; Dua</p>
            <h2
              id="vefa-section-title"
              className="mt-1 font-display text-3xl leading-tight font-bold tracking-[-0.02em] text-ink [text-wrap:balance] sm:text-[38px]"
            >
              Gönülden Vefa Hayrı Başlat
            </h2>
          </div>

          <div className="flex max-w-xl flex-col gap-3 sm:items-end">
            <p className="text-[15px] leading-relaxed text-[#2F3631]">
              Özel günler, kandil vesileleri ve büyüklerimizin aziz hatırası için lokma, pilav veya
              aşure dağıtımı başlatabilirsiniz.
            </p>
            <a
              href="/anilar"
              className="inline-flex items-center gap-1.5 self-start text-sm font-semibold whitespace-nowrap text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine sm:self-end"
            >
              Anı Sayfaları ve Dua Defteri
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        {items.length > 0 ? (
          <>
            <div className="mt-9 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((item, idx) => (
                <OccasionCard key={item.id} occasion={item} index={idx} />
              ))}
            </div>

            {occasions && occasions.length > 4 && (
              <div className="mt-8 flex justify-center">
                <a
                  href="/vesileler"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-pine/25 bg-canvas px-6 py-2.5 font-display text-sm font-bold text-pine transition-colors hover:bg-pine hover:text-lime-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
                >
                  Tüm Özel Günleri Gör ({occasions.length})
                  <ArrowRight className="size-4" aria-hidden="true" />
                </a>
              </div>
            )}
          </>
        ) : (
          <div className="mt-9 rounded-[24px] bg-canvas/80 p-10 text-center text-sm text-[#333B35]">
            <p role="status">
              {loadError ? 'Özel günler ve vesileler yüklenemedi.' : 'Özel günler yükleniyor…'}
            </p>
            {loadError && (
              <button
                type="button"
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm font-semibold text-pine underline-offset-4 hover:underline"
                onClick={() => {
                  setLoadError(false);
                  setAttempt((value) => value + 1);
                }}
              >
                Tekrar Dene
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
