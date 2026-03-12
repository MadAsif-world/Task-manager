import logger from '../utils/logger';

const redisUrl = process.env.REDIS_URL;

// In-memory cache fallback when Redis is not configured
class InMemoryCache {
  private cache: Map<string, { value: string; expiry?: number }> = new Map();

  async get(key: string): Promise<string | null> {
    const item = this.cache.get(key);
    if (!item) return null;
    if (item.expiry && Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }
    return item.value;
  }

  async set(key: string, value: string, _mode?: string, _flag?: string, ttl?: number): Promise<'OK'> {
    this.cache.set(key, {
      value,
      expiry: ttl ? Date.now() + ttl * 1000 : undefined,
    });
    return 'OK';
  }

  async setex(key: string, seconds: number, value: string): Promise<'OK'> {
    this.cache.set(key, {
      value,
      expiry: Date.now() + seconds * 1000,
    });
    return 'OK';
  }

  async del(key: string): Promise<number> {
    return this.cache.delete(key) ? 1 : 0;
  }

  async exists(key: string): Promise<number> {
    const item = this.cache.get(key);
    if (!item) return 0;
    if (item.expiry && Date.now() > item.expiry) {
      this.cache.delete(key);
      return 0;
    }
    return 1;
  }

  on(_event: string, _callback: Function) {
    // No-op for in-memory cache
  }
}

let redis: any;

if (redisUrl) {
  // Use real Redis/Upstash
  const Redis = require('ioredis');

  redis = new Redis(redisUrl, {
    maxRetriesPerRequest: 3,
    retryStrategy(times: number) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    reconnectOnError(err: Error) {
      logger.error('Redis connection error:', err);
      return true;
    },
    // Upstash requires TLS
    tls: redisUrl.startsWith('rediss://') ? {} : undefined,
  });

  redis.on('connect', () => {
    logger.info('Redis connected successfully');
  });

  redis.on('error', (err: Error) => {
    logger.error('Redis error:', err);
  });
} else {
  // Use in-memory cache
  logger.info('Redis URL not configured, using in-memory cache');
  redis = new InMemoryCache();
}

export default redis;
