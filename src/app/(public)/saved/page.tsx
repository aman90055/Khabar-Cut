import type { Metadata } from 'next';
import { SavedArticlesClient } from '@/components/public/saved-articles-client';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'सहेजी गई खबरें व इतिहास',
  description: 'अपनी सहेजी गई (बुकमार्क) खबरें और हाल में पढ़े गए लेख एक जगह देखें — Khabar Cut।',
  alternates: { canonical: `${siteConfig.url}/saved` },
  robots: { index: false, follow: true },
};

export default function SavedPage() {
  return <SavedArticlesClient />;
}
