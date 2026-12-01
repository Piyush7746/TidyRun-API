const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL || 'http://localhost:54321';
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const clientOptions = { auth: { autoRefreshToken: false, persistSession: false } };

// Vitest: vi.mock can't intercept CommonJS require, so tests inject a mock via a global.
if (process.env.VITEST === 'true' && global.__SUPABASE_MOCK__) {
    const mock = global.__SUPABASE_MOCK__;
    module.exports = { supabase: mock, createAdminClient: () => mock, createAnonClient: () => mock };
} else {
    if (!process.env.SUPABASE_URL || !(serviceRoleKey || anonKey)) {
        console.error('Missing Supabase URL or Key');
    }

    // Server-side client (service role: bypasses RLS, never expose to the browser)
    const supabase = createClient(supabaseUrl, serviceRoleKey || anonKey || 'dummy', clientOptions);

    const createAdminClient = () =>
        createClient(supabaseUrl, serviceRoleKey || anonKey || 'dummy', clientOptions);

    // Anon client, used to verify user access tokens
    const createAnonClient = () => createClient(supabaseUrl, anonKey || 'dummy', clientOptions);

    module.exports = { supabase, createAdminClient, createAnonClient };
}
