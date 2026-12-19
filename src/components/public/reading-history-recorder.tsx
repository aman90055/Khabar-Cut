'use client';

import * as React from 'react';
import { recordLocalHistory } from '@/lib/reader-store';

interface ReadingHistoryRecorderProps {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  categoryName?: string | null;
  imageUrl?: string | null;
  publishedAt?: string | null;
  readingTime?: number | null;
}

export function ReadingHistoryRecorder(props: ReadingHistoryRecorderProps) {
  const { id, title, slug, categorySlug, categoryName, imageUrl, publishedAt, readingTime } = props;

  React.useEffect(() => {
    const t = setTimeout(() => {
      recordLocalHistory({
        id,
        title,
        slug,
        categorySlug,
        categoryName,
        imageUrl,
        publishedAt,
        readingTime,
      });
    }, 1200);
    return () => clearTimeout(t);
  }, [id, title, slug, categorySlug, categoryName, imageUrl, publishedAt, readingTime]);

  return null;
}
