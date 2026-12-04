type ApiPath = `/api/${string}` | `/_allauth/browser/v1/${string}`;
type ApiOptions = RequestInit & { json?: unknown };

const sessionPath = '/_allauth/browser/v1/auth/session';
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS', 'TRACE']);

let csrfRequest: Promise<void> | undefined;

function readCsrfCookie() {
  return document.cookie.split(';').map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith('csrftoken='))?.slice('csrftoken='.length);
}

export async function getCsrfToken() {
  const existing = readCsrfCookie();
  if (existing) return existing;

  // An unauthenticated Allauth session returns 401 and still sets the CSRF cookie.
  csrfRequest ??= fetch(sessionPath, { credentials: 'same-origin', cache: 'no-store' })
    .then(() => undefined)
    .finally(() => { csrfRequest = undefined; });

  await csrfRequest;
  const token = readCsrfCookie();
  if (!token) throw new Error('Güvenlik doğrulaması başlatılamadı.');
  return token;
}

export class ApiError extends Error {
  constructor(readonly status: number, readonly data: unknown) {
    super(`API isteği başarısız (${status}).`);
    this.name = 'ApiError';
  }
}

export async function apiFetch(path: ApiPath, { json, ...options }: ApiOptions = {}) {
  const url = new URL(path, window.location.origin);
  if (url.origin !== window.location.origin || !/^\/(api\/|_allauth\/browser\/v1\/)/.test(url.pathname)) {
    throw new Error('Geçersiz API yolu.');
  }

  const headers = new Headers(options.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');

  const method = (options.method ?? 'GET').toUpperCase();
  if (!safeMethods.has(method) && !headers.has('X-CSRFToken')) {
    headers.set('X-CSRFToken', await getCsrfToken());
  }

  let body = options.body;
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(json);
  }

  return fetch(url, { ...options, headers, method, body, credentials: 'same-origin' });
}

export async function apiJson<T>(path: ApiPath, options?: ApiOptions): Promise<T> {
  const response = await apiFetch(path, options);
  if (!response.ok) {
    throw new ApiError(response.status, await response.json().catch(() => null));
  }

  return response.json() as Promise<T>;
}
