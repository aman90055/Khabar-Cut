export interface RateLimiterOptions {
  maxTokens: number;
  refillRate: number; // tokens to add per interval
  refillIntervalMs: number;
  maxBuckets?: number; // bounds memory against spoofed-IP floods
}

export class RateLimiter {
  private buckets = new Map<string, { tokens: number; lastRefilled: number }>();
  private maxTokens: number;
  private refillRate: number;
  private refillIntervalMs: number;
  private maxBuckets: number;

  constructor(options: RateLimiterOptions) {
    this.maxTokens = options.maxTokens;
    this.refillRate = options.refillRate;
    this.refillIntervalMs = options.refillIntervalMs;
    this.maxBuckets = options.maxBuckets ?? 5000;
  }

  private evictIfNeeded(now: number) {
    if (this.buckets.size < this.maxBuckets) return;
    const staleBefore = now - this.refillIntervalMs * Math.max(2, this.maxTokens);
    for (const [k, v] of this.buckets) {
      if (v.lastRefilled < staleBefore) {
        this.buckets.delete(k);
      }
      if (this.buckets.size < this.maxBuckets * 0.8) break;
    }
    while (this.buckets.size >= this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }

  public consume(key: string, tokens = 1): { allowed: boolean; retryAfter?: number } {
    const now = Date.now();
    let bucket = this.buckets.get(key);

    if (!bucket) {
      this.evictIfNeeded(now);
      bucket = { tokens: this.maxTokens, lastRefilled: now };
      this.buckets.set(key, bucket);
    } else {
      // Refresh LRU insertion order
      this.buckets.delete(key);
      this.buckets.set(key, bucket);
    }

    // Refill tokens based on time passed
    const timePassed = now - bucket.lastRefilled;
    const refills = Math.floor(timePassed / this.refillIntervalMs);

    if (refills > 0) {
      bucket.tokens = Math.min(this.maxTokens, bucket.tokens + refills * this.refillRate);
      bucket.lastRefilled = bucket.lastRefilled + refills * this.refillIntervalMs;
    }

    if (bucket.tokens >= tokens) {
      bucket.tokens -= tokens;
      return { allowed: true };
    }

    // Calculate retryAfter in seconds
    const missingTokens = tokens - bucket.tokens;
    const nextRefill = bucket.lastRefilled + this.refillIntervalMs;
    const msUntilNextRefill = Math.max(0, nextRefill - now);
    const retryAfter = Math.ceil(
      (msUntilNextRefill + (Math.ceil(missingTokens / this.refillRate) - 1) * this.refillIntervalMs) / 1000
    );

    return {
      allowed: false,
      retryAfter: Math.max(1, retryAfter),
    };
  }
}

export function getClientIp(request: Request): string {
  const vercelIp = request.headers.get('x-vercel-forwarded-for');
  const cfIp = request.headers.get('cf-connecting-ip');
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const raw = vercelIp || cfIp || forwarded || realIp || '127.0.0.1';
  return raw.split(',')[0]?.trim().slice(0, 64) || '127.0.0.1';
}

export function createApiRateLimiter() {
  return new RateLimiter({
    maxTokens: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    refillRate: 10,
    refillIntervalMs: 6000, // Refill 10 tokens every 6 seconds (100 per minute)
  });
}
