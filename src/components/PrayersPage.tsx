import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { fetchPublicPrayers, type PrayerOption } from '../lib/charity';
import { getFieldControlClass } from './ui/field';

export function PrayersPage() {
  const [prayers, setPrayers] = useState<PrayerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchPublicPrayers(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) {
          setPrayers(items);
          setLoading(false);
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setError('Dua ve sure listesi şu anda yüklenemedi. Lütfen tekrar deneyin.');
          setLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [reloadNonce]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    if (!q) return prayers;
    return prayers.filter(
      (item) =>
        item.title.toLocaleLowerCase('tr-TR').includes(q)
        || (item.reference ?? '').toLocaleLowerCase('tr-TR').includes(q),
    );
  }, [prayers, search]);

  return (
    <section className="mx-auto w-full max-w-[1320px] px-6 pt-3 pb-20 sm:px-10 lg:px-14">
      <a
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Ana Sayfaya Dön
      </a>

      {/* Editorial Hero + Search */}
      <div className="mt-4 rounded-[28px] bg-pine px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-bold text-pine">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Sesli Tilavet · Okunuş &amp; Meal
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] sm:text-4xl lg:text-[42px]">
              Dualar &amp; Sureler
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-[15.5px]">
              Sevdiklerinizin ruhuna veya hayırlarınıza eşlik etmesi için Kur’an surelerini ve duaları Arapçası, Türkçe okunuşu, anlamı ve sesli tilavetiyle okuyup dinleyin.
            </p>
          </div>

          <div className="w-full max-w-sm rounded-2xl bg-white p-1.5 text-ink shadow-sm">
            <label htmlFor="prayers-search-input" className="sr-only">
              Sure veya dua ara
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#4A534C]" aria-hidden="true" />
              <input
                id="prayers-search-input"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Sure veya dua ara…"
                className={getFieldControlClass({ hasLeftIcon: true, className: 'border-0 shadow-none' })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Prayers Grid */}
      <div className="mt-8">
        {loading ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center rounded-[24px] border border-pine/15 bg-white p-8 text-center">
            <Loader2 className="size-7 animate-spin text-pine" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-[#4A534C]">Dualar yükleniyor…</p>
          </div>
        ) : error ? (
          <div role="alert" className="rounded-[24px] border border-red-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-[#8B1E1F]">{error}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Tekrar Dene
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[24px] border border-pine/15 bg-white p-10 text-center">
            <BookOpen className="mx-auto size-8 text-pine/55" aria-hidden="true" />
            <p className="mt-3 font-display text-lg font-bold text-ink">
              Aramanıza uygun dua veya sure bulunamadı
            </p>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="mt-4 inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/25 bg-canvas px-5 py-2 font-display text-xs font-bold text-pine hover:bg-sage-card"
            >
              Tümünü Göster
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((prayer) => (
              <a
                key={prayer.id}
                href={`/dualar/${encodeURIComponent(prayer.slug)}`}
                className="group flex flex-col justify-between rounded-[24px] border border-pine/15 bg-white p-6 shadow-[0_10px_28px_rgba(14,21,14,0.03)] transition-all hover:-translate-y-0.5 hover:border-pine/45 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-sage-card text-pine transition-colors group-hover:bg-pine group-hover:text-lime-brand">
                      <BookOpen className="size-5" aria-hidden="true" />
                    </span>
                    {prayer.reference && (
                      <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-pine">
                        {prayer.reference}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 font-display text-xl font-bold text-ink transition-colors group-hover:text-pine">
                    {prayer.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4A534C]">
                    Arapça metin, Türkçe okunuşu, meali ve sesli tilavetiyle birlikte.
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-black/8 pt-4 font-display text-xs font-bold text-pine">
                  <span>Oku &amp; Dinle</span>
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Related Links Strip */}
      <div className="mt-12 flex flex-col items-start justify-between gap-5 rounded-[26px] bg-[#E8DCC6]/50 px-6 py-7 sm:flex-row sm:items-center sm:px-8">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Birlikte Dua &amp; Ortak Hatim
          </h2>
          <p className="mt-1 text-sm text-[#333B35]">
            30 cüzlük ortak hatim halkalarına katılabilir veya çevrenizdeki hayırlara dua bırakabilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <a
            href="/hatim"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
          >
            <Users className="size-4" aria-hidden="true" />
            Ortak Hatimler &amp; 30 Cüz
          </a>
          <a
            href="/hayir"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-pine/25 bg-white px-5 py-2.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card"
          >
            <Compass className="size-4" aria-hidden="true" />
            Yakındaki Hayırlar
          </a>
        </div>
      </div>
    </section>
  );
}
