import type { Metadata } from 'next';
import { Suspense } from 'react';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { ContactClient } from '@/components/contact/contact-client';

export const metadata: Metadata = {
  title: 'संपर्क करें — न्यूज़ टिप, संशोधन व विज्ञापन',
  description:
    'खबर कट संपादकीय डेस्क को स्थानीय समाचार टिप, तथ्य संशोधन, प्रेस विज्ञप्ति या विज्ञापन पूछताछ सीधे भेजें।',
  alternates: { canonical: `${siteConfig.url}/contact` },
  openGraph: {
    title: 'संपर्क करें | Khabar Cut',
    description: 'समाचार टिप, प्रेस विज्ञप्ति व विज्ञापन पूछताछ के लिए सीधे संपर्क करें।',
    url: `${siteConfig.url}/contact`,
    type: 'website',
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — संपर्क करें' }],
  },
};

export default function ContactPage() {
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'संपर्क करें', item: `${siteConfig.url}/contact` },
    ],
  };

  return (
    <main className="bg-[#F7F8FA] dark:bg-transparent min-h-[75vh]">
      <h1 className="sr-only">खबर कट से संपर्क करें — न्यूज़ टिप, संशोधन व विज्ञापन</h1>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <Suspense
        fallback={
          <div className="py-20 text-center text-sm text-[#727B89]">
            संपर्क फ़ॉर्म लोड हो रहा है...
          </div>
        }
      >
        <ContactClient />
      </Suspense>
    </main>
  );
}
