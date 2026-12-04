import { ApiError, apiFetch, apiJson } from './api';
import { type DiscoveryCharityEvent } from './charity';
import { type KhatmSummary } from './khatms';

export type MemorialVisibility = 'public' | 'unlisted' | 'private';
export type MemorialManagementType = 'family' | 'platform';

export interface MemorialListItem {
  code: string;
  full_name: string;
  birth_date: string | null;
  death_date: string | null;
  visibility: MemorialVisibility;
  management_type: MemorialManagementType;
  photo_url: string | null;
  relationship?: string | null;
}

export interface MemorialDetail extends MemorialListItem {
  biography: string;
  burial_place: string;
  burial_address: string;
  burial_latitude: string | null;
  burial_longitude: string | null;
  burial_photo_url: string | null;
  guestbook_enabled: boolean;
  can_manage: boolean;
  relationship: string | null;
  related_charities: DiscoveryCharityEvent[];
  related_khatms?: KhatmSummary[];
}

export interface MemorialGalleryPhoto {
  id: number;
  image_url: string;
  caption: string;
  display_order: number;
  is_public: boolean;
  created_at: string;
}

export interface MemorialLifeEvent {
  id: number;
  event_type: string;
  title: string;
  description: string;
  event_year: number | null;
  image_url: string | null;
}

export interface MemorialGuestbookEntry {
  id: number;
  sender_name: string;
  message: string;
  status: string;
  created_at: string;
}

export interface MemorialPrayerEntry {
  id: number;
  prayer: number;
  prayer_slug: string | null;
  sender_name: string;
  created_at: string;
}

export interface PaginatedMemorialResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface CreateMemorialInput {
  full_name: string;
  relationship: string;
  birth_date: string;
  death_date: string;
  biography: string;
  burial_place: string;
  burial_address: string;
  burial_latitude?: string;
  burial_longitude?: string;
  visibility: MemorialVisibility;
  guestbook_enabled: boolean;
  photo?: File | null;
}

const memorialsEndpoint = '/api/memorials/';
const ownedMemorialsEndpoint = '/api/memorials/mine/';

const TURKISH_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

function parseIsoDateParts(raw: string | null) {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{1,4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatMemorialFullDate(raw: string | null) {
  const parts = parseIsoDateParts(raw);
  if (!parts) return null;
  return `${parts.day} ${TURKISH_MONTHS[parts.month - 1]} ${parts.year}`;
}

export function formatLifeSpan(birthDate: string | null, deathDate: string | null) {
  const birth = parseIsoDateParts(birthDate)?.year;
  const death = parseIsoDateParts(deathDate)?.year;
  if (birth !== undefined && death !== undefined) return `${birth} – ${death}`;
  if (birth !== undefined) return `Doğum ${birth}`;
  if (death !== undefined) return `Vefat ${death}`;
  return null;
}

export function fetchPublicMemorials(
  { q, page }: { q?: string; page?: number },
  signal: AbortSignal,
) {
  const params = new URLSearchParams();
  if (q && q.trim()) params.set('q', q.trim());
  if (page && page > 1) params.set('page', String(page));
  const query = params.toString();
  const path: `/api/${string}` = query ? `${memorialsEndpoint}?${query}` : memorialsEndpoint;
  return apiJson<PaginatedMemorialResponse<MemorialListItem>>(path, { signal });
}

export async function fetchMyMemorials(signal: AbortSignal) {
  const data = await apiJson<PaginatedMemorialResponse<MemorialListItem> | MemorialListItem[]>(
    ownedMemorialsEndpoint,
    { signal },
  );
  return Array.isArray(data) ? data : data.results;
}

export function fetchMemorialDetail(code: string, signal?: AbortSignal) {
  return apiJson<MemorialDetail>(`${memorialsEndpoint}${encodeURIComponent(code)}/`, {
    signal,
    cache: 'no-store',
  });
}

export async function fetchMemorialGallery(code: string, signal?: AbortSignal) {
  const data = await apiJson<MemorialGalleryPhoto[] | PaginatedMemorialResponse<MemorialGalleryPhoto>>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/gallery/`,
    { signal, cache: 'no-store' },
  );
  return Array.isArray(data) ? data : data.results;
}

export async function fetchMemorialTimeline(code: string, signal?: AbortSignal) {
  const data = await apiJson<MemorialLifeEvent[] | PaginatedMemorialResponse<MemorialLifeEvent>>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/timeline/`,
    { signal, cache: 'no-store' },
  );
  return Array.isArray(data) ? data : data.results;
}

export function fetchMemorialGuestbook(code: string, page: number, signal?: AbortSignal) {
  const suffix = page > 1 ? `?page=${page}` : '';
  return apiJson<PaginatedMemorialResponse<MemorialGuestbookEntry>>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/guestbook/${suffix}`,
    { signal, cache: 'no-store' },
  );
}

export function submitMemorialGuestbookEntry(
  code: string,
  payload: { sender_name: string; message: string },
) {
  return apiJson<MemorialGuestbookEntry>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/guestbook/`,
    { method: 'POST', json: payload },
  );
}

export function fetchMemorialPrayers(code: string, signal: AbortSignal) {
  return apiJson<PaginatedMemorialResponse<MemorialPrayerEntry>>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/prayers/`,
    { signal },
  );
}

export function submitMemorialPrayer(
  code: string,
  payload: { prayer: number; sender_name: string; request_id: string },
) {
  return apiJson<MemorialPrayerEntry>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/prayers/`,
    { method: 'POST', json: payload },
  );
}

export function createMemorial(input: CreateMemorialInput) {
  const form = new FormData();
  form.set('full_name', input.full_name.trim());
  form.set('relationship', input.relationship.trim());
  form.set('management_type', 'family');
  form.set('visibility', input.visibility);
  form.set('guestbook_enabled', input.guestbook_enabled ? 'true' : 'false');
  if (input.birth_date) form.set('birth_date', input.birth_date);
  if (input.death_date) form.set('death_date', input.death_date);
  if (input.biography.trim()) form.set('biography', input.biography.trim());
  if (input.burial_place.trim()) form.set('burial_place', input.burial_place.trim());
  if (input.burial_address.trim()) form.set('burial_address', input.burial_address.trim());
  if (input.burial_latitude?.trim() && input.burial_longitude?.trim()) {
    form.set('burial_latitude', input.burial_latitude.trim());
    form.set('burial_longitude', input.burial_longitude.trim());
  }
  if (input.photo) form.set('photo', input.photo);

  return apiJson<MemorialDetail>(memorialsEndpoint, {
    method: 'POST',
    body: form,
  });
}

export interface UpdateMemorialInput {
  full_name: string;
  relationship?: string;
  birth_date: string;
  death_date: string;
  biography: string;
  burial_place: string;
  burial_address: string;
  burial_latitude: string;
  burial_longitude: string;
  visibility: MemorialVisibility;
  guestbook_enabled: boolean;
  photo?: File | null;
  remove_photo?: boolean;
  burial_photo?: File | null;
  remove_burial_photo?: boolean;
  include_relationship?: boolean;
}

export interface TimelineEventInput {
  event_type: string;
  title: string;
  description: string;
  event_year: number;
  image?: File | null;
  remove_image?: boolean;
}

async function apiDelete(path: `/api/${string}`) {
  const response = await apiFetch(path, { method: 'DELETE' });
  if (!response.ok) {
    throw new ApiError(response.status, await response.json().catch(() => null));
  }
}

export async function updateMemorial(code: string, input: UpdateMemorialInput): Promise<MemorialDetail> {
  const endpoint: `/api/${string}` = `${memorialsEndpoint}${encodeURIComponent(code)}/`;
  const payload: Record<string, unknown> = {
    full_name: input.full_name.trim(),
    birth_date: input.birth_date || null,
    death_date: input.death_date || null,
    biography: input.biography.trim(),
    burial_place: input.burial_place.trim(),
    burial_address: input.burial_address.trim(),
    burial_latitude: input.burial_latitude.trim() || null,
    burial_longitude: input.burial_longitude.trim() || null,
    visibility: input.visibility,
    guestbook_enabled: input.guestbook_enabled,
  };

  if (input.include_relationship) {
    payload.relationship = (input.relationship ?? '').trim();
  }
  if (input.remove_photo) payload.photo = null;
  if (input.remove_burial_photo) payload.burial_photo = null;

  await apiJson(endpoint, { method: 'PATCH', json: payload });

  if (input.photo || input.burial_photo) {
    const mediaForm = new FormData();
    if (input.photo) mediaForm.set('photo', input.photo);
    if (input.burial_photo) mediaForm.set('burial_photo', input.burial_photo);
    await apiJson(endpoint, { method: 'PATCH', body: mediaForm });
  }

  return fetchMemorialDetail(code);
}

export function createTimelineEvent(code: string, input: TimelineEventInput) {
  const endpoint: `/api/${string}` = `${memorialsEndpoint}${encodeURIComponent(code)}/timeline/`;
  if (input.image) {
    const form = new FormData();
    form.set('event_type', input.event_type);
    form.set('title', input.title.trim());
    form.set('description', input.description.trim());
    form.set('event_year', String(input.event_year));
    form.set('image', input.image);
    return apiJson<MemorialLifeEvent>(endpoint, { method: 'POST', body: form });
  }

  return apiJson<MemorialLifeEvent>(endpoint, {
    method: 'POST',
    json: {
      event_type: input.event_type,
      title: input.title.trim(),
      description: input.description.trim(),
      event_year: input.event_year,
    },
  });
}

export async function updateTimelineEvent(
  code: string,
  eventId: number,
  input: TimelineEventInput,
): Promise<MemorialLifeEvent> {
  const endpoint: `/api/${string}` = `${memorialsEndpoint}${encodeURIComponent(code)}/timeline/${eventId}/`;
  const payload: Record<string, unknown> = {
    event_type: input.event_type,
    title: input.title.trim(),
    description: input.description.trim(),
    event_year: input.event_year,
  };
  if (input.remove_image) payload.image = null;

  let updated = await apiJson<MemorialLifeEvent>(endpoint, { method: 'PATCH', json: payload });

  if (input.image) {
    const form = new FormData();
    form.set('image', input.image);
    updated = await apiJson<MemorialLifeEvent>(endpoint, { method: 'PATCH', body: form });
  }

  return updated;
}

export function deleteTimelineEvent(code: string, eventId: number) {
  return apiDelete(`${memorialsEndpoint}${encodeURIComponent(code)}/timeline/${eventId}/`);
}

export function uploadGalleryPhoto(
  code: string,
  input: { image: File; caption: string; is_public: boolean },
) {
  const form = new FormData();
  form.set('image', input.image);
  if (input.caption.trim()) form.set('caption', input.caption.trim());
  form.set('is_public', input.is_public ? 'true' : 'false');

  return apiJson<MemorialGalleryPhoto>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/gallery/`,
    { method: 'POST', body: form },
  );
}

export function updateGalleryPhoto(
  code: string,
  photoId: number,
  input: { caption?: string; is_public?: boolean; display_order?: number },
) {
  return apiJson<MemorialGalleryPhoto>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/gallery/${photoId}/`,
    { method: 'PATCH', json: input },
  );
}

export function deleteGalleryPhoto(code: string, photoId: number) {
  return apiDelete(`${memorialsEndpoint}${encodeURIComponent(code)}/gallery/${photoId}/`);
}

export function moderateGuestbookEntry(
  code: string,
  entryId: number,
  status: 'published' | 'hidden',
) {
  return apiJson<MemorialGuestbookEntry>(
    `${memorialsEndpoint}${encodeURIComponent(code)}/guestbook/${entryId}/`,
    { method: 'PATCH', json: { status } },
  );
}
