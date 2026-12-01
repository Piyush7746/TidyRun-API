import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

let app;
let apollo;

beforeAll(async () => {
    ({ app, apollo } = await createApp());
});

afterAll(async () => {
    await apollo.stop();
});

const gql = (query, variables, token) => {
    const req = request(app).post('/graphql').send({ query, variables });
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

describe('GraphQL API', () => {
    it('GET /health returns ok', async () => {
        const res = await request(app).get('/health');
        expect(res.body).toEqual({ status: 'ok' });
    });

    it('query health', async () => {
        const res = await gql('{ health }');
        expect(res.body.data.health).toBe('ok');
    });

    it('me is null without a token', async () => {
        const res = await gql('{ me { id } }');
        expect(res.body.data.me).toBeNull();
    });

    it('me returns the user with a token', async () => {
        const res = await gql('{ me { id email } }', {}, 'test-token');
        expect(res.body.data.me.id).toBe(global.__TEST_USER__.id);
    });

    it('myProfile requires auth', async () => {
        const res = await gql('{ myProfile { id } }');
        expect(res.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    });
});
