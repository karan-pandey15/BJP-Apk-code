import { apiRequest } from '@/api/client';
import { mapApiNews, mapApiTemplate, mapApiVideoTemplate } from '@/api/mappers';
import type {
  ApiBannersResponse,
  ApiNews,
  ApiNewsResponse,
  ApiSettings,
  ApiTemplatesResponse,
  ApiVideoTemplatesResponse,
} from '@/api/types';
import type { NewsItem } from '@/components/news-data';
import type { TemplateItem } from '@/components/template-flow';

export async function fetchTemplates(): Promise<TemplateItem[]> {
  const data = await apiRequest<ApiTemplatesResponse>('/templates?limit=100');
  return (data.templates ?? []).map(mapApiTemplate).filter((item): item is TemplateItem => item !== null);
}

export async function fetchNews(): Promise<NewsItem[]> {
  const data = await apiRequest<ApiNewsResponse>('/news');
  return (data.news ?? [])
    .filter((item) => item.isActive !== false)
    .map(mapApiNews)
    .filter((item): item is NewsItem => item !== null);
}

/** GET /news/:id — full article payload */
export async function fetchNewsById(id: string): Promise<NewsItem> {
  const data = await apiRequest<ApiNews | { news: ApiNews }>(`/news/${encodeURIComponent(id)}`);
  const raw =
    data && typeof data === 'object' && 'news' in data && (data as { news: ApiNews }).news
      ? (data as { news: ApiNews }).news
      : (data as ApiNews);
  const mapped = mapApiNews(raw);
  if (!mapped) throw new Error('News article not found.');
  return mapped;
}

export async function fetchVideoTemplates(): Promise<TemplateItem[]> {
  const data = await apiRequest<ApiVideoTemplatesResponse>('/video-templates');
  return (data.videoTemplates ?? [])
    .map(mapApiVideoTemplate)
    .filter((item): item is TemplateItem => item !== null);
}

export async function fetchSettings(): Promise<ApiSettings> {
  return apiRequest<ApiSettings>('/settings');
}

export async function fetchBanners(): Promise<unknown[]> {
  const data = await apiRequest<ApiBannersResponse>('/banners');
  return data.banners ?? [];
}
