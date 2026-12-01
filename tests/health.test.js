import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index.js';

describe('Health', () => {
    it('GET /health returns ok', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: 'ok' });
    });

    it('rejects protected routes without a token', async () => {
        const res = await request(app).get('/api/profile');
        expect(res.status).toBe(401);
    });

    it('returns the profile with a valid token', async () => {
        const res = await request(app).get('/api/profile').set('Authorization', 'Bearer test-token');
        expect(res.status).toBe(200);
        expect(res.body.user.id).toBe(global.__TEST_USER__.id);
    });
});
