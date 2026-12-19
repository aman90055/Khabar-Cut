import { z } from 'zod';
import { createVideoSchema, updateVideoSchema, videoFilterSchema } from './schemas';

export type VideoStatus = 'DRAFT' | 'PROCESSING' | 'PUBLISHED' | 'ARCHIVED';
export type ReelMediaType = 'MP4' | 'YOUTUBE' | 'HLS';
export type ReelAspectRatio = '9:16' | '4:5' | '16:9';

export type VideoFilters = z.infer<typeof videoFilterSchema>;
export type CreateVideoInput = z.input<typeof createVideoSchema>;
export type UpdateVideoInput = Omit<z.input<typeof updateVideoSchema>, 'id'> & { id?: string };

export type ReelFilters = VideoFilters;
export type CreateReelInput = CreateVideoInput;
export type UpdateReelInput = UpdateVideoInput;

export interface ReelRecord {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  duration: number | null;
  category_id: string | null;
  author_id: string;
  article_id: string | null;
  cta_label: string | null;
  aspect_ratio: string;
  media_type: string;
  sort_order: number;
  status: VideoStatus;
  view_count: number;
  likes_count: number;
  shares_count: number;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  author?: {
    id: string;
    display_name: string;
    slug: string;
    avatar_url?: string | null;
    is_verified?: boolean;
  } | null;
  article?: {
    id: string;
    title: string;
    slug: string;
    category?: {
      slug: string;
    } | null;
  } | null;
}
