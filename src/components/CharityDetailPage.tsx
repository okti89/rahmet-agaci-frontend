import { QRCodeCanvas } from 'qrcode.react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  QrCode,
  Settings2,
  Share2,
  UserRound,
  X,
} from 'lucide-react';
import asure from '../assets/ikramlar/asure.webp';
import helva from '../assets/ikramlar/helva.webp';
import lokma from '../assets/ikramlar/lokma.webp';
import pide from '../assets/ikramlar/pide.webp';
import pilav from '../assets/ikramlar/pilav.webp';
import { ApiError } from '../lib/api';
import { buildAuthHref, type Profile } from '../lib/auth';
import {
  VISITOR_MESSAGE_OPTIONS,
  composeAddressWithRegion,
  fetchCharityPrayers,
  fetchCharityWellWishes,
  fetchPrayerDetail,
  fetchPublicPrayers,
  fetchSharedCharityEvent,
  formatCharityAmount,
  parseCharityApiErrors,
  submitCharityPrayer,
  submitCharityWellWish,
  updateCharityLocation,
  updateCharityParticipation,
  type CharityPrayerItem,
  type CharityPurpose,
  type CharityWellWishItem,
  type PrayerDetail,
  type PrayerOption,
  type SharedCharityEventDetail,
  type VisitorMessageCode,
} from '../lib/charity';
import { supportWhatsAppUrl } from '../lib/contact';
import { usePageTitle } from '../lib/document-title';
import { TURKEY_CITIES } from '../lib/turkey-locations';
import { TURKEY_TIME_ZONE } from '../lib/turkey-time';
import { notifySuccess } from '../lib/toast';
import { PrayerReaderPlayer } from './PrayerReaderPlayer';
import { getFieldControlClass } from './ui/field';
import { FormSelect } from './ui/select';

const dateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TURKEY_TIME_ZONE,
});

const entryDateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TURKEY_TIME_ZONE,
});

const STATUS_STEPS = ['pending', 'assigned', 'scheduled', 'completed'] as const;

const statusLabelMap: Record<string, { label: string; className: string }> = {
  pending: { label: 'Talep Alındı', className: 'bg-[#F3EFE0] text-[#5C4914]' },
  assigned: { label: 'Firmaya İletildi', className: 'bg-[#E3EEF7] text-[#17466E]' },
  scheduled: { label: 'Planlandı', className: 'bg-pine text-lime-brand' },
  completed: { label: 'Gerçekleşti', className: 'bg-sage-card text-pine' },
  cancelled: { label: 'İptal Edildi', className: 'bg-[#FEECEB] text-[#8B1E1F]' },
};

const purposeLabelMap: Record<CharityPurpose, string> = {
  memorial: 'Vefat / Anı Hayrı',
  occasion: 'Özel Gün / Vesile',
  wish: 'Dilek / Şükür',
};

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

function normalizePhotoUrl(raw: string | null | undefined) {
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

function fallbackPhotoForKindName(kindName?: string) {
  const normalized = (kindName ?? '').toLocaleLowerCase('tr-TR');
  if (normalized.includes('pilav')) return pilav;
  if (normalized.includes('aşure') || normalized.includes('asure')) return asure;
  if (normalized.includes('pide')) return pide;
  if (normalized.includes('helva')) return helva;
  return lokma;
}

function formatDateTime(raw: string | null | undefined) {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return dateTimeFormatter.format(parsed);
}

function formatEntryDate(raw: string) {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return entryDateFormatter.format(parsed);
}

function getHeroStatusBadge(detail: SharedCharityEventDetail) {
  if (detail.is_live) {
    return { label: 'Şimdi Yayında', className: 'bg-lime-brand text-pine', pulse: true };
  }
  if (detail.awaiting_confirmation) {
    return { label: 'Doğrulama Bekleniyor', className: 'bg-[#FFF5D6] text-[#6B4E00]', pulse: false };
  }
  const meta = statusLabelMap[detail.status] ?? statusLabelMap.pending;
  return { ...meta, pulse: false };
}

function QrCodeModal({
  code,
  title,
  shareUrl,
  onClose,
}: {
  code: string;
  title: string;
  shareUrl: string;
  onClose: () => void;
}) {
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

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

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      notifySuccess('Hayır bağlantısı kopyalandı');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadPng() {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = `rahmet-hayir-${code}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="charity-qr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-[28px] border border-black/10 bg-canvas p-6 shadow-[0_28px_70px_rgba(14,21,14,0.28)] sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="QR penceresini kapat"
          className="absolute top-4 right-4 flex size-10 cursor-pointer items-center justify-center rounded-full bg-white text-ink shadow-xs transition-colors hover:bg-sage-card"
        >
          <X className="size-4" aria-hidden="true" />
        </button>

        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-card px-3 py-1 font-display text-xs font-bold text-pine">
            <QrCode className="size-3.5" aria-hidden="true" />
            QR Kartı
          </span>
          <h2 id="charity-qr-modal-title" className="mt-3 font-display text-xl font-bold text-ink">
            {title}
          </h2>
          <p className="mt-1 text-xs text-[#4A534C]">
            Bu QR kod tarandığında doğrudan hayır detay ve dua sayfası açılır.
          </p>

          <div
            ref={canvasWrapRef}
            className="mx-auto mt-5 inline-flex flex-col items-center rounded-[24px] border border-pine/15 bg-white p-5 shadow-xs"
          >
            <QRCodeCanvas
              value={shareUrl}
              size={216}
              level="M"
              bgColor="#ffffff"
              fgColor="#0e150e"
              includeMargin
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
            >
              <Download className="size-4" aria-hidden="true" />
              PNG İndir
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-pine/25 bg-white px-5 py-2.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card/60"
            >
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? 'Kopyalandı' : 'Bağlantıyı Kopyala'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function OwnerSettingsPanel({
  detail,
  prayers,
  onUpdated,
}: {
  detail: SharedCharityEventDetail;
  prayers: PrayerOption[];
  onUpdated: (updated: SharedCharityEventDetail) => void;
}) {
  const [visitorMessage, setVisitorMessage] = useState<VisitorMessageCode>(detail.visitor_message || 'charity_accepted');
  const [visitorPrayerId, setVisitorPrayerId] = useState<number | null>(
    detail.visitor_prayer ?? null,
  );
  const [savingParticipation, setSavingParticipation] = useState(false);
  const [participationFeedback, setParticipationFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [address, setAddress] = useState(detail.address ?? '');
  const [selectedCityName, setSelectedCityName] = useState('');
  const [selectedDistrictName, setSelectedDistrictName] = useState('');
  const [isShared, setIsShared] = useState(Boolean(detail.is_shared));
  const [isDiscoverable, setIsDiscoverable] = useState(Boolean(detail.is_discoverable));
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedCity = useMemo(
    () => TURKEY_CITIES.find((city) => city.name === selectedCityName) ?? null,
    [selectedCityName],
  );

  const selectedDistrict = useMemo(
    () => selectedCity?.districts.find((d) => d.name === selectedDistrictName) ?? null,
    [selectedCity, selectedDistrictName],
  );

  const nextCoordinates = useMemo(() => {
    if (selectedDistrict) {
      return {
        latitude: selectedDistrict.latitude.toFixed(6),
        longitude: selectedDistrict.longitude.toFixed(6),
      };
    }
    if (selectedCity) {
      return {
        latitude: selectedCity.latitude.toFixed(6),
        longitude: selectedCity.longitude.toFixed(6),
      };
    }
    if (detail.coordinates) {
      return {
        latitude: String(detail.coordinates.latitude),
        longitude: String(detail.coordinates.longitude),
      };
    }
    return null;
  }, [selectedDistrict, selectedCity, detail.coordinates]);

  async function handleSaveParticipation(event: FormEvent) {
    event.preventDefault();
    if (savingParticipation) return;
    setSavingParticipation(true);
    setParticipationFeedback(null);

    try {
      const payload = {
        visitor_message: visitorMessage || 'charity_accepted',
        visitor_prayer: visitorPrayerId,
      };

      const updated = await updateCharityParticipation(detail.code, payload);
      onUpdated(updated);
      setParticipationFeedback({ type: 'ok', text: 'Ziyaretçi katılım tercihleri güncellendi.' });
      notifySuccess('Ziyaretçi katılım tercihleri güncellendi');
    } catch (error) {
      const parsed = parseCharityApiErrors(error);
      setParticipationFeedback({ type: 'err', text: parsed.formError });
    } finally {
      setSavingParticipation(false);
    }
  }

  async function handleSaveLocation(event: FormEvent) {
    event.preventDefault();
    if (savingLocation) return;
    setSavingLocation(true);
    setLocationFeedback(null);

    const effectiveDiscoverable = isShared && Boolean(nextCoordinates) && isDiscoverable;

    try {
      const normalizedAddress = composeAddressWithRegion(address, selectedDistrict?.name, selectedCity?.name);
      const updated = await updateCharityLocation(detail.code, {
        address: normalizedAddress,
        latitude: nextCoordinates ? nextCoordinates.latitude : null,
        longitude: nextCoordinates ? nextCoordinates.longitude : null,
        is_shared: isShared,
        is_discoverable: effectiveDiscoverable,
      });
      if (updated.address) {
        setAddress(updated.address);
      }
      setIsDiscoverable(effectiveDiscoverable);
      onUpdated(updated);
      setLocationFeedback({ type: 'ok', text: 'Konum ve paylaşım ayarları güncellendi.' });
      notifySuccess('Konum ve paylaşım ayarları güncellendi');
    } catch (error) {
      const parsed = parseCharityApiErrors(error);
      setLocationFeedback({ type: 'err', text: parsed.formError });
    } finally {
      setSavingLocation(false);
    }
  }

  return (
    <div className="space-y-6">
      {detail.can_configure_participation && (
        <form onSubmit={handleSaveParticipation} className="space-y-4 rounded-[22px] bg-canvas p-5 border border-black/8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">Ziyaretçi Katılım Tercihleri</h3>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-pine">
              Sahip Yetkisi
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="owner-visitor-message" className="mb-1.5 block text-xs font-semibold text-ink">
                İyi Dilek Mesajı
              </label>
              <FormSelect
                id="owner-visitor-message"
                ariaLabel="İyi dilek seçimi"
                value={visitorMessage}
                options={VISITOR_MESSAGE_OPTIONS.map((item) => ({ value: item.value, label: item.label }))}
                onValueChange={(next) => setVisitorMessage(next as VisitorMessageCode)}
              />
            </div>

            {prayers.length > 0 && (
              <div>
                <label htmlFor="owner-visitor-prayer" className="mb-1.5 block text-xs font-semibold text-ink">
                  Önerilen Dua / Sure
                </label>
                <FormSelect
                  id="owner-visitor-prayer"
                  ariaLabel="Dua seçimi"
                  value={visitorPrayerId ? String(visitorPrayerId) : ''}
                  placeholder="Dua seçin..."
                  emptyOptionLabel="Seçimi kaldır (dua önerme)"
                  options={prayers.map((prayer) => ({
                    value: String(prayer.id),
                    label: `${prayer.title}${prayer.reference ? ` (${prayer.reference})` : ''}`,
                  }))}
                  onValueChange={(next) => setVisitorPrayerId(next ? Number(next) : null)}
                />
              </div>
            )}
          </div>

          {participationFeedback && (
            <p
              role={participationFeedback.type === 'err' ? 'alert' : 'status'}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                participationFeedback.type === 'ok' ? 'bg-sage-card text-pine' : 'bg-red-50 text-red-800'
              }`}
            >
              {participationFeedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={savingParticipation}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
          >
            {savingParticipation ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
            Katılım Tercihini Kaydet
          </button>
        </form>
      )}

      {detail.can_edit_location && (
        <form onSubmit={handleSaveLocation} className="space-y-4 rounded-[22px] bg-canvas p-5 border border-black/8">
          <h3 className="font-display text-base font-bold text-ink">Konum &amp; Paylaşım Ayarları</h3>

          <div>
            <label htmlFor="owner-charity-address" className="mb-1.5 block text-xs font-semibold text-ink">
              Dağıtım Adresi
            </label>
            <input
              id="owner-charity-address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={getFieldControlClass()}
              placeholder="Cadde, mahalle, cami veya meydan bilgisi"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="owner-city" className="mb-1.5 block text-xs font-semibold text-[#4A534C]">
                Harita Koordinatı İçin İl <span className="font-normal">(İsteğe bağlı)</span>
              </label>
              <FormSelect
                id="owner-city"
                ariaLabel="İl seçimi"
                value={selectedCityName}
                placeholder={detail.coordinates ? 'Mevcut konumu koru' : 'İl seçin'}
                emptyOptionLabel={detail.coordinates ? 'Mevcut konumu koru' : 'İl seçin'}
                options={TURKEY_CITIES.map((c) => ({ value: c.name, label: c.name }))}
                onValueChange={(next) => {
                  setSelectedCityName(next);
                  setSelectedDistrictName('');
                }}
              />
            </div>

            <div>
              <label htmlFor="owner-district" className="mb-1.5 block text-xs font-semibold text-[#4A534C]">
                İlçe
              </label>
              <FormSelect
                id="owner-district"
                ariaLabel="İlçe seçimi"
                disabled={!selectedCity}
                value={selectedDistrictName}
                placeholder={selectedCity ? 'İlçe seçin' : 'Önce il seçin'}
                emptyOptionLabel={selectedCity ? 'Merkez' : undefined}
                options={(selectedCity?.districts ?? []).map((d) => ({ value: d.name, label: d.name }))}
                onValueChange={setSelectedDistrictName}
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1 text-sm">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={isShared}
                onChange={(e) => {
                  const next = e.target.checked;
                  setIsShared(next);
                  if (!next) setIsDiscoverable(false);
                }}
                className="mt-0.5 size-4 rounded accent-pine"
              />
              <span>
                <strong className="block text-xs font-semibold text-ink">Bağlantı ve QR ile paylaşılabilir</strong>
                <span className="text-xs text-[#4A534C]">Açık olduğunda bağlantıya sahip ziyaretçiler bu sayfayı görebilir ve dua edebilir.</span>
              </span>
            </label>

            <label className={`flex items-start gap-2.5 ${!isShared || !nextCoordinates ? 'opacity-55' : 'cursor-pointer'}`}>
              <input
                type="checkbox"
                disabled={!isShared || !nextCoordinates}
                checked={isShared && Boolean(nextCoordinates) && isDiscoverable}
                onChange={(e) => setIsDiscoverable(e.target.checked)}
                className="mt-0.5 size-4 rounded accent-pine"
              />
              <span>
                <strong className="block text-xs font-semibold text-ink">Yakındaki Hayırlarda göster</strong>
                <span className="text-xs text-[#4A534C]">
                  {nextCoordinates
                    ? 'Çevredeki ziyaretçiler Yakındaki Hayırlar sayfasında bu etkinliği görebilir.'
                    : 'Yakındaki Hayırlarda görünmesi için il seçerek konum bilgisi ekleyin.'}
                </span>
              </span>
            </label>
          </div>

          {locationFeedback && (
            <p
              role={locationFeedback.type === 'err' ? 'alert' : 'status'}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                locationFeedback.type === 'ok' ? 'bg-sage-card text-pine' : 'bg-red-50 text-red-800'
              }`}
            >
              {locationFeedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={savingLocation}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
          >
            {savingLocation ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
            Konum ve Paylaşımı Kaydet
          </button>
        </form>
      )}
    </div>
  );
}

export function CharityDetailPage({
  code,
  user,
}: {
  code: string;
  user: Profile | null | undefined;
}) {
  const [detail, setDetail] = useState<SharedCharityEventDetail | null>(null);
  const [prayers, setPrayers] = useState<PrayerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);

  const [copiedLink, setCopiedLink] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  usePageTitle(
    detail
      ? detail.target_label
        ? `${detail.kind_name} — ${detail.target_label}`
        : detail.kind_name
      : null,
  );

  // Recent contributions lists & counts
  const [prayerItems, setPrayerItems] = useState<CharityPrayerItem[]>([]);
  const [prayerTotal, setPrayerTotal] = useState<number>(0);
  const [prayerNextPage, setPrayerNextPage] = useState<number | null>(null);
  const [loadingMorePrayers, setLoadingMorePrayers] = useState(false);

  const [wishItems, setWishItems] = useState<CharityWellWishItem[]>([]);
  const [wishTotal, setWishTotal] = useState<number>(0);
  const [wishNextPage, setWishNextPage] = useState<number | null>(null);
  const [loadingMoreWishes, setLoadingMoreWishes] = useState(false);

  // Participation & Prayer form state
  const [selectedPrayerId, setSelectedPrayerId] = useState<number | null>(null);
  const [prayerDetail, setPrayerDetail] = useState<PrayerDetail | null>(null);
  const [prayerDetailLoading, setPrayerDetailLoading] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [submittingWish, setSubmittingWish] = useState(false);
  const [submittingPrayer, setSubmittingPrayer] = useState(false);
  const [wishSubmitted, setWishSubmitted] = useState(false);
  const [prayerSubmitted, setPrayerSubmitted] = useState(false);
  const [wishError, setWishError] = useState<string | null>(null);
  const [prayerError, setPrayerError] = useState<string | null>(null);

  const wishRequestIdRef = useRef<string>(generateRequestId());
  const prayerRequestIdRef = useRef<string>(generateRequestId());

  const loadCharityData = useCallback((signal?: AbortSignal) => {
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    setCoverFailed(false);

    Promise.all([
      fetchSharedCharityEvent(code, signal ?? new AbortController().signal),
      fetchPublicPrayers(signal ?? new AbortController().signal).catch(() => [] as PrayerOption[]),
    ]).then(
      ([eventData, prayerList]) => {
        if (signal?.aborted) return;
        setDetail(eventData);
        setPrayers(prayerList);
        setLoading(false);

        const messagePref = eventData.participation_message
          ?? (eventData.participation?.type === 'message' ? eventData.participation : null);
        const prayerPref = eventData.participation_prayer
          ?? (eventData.participation?.type === 'prayer' ? eventData.participation : null);

        setSelectedPrayerId(
          prayerPref
            ? prayerPref.prayer
            : eventData.visitor_prayer ?? prayerList[0]?.id ?? null,
        );

        if (eventData.status !== 'cancelled') {
          fetchCharityPrayers(code, 1, signal)
            .then((pageData) => {
              if (signal?.aborted) return;
              setPrayerItems(pageData.results);
              setPrayerTotal(pageData.count);
              setPrayerNextPage(pageData.next ? 2 : null);
            })
            .catch(() => undefined);

          if (messagePref || eventData.visitor_message) {
            fetchCharityWellWishes(code, 1, signal)
              .then((pageData) => {
                if (signal?.aborted) return;
                setWishItems(pageData.results);
                setWishTotal(pageData.count);
                setWishNextPage(pageData.next ? 2 : null);
              })
              .catch(() => undefined);
          }
        }
      },
      (error) => {
        if (signal?.aborted) return;
        if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
          setNotFound(true);
        } else {
          setLoadError('Hayır detayları şu anda yüklenemedi. Lütfen tekrar deneyin.');
        }
        setLoading(false);
      },
    );
  }, [code]);

  useEffect(() => {
    const controller = new AbortController();
    wishRequestIdRef.current = generateRequestId();
    prayerRequestIdRef.current = generateRequestId();
    loadCharityData(controller.signal);
    return () => controller.abort();
  }, [loadCharityData]);

  const activeMessageParticipation = detail?.participation_message
    ?? (detail?.participation?.type === 'message' ? detail.participation : null);
  const activePrayerParticipation = detail?.participation_prayer
    ?? (detail?.participation?.type === 'prayer' ? detail.participation : null);

  const ownerPreferredPrayerId = activePrayerParticipation
    ? activePrayerParticipation.prayer
    : detail?.visitor_prayer ?? null;

  const selectedPrayerOption = useMemo(() => {
    if (selectedPrayerId && activePrayerParticipation && activePrayerParticipation.prayer === selectedPrayerId) {
      return {
        id: activePrayerParticipation.prayer,
        slug: activePrayerParticipation.prayer_slug,
        title: activePrayerParticipation.text,
        reference: activePrayerParticipation.reference,
      };
    }
    return prayers.find((item) => item.id === selectedPrayerId) ?? prayers[0] ?? null;
  }, [selectedPrayerId, activePrayerParticipation, prayers]);

  useEffect(() => {
    if (!selectedPrayerOption) {
      setPrayerDetail(null);
      return;
    }

    if (activePrayerParticipation && activePrayerParticipation.prayer === selectedPrayerOption.id) {
      setPrayerDetail({
        id: activePrayerParticipation.prayer,
        slug: activePrayerParticipation.prayer_slug,
        title: activePrayerParticipation.text,
        reference: activePrayerParticipation.reference,
        arabic_text: activePrayerParticipation.arabic_text,
        turkish_meaning: activePrayerParticipation.turkish_meaning,
        turkish_text_type: activePrayerParticipation.turkish_text_type,
        audio_url: activePrayerParticipation.audio_url,
        audio_attribution: activePrayerParticipation.audio_attribution,
        verses: activePrayerParticipation.verses,
      });
      setPrayerDetailLoading(false);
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
  }, [selectedPrayerOption, activePrayerParticipation]);

  const shareUrl = useMemo(() => {
    const encoded = encodeURIComponent(detail?.code ?? code);
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/hayir/${encoded}`;
    }
    return `/hayir/${encoded}`;
  }, [detail?.code, code]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      notifySuccess('Hayır bağlantısı kopyalandı');
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      setCopiedLink(false);
    }
  }

  async function handleWellWish() {
    if (!detail || !activeMessageParticipation || submittingWish || wishSubmitted) return;
    setSubmittingWish(true);
    setWishError(null);
    try {
      const created = await submitCharityWellWish(detail.code, {
        message: activeMessageParticipation.message,
        request_id: wishRequestIdRef.current,
      });
      setWishSubmitted(true);
      setWishTotal((c) => c + 1);
      setWishItems((prev) => {
        if (prev.some((item) => item.id === created.id)) return prev;
        return [created, ...prev];
      });
      notifySuccess('İyi dileğiniz iletildi, Allah kabul etsin');
    } catch {
      setWishError('İyi dilek gönderilemedi. Lütfen tekrar deneyin.');
    } finally {
      setSubmittingWish(false);
    }
  }

  async function handlePrayerSubmit(event: FormEvent) {
    event.preventDefault();
    const targetPrayerId = selectedPrayerOption?.id;
    if (!detail || !targetPrayerId || submittingPrayer || prayerSubmitted) return;
    setSubmittingPrayer(true);
    setPrayerError(null);
    try {
      const created = await submitCharityPrayer(detail.code, {
        prayer: targetPrayerId,
        sender_name: senderName.trim(),
        request_id: prayerRequestIdRef.current,
      });
      setPrayerSubmitted(true);
      setPrayerTotal((c) => c + 1);
      setPrayerItems((prev) => {
        if (prev.some((item) => item.id === created.id)) return prev;
        return [
          {
            id: created.id,
            prayer: created.prayer,
            prayer_slug: selectedPrayerOption?.slug ?? '',
            sender_name: created.sender_name,
            created_at: created.created_at,
          },
          ...prev,
        ];
      });
      notifySuccess('Duanız kaydedildi, Allah kabul etsin');
    } catch {
      setPrayerError('Dua gönderilemedi. Lütfen tekrar deneyin.');
    } finally {
      setSubmittingPrayer(false);
    }
  }

  async function handleLoadMorePrayers() {
    if (!detail || !prayerNextPage || loadingMorePrayers) return;
    const pageToLoad = prayerNextPage;
    setLoadingMorePrayers(true);
    try {
      const pageData = await fetchCharityPrayers(detail.code, pageToLoad);
      setPrayerItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...pageData.results.filter((item) => !seen.has(item.id))];
      });
      setPrayerTotal(pageData.count);
      setPrayerNextPage(pageData.next ? pageToLoad + 1 : null);
    } finally {
      setLoadingMorePrayers(false);
    }
  }

  async function handleLoadMoreWishes() {
    if (!detail || !wishNextPage || loadingMoreWishes) return;
    const pageToLoad = wishNextPage;
    setLoadingMoreWishes(true);
    try {
      const pageData = await fetchCharityWellWishes(detail.code, pageToLoad);
      setWishItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...pageData.results.filter((item) => !seen.has(item.id))];
      });
      setWishTotal(pageData.count);
      setWishNextPage(pageData.next ? pageToLoad + 1 : null);
    } finally {
      setLoadingMoreWishes(false);
    }
  }

  if (loading) {
    return (
      <section className="mx-auto w-full max-w-[1200px] px-6 pt-6 pb-20 sm:px-10 lg:px-14">
        <div className="flex min-h-[340px] flex-col items-center justify-center rounded-[28px] border border-pine/15 bg-white p-10 text-center">
          <Loader2 className="size-8 animate-spin text-pine" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#4A534C]">Hayır sayfası yükleniyor…</p>
        </div>
      </section>
    );
  }

  if (notFound || loadError || !detail) {
    return (
      <section className="mx-auto w-full max-w-[920px] px-6 pt-6 pb-20 sm:px-10 lg:px-14">
        <a
          href="/hayir"
          className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Yakındaki Hayırlara Dön
        </a>

        <div className="mt-6 rounded-[28px] border border-pine/15 bg-white px-6 py-12 text-center shadow-[0_12px_36px_rgba(14,21,14,0.04)] sm:px-10">
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            {notFound ? 'Hayır sayfası bulunamadı veya paylaşıma kapalı' : 'Sayfa şu anda yüklenemedi'}
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#4A534C]">
            {notFound
              ? 'Bu hayır bağlantısı paylaşıma kapatılmış olabilir ya da yalnızca hayır sahibine açıktır.'
              : loadError}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href="/hayir"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-xs font-bold text-lime-brand hover:bg-[#00352C]"
            >
              Yakındaki Hayırları Gör
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
            {!user && (
              <a
                href={buildAuthHref('/giris', window.location.pathname)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-pine/25 bg-canvas px-6 py-2.5 font-display text-xs font-bold text-pine hover:bg-sage-card"
              >
                Giriş Yap
              </a>
            )}
          </div>
        </div>
      </section>
    );
  }

  const heroBadge = getHeroStatusBadge(detail);
  const fallbackPhoto = fallbackPhotoForKindName(detail.kind_name);
  const coverSrc = !coverFailed
    ? normalizePhotoUrl(detail.proof_url ?? detail.kind_photo_url) ?? fallbackPhoto
    : fallbackPhoto;
  const whenLabel = formatDateTime(detail.status === 'completed' ? detail.completed_at : detail.scheduled_for);
  const currentStatusIndex = STATUS_STEPS.indexOf(detail.status as (typeof STATUS_STEPS)[number]);
  const isOwner = Boolean(detail.can_configure_participation || detail.can_edit_location || detail.total_amount);

  return (
    <section className="mx-auto w-full max-w-[1200px] px-6 pt-3 pb-20 sm:px-10 lg:px-14">
      {/* Top navigation breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/hayir"
          className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pine"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Yakındaki Hayırlara Dön
        </a>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card"
          >
            <QrCode className="size-3.5" aria-hidden="true" />
            QR Kodu Göster
          </button>
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-white px-4 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card"
          >
            {copiedLink ? <Check className="size-3.5" aria-hidden="true" /> : <Share2 className="size-3.5" aria-hidden="true" />}
            {copiedLink ? 'Bağlantı Kopyalandı' : 'Paylaş'}
          </button>
        </div>
      </div>

      {/* Hero Summary Card */}
      <div className="mt-4 overflow-hidden rounded-[28px] border border-pine/15 bg-white shadow-[0_14px_40px_rgba(14,21,14,0.04)]">
        <div className="grid lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)]">
          <div className="relative aspect-[4/3] w-full bg-[#ECEEE6] lg:aspect-auto lg:min-h-[380px]">
            <img
              src={coverSrc}
              alt={detail.kind_name}
              onError={coverSrc === fallbackPhoto ? undefined : () => setCoverFailed(true)}
              className="size-full object-cover"
            />
            <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-xs font-bold shadow-sm ${heroBadge.className}`}>
                {heroBadge.pulse && <span className="size-2 animate-pulse rounded-full bg-pine" aria-hidden="true" />}
                {heroBadge.label}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 lg:p-9">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-sage-card px-3 py-1 font-display text-xs font-bold text-pine">
                  {purposeLabelMap[detail.purpose] ?? 'Hayır Etkinliği'}
                </span>
                <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-ink tabular-nums">
                  {detail.package_label || `${detail.quantity} ${detail.unit_label}`}
                </span>
              </div>

              <h1 className="mt-3 font-display text-3xl leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[34px]">
                {detail.kind_name}
              </h1>
              {detail.variant_name && (
                <p className="mt-1 font-display text-base font-semibold text-pine">{detail.variant_name}</p>
              )}

              {detail.target_label && (
                <div className="mt-4 flex flex-wrap items-center gap-2.5 rounded-2xl bg-canvas px-4 py-3">
                  <span className="text-xs font-semibold text-[#4A534C]">Niyet / İthaf:</span>
                  <span className="font-display text-sm font-bold text-pine">{detail.target_label}</span>
                  {detail.memorial_code && (
                    <a
                      href={`/anilar/${encodeURIComponent(detail.memorial_code)}`}
                      className="ml-auto inline-flex items-center gap-1 rounded-full bg-sage-card px-3 py-1 font-display text-xs font-bold text-pine transition-colors hover:bg-[#c8dac5]"
                    >
                      Anı Sayfasına Git
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-black/8 bg-canvas/70 p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-[#4A534C]">
                    <MapPin className="size-3.5 text-pine" aria-hidden="true" />
                    Konum
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {detail.address || 'Koordinasyon sonrası netleşecek'}
                  </dd>
                </div>

                <div className="rounded-2xl border border-black/8 bg-canvas/70 p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-[#4A534C]">
                    <Calendar className="size-3.5 text-pine" aria-hidden="true" />
                    {detail.status === 'completed' ? 'Gerçekleşme Zamanı' : 'Tarih & Saat'}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {whenLabel ?? 'Koordinasyon ile planlanacak'}
                  </dd>
                </div>

                {detail.donor_name && (
                  <div className="rounded-2xl border border-black/8 bg-canvas/70 p-3.5">
                    <dt className="flex items-center gap-1.5 text-xs font-semibold text-[#4A534C]">
                      <UserRound className="size-3.5 text-pine" aria-hidden="true" />
                      Hayır Sahibi
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-ink">{detail.donor_name}</dd>
                  </div>
                )}

                {detail.total_amount && (
                  <div className="rounded-2xl border border-pine/15 bg-sage-card/45 p-3.5">
                    <dt className="text-xs font-semibold text-pine">Talep Tutarı</dt>
                    <dd className="mt-1 font-display text-base font-bold text-pine tabular-nums">
                      {formatCharityAmount(detail.total_amount, detail.currency)}
                    </dd>
                  </div>
                )}
              </dl>

              {detail.intention_text && (
                <p className="mt-4 rounded-2xl bg-sage-card/40 px-4 py-3 text-sm leading-relaxed text-ink">
                  “{detail.intention_text}”
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-black/8 pt-5">
              {detail.map_url && (
                <a
                  href={detail.map_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-lime-brand px-5 py-2.5 font-display text-xs font-bold text-pine transition-colors hover:bg-[#d8f338]"
                >
                  <MapPin className="size-4" aria-hidden="true" />
                  Yol Tarifi Al
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}

              {detail.status !== 'cancelled' && (
                <a
                  href={prayers.length > 0 || detail.participation?.type === 'prayer' ? '#dua-oku' : '#dua'}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
                >
                  <BookOpen className="size-4" aria-hidden="true" />
                  Dua Oku &amp; Gönder
                </a>
              )}

              <a
                href="/hayir/olustur"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-pine/25 bg-white px-5 py-2.5 font-display text-xs font-semibold text-pine transition-colors hover:bg-sage-card/55"
              >
                Benzer Hayır Planla
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content + Sticky Prayer & Participation Column */}
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Status Tracker */}
          <section aria-labelledby="charity-status-heading" className="rounded-[26px] border border-pine/15 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="charity-status-heading" className="font-display text-lg font-bold text-ink">
                Hayır Süreci
              </h2>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${heroBadge.className}`}>
                {heroBadge.label}
              </span>
            </div>

            {detail.status === 'cancelled' ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3.5 text-sm text-red-900">
                <span>Bu hayır talebi iptal edilmiştir.</span>
                {isOwner && (
                  <a
                    href={supportWhatsAppUrl(`Merhaba, #${detail.code} kodlu hayır talebim hakkında bilgi almak istiyorum.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-display text-xs font-bold text-pine shadow-xs"
                  >
                    <MessageCircle className="size-3.5" aria-hidden="true" />
                    Destek
                  </a>
                )}
              </div>
            ) : (
              <ol className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {STATUS_STEPS.map((stepKey, idx) => {
                  const reached = currentStatusIndex >= idx;
                  const meta = statusLabelMap[stepKey];
                  return (
                    <li
                      key={stepKey}
                      className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-xs font-semibold ${
                        reached ? 'bg-sage-card text-pine' : 'bg-[#F3F5EE] text-[#6A746C]'
                      }`}
                    >
                      <span
                        className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          reached ? 'bg-pine text-lime-brand' : 'bg-white text-[#6A746C]'
                        }`}
                      >
                        {reached ? <Check className="size-3.5" aria-hidden="true" /> : idx + 1}
                      </span>
                      <span className="leading-tight">{meta.label}</span>
                    </li>
                  );
                })}
              </ol>
            )}

            {detail.awaiting_confirmation && (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-[#FFF8E5] px-3.5 py-2.5 text-xs font-medium text-[#6B4E00]">
                <Clock className="size-4 shrink-0" aria-hidden="true" />
                Planlanan saat geçti; uygulama görselleri ve teslim doğrulaması ekleniyor.
              </p>
            )}
          </section>

          {/* Realization Proof Gallery */}
          {(detail.proof_photos.length > 0 || detail.proof_note) && (
            <section aria-labelledby="charity-proof-heading" className="rounded-[26px] border border-pine/15 bg-white p-6">
              <div className="flex items-center gap-2">
                <ImageIcon className="size-5 text-pine" aria-hidden="true" />
                <h2 id="charity-proof-heading" className="font-display text-lg font-bold text-ink">
                  Gerçekleşme Kanıtı
                </h2>
              </div>

              {detail.proof_note && (
                <p className="mt-3 rounded-2xl bg-sage-card/45 p-4 text-sm leading-relaxed text-pine">
                  {detail.proof_note}
                </p>
              )}

              {detail.proof_photos.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {detail.proof_photos.map((photo) => {
                    const src = normalizePhotoUrl(photo.url);
                    if (!src) return null;
                    return (
                      <a
                        key={photo.id}
                        href={src}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative block aspect-[4/3] overflow-hidden rounded-2xl border border-black/10 bg-[#ECEEE6]"
                      >
                        <img
                          src={src}
                          alt={photo.caption || `${detail.kind_name} gerçekleşme fotoğrafı`}
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      </a>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Owner Management Accordion */}
          {(detail.can_configure_participation || detail.can_edit_location) && (
            <section aria-labelledby="owner-settings-heading" className="rounded-[26px] border border-pine/25 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Settings2 className="size-5 text-pine" aria-hidden="true" />
                  <div>
                    <h2 id="owner-settings-heading" className="font-display text-lg font-bold text-ink">
                      Hayır Ayarları
                    </h2>
                    <p className="text-xs text-[#4A534C]">
                      Paylaşım görünürlüğünü, adresi ve ziyaretçilere gösterilecek duayı yönetin.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-expanded={settingsOpen}
                  onClick={() => setSettingsOpen((v) => !v)}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-pine/25 bg-canvas px-4 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-sage-card"
                >
                  {settingsOpen ? 'Paneli Gizle' : 'Ayarları Düzenle'}
                </button>
              </div>

              {settingsOpen && (
                <div className="mt-5 border-t border-black/8 pt-5">
                  <OwnerSettingsPanel
                    detail={detail}
                    prayers={prayers}
                    onUpdated={() => loadCharityData()}
                  />
                </div>
              )}
            </section>
          )}

          {/* Recent Prayers & Well Wishes */}
          {detail.status !== 'cancelled' && (
            <section aria-labelledby="charity-activity-heading" className="rounded-[26px] border border-pine/15 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="size-5 text-pine" aria-hidden="true" />
                  <h2 id="charity-activity-heading" className="font-display text-lg font-bold text-ink">
                    Dualar &amp; Katılımlar
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-sage-card px-3 py-1 text-xs font-bold text-pine tabular-nums">
                    {prayerTotal} dua
                  </span>
                  {(wishTotal > 0 || detail.participation?.type === 'message') && (
                    <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-ink tabular-nums">
                      {wishTotal} iyi dilek
                    </span>
                  )}
                </div>
              </div>

              {wishItems.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-xs font-bold tracking-wide text-[#4A534C] uppercase">Son İyi Dilekler</h3>
                  <ul className="mt-2.5 space-y-2">
                    {wishItems.map((wish) => (
                      <li
                        key={wish.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-canvas px-4 py-3 text-sm"
                      >
                        <span className="font-medium text-ink">“{wish.text}”</span>
                        <span className="text-xs text-[#4A534C]">{formatEntryDate(wish.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                  {wishNextPage && (
                    <button
                      type="button"
                      disabled={loadingMoreWishes}
                      onClick={() => void handleLoadMoreWishes()}
                      className="mt-3 cursor-pointer text-xs font-bold text-pine underline-offset-4 hover:underline"
                    >
                      {loadingMoreWishes ? 'Yükleniyor…' : 'Daha fazla iyi dilek göster'}
                    </button>
                  )}
                </div>
              )}

              <div className={wishItems.length > 0 ? 'mt-6 border-t border-black/8 pt-5' : 'mt-4'}>
                <h3 className="text-xs font-bold tracking-wide text-[#4A534C] uppercase">Okunan Dualar</h3>
                {prayerItems.length === 0 ? (
                  <p className="mt-3 rounded-2xl bg-canvas p-4 text-sm text-[#4A534C]">
                    Henüz kayıtlı dua gönderilmedi. İlk duayı sağdaki bölümden gönderebilirsiniz.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2.5">
                    {prayerItems.map((item) => {
                      const prayerMeta = prayers.find((p) => p.id === item.prayer || p.slug === item.prayer_slug);
                      return (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-canvas px-4 py-3 text-sm"
                        >
                          <div>
                            <p className="font-semibold text-ink">
                              {item.sender_name || 'Gönüllü ziyaretçi'}
                            </p>
                            <p className="text-xs font-medium text-pine">
                              {prayerMeta ? prayerMeta.title : 'Dua / Sure okundu'}
                            </p>
                          </div>
                          <span className="text-xs text-[#4A534C]">{formatEntryDate(item.created_at)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {prayerNextPage && (
                  <button
                    type="button"
                    disabled={loadingMorePrayers}
                    onClick={() => void handleLoadMorePrayers()}
                    className="mt-3 cursor-pointer text-xs font-bold text-pine underline-offset-4 hover:underline"
                  >
                    {loadingMorePrayers ? 'Yükleniyor…' : 'Daha fazla dua göster'}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right Sticky Column: Well-Wish + Always-Visible Continuous Prayer Reader */}
        {detail.status !== 'cancelled' && (Boolean(activeMessageParticipation) || prayers.length > 0 || Boolean(activePrayerParticipation)) && (
          <aside id="dua" aria-label="Dua ve katılım alanı" className="space-y-5 lg:sticky lg:top-24">
            {activeMessageParticipation && (
              <div className="rounded-[24px] border border-pine/15 bg-sage-card/45 p-5 shadow-[0_8px_28px_rgba(14,21,14,0.03)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Heart className="size-4 text-pine" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-ink">
                      İyi Dilek İlet
                    </h2>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-pine tabular-nums">
                    {wishTotal} iyi dilek
                  </span>
                </div>

                <p className="mt-3 rounded-2xl bg-white px-4 py-3 text-sm font-medium text-ink">
                  “{activeMessageParticipation.text}”
                </p>

                {wishError && (
                  <p role="alert" className="mt-2.5 text-xs font-medium text-red-700">{wishError}</p>
                )}

                {wishSubmitted ? (
                  <p className="mt-3.5 inline-flex items-center gap-1.5 text-sm font-semibold text-pine">
                    <Check className="size-4" aria-hidden="true" />
                    İyi dileğiniz hayır sahibine iletildi.
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={submittingWish}
                    onClick={() => void handleWellWish()}
                    className="mt-3.5 inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-5 py-2 font-display text-xs font-bold text-pine shadow-2xs transition-colors hover:bg-sage-card disabled:opacity-60"
                  >
                    {submittingWish ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Heart className="size-4" aria-hidden="true" />}
                    İyi Dilek Gönder
                  </button>
                )}
              </div>
            )}

            {(prayers.length > 0 || Boolean(activePrayerParticipation)) && (
              <div id="dua-oku" className="rounded-[26px] border border-pine/20 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.05)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="size-5 text-pine" aria-hidden="true" />
                    <h2 id="charity-prayer-heading" className="font-display text-lg font-bold text-ink">
                      Dua Oku &amp; Gönder
                    </h2>
                  </div>
                  <span className="rounded-full bg-sage-card px-3 py-1 text-xs font-bold text-pine tabular-nums">
                    {prayerTotal} dua
                  </span>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[#4A534C]">
                  Dilediğiniz sure veya duayı okuyup dinleyerek hayra ortak olabilirsiniz.
                </p>

                <form onSubmit={handlePrayerSubmit} className="mt-4 space-y-3.5">
                  {prayers.length > 0 && (
                    <div>
                      <label htmlFor="detail-prayer-select" className="mb-1.5 block text-xs font-semibold text-ink">
                        Okunacak Dua
                        {ownerPreferredPrayerId && selectedPrayerOption?.id === ownerPreferredPrayerId && (
                          <span className="ml-2 rounded-full bg-sage-card px-2 py-0.5 text-[11px] font-semibold text-pine">
                            Hayır Sahibinin Seçimi
                          </span>
                        )}
                      </label>
                      <FormSelect
                        id="detail-prayer-select"
                        ariaLabel="Okunacak dua seçimi"
                        value={selectedPrayerOption ? String(selectedPrayerOption.id) : ''}
                        placeholder="Dua seçin..."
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
                  )}

                  {prayerDetailLoading ? (
                    <div className="rounded-2xl bg-canvas p-4 text-xs text-[#4A534C]">
                      Dua metni yükleniyor…
                    </div>
                  ) : prayerDetail ? (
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
                  ) : selectedPrayerOption && (
                    <div className="rounded-2xl bg-canvas p-4">
                      <p className="font-display text-sm font-bold text-pine">
                        {selectedPrayerOption.title}
                      </p>
                      {selectedPrayerOption.reference && (
                        <p className="mt-0.5 text-xs text-[#4A534C]">
                          {selectedPrayerOption.reference}
                        </p>
                      )}
                    </div>
                  )}

                  {!prayerSubmitted && (
                    <div>
                      <label htmlFor="detail-prayer-sender-name" className="mb-1 block text-xs font-semibold text-ink">
                        Adınız <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                      </label>
                      <input
                        id="detail-prayer-sender-name"
                        type="text"
                        maxLength={80}
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="Örn. Fatma Hanım"
                        className={getFieldControlClass()}
                      />
                    </div>
                  )}

                  {prayerError && (
                    <p role="alert" className="text-xs font-medium text-red-700">{prayerError}</p>
                  )}

                  {prayerSubmitted ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-sage-card/55 px-4 py-3">
                      <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-pine">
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
                          className="cursor-pointer text-xs font-bold text-pine underline-offset-4 hover:underline"
                        >
                          Başka Dua Gönder
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="submit"
                      disabled={submittingPrayer || !selectedPrayerOption}
                      className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-pine px-5 py-2.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C] disabled:opacity-60"
                    >
                      {submittingPrayer ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
                      Duayı Okudum / Gönder
                    </button>
                  )}
                </form>
              </div>
            )}
          </aside>
        )}
      </div>

      {qrOpen && (
        <QrCodeModal
          code={detail.code}
          title={`${detail.kind_name}${detail.target_label ? ` · ${detail.target_label}` : ''}`}
          shareUrl={shareUrl}
          onClose={() => setQrOpen(false)}
        />
      )}
    </section>
  );
}
