import { ApiError, apiFetch, apiJson } from './api';
import { authError } from './auth';
import {
  type CharityProofPhoto,
  type CharityPurpose,
  type VisitorMessageCode,
  type WishType,
} from './charity';
import { type MemorialListItem, type PaginatedMemorialResponse } from './memorials';

export interface AccountProfile {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  avatar_url: string | null;
  has_usable_password: boolean;
  is_superuser?: boolean;
  updated_at: string;
}

export type CharityEventStatus = 'pending' | 'assigned' | 'scheduled' | 'completed' | 'cancelled';

export interface OwnedCharityEvent {
  code: string;
  purpose: CharityPurpose;
  kind_name: string;
  variant_name: string;
  unit_label: string;
  kind_photo_url: string | null;
  package_label: string;
  target_label: string;
  quantity: number;
  status: CharityEventStatus;
  is_live: boolean;
  awaiting_confirmation: boolean;
  address: string;
  coordinates: { latitude: number; longitude: number } | null;
  map_url: string | null;
  scheduled_for: string | null;
  completed_at: string | null;
  donor_name: string;
  donor_display_name: string;
  show_donor_name: boolean;
  is_shared: boolean;
  is_discoverable: boolean;
  contact_phone: string;
  intention_text: string;
  wish_type: WishType;
  unit_price: string;
  total_amount: string;
  currency: string;
  proof_url: string | null;
  proof_photos: CharityProofPhoto[];
  proof_note: string;
  visitor_message: VisitorMessageCode;
  visitor_prayer: number | null;
  memorial_code: string | null;
  created_at: string;
}

export type NotificationFilter = 'all' | 'unread' | 'read';

export interface AccountNotification {
  id: number;
  notification_type: string;
  title: string;
  message: string;
  related_screen: string;
  related_params: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationPageResponse {
  count: number;
  next: string | null;
  previous: string | null;
  counts?: Record<NotificationFilter, number>;
  results: AccountNotification[];
}

export interface UpdateAccountProfileInput {
  first_name: string;
  last_name: string;
  phone_number: string;
  avatar?: File | null;
  remove_avatar?: boolean;
}

function firstString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const nested = firstString(item);
      if (nested) return nested;
    }
  }
  return null;
}

export function normalizeAssetUrl(raw: string | null | undefined, cacheKey?: string): string | null {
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
  if (!cacheKey) return relative;
  const sep = relative.includes('?') ? '&' : '?';
  return `${relative}${sep}v=${encodeURIComponent(cacheKey)}`;
}

export function parseAccountApiError(
  error: unknown,
  fallback = 'İşlem tamamlanamadı. Lütfen bilgilerinizi kontrol edip tekrar deneyin.',
): string {
  if (error instanceof ApiError) {
    const data = error.data;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const record = data as Record<string, unknown>;
      if (Array.isArray(record.errors) && record.errors.length > 0) {
        return authError(error);
      }
      const detail =
        firstString(record.detail)
        ?? firstString(record.non_field_errors)
        ?? firstString(record.__all__);
      if (detail) return detail;

      for (const value of Object.values(record)) {
        const msg = firstString(value);
        if (msg) return msg;
      }
    }

    if (error.status === 429) return 'Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.';
    if (error.status >= 500) return 'Sunucuda geçici bir hata oluştu. Lütfen tekrar deneyin.';
  }

  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export function fetchAccountProfile(signal?: AbortSignal) {
  return apiJson<AccountProfile>('/api/accounts/me/', { signal, cache: 'no-store' });
}

export function updateAccountProfile(input: UpdateAccountProfileInput) {
  if (input.remove_avatar) {
    return apiJson<AccountProfile>('/api/accounts/me/', {
      method: 'PATCH',
      json: {
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        phone_number: input.phone_number.trim(),
        avatar: null,
      },
    });
  }

  if (input.avatar) {
    const form = new FormData();
    form.set('first_name', input.first_name.trim());
    form.set('last_name', input.last_name.trim());
    form.set('phone_number', input.phone_number.trim());
    form.set('avatar', input.avatar);
    return apiJson<AccountProfile>('/api/accounts/me/', {
      method: 'PATCH',
      body: form,
    });
  }

  return apiJson<AccountProfile>('/api/accounts/me/', {
    method: 'PATCH',
    json: {
      first_name: input.first_name.trim(),
      last_name: input.last_name.trim(),
      phone_number: input.phone_number.trim(),
    },
  });
}

export async function changeAccountPassword(input: { current_password?: string; new_password: string }) {
  const response = await apiFetch('/_allauth/browser/v1/account/password/change', {
    method: 'POST',
    json: input,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data);
  }
}

export async function requestAccountDeletionCode() {
  const response = await apiFetch('/api/accounts/me/deletion/', {
    method: 'POST',
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data);
  }
}

export async function confirmAccountDeletion(input: { code: string; confirmed: boolean }) {
  const response = await apiFetch('/api/accounts/me/deletion/', {
    method: 'DELETE',
    json: input,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data);
  }
}

export function fetchMyMemorialsPage(page = 1, signal?: AbortSignal) {
  const path: `/api/${string}` = page > 1 ? `/api/memorials/mine/?page=${page}` : '/api/memorials/mine/';
  return apiJson<PaginatedMemorialResponse<MemorialListItem>>(path, { signal, cache: 'no-store' });
}

export function fetchMyCharityEventsPage(page = 1, signal?: AbortSignal) {
  const path: `/api/${string}` = page > 1 ? `/api/charity-events/?page=${page}` : '/api/charity-events/';
  return apiJson<PaginatedMemorialResponse<OwnedCharityEvent>>(path, { signal, cache: 'no-store' });
}

export function fetchMyCharityEventDetail(code: string, signal?: AbortSignal) {
  return apiJson<OwnedCharityEvent>(`/api/charity-events/${encodeURIComponent(code)}/`, {
    signal,
    cache: 'no-store',
  });
}

export function fetchNotificationsPage(
  { status, page = 1 }: { status: NotificationFilter; page?: number },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ status });
  if (page > 1) params.set('page', String(page));
  return apiJson<NotificationPageResponse>(`/api/notifications/?${params}`, {
    signal,
    cache: 'no-store',
  });
}

export function markNotificationRead(id: number) {
  return apiJson<AccountNotification>(`/api/notifications/${id}/read/`, {
    method: 'PATCH',
  });
}

export function markAllNotificationsRead() {
  return apiJson<{ updated_count: number }>('/api/notifications/read-all/', {
    method: 'PATCH',
  });
}

export const NOTIFICATIONS_PAGE_SIZE = 20;
export const NOTIFICATIONS_UPDATED_EVENT = 'rahmet:notifications-updated';

const notificationDateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});

export function emitNotificationsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
  }
}

export function fetchUnreadNotificationsCount(signal?: AbortSignal) {
  return apiJson<{ unread_count: number }>('/api/notifications/unread-count/', {
    signal,
    cache: 'no-store',
  });
}

export function formatNotificationRelativeTime(iso: string): string {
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
  return notificationDateFormat.format(date);
}

export function resolveNotificationHref(notif: AccountNotification): string | null {
  const code = typeof notif.related_params?.code === 'string' ? notif.related_params.code : '';
  if (notif.related_screen === 'memorial-detail' && code) {
    return `/anilar/${encodeURIComponent(code)}`;
  }
  if (notif.related_screen === 'charity-event-detail' && code) {
    return `/hayir/${encodeURIComponent(code)}`;
  }
  if (notif.related_screen === 'charity-event-create') {
    const deceasedCode = typeof notif.related_params?.deceased_code === 'string'
      ? notif.related_params.deceased_code
      : '';
    return deceasedCode ? `/hayir/olustur?ani=${encodeURIComponent(deceasedCode)}` : '/hayir/olustur';
  }
  return null;
}
