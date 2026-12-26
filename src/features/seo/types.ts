import { z } from 'zod';
import type { SeoMetadata } from '@prisma/client';
import { seoMetadataSchema, updateSeoSchema } from './schemas';

export type SeoData = SeoMetadata;

export type SeoMetadataInput = z.infer<typeof seoMetadataSchema>;
export type UpdateSeoInput = z.infer<typeof updateSeoSchema>;
