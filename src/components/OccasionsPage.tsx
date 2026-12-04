import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { fetchCharityOccasions, type CharityOccasion } from '../lib/charity';
import { OccasionCard, occasionCategoryLabels } from './VefaSection';

export function OccasionsPage() {
  const [occasions, setOccasions] = useState<CharityOccasion[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [openOrdersOnly, setOpenOrdersOnly] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);

    fetchCharityOccasions(controller.signal).then(
      (items) => {
        if (controller.signal.aborted) return;
        setOccasions(items);
        setLoading(false);
      },
      () => {
        if (controller.signal.aborted) return;
        setLoadError(true);
        setLoading(false);
      },
    );

    return () => controller.abort();
  }, [attempt]);

  const categories = useMemo(() => {
    if (!occasions) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of occasions) {
      if (item.category && !seen.has(item.category)) {
        seen.add(item.category);
        list.push(item.category);
      }
    }
    return list;
  }, [occasions]);

  const filteredOccasions = useMemo(() => {
    if (!occasions) return [];
    return occasions.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (openOrdersOnly && !item.is_open_for_orders) return false;
      return true;
    });
  }, [occasions, selectedCategory, openOrdersOnly]);

  return (
    <section className="mx-auto max-w-[1260px] px-4 pt-6 pb-16 sm:px-8 lg:px-12 lg:pt-8">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-card px-3.5 py-1 text-xs font-semibold text-pine">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Vefa &amp; Dua
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.025em] text-ink sm:text-4xl">
          Özel Günler ve Vesileler
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#4A534C] sm:text-base">
          Mübarek geceler, kandil vesileleri ve büyüklerimizin aziz hatırası için hazırlanan tüm hayır vesilelerini
          inceleyip hayrınızı başlatabilirsiniz.
        </p>
      </div>

      {!loading && !loadError && occasions && occasions.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kategori filtresi">
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`min-h-10 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                selectedCategory === 'all'
                  ? 'border-pine bg-pine text-lime-brand'
                  : 'border-black/12 bg-white text-ink hover:border-pine/45'
              }`}
            >
              Tümü ({occasions.length})
            </button>

            {categories.map((cat) => {
              const selected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-10 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                    selected
                      ? 'border-pine bg-pine text-lime-brand'
                      : 'border-black/12 bg-white text-ink hover:border-pine/45'
                  }`}
                >
                  {occasionCategoryLabels[cat] ?? cat}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={openOrdersOnly}
            onClick={() => setOpenOrdersOnly((prev) => !prev)}
            className={`min-h-10 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
              openOrdersOnly
                ? 'border-pine bg-sage-card text-pine'
                : 'border-black/12 bg-white text-[#4A534C] hover:border-pine/45 hover:text-ink'
            }`}
          >
            Yalnızca Talebe Açıklar
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className="h-80 animate-pulse rounded-[24px] bg-sage-card/40" />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="mt-8 rounded-[24px] border border-black/8 bg-white p-10 text-center"
        >
          <p className="text-sm font-medium text-ink">Özel günler ve vesileler şu anda yüklenemedi.</p>
          <button
            type="button"
            onClick={() => setAttempt((prev) => prev + 1)}
            className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Tekrar Dene
          </button>
        </div>
      ) : filteredOccasions.length === 0 ? (
        <div className="mt-8 rounded-[24px] border border-black/8 bg-white p-10 text-center">
          <p className="text-sm text-[#4A534C]">Seçili filtreye uygun özel gün veya vesile bulunamadı.</p>
          {(selectedCategory !== 'all' || openOrdersOnly) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setOpenOrdersOnly(false);
              }}
              className="mt-4 inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/25 bg-canvas px-5 py-2 text-xs font-bold text-pine hover:bg-sage-card/55"
            >
              Filtreyi Temizle
            </button>
          )}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredOccasions.map((item, idx) => (
            <OccasionCard key={item.id} occasion={item} index={idx} />
          ))}
        </div>
      )}
    </section>
  );
}
