import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Calendar, RefreshCw } from 'lucide-react';
import {
  GUIDES_PAGE_SIZE,
  fetchGuideArticles,
  fetchGuideCategories,
  formatGuideDate,
  normalizeGuideCoverUrl,
  type GuideArticleSummary,
  type GuideCategory,
  type PaginatedGuideResponse,
} from '../lib/guides';

function readInitialGuideParams(): { category: string; page: number } {
  if (typeof window === 'undefined') return { category: '', page: 1 };
  const params = new URLSearchParams(window.location.search);
  const category = params.get('category')?.trim() ?? '';
  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  return { category, page };
}

function buildPaginationItems(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const items: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) items.push('ellipsis');
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < totalPages - 1) items.push('ellipsis');
  items.push(totalPages);
  return items;
}

function GuideCard({ article }: { article: GuideArticleSummary }) {
  const [coverFailed, setCoverFailed] = useState(false);
  const coverUrl = !coverFailed ? normalizeGuideCoverUrl(article.cover_image) : null;
  const href = `/rehber/${encodeURIComponent(article.slug)}`;
  const publishedText = formatGuideDate(article.published_at);

  return (
    <a
      href={href}
      className="group flex flex-col overflow-hidden rounded-[24px] border border-pine/15 bg-white shadow-[0_10px_30px_rgba(14,21,14,0.03)] transition-colors hover:border-pine/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECEEE6]">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={article.cover_alt_text || article.title}
            decoding="async"
            onError={() => setCoverFailed(true)}
            className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-sage-card/65 text-pine">
            <BookOpen className="size-10" aria-hidden="true" />
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-sage-card px-3 py-1 font-display text-xs font-bold text-pine shadow-xs">
          {article.category.name}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <h2 className="font-display text-[20px] leading-snug font-bold tracking-[-0.015em] text-ink transition-colors group-hover:text-pine">
            {article.title}
          </h2>
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#2F3631]">
            {article.summary}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-black/8 pt-3.5 text-xs">
          {publishedText ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#4A534C]">
              <Calendar className="size-3.5 text-pine" aria-hidden="true" />
              {publishedText}
            </span>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-1 font-display font-bold text-pine">
            Yazıyı Oku
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </a>
  );
}

export function GuidesPage() {
  const initial = readInitialGuideParams();
  const listTopRef = useRef<HTMLDivElement>(null);

  const [categories, setCategories] = useState<GuideCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState(initial.category);
  const [page, setPage] = useState(initial.page);
  const [articlesResponse, setArticlesResponse] = useState<PaginatedGuideResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedCategory) params.set('category', selectedCategory);
    if (page > 1) params.set('page', String(page));
    const query = params.toString();
    const targetUrl = query ? `/rehber?${query}` : '/rehber';
    window.history.replaceState(null, '', targetUrl);
  }, [selectedCategory, page]);

  useEffect(() => {
    const controller = new AbortController();
    fetchGuideCategories(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setCategories(list);
      })
      .catch(() => {
        // Categories are optional if the main list also fails; main grid shows the error banner
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetchGuideArticles({ category: selectedCategory, page }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setArticlesResponse(data);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error && cause.message ? cause.message : 'Rehber yazıları yüklenemedi.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [selectedCategory, page, reloadTick]);

  const articles = articlesResponse?.results ?? [];
  const totalCount = articlesResponse?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / GUIDES_PAGE_SIZE));

  function handleCategoryChange(slug: string) {
    if (slug === selectedCategory) return;
    setSelectedCategory(slug);
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    setPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <section className="mx-auto w-full max-w-[1360px] px-6 py-4 pb-12 sm:px-10 lg:px-14">
      {/* Pine Editorial Hero */}
      <div className="rounded-[28px] bg-pine p-6 text-white shadow-[0_18px_48px_rgba(0,71,60,0.16)] sm:p-8 lg:p-10">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em] sm:text-4xl lg:text-[42px]">
              Rehber
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-[15.5px]">
              Cenaze sonrası ilk adımlar, ibadet ve dua usulleri ile paylaşma gelenekleri üzerine güvenilir kaynaklara dayanan yazıları inceleyin.
            </p>
          </div>

          {!loading && !error && (
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-lime-brand px-4 py-2 font-display text-xs font-extrabold text-pine tabular-nums">
              <BookOpen className="size-4" aria-hidden="true" />
              {totalCount} Yazı
            </span>
          )}
        </div>
      </div>

      {/* Category Filter Bar */}
      <div
        ref={listTopRef}
        role="group"
        aria-label="Rehber kategorileri"
        className="mt-6 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          aria-pressed={!selectedCategory}
          onClick={() => handleCategoryChange('')}
          className={`min-h-10 cursor-pointer rounded-full px-4 py-2 font-display text-xs font-bold transition-colors ${
            !selectedCategory
              ? 'bg-pine text-lime-brand'
              : 'border border-black/12 bg-white text-ink hover:border-pine/45 hover:text-pine'
          }`}
        >
          Tümü
        </button>

        {categories.map((cat) => {
          const active = selectedCategory === cat.slug;
          return (
            <button
              key={cat.slug}
              type="button"
              aria-pressed={active}
              onClick={() => handleCategoryChange(cat.slug)}
              className={`min-h-10 cursor-pointer rounded-full px-4 py-2 font-display text-xs font-bold transition-colors ${
                active
                  ? 'bg-pine text-lime-brand'
                  : 'border border-black/12 bg-white text-ink hover:border-pine/45 hover:text-pine'
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {error ? (
        <div role="alert" className="mt-6 rounded-[24px] border border-red-200 bg-white p-8 text-center">
          <p className="font-display text-lg font-bold text-ink">Rehber yazıları yüklenemedi</p>
          <p className="mt-1.5 text-sm text-[#4A534C]">{error}</p>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Tekrar Dene
          </button>
        </div>
      ) : loading ? (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((key) => (
            <div key={key} className="h-[360px] animate-pulse rounded-[24px] bg-white" />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="mt-6 rounded-[24px] border border-pine/15 bg-white px-6 py-12 text-center">
          <BookOpen className="mx-auto size-10 text-pine/65" aria-hidden="true" />
          <h2 className="mt-3 font-display text-xl font-bold text-ink">
            Bu kategoride henüz yayımlanmış yazı bulunmuyor
          </h2>
          <p className="mt-1.5 text-sm text-[#4A534C]">
            Diğer kategorilerdeki rehber yazılarına göz atabilirsiniz.
          </p>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => handleCategoryChange('')}
              className="mt-5 inline-flex min-h-10 cursor-pointer items-center rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
            >
              Tüm Yazıları Göster
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <GuideCard key={article.slug} article={article} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Rehber sayfalandırma"
              className="mt-8 flex flex-wrap items-center justify-center gap-2"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => handlePageChange(page - 1)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/20 bg-white px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Önceki
              </button>

              {buildPaginationItems(page, totalPages).map((entry, idx) =>
                entry === 'ellipsis' ? (
                  <span key={`ellipsis-${idx}`} className="px-1.5 text-sm font-semibold text-[#4A534C]">
                    …
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    aria-current={entry === page ? 'page' : undefined}
                    onClick={() => handlePageChange(entry)}
                    className={`inline-flex size-10 cursor-pointer items-center justify-center rounded-full font-display text-xs font-bold tabular-nums transition-colors ${
                      entry === page
                        ? 'bg-pine text-lime-brand'
                        : 'border border-pine/20 bg-white text-ink hover:bg-sage-card hover:text-pine'
                    }`}
                  >
                    {entry}
                  </button>
                ),
              )}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => handlePageChange(page + 1)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/20 bg-white px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card disabled:cursor-not-allowed disabled:opacity-45"
              >
                Sonraki
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
