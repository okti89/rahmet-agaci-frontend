import { toast } from 'sonner';

const FLASH_TOAST_STORAGE_KEY = 'rahmet_flash_toast_v1';
const FLASH_TOAST_MAX_AGE_MS = 20_000;

interface FlashToastPayload {
  message: string;
  description?: string;
  savedAt: number;
}

/** Shows a global success toast notification. */
export function notifySuccess(message: string, description?: string): void {
  toast.success(message, description ? { description } : undefined);
}

/** Queues a success toast to display after a full-page redirect. */
export function queueSuccessToast(message: string, description?: string): void {
  try {
    if (typeof window === 'undefined') return;
    const payload: FlashToastPayload = {
      message,
      description,
      savedAt: Date.now(),
    };
    window.sessionStorage.setItem(FLASH_TOAST_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore sessionStorage restrictions in private browsing modes.
  }
}

/** Flushes any queued flash toast on page mount if it has not expired. */
export function flushPendingToast(): void {
  try {
    if (typeof window === 'undefined') return;
    const raw = window.sessionStorage.getItem(FLASH_TOAST_STORAGE_KEY);
    if (!raw) return;
    window.sessionStorage.removeItem(FLASH_TOAST_STORAGE_KEY);
    const parsed = JSON.parse(raw) as Partial<FlashToastPayload>;
    if (
      typeof parsed?.message === 'string'
      && parsed.message.trim()
      && typeof parsed.savedAt === 'number'
      && Date.now() - parsed.savedAt <= FLASH_TOAST_MAX_AGE_MS
    ) {
      notifySuccess(parsed.message, typeof parsed.description === 'string' ? parsed.description : undefined);
    }
  } catch {
    // Ignore malformed or restricted sessionStorage state.
  }
}
