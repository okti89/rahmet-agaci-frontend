import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Copy,
  HeartHandshake,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import asure from '../assets/ikramlar/asure.webp';
import helva from '../assets/ikramlar/helva.webp';
import lokma from '../assets/ikramlar/lokma.webp';
import pide from '../assets/ikramlar/pide.webp';
import pilav from '../assets/ikramlar/pilav.webp';
import { buildAuthHref, getCurrentReturnPath, type Profile } from '../lib/auth';
import { supportWhatsAppUrl } from '../lib/contact';
import {
  VISITOR_MESSAGE_OPTIONS,
  composeAddressWithRegion,
  createCharityEvent,
  fetchCharityKinds,
  fetchCharityOccasions,
  fetchOwnedMemorials,
  fetchPublicPrayers,
  formatCharityAmount,
  getPackagesForCharitySelection,
  getStartingPriceForCharityKind,
  parseCharityApiErrors,
  type CharityEventCreatePayload,
  type CharityKind,
  type CharityOccasion,
  type CharityPackage,
  type CharityPurpose,
  type CharityVariant,
  type CreatedCharityEvent,
  type OwnedMemorialOption,
  type PrayerOption,
  type VisitorMessageCode,
  type WishType,
} from '../lib/charity';
import {
  formatTurkishPhone,
  isValidTurkishPhone,
  normalizeTurkishPhoneForSubmit,
} from '../lib/phone';
import { TURKEY_CITIES } from '../lib/turkey-locations';
import { TURKEY_TIME_ZONE, combineTurkeyDateTimeToIso } from '../lib/turkey-time';
import { notifySuccess } from '../lib/toast';
import { DatePicker, TimePicker } from './ui/date-time-picker';
import { getFieldControlClass } from './ui/field';
import { PhoneInput } from './ui/phone-input';
import { FormSelect } from './ui/select';

const kindFallbackPhotos: Record<string, string> = {
  lokma,
  pilav,
  asure,
  pide,
  helva,
};

const wishQuickPresets = [
  'Sağlık ve şifa niyetiyle',
  'Hayırlı bir başlangıç için',
  'Şükür ve bereket niyetiyle',
  'Ailemizin huzuru için',
];

const purposeCards: { value: CharityPurpose; title: string; subtitle: string }[] = [
  {
    value: 'memorial',
    title: 'Vefat Eden Yakın',
    subtitle: 'Bir büyüğünüz veya yakınınızın ruhuna',
  },
  {
    value: 'occasion',
    title: 'Özel Gün & Vefa',
    subtitle: 'Kandil, bayram veya vefa gününe',
  },
  {
    value: 'wish',
    title: 'Dua & Şükür',
    subtitle: 'Dilek, şifa veya şükür niyetine',
  },
];

const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TURKEY_TIME_ZONE,
});

const dateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TURKEY_TIME_ZONE,
});

const statusLabels: Record<string, string> = {
  pending: 'Talep alındı',
  confirmed: 'Onaylandı',
  preparing: 'Hazırlanıyor',
  distributed: 'Dağıtımda',
  completed: 'Tamamlandı',
  cancelled: 'İptal edildi',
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

function resolveKindFallback(slug: string) {
  const matched = Object.entries(kindFallbackPhotos).find(([key]) => slug.includes(key));
  return matched ? matched[1] : lokma;
}

function formatDateLabel(raw: string | null, withTime = false) {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return (withTime ? dateTimeFormatter : dateFormatter).format(parsed);
}

function clampQuantity(value: number, kind: CharityKind | null) {
  if (!kind) return Math.max(1, value);
  const min = Math.max(1, kind.min_quantity || 1);
  const max = kind.max_quantity ?? 10000;
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

const plannerDraftStorageKey = 'rahmet_charity_planner_draft_v1';
const plannerDraftTtlMs = 30 * 60 * 1000;

interface CharityPlannerDraft {
  savedAt: number;
  urlKey: string;
  purpose: CharityPurpose;
  memorialInputMode: 'saved' | 'manual';
  selectedMemorialCode: string;
  dedicatedToName: string;
  selectedOccasionId: number | null;
  wishType: Exclude<WishType, ''>;
  intentionText: string;
  selectedKindId: number | null;
  selectedVariantId: number | null;
  selectedPackageId: number | null;
  customQuantity: number;
  selectedCitySlug: string;
  selectedDistrictSlug: string;
  address: string;
  scheduledDate?: string;
  scheduledTime?: string;
  scheduledFor?: string;
  contactPhone: string;
  donorDisplayName: string;
  donorNameTouched: boolean;
  showDonorName: boolean;
  isShared: boolean;
  isDiscoverable: boolean;
  visitorMessage: Exclude<VisitorMessageCode, ''>;
  visitorPrayerId: number | null;
}

function getPlannerUrlKey() {
  if (typeof window === 'undefined') return '/hayir/olustur';
  return `${window.location.pathname}${window.location.search}`;
}

function readPlannerDraft(expectedUrlKey: string): CharityPlannerDraft | null {
  try {
    const raw = window.sessionStorage.getItem(plannerDraftStorageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CharityPlannerDraft | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.urlKey !== expectedUrlKey || Date.now() - parsed.savedAt > plannerDraftTtlMs) {
      window.sessionStorage.removeItem(plannerDraftStorageKey);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writePlannerDraft(draft: CharityPlannerDraft) {
  try {
    window.sessionStorage.setItem(plannerDraftStorageKey, JSON.stringify(draft));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function clearPlannerDraft() {
  try {
    window.sessionStorage.removeItem(plannerDraftStorageKey);
  } catch {
    // Ignore storage errors.
  }
}

function KindThumb({ kind, active }: { kind: CharityKind; active: boolean }) {
  const [failed, setFailed] = useState(false);
  const fallback = resolveKindFallback(kind.slug);
  const apiPhoto = normalizePhotoUrl(kind.photo_url);
  const src = !failed && apiPhoto ? apiPhoto : fallback;

  return (
    <div className={`aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#ECEEE6] ${active ? 'ring-2 ring-lime-brand/80' : ''}`}>
      <img
        src={src}
        alt=""
        decoding="async"
        onError={src === fallback ? undefined : () => setFailed(true)}
        className="size-full object-cover"
      />
    </div>
  );
}

function SectionHeading({ step, title, subtitle }: { step: string; title: string; subtitle: string }) {
  return (
    <div className="mb-5 flex items-start gap-3.5">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-sage-card font-display text-sm font-bold text-pine">
        {step}
      </span>
      <div>
        <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-ink sm:text-[21px]">{title}</h2>
        <p className="mt-0.5 text-sm leading-relaxed text-[#4A534C]">{subtitle}</p>
      </div>
    </div>
  );
}

function ToggleSwitch({
  id,
  checked,
  disabled,
  label,
  hint,
  onChange,
}: {
  id: string;
  checked: boolean;
  disabled?: boolean;
  label: string;
  hint?: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className={`flex items-start justify-between gap-4 rounded-2xl border border-black/10 bg-canvas/65 p-4 ${disabled ? 'opacity-60' : ''}`}>
      <div>
        <label htmlFor={id} className="block cursor-pointer text-sm font-semibold text-ink">
          {label}
        </label>
        {hint && <p className="mt-1 text-xs leading-relaxed text-[#4A534C]">{hint}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine disabled:cursor-not-allowed ${
          checked ? 'bg-pine' : 'bg-black/20'
        }`}
      >
        <span
          className={`inline-block size-4 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function CharityPlannerPage({ user }: { user: Profile | null | undefined }) {
  // Remote catalog data
  const [kinds, setKinds] = useState<CharityKind[]>([]);
  const [occasions, setOccasions] = useState<CharityOccasion[]>([]);
  const [prayers, setPrayers] = useState<PrayerOption[]>([]);
  const [ownedMemorials, setOwnedMemorials] = useState<OwnedMemorialOption[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Purpose & dedication state
  const [purpose, setPurpose] = useState<CharityPurpose>('memorial');
  const [memorialInputMode, setMemorialInputMode] = useState<'saved' | 'manual'>('manual');
  const [selectedMemorialCode, setSelectedMemorialCode] = useState('');
  const [dedicatedToName, setDedicatedToName] = useState('');
  const [selectedOccasionId, setSelectedOccasionId] = useState<number | null>(null);
  const [closedOccasionNotice, setClosedOccasionNotice] = useState<string | null>(null);
  const [wishType, setWishType] = useState<Exclude<WishType, ''>>('hope');
  const [intentionText, setIntentionText] = useState('');

  // Kind / Variant / Package / Quantity state
  const [selectedKindId, setSelectedKindId] = useState<number | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [customQuantity, setCustomQuantity] = useState<number>(100);

  // Location / Timing / Donor / Sharing / Visitor state
  const [selectedCitySlug, setSelectedCitySlug] = useState('');
  const [selectedDistrictSlug, setSelectedDistrictSlug] = useState('');
  const [address, setAddress] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactPhoneTouched, setContactPhoneTouched] = useState(false);
  const [donorDisplayName, setDonorDisplayName] = useState('');
  const [donorNameTouched, setDonorNameTouched] = useState(false);
  const [showDonorName, setShowDonorName] = useState(true);
  const [isShared, setIsShared] = useState(true);
  const [isDiscoverable, setIsDiscoverable] = useState(true);
  const [visitorMessage, setVisitorMessage] = useState<Exclude<VisitorMessageCode, ''>>('charity_accepted');
  const [visitorPrayerId, setVisitorPrayerId] = useState<number | null>(null);

  // Submission & validation state
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [createdEvent, setCreatedEvent] = useState<CreatedCharityEvent | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const hydratedQueryRef = useRef(false);
  const hydratedAniRef = useRef(false);
  const draftReadyRef = useRef(false);
  const requestIdRef = useRef<string>(generateRequestId());

  function buildDraftSnapshot(): CharityPlannerDraft {
    return {
      savedAt: Date.now(),
      urlKey: getPlannerUrlKey(),
      purpose,
      memorialInputMode,
      selectedMemorialCode,
      dedicatedToName,
      selectedOccasionId,
      wishType,
      intentionText,
      selectedKindId,
      selectedVariantId,
      selectedPackageId,
      customQuantity,
      selectedCitySlug,
      selectedDistrictSlug,
      address,
      scheduledDate,
      scheduledTime,
      contactPhone,
      donorDisplayName,
      donorNameTouched,
      showDonorName,
      isShared,
      isDiscoverable,
      visitorMessage,
      visitorPrayerId,
    };
  }

  useEffect(() => {
    if (!draftReadyRef.current || createdEvent) return;
    writePlannerDraft(buildDraftSnapshot());
  });

  function markFormEdited() {
    requestIdRef.current = generateRequestId();
    if (formError) setFormError(null);
  }

  function clearFieldError(name: string) {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  // Prefill donor display name & phone from profile when available
  useEffect(() => {
    if (!user) return;
    if (!donorNameTouched) {
      const fullName = `${user.first_name} ${user.last_name}`.trim();
      if (fullName) setDonorDisplayName(fullName);
    }
    if (!contactPhoneTouched && user.phone_number) {
      const formatted = formatTurkishPhone(user.phone_number);
      if (formatted) setContactPhone(formatted);
    }
  }, [user, donorNameTouched, contactPhoneTouched]);

  // Load public catalog data (kinds, occasions, prayers)
  useEffect(() => {
    const controller = new AbortController();
    setCatalogLoading(true);
    setCatalogError(null);

    Promise.all([
      fetchCharityKinds(controller.signal),
      fetchCharityOccasions(controller.signal).catch(() => [] as CharityOccasion[]),
      fetchPublicPrayers(controller.signal).catch(() => [] as PrayerOption[]),
    ]).then(
      ([loadedKinds, loadedOccasions, loadedPrayers]) => {
        if (controller.signal.aborted) return;
        setKinds(loadedKinds);
        setOccasions(loadedOccasions);
        setPrayers(loadedPrayers);
        if (loadedPrayers.length > 0) {
          setVisitorPrayerId((current) => current ?? loadedPrayers[0].id);
        }

        // Hydrate selections once from URL search params or defaults
        if (!hydratedQueryRef.current) {
          hydratedQueryRef.current = true;
          const params = new URLSearchParams(window.location.search);
          const ikramParam = params.get('ikram');
          const paketParam = Number(params.get('paket'));
          const vesileParam = params.get('vesile');
          const aniParam = params.get('ani');

          const initialKind =
            (ikramParam ? loadedKinds.find((item) => item.slug === ikramParam) : undefined)
            ?? loadedKinds[0]
            ?? null;

          if (initialKind) {
            setSelectedKindId(initialKind.id);

            let matchedVariant: CharityVariant | null = initialKind.variants[0] ?? null;
            let matchedPackage: CharityPackage | null = null;

            if (Number.isInteger(paketParam) && paketParam > 0) {
              const directPackage = initialKind.packages.find((pkg) => pkg.id === paketParam);
              if (directPackage) {
                matchedVariant =
                  initialKind.variants.find((variant) =>
                    getPackagesForCharitySelection(initialKind, variant).some((pkg) => pkg.id === directPackage.id),
                  ) ?? initialKind.variants[0] ?? null;
                const scopePackages = getPackagesForCharitySelection(initialKind, matchedVariant);
                matchedPackage =
                  scopePackages.find((pkg) => pkg.id === directPackage.id)
                  ?? scopePackages.find((pkg) => pkg.quantity === directPackage.quantity)
                  ?? scopePackages[0]
                  ?? null;
              } else {
                for (const variant of initialKind.variants) {
                  const found = variant.packages.find((pkg) => pkg.id === paketParam);
                  if (found) {
                    matchedVariant = variant;
                    matchedPackage = found;
                    break;
                  }
                }
              }
            }

            if (!matchedPackage) {
              const scopePackages = getPackagesForCharitySelection(initialKind, matchedVariant);
              matchedPackage = scopePackages[0] ?? null;
            }

            setSelectedVariantId(matchedVariant ? matchedVariant.id : null);
            setSelectedPackageId(matchedPackage ? matchedPackage.id : null);
            setCustomQuantity(
              matchedPackage
                ? clampQuantity(matchedPackage.quantity, initialKind)
                : clampQuantity(initialKind.min_quantity, initialKind),
            );
          }

          if (vesileParam) {
            setPurpose('occasion');
            const matchedOccasion = loadedOccasions.find((item) => item.slug === vesileParam);
            if (matchedOccasion) {
              if (matchedOccasion.is_open_for_orders) {
                setSelectedOccasionId(matchedOccasion.id);
              } else {
                setClosedOccasionNotice(`"${matchedOccasion.title}" şu anda siparişe kapalı görünüyor; açık olan bir vesile seçebilirsiniz.`);
              }
            }
          } else {
            const firstOpenOccasion = loadedOccasions.find((item) => item.is_open_for_orders);
            if (firstOpenOccasion) setSelectedOccasionId(firstOpenOccasion.id);
            if (aniParam) setPurpose('memorial');
          }

          const draft = readPlannerDraft(getPlannerUrlKey());
          if (draft) {
            setPurpose(draft.purpose);
            setMemorialInputMode(draft.memorialInputMode);
            setSelectedMemorialCode(draft.selectedMemorialCode);
            setDedicatedToName(draft.dedicatedToName);
            setWishType(draft.wishType);
            setIntentionText(draft.intentionText);

            const draftOccasion = draft.selectedOccasionId
              ? loadedOccasions.find((item) => item.id === draft.selectedOccasionId && item.is_open_for_orders)
              : undefined;
            if (draftOccasion) setSelectedOccasionId(draftOccasion.id);

            const draftKind = draft.selectedKindId
              ? loadedKinds.find((item) => item.id === draft.selectedKindId)
              : undefined;
            if (draftKind) {
              setSelectedKindId(draftKind.id);
              const draftVariant = draft.selectedVariantId
                ? draftKind.variants.find((variant) => variant.id === draft.selectedVariantId) ?? null
                : null;
              const effectiveDraftVariant = draftVariant ?? draftKind.variants[0] ?? null;
              setSelectedVariantId(effectiveDraftVariant ? effectiveDraftVariant.id : null);

              const scopePackages = getPackagesForCharitySelection(draftKind, effectiveDraftVariant);
              const draftPackage = draft.selectedPackageId !== null
                ? scopePackages.find((pkg) => pkg.id === draft.selectedPackageId) ?? null
                : null;
              setSelectedPackageId(draftPackage ? draftPackage.id : null);
              setCustomQuantity(clampQuantity(draft.customQuantity, draftKind));
            }

            setSelectedCitySlug(draft.selectedCitySlug);
            setSelectedDistrictSlug(draft.selectedDistrictSlug);
            setAddress(draft.address);
            if (draft.scheduledDate !== undefined || draft.scheduledTime !== undefined) {
              setScheduledDate(draft.scheduledDate ?? '');
              setScheduledTime(draft.scheduledTime ?? '');
            } else if (draft.scheduledFor) {
              const [dPart = '', tPart = ''] = draft.scheduledFor.split('T');
              setScheduledDate(dPart);
              setScheduledTime(tPart.slice(0, 5));
            }
            if (draft.contactPhone) {
              setContactPhone(formatTurkishPhone(draft.contactPhone));
              setContactPhoneTouched(true);
            }
            if (draft.donorNameTouched || draft.donorDisplayName) {
              setDonorDisplayName(draft.donorDisplayName);
              setDonorNameTouched(draft.donorNameTouched);
            }
            setShowDonorName(draft.showDonorName);
            setIsShared(draft.isShared);
            if (typeof draft.isDiscoverable === 'boolean') {
              setIsDiscoverable(draft.selectedCitySlug ? draft.isDiscoverable : true);
            }
            if (draft.visitorMessage) setVisitorMessage(draft.visitorMessage);
            if (
              draft.visitorPrayerId
              && loadedPrayers.some((prayer) => prayer.id === draft.visitorPrayerId)
            ) {
              setVisitorPrayerId(draft.visitorPrayerId);
            }
          }

          draftReadyRef.current = true;
        }

        setCatalogLoading(false);
      },
      () => {
        if (controller.signal.aborted) return;
        setCatalogError('İkram ve özel gün kataloğu şu anda yüklenemedi. Lütfen bağlantınızı kontrol edip yeniden deneyin.');
        setCatalogLoading(false);
      },
    );

    return () => controller.abort();
  }, [reloadNonce]);

  // Load signed-in user's memorials when authenticated
  useEffect(() => {
    if (!user) {
      setOwnedMemorials([]);
      setSelectedMemorialCode('');
      setMemorialInputMode('manual');
      return;
    }

    const controller = new AbortController();
    fetchOwnedMemorials(controller.signal).then(
      (items) => {
        if (controller.signal.aborted) return;
        setOwnedMemorials(items);
        if (!hydratedAniRef.current) {
          hydratedAniRef.current = true;
          const aniParam = new URLSearchParams(window.location.search).get('ani');
          if (aniParam && items.some((memorial) => memorial.code === aniParam)) {
            setPurpose('memorial');
            setMemorialInputMode('saved');
            setSelectedMemorialCode(aniParam);
          }
        }
      },
      () => {
        if (!controller.signal.aborted) setOwnedMemorials([]);
      },
    );

    return () => controller.abort();
  }, [user]);

  // Derived active selections
  const activeKind = useMemo(
    () => kinds.find((item) => item.id === selectedKindId) ?? kinds[0] ?? null,
    [kinds, selectedKindId],
  );

  const activeVariant = useMemo(() => {
    if (!activeKind || activeKind.variants.length === 0) return null;
    return activeKind.variants.find((variant) => variant.id === selectedVariantId) ?? activeKind.variants[0];
  }, [activeKind, selectedVariantId]);

  const availablePackages = useMemo(
    () => getPackagesForCharitySelection(activeKind, activeVariant),
    [activeKind, activeVariant],
  );

  const activePackage = useMemo(
    () => availablePackages.find((pkg) => pkg.id === selectedPackageId) ?? null,
    [availablePackages, selectedPackageId],
  );

  const activeOccasion = useMemo(
    () => occasions.find((item) => item.id === selectedOccasionId) ?? null,
    [occasions, selectedOccasionId],
  );

  const activeMemorial = useMemo(
    () => ownedMemorials.find((item) => item.code === selectedMemorialCode) ?? null,
    [ownedMemorials, selectedMemorialCode],
  );

  const selectedCity = useMemo(
    () => TURKEY_CITIES.find((city) => city.name === selectedCitySlug) ?? null,
    [selectedCitySlug],
  );

  const selectedDistrict = useMemo(
    () => selectedCity?.districts.find((district) => district.name === selectedDistrictSlug) ?? null,
    [selectedCity, selectedDistrictSlug],
  );

  const coordinates = useMemo(() => {
    if (selectedDistrict) {
      return {
        latitude: selectedDistrict.latitude.toFixed(6),
        longitude: selectedDistrict.longitude.toFixed(6),
        label: `${selectedDistrict.name}, ${selectedCity?.name ?? ''}`,
      };
    }
    if (selectedCity) {
      return {
        latitude: selectedCity.latitude.toFixed(6),
        longitude: selectedCity.longitude.toFixed(6),
        label: selectedCity.name,
      };
    }
    return null;
  }, [selectedCity, selectedDistrict]);

  const scheduledForIso = useMemo(
    () => (scheduledDate ? combineTurkeyDateTimeToIso(scheduledDate, scheduledTime || '13:00') : null),
    [scheduledDate, scheduledTime],
  );

  const canDiscover = isShared && Boolean(coordinates);
  const effectiveDiscoverable = canDiscover && isDiscoverable;

  const visibilitySummary = useMemo(() => {
    const displayName = donorDisplayName.trim();
    if (!isShared) {
      return {
        eventAudience: 'Yalnızca siz (hesabınızda özel kayıt)',
        nameVisibility: 'Yalnızca hesabınızda görünür',
        addressVisibility: 'Yalnızca siz ve organizasyon ekibi görür',
        compactSummary: 'Yalnızca siz (özel)',
      };
    }

    const eventAudience = effectiveDiscoverable
      ? `Herkese açık — Yakındaki Hayırlar (${coordinates?.label}) + paylaşım bağlantısı`
      : 'Yalnızca bağlantıyı veya QR kodu paylaştığınız kişiler';

    const nameVisibility = showDonorName
      ? (displayName ? `“${displayName}” olarak hayır sayfasında görünür` : 'Hayır sahibi adınız sayfada görünür')
      : 'Gizli tutulur (hayır sayfasında isim gösterilmez)';

    const addressVisibility = effectiveDiscoverable
      ? 'Planlama onaylandıktan sonra herkese açık sayfada ve harita bağlantısında görünür (talep aşamasında gizli)'
      : 'Planlama onaylandıktan sonra yalnızca bağlantıya sahip kişilere görünür (talep aşamasında gizli)';

    const compactSummary = effectiveDiscoverable
      ? (showDonorName ? 'Herkese açık · Ad görünür' : 'Herkese açık · Ad gizli')
      : (showDonorName ? 'Bağlantı ile · Ad görünür' : 'Bağlantı ile · Ad gizli');

    return {
      eventAudience,
      nameVisibility,
      addressVisibility,
      compactSummary,
    };
  }, [isShared, effectiveDiscoverable, coordinates, showDonorName, donorDisplayName]);

  const effectiveQuantity = activePackage
    ? activePackage.quantity
    : clampQuantity(customQuantity, activeKind);

  const computedTotal = useMemo(() => {
    if (!activeKind) return 0;
    if (activePackage) return Number(activePackage.price);
    return Number(activeKind.base_price) * effectiveQuantity;
  }, [activeKind, activePackage, effectiveQuantity]);

  const minQuantity = activeKind?.min_quantity ?? 1;
  const maxQuantity = activeKind?.max_quantity ?? 10000;

  // Handlers
  function handleSelectKind(kind: CharityKind) {
    markFormEdited();
    clearFieldError('kind');
    setSelectedKindId(kind.id);
    const firstVariant = kind.variants[0] ?? null;
    setSelectedVariantId(firstVariant ? firstVariant.id : null);
    const firstPackages = getPackagesForCharitySelection(kind, firstVariant);
    const firstPkg = firstPackages[0] ?? null;
    setSelectedPackageId(firstPkg ? firstPkg.id : null);
    setCustomQuantity(clampQuantity(firstPkg ? firstPkg.quantity : kind.min_quantity, kind));
  }

  function handleSelectVariant(variant: CharityVariant) {
    if (!activeKind) return;
    markFormEdited();
    clearFieldError('variant');
    setSelectedVariantId(variant.id);
    const nextPackages = getPackagesForCharitySelection(activeKind, variant);
    const nextPkg =
      (selectedPackageId !== null ? nextPackages.find((pkg) => pkg.id === selectedPackageId) : undefined)
      ?? (activePackage ? nextPackages.find((pkg) => pkg.quantity === activePackage.quantity) : undefined)
      ?? nextPackages[0]
      ?? null;
    setSelectedPackageId(nextPkg ? nextPkg.id : null);
    if (nextPkg) {
      setCustomQuantity(clampQuantity(nextPkg.quantity, activeKind));
    }
  }

  function handleSelectPackage(pkg: CharityPackage) {
    markFormEdited();
    clearFieldError('package');
    clearFieldError('quantity');
    setSelectedPackageId(pkg.id);
    if (activeKind) setCustomQuantity(clampQuantity(pkg.quantity, activeKind));
  }

  function handleEnableCustomQuantity() {
    markFormEdited();
    clearFieldError('package');
    setSelectedPackageId(null);
    if (activeKind) {
      setCustomQuantity((prev) => clampQuantity(prev || activeKind.min_quantity, activeKind));
    }
  }

  function handleCityChange(slug: string) {
    markFormEdited();
    clearFieldError('latitude');
    setSelectedCitySlug(slug);
    setSelectedDistrictSlug('');
  }

  function handleDistrictChange(slug: string) {
    markFormEdited();
    clearFieldError('latitude');
    setSelectedDistrictSlug(slug);
  }

  function handleIsSharedChange(next: boolean) {
    markFormEdited();
    setIsShared(next);
    if (!next) setIsDiscoverable(false);
  }

  function validateClientForm(): boolean {
    const errors: Record<string, string> = {};

    if (!activeKind) {
      errors.kind = 'Lütfen bir ikram türü seçin.';
    }

    if (purpose === 'memorial') {
      if (memorialInputMode === 'saved' && !selectedMemorialCode) {
        errors.deceased_code = 'Lütfen kayıtlı bir anı sayfası seçin veya isim yazın.';
      } else if (memorialInputMode === 'manual' && !dedicatedToName.trim()) {
        errors.dedicated_to_name = 'Lütfen vefat eden yakınınızın adını yazın.';
      }
    } else if (purpose === 'occasion') {
      if (!activeOccasion || !activeOccasion.is_open_for_orders) {
        errors.occasion = 'Lütfen siparişe açık bir özel gün veya vesile seçin.';
      }
    } else if (purpose === 'wish') {
      if (!intentionText.trim()) {
        errors.intention_text = 'Lütfen dua veya şükür niyetinizi kısaca yazın.';
      }
    }

    if (!activePackage && activeKind) {
      if (effectiveQuantity < activeKind.min_quantity) {
        errors.quantity = `En az ${activeKind.min_quantity} ${activeKind.unit_label} seçilmelidir.`;
      } else if (activeKind.max_quantity && effectiveQuantity > activeKind.max_quantity) {
        errors.quantity = `En fazla ${activeKind.max_quantity} ${activeKind.unit_label} seçilebilir.`;
      }
    }

    if (!address.trim()) {
      errors.address = 'Lütfen dağıtım veya uygulama adresini yazın.';
    }

    if (scheduledTime && !scheduledDate) {
      errors.scheduled_for = 'Saat seçtiğinizde lütfen planlanan tarihi de seçin.';
    } else if (scheduledDate && !scheduledForIso) {
      errors.scheduled_for = 'Geçerli bir tarih ve saat seçin.';
    }

    const normalizedPhone = normalizeTurkishPhoneForSubmit(contactPhone);
    if (normalizedPhone && !isValidTurkishPhone(normalizedPhone)) {
      errors.contact_phone = 'İletişim telefonunu başında 0 olacak şekilde 11 hane girin (Örn. 0532 123 45 67).';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(Object.values(errors)[0]);
      return false;
    }

    setFieldErrors({});
    setFormError(null);
    return true;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !user || !activeKind) return;

    if (!validateClientForm()) return;

    const scheduledIso = scheduledForIso;

    const normalizedPhone = normalizeTurkishPhoneForSubmit(contactPhone);

    const payload: CharityEventCreatePayload = {
      request_id: requestIdRef.current,
      purpose,
      kind: activeKind.id,
      variant: activeVariant ? activeVariant.id : null,
      package: activePackage ? activePackage.id : null,
      occasion: purpose === 'occasion' && activeOccasion ? activeOccasion.id : null,
      deceased_code: purpose === 'memorial' && memorialInputMode === 'saved' && selectedMemorialCode
        ? selectedMemorialCode
        : null,
      dedicated_to_name: purpose === 'memorial' && (memorialInputMode === 'manual' || !selectedMemorialCode)
        ? dedicatedToName.trim()
        : '',
      wish_type: purpose === 'wish' ? wishType : '',
      intention_text: purpose === 'wish' ? intentionText.trim() : '',
      donor_display_name: donorDisplayName.trim(),
      show_donor_name: showDonorName,
      is_shared: isShared,
      contact_phone: normalizedPhone,
      quantity: effectiveQuantity,
      address: composeAddressWithRegion(address, selectedDistrict?.name, selectedCity?.name),
      latitude: coordinates ? coordinates.latitude : null,
      longitude: coordinates ? coordinates.longitude : null,
      is_discoverable: effectiveDiscoverable,
      scheduled_for: scheduledIso,
      visitor_message: visitorMessage,
      visitor_prayer: visitorPrayerId,
    };

    setSubmitting(true);
    setFormError(null);

    try {
      const created = await createCharityEvent(payload);
      clearPlannerDraft();
      setCreatedEvent(created);
      notifySuccess('Hayır talebiniz alındı', 'Referans bağlantınız ve özetiniz hazır.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const parsed = parseCharityApiErrors(error);
      setFormError(parsed.formError);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetForAnother() {
    clearPlannerDraft();
    requestIdRef.current = generateRequestId();
    setCreatedEvent(null);
    setCopiedCode(false);
    setFormError(null);
    setFieldErrors({});
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      notifySuccess('Talep kodu kopyalandı');
      window.setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setCopiedCode(false);
    }
  }

  const summaryPurposeText = useMemo(() => {
    if (purpose === 'memorial') {
      if (memorialInputMode === 'saved' && activeMemorial) return `${activeMemorial.full_name} (Anı Sayfası)`;
      return dedicatedToName.trim() || 'Belirtilmedi';
    }
    if (purpose === 'occasion') {
      return activeOccasion ? activeOccasion.title : 'Seçilmedi';
    }
    const prefix = wishType === 'gratitude' ? 'Şükür' : 'Dilek / Dua';
    return intentionText.trim() ? `${prefix}: ${intentionText.trim()}` : prefix;
  }, [purpose, memorialInputMode, activeMemorial, dedicatedToName, activeOccasion, wishType, intentionText]);

  const whatsappOrderHref = useMemo(() => {
    const kindLabel = activeKind
      ? `${activeKind.name}${activeVariant ? ` · ${activeVariant.name}` : ''}`
      : 'Henüz seçilmedi';
    const quantityLabel = activePackage
      ? `${activePackage.label} (${activePackage.quantity} ${activeKind?.unit_label ?? ''})`
      : activeKind
        ? `${effectiveQuantity} ${activeKind.unit_label}`
        : '—';
    const totalLabel = activeKind ? formatCharityAmount(computedTotal, activeKind.currency) : '—';
    const locationLabel = [coordinates?.label, address.trim()].filter(Boolean).join(' — ') || 'Henüz belirlenmedi';
    const dateLabel = scheduledForIso ? formatDateLabel(scheduledForIso, Boolean(scheduledTime)) : 'Esnek / Planlanacak';

    const lines = [
      'Merhaba, Rahmet Ağacı üzerinden hayır planlamak istiyorum:',
      `• Niyet / Vesile: ${summaryPurposeText}`,
      `• İkram: ${kindLabel}`,
      `• Miktar: ${quantityLabel}`,
      `• Tahmini Tutar: ${totalLabel}`,
      `• Konum: ${locationLabel}`,
      `• Tarih: ${dateLabel}`,
    ];
    if (donorDisplayName.trim()) {
      lines.push(`• Hayır Sahibi: ${donorDisplayName.trim()}`);
    }
    return supportWhatsAppUrl(lines.join('\n'));
  }, [
    summaryPurposeText,
    activeKind,
    activeVariant,
    activePackage,
    effectiveQuantity,
    computedTotal,
    coordinates,
    address,
    scheduledForIso,
    scheduledTime,
    donorDisplayName,
  ]);

  if (createdEvent) {
    const shareOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const referenceLink = `${shareOrigin}/hayir/${createdEvent.code}`;

    return (
      <section className="mx-auto w-full max-w-[920px] px-6 pt-4 pb-16 sm:px-10 lg:px-14">
        <a
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-pine underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Ana Sayfaya Dön
        </a>

        <div className="mt-6 overflow-hidden rounded-[28px] border border-black/5 bg-white shadow-[0_18px_48px_rgba(14,21,14,0.06)]">
          <div className="bg-pine px-6 py-8 text-white sm:px-10 sm:py-10">
            <div className="inline-flex size-12 items-center justify-center rounded-full bg-lime-brand text-pine">
              <Check className="size-6" strokeWidth={2.5} aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold tracking-[-0.02em] sm:text-4xl">
              Hayır talebiniz alındı
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/85 sm:text-[15px]">
              Talebiniz başarıyla kaydedildi. Operasyon ve doğrulama aşamalarını referans kodunuz üzerinden takip edebilirsiniz.
            </p>

            <div className="mt-6 inline-flex flex-wrap items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-xs">
              <span className="text-xs font-medium tracking-wide text-white/80 uppercase">Talep Kodu</span>
              <code className="font-display text-base font-bold tracking-wider text-lime-brand">{createdEvent.code}</code>
              <button
                type="button"
                onClick={() => handleCopyCode(createdEvent.code)}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand"
              >
                <Copy className="size-3.5" aria-hidden="true" />
                {copiedCode ? 'Kopyalandı' : 'Kodu Kopyala'}
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-10">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-canvas p-4">
                <dt className="text-xs font-semibold text-[#4A534C]">İkram & Paket</dt>
                <dd className="mt-1 font-display text-base font-bold text-ink">
                  {createdEvent.kind_name}
                  {createdEvent.variant_name ? ` · ${createdEvent.variant_name}` : ''}
                </dd>
                <p className="mt-0.5 text-sm text-[#4A534C]">
                  {createdEvent.package_label || `${createdEvent.quantity} ${createdEvent.unit_label}`}
                </p>
              </div>

              <div className="rounded-2xl bg-canvas p-4">
                <dt className="text-xs font-semibold text-[#4A534C]">Niyet / İthaf</dt>
                <dd className="mt-1 font-display text-base font-bold text-ink">
                  {createdEvent.target_label || summaryPurposeText}
                </dd>
                <p className="mt-0.5 text-sm text-[#4A534C]">
                  Durum: {statusLabels[createdEvent.status] ?? createdEvent.status}
                </p>
              </div>

              <div className="rounded-2xl bg-canvas p-4">
                <dt className="text-xs font-semibold text-[#4A534C]">Dağıtım Adresi</dt>
                <dd className="mt-1 text-sm font-semibold text-ink">{createdEvent.address}</dd>
                <p className="mt-0.5 text-xs text-[#4A534C]">
                  {formatDateLabel(createdEvent.scheduled_for, true) ?? 'Tarih: Koordinasyon ile netleşecek'}
                </p>
              </div>

              <div className="rounded-2xl bg-sage-card/65 p-4">
                <dt className="text-xs font-semibold text-pine">Toplam Tutar</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-pine tabular-nums">
                  {formatCharityAmount(createdEvent.total_amount, createdEvent.currency)}
                </dd>
                {createdEvent.is_shared && (
                  <a
                    href={`/hayir/${encodeURIComponent(createdEvent.code)}`}
                    className="mt-1 inline-block truncate text-xs font-semibold text-pine underline-offset-4 hover:underline"
                    title={referenceLink}
                  >
                    Paylaşım bağlantısı: /hayir/{createdEvent.code}
                  </a>
                )}
              </div>
            </dl>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={`/hayir/${encodeURIComponent(createdEvent.code)}`}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-pine px-7 py-3 font-display text-sm font-semibold text-lime-brand transition-colors hover:bg-[#00352C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
              >
                Hayır Sayfasını &amp; QR Kodu Aç
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={handleResetForAnother}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-pine/25 bg-white px-7 py-3 font-display text-sm font-semibold text-pine transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
              >
                Yeni Hayır Planla
              </button>
              <a
                href="/"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-pine/20 bg-canvas px-6 py-3 font-display text-sm font-semibold text-pine transition-colors hover:bg-sage-card/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
              >
                Ana Sayfaya Dön
              </a>
            </div>
          </div>
        </div>
      </section>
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

      {/* Compact editorial header matching HeroBanner / AuthPage */}
      <div className="mt-4 rounded-[28px] bg-pine px-6 py-7 text-white sm:px-10 sm:py-9">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-brand px-3.5 py-1 font-display text-xs font-bold text-pine">
          <HeartHandshake className="size-3.5" aria-hidden="true" />
          Adım adım hayır planlama
        </span>
        <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-[-0.025em] sm:text-4xl lg:text-[42px]">
              Hayrı Planla
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-[15.5px]">
              Niyetinizi, ikram türünü ve dağıtım yerini belirleyin; talebiniz tek adımda güvenle oluşturulsun.
            </p>
          </div>
          {user && (
            <div className="inline-flex items-center gap-2 self-start rounded-full bg-white/10 px-4 py-2 text-xs font-medium text-white/90 lg:self-auto">
              <UserRound className="size-3.5 text-lime-brand" aria-hidden="true" />
              <span>{`${user.first_name} ${user.last_name}`.trim() || user.email}</span>
            </div>
          )}
        </div>
      </div>

      {catalogError ? (
        <div role="alert" className="mt-8 rounded-[25px] border border-red-200 bg-white p-8 text-center shadow-[0_14px_40px_rgba(14,21,14,0.04)]">
          <p className="font-display text-lg font-bold text-ink">Katalog yüklenemedi</p>
          <p className="mt-2 text-sm text-[#4A534C]">{catalogError}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="mt-5 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-pine px-6 py-2.5 font-display text-sm font-semibold text-lime-brand transition-colors hover:bg-[#00352C]"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Tekrar Dene
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_410px]">
          {/* Left column: 3 progressive steps */}
          <div className="space-y-6">
            {/* Step 1: Niyet ve Vesile */}
            <div className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
              <SectionHeading
                step="1"
                title="Niyet ve Vesile"
                subtitle="Hayrınızın kimin veya hangi vesilenin adına yapılacağını seçin."
              />

              <fieldset>
                <legend className="sr-only">Hayır amacı</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {purposeCards.map((item) => {
                    const active = purpose === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          markFormEdited();
                          setPurpose(item.value);
                          setClosedOccasionNotice(null);
                          clearFieldError('dedicated_to_name');
                          clearFieldError('deceased_code');
                          clearFieldError('occasion');
                          clearFieldError('intention_text');
                        }}
                        className={`flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                          active
                            ? 'border-pine bg-pine text-white shadow-sm'
                            : 'border-black/10 bg-canvas/70 text-ink hover:border-pine/45'
                        }`}
                      >
                        <span className="font-display text-[15px] font-bold">{item.title}</span>
                        <span className={`mt-1 text-xs leading-relaxed ${active ? 'text-white/80' : 'text-[#4A534C]'}`}>
                          {item.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Purpose 1: Memorial */}
              {purpose === 'memorial' && (
                <div className="mt-5 space-y-4 border-t border-black/8 pt-5">
                  {ownedMemorials.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          markFormEdited();
                          setMemorialInputMode('saved');
                          if (!selectedMemorialCode && ownedMemorials[0]) {
                            setSelectedMemorialCode(ownedMemorials[0].code);
                          }
                          clearFieldError('dedicated_to_name');
                        }}
                        className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                          memorialInputMode === 'saved'
                            ? 'bg-sage-card text-pine'
                            : 'bg-canvas text-[#4A534C] hover:text-ink'
                        }`}
                      >
                        Anı Sayfalarımdan Seç ({ownedMemorials.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          markFormEdited();
                          setMemorialInputMode('manual');
                          clearFieldError('deceased_code');
                        }}
                        className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                          memorialInputMode === 'manual'
                            ? 'bg-sage-card text-pine'
                            : 'bg-canvas text-[#4A534C] hover:text-ink'
                        }`}
                      >
                        İsim Yazarak Belirle
                      </button>
                    </div>
                  )}

                  {memorialInputMode === 'saved' && ownedMemorials.length > 0 ? (
                    <div>
                      <label htmlFor="memorial-select" className="mb-1.5 block text-sm font-semibold text-ink">
                        Kayıtlı Anı Sayfası
                      </label>
                      <FormSelect
                        id="memorial-select"
                        ariaLabel="Kayıtlı Anı Sayfası"
                        value={selectedMemorialCode}
                        placeholder="Anı sayfası seçin..."
                        emptyOptionLabel="Anı sayfası seçin..."
                        error={Boolean(fieldErrors.deceased_code)}
                        options={ownedMemorials.map((memorial) => ({
                          value: memorial.code,
                          label: `${memorial.full_name}${memorial.relationship ? ` (${memorial.relationship})` : ''}`,
                        }))}
                        onValueChange={(next) => {
                          markFormEdited();
                          clearFieldError('deceased_code');
                          setSelectedMemorialCode(next);
                        }}
                      />
                      {fieldErrors.deceased_code && (
                        <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.deceased_code}</p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="dedicated-to-name" className="mb-1.5 block text-sm font-semibold text-ink">
                        Vefat Eden Yakınınızın Adı
                      </label>
                      <input
                        id="dedicated-to-name"
                        type="text"
                        maxLength={120}
                        value={dedicatedToName}
                        onChange={(e) => {
                          markFormEdited();
                          clearFieldError('dedicated_to_name');
                          setDedicatedToName(e.target.value);
                        }}
                        placeholder="Örn. Merhum Ahmet Yılmaz"
                        className={getFieldControlClass({ error: Boolean(fieldErrors.dedicated_to_name) })}
                      />
                      {fieldErrors.dedicated_to_name && (
                        <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.dedicated_to_name}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Purpose 2: Occasion */}
              {purpose === 'occasion' && (
                <div className="mt-5 space-y-3 border-t border-black/8 pt-5">
                  {closedOccasionNotice && (
                    <p className="rounded-xl bg-[#E8DCC6]/55 px-4 py-2.5 text-xs font-medium text-ink">
                      {closedOccasionNotice}
                    </p>
                  )}

                  {catalogLoading ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[1, 2].map((key) => (
                        <div key={key} className="h-24 animate-pulse rounded-2xl bg-canvas" />
                      ))}
                    </div>
                  ) : occasions.length === 0 ? (
                    <p className="rounded-2xl bg-canvas p-4 text-sm text-[#4A534C]">
                      Şu anda listelenmiş özel gün bulunmuyor. Diğer niyet seçeneklerinden devam edebilirsiniz.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {occasions.map((occasion) => {
                        const selected = selectedOccasionId === occasion.id;
                        const disabled = !occasion.is_open_for_orders;
                        const dateLabel = formatDateLabel(occasion.event_date);

                        return (
                          <button
                            key={occasion.id}
                            type="button"
                            disabled={disabled}
                            aria-pressed={selected}
                            onClick={() => {
                              markFormEdited();
                              clearFieldError('occasion');
                              setClosedOccasionNotice(null);
                              setSelectedOccasionId(occasion.id);
                            }}
                            className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                              disabled
                                ? 'cursor-not-allowed border-black/8 bg-canvas/40 opacity-55'
                                : selected
                                  ? 'cursor-pointer border-pine bg-sage-card/65 ring-1 ring-pine'
                                  : 'cursor-pointer border-black/10 bg-canvas/60 hover:border-pine/45'
                            }`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-display text-sm font-bold text-ink">{occasion.title}</span>
                                {!occasion.is_open_for_orders ? (
                                  <span className="shrink-0 rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-semibold text-[#4A534C]">
                                    Kapalı
                                  </span>
                                ) : occasion.is_featured ? (
                                  <span className="shrink-0 rounded-full bg-lime-brand px-2 py-0.5 text-[11px] font-bold text-pine">
                                    Öne Çıkan
                                  </span>
                                ) : null}
                              </div>
                              {(occasion.dedicated_to || occasion.summary) && (
                                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4A534C]">
                                  {occasion.summary || occasion.dedicated_to}
                                </p>
                              )}
                            </div>
                            {dateLabel && (
                              <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-pine">
                                <Calendar className="size-3.5" aria-hidden="true" />
                                {dateLabel}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {fieldErrors.occasion && (
                    <p className="text-xs font-medium text-red-700">{fieldErrors.occasion}</p>
                  )}
                </div>
              )}

              {/* Purpose 3: Wish / Gratitude */}
              {purpose === 'wish' && (
                <div className="mt-5 space-y-4 border-t border-black/8 pt-5">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={wishType === 'hope'}
                      onClick={() => {
                        markFormEdited();
                        setWishType('hope');
                      }}
                      className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                        wishType === 'hope' ? 'bg-pine text-lime-brand' : 'bg-canvas text-[#4A534C] hover:text-ink'
                      }`}
                    >
                      Dilek / Dua Niyeti
                    </button>
                    <button
                      type="button"
                      aria-pressed={wishType === 'gratitude'}
                      onClick={() => {
                        markFormEdited();
                        setWishType('gratitude');
                      }}
                      className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                        wishType === 'gratitude' ? 'bg-pine text-lime-brand' : 'bg-canvas text-[#4A534C] hover:text-ink'
                      }`}
                    >
                      Şükür Niyeti
                    </button>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label htmlFor="intention-text" className="text-sm font-semibold text-ink">
                        Niyet Notunuz
                      </label>
                      <span className="text-xs text-[#4A534C] tabular-nums">{intentionText.length}/500</span>
                    </div>
                    <textarea
                      id="intention-text"
                      rows={3}
                      maxLength={500}
                      value={intentionText}
                      onChange={(e) => {
                        markFormEdited();
                        clearFieldError('intention_text');
                        setIntentionText(e.target.value);
                      }}
                      placeholder="Örn. Ailemizin sağlığı ve şifası için dua niyetiyle..."
                      className={getFieldControlClass({
                        error: Boolean(fieldErrors.intention_text),
                        className: 'resize-y py-3',
                      })}
                    />
                    <p className="mt-1.5 text-xs text-[#4A534C]">
                      Lütfen telefon, IBAN veya ödeme bilgisi eklemeyin.
                    </p>
                    {fieldErrors.intention_text && (
                      <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.intention_text}</p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                      {wishQuickPresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            markFormEdited();
                            clearFieldError('intention_text');
                            setIntentionText(preset);
                          }}
                          className="cursor-pointer rounded-full border border-pine/20 bg-canvas px-3 py-1 text-xs font-medium text-pine transition-colors hover:bg-sage-card/60"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: İkram Türü, Çeşit ve Paket */}
            <div className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
              <SectionHeading
                step="2"
                title="İkram Türü ve Paket"
                subtitle="Dağıtılacak ikramı, varsa çeşidini ve kişi sayısını seçin."
              />

              {catalogLoading ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((key) => (
                    <div key={key} className="h-44 animate-pulse rounded-2xl bg-canvas" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {kinds.map((kind) => {
                      const active = activeKind?.id === kind.id;
                      const startingPrice = getStartingPriceForCharityKind(kind);

                      return (
                        <button
                          key={kind.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSelectKind(kind)}
                          className={`flex cursor-pointer flex-col rounded-2xl border p-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                            active
                              ? 'border-pine bg-pine text-white shadow-sm'
                              : 'border-black/10 bg-canvas/60 text-ink hover:border-pine/45'
                          }`}
                        >
                          <KindThumb kind={kind} active={active} />
                          <div className="mt-2.5 px-1 pb-1">
                            <p className="font-display text-sm leading-snug font-bold">{kind.name}</p>
                            <p className={`mt-0.5 text-xs font-semibold tabular-nums ${active ? 'text-lime-brand' : 'text-pine'}`}>
                              {formatCharityAmount(startingPrice, kind.currency)}’den
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.kind && (
                    <p className="mt-2 text-xs font-medium text-red-700">{fieldErrors.kind}</p>
                  )}

                  {/* Conditional variants */}
                  {activeKind && activeKind.variants.length > 0 && (
                    <div className="mt-6 border-t border-black/8 pt-5">
                      <p className="text-sm font-semibold text-ink">İkram Çeşidi</p>
                      <div className="mt-2.5 flex flex-wrap gap-2.5">
                        {activeKind.variants.map((variant) => {
                          const selected = activeVariant?.id === variant.id;
                          return (
                            <button
                              key={variant.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => handleSelectVariant(variant)}
                              className={`cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                                selected
                                  ? 'border-pine bg-pine text-lime-brand'
                                  : 'border-black/15 bg-canvas text-ink hover:border-pine/45'
                              }`}
                            >
                              {variant.name}
                            </button>
                          );
                        })}
                      </div>
                      {activeVariant?.description && (
                        <p className="mt-2 text-xs leading-relaxed text-[#4A534C]">{activeVariant.description}</p>
                      )}
                    </div>
                  )}

                  {/* Packages + custom quantity */}
                  {activeKind && (
                    <div className="mt-6 border-t border-black/8 pt-5">
                      <p className="text-sm font-semibold text-ink">Paket veya Özel Adet</p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {availablePackages.map((pkg) => {
                          const selected = activePackage?.id === pkg.id;
                          return (
                            <button
                              key={pkg.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => handleSelectPackage(pkg)}
                              className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                                selected
                                  ? 'border-pine bg-sage-card/70 ring-1 ring-pine'
                                  : 'border-black/10 bg-canvas/60 hover:border-pine/45'
                              }`}
                            >
                              <span className="font-display text-sm font-bold text-ink">{pkg.label}</span>
                              <div className="mt-2 flex items-baseline justify-between gap-2">
                                <span className="text-xs text-[#4A534C]">
                                  {pkg.quantity} {activeKind.unit_label}
                                </span>
                                <span className="font-display text-base font-bold text-pine tabular-nums">
                                  {formatCharityAmount(pkg.price, activeKind.currency)}
                                </span>
                              </div>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          aria-pressed={activePackage === null}
                          onClick={handleEnableCustomQuantity}
                          className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine ${
                            activePackage === null
                              ? 'border-pine bg-sage-card/70 ring-1 ring-pine'
                              : 'border-dashed border-black/20 bg-canvas/40 hover:border-pine/45'
                          }`}
                        >
                          <span className="font-display text-sm font-bold text-ink">Özel Adet Belirle</span>
                          <span className="mt-2 text-xs text-[#4A534C]">
                            Birim: {formatCharityAmount(activeKind.base_price, activeKind.currency)} / {activeKind.unit_label}
                          </span>
                        </button>
                      </div>

                      {activePackage === null && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-canvas p-4">
                          <div>
                            <label htmlFor="custom-quantity" className="block text-sm font-semibold text-ink">
                              Adet ({activeKind.unit_label})
                            </label>
                            <p className="text-xs text-[#4A534C]">
                              En az {minQuantity}
                              {activeKind.max_quantity ? `, en fazla ${activeKind.max_quantity}` : ''} {activeKind.unit_label}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              aria-label="Adedi azalt"
                              onClick={() => {
                                markFormEdited();
                                clearFieldError('quantity');
                                setCustomQuantity((q) => clampQuantity(q - 10, activeKind));
                              }}
                              className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-pine/25 bg-white text-pine transition-colors hover:bg-sage-card/50"
                            >
                              <Minus className="size-4" aria-hidden="true" />
                            </button>
                            <input
                              id="custom-quantity"
                              type="number"
                              min={minQuantity}
                              max={maxQuantity}
                              value={effectiveQuantity}
                              onChange={(e) => {
                                markFormEdited();
                                clearFieldError('quantity');
                                const nextVal = Number(e.target.value);
                                setCustomQuantity(Number.isFinite(nextVal) ? nextVal : minQuantity);
                              }}
                              onBlur={() => setCustomQuantity((q) => clampQuantity(q, activeKind))}
                              className={getFieldControlClass({
                                error: Boolean(fieldErrors.quantity),
                                className: 'w-24 px-3 text-center font-display font-bold tabular-nums',
                              })}
                            />
                            <button
                              type="button"
                              aria-label="Adedi artır"
                              onClick={() => {
                                markFormEdited();
                                clearFieldError('quantity');
                                setCustomQuantity((q) => clampQuantity(q + 10, activeKind));
                              }}
                              className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-pine/25 bg-white text-pine transition-colors hover:bg-sage-card/50"
                            >
                              <Plus className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}

                      {fieldErrors.quantity && (
                        <p className="mt-2 text-xs font-medium text-red-700">{fieldErrors.quantity}</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Step 3: Konum, Tarih ve Paylaşım */}
            <div className="rounded-[25px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(14,21,14,0.04)] sm:p-8">
              <SectionHeading
                step="3"
                title="Konum, Tarih ve Paylaşım"
                subtitle="Dağıtım adresini, planlanan zamanı ve görünürlük tercihlerinizi belirleyin."
              />

              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="city-select" className="mb-1.5 block text-sm font-semibold text-ink">
                      İl <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                    </label>
                    <FormSelect
                      id="city-select"
                      ariaLabel="İl seçimi"
                      value={selectedCitySlug}
                      placeholder="İl seçin..."
                      emptyOptionLabel="İl seçimi yok"
                      options={TURKEY_CITIES.map((city) => ({
                        value: city.name,
                        label: city.name,
                      }))}
                      onValueChange={handleCityChange}
                    />
                  </div>

                  <div>
                    <label htmlFor="district-select" className="mb-1.5 block text-sm font-semibold text-ink">
                      İlçe <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                    </label>
                    <FormSelect
                      id="district-select"
                      ariaLabel="İlçe seçimi"
                      disabled={!selectedCity}
                      value={selectedDistrictSlug}
                      placeholder={selectedCity ? 'İlçe seçin...' : 'Önce il seçin'}
                      emptyOptionLabel={selectedCity ? 'Tüm il merkezi' : undefined}
                      options={(selectedCity?.districts ?? []).map((district) => ({
                        value: district.name,
                        label: district.name,
                      }))}
                      onValueChange={handleDistrictChange}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="address-input" className="mb-1.5 block text-sm font-semibold text-ink">
                    Dağıtım / Cami / Meydan Adresi <span className="text-pine">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-[#4A534C]" aria-hidden="true" />
                    <input
                      id="address-input"
                      type="text"
                      required
                      maxLength={300}
                      value={address}
                      onChange={(e) => {
                        markFormEdited();
                        clearFieldError('address');
                        setAddress(e.target.value);
                      }}
                      placeholder="Örn. Fatih Camii avlusu yanı, Fatih / İstanbul"
                      className={getFieldControlClass({
                        error: Boolean(fieldErrors.address),
                        hasLeftIcon: true,
                      })}
                    />
                  </div>
                  {fieldErrors.address && (
                    <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.address}</p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="scheduled-date" className="mb-1.5 block text-sm font-semibold text-ink">
                      Planlanan Tarih <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                    </label>
                    <DatePicker
                      id="scheduled-date"
                      value={scheduledDate}
                      error={Boolean(fieldErrors.scheduled_for)}
                      onChange={(nextDate) => {
                        markFormEdited();
                        clearFieldError('scheduled_for');
                        setScheduledDate(nextDate);
                        if (nextDate && !scheduledTime) setScheduledTime('13:00');
                        if (!nextDate) setScheduledTime('');
                      }}
                    />
                    {fieldErrors.scheduled_for && (
                      <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.scheduled_for}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="scheduled-time" className="mb-1.5 block text-sm font-semibold text-ink">
                      Planlanan Saat <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                    </label>
                    <TimePicker
                      id="scheduled-time"
                      value={scheduledTime}
                      error={Boolean(fieldErrors.scheduled_for)}
                      onChange={(nextTime) => {
                        markFormEdited();
                        clearFieldError('scheduled_for');
                        setScheduledTime(nextTime);
                      }}
                    />
                    <p className="mt-1.5 text-xs text-[#4A534C]">Türkiye saati (TSİ, UTC+3) esas alınır.</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-phone" className="mb-1.5 block text-sm font-semibold text-ink">
                      İletişim Telefonu <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                    </label>
                    <PhoneInput
                      id="contact-phone"
                      name="contact_phone"
                      value={contactPhone}
                      error={Boolean(fieldErrors.contact_phone)}
                      onChange={(next) => {
                        markFormEdited();
                        clearFieldError('contact_phone');
                        setContactPhoneTouched(true);
                        setContactPhone(next);
                      }}
                    />
                    <p className="mt-1 text-xs text-[#4A534C]">
                      Sadece operasyon ekibi koordinasyonu için saklanır, herkese açılmaz.
                    </p>
                    {fieldErrors.contact_phone && (
                      <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.contact_phone}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="donor-name" className="mb-1.5 block text-sm font-semibold text-ink">
                      Hayır Sahibi Adı <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                    </label>
                    <input
                      id="donor-name"
                      type="text"
                      maxLength={60}
                      value={donorDisplayName}
                      onChange={(e) => {
                        markFormEdited();
                        clearFieldError('donor_display_name');
                        setDonorNameTouched(true);
                        setDonorDisplayName(e.target.value);
                      }}
                      placeholder="Örn. Yılmaz Ailesi"
                      className={getFieldControlClass({ error: Boolean(fieldErrors.donor_display_name) })}
                    />
                    {fieldErrors.donor_display_name && (
                      <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.donor_display_name}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 pt-1">
                  <ToggleSwitch
                    id="toggle-donor-name"
                    checked={showDonorName}
                    label="Hayır sayfasında adım görünsün"
                    hint={
                      !isShared
                        ? 'Paylaşım sayfası kapalıyken adınız yalnızca hesabınızda görünür.'
                        : showDonorName
                          ? effectiveDiscoverable
                            ? 'Paylaşım bağlantısında ve Yakındaki Hayırlar sayfasında görünür.'
                            : 'Bağlantıya sahip ziyaretçiler hayır sahibi adınızı görür.'
                          : 'Hayır sayfasında adınız gizli tutulur.'
                    }
                    onChange={(next) => {
                      markFormEdited();
                      setShowDonorName(next);
                    }}
                  />

                  <ToggleSwitch
                    id="toggle-is-shared"
                    checked={isShared}
                    label="Paylaşılabilir hayır sayfası ve QR oluştur"
                    hint={
                      !isShared
                        ? 'Kapalıyken hayır yalnızca kendi hesabınızda görünür; dış bağlantı açılmaz.'
                        : effectiveDiscoverable
                          ? 'Bağlantı ve QR ile paylaşılabilir; aşağıdaki keşif açık olduğu için Yakındaki Hayırlar listesinde de herkese açık görünür.'
                          : 'Yalnızca bağlantıyı veya QR kodu paylaştığınız kişiler hayrı görüp dua bırakabilir.'
                    }
                    onChange={handleIsSharedChange}
                  />

                  <ToggleSwitch
                    id="toggle-is-discoverable"
                    checked={isShared && isDiscoverable}
                    disabled={!isShared}
                    label="Yakındaki Hayırlar listesinde herkese açık göster"
                    hint={
                      !isShared
                        ? 'Keşifte görünmesi için önce paylaşılabilir hayır sayfasını açın.'
                        : canDiscover && isDiscoverable
                          ? `Planlama onaylandığında ${coordinates?.label} bölgesindeki ziyaretçiler etkinliği ve adresini görebilir.`
                          : canDiscover && !isDiscoverable
                            ? 'Kapalı — etkinlik herkese açık listede yer almaz, yalnızca bağlantıyı paylaştığınız kişiler görür.'
                            : isDiscoverable
                              ? 'Açık — yukarıdan il/ilçe seçerseniz planlama sonrası herkese açık Yakındaki Hayırlar listesinde görünür.'
                              : 'Kapalı — etkinlik yalnızca bağlantıyı paylaştığınız kişilere açık kalır.'
                    }
                    onChange={(next) => {
                      markFormEdited();
                      setIsDiscoverable(next);
                    }}
                  />

                  <div className="rounded-2xl border border-pine/15 bg-sage-card/35 p-4">
                    <div className="flex items-center gap-2 font-display text-xs font-bold tracking-wide text-pine">
                      <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                      Kaydetmeden önce: Ne nerede görünecek?
                    </div>
                    <dl className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#333B35]">
                      <div>
                        <dt className="inline font-semibold text-ink">Etkinlik: </dt>
                        <dd className="inline">{visibilitySummary.eventAudience}</dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-ink">Adınız: </dt>
                        <dd className="inline">{visibilitySummary.nameVisibility}</dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-ink">Adres ve harita: </dt>
                        <dd className="inline">{visibilitySummary.addressVisibility}</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Visitor participation */}
                <div className="border-t border-black/8 pt-5">
                  <p className="text-sm font-semibold text-ink">
                    Ziyaretçi Katılımı <span className="font-normal text-[#4A534C]">(İsteğe bağlı)</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#4A534C]">
                    Hayır sayfanızı ziyaret edenler hem seçtiğiniz iyi dileği bırakabilir hem de önerdiğiniz duayı okuyup dinleyebilir.
                  </p>

                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="visitor-message-select" className="mb-1.5 block text-xs font-semibold text-ink">
                        İyi Dilek Mesajı
                      </label>
                      <FormSelect
                        id="visitor-message-select"
                        ariaLabel="Ziyaretçi iyi dilek mesajı"
                        value={visitorMessage}
                        options={VISITOR_MESSAGE_OPTIONS.map((item) => ({
                          value: item.value,
                          label: item.label,
                        }))}
                        onValueChange={(next) => {
                          markFormEdited();
                          clearFieldError('visitor_message');
                          setVisitorMessage(next as Exclude<VisitorMessageCode, ''>);
                        }}
                      />
                    </div>

                    {prayers.length > 0 && (
                      <div>
                        <label htmlFor="visitor-prayer-select" className="mb-1.5 block text-xs font-semibold text-ink">
                          Önerilen Dua / Sure
                        </label>
                        <FormSelect
                          id="visitor-prayer-select"
                          ariaLabel="Ziyaretçi duası"
                          value={visitorPrayerId ? String(visitorPrayerId) : ''}
                          placeholder="Dua seçin..."
                          emptyOptionLabel="Seçimi kaldır (dua önerme)"
                          options={prayers.map((prayer) => ({
                            value: String(prayer.id),
                            label: `${prayer.title}${prayer.reference ? ` (${prayer.reference})` : ''}`,
                          }))}
                          onValueChange={(next) => {
                            markFormEdited();
                            clearFieldError('visitor_prayer');
                            setVisitorPrayerId(next ? Number(next) : null);
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Sticky Pine Summary Card */}
          <aside className="lg:sticky lg:top-[104px]">
            <div className="rounded-[28px] bg-pine p-5 text-white shadow-[0_20px_50px_rgba(0,71,60,0.16)] sm:p-6 lg:max-h-[calc(100dvh-7.25rem)] lg:overflow-y-auto">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold">Hayır Özeti</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-lime-brand">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  Canlı Hesap
                </span>
              </div>

              <dl className="mt-3.5 space-y-2.5 border-t border-white/15 pt-3.5 text-[13.5px]">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-white/75">Niyet / Vesile</dt>
                  <dd className="max-w-[62%] text-right font-semibold text-white line-clamp-2">
                    {summaryPurposeText}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-white/75">İkram</dt>
                  <dd className="text-right font-semibold text-white">
                    {activeKind ? activeKind.name : '—'}
                    {activeVariant ? ` · ${activeVariant.name}` : ''}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-white/75">Miktar</dt>
                  <dd className="text-right font-semibold text-white tabular-nums">
                    {activePackage
                      ? `${activePackage.label} (${activePackage.quantity} ${activeKind?.unit_label ?? ''})`
                      : activeKind
                        ? `${effectiveQuantity} ${activeKind.unit_label}`
                        : '—'}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-white/75">Konum</dt>
                  <dd className="max-w-[62%] text-right font-semibold text-white line-clamp-2">
                    {address.trim() || coordinates?.label || 'Henüz girilmedi'}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-white/75">Tarih</dt>
                  <dd className="text-right font-semibold text-white">
                    {scheduledForIso ? formatDateLabel(scheduledForIso, Boolean(scheduledTime)) : 'Esnek / Planlanacak'}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-white/75">Görünürlük</dt>
                  <dd className="max-w-[62%] text-right font-semibold text-white">
                    {visibilitySummary.compactSummary}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-4">
                <span className="text-sm font-medium text-white/85">Tahmini Toplam</span>
                <span className="font-display text-2xl font-bold text-lime-brand tabular-nums sm:text-[28px]">
                  {activeKind ? formatCharityAmount(computedTotal, activeKind.currency) : '—'}
                </span>
              </div>

              {user === null && (
                <div className="mt-3.5 rounded-2xl bg-white/10 p-3.5 text-xs leading-relaxed text-white/90">
                  <p className="font-semibold text-lime-brand">Giriş gerekli</p>
                  <p className="mt-1">
                    Site üzerinden talep kaydedip takip etmek için giriş yapın ya da aşağıdaki WhatsApp butonuyla doğrudan iletin.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <a
                      href={buildAuthHref('/giris', getCurrentReturnPath())}
                      onClick={() => writePlannerDraft(buildDraftSnapshot())}
                      className="inline-flex min-h-9 items-center rounded-full bg-lime-brand px-4 py-1.5 font-display text-xs font-bold text-pine transition-colors hover:bg-[#d8f338]"
                    >
                      Giriş Yap
                    </a>
                    <a
                      href={buildAuthHref('/kayit', getCurrentReturnPath())}
                      onClick={() => writePlannerDraft(buildDraftSnapshot())}
                      className="inline-flex min-h-9 items-center rounded-full border border-white/30 px-4 py-1.5 font-display text-xs font-semibold text-white transition-colors hover:bg-white/10"
                    >
                      Ücretsiz Kayıt Ol
                    </a>
                  </div>
                </div>
              )}

              {formError && (
                <div role="alert" className="mt-3.5 rounded-2xl border border-red-300/40 bg-red-950/60 px-4 py-2.5 text-xs leading-relaxed text-red-100">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || catalogLoading || !activeKind || user === null}
                className="mt-4 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-lime-brand px-6 py-3 font-display text-sm font-bold text-pine transition-colors hover:bg-[#d8f338] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Talebiniz Oluşturuluyor...
                  </>
                ) : (
                  <>
                    Hayır Talebini Oluştur
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </>
                )}
              </button>

              <a
                href={whatsappOrderHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/8 px-5 py-2.5 font-display text-sm font-semibold text-white transition-colors hover:border-lime-brand/60 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-brand"
              >
                <MessageCircle className="size-4 shrink-0 text-lime-brand" aria-hidden="true" />
                WhatsApp’ta Planla
              </a>

              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-white/75">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-lime-brand" aria-hidden="true" />
                Ödeme ve operasyon detayları talebiniz onaylandıktan sonra sizinle paylaşılır.
              </p>
            </div>
          </aside>
        </form>
      )}
    </section>
  );
}
