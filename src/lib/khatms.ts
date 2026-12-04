import { ApiError, apiFetch, apiJson } from './api';

export interface JuzSummary {
  juz_number: number;
  verse_count: number;
  start_surah: number | null;
  start_surah_name: string;
  start_verse: number | null;
  end_surah: number | null;
  end_surah_name: string;
  end_verse: number | null;
}

export interface JuzVerse {
  id: number;
  surah_number: number;
  surah_name: string;
  verse_number: number;
  arabic_text: string;
  audio_url: string;
}

export interface JuzDetail {
  juz_number: number;
  verse_count: number;
  audio_attribution: string;
  verses: JuzVerse[];
}

export interface KhatmLastReadVerse {
  id: number;
  surah_number: number;
  surah_name: string;
  verse_number: number;
}

export interface KhatmJuzSlot {
  juz_number: number;
  status: 'available' | 'claimed' | 'completed';
  reader_name: string;
  is_mine: boolean;
  claimed_at: string | null;
  completed_at: string | null;
  last_read_verse: KhatmLastReadVerse | null;
}

export interface KhatmMyJuzBadge {
  juz_number: number;
  completed: boolean;
}

export interface KhatmSummary {
  share_code: string;
  title: string;
  created_by_name: string;
  is_owner: boolean;
  created_at: string;
  memorial_code?: string | null;
  memorial_name?: string;
  claimed_count: number;
  completed_count: number;
  my_juz_numbers: KhatmMyJuzBadge[];
}

export interface KhatmDetail extends KhatmSummary {
  juz_slots: KhatmJuzSlot[];
}

const khatmsEndpoint = '/api/khatms/';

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

export function parseKhatmApiError(
  error: unknown,
  fallback = 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
): string {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return 'Bu işlem için hesabınıza giriş yapmanız gerekiyor.';
    }
    if (error.data && typeof error.data === 'object' && !Array.isArray(error.data)) {
      const record = error.data as Record<string, unknown>;
      const detail =
        firstString(record.detail)
        ?? firstString(record.title)
        ?? firstString(record.deceased_code)
        ?? firstString(record.last_read_verse)
        ?? firstString(record.non_field_errors);
      if (detail) return detail;
      for (const value of Object.values(record)) {
        const msg = firstString(value);
        if (msg) return msg;
      }
    }
    if (error.status >= 500) {
      return 'Sunucuda geçici bir hata oluştu. Lütfen tekrar deneyin.';
    }
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export async function fetchJuzList(signal?: AbortSignal): Promise<JuzSummary[]> {
  const data = await apiJson<{ results: JuzSummary[] }>(`${khatmsEndpoint}juz/`, { signal });
  return data.results;
}

export function fetchJuzDetail(juzNumber: number, signal?: AbortSignal): Promise<JuzDetail> {
  return apiJson<JuzDetail>(`${khatmsEndpoint}juz/${juzNumber}/`, { signal });
}

export async function fetchMyKhatms(signal?: AbortSignal): Promise<KhatmSummary[]> {
  const data = await apiJson<{ results: KhatmSummary[] }>(khatmsEndpoint, {
    signal,
    cache: 'no-store',
  });
  return data.results;
}

export function createKhatm(payload: { title: string; deceased_code?: string | null }): Promise<KhatmDetail> {
  return apiJson<KhatmDetail>(khatmsEndpoint, {
    method: 'POST',
    json: {
      title: payload.title.trim(),
      ...(payload.deceased_code ? { deceased_code: payload.deceased_code } : {}),
    },
  });
}

export function fetchKhatmDetail(shareCode: string, signal?: AbortSignal): Promise<KhatmDetail> {
  return apiJson<KhatmDetail>(`${khatmsEndpoint}${encodeURIComponent(shareCode)}/`, {
    signal,
    cache: 'no-store',
  });
}

export async function deleteKhatm(shareCode: string): Promise<void> {
  const response = await apiFetch(`${khatmsEndpoint}${encodeURIComponent(shareCode)}/`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data);
  }
}

export function claimKhatmJuz(shareCode: string, juzNumber: number): Promise<KhatmJuzSlot> {
  return apiJson<KhatmJuzSlot>(
    `${khatmsEndpoint}${encodeURIComponent(shareCode)}/juz/${juzNumber}/claim/`,
    { method: 'POST' },
  );
}

export async function releaseKhatmJuz(shareCode: string, juzNumber: number): Promise<void> {
  const response = await apiFetch(
    `${khatmsEndpoint}${encodeURIComponent(shareCode)}/juz/${juzNumber}/claim/`,
    { method: 'DELETE' },
  );
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data);
  }
}

export function updateKhatmJuzProgress(
  shareCode: string,
  juzNumber: number,
  payload: { last_read_verse?: number | null; completed?: boolean },
): Promise<KhatmJuzSlot> {
  return apiJson<KhatmJuzSlot>(
    `${khatmsEndpoint}${encodeURIComponent(shareCode)}/juz/${juzNumber}/progress/`,
    { method: 'PATCH', json: payload },
  );
}
