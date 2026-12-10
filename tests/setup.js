import { vi } from 'vitest';

const TEST_USER = { id: 'db70b6f1-f409-4d0f-be34-0535a151d82d', email: 'test@example.com' };

// Chainable query-builder mock: supabase.from(...).select(...).eq(...) etc.
const createMockChain = (data = null, error = null) => {
    const chain = {
        then: (resolve) => Promise.resolve({ data, error }).then(resolve),
    };
    ['select', 'insert', 'update', 'delete', 'upsert', 'eq', 'neq', 'in', 'is', 'gte', 'lte', 'order', 'limit', 'range']
        .forEach((m) => { chain[m] = vi.fn(() => chain); });
    chain.single = vi.fn(() => chain);
    chain.maybeSingle = vi.fn(() => chain);
    return chain;
};

const mockSupabaseClient = {
    from: vi.fn(() => createMockChain()),
    rpc: vi.fn(() => createMockChain()),
    auth: {
        signUp: vi.fn(),
        signInWithPassword: vi.fn(),
        getUser: vi.fn().mockResolvedValue({ data: { user: TEST_USER }, error: null }),
        admin: { getUserById: vi.fn().mockResolvedValue({ data: { user: TEST_USER }, error: null }) },
    },
};

global.__TEST_USER__ = TEST_USER;
global.__SUPABASE_MOCK__ = mockSupabaseClient;
