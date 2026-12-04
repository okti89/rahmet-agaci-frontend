import { ApiError, apiFetch, apiJson, getCsrfToken } from './api';

const authPath = '/_allauth/browser/v1/auth';

export interface Profile {
  id?: number;
  email: string;
  first_name: string;
  last_name: string;
  phone_number?: string;
  avatar_url?: string | null;
  has_usable_password?: boolean;
  is_superuser?: boolean;
  updated_at?: string;
}

const cachedProfileKey = 'rahmet_profile_hint_v1';

/**
 * Reads a cached UI profile hint from sessionStorage so authenticated tabs avoid flashing "Giriş Yap".
 */
export function readCachedProfile(): Profile | undefined {
  try {
    const raw = window.sessionStorage.getItem(cachedProfileKey);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<Profile> | null;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.email !== 'string' || !parsed.email) {
      return undefined;
    }
    return {
      id: typeof parsed.id === 'number' ? parsed.id : undefined,
      email: parsed.email,
      first_name: typeof parsed.first_name === 'string' ? parsed.first_name : '',
      last_name: typeof parsed.last_name === 'string' ? parsed.last_name : '',
      is_superuser: Boolean(parsed.is_superuser),
      avatar_url: typeof parsed.avatar_url === 'string' ? parsed.avatar_url : null,
    };
  } catch {
    return undefined;
  }
}

/**
 * Stores or clears a lightweight UI profile snapshot in sessionStorage.
 */
export function writeCachedProfile(profile: Profile | null) {
  try {
    if (!profile) {
      window.sessionStorage.removeItem(cachedProfileKey);
      return;
    }
    window.sessionStorage.setItem(
      cachedProfileKey,
      JSON.stringify({
        id: profile.id,
        email: profile.email,
        first_name: profile.first_name ?? '',
        last_name: profile.last_name ?? '',
        is_superuser: Boolean(profile.is_superuser),
        avatar_url: profile.avatar_url ?? null,
      }),
    );
  } catch {
    // Ignore sessionStorage restrictions in private browsing modes.
  }
}

interface AuthResponse {
  data?: { flows?: { id: string; is_pending?: boolean }[] };
  errors?: { message?: string; param?: string }[];
  meta?: { is_authenticated?: boolean };
}

export type AuthAction = 'login' | 'signup' | 'password/request' | 'password/reset' | 'email/verify';

export function authError(error: unknown) {
  if (!(error instanceof ApiError)) return 'Bağlantı kurulamadı. Lütfen tekrar deneyin.';
  const data = error.data as (AuthResponse & { detail?: string }) | null;
  return data?.errors?.[0]?.message ?? data?.detail ?? (
    error.status === 429 ? 'Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.' : 'İşlem tamamlanamadı. Lütfen tekrar deneyin.'
  );
}

export async function fetchProfile(signal?: AbortSignal) {
  try {
    const profile = await apiJson<Profile>('/api/accounts/me/', { signal, cache: 'no-store' });
    writeCachedProfile(profile);
    return profile;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      writeCachedProfile(null);
      return null;
    }
    throw error;
  }
}

export async function submitAuth(action: AuthAction, json: Record<string, string>) {
  const response = await apiFetch(`${authPath}/${action}`, { method: 'POST', json });
  const data = await response.json().catch(() => null) as AuthResponse | null;
  const verifyEmail = response.status === 401 && (action === 'login' || action === 'signup') &&
    data?.data?.flows?.some(({ id, is_pending }) => id === 'verify_email' && is_pending);
  // Allauth can return an unauthenticated session after completing a password reset or email verification.
  const completed = response.status === 401 && (action === 'password/reset' || action === 'email/verify') &&
    data?.meta?.is_authenticated === false && !data.errors?.length;

  if (!(response.ok && data) && !verifyEmail && !completed) throw new ApiError(response.status, data);
  return verifyEmail ? 'verify' : 'complete';
}

export async function checkResetKey(key: string, signal: AbortSignal) {
  if (!key || !/^[\x21-\x7e]+$/.test(key)) return false;
  const response = await apiFetch(`${authPath}/password/reset`, {
    cache: 'no-store', headers: { 'X-Password-Reset-Key': key }, signal,
  });
  if (response.status === 400 || response.status === 410) return false;
  if (!response.ok) throw new ApiError(response.status, null);
  return true;
}

export async function logout() {
  const response = await apiFetch(`${authPath}/session`, { method: 'DELETE' });
  if (response.ok) {
    writeCachedProfile(null);
    return;
  }
  const data = await response.json().catch(() => null) as AuthResponse | null;
  if (response.status !== 401 || data?.meta?.is_authenticated !== false || data.errors?.length) {
    throw new ApiError(response.status, data);
  }
  writeCachedProfile(null);
}

export async function startGoogleLogin() {
  const { origin, hostname, protocol } = window.location;
  const authOrigin = new URL(import.meta.env.VITE_GOOGLE_AUTH_ORIGIN || origin);
  if (authOrigin.hostname !== hostname || authOrigin.protocol !== protocol || authOrigin.href !== `${authOrigin.origin}/`) {
    throw new Error('Google adresi bu uygulamanın oturum çerezini kullanamıyor.');
  }

  const fields = {
    csrfmiddlewaretoken: await getCsrfToken(),
    provider: 'google',
    process: 'login',
    callback_url: `${origin}/account/provider/callback`,
  };

  // A top-level form submission lets Allauth redirect to Google and retain its OAuth state cookie.
  const form = document.createElement('form');
  form.action = `${authOrigin.origin}${authPath}/provider/redirect`;
  form.method = 'POST';
  form.hidden = true;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}

const pendingAuthNextKey = 'rahmet_auth_next';

function isAuthPathname(pathname: string) {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (
    normalized === '/giris'
    || normalized === '/kayit'
    || normalized === '/parola-sifirlama'
    || normalized.startsWith('/account/')
  );
}

export function sanitizeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;

  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    if (isAuthPathname(parsed.pathname)) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function buildAuthHref(
  target: '/giris' | '/kayit' | '/parola-sifirlama',
  nextPath?: string | null,
): string {
  const safe = sanitizeNextPath(nextPath);
  if (!safe) return target;
  return `${target}?${new URLSearchParams({ next: safe })}`;
}

export function getCurrentReturnPath(): string | null {
  if (typeof window === 'undefined') return null;
  return sanitizeNextPath(`${window.location.pathname}${window.location.search}${window.location.hash}`);
}

export function savePendingAuthNext(nextPath: string | null) {
  try {
    const safe = sanitizeNextPath(nextPath);
    if (safe) window.sessionStorage.setItem(pendingAuthNextKey, safe);
    else window.sessionStorage.removeItem(pendingAuthNextKey);
  } catch {
    // Ignore sessionStorage restrictions in private browsing modes.
  }
}

export function consumePendingAuthNext(): string | null {
  try {
    const stored = window.sessionStorage.getItem(pendingAuthNextKey);
    window.sessionStorage.removeItem(pendingAuthNextKey);
    return sanitizeNextPath(stored);
  } catch {
    return null;
  }
}
