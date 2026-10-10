import type { ApiNews, ApiTemplate, ApiVideoTemplate } from '@/api/types';
import type { NewsItem } from '@/components/news-data';
import type { TemplateCategory, TemplateItem } from '@/components/template-flow';

function asText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && 'text' in value) {
    return String((value as { text?: unknown }).text ?? '').trim();
  }
  return '';
}

/** Keep the API category value as-is so filtering matches backend data. */
export function mapTemplateCategory(_name: string, apiCategory?: string): TemplateCategory {
  const category = apiCategory?.trim();
  return category || 'General';
}

function firstImageUrl(template: ApiTemplate): string | null {
  if (template.imageUrl) return template.imageUrl;
  const nested = template.images?.find((item) => item.image || item.imageUrl);
  return nested?.image || nested?.imageUrl || null;
}

export function mapApiTemplate(template: ApiTemplate): TemplateItem | null {
  const image = firstImageUrl(template);
  if (!image) return null;
  const title = template.name?.trim() || asText(template.title) || 'Template';
  const detail = template.defaultText?.trim() || asText(template.title) || title;
  return {
    id: template._id,
    title,
    detail,
    category: mapTemplateCategory(title, template.category),
    image: { uri: image },
    previewImage: { uri: image },
  };
}

function formatNewsDate(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function splitBody(description?: string) {
  if (!description) return [];
  return description
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function mapApiNews(item: ApiNews): NewsItem | null {
  if (!item.newsHeading || !item.image) return null;
  const body = splitBody(item.newsDescription);
  return {
    id: item._id,
    title: item.newsHeading,
    date: formatNewsDate(item.createdAt),
    badge: 'Latest News',
    source: 'PracharPost',
    image: { uri: item.image },
    summary: item.subHeading?.trim() || body[0] || item.newsHeading,
    body: body.length ? body : [item.subHeading || item.newsHeading],
  };
}

export function mapApiVideoTemplate(item: ApiVideoTemplate): TemplateItem | null {
  if (item.isActive === false) return null;
  const image = item.thumbnailUrl;
  if (!image) return null;
  const title = item.name?.trim() || 'Video Template';
  return {
    id: item._id,
    title,
    detail: item.description?.trim() || title,
    category: mapTemplateCategory(title, item.category),
    image: { uri: image },
    previewImage: { uri: image },
  };
}
