const Redis = require('ioredis');

let redis;

if (process.env.VITEST === 'true') {
    redis = {
        get: async () => null,
        set: async () => 'OK',
        del: async () => 1,
        keys: async () => [],
        on: () => { },
    };
} else {
    redis = process.env.REDIS_URL
        ? new Redis(process.env.REDIS_URL, { lazyConnect: true })
        : new Redis({
            host: process.env.REDIS_HOST || '127.0.0.1',
            port: process.env.REDIS_PORT || 6379,
            lazyConnect: true,
            retryStrategy: (times) => Math.min(times * 50, 2000),
            maxRetriesPerRequest: 3
        });

    redis.on('error', (err) => console.error('Redis connection error:', err.message));
    redis.on('connect', () => console.log('Connected to Redis'));
}

module.exports = { redis };
