import { apiJson } from './api';

export interface GuideCategory {
  name: string;
  slug: string;
}

export interface GuideSource {
  title: string;
  url: string;
  checked_on: string | null;
}

export interface GuideArticleSummary {
  slug: string;
  title: string;
  summary: string;
  category: GuideCategory;
  cover_image: string | null;
  cover_alt_text: string;
  published_at: string | null;
}

export interface GuideArticleDetail extends GuideArticleSummary {
  body: string;
  sources: GuideSource[];
  show_charity_link: boolean;
  updated_at: string;
}

export interface PaginatedGuideResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: GuideArticleSummary[];
}

export const GUIDES_PAGE_SIZE = 20;

const guideDateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});

export function normalizeGuideCoverUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      const parsed = new URL(raw);
      return `${parsed.pathname}${parsed.search}` || null;
    } catch {
      return raw;
    }
  }
  return raw;
}

export function formatGuideDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return guideDateFormat.format(date);
}

export function estimateReadingMinutes(markdown: string): number {
  const plainText = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~\-|]+/g, ' ')
    .trim();
  if (!plainText) return 1;
  const wordCount = plainText.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(wordCount / 200));
}

export function fetchGuideCategories(signal?: AbortSignal) {
  return apiJson<GuideCategory[]>('/api/guides/categories/', { signal });
}

export function fetchGuideArticles(
  { category, page = 1 }: { category?: string; page?: number },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (category?.trim()) params.set('category', category.trim());
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  const path: `/api/${string}` = query ? `/api/guides/articles/?${query}` : '/api/guides/articles/';
  return apiJson<PaginatedGuideResponse>(path, { signal });
}

export function fetchGuideArticleDetail(slug: string, signal?: AbortSignal) {
  return apiJson<GuideArticleDetail>(`/api/guides/articles/${encodeURIComponent(slug)}/`, { signal });
}
