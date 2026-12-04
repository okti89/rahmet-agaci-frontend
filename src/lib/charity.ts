import { ApiError, apiJson } from './api';

export interface CharityPackage {
  id: number;
  variant?: number | null;
  label: string;
  quantity: number;
  price: string;
}

export interface CharityVariant {
  id: number;
  name: string;
  slug: string;
  description: string;
  photo_url: string | null;
  packages: CharityPackage[];
}

export interface CharityKind {
  id: number;
  slug: string;
  name: string;
  description: string;
  photo_url: string | null;
  unit_label: string;
  min_quantity: number;
  max_quantity: number | null;
  base_price: string;
  currency: string;
  packages: CharityPackage[];
  variants: CharityVariant[];
}

/**
 * Merges variant-specific packages with general kind packages, giving variant
 * packages precedence whenever both define the same quantity tier.
 */
export function getPackagesForCharitySelection(
  kind: CharityKind | null | undefined,
  variant?: CharityVariant | null,
): CharityPackage[] {
  if (!kind) return [];
  if (!variant || variant.packages.length === 0) return kind.packages;
  if (kind.packages.length === 0) return variant.packages;

  const variantQuantities = new Set(variant.packages.map((pkg) => pkg.quantity));
  return [
    ...variant.packages,
    ...kind.packages.filter((pkg) => !variantQuantities.has(pkg.quantity)),
  ].sort((a, b) => (a.quantity - b.quantity) || (a.id - b.id));
}

/** Returns the lowest available package price across general and variant selections. */
export function getStartingPriceForCharityKind(kind: CharityKind): string {
  const candidates = kind.variants.length > 0
    ? kind.variants.flatMap((variant) => getPackagesForCharitySelection(kind, variant))
    : kind.packages;

  const priced = candidates.filter((pkg) => Number.isFinite(Number(pkg.price)));
  if (priced.length > 0) {
    return priced.reduce((lowest, pkg) => (
      Number(pkg.price) < Number(lowest.price) ? pkg : lowest
    )).price;
  }

  return String(Number(kind.base_price) * Math.max(1, kind.min_quantity));
}

/**
 * Appends missing district and city names to a free-form street/venue address
 * so map links open the exact distribution spot instead of an ambiguous place.
 */
export function composeAddressWithRegion(
  rawAddress: string,
  districtName?: string | null,
  cityName?: string | null,
  maxLength = 300,
): string {
  const trimmed = rawAddress.trim().replace(/,+\s*$/, '').trim();
  if (!trimmed) return '';

  const normalized = trimmed.toLocaleLowerCase('tr-TR');
  const missingParts: string[] = [];

  if (districtName?.trim() && !normalized.includes(districtName.trim().toLocaleLowerCase('tr-TR'))) {
    missingParts.push(districtName.trim());
  }
  if (cityName?.trim() && !normalized.includes(cityName.trim().toLocaleLowerCase('tr-TR'))) {
    missingParts.push(cityName.trim());
  }

  if (missingParts.length === 0) return trimmed;
  const combined = `${trimmed}, ${missingParts.join(', ')}`;
  return combined.length <= maxLength ? combined : trimmed;
}

export interface CharityOccasion {
  id: number;
  title: string;
  slug: string;
  category: string;
  dedicated_to: string;
  summary: string;
  description: string;
  photo_url: string | null;
  event_date: string | null;
  orders_open_at?: string | null;
  orders_close_at?: string | null;
  is_featured: boolean;
  is_open_for_orders: boolean;
}

export type CharityPurpose = 'memorial' | 'occasion' | 'wish';
export type WishType = '' | 'gratitude' | 'hope';
export type VisitorMessageCode =
  | ''
  | 'charity_accepted'
  | 'congratulations'
  | 'new_home'
  | 'best_wishes'
  | 'get_well'
  | 'healing';

export interface OwnedMemorialOption {
  code: string;
  full_name: string;
  relationship: string;
  birth_date: string | null;
  death_date: string | null;
  visibility: string;
  management_type: string;
  photo_url: string | null;
}

export interface PrayerOption {
  id: number;
  slug: string;
  title: string;
  reference: string;
}

export interface CharityEventCreatePayload {
  request_id: string;
  purpose: CharityPurpose;
  kind: number;
  variant: number | null;
  package: number | null;
  occasion: number | null;
  deceased_code: string | null;
  dedicated_to_name: string;
  wish_type: WishType;
  intention_text: string;
  donor_display_name: string;
  show_donor_name: boolean;
  is_shared: boolean;
  contact_phone: string;
  quantity: number;
  address: string;
  latitude: string | null;
  longitude: string | null;
  is_discoverable: boolean;
  scheduled_for: string | null;
  visitor_message: VisitorMessageCode;
  visitor_prayer: number | null;
}

export interface CreatedCharityEvent {
  code: string;
  purpose: CharityPurpose;
  kind_name: string;
  variant_name: string;
  unit_label: string;
  kind_photo_url: string | null;
  package_label: string;
  target_label: string;
  quantity: number;
  status: string;
  address: string;
  scheduled_for: string | null;
  donor_name: string;
  donor_display_name: string;
  show_donor_name: boolean;
  is_shared: boolean;
  is_discoverable: boolean;
  contact_phone: string;
  total_amount: string;
  currency: string;
  created_at: string;
  visitor_message: VisitorMessageCode;
  visitor_prayer: number | null;
}

export const VISITOR_MESSAGE_OPTIONS: { value: Exclude<VisitorMessageCode, ''>; label: string }[] = [
  { value: 'charity_accepted', label: 'Allah kabul etsin' },
  { value: 'congratulations', label: 'Tebrikler' },
  { value: 'new_home', label: 'Hayırlı olsun' },
  { value: 'best_wishes', label: 'İyi dilekler' },
  { value: 'get_well', label: 'Geçmiş olsun' },
  { value: 'healing', label: 'Allah şifa versin' },
];

const catalog = '/api/charity-events/catalog/kinds/';
const occasionsCatalog = '/api/charity-events/catalog/occasions/';
const charityEventsEndpoint = '/api/charity-events/';
const ownedMemorialsEndpoint = '/api/memorials/mine/';
const prayersEndpoint = '/api/prayers/';
const priceFormatter = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

type CatalogApiPath = `/api/${string}`;

function normalizeNextApiPath(nextUrl: string | null | undefined): CatalogApiPath | null {
  if (!nextUrl) return null;
  let resolved: string | null = null;
  if (nextUrl.startsWith('/')) {
    resolved = nextUrl;
  } else {
    try {
      const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
      const parsed = new URL(nextUrl, base);
      resolved = `${parsed.pathname}${parsed.search}`;
    } catch {
      return null;
    }
  }
  return resolved.startsWith('/api/') ? (resolved as CatalogApiPath) : null;
}

export async function fetchAllPaginated<T>(
  initialPath: CatalogApiPath,
  signal: AbortSignal,
  maxPages = 15,
): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let nextPath: CatalogApiPath | null = initialPath;
  let pages = 0;

  while (nextPath && pages < maxPages && !seen.has(nextPath)) {
    seen.add(nextPath);
    pages += 1;

    const data = await apiJson<T[] | { results: T[]; next?: string | null }>(nextPath, { signal });
    if (Array.isArray(data)) {
      items.push(...data);
      break;
    }

    items.push(...data.results);
    nextPath = normalizeNextApiPath(data.next);
  }

  return items;
}

export function fetchCharityKinds(signal: AbortSignal) {
  return fetchAllPaginated<CharityKind>(catalog, signal);
}

export function fetchCharityKind(slug: string, signal: AbortSignal) {
  return apiJson<CharityKind>(`${catalog}${encodeURIComponent(slug)}/`, { signal });
}

export function fetchCharityOccasions(signal: AbortSignal) {
  return fetchAllPaginated<CharityOccasion>(occasionsCatalog, signal);
}

export function fetchCharityOccasion(slug: string, signal: AbortSignal) {
  return apiJson<CharityOccasion>(`${occasionsCatalog}${encodeURIComponent(slug)}/`, { signal });
}

export function fetchOwnedMemorials(signal: AbortSignal) {
  return fetchAllPaginated<OwnedMemorialOption>(ownedMemorialsEndpoint, signal);
}

export function fetchPublicPrayers(signal: AbortSignal) {
  return fetchAllPaginated<PrayerOption>(prayersEndpoint, signal);
}

export function createCharityEvent(payload: CharityEventCreatePayload) {
  return apiJson<CreatedCharityEvent>(charityEventsEndpoint, { method: 'POST', json: payload });
}

export function formatCharityAmount(amount: number | string, currency = 'TRY') {
  const numeric = Number(amount);
  const formatted = Number.isFinite(numeric) ? priceFormatter.format(numeric) : String(amount);
  return currency === 'TRY' ? `${formatted} ₺` : `${formatted} ${currency}`;
}

export function formatCharityPrice(price: string) {
  return formatCharityAmount(price, 'TRY');
}

function firstErrorString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const nested = firstErrorString(item);
      if (nested) return nested;
    }
  }
  return null;
}

export function parseCharityApiErrors(error: unknown): { formError: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};

  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return {
        formError: 'Hayır talebi oluşturmak için giriş yapmanız gerekiyor.',
        fieldErrors,
      };
    }

    if (error.data && typeof error.data === 'object' && !Array.isArray(error.data)) {
      const record = error.data as Record<string, unknown>;
      for (const [key, value] of Object.entries(record)) {
        if (key === 'detail' || key === 'non_field_errors' || key === '__all__') continue;
        const message = firstErrorString(value);
        if (message) fieldErrors[key] = message;
      }

      const detail =
        firstErrorString(record.detail)
        ?? firstErrorString(record.non_field_errors)
        ?? firstErrorString(record.__all__);

      if (detail) return { formError: detail, fieldErrors };
      const firstFieldMessage = Object.values(fieldErrors)[0];
      if (firstFieldMessage) return { formError: firstFieldMessage, fieldErrors };
    }

    if (error.status >= 500) {
      return { formError: 'Sunucuda geçici bir hata oluştu. Lütfen tekrar deneyin.', fieldErrors };
    }
  }

  return {
    formError: error instanceof Error && error.message ? error.message : 'Hayır talebi oluşturulamadı. Bilgileri kontrol edip tekrar deneyin.',
    fieldErrors,
  };
}

export interface DiscoveryCharityKind {
  slug: string;
  name: string;
}

export interface DiscoveryCharityEvent {
  code: string;
  kind_slug: string;
  kind_name: string;
  variant_name: string;
  target_label: string;
  quantity: number;
  unit_label: string;
  donor_name: string;
  status: string;
  is_live: boolean;
  address: string;
  map_url: string | null;
  scheduled_for: string | null;
  completed_at: string | null;
  photo_url: string | null;
}

export interface NearbyCharityEvent extends DiscoveryCharityEvent {
  coordinates: { latitude: number; longitude: number } | null;
  distance_km: number;
}

export type CharityDateFilter = 'all' | 'today' | 'tomorrow' | 'week' | string;

export interface CharityDiscoveryResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: DiscoveryCharityEvent[];
  featured: DiscoveryCharityEvent | null;
  upcoming: DiscoveryCharityEvent[];
  completed: DiscoveryCharityEvent[];
  completed_count?: number;
  completed_has_more?: boolean;
  scheduled_dates?: string[];
  kinds: DiscoveryCharityKind[];
}

export interface CharityProofPhoto {
  id: number;
  url: string;
  caption: string;
  sort_order: number;
}

export interface PrayerVerse {
  number: number;
  arabic: string;
  transliteration: string;
  meaning: string;
  audio_url?: string;
}

export type CharityParticipation =
  | {
    type: 'message';
    message: Exclude<VisitorMessageCode, ''>;
    text: string;
    request_id: string;
  }
  | {
    type: 'prayer';
    prayer: number;
    prayer_slug: string;
    text: string;
    reference: string;
    arabic_text: string;
    turkish_meaning: string;
    turkish_text_type?: 'translation' | 'simplified';
    audio_url?: string;
    audio_attribution?: string;
    verses?: PrayerVerse[];
    request_id: string;
  };

export interface SharedCharityEventDetail {
  code: string;
  purpose: CharityPurpose;
  kind_name: string;
  variant_name: string;
  unit_label: string;
  kind_photo_url: string | null;
  package_label: string;
  target_label: string;
  quantity: number;
  status: string;
  is_live: boolean;
  awaiting_confirmation?: boolean;
  address: string;
  coordinates: { latitude: number; longitude: number } | null;
  map_url: string | null;
  scheduled_for: string | null;
  completed_at: string | null;
  donor_name: string;
  proof_url: string | null;
  proof_photos: CharityProofPhoto[];
  proof_note: string;
  participation: CharityParticipation | null;
  participation_message?: Extract<CharityParticipation, { type: 'message' }> | null;
  participation_prayer?: Extract<CharityParticipation, { type: 'prayer' }> | null;
  memorial_code: string | null;
  is_shared?: boolean;
  is_discoverable?: boolean;
  show_donor_name?: boolean;
  donor_display_name?: string;
  contact_phone?: string;
  intention_text?: string;
  wish_type?: WishType;
  unit_price?: string;
  total_amount?: string;
  currency?: string;
  visitor_message?: VisitorMessageCode;
  visitor_prayer?: number | null;
  can_configure_participation?: boolean;
  can_edit_location?: boolean;
  created_at?: string;
}

export interface CharityWellWishItem {
  id: number;
  message: string;
  text: string;
  created_at: string;
}

export interface CharityPrayerItem {
  id: number;
  prayer: number;
  prayer_slug: string;
  sender_name: string;
  created_at: string;
}

export interface PaginatedCharityList<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

const discoveryEndpoint = '/api/charity-events/discovery/';
const nearbyEndpoint = '/api/charity-events/nearby/';

export function fetchCharityDiscovery(
  { kind, page, date }: { kind?: string; page?: number; date?: CharityDateFilter },
  signal: AbortSignal,
) {
  const params = new URLSearchParams();
  if (kind) params.set('kind', kind);
  if (date && date !== 'all') params.set('date', date);
  if (page && page > 1) params.set('page', String(page));
  const query = params.toString();
  const path: `/api/${string}` = query ? `${discoveryEndpoint}?${query}` : discoveryEndpoint;
  return apiJson<CharityDiscoveryResponse>(path, { signal });
}

export function fetchCompletedCharities(
  { kind, page }: { kind?: string; page: number },
  signal: AbortSignal,
) {
  const params = new URLSearchParams({ scope: 'completed', page: String(page) });
  if (kind) params.set('kind', kind);
  return apiJson<{
    count: number;
    next: string | null;
    previous: string | null;
    results: DiscoveryCharityEvent[];
  }>(`${discoveryEndpoint}?${params}`, { signal });
}

export async function searchNearbyCharities(
  params: { latitude: number; longitude: number; radius_km: number },
  signal?: AbortSignal,
) {
  const data = await apiJson<{ results: NearbyCharityEvent[] }>(nearbyEndpoint, {
    method: 'POST',
    json: params,
    signal,
  });
  return data.results;
}

export function fetchSharedCharityEvent(code: string, signal: AbortSignal) {
  return apiJson<SharedCharityEventDetail>(`${charityEventsEndpoint}${encodeURIComponent(code)}/`, { signal });
}

export function submitCharityWellWish(
  code: string,
  payload: { message: Exclude<VisitorMessageCode, ''>; request_id: string },
) {
  return apiJson<{ id: number; message: string; text: string; created_at: string }>(
    `${charityEventsEndpoint}${encodeURIComponent(code)}/well-wishes/`,
    { method: 'POST', json: payload },
  );
}

export function submitCharityPrayer(
  code: string,
  payload: { prayer: number; sender_name: string; request_id: string },
) {
  return apiJson<{ id: number; prayer: number; sender_name: string; created_at: string }>(
    `${charityEventsEndpoint}${encodeURIComponent(code)}/prayers/`,
    { method: 'POST', json: payload },
  );
}

export interface PrayerDetail extends PrayerOption {
  arabic_text: string;
  turkish_meaning: string;
  turkish_text_type?: 'translation' | 'simplified';
  source_url?: string;
  text_attribution?: string;
  audio_url?: string;
  audio_attribution?: string;
  verses?: PrayerVerse[];
}

export function fetchPrayerDetail(slug: string, signal: AbortSignal) {
  return apiJson<PrayerDetail>(`${prayersEndpoint}${encodeURIComponent(slug)}/`, { signal });
}

export async function fetchCharityParticipationCount(
  code: string,
  type: 'message' | 'prayer',
  signal: AbortSignal,
) {
  const suffix = type === 'message' ? 'well-wishes' : 'prayers';
  const data = await apiJson<{ count?: number }>(
    `${charityEventsEndpoint}${encodeURIComponent(code)}/${suffix}/`,
    { signal },
  );
  return data.count ?? 0;
}

export function fetchCharityWellWishes(code: string, page = 1, signal?: AbortSignal) {
  const query = page > 1 ? `?page=${page}` : '';
  return apiJson<PaginatedCharityList<CharityWellWishItem>>(
    `${charityEventsEndpoint}${encodeURIComponent(code)}/well-wishes/${query}`,
    { signal, cache: 'no-store' },
  );
}

export function fetchCharityPrayers(code: string, page = 1, signal?: AbortSignal) {
  const query = page > 1 ? `?page=${page}` : '';
  return apiJson<PaginatedCharityList<CharityPrayerItem>>(
    `${charityEventsEndpoint}${encodeURIComponent(code)}/prayers/${query}`,
    { signal, cache: 'no-store' },
  );
}

export function updateCharityParticipation(
  code: string,
  payload: { visitor_message: VisitorMessageCode; visitor_prayer: number | null },
) {
  return apiJson<SharedCharityEventDetail>(
    `${charityEventsEndpoint}${encodeURIComponent(code)}/participation/`,
    { method: 'PUT', json: payload },
  );
}

export function updateCharityLocation(
  code: string,
  payload: {
    address: string;
    latitude: string | null;
    longitude: string | null;
    is_shared: boolean;
    is_discoverable: boolean;
  },
) {
  return apiJson<SharedCharityEventDetail>(
    `${charityEventsEndpoint}${encodeURIComponent(code)}/location/`,
    { method: 'PUT', json: payload },
  );
}
