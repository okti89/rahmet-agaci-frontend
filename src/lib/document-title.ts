import { useEffect } from 'react';

export const SITE_TITLE = 'Rahmet Ağacı';

/** Formats a page title as `<Page> · Rahmet Ağacı` (or `Rahmet Ağacı` for home). */
export function formatDocumentTitle(title?: string | null): string {
  const trimmed = title?.trim();
  if (!trimmed || trimmed === 'Ana Sayfa' || trimmed === SITE_TITLE) {
    return SITE_TITLE;
  }
  return `${trimmed} · ${SITE_TITLE}`;
}

/** Updates `document.title` and optional `<meta name="description">` when detail data loads. */
export function usePageTitle(title?: string | null, description?: string | null): void {
  useEffect(() => {
    const trimmed = title?.trim();
    if (!trimmed) return;
    document.title = formatDocumentTitle(trimmed);
  }, [title]);

  useEffect(() => {
    const trimmedDesc = description?.trim();
    if (!trimmedDesc) return;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', trimmedDesc);
    }
  }, [description]);
}
