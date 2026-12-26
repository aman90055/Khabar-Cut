import { z } from 'zod';
import type { Advertisement } from '@prisma/client';
import { createAdSchema, updateAdSchema, adFilterSchema } from './schemas';

export type AdvertisementWithStats = Advertisement;

export type CreateAdInput = z.infer<typeof createAdSchema>;
export type UpdateAdInput = z.infer<typeof updateAdSchema>;
export type AdFilters = z.infer<typeof adFilterSchema>;
