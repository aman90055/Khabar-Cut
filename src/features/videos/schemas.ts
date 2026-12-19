import { z } from 'zod';

const optionalNullableString = z
  .string()
  .optional()
  .nullable()
  .transform((val) => (val && val.trim().length > 0 ? val.trim() : null));

export const videoStatusEnum = z.enum(['DRAFT', 'PROCESSING', 'PUBLISHED', 'ARCHIVED']);
export const reelMediaTypeEnum = z.enum(['MP4', 'YOUTUBE', 'HLS']);
export const reelAspectRatioEnum = z.enum(['9:16', '4:5', '16:9']);

export const createVideoSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(250),
  slug: z.string().optional(),
  description: optionalNullableString,
  videoUrl: z.string().url('Valid video or reel URL is required'),
  thumbnailUrl: z
    .string()
    .optional()
    .nullable()
    .refine((val) => !val || val.trim() === '' || /^https?:\/\//i.test(val.trim()), {
      message: 'Valid thumbnail URL is required',
    })
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
  duration: z.coerce.number().int().min(1).max(3600).optional().nullable(),
  categoryId: optionalNullableString,
  authorId: optionalNullableString,
  articleId: optionalNullableString,
  ctaLabel: optionalNullableString,
  aspectRatio: reelAspectRatioEnum.default('9:16'),
  mediaType: reelMediaTypeEnum.default('MP4'),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  status: videoStatusEnum.default('PUBLISHED'),
  isFeatured: z.boolean().default(false),
});

export const updateVideoSchema = createVideoSchema.partial().extend({
  id: z.string().min(1),
});

export const videoFilterSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(50).default(20),
  status: videoStatusEnum.optional(),
  categoryId: z.string().optional(),
  categorySlug: z.string().optional(),
  featured: z.boolean().optional(),
  search: z.string().optional(),
});

// Semantic Reels aliases
export const createReelSchema = createVideoSchema;
export const updateReelSchema = updateVideoSchema;
export const reelFilterSchema = videoFilterSchema;
