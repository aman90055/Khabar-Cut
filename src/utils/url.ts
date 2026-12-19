import { siteConfig } from '@/config/site';

export function getArticleUrl(categorySlug: string, articleSlug: string): string {
  return `/${categorySlug}/${articleSlug}`;
}

export function getCategoryUrl(slug: string): string {
  return `/${slug}`;
}

export function getAuthorUrl(slug: string): string {
  return `/authors/${slug}`;
}

export function getTagUrl(slug: string): string {
  return `/tag/${slug}`;
}

export function getStateUrl(slug: string): string {
  return `/states/${slug}`;
}

export function getDistrictUrl(slug: string): string {
  return `/districts/${slug}`;
}

export function getAbsoluteUrl(path: string): string {
  const baseUrl = siteConfig.url.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${cleanPath}`;
}

export function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, value.toString());
    }
  });
  const str = queryParams.toString();
  return str ? `?${str}` : '';
}
