import type { Request, Response, NextFunction, RequestHandler } from 'express';

interface RateLimitOptions {
  limit: number;
  windowMs: number;
  message: string;
  maxKeys?: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/** Small in-memory IP limiter for the single-process SQLite deployment. */
export function rateLimitByIp(options: RateLimitOptions): RequestHandler {
  const buckets = new Map<string, Bucket>();
  let requestsSinceSweep = 0;

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    requestsSinceSweep += 1;
    if (requestsSinceSweep >= 128) {
      requestsSinceSweep = 0;
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key);
      }
    }

    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      if (!buckets.has(key) && buckets.size >= (options.maxKeys ?? 10_000)) {
        res.status(429).json({ error: 'Service momentanément très sollicité. Réessayez plus tard.' });
        return;
      }
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    const secondsRemaining = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('RateLimit-Limit', String(options.limit));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
    if (bucket.count >= options.limit) {
      res.setHeader('RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(secondsRemaining));
      res.status(429).json({ error: options.message });
      return;
    }
    bucket.count += 1;
    res.setHeader('RateLimit-Remaining', String(Math.max(0, options.limit - bucket.count)));
    next();
  };
}
