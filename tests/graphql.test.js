import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

let app;
let apollo;
let io;

beforeAll(async () => {
    ({ app, apollo, io } = await createApp());
});

afterAll(async () => {
    await apollo.stop();
    io.close();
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

    it('lists the three services with configurator options', async () => {
        const res = await gql('{ services { key slug fromPrice options } }');
        expect(res.body.data.services.map((s) => s.slug)).toEqual(['house-cleaning', 'car-detailing', 'dump-run']);
        expect(res.body.data.services[0].options.properties).toHaveLength(5);
    });

    it('prices a guest quote on the server', async () => {
        const res = await gql(
            'query($input: QuoteInput!) { quote(input: $input) { subtotal tax total taxLabel lines { label amount } } }',
            { input: { category: 'house', config: { property: 'two', scope: 'full', baths: 3 } } },
        );
        expect(res.body.data.quote).toMatchObject({ subtotal: 284, tax: 42.6, total: 326.6, taxLabel: 'HST (NL) 15%' });
    });

    it('rejects unknown services', async () => {
        const res = await gql('query { quote(input: { category: "boat", config: {} }) { total } }');
        expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    });

    it('returns 14 bookable days with Sundays closed', async () => {
        const res = await gql('{ availability { date closed slots { time available } } }');
        const days = res.body.data.availability;
        expect(days).toHaveLength(14);
        const open = days.find((d) => !d.closed);
        expect(open.slots).toHaveLength(6);
        expect(days.filter((d) => d.closed).every((d) => d.slots.length === 0)).toBe(true);
    });

    it('booking mutations require auth', async () => {
        const res = await gql('mutation { cancelBooking(id: "x") { id } }');
        expect(res.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    });

    it('contact form validates input', async () => {
        const res = await gql('mutation { submitContact(input: { name: "", email: "x", topic: "Other", message: "hi" }) { ticket } }');
        expect(res.body.errors[0].message).toBe('Please add your name.');
    });

    it('contact form rejects a bad phone number', async () => {
        const res = await gql('mutation { submitContact(input: { name: "Sam Ryan", email: "sam@example.com", phone: "555", topic: "Other", message: "hello there" }) { ticket } }');
        expect(res.body.errors[0].message).toMatch(/phone number/);
    });

    it('sign-up rejects a weak password before calling Supabase', async () => {
        const res = await gql('mutation { signUp(email: "p@example.com", password: "short", fullName: "Piyush Singh") { user { id } } }');
        expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
        expect(global.__SUPABASE_MOCK__.auth.signUp).not.toHaveBeenCalled();
    });

    it('updating a phone rejects an invalid number', async () => {
        const res = await gql('mutation { addPhone(input: { number: "12", type: "Primary" }) { id } }', {}, 'test-token');
        expect(res.body.errors[0].message).toMatch(/10-digit/);
    });
});


describe('cron endpoint', () => {
    it('rejects calls without the cron secret', async () => {
        const res = await request(app).get('/cron/reminders');
        expect(res.status).toBe(401);
    });
});
