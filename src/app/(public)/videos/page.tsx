import { permanentRedirect } from 'next/navigation';

interface VideosRedirectProps {
  searchParams: Promise<{ id?: string; reel?: string; category?: string }>;
}

export default async function VideosRedirectPage({ searchParams }: VideosRedirectProps) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  if (params.reel || params.id) qs.set('reel', params.reel || params.id || '');
  if (params.category) qs.set('category', params.category);

  const queryStr = qs.toString() ? `?${qs.toString()}` : '';
  permanentRedirect(`/reels${queryStr}`);
}
