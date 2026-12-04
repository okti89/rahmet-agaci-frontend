import { useEffect, useState } from 'react';
import Markdown, { type Components } from 'react-markdown';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  HeartHandshake,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { ApiError } from '../lib/api';
import { usePageTitle } from '../lib/document-title';
import { notifySuccess } from '../lib/toast';
import {
  estimateReadingMinutes,
  fetchGuideArticleDetail,
  fetchGuideArticles,
  formatGuideDate,
  normalizeGuideCoverUrl,
  type GuideArticleDetail,
  type GuideArticleSummary,
} from '../lib/guides';

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h2 className="mt-8 mb-3 font-display text-2xl leading-snug font-bold text-ink first:mt-0">
      {children}
    </h2>
  ),
  h2: ({ children }) => (
    <h2 className="mt-8 mb-3 font-display text-2xl leading-snug font-bold text-ink first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 mb-2.5 font-display text-xl leading-snug font-bold text-pine">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="my-4 text-[16px] leading-[1.78] text-[#262E28]">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="my-4 list-disc space-y-2 pl-6 text-[16px] leading-[1.75] text-[#262E28]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-4 list-decimal space-y-2 pl-6 text-[16px] leading-[1.75] text-[#262E28]">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-6 rounded-r-2xl border-l-4 border-pine bg-sage-card/45 px-5 py-3.5 text-[15.5px] leading-relaxed text-ink">
      {children}
    </blockquote>
  ),
  strong: ({ children }) => <strong className="font-bold text-ink">{children}</strong>,
  a: ({ href, children }) => {
    const isExternal = Boolean(href && /^https?:\/\//i.test(href));
    return (
      <a
        href={href}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="font-semibold text-pine underline underline-offset-4 hover:text-[#00352C]"
      >
        {children}
      </a>
    );
  },
  hr: () => <hr className="my-8 border-black/10" />,
};

export function GuideDetailPage({ slug }: { slug: string }) {
  const [article, setArticle] = useState<GuideArticleDetail | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<GuideArticleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [coverFailed, setCoverFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  usePageTitle(article?.title);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError('');
    setCoverFailed(false);

    Promise.all([
      fetchGuideArticleDetail(slug, controller.signal),
      fetchGuideArticles({ page: 1 }, controller.signal).catch(() => null),
    ])
      .then(([detail, listData]) => {
        if (controller.signal.aborted) return;
        setArticle(detail);
        const others = (listData?.results ?? [])
          .filter((item) => item.slug !== detail.slug)
          .slice(0, 4);
        setRelatedArticles(others);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 404) {
          setNotFound(true);
          return;
        }
        setError(cause instanceof Error && cause.message ? cause.message : 'Rehber yazısı yüklenemedi.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [slug, reloadTick]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      notifySuccess('Rehber bağlantısı kopyalandı');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  if (loading) {
    return (
      <section className="mx-auto w-full max-w-[1280px] px-6 py-10 sm:px-10 lg:px-14">
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-[28px] border border-pine/15 bg-white px-6 py-14 text-center">
          <Loader2 className="size-7 animate-spin text-pine" aria-hidden="true" />
          <p role="status" className="font-display text-base font-semibold text-ink">
            Rehber yazısı yükleniyor…
          </p>
        </div>
      </section>
    );
  }

  if (notFound) {
    return (
      <section className="mx-auto w-full max-w-[920px] px-6 py-10 sm:px-10 lg:px-14">
        <div className="rounded-[28px] border border-pine/15 bg-white px-6 py-14 text-center shadow-[0_12px_36px_rgba(14,21,14,0.04)] sm:px-12">
          <BookOpen className="mx-auto size-11 text-pine/65" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-bold text-ink sm:text-3xl">
            Rehber yazısı bulunamadı
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4A534C]">
            Aradığınız rehber yazısı yayından kaldırılmış veya bağlantı adresi değişmiş olabilir.
          </p>
          <a
            href="/rehber"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-sm font-bold text-lime-brand hover:bg-[#00352C]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Rehbere Dön
          </a>
        </div>
      </section>
    );
  }

  if (error || !article) {
    return (
      <section className="mx-auto w-full max-w-[920px] px-6 py-10 sm:px-10 lg:px-14">
        <div role="alert" className="rounded-[28px] border border-red-200 bg-white p-8 text-center">
          <p className="font-display text-lg font-bold text-ink">Yazı yüklenemedi</p>
          <p className="mt-1.5 text-sm text-[#4A534C]">{error}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Tekrar Dene
            </button>
            <a
              href="/rehber"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-pine/25 bg-canvas px-5 py-2 font-display text-xs font-bold text-pine"
            >
              Rehbere Dön
            </a>
          </div>
        </div>
      </section>
    );
  }

  const coverUrl = !coverFailed ? normalizeGuideCoverUrl(article.cover_image) : null;
  const publishedText = formatGuideDate(article.published_at);
  const readingMinutes = estimateReadingMinutes(article.body);

  return (
    <section className="mx-auto w-full max-w-[1280px] px-6 py-4 pb-12 sm:px-10 lg:px-14">
      <a
        href="/rehber"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Rehbere Dön
      </a>

      <div className="mt-5 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left Main Article Card */}
        <article className="overflow-hidden rounded-[28px] border border-pine/15 bg-white shadow-[0_12px_36px_rgba(14,21,14,0.03)]">
          {coverUrl && (
            <div className="aspect-[16/9] max-h-[420px] w-full overflow-hidden bg-[#ECEEE6]">
              <img
                src={coverUrl}
                alt={article.cover_alt_text || article.title}
                onError={() => setCoverFailed(true)}
                className="size-full object-cover"
              />
            </div>
          )}

          <div className="p-6 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-[#4A534C]">
                <a
                  href={`/rehber?category=${encodeURIComponent(article.category.slug)}`}
                  className="rounded-full bg-sage-card px-3.5 py-1 font-display font-bold text-pine transition-colors hover:bg-[#c8dac5]"
                >
                  {article.category.name}
                </a>
                {publishedText && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-pine" aria-hidden="true" />
                    Yayımlandı: {publishedText}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5 text-pine" aria-hidden="true" />
                  {readingMinutes} dk okuma
                </span>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/20 bg-canvas px-3.5 py-1.5 text-xs font-bold text-pine transition-colors hover:bg-sage-card"
              >
                {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                {copied ? 'Kopyalandı' : 'Bağlantıyı Kopyala'}
              </button>
            </div>

            <h1 className="mt-4 font-display text-2xl leading-[1.16] font-bold tracking-[-0.02em] text-ink sm:text-3xl lg:text-[34px]">
              {article.title}
            </h1>

            <p className="mt-3 border-b border-black/8 pb-6 text-base leading-relaxed font-medium text-[#333B35] sm:text-lg">
              {article.summary}
            </p>

            <div className="mt-6">
              <Markdown components={markdownComponents}>{article.body}</Markdown>
            </div>

            {article.show_charity_link && (
              <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-[24px] bg-sage-card p-6 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    Sevdikleriniz adına hayır etkinliği başlatın
                  </h2>
                  <p className="mt-1 text-sm text-[#2F3631]">
                    Sevdikleriniz adına yeni bir hayır planlayabilir veya yakındaki etkinliklere katılabilirsiniz.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2.5">
                  <a
                    href="/hayir/olustur"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-sm font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                  >
                    <HeartHandshake className="size-4" aria-hidden="true" />
                    Hayır Başlat
                  </a>
                  <a
                    href="/hayir"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-2.5 font-display text-sm font-semibold text-pine transition-colors hover:bg-canvas"
                  >
                    Yakındaki Hayırlar
                  </a>
                </div>
              </div>
            )}
          </div>
        </article>

        {/* Right Sticky Sidebar */}
        <aside className="space-y-6 lg:sticky lg:top-28" aria-label="Yazı ek bilgileri">
          {article.sources.length > 0 && (
            <section className="rounded-[24px] border border-pine/15 bg-white p-6 shadow-[0_8px_24px_rgba(14,21,14,0.03)]">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <ExternalLink className="size-4 text-pine" aria-hidden="true" />
                <span>Kaynaklar</span>
              </h2>

              <ul className="mt-4 space-y-2.5">
                {article.sources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-2xl border border-black/8 bg-canvas p-3.5 transition-colors hover:border-pine/35 hover:bg-sage-card/35"
                    >
                      <span className="flex items-start justify-between gap-2 text-sm font-semibold text-ink">
                        <span>{source.title}</span>
                        <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-pine" aria-hidden="true" />
                      </span>
                      {source.checked_on && (
                        <span className="mt-1 block text-xs text-[#4A534C]">
                          Kontrol: {formatGuideDate(source.checked_on)}
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {relatedArticles.length > 0 && (
            <section className="rounded-[24px] border border-pine/15 bg-white p-6 shadow-[0_8px_24px_rgba(14,21,14,0.03)]">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <BookOpen className="size-4 text-pine" aria-hidden="true" />
                <span>Diğer Rehber Yazıları</span>
              </h2>

              <ul className="mt-4 space-y-2.5">
                {relatedArticles.map((item) => (
                  <li key={item.slug}>
                    <a
                      href={`/rehber/${encodeURIComponent(item.slug)}`}
                      className="block rounded-2xl border border-black/8 bg-canvas p-3.5 transition-colors hover:border-pine/35 hover:bg-sage-card/35"
                    >
                      <span className="block font-display text-sm font-bold text-ink">
                        {item.title}
                      </span>
                      <span className="mt-1 block text-xs font-medium text-pine">
                        {item.category.name}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>

              <a
                href="/rehber"
                className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-sage-card px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-[#c8dac5]"
              >
                <span>Tüm Rehber Yazıları</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </a>
            </section>
          )}
        </aside>
      </div>
    </section>
  );
}
