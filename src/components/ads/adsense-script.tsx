import Script from 'next/script';

const RAW_ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim();
const ADSENSE_CLIENT =
  RAW_ADSENSE_CLIENT &&
  RAW_ADSENSE_CLIENT !== 'ca-pub-XXXXXXXXXXXXXXXX' &&
  RAW_ADSENSE_CLIENT.startsWith('ca-pub-')
    ? RAW_ADSENSE_CLIENT
    : 'ca-pub-4830449684268109';

export function AdSenseScript() {
  return (
    <>
      <meta name="google-adsense-account" content={ADSENSE_CLIENT} />
      <Script
        id="google-adsense"
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
        strategy="lazyOnload"
        crossOrigin="anonymous"
      />
    </>
  );
}
