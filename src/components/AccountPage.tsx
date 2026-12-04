import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  Edit2,
  Eye,
  EyeOff,
  Flame,
  HeartHandshake,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import memorialFallbackPhoto from '../assets/auth-ani.webp';
import {
  NOTIFICATIONS_UPDATED_EVENT,
  changeAccountPassword,
  confirmAccountDeletion,
  emitNotificationsUpdated,
  fetchAccountProfile,
  fetchMyCharityEventDetail,
  fetchMyCharityEventsPage,
  fetchMyMemorialsPage,
  fetchNotificationsPage,
  markAllNotificationsRead,
  markNotificationRead,
  normalizeAssetUrl,
  parseAccountApiError,
  requestAccountDeletionCode,
  updateAccountProfile,
  type AccountNotification,
  type AccountProfile,
  type CharityEventStatus,
  type NotificationFilter,
  type OwnedCharityEvent,
} from '../lib/account';
import { buildAuthHref, logout, type Profile } from '../lib/auth';
import { formatCharityAmount } from '../lib/charity';
import { notifySuccess, queueSuccessToast } from '../lib/toast';
import { supportWhatsAppUrl } from '../lib/contact';
import {
  formatLifeSpan,
  type MemorialListItem,
  type MemorialVisibility,
} from '../lib/memorials';
import {
  formatTurkishPhone,
  isValidTurkishPhone,
  normalizeTurkishPhoneForSubmit,
} from '../lib/phone';
import { getFieldControlClass } from './ui/field';
import { PhoneInput } from './ui/phone-input';

type AccountTab = 'charity' | 'memorials' | 'notifications';
type SecurityPanel = 'password' | 'delete' | null;

const MAX_AVATAR_BYTES = 10 * 1024 * 1024;

const STATUS_STEPS: Exclude<CharityEventStatus, 'cancelled'>[] = [
  'pending',
  'assigned',
  'scheduled',
  'completed',
];

const statusMeta: Record<CharityEventStatus, { label: string; badgeClass: string }> = {
  pending: {
    label: 'Talep Alındı',
    badgeClass: 'border border-amber-700/20 bg-amber-50 text-amber-900',
  },
  assigned: {
    label: 'Firmaya İletildi',
    badgeClass: 'border border-sky-700/20 bg-sky-50 text-sky-900',
  },
  scheduled: {
    label: 'Planlandı',
    badgeClass: 'border border-pine/25 bg-sage-card text-pine',
  },
  completed: {
    label: 'Gerçekleşti',
    badgeClass: 'bg-pine text-lime-brand',
  },
  cancelled: {
    label: 'İptal Edildi',
    badgeClass: 'border border-red-700/20 bg-red-50 text-red-900',
  },
};

const visibilityLabels: Record<MemorialVisibility, string> = {
  public: 'Herkese açık',
  unlisted: 'Bağlantıyla erişilir',
  private: 'Özel',
};

const purposeLabels = {
  memorial: 'Vefat eden yakın için',
  occasion: 'Özel gün / ithaf için',
  wish: 'Dua / dilek için',
} as const;

const notificationFilterTabs: { id: NotificationFilter; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'unread', label: 'Okunmamış' },
  { id: 'read', label: 'Okunanlar' },
];

const dateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});

const dateTimeFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Istanbul',
});

function formatTurkishDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return withTime ? dateTimeFormat.format(date) : dateFormat.format(date);
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Az önce';
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Dün';
  if (days < 7) return `${days} gün önce`;
  return dateFormat.format(date);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'R';
  if (parts.length === 1) return parts[0].slice(0, 1).toLocaleUpperCase('tr-TR');
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('tr-TR');
}

function AccountLoadingState() {
  return (
    <section className="mx-auto w-full max-w-[1360px] px-6 py-10 sm:px-10 lg:px-14">
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-[28px] border border-pine/15 bg-white px-6 py-14 text-center shadow-[0_12px_36px_rgba(14,21,14,0.03)]">
        <Loader2 className="size-7 animate-spin text-pine" aria-hidden="true" />
        <p role="status" className="font-display text-base font-semibold text-ink">
          Hesap bilgileriniz yükleniyor…
        </p>
      </div>
    </section>
  );
}

function AccountGuestGate() {
  return (
    <section className="mx-auto w-full max-w-[1360px] px-6 py-8 sm:px-10 lg:px-14 lg:py-12">
      <a
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Ana Sayfaya Dön
      </a>

      <div className="mt-5 grid overflow-hidden rounded-[28px] border border-pine/15 bg-white shadow-[0_14px_40px_rgba(14,21,14,0.04)] lg:grid-cols-[1.15fr_0.85fr]">
        <div className="bg-pine p-8 text-white sm:p-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-lime-brand px-4 py-1.5 font-display text-xs font-bold text-pine">
            <User className="size-3.5" aria-hidden="true" />
            Rahmet Ağacı Hesabım
          </span>
          <h1 className="mt-5 font-display text-3xl leading-[1.12] font-bold tracking-[-0.02em] text-balance sm:text-4xl">
            Hesabınıza giriş yapın
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/85">
            Başlattığınız hayır taleplerinin aşamalarını takip edin, oluşturduğunuz anı sayfalarını yönetin ve gelen bildirimleri tek yerden görüntüleyin.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a
              href={buildAuthHref('/giris', '/hesabim')}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-lime-brand px-7 py-3 font-display text-[15px] font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand"
            >
              Giriş Yap
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
            <a
              href={buildAuthHref('/kayit', '/hesabim')}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 font-display text-[15px] font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Ücretsiz Hesap Oluştur
            </a>
          </div>
        </div>

        <div className="flex flex-col justify-center gap-4 bg-sage-card p-8 sm:p-10">
          <h2 className="font-display text-lg font-bold text-ink">Hesabınızda neler var?</h2>
          <ul className="space-y-3 text-sm text-[#2F3631]">
            <li className="flex items-start gap-3 rounded-2xl bg-white/80 p-3.5">
              <HeartHandshake className="mt-0.5 size-5 shrink-0 text-pine" aria-hidden="true" />
              <span>Hayır taleplerinizin firma, planlama ve fotoğraf kanıt durumları</span>
            </li>
            <li className="flex items-start gap-3 rounded-2xl bg-white/80 p-3.5">
              <BookOpen className="mt-0.5 size-5 shrink-0 text-pine" aria-hidden="true" />
              <span>Aileniz ve sevdikleriniz için hazırladığınız anı sayfaları</span>
            </li>
            <li className="flex items-start gap-3 rounded-2xl bg-white/80 p-3.5">
              <Bell className="mt-0.5 size-5 shrink-0 text-pine" aria-hidden="true" />
              <span>Dualar, anı defteri mesajları ve hayır tamamlanma bildirimleri</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function CharityRequestCard({
  event,
  onSelect,
}: {
  event: OwnedCharityEvent;
  onSelect: (item: OwnedCharityEvent) => void;
}) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const photoUrl = normalizeAssetUrl(event.proof_url || event.kind_photo_url);
  const status = statusMeta[event.status] ?? statusMeta.pending;
  const formattedDate = formatTurkishDate(event.scheduled_for || event.created_at, Boolean(event.scheduled_for));

  return (
    <article className="rounded-[22px] border border-pine/15 bg-white p-4 transition-colors hover:border-pine/35 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#ECEEE6] text-pine">
            {!photoFailed && photoUrl ? (
              <img
                src={photoUrl}
                alt={event.kind_name}
                className="size-full object-cover"
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              <Flame className="size-6" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.badgeClass}`}>
                {status.label}
              </span>
              {event.is_live && (
                <span className="rounded-full bg-lime-brand px-2.5 py-0.5 text-[11px] font-bold text-pine">
                  Şimdi Yayında
                </span>
              )}
            </div>

            <h3 className="mt-1.5 font-display text-lg leading-snug font-bold text-ink">
              {event.kind_name}
              {event.variant_name ? <span className="font-semibold text-[#4A534C]"> · {event.variant_name}</span> : null}
            </h3>

            {event.target_label && (
              <p className="mt-0.5 truncate text-sm font-medium text-pine">{event.target_label}</p>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A534C]">
              <span className="font-semibold text-ink tabular-nums">
                {event.quantity} {event.unit_label} · {formatCharityAmount(event.total_amount, event.currency)}
              </span>
              {formattedDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3.5 text-pine" aria-hidden="true" />
                  {event.scheduled_for ? `Planlanan: ${formattedDate}` : formattedDate}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:self-center">
          <a
            href={`/hayir/${encodeURIComponent(event.code)}`}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            Sayfayı Aç
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => onSelect(event)}
            className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-pine/20 bg-canvas px-4 py-2 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            Hızlı Bakış
          </button>
        </div>
      </div>
    </article>
  );
}

function OwnedMemorialCard({ item }: { item: MemorialListItem }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const apiPhoto = normalizeAssetUrl(item.photo_url);
  const src = !photoFailed && apiPhoto ? apiPhoto : memorialFallbackPhoto;
  const lifeSpan = formatLifeSpan(item.birth_date, item.death_date);

  return (
    <article className="group flex flex-col overflow-hidden rounded-[22px] border border-pine/15 bg-white shadow-[0_8px_24px_rgba(14,21,14,0.03)] transition-colors hover:border-pine/40">
      <a
        href={`/anilar/${encodeURIComponent(item.code)}`}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-[#ECEEE6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pine"
      >
        <img
          src={src}
          alt={item.full_name}
          className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          onError={src === memorialFallbackPhoto ? undefined : () => setPhotoFailed(true)}
        />
        <span className="absolute top-3 left-3 rounded-full bg-white/92 px-3 py-1 text-[11px] font-semibold text-ink shadow-xs">
          {visibilityLabels[item.visibility] ?? item.visibility}
        </span>
      </a>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="font-display text-lg leading-snug font-bold text-ink">{item.full_name}</h3>
        <p className="mt-1 text-xs font-medium text-[#4A534C]">
          {[item.relationship, lifeSpan].filter(Boolean).join(' · ') || 'Aile anı sayfası'}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-black/8">
          <a
            href={`/anilar/${encodeURIComponent(item.code)}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-pine px-4 py-1.5 font-display text-xs font-semibold text-lime-brand transition-colors hover:bg-[#00352C]"
          >
            Sayfayı Aç
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
          <a
            href={`/hayir/olustur?ani=${encodeURIComponent(item.code)}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-pine/20 bg-canvas px-3.5 py-1.5 font-display text-xs font-semibold text-pine transition-colors hover:bg-sage-card"
          >
            Adına Hayır
          </a>
        </div>
      </div>
    </article>
  );
}

function CharityRequestDetailModal({
  event,
  loading,
  error,
  onClose,
}: {
  event: OwnedCharityEvent | null;
  loading: boolean;
  error: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const currentStatusIndex = event ? STATUS_STEPS.indexOf(event.status as Exclude<CharityEventStatus, 'cancelled'>) : -1;
  const status = event ? statusMeta[event.status] ?? statusMeta.pending : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="charity-detail-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-[28px] bg-canvas p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-black/8 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-pine uppercase">
              Hayır Talebi Detayı
            </p>
            <h2 id="charity-detail-modal-title" className="mt-1 font-display text-2xl font-bold text-ink">
              {event ? event.kind_name : 'Yükleniyor…'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Detay penceresini kapat"
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-pine/20 bg-white text-ink transition-colors hover:bg-sage-card"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-[200px] items-center justify-center gap-2.5 text-sm font-medium text-[#4A534C]">
            <Loader2 className="size-5 animate-spin text-pine" aria-hidden="true" />
            Talep detayları yükleniyor…
          </div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-900" role="alert">
            {error}
          </div>
        ) : event ? (
          <div className="mt-5 space-y-5">
            {/* Status tracker */}
            <div className="rounded-[22px] bg-white p-5 border border-pine/12">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wide text-[#4A534C] uppercase">Talep Durumu</span>
                {status && (
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${status.badgeClass}`}>
                    {status.label}
                  </span>
                )}
              </div>

              {event.status === 'cancelled' ? (
                <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-900">
                  Bu hayır talebi iptal edilmiştir. Detaylı bilgi için destek hattımıza ulaşabilirsiniz.
                </p>
              ) : (
                <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {STATUS_STEPS.map((stepKey, idx) => {
                    const reached = currentStatusIndex >= idx;
                    return (
                      <li
                        key={stepKey}
                        className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${
                          reached ? 'bg-sage-card text-pine' : 'bg-[#F3F5EE] text-[#6A746C]'
                        }`}
                      >
                        <span
                          className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            reached ? 'bg-pine text-lime-brand' : 'bg-white text-[#6A746C]'
                          }`}
                        >
                          {reached ? <Check className="size-3" aria-hidden="true" /> : idx + 1}
                        </span>
                        <span className="leading-tight">{statusMeta[stepKey].label}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {/* Summary details */}
            <dl className="grid grid-cols-1 gap-3 rounded-[22px] border border-pine/12 bg-white p-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-[#4A534C]">Amaç &amp; İthaf</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {purposeLabels[event.purpose] ?? event.purpose}
                  {event.target_label ? ` · ${event.target_label}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[#4A534C]">Miktar &amp; Tutar</dt>
                <dd className="mt-1 font-semibold text-ink tabular-nums">
                  {event.package_label ? `${event.package_label} · ` : ''}
                  {event.quantity} {event.unit_label} · {formatCharityAmount(event.total_amount, event.currency)}
                </dd>
              </div>
              {event.variant_name && (
                <div>
                  <dt className="text-xs font-semibold text-[#4A534C]">Çeşit</dt>
                  <dd className="mt-1 font-semibold text-ink">{event.variant_name}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-semibold text-[#4A534C]">Oluşturulma Tarihi</dt>
                <dd className="mt-1 font-medium text-ink">{formatTurkishDate(event.created_at, true)}</dd>
              </div>
              {event.scheduled_for && (
                <div>
                  <dt className="text-xs font-semibold text-[#4A534C]">Planlanan Tarih</dt>
                  <dd className="mt-1 font-semibold text-pine">{formatTurkishDate(event.scheduled_for, true)}</dd>
                </div>
              )}
              {event.address && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-[#4A534C]">Adres</dt>
                  <dd className="mt-1 flex flex-wrap items-center justify-between gap-2 font-medium text-ink">
                    <span>{event.address}</span>
                    {event.map_url && (
                      <a
                        href={event.map_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-sage-card px-3 py-1 text-xs font-bold text-pine hover:bg-[#c8dac5]"
                      >
                        <MapPin className="size-3.5" aria-hidden="true" />
                        Haritada Aç
                      </a>
                    )}
                  </dd>
                </div>
              )}
              {event.intention_text && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-[#4A534C]">Niyet / Dua Notu</dt>
                  <dd className="mt-1 rounded-xl bg-canvas px-3.5 py-2.5 text-sm text-ink">
                    {event.intention_text}
                  </dd>
                </div>
              )}
            </dl>

            {/* Proof photos */}
            {(event.proof_photos.length > 0 || event.proof_note) && (
              <div className="rounded-[22px] border border-pine/15 bg-white p-5">
                <h3 className="font-display text-base font-bold text-ink">Gerçekleşme Kanıtı</h3>
                {event.proof_note && (
                  <p className="mt-2 text-sm text-[#2F3631]">{event.proof_note}</p>
                )}
                {event.proof_photos.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {event.proof_photos.map((photo) => {
                      const src = normalizeAssetUrl(photo.url);
                      if (!src) return null;
                      return (
                        <a
                          key={photo.id}
                          href={src}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group overflow-hidden rounded-2xl border border-black/10 bg-[#ECEEE6]"
                        >
                          <img
                            src={src}
                            alt={photo.caption || `${event.kind_name} kanıt fotoğrafı`}
                            className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                          />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Visibility pills & actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#4A534C]">
                <span className="rounded-full bg-white px-3 py-1.5 border border-black/10">
                  {event.is_shared ? 'Bağlantıyla paylaşım açık' : 'Özel talep'}
                </span>
                {event.is_discoverable && (
                  <span className="rounded-full bg-sage-card px-3 py-1.5 text-pine">
                    Yakındaki hayırlarda görünür
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={`/hayir/${encodeURIComponent(event.code)}`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C]"
                >
                  Tam Sayfayı &amp; QR Kodu Aç
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
                {event.memorial_code && (
                  <a
                    href={`/anilar/${encodeURIComponent(event.memorial_code)}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-2 font-display text-xs font-bold text-pine hover:bg-sage-card"
                  >
                    Anı Sayfasına Git
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </a>
                )}
                <a
                  href={supportWhatsAppUrl(`Merhaba, #${event.code} kodlu hayır talebim hakkında bilgi almak istiyorum.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-lime-brand px-4 py-2 font-display text-xs font-bold text-pine hover:bg-[#d8f338]"
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  WhatsApp Destek
                </a>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function PasswordSettingsForm({
  hasPassword,
  onSaved,
}: {
  hasPassword: boolean;
  onSaved: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError('Yeni parolanız en az 8 karakter olmalıdır.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Girdiğiniz yeni parolalar birbiriyle eşleşmiyor.');
      return;
    }

    setPending(true);
    try {
      await changeAccountPassword({
        new_password: newPassword,
        ...(hasPassword ? { current_password: currentPassword } : {}),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      const msg = hasPassword ? 'Parolanız güncellendi.' : 'Parolanız oluşturuldu.';
      setSuccess(msg);
      notifySuccess(msg);
      onSaved();
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Parola güncellenemedi.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-3 rounded-2xl bg-canvas p-4 border border-black/8">
      {hasPassword && (
        <div>
          <label htmlFor="acc-current-pw" className="mb-1 block text-xs font-semibold text-ink">
            Mevcut Parola
          </label>
          <div className="relative">
            <input
              id="acc-current-pw"
              type={showCurrent ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={getFieldControlClass({ hasRightSlot: true })}
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? 'Mevcut parolayı gizle' : 'Mevcut parolayı göster'}
              className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-[#4A534C] hover:text-ink"
            >
              {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
      )}

      <div>
        <label htmlFor="acc-new-pw" className="mb-1 block text-xs font-semibold text-ink">
          Yeni Parola
        </label>
        <div className="relative">
          <input
            id="acc-new-pw"
            type={showNew ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={getFieldControlClass({ hasRightSlot: true })}
            placeholder="En az 8 karakter"
          />
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            aria-label={showNew ? 'Yeni parolayı gizle' : 'Yeni parolayı göster'}
            className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-[#4A534C] hover:text-ink"
          >
            {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="acc-confirm-pw" className="mb-1 block text-xs font-semibold text-ink">
          Yeni Parola Tekrar
        </label>
        <div className="relative">
          <input
            id="acc-confirm-pw"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={getFieldControlClass({ hasRightSlot: true })}
            placeholder="••••••••"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            aria-label={showConfirm ? 'Tekrar parolayı gizle' : 'Tekrar parolayı göster'}
            className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-[#4A534C] hover:text-ink"
          >
            {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-[#FEECEB] px-3 py-2 text-xs font-semibold text-[#8B1E1F]">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="rounded-xl bg-sage-card px-3 py-2 text-xs font-semibold text-pine">
          {success}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-full bg-pine px-4 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
      >
        {pending ? 'Kaydediliyor…' : 'Parolayı Kaydet'}
      </button>
    </form>
  );
}

function DeleteAccountPanel({
  email,
  onDeleted,
}: {
  email: string;
  onDeleted: () => void;
}) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function handleSendCode() {
    setError('');
    setPending(true);
    try {
      await requestAccountDeletionCode();
      setSent(true);
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Doğrulama kodu gönderilemedi.'));
    } finally {
      setPending(false);
    }
  }

  async function handleDelete(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setPending(true);
    try {
      await confirmAccountDeletion({ code: code.trim(), confirmed });
      onDeleted();
    } catch (cause) {
      setError(parseAccountApiError(cause, 'Hesap silme işlemi tamamlanamadı.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-red-200 bg-red-50/60 p-4 text-xs">
      <p className="leading-relaxed text-[#5F1D1E]">
        Hesabınız ve size ait anı sayfaları kalıcı olarak silinir. Hayır talepleriniz kayıt olarak kalır ve hesabınızdan artık erişilemez.
      </p>

      <button
        type="button"
        disabled={pending}
        onClick={() => void handleSendCode()}
        className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-full border border-red-300 bg-white px-4 py-2 font-display text-xs font-bold text-[#8B1E1F] transition-colors hover:bg-red-50 disabled:opacity-60"
      >
        {pending && !sent ? 'Gönderiliyor…' : sent ? 'Yeni Doğrulama Kodu Gönder' : 'E-postama Doğrulama Kodu Gönder'}
      </button>

      {sent && (
        <form onSubmit={handleDelete} className="space-y-3 border-t border-red-200/80 pt-3">
          <p role="status" className="font-semibold text-[#5F1D1E]">
            {email} adresine 8 haneli doğrulama kodu gönderildi.
          </p>

          <div>
            <label htmlFor="delete-code-input" className="mb-1 block font-semibold text-ink">
              Doğrulama Kodu
            </label>
            <input
              id="delete-code-input"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{8}"
              maxLength={8}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={getFieldControlClass()}
              placeholder="8 haneli kod"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 font-medium text-ink">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              required
              className="mt-0.5 size-4 rounded border-red-400 accent-red-700"
            />
            <span>Hesabımın kalıcı olarak silinmesini onaylıyorum.</span>
          </label>

          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-full bg-[#9E2A2B] px-4 py-2 font-display text-xs font-bold text-white transition-colors hover:bg-[#7F1D1D] disabled:opacity-60"
          >
            {pending ? 'Siliniyor…' : 'Hesabımı Kalıcı Olarak Sil'}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-[#FEECEB] px-3 py-2 font-semibold text-[#8B1E1F]">
          {error}
        </p>
      )}
    </div>
  );
}

interface AccountDashboardProps {
  user: Profile;
  onUserChange: (profile: Profile | null) => void;
}

function AccountDashboard({ user, onUserChange }: AccountDashboardProps) {
  const editSectionRef = useRef<HTMLDivElement>(null);

  const [profile, setProfile] = useState<AccountProfile>(() => ({
    id: user.id ?? 0,
    email: user.email,
    first_name: user.first_name ?? '',
    last_name: user.last_name ?? '',
    phone_number: user.phone_number ?? '',
    avatar_url: user.avatar_url ?? null,
    has_usable_password: user.has_usable_password ?? true,
    is_superuser: user.is_superuser ?? false,
    updated_at: user.updated_at ?? '',
  }));
  const [profileError, setProfileError] = useState('');
  const [profileRevision, retryProfile] = useState(0);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Edit profile state
  const [editingProfile, setEditingProfile] = useState(false);
  const [firstName, setFirstName] = useState(profile.first_name);
  const [lastName, setLastName] = useState(profile.last_name);
  const [phoneNumber, setPhoneNumber] = useState(() => formatTurkishPhone(profile.phone_number));
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFormError, setProfileFormError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');

  // Tabs & security
  const [activeTab, setActiveTab] = useState<AccountTab>('charity');
  const [securityPanel, setSecurityPanel] = useState<SecurityPanel>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  // Charity requests
  const [charityItems, setCharityItems] = useState<OwnedCharityEvent[]>([]);
  const [charityCount, setCharityCount] = useState(0);
  const [charityNextPage, setCharityNextPage] = useState<number | null>(null);
  const [charityLoading, setCharityLoading] = useState(true);
  const [charityLoadingMore, setCharityLoadingMore] = useState(false);
  const [charityError, setCharityError] = useState('');
  const [charityRevision, retryCharity] = useState(0);

  // Charity detail modal
  const [selectedCharity, setSelectedCharity] = useState<OwnedCharityEvent | null>(null);
  const [charityModalOpen, setCharityModalOpen] = useState(false);
  const [charityModalLoading, setCharityModalLoading] = useState(false);
  const [charityModalError, setCharityModalError] = useState('');

  // Memorials
  const [memorialItems, setMemorialItems] = useState<MemorialListItem[]>([]);
  const [memorialCount, setMemorialCount] = useState(0);
  const [memorialNextPage, setMemorialNextPage] = useState<number | null>(null);
  const [memorialLoading, setMemorialLoading] = useState(true);
  const [memorialLoadingMore, setMemorialLoadingMore] = useState(false);
  const [memorialError, setMemorialError] = useState('');
  const [memorialRevision, retryMemorials] = useState(0);

  // Notifications
  const [notifFilter, setNotifFilter] = useState<NotificationFilter>('all');
  const [notifItems, setNotifItems] = useState<AccountNotification[]>([]);
  const [notifCounts, setNotifCounts] = useState<Record<NotificationFilter, number> | null>(null);
  const [notifNextPage, setNotifNextPage] = useState<number | null>(null);
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifLoadingMore, setNotifLoadingMore] = useState(false);
  const [notifError, setNotifError] = useState('');
  const [notifActionError, setNotifActionError] = useState('');
  const [notifRevision, retryNotifs] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);

  // Sync full profile
  useEffect(() => {
    const controller = new AbortController();
    fetchAccountProfile(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setProfile(data);
        setFirstName(data.first_name);
        setLastName(data.last_name);
        setPhoneNumber(formatTurkishPhone(data.phone_number));
        setAvatarFailed(false);
        setProfileError('');
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setProfileError(parseAccountApiError(cause, 'Profil bilgileri yüklenemedi.'));
      });
    return () => controller.abort();
  }, [profileRevision]);

  // Load charity requests page 1
  useEffect(() => {
    const controller = new AbortController();
    setCharityLoading(true);
    setCharityError('');
    fetchMyCharityEventsPage(1, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setCharityItems(page.results);
        setCharityCount(page.count);
        setCharityNextPage(page.next ? 2 : null);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setCharityError(parseAccountApiError(cause, 'Hayır talepleri yüklenemedi.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setCharityLoading(false);
      });
    return () => controller.abort();
  }, [charityRevision]);

  // Load owned memorials page 1
  useEffect(() => {
    const controller = new AbortController();
    setMemorialLoading(true);
    setMemorialError('');
    fetchMyMemorialsPage(1, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setMemorialItems(page.results);
        setMemorialCount(page.count);
        setMemorialNextPage(page.next ? 2 : null);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setMemorialError(parseAccountApiError(cause, 'Anı sayfaları yüklenemedi.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setMemorialLoading(false);
      });
    return () => controller.abort();
  }, [memorialRevision]);

  // Load notifications
  useEffect(() => {
    const controller = new AbortController();
    setNotifLoading(true);
    setNotifError('');
    fetchNotificationsPage({ status: notifFilter, page: 1 }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setNotifItems(page.results);
        if (page.counts) setNotifCounts(page.counts);
        setNotifNextPage(page.next ? 2 : null);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setNotifError(parseAccountApiError(cause, 'Bildirimler yüklenemedi.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setNotifLoading(false);
      });
    return () => controller.abort();
  }, [notifFilter, notifRevision]);

  useEffect(() => {
    const onUpdated = () => retryNotifs((n) => n + 1);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
  }, []);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('hayir')?.trim();
    if (!code) return;
    void handleOpenCharityCode(code);
    // Only evaluate initial query parameter once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  function openProfileEditor(shouldScroll = false) {
    setFirstName(profile.first_name);
    setLastName(profile.last_name);
    setPhoneNumber(formatTurkishPhone(profile.phone_number));
    setAvatarFile(null);
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarPreviewUrl(null);
    setRemoveAvatar(false);
    setProfileFormError('');
    setProfileNotice('');
    setEditingProfile(true);
    if (shouldScroll) {
      window.setTimeout(() => {
        editSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    setProfileFormError('');
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setAvatarFile(null);
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
      setAvatarPreviewUrl(null);
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setProfileFormError('Profil fotoğrafı en fazla 10 MB olabilir.');
      e.target.value = '';
      return;
    }
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
    setRemoveAvatar(false);
  }

  async function handleProfileSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileFormError('');
    setProfileNotice('');

    if (removeAvatar && avatarFile) {
      setProfileFormError('Fotoğraf yükleme ve kaldırma işlemlerinden yalnızca birini seçin.');
      return;
    }

    const normalizedPhone = normalizeTurkishPhoneForSubmit(phoneNumber);
    if (normalizedPhone && !isValidTurkishPhone(normalizedPhone)) {
      setProfileFormError('Telefon numarasını başında 0 olacak şekilde 11 hane girin (Örn. 0532 123 45 67).');
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await updateAccountProfile({
        first_name: firstName,
        last_name: lastName,
        phone_number: normalizedPhone,
        avatar: avatarFile,
        remove_avatar: removeAvatar,
      });
      setProfile(updated);
      setAvatarFailed(false);
      setAvatarFile(null);
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
      setAvatarPreviewUrl(null);
      setRemoveAvatar(false);
      setEditingProfile(false);
      setProfileNotice('Profil bilgileriniz güncellendi.');
      notifySuccess('Profil bilgileriniz güncellendi.');
      onUserChange(updated);
    } catch (cause) {
      setProfileFormError(parseAccountApiError(cause, 'Profil bilgileriniz güncellenemedi.'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleLoadMoreCharity() {
    if (!charityNextPage || charityLoadingMore) return;
    const pageToLoad = charityNextPage;
    setCharityLoadingMore(true);
    setCharityError('');
    try {
      const page = await fetchMyCharityEventsPage(pageToLoad);
      setCharityItems((prev) => [...prev, ...page.results]);
      setCharityCount(page.count);
      setCharityNextPage(page.next ? pageToLoad + 1 : null);
    } catch (cause) {
      setCharityError(parseAccountApiError(cause, 'Daha fazla hayır talebi yüklenemedi.'));
    } finally {
      setCharityLoadingMore(false);
    }
  }

  async function handleLoadMoreMemorials() {
    if (!memorialNextPage || memorialLoadingMore) return;
    const pageToLoad = memorialNextPage;
    setMemorialLoadingMore(true);
    setMemorialError('');
    try {
      const page = await fetchMyMemorialsPage(pageToLoad);
      setMemorialItems((prev) => [...prev, ...page.results]);
      setMemorialCount(page.count);
      setMemorialNextPage(page.next ? pageToLoad + 1 : null);
    } catch (cause) {
      setMemorialError(parseAccountApiError(cause, 'Daha fazla anı sayfası yüklenemedi.'));
    } finally {
      setMemorialLoadingMore(false);
    }
  }

  async function handleLoadMoreNotifs() {
    if (!notifNextPage || notifLoadingMore) return;
    const pageToLoad = notifNextPage;
    setNotifLoadingMore(true);
    setNotifError('');
    try {
      const page = await fetchNotificationsPage({ status: notifFilter, page: pageToLoad });
      setNotifItems((prev) => {
        const known = new Set(prev.map((n) => n.id));
        return [...prev, ...page.results.filter((n) => !known.has(n.id))];
      });
      if (page.counts) setNotifCounts(page.counts);
      setNotifNextPage(page.next ? pageToLoad + 1 : null);
    } catch (cause) {
      setNotifError(parseAccountApiError(cause, 'Daha fazla bildirim yüklenemedi.'));
    } finally {
      setNotifLoadingMore(false);
    }
  }

  async function handleOpenCharityCode(code: string) {
    const existing = charityItems.find((c) => c.code === code) ?? null;
    setSelectedCharity(existing);
    setCharityModalError('');
    setCharityModalOpen(true);

    if (existing) return;
    setCharityModalLoading(true);
    try {
      const detail = await fetchMyCharityEventDetail(code);
      setSelectedCharity(detail);
    } catch (cause) {
      setCharityModalError(parseAccountApiError(cause, 'Talep detayı yüklenemedi.'));
    } finally {
      setCharityModalLoading(false);
    }
  }

  async function handleMarkRead(notif: AccountNotification) {
    if (notif.is_read || markingId !== null) return;
    setNotifActionError('');
    setMarkingId(notif.id);
    try {
      await markNotificationRead(notif.id);
      retryNotifs((n) => n + 1);
      emitNotificationsUpdated();
    } catch (cause) {
      setNotifActionError(parseAccountApiError(cause, 'Bildirim okundu olarak işaretlenemedi.'));
    } finally {
      setMarkingId(null);
    }
  }

  async function handleMarkAllRead() {
    if (markingAll) return;
    setNotifActionError('');
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      retryNotifs((n) => n + 1);
      emitNotificationsUpdated();
    } catch (cause) {
      setNotifActionError(parseAccountApiError(cause, 'Bildirimler okundu işaretlenemedi.'));
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleNotificationOpen(notif: AccountNotification) {
    if (!notif.is_read) {
      try {
        await markNotificationRead(notif.id);
        retryNotifs((n) => n + 1);
        emitNotificationsUpdated();
      } catch {
        // Ignore silent read update error when navigating
      }
    }

    const code = typeof notif.related_params?.code === 'string' ? notif.related_params.code : '';
    if (notif.related_screen === 'memorial-detail' && code) {
      window.location.assign(`/anilar/${encodeURIComponent(code)}`);
      return;
    }
    if (notif.related_screen === 'charity-event-detail' && code) {
      void handleOpenCharityCode(code);
      return;
    }
    if (notif.related_screen === 'charity-event-create') {
      window.location.assign('/hayir/olustur');
    }
  }

  async function handleLogout() {
    setLogoutError('');
    setLoggingOut(true);
    try {
      await logout();
      onUserChange(null);
      queueSuccessToast('Oturumunuz kapatıldı.');
      window.location.replace('/');
    } catch (cause) {
      setLogoutError(parseAccountApiError(cause, 'Çıkış yapılamadı.'));
      setLoggingOut(false);
    }
  }

  const displayName = `${profile.first_name} ${profile.last_name}`.trim() || profile.email;
  const avatarSrc = !avatarFailed ? normalizeAssetUrl(profile.avatar_url, profile.updated_at) : null;
  const unreadCount = notifCounts?.unread ?? 0;

  return (
    <section className="mx-auto w-full max-w-[1360px] px-6 py-4 pb-12 sm:px-10 lg:px-14">
      {/* Top Hero Card */}
      <div className="rounded-[28px] bg-pine p-6 text-white shadow-[0_18px_48px_rgba(0,71,60,0.16)] sm:p-8 lg:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-lime-brand/60 bg-lime-brand font-display text-2xl font-extrabold text-pine sm:size-24">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={displayName}
                  className="size-full object-cover"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span aria-hidden="true">{getInitials(displayName)}</span>
              )}
            </div>

            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 font-display text-xs font-semibold text-lime-brand">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Hesabım
              </span>
              <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                {displayName}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-white/85">
                <span className="inline-flex items-center gap-1.5 break-all">
                  <Mail className="size-4 text-lime-brand shrink-0" aria-hidden="true" />
                  {profile.email}
                </span>
                {profile.phone_number && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone className="size-4 text-lime-brand shrink-0" aria-hidden="true" />
                    {formatTurkishPhone(profile.phone_number) || profile.phone_number}
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-white/12 px-3 py-1.5 tabular-nums">
                  {charityCount} Hayır Talebi
                </span>
                <span className="rounded-full bg-white/12 px-3 py-1.5 tabular-nums">
                  {memorialCount} Anı Sayfası
                </span>
                <span
                  className={`rounded-full px-3 py-1.5 tabular-nums ${
                    unreadCount > 0 ? 'bg-lime-brand text-pine font-bold' : 'bg-white/12 text-white'
                  }`}
                >
                  {unreadCount} Okunmamış Bildirim
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => (editingProfile ? setEditingProfile(false) : openProfileEditor(false))}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-lime-brand px-5 py-2.5 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand"
            >
              <Edit2 className="size-4" aria-hidden="true" />
              {editingProfile ? 'Düzenlemeyi Kapat' : 'Profili Düzenle'}
            </button>
            <a
              href="/hayir/olustur"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 font-display text-sm font-semibold text-white transition-colors hover:bg-white/18"
            >
              <Plus className="size-4" aria-hidden="true" />
              Hayır Başlat
            </a>
            <a
              href="/anilar/olustur"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 font-display text-sm font-semibold text-white transition-colors hover:bg-white/18"
            >
              Anı Sayfası Aç
            </a>
          </div>
        </div>

        {profileNotice && (
          <p role="status" className="mt-5 rounded-2xl bg-lime-brand/15 px-4 py-3 text-sm font-semibold text-lime-brand">
            {profileNotice}
          </p>
        )}

        {profileError && (
          <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-950/40 px-4 py-3 text-sm text-white">
            <span>{profileError}</span>
            <button
              type="button"
              onClick={() => retryProfile((n) => n + 1)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-pine"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Tekrar Dene
            </button>
          </div>
        )}
      </div>

      {/* Expandable Profile Edit Drawer */}
      {editingProfile && (
        <div
          ref={editSectionRef}
          className="mt-6 rounded-[24px] border border-pine/20 bg-white p-6 shadow-[0_12px_32px_rgba(14,21,14,0.04)] sm:p-8"
        >
          <div className="flex items-center justify-between gap-4 border-b border-black/8 pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-ink">Kişisel Bilgileri Düzenle</h2>
              <p className="mt-0.5 text-sm text-[#4A534C]">
                Adınız, iletişim telefonunuz ve profil fotoğrafınızı güncelleyin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingProfile(false);
                setProfileFormError('');
              }}
              aria-label="Profil düzenlemeyi kapat"
              className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-black/15 text-ink hover:bg-canvas"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="acc-first-name" className="mb-1.5 block text-sm font-semibold text-ink">
                  Ad
                </label>
                <input
                  id="acc-first-name"
                  name="first_name"
                  autoComplete="given-name"
                  maxLength={150}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={getFieldControlClass()}
                />
              </div>
              <div>
                <label htmlFor="acc-last-name" className="mb-1.5 block text-sm font-semibold text-ink">
                  Soyad
                </label>
                <input
                  id="acc-last-name"
                  name="last_name"
                  autoComplete="family-name"
                  maxLength={150}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={getFieldControlClass()}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="acc-phone" className="mb-1.5 block text-sm font-semibold text-ink">
                  Telefon <span className="font-normal text-[#4A534C]">(isteğe bağlı)</span>
                </label>
                <PhoneInput
                  id="acc-phone"
                  name="phone_number"
                  value={phoneNumber}
                  onChange={setPhoneNumber}
                />
                <p className="mt-1 text-xs text-[#4A534C]">
                  Başında 0 ile 11 haneli cep telefonu (Örn. 0532 123 45 67).
                </p>
              </div>

              <div>
                <label htmlFor="acc-avatar-upload" className="mb-1.5 block text-sm font-semibold text-ink">
                  Profil Fotoğrafı <span className="font-normal text-[#4A534C]">(En fazla 10 MB)</span>
                </label>
                <input
                  id="acc-avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="block w-full cursor-pointer rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm text-ink file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-sage-card file:px-3.5 file:py-1 file:font-display file:text-xs file:font-bold file:text-pine hover:border-pine/45"
                />
              </div>
            </div>

            {avatarPreviewUrl && (
              <div className="flex items-center gap-3 rounded-2xl bg-canvas p-3 border border-black/8">
                <img src={avatarPreviewUrl} alt="Yeni profil önizleme" className="size-12 rounded-full object-cover" />
                <span className="text-xs font-medium text-[#4A534C]">Yeni fotoğraf seçildi.</span>
              </div>
            )}

            {profile.avatar_url && (
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={removeAvatar}
                  onChange={(e) => {
                    setRemoveAvatar(e.target.checked);
                    if (e.target.checked) {
                      setAvatarFile(null);
                      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
                      setAvatarPreviewUrl(null);
                    }
                  }}
                  className="size-4 rounded border-pine/30 accent-pine"
                />
                <span>Mevcut profil fotoğrafını kaldır</span>
              </label>
            )}

            {profileFormError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
                {profileFormError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-sm font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
              >
                {savingProfile ? 'Kaydediliyor…' : 'Değişiklikleri Kaydet'}
              </button>
              <button
                type="button"
                disabled={savingProfile}
                onClick={() => {
                  setEditingProfile(false);
                  setProfileFormError('');
                }}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-pine/20 bg-white px-5 py-2.5 font-display text-sm font-semibold text-ink hover:bg-canvas"
              >
                Vazgeç
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2-Column Main Content */}
      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left: Tabs & Lists */}
        <div className="min-w-0 space-y-5">
          <div
            role="tablist"
            aria-label="Hesap içerikleri"
            className="flex flex-wrap gap-2 rounded-[22px] border border-pine/15 bg-white p-2 shadow-[0_6px_20px_rgba(14,21,14,0.03)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'charity'}
              onClick={() => setActiveTab('charity')}
              className={`inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2 font-display text-sm font-bold transition-colors ${
                activeTab === 'charity'
                  ? 'bg-pine text-lime-brand'
                  : 'text-ink hover:bg-canvas hover:text-pine'
              }`}
            >
              <HeartHandshake className="size-4 shrink-0" aria-hidden="true" />
              <span>Hayırlarım</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                  activeTab === 'charity' ? 'bg-white/15 text-white' : 'bg-[#ECEEE6] text-[#4A534C]'
                }`}
              >
                {charityCount}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'memorials'}
              onClick={() => setActiveTab('memorials')}
              className={`inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2 font-display text-sm font-bold transition-colors ${
                activeTab === 'memorials'
                  ? 'bg-pine text-lime-brand'
                  : 'text-ink hover:bg-canvas hover:text-pine'
              }`}
            >
              <BookOpen className="size-4 shrink-0" aria-hidden="true" />
              <span>Anı Sayfalarım</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                  activeTab === 'memorials' ? 'bg-white/15 text-white' : 'bg-[#ECEEE6] text-[#4A534C]'
                }`}
              >
                {memorialCount}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'notifications'}
              onClick={() => setActiveTab('notifications')}
              className={`inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2 font-display text-sm font-bold transition-colors ${
                activeTab === 'notifications'
                  ? 'bg-pine text-lime-brand'
                  : 'text-ink hover:bg-canvas hover:text-pine'
              }`}
            >
              <Bell className="size-4 shrink-0" aria-hidden="true" />
              <span>Bildirimler</span>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-lime-brand px-2 py-0.5 text-xs font-extrabold text-pine tabular-nums">
                  {unreadCount}
                </span>
              ) : (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                    activeTab === 'notifications' ? 'bg-white/15 text-white' : 'bg-[#ECEEE6] text-[#4A534C]'
                  }`}
                >
                  {notifCounts?.all ?? notifItems.length}
                </span>
              )}
            </button>
          </div>

          {/* Tab Panel: Hayırlarım */}
          {activeTab === 'charity' && (
            <div className="space-y-4">
              {charityLoading ? (
                <div className="flex min-h-[220px] items-center justify-center gap-2.5 rounded-[24px] border border-pine/15 bg-white p-8 text-sm font-medium text-[#4A534C]">
                  <Loader2 className="size-5 animate-spin text-pine" aria-hidden="true" />
                  Hayır talepleriniz yükleniyor…
                </div>
              ) : charityError && charityItems.length === 0 ? (
                <div className="rounded-[24px] border border-red-200 bg-white p-8 text-center">
                  <p role="alert" className="text-sm font-semibold text-[#8B1E1F]">{charityError}</p>
                  <button
                    type="button"
                    onClick={() => retryCharity((n) => n + 1)}
                    className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Tekrar Dene
                  </button>
                </div>
              ) : charityItems.length === 0 ? (
                <div className="rounded-[24px] border border-pine/15 bg-white px-6 py-12 text-center">
                  <HeartHandshake className="mx-auto size-10 text-pine/60" aria-hidden="true" />
                  <h2 className="mt-3 font-display text-xl font-bold text-ink">
                    Henüz hayır talebiniz yok
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4A534C]">
                    Sevdikleriniz adına veya özel günlerde cami önü lokma, pilav ya da hatim hayrı planlayabilirsiniz.
                  </p>
                  <a
                    href="/hayir/olustur"
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-sm font-bold text-lime-brand hover:bg-[#00352C]"
                  >
                    Hayır Planla
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {charityItems.map((event) => (
                      <CharityRequestCard
                        key={event.code}
                        event={event}
                        onSelect={(item) => {
                          setSelectedCharity(item);
                          setCharityModalError('');
                          setCharityModalOpen(true);
                        }}
                      />
                    ))}
                  </div>
                  {charityError && (
                    <p role="alert" className="rounded-xl bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
                      {charityError}
                    </p>
                  )}
                  {charityNextPage && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        disabled={charityLoadingMore}
                        onClick={() => void handleLoadMoreCharity()}
                        className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-pine/25 bg-white px-6 py-2.5 font-display text-sm font-bold text-pine hover:bg-sage-card disabled:opacity-60"
                      >
                        {charityLoadingMore ? 'Yükleniyor…' : 'Daha Fazla Göster'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab Panel: Anı Sayfalarım */}
          {activeTab === 'memorials' && (
            <div className="space-y-4">
              {memorialLoading ? (
                <div className="flex min-h-[220px] items-center justify-center gap-2.5 rounded-[24px] border border-pine/15 bg-white p-8 text-sm font-medium text-[#4A534C]">
                  <Loader2 className="size-5 animate-spin text-pine" aria-hidden="true" />
                  Anı sayfalarınız yükleniyor…
                </div>
              ) : memorialError && memorialItems.length === 0 ? (
                <div className="rounded-[24px] border border-red-200 bg-white p-8 text-center">
                  <p role="alert" className="text-sm font-semibold text-[#8B1E1F]">{memorialError}</p>
                  <button
                    type="button"
                    onClick={() => retryMemorials((n) => n + 1)}
                    className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Tekrar Dene
                  </button>
                </div>
              ) : memorialItems.length === 0 ? (
                <div className="rounded-[24px] border border-pine/15 bg-white px-6 py-12 text-center">
                  <BookOpen className="mx-auto size-10 text-pine/60" aria-hidden="true" />
                  <h2 className="mt-3 font-display text-xl font-bold text-ink">
                    Henüz oluşturduğunuz bir anı sayfası yok
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4A534C]">
                    Vefat eden yakınlarınız için hayat hikayesi, fotoğraflar ve dua defteri içeren kalıcı bir sayfa açabilirsiniz.
                  </p>
                  <a
                    href="/anilar/olustur"
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-sm font-bold text-lime-brand hover:bg-[#00352C]"
                  >
                    Anı Sayfası Oluştur
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {memorialItems.map((item) => (
                      <OwnedMemorialCard key={item.code} item={item} />
                    ))}
                  </div>
                  {memorialError && (
                    <p role="alert" className="rounded-xl bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
                      {memorialError}
                    </p>
                  )}
                  {memorialNextPage && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        disabled={memorialLoadingMore}
                        onClick={() => void handleLoadMoreMemorials()}
                        className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-pine/25 bg-white px-6 py-2.5 font-display text-sm font-bold text-pine hover:bg-sage-card disabled:opacity-60"
                      >
                        {memorialLoadingMore ? 'Yükleniyor…' : 'Daha Fazla Göster'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab Panel: Bildirimler */}
          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-pine/15 bg-white p-4">
                <div className="flex flex-wrap gap-2">
                  {notificationFilterTabs.map((tab) => {
                    const selected = notifFilter === tab.id;
                    const count = notifCounts?.[tab.id];
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setNotifFilter(tab.id)}
                        className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-xs font-bold transition-colors ${
                          selected
                            ? 'bg-pine text-lime-brand'
                            : 'bg-canvas text-ink hover:bg-sage-card hover:text-pine'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {typeof count === 'number' && (
                          <span className="tabular-nums opacity-85">({count})</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      disabled={markingAll}
                      onClick={() => void handleMarkAllRead()}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-sage-card px-3.5 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-[#c8dac5] disabled:opacity-60"
                    >
                      <CheckCheck className="size-3.5" aria-hidden="true" />
                      {markingAll ? 'İşaretleniyor…' : 'Tümünü Okundu İşaretle'}
                    </button>
                  )}
                  <a
                    href="/bildirimler"
                    className="inline-flex min-h-9 items-center gap-1 rounded-full border border-pine/20 bg-white px-3.5 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-canvas"
                  >
                    <span>Bildirimler Sayfası</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {notifActionError && (
                <p role="alert" className="rounded-xl bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
                  {notifActionError}
                </p>
              )}

              {notifLoading ? (
                <div className="flex min-h-[200px] items-center justify-center gap-2.5 rounded-[24px] border border-pine/15 bg-white p-8 text-sm font-medium text-[#4A534C]">
                  <Loader2 className="size-5 animate-spin text-pine" aria-hidden="true" />
                  Bildirimler yükleniyor…
                </div>
              ) : notifError && notifItems.length === 0 ? (
                <div className="rounded-[24px] border border-red-200 bg-white p-8 text-center">
                  <p role="alert" className="text-sm font-semibold text-[#8B1E1F]">{notifError}</p>
                  <button
                    type="button"
                    onClick={() => retryNotifs((n) => n + 1)}
                    className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Tekrar Dene
                  </button>
                </div>
              ) : notifItems.length === 0 ? (
                <div className="rounded-[24px] border border-pine/15 bg-white px-6 py-12 text-center">
                  <Bell className="mx-auto size-10 text-pine/60" aria-hidden="true" />
                  <h2 className="mt-3 font-display text-xl font-bold text-ink">
                    Bu görünümde bildirim bulunmuyor
                  </h2>
                  <p className="mt-1.5 text-sm text-[#4A534C]">
                    Hayır talepleriniz ve anı sayfalarınıza gelen yeni hareketler burada görünecek.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {notifItems.map((notif) => {
                      const hasAction = Boolean(
                        (notif.related_screen === 'memorial-detail' && typeof notif.related_params?.code === 'string')
                        || (notif.related_screen === 'charity-event-detail' && typeof notif.related_params?.code === 'string')
                        || notif.related_screen === 'charity-event-create',
                      );
                      return (
                        <article
                          key={notif.id}
                          className={`rounded-[20px] border p-4 transition-colors ${
                            notif.is_read
                              ? 'border-black/10 bg-white'
                              : 'border-pine/30 bg-sage-card/45'
                          }`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                {!notif.is_read && (
                                  <span
                                    aria-label="Okunmamış"
                                    className="size-2.5 shrink-0 rounded-full bg-pine"
                                  />
                                )}
                                <h3 className="font-display text-base font-bold text-ink">{notif.title}</h3>
                              </div>
                              <p className="mt-1 text-sm leading-relaxed text-[#2F3631]">{notif.message}</p>
                              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#4A534C]">
                                <Clock className="size-3.5" aria-hidden="true" />
                                {formatRelativeTime(notif.created_at)}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                              {hasAction && (
                                <button
                                  type="button"
                                  onClick={() => void handleNotificationOpen(notif)}
                                  className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-pine px-3.5 py-1.5 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C]"
                                >
                                  İncele
                                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                                </button>
                              )}
                              {!notif.is_read && (
                                <button
                                  type="button"
                                  disabled={markingId === notif.id}
                                  onClick={() => void handleMarkRead(notif)}
                                  className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-pine/20 bg-white px-3 py-1.5 text-xs font-semibold text-pine hover:bg-canvas disabled:opacity-60"
                                >
                                  <Check className="size-3.5" aria-hidden="true" />
                                  Okundu
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  {notifError && (
                    <p role="alert" className="rounded-xl bg-[#FEECEB] px-4 py-2.5 text-sm font-semibold text-[#8B1E1F]">
                      {notifError}
                    </p>
                  )}
                  {notifNextPage && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        disabled={notifLoadingMore}
                        onClick={() => void handleLoadMoreNotifs()}
                        className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-pine/25 bg-white px-6 py-2.5 font-display text-sm font-bold text-pine hover:bg-sage-card disabled:opacity-60"
                      >
                        {notifLoadingMore ? 'Yükleniyor…' : 'Daha Fazla Göster'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Hesap & Güvenlik + Hızlı İşlemler */}
        <aside className="space-y-6">
          <section
            aria-labelledby="account-security-title"
            className="rounded-[24px] border border-pine/15 bg-white p-6 shadow-[0_8px_24px_rgba(14,21,14,0.03)]"
          >
            <h2 id="account-security-title" className="font-display text-lg font-bold text-ink">
              Hesap &amp; Güvenlik
            </h2>

            <div className="mt-4 divide-y divide-black/8">
              {profile.is_superuser && (
                <a
                  href="/yonetim"
                  className="flex min-h-12 w-full items-center justify-between py-2.5 text-left text-sm font-bold text-pine transition-colors hover:text-[#00352C]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <ShieldCheck className="size-4 text-pine" aria-hidden="true" />
                    Yönetim Paneli
                  </span>
                  <ChevronRight className="size-4 text-pine" aria-hidden="true" />
                </a>
              )}

              <button
                type="button"
                onClick={() => openProfileEditor(true)}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:text-pine"
              >
                <span className="inline-flex items-center gap-2.5">
                  <User className="size-4 text-pine" aria-hidden="true" />
                  Kişisel Bilgiler
                </span>
                <ChevronRight className="size-4 text-[#4A534C]" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-expanded={securityPanel === 'password'}
                onClick={() => setSecurityPanel((prev) => (prev === 'password' ? null : 'password'))}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:text-pine"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Lock className="size-4 text-pine" aria-hidden="true" />
                  {profile.has_usable_password ? 'Parolayı Değiştir' : 'Parola Oluştur'}
                </span>
                <ChevronRight
                  className={`size-4 text-[#4A534C] transition-transform ${
                    securityPanel === 'password' ? 'rotate-90 text-pine' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:text-pine disabled:opacity-60"
              >
                <span className="inline-flex items-center gap-2.5">
                  <LogOut className="size-4 text-pine" aria-hidden="true" />
                  {loggingOut ? 'Çıkış yapılıyor…' : 'Çıkış Yap'}
                </span>
                <ChevronRight className="size-4 text-[#4A534C]" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-expanded={securityPanel === 'delete'}
                onClick={() => setSecurityPanel((prev) => (prev === 'delete' ? null : 'delete'))}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between py-2.5 text-left text-sm font-semibold text-[#8B1E1F] transition-colors hover:text-[#6B1516]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Trash2 className="size-4" aria-hidden="true" />
                  Hesabımı Sil
                </span>
                <ChevronRight
                  className={`size-4 transition-transform ${securityPanel === 'delete' ? 'rotate-90' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {logoutError && (
              <p role="alert" className="mt-3 rounded-xl bg-[#FEECEB] px-3 py-2 text-xs font-semibold text-[#8B1E1F]">
                {logoutError}
              </p>
            )}

            {securityPanel === 'password' && (
              <PasswordSettingsForm
                hasPassword={profile.has_usable_password}
                onSaved={() => {
                  setProfile((prev) => ({ ...prev, has_usable_password: true }));
                  onUserChange({ ...profile, has_usable_password: true });
                }}
              />
            )}

            {securityPanel === 'delete' && (
              <DeleteAccountPanel
                email={profile.email}
                onDeleted={() => {
                  onUserChange(null);
                  window.location.replace('/');
                }}
              />
            )}
          </section>

          <section className="rounded-[24px] bg-sage-card p-6">
            <h2 className="font-display text-lg font-bold text-ink">Hızlı İşlemler</h2>
            <p className="mt-1 text-sm text-[#2F3631]">
              Yeni bir hayır planlayın veya sevdikleriniz için anı sayfası açın.
            </p>
            <div className="mt-4 space-y-2.5">
              <a
                href="/hayir/olustur"
                className="flex min-h-11 w-full items-center justify-between rounded-full bg-pine px-5 py-2.5 font-display text-sm font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
              >
                <span>Yeni Hayır Başlat</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
              <a
                href="/anilar/olustur"
                className="flex min-h-11 w-full items-center justify-between rounded-full bg-white px-5 py-2.5 font-display text-sm font-bold text-pine transition-colors hover:bg-canvas"
              >
                <span>Yeni Anı Sayfası Aç</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
              <a
                href="/hayir"
                className="flex min-h-11 w-full items-center justify-between rounded-full border border-pine/20 bg-white/70 px-5 py-2.5 font-display text-sm font-semibold text-pine transition-colors hover:bg-white"
              >
                <span>Yakındaki Hayırlar</span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
              <a
                href={supportWhatsAppUrl('Merhaba, Rahmet Ağacı hesabım hakkında destek almak istiyorum.')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-lime-brand px-5 py-2.5 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338]"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                <span>WhatsApp Destek Hattı</span>
              </a>
            </div>
          </section>
        </aside>
      </div>

      {charityModalOpen && (
        <CharityRequestDetailModal
          event={selectedCharity}
          loading={charityModalLoading}
          error={charityModalError}
          onClose={() => {
            setCharityModalOpen(false);
            setSelectedCharity(null);
            setCharityModalError('');
          }}
        />
      )}
    </section>
  );
}

export function AccountPage({
  user,
  onUserChange,
}: {
  user: Profile | null | undefined;
  onUserChange: (profile: Profile | null) => void;
}) {
  if (user === undefined) return <AccountLoadingState />;
  if (user === null) return <AccountGuestGate />;
  return <AccountDashboard key={user.id ?? user.email} user={user} onUserChange={onUserChange} />;
}
