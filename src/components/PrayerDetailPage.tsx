import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  Loader2,
  Share2,
} from 'lucide-react';
import { ApiError } from '../lib/api';
import { usePageTitle } from '../lib/document-title';
import { notifySuccess } from '../lib/toast';
import {
  fetchPrayerDetail,
  fetchPublicPrayers,
  type PrayerDetail,
  type PrayerOption,
} from '../lib/charity';
import { PrayerReaderPlayer } from './PrayerReaderPlayer';

export function PrayerDetailPage({ slug }: { slug: string }) {
  const [detail, setDetail] = useState<PrayerDetail | null>(null);
  const [allPrayers, setAllPrayers] = useState<PrayerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  usePageTitle(detail?.title);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError('');

    Promise.all([
      fetchPrayerDetail(slug, controller.signal),
      fetchPublicPrayers(controller.signal).catch(() => [] as PrayerOption[]),
    ]).then(
      ([prayerData, list]) => {
        if (controller.signal.aborted) return;
        setDetail(prayerData);
        setAllPrayers(list);
        setLoading(false);
      },
      (err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setError('Dua metni şu anda yüklenemedi. Lütfen tekrar deneyin.');
        }
        setLoading(false);
      },
    );

    return () => controller.abort();
  }, [slug]);

  const { prevPrayer, nextPrayer, otherPrayers } = useMemo(() => {
    const idx = allPrayers.findIndex((p) => p.slug === slug);
    const prev = idx > 0 ? allPrayers[idx - 1] : null;
    const next = idx >= 0 && idx < allPrayers.length - 1 ? allPrayers[idx + 1] : null;
    const others = allPrayers.filter((p) => p.slug !== slug).slice(0, 6);
    return { prevPrayer: prev, nextPrayer: next, otherPrayers: others };
  }, [allPrayers, slug]);

  async function handleCopyShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      notifySuccess('Dua bağlantısı kopyalandı');
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      setCopiedLink(false);
    }
  }

  if (loading) {
    return (
      <section className="mx-auto w-full max-w-[1040px] px-6 pt-6 pb-20 sm:px-10">
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-[28px] border border-pine/15 bg-white p-10 text-center">
          <Loader2 className="size-8 animate-spin text-pine" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#4A534C]">Dua yükleniyor…</p>
        </div>
      </section>
    );
  }

  if (notFound || error || !detail) {
    return (
      <section className="mx-auto w-full max-w-[920px] px-6 pt-6 pb-20 sm:px-10">
        <a
          href="/dualar"
          className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Dualar &amp; Surelere Dön
        </a>

        <div className="mt-6 rounded-[28px] border border-pine/15 bg-white px-6 py-12 text-center sm:px-10">
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            {notFound ? 'Aradığınız dua bulunamadı' : 'Dua şu anda yüklenemedi'}
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm text-[#4A534C]">
            {notFound ? 'Dua yayından kaldırılmış veya bağlantısı değişmiş olabilir.' : error}
          </p>
          <a
            href="/dualar"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C]"
          >
            Tüm Duaları Gör
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-[1040px] px-6 pt-3 pb-20 sm:px-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/dualar"
          className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Dualar &amp; Surelere Dön
        </a>

        <button
          type="button"
          onClick={() => void handleCopyShare()}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card"
        >
          {copiedLink ? <Check className="size-3.5" aria-hidden="true" /> : <Share2 className="size-3.5" aria-hidden="true" />}
          {copiedLink ? 'Bağlantı Kopyalandı' : 'Paylaş'}
        </button>
      </div>

      {/* Header Card */}
      <div className="mt-4 rounded-[28px] bg-pine px-6 py-7 text-white sm:px-9 sm:py-9">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-bold text-pine">
            <BookOpen className="size-3.5" aria-hidden="true" />
            Dua &amp; Tilavet
          </span>
          {detail.reference && (
            <span className="rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
              {detail.reference}
            </span>
          )}
        </div>

        <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
          {detail.title}
        </h1>

        {(detail.text_attribution || detail.source_url) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/80">
            {detail.text_attribution && <span>Kaynak: {detail.text_attribution}</span>}
            {detail.source_url && (
              <a
                href={detail.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-lime-brand underline-offset-4 hover:underline"
              >
                Kaynağı Görüntüle
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Continuous Prayer Reader */}
      <div className="mt-6 rounded-[28px] border border-pine/15 bg-white p-5 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
        <PrayerReaderPlayer
          key={detail.slug}
          title={detail.title}
          reference={detail.reference}
          arabicText={detail.arabic_text}
          turkishMeaning={detail.turkish_meaning}
          turkishTextType={detail.turkish_text_type}
          audioUrl={detail.audio_url}
          audioAttribution={detail.audio_attribution}
          verses={detail.verses}
        />
      </div>

      {/* Prev / Next Navigation */}
      {(prevPrayer || nextPrayer) && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {prevPrayer ? (
            <a
              href={`/dualar/${encodeURIComponent(prevPrayer.slug)}`}
              className="flex items-center gap-3 rounded-2xl border border-pine/15 bg-white p-4 transition-colors hover:border-pine/40"
            >
              <ArrowLeft className="size-4 shrink-0 text-pine" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#4A534C]">Önceki</p>
                <p className="truncate font-display text-sm font-bold text-ink">{prevPrayer.title}</p>
              </div>
            </a>
          ) : (
            <div />
          )}

          {nextPrayer && (
            <a
              href={`/dualar/${encodeURIComponent(nextPrayer.slug)}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-pine/15 bg-white p-4 text-right transition-colors hover:border-pine/40"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-[#4A534C]">Sonraki</p>
                <p className="truncate font-display text-sm font-bold text-ink">{nextPrayer.title}</p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-pine" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {/* Quick switcher to other prayers */}
      {otherPrayers.length > 0 && (
        <section className="mt-8 rounded-[24px] bg-white p-6 border border-pine/12">
          <h2 className="font-display text-base font-bold text-ink">Diğer Dualar &amp; Sureler</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {otherPrayers.map((item) => (
              <a
                key={item.id}
                href={`/dualar/${encodeURIComponent(item.slug)}`}
                className="inline-flex items-center rounded-full border border-pine/20 bg-canvas px-4 py-1.5 text-xs font-semibold text-pine transition-colors hover:bg-sage-card"
              >
                {item.title}
              </a>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
