const { redis } = require('./redis');

const DEFAULT_TTL = 300; // seconds

const cacheService = {
    generateKey: (...parts) => ['tidyrun', ...parts].join(':'),

    async get(key) {
        try {
            const value = await redis.get(key);
            return value ? JSON.parse(value) : null;
        } catch {
            return null;
        }
    },

    async set(key, value, ttl = DEFAULT_TTL) {
        try {
            await redis.set(key, JSON.stringify(value), 'EX', ttl);
        } catch { /* cache is best-effort */ }
    },

    async delete(key) {
        try {
            await redis.del(key);
        } catch { /* ignore */ }
    },
};

module.exports = { cacheService };
