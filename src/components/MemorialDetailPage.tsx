import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookHeart,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Heart,
  HeartHandshake,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Maximize2,
  MessageSquareHeart,
  Pencil,
  UserRound,
  Users,
} from 'lucide-react';
import memorialFallbackPhoto from '../assets/auth-ani.webp';
import { ApiError } from '../lib/api';
import { type Profile } from '../lib/auth';
import {
  fetchPrayerDetail,
  fetchPublicPrayers,
  parseCharityApiErrors,
  type PrayerDetail,
  type PrayerOption,
} from '../lib/charity';
import {
  fetchMemorialDetail,
  fetchMemorialGallery,
  fetchMemorialGuestbook,
  fetchMemorialPrayers,
  fetchMemorialTimeline,
  formatMemorialFullDate,
  submitMemorialGuestbookEntry,
  submitMemorialPrayer,
  type MemorialDetail,
  type MemorialGalleryPhoto,
  type MemorialGuestbookEntry,
  type MemorialLifeEvent,
  type MemorialPrayerEntry,
} from '../lib/memorials';
import {
  MemorialManagePanel,
  type MemorialManageTab,
} from './MemorialManagePanel';
import { PrayerReaderPlayer } from './PrayerReaderPlayer';
import { PhotoLightbox } from './PhotoLightbox';
import { usePageTitle } from '../lib/document-title';
import { notifySuccess } from '../lib/toast';
import { getFieldControlClass } from './ui/field';
import { FormSelect } from './ui/select';

const entryDateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function generateRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const r = Math.floor(Math.random() * 16);
    const v = char === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function normalizePhotoUrl(raw: string | null, mediaVersion = 0) {
  if (!raw) return null;
  let relative = raw;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      const parsed = new URL(raw);
      relative = `${parsed.pathname}${parsed.search}`;
    } catch {
      relative = raw;
    }
  }
  if (!mediaVersion) return relative;
  const sep = relative.includes('?') ? '&' : '?';
  return `${relative}${sep}v=${mediaVersion}`;
}

function formatEntryDate(raw: string) {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return entryDateFormatter.format(parsed);
}

function buildBurialMapUrl(detail: MemorialDetail) {
  if (detail.burial_latitude && detail.burial_longitude) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${detail.burial_latitude},${detail.burial_longitude}`)}`;
  }
  const locationText = [detail.burial_place, detail.burial_address].filter(Boolean).join(', ').trim();
  if (!locationText) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationText)}`;
}

export function MemorialDetailPage({
  code,
  user,
}: {
  code: string;
  user: Profile | null | undefined;
}) {
  const [detail, setDetail] = useState<MemorialDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);

  usePageTitle(detail ? `${detail.full_name} — Anı Sayfası` : null);
  const [manageTab, setManageTab] = useState<MemorialManageTab>('general');
  const [mediaVersion, setMediaVersion] = useState(0);
  const managePanelRef = useRef<HTMLDivElement>(null);

  const [timeline, setTimeline] = useState<MemorialLifeEvent[]>([]);
  const [gallery, setGallery] = useState<MemorialGalleryPhoto[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const lightboxPhotos = useMemo(
    () =>
      gallery.map((photo) => ({
        id: photo.id,
        src: normalizePhotoUrl(photo.image_url, mediaVersion) ?? photo.image_url,
        alt: photo.caption || detail?.full_name || 'Anı fotoğrafı',
        caption: photo.caption,
      })),
    [gallery, mediaVersion, detail?.full_name],
  );

  // Guestbook state
  const [guestbookEntries, setGuestbookEntries] = useState<MemorialGuestbookEntry[]>([]);
  const [guestbookNext, setGuestbookNext] = useState<string | null>(null);
  const [guestbookPage, setGuestbookPage] = useState(1);
  const [loadingMoreGuestbook, setLoadingMoreGuestbook] = useState(false);
  const [guestSenderName, setGuestSenderName] = useState('');
  const [guestMessage, setGuestMessage] = useState('');
  const [guestSubmitting, setGuestSubmitting] = useState(false);
  const [guestSuccess, setGuestSuccess] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  // Prayer corner state
  const [prayers, setPrayers] = useState<PrayerOption[]>([]);
  const [selectedPrayerId, setSelectedPrayerId] = useState<number | null>(null);
  const [prayerDetail, setPrayerDetail] = useState<PrayerDetail | null>(null);
  const [prayerDetailLoading, setPrayerDetailLoading] = useState(false);
  const [prayerCount, setPrayerCount] = useState(0);
  const [recentPrayers, setRecentPrayers] = useState<MemorialPrayerEntry[]>([]);
  const [prayerSenderName, setPrayerSenderName] = useState('');
  const [prayerSubmitting, setPrayerSubmitting] = useState(false);
  const [prayerSubmitted, setPrayerSubmitted] = useState(false);
  const [prayerError, setPrayerError] = useState<string | null>(null);
  const prayerRequestIdRef = useRef<string>(generateRequestId());
  const senderPrefilledRef = useRef(false);

  useEffect(() => {
    if (!user || senderPrefilledRef.current) return;
    const fullName = `${user.first_name} ${user.last_name}`.trim();
    if (fullName) {
      senderPrefilledRef.current = true;
      setGuestSenderName((cur) => cur || fullName);
      setPrayerSenderName((cur) => cur || fullName);
    }
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicPrayers(controller.signal).then(
      (items) => {
        if (controller.signal.aborted) return;
        setPrayers(items);
        if (items.length > 0) setSelectedPrayerId((cur) => cur ?? items[0].id);
      },
      () => { if (!controller.signal.aborted) setPrayers([]); },
    );
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    setCoverFailed(false);
    setManageOpen(false);

    fetchMemorialDetail(code, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setDetail(data);
        setLoading(false);

        fetchMemorialTimeline(code, controller.signal)
          .then((items) => { if (!controller.signal.aborted) setTimeline(items); })
          .catch(() => undefined);

        fetchMemorialGallery(code, controller.signal)
          .then((items) => { if (!controller.signal.aborted) setGallery(items); })
          .catch(() => undefined);

        if (data.guestbook_enabled || data.can_manage) {
          fetchMemorialGuestbook(code, 1, controller.signal)
            .then((res) => {
              if (controller.signal.aborted) return;
              setGuestbookEntries(res.results);
              setGuestbookNext(res.next);
              setGuestbookPage(1);
            })
            .catch(() => undefined);
        }

        fetchMemorialPrayers(code, controller.signal)
          .then((res) => {
            if (controller.signal.aborted) return;
            setPrayerCount(res.count);
            setRecentPrayers(res.results.slice(0, 4));
          })
          .catch(() => undefined);
      },
      (err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
          setNotFound(true);
        } else {
          setLoadError('Anı sayfası şu anda yüklenemedi. Lütfen tekrar deneyin.');
        }
        setLoading(false);
      },
    );

    return () => controller.abort();
  }, [code]);

  const selectedPrayerOption = useMemo(
    () => prayers.find((item) => item.id === selectedPrayerId) ?? prayers[0] ?? null,
    [prayers, selectedPrayerId],
  );

  useEffect(() => {
    if (!selectedPrayerOption) {
      setPrayerDetail(null);
      return;
    }
    const controller = new AbortController();
    setPrayerDetailLoading(true);
    fetchPrayerDetail(selectedPrayerOption.slug, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setPrayerDetail(data);
          setPrayerDetailLoading(false);
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setPrayerDetail(null);
          setPrayerDetailLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [selectedPrayerOption]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      notifySuccess('Anı sayfası bağlantısı kopyalandı');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  }

  async function handleLoadMoreGuestbook() {
    if (loadingMoreGuestbook || !guestbookNext) return;
    const nextPage = guestbookPage + 1;
    setLoadingMoreGuestbook(true);
    try {
      const controller = new AbortController();
      const res = await fetchMemorialGuestbook(code, nextPage, controller.signal);
      setGuestbookEntries((prev) => [...prev, ...res.results]);
      setGuestbookNext(res.next);
      setGuestbookPage(nextPage);
    } catch {
      // Keep existing entries intact cleanly.
    } finally {
      setLoadingMoreGuestbook(false);
    }
  }

  async function handleGuestbookSubmit(event: FormEvent) {
    event.preventDefault();
    if (!detail || guestSubmitting) return;
    if (!guestMessage.trim()) {
      setGuestError('Lütfen anı veya başsağlığı mesajınızı yazın.');
      return;
    }

    setGuestSubmitting(true);
    setGuestError(null);
    setGuestSuccess(false);

    try {
      const created = await submitMemorialGuestbookEntry(detail.code, {
        sender_name: guestSenderName.trim(),
        message: guestMessage.trim(),
      });
      setGuestbookEntries((prev) => [created, ...prev]);
      setGuestMessage('');
      setGuestSuccess(true);
      notifySuccess('Mesajınız anı defterine eklendi');
    } catch (error) {
      setGuestError(parseCharityApiErrors(error).formError);
    } finally {
      setGuestSubmitting(false);
    }
  }

  async function handlePrayerSubmit(event: FormEvent) {
    event.preventDefault();
    if (!detail || !selectedPrayerOption || prayerSubmitting || prayerSubmitted) return;
    setPrayerSubmitting(true);
    setPrayerError(null);

    try {
      const created = await submitMemorialPrayer(detail.code, {
        prayer: selectedPrayerOption.id,
        sender_name: prayerSenderName.trim(),
        request_id: prayerRequestIdRef.current,
      });
      setPrayerSubmitted(true);
      setPrayerCount((c) => c + 1);
      setRecentPrayers((prev) => [created, ...prev].slice(0, 4));
      notifySuccess('Duanız kaydedildi, Allah kabul etsin');
    } catch (error) {
      setPrayerError(parseCharityApiErrors(error).formError);
    } finally {
      setPrayerSubmitting(false);
    }
  }

  if (loading) {
    return (
      <section className="mx-auto w-full max-w-[1320px] px-6 pt-6 pb-16 sm:px-10 lg:px-14">
        <div className="h-64 animate-pulse rounded-[28px] bg-sage-card/55" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="h-80 animate-pulse rounded-[25px] bg-white" />
          <div className="h-80 animate-pulse rounded-[25px] bg-white" />
        </div>
      </section>
    );
  }

  if (notFound || loadError || !detail) {
    return (
      <section className="mx-auto w-full max-w-[780px] px-6 pt-6 pb-16 sm:px-10 lg:px-14">
        <a
          href="/anilar"
          className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Anı Sayfalarına Dön
        </a>

        <div className="mt-6 rounded-[28px] border border-black/8 bg-white p-8 text-center shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-12">
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            {notFound ? 'Anı sayfası bulunamadı' : 'Anı sayfası yüklenemedi'}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#4A534C]">
            {notFound
              ? 'Bu anı sayfası gizli tutuluyor olabilir veya bağlantı adresi değişmiş olabilir.'
              : loadError}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="/anilar"
              className="inline-flex min-h-11 items-center rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand"
            >
              Anı Sayfalarına Dön
            </a>
            <a
              href="/"
              className="inline-flex min-h-11 items-center rounded-full border border-pine/25 bg-canvas px-6 py-2.5 font-display text-xs font-semibold text-pine"
            >
              Ana Sayfaya Dön
            </a>
          </div>
        </div>
      </section>
    );
  }

  const birthFull = formatMemorialFullDate(detail.birth_date);
  const deathFull = formatMemorialFullDate(detail.death_date);
  const resolvedCover = normalizePhotoUrl(detail.photo_url, mediaVersion);
  const coverSrc = !coverFailed && resolvedCover
    ? resolvedCover
    : memorialFallbackPhoto;
  const burialPhotoSrc = normalizePhotoUrl(detail.burial_photo_url, mediaVersion);
  const burialMapUrl = buildBurialMapUrl(detail);
  const hasBurialInfo = Boolean(
    detail.burial_place || detail.burial_address || burialPhotoSrc || burialMapUrl,
  );
  const isPlatform = detail.management_type === 'platform';

  return (
    <section className="mx-auto w-full max-w-[1320px] px-6 pt-3 pb-16 sm:px-10 lg:px-14">
      <a
        href="/anilar"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Anı Sayfalarına Dön
      </a>

      {/* Hero Portrait & Summary Banner */}
      <div className="mt-4 overflow-hidden rounded-[28px] bg-pine p-6 text-white sm:p-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:gap-8">
          <div className="size-32 shrink-0 overflow-hidden rounded-[22px] border-2 border-white/20 bg-white/10 sm:size-40">
            <img
              src={coverSrc}
              alt={detail.full_name}
              onError={coverSrc === memorialFallbackPhoto ? undefined : () => setCoverFailed(true)}
              className="size-full object-cover"
            />
          </div>

          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-bold text-pine">
                {isPlatform ? 'Vefa Anması' : 'Aile Anı Sayfası'}
              </span>
              {detail.relationship && (
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                  {detail.relationship}
                </span>
              )}
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] sm:text-4xl lg:text-[42px]">
              {detail.full_name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/85">
              {(birthFull || deathFull) && (
                <p className="inline-flex items-center gap-2">
                  <Calendar className="size-4 shrink-0 text-lime-brand" aria-hidden="true" />
                  <span>
                    {birthFull && deathFull
                      ? `${birthFull} – ${deathFull}`
                      : birthFull
                        ? `Doğum: ${birthFull}`
                        : `Vefat: ${deathFull}`}
                  </span>
                </p>
              )}

              {(detail.burial_place || detail.burial_address) && (
                <p className="inline-flex items-center gap-2">
                  <MapPin className="size-4 shrink-0 text-lime-brand" aria-hidden="true" />
                  <span>{[detail.burial_place, detail.burial_address].filter(Boolean).join(' · ')}</span>
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`/hayir/olustur?ani=${encodeURIComponent(detail.code)}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-lime-brand px-6 py-2.5 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand"
              >
                <HeartHandshake className="size-4" aria-hidden="true" />
                Adına Hayır Başlat
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>

              <a
                href={`/hatim?ani=${encodeURIComponent(detail.code)}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 font-display text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                <Users className="size-4 text-lime-brand" aria-hidden="true" />
                Adına Ortak Hatim
              </a>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 font-display text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                {copiedLink ? <Check className="size-4 text-lime-brand" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copiedLink ? 'Bağlantı Kopyalandı' : 'Bağlantıyı Kopyala'}
              </button>

              {detail.can_manage && (
                <button
                  type="button"
                  aria-expanded={manageOpen}
                  onClick={() => {
                    const nextOpen = !manageOpen;
                    setManageOpen(nextOpen);
                    if (nextOpen) {
                      window.setTimeout(() => {
                        managePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 60);
                    }
                  }}
                  className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 font-display text-sm font-bold transition-colors ${
                    manageOpen
                      ? 'bg-white text-pine'
                      : 'border border-lime-brand/60 bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                  {manageOpen ? 'Düzenlemeyi Kapat' : 'Sayfayı Düzenle'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {detail.can_manage && manageOpen && (
        <div ref={managePanelRef}>
          <MemorialManagePanel
            detail={detail}
            timeline={timeline}
            gallery={gallery}
            guestbookEntries={guestbookEntries}
            guestbookHasMore={Boolean(guestbookNext)}
            loadingMoreGuestbook={loadingMoreGuestbook}
            activeTab={manageTab}
            mediaVersion={mediaVersion}
            onTabChange={setManageTab}
            onClose={() => setManageOpen(false)}
            onDetailUpdated={(next) => {
              setDetail(next);
              setCoverFailed(false);
              setMediaVersion((v) => v + 1);
            }}
            onTimelineChanged={(next) => {
              setTimeline(next);
              setMediaVersion((v) => v + 1);
            }}
            onGalleryChanged={(next) => {
              setGallery(next);
              setMediaVersion((v) => v + 1);
            }}
            onGuestbookEntryUpdated={(updated) => {
              setGuestbookEntries((prev) =>
                prev.map((item) => (item.id === updated.id ? updated : item)),
              );
            }}
            onLoadMoreGuestbook={() => void handleLoadMoreGuestbook()}
          />
        </div>
      )}

      {/* Main 2-Column Content */}
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Left Column */}
        <div className="space-y-6">
          {detail.biography && (
            <article className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
              <div className="flex items-center gap-2.5">
                <BookHeart className="size-5 text-pine" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold text-ink">Hayat Hikayesi</h2>
              </div>
              <p className="mt-4 text-[15px] leading-[1.75] whitespace-pre-line text-[#2F3631]">
                {detail.biography}
              </p>
            </article>
          )}

          {timeline.length > 0 && (
            <section aria-labelledby="timeline-heading" className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
              <div className="flex items-center gap-2.5">
                <Clock className="size-5 text-pine" aria-hidden="true" />
                <h2 id="timeline-heading" className="font-display text-xl font-bold text-ink">
                  Hayatından İzler
                </h2>
              </div>

              <ol className="mt-6 space-y-5 border-l-2 border-sage-card pl-5">
                {timeline.map((event) => {
                  const thumb = normalizePhotoUrl(event.image_url, mediaVersion);
                  return (
                    <li key={event.id} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-white bg-pine"
                      />
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          {event.event_year !== null && (
                            <span className="inline-block rounded-full bg-sage-card px-3 py-0.5 font-display text-xs font-bold text-pine tabular-nums">
                              {event.event_year}
                            </span>
                          )}
                          <h3 className="mt-1.5 font-display text-base font-bold text-ink">{event.title}</h3>
                          {event.description && (
                            <p className="mt-1 text-sm leading-relaxed text-[#333B35]">{event.description}</p>
                          )}
                        </div>
                        {thumb && (
                          <a
                            href={thumb}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block size-20 shrink-0 overflow-hidden rounded-xl bg-[#ECEEE6]"
                          >
                            <img src={thumb} alt={event.title} className="size-full object-cover" />
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {gallery.length > 0 && (
            <section aria-labelledby="gallery-heading" className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
              <div className="flex items-center gap-2.5">
                <ImageIcon className="size-5 text-pine" aria-hidden="true" />
                <h2 id="gallery-heading" className="font-display text-xl font-bold text-ink">
                  Fotoğraf Galerisi
                </h2>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {gallery.map((photo, index) => {
                  const photoSrc = normalizePhotoUrl(photo.image_url, mediaVersion) ?? photo.image_url;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setLightboxIndex(index)}
                      aria-label={photo.caption ? `${photo.caption} fotoğrafını büyüt` : `${index + 1}. fotoğrafı büyüt`}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-black/8 bg-canvas text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-[#ECEEE6]">
                        <img
                          src={photoSrc}
                          alt={photo.caption || detail.full_name}
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute right-2.5 bottom-2.5 flex size-8 items-center justify-center rounded-full bg-ink/70 text-white opacity-0 shadow-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                        >
                          <Maximize2 className="size-3.5" />
                        </span>
                      </div>
                      {photo.caption && (
                        <p className="line-clamp-2 p-2.5 text-xs font-medium text-[#333B35]">
                          {photo.caption}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {detail.related_charities.length > 0 && (
            <section aria-labelledby="related-charities-heading" className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <HeartHandshake className="size-5 text-pine" aria-hidden="true" />
                  <h2 id="related-charities-heading" className="font-display text-xl font-bold text-ink">
                    Adına Yapılan Hayırlar
                  </h2>
                </div>
                <a
                  href={`/hayir/olustur?ani=${encodeURIComponent(detail.code)}`}
                  className="text-xs font-semibold text-pine underline-offset-4 hover:underline"
                >
                  Yeni hayır ekle →
                </a>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {detail.related_charities.map((charity) => (
                  <div key={charity.code} className="flex flex-col justify-between rounded-2xl border border-pine/15 bg-canvas p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-base font-bold text-ink">{charity.kind_name}</p>
                        <span className="rounded-full bg-sage-card px-2.5 py-0.5 text-xs font-semibold text-pine tabular-nums">
                          {charity.quantity} {charity.unit_label}
                        </span>
                      </div>
                      {charity.variant_name && (
                        <p className="mt-0.5 text-xs font-medium text-pine">{charity.variant_name}</p>
                      )}
                      {charity.address && (
                        <p className="mt-2 flex items-start gap-1.5 text-xs text-[#4A534C]">
                          <MapPin className="mt-0.5 size-3.5 shrink-0 text-pine" aria-hidden="true" />
                          <span>{charity.address}</span>
                        </p>
                      )}
                      {charity.donor_name && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-[#4A534C]">
                          <UserRound className="size-3.5 shrink-0 text-pine" aria-hidden="true" />
                          <span>{charity.donor_name}</span>
                        </p>
                      )}
                    </div>

                    {charity.map_url && (
                      <a
                        href={charity.map_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-pine underline-offset-4 hover:underline"
                      >
                        Haritada Gör
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Related Ortak Hatimler Section */}
          <section aria-labelledby="related-khatms-heading" className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Users className="size-5 text-pine" aria-hidden="true" />
                <h2 id="related-khatms-heading" className="font-display text-xl font-bold text-ink">
                  Ortak Hatimler
                </h2>
              </div>
              <a
                href={`/hatim?ani=${encodeURIComponent(detail.code)}`}
                className="inline-flex items-center gap-1 rounded-full bg-sage-card px-3.5 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-[#c8dac5]"
              >
                Ortak Hatim Başlat →
              </a>
            </div>

            {detail.related_khatms && detail.related_khatms.length > 0 ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {detail.related_khatms.map((khatm) => {
                  const pct = Math.round((khatm.completed_count / 30) * 100);
                  return (
                    <div
                      key={khatm.share_code}
                      className="flex flex-col justify-between rounded-2xl border border-pine/15 bg-canvas p-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-display text-base font-bold text-ink">{khatm.title}</p>
                          <span className="shrink-0 rounded-full bg-sage-card px-2.5 py-0.5 text-xs font-bold text-pine tabular-nums">
                            {khatm.completed_count}/30 Cüz
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#4A534C]">
                          Düzenleyen: {khatm.created_by_name}
                        </p>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#DCE3DA]">
                          <div
                            className="h-full rounded-full bg-pine"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#4A534C] tabular-nums">{khatm.claimed_count} cüz üstlenildi</span>
                        <a
                          href={`/hatim/${encodeURIComponent(khatm.share_code)}`}
                          className="font-display font-bold text-pine underline-offset-4 hover:underline"
                        >
                          Hatme Katıl →
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#4A534C]">
                Henüz bu anı sayfasına bağlı bir ortak hatim başlatılmamış. Yakınlarınızla paylaşmak için yeni bir ortak hatim açabilirsiniz.
              </p>
            )}
          </section>

          {(detail.guestbook_enabled || detail.can_manage) && (
            <section aria-labelledby="guestbook-heading" className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
              <div className="flex items-center gap-2.5">
                <MessageSquareHeart className="size-5 text-pine" aria-hidden="true" />
                <h2 id="guestbook-heading" className="font-display text-xl font-bold text-ink">
                  Anı Defteri
                </h2>
              </div>
              <p className="mt-1 text-sm text-[#4A534C]">
                Başsağlığı dileklerinizi veya güzel bir hatıranızı paylaşabilirsiniz.
              </p>

              {detail.guestbook_enabled && (
                <form onSubmit={handleGuestbookSubmit} className="mt-5 space-y-3.5 rounded-2xl bg-canvas p-4 sm:p-5">
                  <div>
                    <label htmlFor="guestbook-sender" className="mb-1 block text-xs font-semibold text-ink">
                      Adınız <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                    </label>
                    <input
                      id="guestbook-sender"
                      type="text"
                      maxLength={80}
                      value={guestSenderName}
                      onChange={(e) => setGuestSenderName(e.target.value)}
                      placeholder="Örn. Ayşe Demir"
                      className={getFieldControlClass()}
                    />
                  </div>

                  <div>
                    <label htmlFor="guestbook-message" className="mb-1 block text-xs font-semibold text-ink">
                      Mesajınız <span className="text-pine">*</span>
                    </label>
                    <textarea
                      id="guestbook-message"
                      rows={3}
                      maxLength={1000}
                      value={guestMessage}
                      onChange={(e) => {
                        setGuestMessage(e.target.value);
                        if (guestError) setGuestError(null);
                        if (guestSuccess) setGuestSuccess(false);
                      }}
                      placeholder="Ruhu şad olsun, mekanı cennet olsun…"
                      className={getFieldControlClass({
                        error: Boolean(guestError),
                        className: 'resize-y py-3',
                      })}
                    />
                  </div>

                  {guestError && (
                    <p role="alert" className="text-xs font-medium text-red-700">{guestError}</p>
                  )}

                  {guestSuccess && (
                    <p role="status" className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine">
                      <Check className="size-4" aria-hidden="true" />
                      Mesajınız anı defterine eklendi.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={guestSubmitting}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
                  >
                    {guestSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                    Anı Defterine Yaz
                  </button>
                </form>
              )}

              <div className="mt-6 space-y-3">
                {guestbookEntries.length === 0 ? (
                  <p className="rounded-2xl bg-canvas p-5 text-center text-sm text-[#4A534C]">
                    Henüz anı defterine yazılan bir mesaj bulunmuyor.
                  </p>
                ) : (
                  guestbookEntries.map((entry) => (
                    <article key={entry.id} className="rounded-2xl border border-black/8 bg-canvas/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-ink">
                            {entry.sender_name || 'Ziyaretçi'}
                          </span>
                          {detail.can_manage && entry.status === 'hidden' && (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                              Gizlendi
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[#4A534C]">
                          {formatEntryDate(entry.created_at)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-[#2F3631]">
                        {entry.message}
                      </p>
                    </article>
                  ))
                )}

                {guestbookNext && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      disabled={loadingMoreGuestbook}
                      onClick={() => void handleLoadMoreGuestbook()}
                      className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-pine/25 bg-white px-5 py-2 text-xs font-semibold text-pine hover:bg-sage-card/55 disabled:opacity-60"
                    >
                      {loadingMoreGuestbook ? 'Yükleniyor…' : 'Daha Fazla Mesaj Göster'}
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right Sticky Column: Prayers & Burial Location */}
        <aside className="space-y-6 lg:sticky lg:top-[104px]">
          {prayers.length > 0 && (
            <div className="rounded-[25px] border border-pine/20 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                  <Heart className="size-4 text-pine" aria-hidden="true" />
                  <h2>Birlikte Dua Okuyun</h2>
                </div>
                <span className="rounded-full bg-sage-card px-3 py-1 text-xs font-bold text-pine tabular-nums">
                  {prayerCount} dua
                </span>
              </div>

              <form onSubmit={handlePrayerSubmit} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="memorial-prayer-select" className="mb-1.5 block text-xs font-semibold text-ink">
                    Okunacak Dua
                  </label>
                  <FormSelect
                    id="memorial-prayer-select"
                    ariaLabel="Okunacak dua seçimi"
                    value={selectedPrayerOption ? String(selectedPrayerOption.id) : ''}
                    options={prayers.map((prayer) => ({
                      value: String(prayer.id),
                      label: `${prayer.title}${prayer.reference ? ` (${prayer.reference})` : ''}`,
                    }))}
                    onValueChange={(next) => {
                      setSelectedPrayerId(next ? Number(next) : null);
                      setPrayerSubmitted(false);
                      setPrayerError(null);
                      prayerRequestIdRef.current = generateRequestId();
                    }}
                  />
                </div>

                {prayerDetailLoading ? (
                  <div className="rounded-2xl bg-canvas p-4 text-xs text-[#4A534C]">
                    Dua metni yükleniyor…
                  </div>
                ) : prayerDetail && (
                  <PrayerReaderPlayer
                    key={prayerDetail.slug}
                    title={prayerDetail.title}
                    reference={prayerDetail.reference}
                    arabicText={prayerDetail.arabic_text}
                    turkishMeaning={prayerDetail.turkish_meaning}
                    turkishTextType={prayerDetail.turkish_text_type}
                    audioUrl={prayerDetail.audio_url}
                    audioAttribution={prayerDetail.audio_attribution}
                    verses={prayerDetail.verses}
                  />
                )}

                {!prayerSubmitted && (
                  <div>
                    <label htmlFor="memorial-prayer-sender" className="mb-1 block text-xs font-semibold text-ink">
                      Adınız <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                    </label>
                    <input
                      id="memorial-prayer-sender"
                      type="text"
                      maxLength={80}
                      value={prayerSenderName}
                      onChange={(e) => setPrayerSenderName(e.target.value)}
                      placeholder="Örn. Fatma Hanım"
                      className={getFieldControlClass()}
                    />
                  </div>
                )}

                {prayerError && (
                  <p role="alert" className="text-xs font-medium text-red-700">{prayerError}</p>
                )}

                {prayerSubmitted ? (
                  <div className="space-y-2 rounded-2xl bg-sage-card/65 p-3.5 text-xs font-semibold text-pine">
                    <p className="inline-flex items-center gap-1.5">
                      <Check className="size-4" aria-hidden="true" />
                      Duanız kaydedildi, Allah kabul etsin.
                    </p>
                    {prayers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPrayerSubmitted(false);
                          prayerRequestIdRef.current = generateRequestId();
                        }}
                        className="block cursor-pointer text-pine underline-offset-4 hover:underline"
                      >
                        Başka Dua Gönder
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={prayerSubmitting || !selectedPrayerOption}
                    className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
                  >
                    {prayerSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
                    Duayı Okudum / Gönder
                  </button>
                )}
              </form>

              {recentPrayers.length > 0 && (
                <div className="mt-5 border-t border-black/8 pt-4">
                  <p className="text-xs font-semibold text-[#4A534C]">Son Dua Okuyanlar</p>
                  <ul className="mt-2 space-y-1.5 text-xs text-ink">
                    {recentPrayers.map((entry) => (
                      <li key={entry.id} className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{entry.sender_name || 'Ziyaretçi'}</span>
                        <span className="shrink-0 text-[#4A534C]">{formatEntryDate(entry.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {hasBurialInfo && (
            <div className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)]">
              <div className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <MapPin className="size-4 text-pine" aria-hidden="true" />
                <h2>Kabir &amp; Ziyaret Bilgisi</h2>
              </div>

              {burialPhotoSrc && (
                <div className="mt-4 aspect-[16/10] overflow-hidden rounded-2xl bg-[#ECEEE6]">
                  <img src={burialPhotoSrc} alt="Kabir konumu" className="size-full object-cover" />
                </div>
              )}

              {detail.burial_place && (
                <p className="mt-3 text-sm font-bold text-ink">{detail.burial_place}</p>
              )}
              {detail.burial_address && (
                <p className="mt-1 text-xs leading-relaxed text-[#4A534C]">{detail.burial_address}</p>
              )}

              {detail.burial_latitude && detail.burial_longitude && (
                <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-sage-card px-2.5 py-1 text-[11px] font-semibold text-pine">
                  <MapPin className="size-3" aria-hidden="true" />
                  Tam kabir konumu kayıtlı
                </span>
              )}

              {burialMapUrl && (
                <a
                  href={burialMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-pine/25 bg-canvas px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card/60"
                >
                  Google Haritalar’da Yol Tarifi
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </aside>
      </div>

      <PhotoLightbox
        photos={lightboxPhotos}
        activeIndex={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </section>
  );
}
