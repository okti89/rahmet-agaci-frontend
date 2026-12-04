import * as Popover from '@radix-ui/react-popover';
import { format, isValid, parse, startOfToday } from 'date-fns';
import { tr as dateFnsTr } from 'date-fns/locale/tr';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { tr as dayPickerTr } from 'react-day-picker/locale/tr';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Compass,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  UserRound,
  X,
} from 'lucide-react';
import asure from '../assets/ikramlar/asure.webp';
import helva from '../assets/ikramlar/helva.webp';
import lokma from '../assets/ikramlar/lokma.webp';
import pide from '../assets/ikramlar/pide.webp';
import pilav from '../assets/ikramlar/pilav.webp';
import {
  fetchCharityDiscovery,
  fetchCharityParticipationCount,
  fetchCompletedCharities,
  fetchSharedCharityEvent,
  searchNearbyCharities,
  submitCharityWellWish,
  type CharityDateFilter,
  type CharityDiscoveryResponse,
  type DiscoveryCharityEvent,
  type NearbyCharityEvent,
  type SharedCharityEventDetail,
} from '../lib/charity';
import { TURKEY_CITIES } from '../lib/turkey-locations';
import { notifySuccess } from '../lib/toast';
import {
  TURKEY_TIME_ZONE,
  formatTurkeyDate,
  formatTurkeyTime,
  getTurkeyCalendarDayDiff,
  getTurkeyDateKey,
} from '../lib/turkey-time';
import { FormSelect } from './ui/select';

const fallbackPhotos: Record<string, string> = {
  lokma,
  pilav,
  asure,
  pide,
  helva,
};

const dateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TURKEY_TIME_ZONE,
});

const distanceFormatter = new Intl.NumberFormat('tr-TR', {
  maximumFractionDigits: 1,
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

function normalizePhotoUrl(raw: string | null) {
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      const parsed = new URL(raw);
      return `${parsed.pathname}${parsed.search}`;
    } catch {
      return raw;
    }
  }
  return raw;
}

function fallbackPhotoForSlug(slug?: string) {
  if (!slug) return lokma;
  const matched = Object.entries(fallbackPhotos).find(([key]) => slug.includes(key));
  return matched ? matched[1] : lokma;
}

function formatDateLabel(raw: string | null) {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return dateTimeFormatter.format(parsed);
}

function getRelativeScheduleBadge(event: DiscoveryCharityEvent): { label: string; className: string } | null {
  if (event.status === 'completed') {
    const completed = formatDateLabel(event.completed_at);
    return completed ? { label: completed, className: 'bg-canvas text-[#333B35]' } : null;
  }
  if (!event.scheduled_for) return null;
  const timeText = formatTurkeyTime(event.scheduled_for);
  const diffDays = getTurkeyCalendarDayDiff(event.scheduled_for);
  if (!timeText || diffDays === null) return null;

  if (event.is_live) {
    return { label: `Bugün · ${timeText}`, className: 'bg-lime-brand text-pine' };
  }
  if (diffDays === 0) {
    return { label: `Bugün · ${timeText}`, className: 'bg-lime-brand/55 text-pine' };
  }
  if (diffDays === 1) {
    return { label: `Yarın · ${timeText}`, className: 'bg-sage-card text-pine' };
  }
  if (diffDays > 1 && diffDays <= 7) {
    return { label: `${diffDays} gün sonra · ${timeText}`, className: 'bg-[#E8DCC6]/85 text-ink' };
  }
  const dateLabel = formatTurkeyDate(event.scheduled_for);
  if (!dateLabel) return null;
  return {
    label: `${dateLabel} · ${timeText}`,
    className: 'bg-canvas text-[#333B35]',
  };
}

function matchesDateFilter(event: DiscoveryCharityEvent, dateFilter: CharityDateFilter) {
  if (!dateFilter || dateFilter === 'all') return true;
  if (!event.scheduled_for) return false;
  const diffDays = getTurkeyCalendarDayDiff(event.scheduled_for);
  if (diffDays === null) return false;

  if (dateFilter === 'today') {
    return Boolean(event.is_live) || diffDays === 0;
  }
  if (dateFilter === 'tomorrow') {
    return diffDays === 1;
  }
  if (dateFilter === 'week') {
    return Boolean(event.is_live) || (diffDays >= 0 && diffDays <= 7);
  }
  return getTurkeyDateKey(event.scheduled_for) === dateFilter;
}

function isSpecificIsoDate(dateFilter: CharityDateFilter) {
  return dateFilter !== 'all' && dateFilter !== 'today' && dateFilter !== 'tomorrow' && dateFilter !== 'week';
}

function statusMeta(event: Pick<DiscoveryCharityEvent, 'status' | 'is_live'>) {
  if (event.is_live) {
    return {
      label: 'Canlı Dağıtımda',
      className: 'bg-lime-brand text-pine',
    };
  }
  if (event.status === 'completed') {
    return {
      label: 'Gerçekleşti',
      className: 'bg-sage-card text-pine',
    };
  }
  if (event.status === 'scheduled') {
    return {
      label: 'Planlandı',
      className: 'bg-pine text-lime-brand',
    };
  }
  return {
    label: 'Aktif',
    className: 'bg-white text-pine',
  };
}

function EventPhoto({
  photoUrl,
  kindSlug,
  alt,
  className = 'aspect-[4/3] w-full',
}: {
  photoUrl: string | null;
  kindSlug?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const fallback = fallbackPhotoForSlug(kindSlug);
  const normalized = normalizePhotoUrl(photoUrl);
  const src = !failed && normalized ? normalized : fallback;

  return (
    <div className={`overflow-hidden bg-[#ECEEE6] ${className}`}>
      <img
        src={src}
        alt={alt}
        decoding="async"
        onError={src === fallback ? undefined : () => setFailed(true)}
        className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}

function CharityEventCard({
  event,
  distanceKm,
  onQuickView,
}: {
  event: DiscoveryCharityEvent;
  distanceKm?: number;
  onQuickView: (code: string) => void;
}) {
  const badge = statusMeta(event);
  const scheduleBadge = getRelativeScheduleBadge(event);
  const detailHref = `/hayir/${encodeURIComponent(event.code)}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-[24px] border border-pine/20 bg-white shadow-[0_10px_30px_rgba(14,21,14,0.03)] transition-colors hover:border-pine/45">
      <a
        href={detailHref}
        className="relative block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pine"
      >
        <EventPhoto photoUrl={event.photo_url} kindSlug={event.kind_slug} alt={event.kind_name} />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-display text-xs font-bold shadow-xs ${badge.className}`}>
            {event.is_live && <span className="size-2 animate-pulse rounded-full bg-pine" aria-hidden="true" />}
            {badge.label}
          </span>
          {typeof distanceKm === 'number' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-xs tabular-nums">
              <Navigation className="size-3 text-lime-brand" aria-hidden="true" />
              {distanceFormatter.format(distanceKm)} km
            </span>
          )}
        </div>
      </a>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-[19px] leading-snug font-bold tracking-[-0.015em] text-ink">
            <a
              href={detailHref}
              className="transition-colors hover:text-pine focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
            >
              {event.kind_name}
            </a>
          </h3>
          <span className="shrink-0 rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-pine tabular-nums">
            {event.quantity} {event.unit_label}
          </span>
        </div>

        {event.variant_name && (
          <p className="mt-0.5 text-xs font-medium text-pine">{event.variant_name}</p>
        )}

        <div className="mt-3 space-y-1.5 text-sm text-[#333B35]">
          {event.target_label && (
            <p className="font-medium text-ink">
              Niyet: <span className="font-semibold text-pine">{event.target_label}</span>
            </p>
          )}
          {event.donor_name && (
            <p className="flex items-center gap-1.5 text-xs text-[#4A534C]">
              <UserRound className="size-3.5 shrink-0 text-pine" aria-hidden="true" />
              <span>{event.donor_name}</span>
            </p>
          )}
          {event.address && (
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-[#4A534C]">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-pine" aria-hidden="true" />
              <span className="line-clamp-2">{event.address}</span>
            </p>
          )}
          {scheduleBadge && (
            <div className="pt-1">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${scheduleBadge.className}`}>
                <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{scheduleBadge.label}</span>
              </span>
            </div>
          )}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
          <a
            href={detailHref}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            Detaya Git
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => onQuickView(event.code)}
            className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-pine/25 bg-canvas px-3.5 py-2 text-xs font-semibold text-pine transition-colors hover:bg-sage-card/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            <Eye className="size-3.5" aria-hidden="true" />
            Hızlı Görünüm
          </button>
        </div>
      </div>
    </article>
  );
}

function CharityQuickViewModal({
  code,
  onClose,
}: {
  code: string;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<SharedCharityEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [wishCount, setWishCount] = useState<number | null>(null);
  const [prayerCount, setPrayerCount] = useState<number | null>(null);
  const [submittingWish, setSubmittingWish] = useState(false);
  const [wishSubmitted, setWishSubmitted] = useState(false);
  const [wishError, setWishError] = useState<string | null>(null);

  const wishRequestIdRef = useRef<string>(generateRequestId());

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setWishSubmitted(false);
    setWishError(null);
    setWishCount(null);
    setPrayerCount(null);
    wishRequestIdRef.current = generateRequestId();

    fetchSharedCharityEvent(code, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setDetail(data);
        setLoading(false);

        if (data.participation?.type === 'message') {
          fetchCharityParticipationCount(code, 'message', controller.signal)
            .then((count) => { if (!controller.signal.aborted) setWishCount(count); })
            .catch(() => undefined);
        }

        fetchCharityParticipationCount(code, 'prayer', controller.signal)
          .then((count) => { if (!controller.signal.aborted) setPrayerCount(count); })
          .catch(() => undefined);
      },
      () => {
        if (controller.signal.aborted) return;
        setError('Hayır bilgileri şu anda yüklenemedi. Lütfen tekrar deneyin.');
        setLoading(false);
      },
    );

    return () => controller.abort();
  }, [code]);

  const activeMessageParticipation = detail?.participation_message
    ?? (detail?.participation?.type === 'message' ? detail.participation : null);
  const activePrayerParticipation = detail?.participation_prayer
    ?? (detail?.participation?.type === 'prayer' ? detail.participation : null);

  async function handleQuickWellWish() {
    if (!detail || !activeMessageParticipation || submittingWish || wishSubmitted) return;
    setSubmittingWish(true);
    setWishError(null);
    try {
      await submitCharityWellWish(detail.code, {
        message: activeMessageParticipation.message,
        request_id: wishRequestIdRef.current,
      });
      setWishSubmitted(true);
      setWishCount((c) => (typeof c === 'number' ? c + 1 : 1));
      notifySuccess('İyi dileğiniz iletildi, Allah kabul etsin');
    } catch {
      setWishError('İyi dilek gönderilemedi. Lütfen tekrar deneyin.');
    } finally {
      setSubmittingWish(false);
    }
  }

  const whenLabel = detail
    ? formatDateLabel(detail.status === 'completed' ? detail.completed_at : detail.scheduled_for)
    : null;
  const detailHref = `/hayir/${encodeURIComponent(detail?.code ?? code)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="charity-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-[28px] border border-black/10 bg-canvas shadow-[0_28px_70px_rgba(14,21,14,0.28)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Hızlı görünümü kapat"
          className="absolute top-4 right-4 z-10 flex size-10 cursor-pointer items-center justify-center rounded-full bg-white/92 text-ink shadow-sm transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-pine"
        >
          <X className="size-5" aria-hidden="true" />
        </button>

        {loading ? (
          <div className="p-8 text-center">
            <Loader2 className="mx-auto size-7 animate-spin text-pine" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-[#4A534C]">Hızlı görünüm yükleniyor…</p>
          </div>
        ) : error || !detail ? (
          <div className="p-8 text-center">
            <p className="font-display text-lg font-bold text-ink">Bilgiler alınamadı</p>
            <p className="mt-2 text-sm text-[#4A534C]">{error}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <a
                href={detailHref}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
              >
                Detay Sayfasına Git
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/20 bg-white px-5 py-2 text-xs font-semibold text-ink"
              >
                Kapat
              </button>
            </div>
          </div>
        ) : (
          <div>
            <EventPhoto
              photoUrl={detail.proof_url ?? detail.kind_photo_url}
              alt={detail.kind_name}
              className="aspect-[16/9] w-full rounded-t-[27px]"
            />

            <div className="p-6 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-pine shadow-2xs">
                  <Eye className="size-3" aria-hidden="true" />
                  Hızlı Görünüm
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-display text-xs font-bold ${statusMeta(detail).className}`}>
                  {statusMeta(detail).label}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-pine tabular-nums">
                  {detail.package_label || `${detail.quantity} ${detail.unit_label}`}
                </span>
              </div>

              <h2 id="charity-modal-title" className="mt-3 font-display text-2xl font-bold text-ink">
                {detail.kind_name}
                {detail.variant_name ? ` · ${detail.variant_name}` : ''}
              </h2>

              {detail.target_label && (
                <p className="mt-1 text-sm font-semibold text-pine">
                  Niyet / İthaf: {detail.target_label}
                </p>
              )}

              <dl className="mt-4 grid gap-3 rounded-2xl border border-black/8 bg-white p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold text-[#4A534C]">Konum</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {detail.address || 'Planlama aşamasında'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[#4A534C]">Tarih &amp; Saat</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {whenLabel ?? 'Koordinasyon ile netleşecek'}
                  </dd>
                </div>
                {detail.donor_name && (
                  <div>
                    <dt className="text-xs font-semibold text-[#4A534C]">Hayır Sahibi</dt>
                    <dd className="mt-0.5 font-medium text-ink">{detail.donor_name}</dd>
                  </div>
                )}
              </dl>

              {detail.proof_note && (
                <div className="mt-4 rounded-2xl bg-sage-card/55 p-3.5 text-sm text-pine">
                  <p className="text-[11px] font-bold tracking-wide uppercase">Gerçekleşme Notu</p>
                  <p className="mt-1 line-clamp-2 leading-relaxed">{detail.proof_note}</p>
                </div>
              )}

              {detail.status !== 'cancelled' && (
                <div className="mt-5 rounded-[20px] border border-pine/20 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                      {activeMessageParticipation ? (
                        <Heart className="size-4 text-pine" aria-hidden="true" />
                      ) : (
                        <BookOpen className="size-4 text-pine" aria-hidden="true" />
                      )}
                      {activeMessageParticipation ? 'İyi Dilek İlet' : 'Dua ile Katıl'}
                    </span>

                    <div className="flex items-center gap-1.5 text-xs font-semibold text-pine">
                      {typeof prayerCount === 'number' && prayerCount > 0 && (
                        <span className="rounded-full bg-sage-card px-2.5 py-0.5 tabular-nums">{prayerCount} dua</span>
                      )}
                      {typeof wishCount === 'number' && wishCount > 0 && (
                        <span className="rounded-full bg-canvas px-2.5 py-0.5 tabular-nums">{wishCount} iyi dilek</span>
                      )}
                    </div>
                  </div>

                  {activeMessageParticipation ? (
                    <div className="mt-3">
                      <p className="rounded-xl bg-canvas p-3 text-sm font-medium text-ink">
                        “{activeMessageParticipation.text}”
                      </p>
                      {wishError && (
                        <p role="alert" className="mt-2 text-xs font-medium text-red-700">{wishError}</p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {wishSubmitted ? (
                          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine">
                            <Check className="size-4" aria-hidden="true" />
                            İyi dileğiniz hayır sahibine iletildi.
                          </p>
                        ) : (
                          <button
                            type="button"
                            disabled={submittingWish}
                            onClick={() => void handleQuickWellWish()}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-sage-card px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-[#c8dac5] disabled:opacity-60"
                          >
                            {submittingWish ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Heart className="size-3.5" aria-hidden="true" />}
                            Hızlı İyi Dilek Gönder
                          </button>
                        )}
                        <a
                          href={`${detailHref}#dua-oku`}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-canvas"
                        >
                          <BookOpen className="size-3.5" aria-hidden="true" />
                          Dua Oku &amp; Gönder
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs leading-relaxed text-[#4A534C]">
                        {activePrayerParticipation
                          ? `Önerilen dua: ${activePrayerParticipation.text}. Arapçası, Türkçe okunuşu ve sesli tilaveti detay sayfasında.`
                          : 'Arapçası, Türkçe okunuşu ve sesli tilavetiyle dua okuyup göndermek için detay sayfasını açın.'}
                      </p>
                      <a
                        href={`${detailHref}#dua-oku`}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-sage-card px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-[#c8dac5]"
                      >
                        <BookOpen className="size-3.5" aria-hidden="true" />
                        Dua Sayfasını Aç
                      </a>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-black/10 pt-5">
                <div className="flex flex-wrap gap-2">
                  <a
                    href={detailHref}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                  >
                    Tam Detay Sayfasını Aç
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </a>
                  {detail.map_url && (
                    <a
                      href={detail.map_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-2.5 font-display text-xs font-semibold text-pine transition-colors hover:bg-sage-card/50"
                    >
                      <MapPin className="size-4" aria-hidden="true" />
                      Yol Tarifi
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-full px-4 py-2 text-xs font-semibold text-[#4A534C] hover:bg-black/5 hover:text-ink"
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function NearbyCharitiesPage() {
  // Discovery feed state
  const [discovery, setDiscovery] = useState<CharityDiscoveryResponse | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [selectedKindSlug, setSelectedKindSlug] = useState('');
  const [selectedDateFilter, setSelectedDateFilter] = useState<CharityDateFilter>('all');
  const [dateCalendarOpen, setDateCalendarOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Completed archive pagination ("Daha Fazla Göster")
  const [extraCompleted, setExtraCompleted] = useState<DiscoveryCharityEvent[]>([]);
  const [completedPage, setCompletedPage] = useState(1);
  const [completedHasMoreOverride, setCompletedHasMoreOverride] = useState<boolean | null>(null);
  const [loadingMoreCompleted, setLoadingMoreCompleted] = useState(false);

  // Nearby location filter state (no confusing distance dropdown)
  const [selectedCityName, setSelectedCityName] = useState('');
  const [selectedDistrictName, setSelectedDistrictName] = useState('');
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [nearbyResults, setNearbyResults] = useState<NearbyCharityEvent[] | null>(null);
  const [searchCenterLabel, setSearchCenterLabel] = useState('');
  const nearbyControllerRef = useRef<AbortController | null>(null);
  const completedControllerRef = useRef<AbortController | null>(null);

  // Quick view modal state
  const [quickViewCode, setQuickViewCode] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      nearbyControllerRef.current?.abort();
      completedControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setDiscoveryLoading(true);
    setDiscoveryError(null);

    fetchCharityDiscovery(
      { kind: selectedKindSlug || undefined, page, date: selectedDateFilter },
      controller.signal,
    ).then(
      (data) => {
        if (controller.signal.aborted) return;
        setDiscovery(data);
        setDiscoveryLoading(false);
      },
      () => {
        if (controller.signal.aborted) return;
        setDiscoveryError('Yakındaki hayırlar şu anda yüklenemedi. Lütfen tekrar deneyin.');
        setDiscoveryLoading(false);
      },
    );

    return () => controller.abort();
  }, [selectedKindSlug, selectedDateFilter, page, reloadNonce]);

  const selectedCity = useMemo(
    () => TURKEY_CITIES.find((city) => city.name === selectedCityName) ?? null,
    [selectedCityName],
  );

  async function executeNearbySearch(
    coords: { latitude: number; longitude: number },
    label: string,
    primaryKm: number,
    fallbackKm?: number,
  ) {
    nearbyControllerRef.current?.abort();
    const controller = new AbortController();
    nearbyControllerRef.current = controller;

    setNearbyLoading(true);
    setNearbyError(null);
    setSearchCenterLabel(label);

    try {
      let results = await searchNearbyCharities(
        { latitude: coords.latitude, longitude: coords.longitude, radius_km: primaryKm },
        controller.signal,
      );
      if (results.length === 0 && fallbackKm && fallbackKm > primaryKm && !controller.signal.aborted) {
        results = await searchNearbyCharities(
          { latitude: coords.latitude, longitude: coords.longitude, radius_km: fallbackKm },
          controller.signal,
        );
      }
      if (!controller.signal.aborted) setNearbyResults(results);
    } catch {
      if (!controller.signal.aborted) {
        setNearbyError('Konuma göre hayırlar aranırken bir sorun oluştu. Lütfen tekrar deneyin.');
      }
    } finally {
      if (!controller.signal.aborted) setNearbyLoading(false);
    }
  }

  function clearNearbySearch() {
    nearbyControllerRef.current?.abort();
    setSelectedCityName('');
    setSelectedDistrictName('');
    setNearbyResults(null);
    setNearbyError(null);
    setSearchCenterLabel('');
    setNearbyLoading(false);
  }

  function handleCitySelect(cityName: string) {
    setSelectedCityName(cityName);
    setSelectedDistrictName('');
    setNearbyError(null);

    if (!cityName) {
      clearNearbySearch();
      return;
    }

    const city = TURKEY_CITIES.find((item) => item.name === cityName);
    if (city) {
      void executeNearbySearch(
        { latitude: city.latitude, longitude: city.longitude },
        city.name,
        50,
      );
    }
  }

  function handleDistrictSelect(districtName: string) {
    setSelectedDistrictName(districtName);
    setNearbyError(null);
    if (!selectedCity) return;

    if (!districtName) {
      void executeNearbySearch(
        { latitude: selectedCity.latitude, longitude: selectedCity.longitude },
        selectedCity.name,
        50,
      );
      return;
    }

    const district = selectedCity.districts.find((item) => item.name === districtName);
    if (district) {
      void executeNearbySearch(
        { latitude: district.latitude, longitude: district.longitude },
        `${district.name}, ${selectedCity.name}`,
        20,
        50,
      );
    }
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setNearbyError('Tarayıcınız konum paylaşımını desteklemiyor. İl ve ilçe seçerek arayabilirsiniz.');
      return;
    }
    setSelectedCityName('');
    setSelectedDistrictName('');
    setNearbyError(null);
    setNearbyLoading(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        void executeNearbySearch(
          { latitude: position.coords.latitude, longitude: position.coords.longitude },
          'Mevcut konumunuz',
          25,
          50,
        );
      },
      () => {
        setNearbyLoading(false);
        setNearbyError('Konum izni alınamadı. Aşağıdan il ve ilçe seçerek arama yapabilirsiniz.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }

  const displayedNearbyResults = useMemo(() => {
    if (nearbyResults === null) return null;
    return nearbyResults.filter((event) => {
      if (selectedKindSlug && event.kind_slug !== selectedKindSlug) return false;
      return matchesDateFilter(event, selectedDateFilter);
    });
  }, [nearbyResults, selectedKindSlug, selectedDateFilter]);

  const highlightedCalendarDates = useMemo(() => {
    if (nearbyResults !== null) {
      const seen = new Set<string>();
      const dates: Date[] = [];
      for (const event of nearbyResults) {
        if (selectedKindSlug && event.kind_slug !== selectedKindSlug) continue;
        const key = getTurkeyDateKey(event.scheduled_for);
        if (!key) continue;
        const day = parse(key, 'yyyy-MM-dd', new Date());
        if (isValid(day) && !seen.has(key)) {
          seen.add(key);
          dates.push(day);
        }
      }
      return dates;
    }

    return (discovery?.scheduled_dates ?? [])
      .map((iso) => parse(iso, 'yyyy-MM-dd', new Date()))
      .filter((parsed) => isValid(parsed));
  }, [nearbyResults, selectedKindSlug, discovery]);

  const selectedCalendarDate = useMemo(() => {
    if (!isSpecificIsoDate(selectedDateFilter)) return undefined;
    const parsed = parse(selectedDateFilter, 'yyyy-MM-dd', new Date());
    return isValid(parsed) ? parsed : undefined;
  }, [selectedDateFilter]);

  const isLocationFiltered = nearbyResults !== null;

  const completedList = useMemo(() => {
    const base = discovery?.completed ?? [];
    if (extraCompleted.length === 0) return base;
    const seen = new Set(base.map((item) => item.code));
    return [...base, ...extraCompleted.filter((item) => !seen.has(item.code))];
  }, [discovery, extraCompleted]);

  const totalCompletedCount = discovery?.completed_count ?? completedList.length;
  const hasMoreCompleted = completedHasMoreOverride ?? Boolean(discovery?.completed_has_more);

  function handleSelectKind(slug: string) {
    setSelectedKindSlug(slug);
    setPage(1);
    completedControllerRef.current?.abort();
    setExtraCompleted([]);
    setCompletedPage(1);
    setCompletedHasMoreOverride(null);
    setLoadingMoreCompleted(false);
  }

  function handleSelectDateFilter(next: CharityDateFilter) {
    setSelectedDateFilter(next);
    setPage(1);
  }

  function handleLoadMoreCompleted() {
    if (loadingMoreCompleted || !hasMoreCompleted) return;
    const nextPage = completedPage + 1;
    completedControllerRef.current?.abort();
    const controller = new AbortController();
    completedControllerRef.current = controller;
    setLoadingMoreCompleted(true);

    fetchCompletedCharities({ kind: selectedKindSlug || undefined, page: nextPage }, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setExtraCompleted((prev) => [...prev, ...data.results]);
        setCompletedPage(nextPage);
        setCompletedHasMoreOverride(Boolean(data.next));
        setLoadingMoreCompleted(false);
      },
      () => {
        if (!controller.signal.aborted) setLoadingMoreCompleted(false);
      },
    );
  }

  return (
    <section className="mx-auto w-full max-w-[1320px] px-6 pt-3 pb-16 sm:px-10 lg:px-14">
      <a
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Ana Sayfaya Dön
      </a>

      {/* Editorial Hero + Simplified Location Filter */}
      <div className="mt-4 rounded-[28px] bg-pine px-6 py-7 text-white sm:px-10 sm:py-9">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-bold text-pine">
              <Compass className="size-3.5" aria-hidden="true" />
              Canlı &amp; Planlı Hayırlar
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] sm:text-4xl lg:text-[42px]">
              Yakındaki Hayırlar
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-[15.5px]">
              Çevrenizde dağıtılan veya yakında planlanan lokma, pilav ve aşure hayırlarını kolayca görün, dua ve iyi dileklerinize katılın.
            </p>
          </div>

          <a
            href="/hayir/olustur"
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-lime-brand px-7 py-3 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand lg:self-auto"
          >
            Hayır Başlat
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </div>

        {/* Clean İl / İlçe Filter Bar */}
        <div className="mt-6 rounded-[22px] bg-canvas p-4 text-ink sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div>
              <label htmlFor="nearby-city" className="mb-1 block text-xs font-semibold text-[#4A534C]">
                İl Seçin
              </label>
              <FormSelect
                id="nearby-city"
                ariaLabel="İl seçimi"
                value={selectedCityName}
                placeholder="Tüm Türkiye"
                emptyOptionLabel="Tüm Türkiye"
                options={TURKEY_CITIES.map((city) => ({ value: city.name, label: city.name }))}
                onValueChange={handleCitySelect}
              />
            </div>

            <div>
              <label htmlFor="nearby-district" className="mb-1 block text-xs font-semibold text-[#4A534C]">
                İlçe Seçin
              </label>
              <FormSelect
                id="nearby-district"
                ariaLabel="İlçe seçimi"
                disabled={!selectedCity}
                value={selectedDistrictName}
                placeholder={selectedCity ? 'Tüm ilçeler' : 'Önce il seçin'}
                emptyOptionLabel={selectedCity ? 'Tüm ilçeler' : undefined}
                options={(selectedCity?.districts ?? []).map((district) => ({
                  value: district.name,
                  label: district.name,
                }))}
                onValueChange={handleDistrictSelect}
              />
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <button
                type="button"
                disabled={nearbyLoading}
                onClick={handleUseMyLocation}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-xs font-bold whitespace-nowrap text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60 lg:flex-none"
              >
                {nearbyLoading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <LocateFixed className="size-4" aria-hidden="true" />}
                Konumumu Kullan
              </button>

              {isLocationFiltered && (
                <button
                  type="button"
                  onClick={clearNearbySearch}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-2.5 text-xs font-semibold whitespace-nowrap text-pine transition-colors hover:bg-sage-card/60"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  Tüm Türkiye
                </button>
              )}
            </div>
          </div>

          {nearbyError && (
            <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800">
              {nearbyError}
            </p>
          )}
        </div>
      </div>

      {/* Unified Active & Scheduled Charities Grid */}
      <section aria-labelledby="discovery-feed-heading" className="mt-9">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="discovery-feed-heading" className="font-display text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
              {isLocationFiltered ? `${searchCenterLabel} yakınındaki hayırlar` : 'Aktif ve Planlı Hayırlar'}
            </h2>
            <p className="mt-1 text-sm text-[#4A534C]">
              {isLocationFiltered
                ? 'Seçtiğiniz konuma göre en yakından uzağa listeleniyor.'
                : 'Türkiye genelinde paylaşılan canlı ve yaklaşan hayır etkinlikleri.'}
            </p>
          </div>

          {(displayedNearbyResults !== null || discovery) && (
            <span className="self-start rounded-full bg-sage-card px-4 py-1.5 font-display text-xs font-bold text-pine sm:self-auto">
              {displayedNearbyResults !== null ? displayedNearbyResults.length : discovery?.count ?? 0} hayır listeleniyor
            </span>
          )}
        </div>

        {/* Color-Coded Date & Kind Filters */}
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-[#4A534C]">Tarih:</span>
            {(
              [
                { value: 'all' as const, label: 'Tümü', idleClass: 'border border-black/12 bg-white text-ink hover:border-pine/45' },
                { value: 'today' as const, label: 'Bugün', idleClass: 'border border-pine/25 bg-lime-brand/35 text-pine hover:bg-lime-brand/55' },
                { value: 'tomorrow' as const, label: 'Yarın', idleClass: 'border border-pine/20 bg-sage-card/65 text-pine hover:bg-sage-card' },
                { value: 'week' as const, label: 'Bu Hafta', idleClass: 'border border-black/12 bg-white text-ink hover:border-pine/45' },
              ]
            ).map((preset) => {
              const active = selectedDateFilter === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectDateFilter(preset.value)}
                  className={`min-h-9 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-pine text-lime-brand shadow-xs' : preset.idleClass
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}

            <Popover.Root open={dateCalendarOpen} onOpenChange={setDateCalendarOpen}>
              <div className="relative inline-flex items-center">
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    aria-pressed={Boolean(selectedCalendarDate)}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                      selectedCalendarDate
                        ? 'bg-lime-brand pr-8 font-bold text-pine shadow-xs'
                        : 'border border-pine/25 bg-white text-pine hover:bg-sage-card/55'
                    }`}
                  >
                    <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {selectedCalendarDate
                        ? format(selectedCalendarDate, 'd MMMM yyyy', { locale: dateFnsTr })
                        : 'Tarih Seç'}
                    </span>
                  </button>
                </Popover.Trigger>

                {selectedCalendarDate && (
                  <button
                    type="button"
                    aria-label="Seçili tarihi temizle"
                    onClick={() => handleSelectDateFilter('all')}
                    className="absolute right-1.5 flex size-6 cursor-pointer items-center justify-center rounded-full text-pine transition-colors hover:bg-pine/15"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <Popover.Portal>
                <Popover.Content
                  align="start"
                  sideOffset={8}
                  collisionPadding={16}
                  className="z-50 max-h-[84dvh] w-[min(calc(100vw-2rem),340px)] overflow-y-auto rounded-[24px] border border-black/10 bg-white p-4 text-ink shadow-[0_20px_50px_rgba(14,21,14,0.16)]"
                >
                  <DayPicker
                    mode="single"
                    locale={dayPickerTr}
                    weekStartsOn={1}
                    selected={selectedCalendarDate}
                    defaultMonth={selectedCalendarDate ?? startOfToday()}
                    onSelect={(day) => {
                      if (!day) return;
                      handleSelectDateFilter(format(day, 'yyyy-MM-dd'));
                      setDateCalendarOpen(false);
                    }}
                    disabled={{ before: startOfToday() }}
                    modifiers={{ hasCharity: highlightedCalendarDates }}
                    modifiersClassNames={{ hasCharity: 'rahmet-has-charity' }}
                    className="rahmet-day-picker"
                  />

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/8 pt-3 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-pine">
                      <span className="inline-flex size-5 items-center justify-center rounded-full bg-sage-card">
                        <span className="size-1.5 rounded-full bg-pine" />
                      </span>
                      Hayır planlanan gün
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectDateFilter('today');
                          setDateCalendarOpen(false);
                        }}
                        className="cursor-pointer rounded-full bg-lime-brand/55 px-3 py-1 font-semibold text-pine hover:bg-lime-brand"
                      >
                        Bugün
                      </button>
                      {selectedCalendarDate && (
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectDateFilter('all');
                            setDateCalendarOpen(false);
                          }}
                          className="cursor-pointer rounded-full px-2.5 py-1 font-semibold text-[#4A534C] hover:bg-canvas hover:text-ink"
                        >
                          Temizle
                        </button>
                      )}
                    </div>
                  </div>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>

          {discovery && discovery.kinds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold text-[#4A534C]">İkram:</span>
              <button
                type="button"
                aria-pressed={selectedKindSlug === ''}
                onClick={() => handleSelectKind('')}
                className={`min-h-9 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  selectedKindSlug === ''
                    ? 'bg-pine text-lime-brand'
                    : 'border border-black/12 bg-white text-ink hover:border-pine/45'
                }`}
              >
                Tümü
              </button>

              {discovery.kinds.map((kind) => {
                const active = selectedKindSlug === kind.slug;
                return (
                  <button
                    key={kind.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectKind(kind.slug)}
                    className={`min-h-9 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-pine text-lime-brand'
                        : 'border border-black/12 bg-white text-ink hover:border-pine/45'
                    }`}
                  >
                    {kind.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {(isLocationFiltered ? nearbyLoading : discoveryLoading) ? (
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((key) => (
              <div key={key} className="h-[390px] animate-pulse rounded-[24px] bg-white" />
            ))}
          </div>
        ) : !isLocationFiltered && discoveryError ? (
          <div role="alert" className="mt-6 rounded-[24px] border border-red-200 bg-white p-8 text-center">
            <p className="font-display text-lg font-bold text-ink">Hayırlar yüklenemedi</p>
            <p className="mt-1.5 text-sm text-[#4A534C]">{discoveryError}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Tekrar Dene
            </button>
          </div>
        ) : displayedNearbyResults !== null ? (
          displayedNearbyResults.length === 0 ? (
            <div className="mt-6 rounded-[24px] border border-black/8 bg-white p-8 text-center">
              <p className="font-display text-lg font-bold text-ink">
                {searchCenterLabel} çevresinde bu kritere uygun aktif hayır bulunamadı
              </p>
              <p className="mt-1.5 text-sm text-[#4A534C]">
                Tüm Türkiye’deki aktif hayırları görebilir veya ilk hayrı siz başlatabilirsiniz.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {selectedDateFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => handleSelectDateFilter('all')}
                    className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/25 bg-canvas px-5 py-2 text-xs font-semibold text-pine"
                  >
                    Tüm Tarihleri Göster
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearNearbySearch}
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/25 bg-canvas px-5 py-2 text-xs font-semibold text-pine"
                >
                  Tüm Türkiye’yi Göster
                </button>
                <a
                  href="/hayir/olustur"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
                >
                  Hayır Başlat
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          ) : (
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayedNearbyResults.map((event) => (
                <CharityEventCard
                  key={event.code}
                  event={event}
                  distanceKm={event.distance_km}
                  onQuickView={setQuickViewCode}
                />
              ))}
            </div>
          )
        ) : !discovery || discovery.results.length === 0 ? (
          <div className="mt-6 rounded-[24px] border border-black/8 bg-white p-8 text-center">
            <p className="font-display text-lg font-bold text-ink">
              Seçili filtrede aktif hayır bulunmuyor
            </p>
            <p className="mt-1.5 text-sm text-[#4A534C]">
              İlk hayrı siz planlayabilir veya tüm tarihlere ve kategorilere dönebilirsiniz.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {(selectedKindSlug || selectedDateFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    handleSelectKind('');
                    handleSelectDateFilter('all');
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-pine/25 bg-canvas px-5 py-2 text-xs font-semibold text-pine"
                >
                  Tümünü Göster
                </button>
              )}
              <a
                href="/hayir/olustur"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
              >
                Hayır Başlat
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {discovery.results.map((event) => (
                <CharityEventCard key={event.code} event={event} onQuickView={setQuickViewCode} />
              ))}
            </div>

            {(discovery.previous || discovery.next) && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!discovery.previous}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-5 py-2 text-xs font-semibold text-pine disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Önceki
                </button>
                <span className="text-xs font-semibold text-[#4A534C] tabular-nums">Sayfa {page}</span>
                <button
                  type="button"
                  disabled={!discovery.next}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-5 py-2 text-xs font-semibold text-pine disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Sonraki
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Completed Charities Section (Warm Sand matching VefaSection, paginated with Daha Fazla Göster) */}
      {completedList.length > 0 && (
        <section aria-labelledby="completed-charities-heading" className="mt-14">
          <div className="rounded-[28px] bg-[#E8DCC6]/55 px-6 py-10 sm:px-8 sm:py-12">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold tracking-wide text-pine uppercase">Tamamlanan Hayırlar</p>
                <h2 id="completed-charities-heading" className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[32px]">
                  Gerçekleşen Hayırlar
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#333B35] sm:text-[15.5px]">
                  Yerine ulaştırılan ve görsellerle doğrulanan son hayır paylaşımları.
                </p>
              </div>
              <span className="self-start rounded-full bg-white/80 px-4 py-1.5 font-display text-xs font-bold text-pine sm:self-auto">
                {totalCompletedCount} tamamlanan hayır
              </span>
            </div>

            <div className="mt-7 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {completedList.map((event) => (
                <CharityEventCard key={event.code} event={event} onQuickView={setQuickViewCode} />
              ))}
            </div>

            {hasMoreCompleted && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMoreCompleted}
                  onClick={handleLoadMoreCompleted}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-pine px-7 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
                >
                  {loadingMoreCompleted ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Yükleniyor...
                    </>
                  ) : (
                    <>
                      Daha Fazla Göster
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {quickViewCode && (
        <CharityQuickViewModal code={quickViewCode} onClose={() => setQuickViewCode(null)} />
      )}
    </section>
  );
}
