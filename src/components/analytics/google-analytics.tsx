import Script from 'next/script';

const GA_ID_PATTERN = /^G-[A-Z0-9]+$/i;

export function GoogleAnalytics() {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  if (!measurementId || !GA_ID_PATTERN.test(measurementId)) {
    return null;
  }

  const safeId = encodeURIComponent(measurementId);
  const initScript = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${measurementId}');`;

  return (
    <>
      <Script
        id="ga-gtag-src"
        src={`https://www.googletagmanager.com/gtag/js?id=${safeId}`}
        strategy="lazyOnload"
      />
      <Script
        id="ga-gtag-init"
        strategy="lazyOnload"
        dangerouslySetInnerHTML={{ __html: initScript }}
      />
    </>
  );
}
