const { supabase } = require('./supabase');
const { TAX_FALLBACK } = require('./catalog');

const TTL_MS = 10 * 60 * 1000;
let cached = null;
let cachedAt = 0;

// Tax rates keyed by province code. Read from `tax_rates` so rates change without a deploy;
// falls back to the built-in table if the DB can't be read (e.g. migration not applied yet).
async function getTaxRates() {
    if (cached && Date.now() - cachedAt < TTL_MS) return cached;
    try {
        const { data, error } = await supabase.from('tax_rates').select('code, name, type, rate');
        if (error) throw error;
        if (!Array.isArray(data) || data.length === 0) throw new Error('tax_rates is empty');
        cached = Object.fromEntries(data.map((r) => [r.code, { name: r.name, type: r.type, rate: Number(r.rate) }]));
    } catch (err) {
        if (!cached) console.warn('[tax] using built-in tax table:', err.message);
        cached = cached || TAX_FALLBACK;
    }
    cachedAt = Date.now();
    return cached;
}

async function getTax(province) {
    const rates = await getTaxRates();
    const code = rates[province] ? province : 'NL';
    return { code, ...rates[code] };
}

// Returns { code, percentOff } or null if the code isn't valid right now.
async function findPromo(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return null;
    const { data, error } = await supabase
        .from('promo_codes')
        .select('code, percent_off, active, expires_at')
        .eq('code', clean)
        .maybeSingle();
    if (error || !data || !data.active) return null;
    if (data.expires_at && new Date(data.expires_at) < new Date()) return null;
    return { code: data.code, percentOff: Number(data.percent_off) };
}

module.exports = { getTaxRates, getTax, findPromo };
