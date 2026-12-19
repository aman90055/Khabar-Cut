'use client';

import * as React from 'react';

const DEFAULT_FALLBACK_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80';

interface NewsImageProps {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  eager?: boolean;
}

export function NewsImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  priority = false,
  eager = false,
}: NewsImageProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const resolvedSrc = src && src !== failedSrc ? src : DEFAULT_FALLBACK_IMG;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={priority || eager ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      onError={() => {
        if (resolvedSrc !== DEFAULT_FALLBACK_IMG) {
          setFailedSrc(resolvedSrc);
        }
      }}
      className={className}
    />
  );
}
