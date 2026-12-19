import type { Metadata } from 'next';
import { OAuthConsentClient } from './OAuthConsentClient';

export const metadata: Metadata = {
  title: 'OAuth अनुमति (Consent) | Khabar Cut',
  description: 'Khabar Cut OAuth 2.1 authorization consent portal.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function OAuthConsentPage({
  searchParams,
}: {
  searchParams: Promise<{ authorization_id?: string }>;
}) {
  const params = await searchParams;
  return (
    <OAuthConsentClient
      key={params.authorization_id || 'no-auth-id'}
      authorizationId={params.authorization_id || null}
    />
  );
}
