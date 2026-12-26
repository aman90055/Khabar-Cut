import { z } from 'zod';
import type { Newsletter, Subscriber } from '@prisma/client';
import { 
  createNewsletterSchema, 
  updateNewsletterSchema, 
  subscribeSchema, 
  unsubscribeSchema, 
  newsletterFilterSchema,
  subscriberFilterSchema
} from './schemas';

export type NewsletterWithStats = Newsletter;

export type SubscriberWithPreferences = Subscriber;

export type CreateNewsletterInput = z.infer<typeof createNewsletterSchema>;
export type UpdateNewsletterInput = z.infer<typeof updateNewsletterSchema>;
export type SubscribeInput = z.infer<typeof subscribeSchema>;
export type UnsubscribeInput = z.infer<typeof unsubscribeSchema>;
export type NewsletterFilters = z.infer<typeof newsletterFilterSchema>;
export type SubscriberFilters = z.infer<typeof subscriberFilterSchema>;
