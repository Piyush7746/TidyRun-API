// Profile: name, avatar, home province (drives tax) and car care plan.
// NOTE: rebuilt on 2026-12-10 after the original file was accidentally overwritten;
// reconstructed from the schema (typeDefs.js), the tidyrun_core migration and the UI queries.
const { supabase } = require('../../lib/supabase');
const { requireAuth } = require('../../lib/auth');
const { getTaxRates, getTax } = require('../../lib/tax');
const { taxLabelFor } = require('../../lib/pricing');
const { CARE_PLANS } = require('../../lib/catalog');
const { badInput, unwrap } = require('../../lib/errors');
const { loadProfileRow } = require('../../lib/loaders');
const { toCarePlan } = require('../../lib/mappers');
const { check } = require('../../lib/validators');

// Raw `profiles` row -> object the Profile type resolvers below finish off.
const toProfile = (row) => row && ({
    id: row.id,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    homeProvince: row.home_province || 'NL',
    carePlanKey: row.care_plan,
    carePlanSince: row.care_plan_since,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
});

const optionalText = (v, name, max) => {
    if (v == null) return null;
    const s = String(v).trim();
    if (s.length > max) throw badInput(`${name} is too long.`);
    return s || null;
};

// Upsert so users created before the signup trigger existed still get a row.
async function saveProfile(userId, fields) {
    const row = unwrap(await supabase
        .from('profiles')
        .upsert({ id: userId, ...fields, updated_at: new Date().toISOString() })
        .select()
        .single());
    return toProfile(row);
}

module.exports = {
    Query: {
        myProfile: async (_p, _a, context) => {
            requireAuth(context);
            return toProfile(await loadProfileRow(context));
        },
    },

    Mutation: {
        updateProfile: async (_p, { input }, context) => {
            const user = requireAuth(context);
            const fields = {};
            if ('fullName' in input) {
                const name = optionalText(input.fullName, 'Full name', 100);
                fields.full_name = name ? check.name(name, 'Full name') : null;
            }
            if ('avatarUrl' in input) {
                const url = optionalText(input.avatarUrl, 'Avatar URL', 500);
                if (url) {
                    let parsed;
                    try { parsed = new URL(url); } catch { throw badInput('Avatar URL must be a valid link.'); }
                    if (!['http:', 'https:'].includes(parsed.protocol)) throw badInput('Avatar URL must start with http(s).');
                }
                fields.avatar_url = url;
            }
            if (input.homeProvince != null) {
                const rates = await getTaxRates();
                if (!rates[input.homeProvince]) throw badInput('Unknown province.');
                fields.home_province = input.homeProvince;
            }
            return saveProfile(user.id, fields);
        },

        subscribeCarePlan: async (_p, { key }, context) => {
            const user = requireAuth(context);
            if (!CARE_PLANS.some((p) => p.key === key)) throw badInput('Unknown care plan.');
            return saveProfile(user.id, { care_plan: key, care_plan_since: new Date().toISOString() });
        },

        cancelCarePlan: async (_p, _a, context) => {
            const user = requireAuth(context);
            return saveProfile(user.id, { care_plan: null, care_plan_since: null });
        },
    },

    Profile: {
        homeTax: async (profile) => {
            const tax = await getTax(profile.homeProvince);
            return { ...tax, label: taxLabelFor(tax.code, tax) };
        },
        carePlan: (profile) => toCarePlan(CARE_PLANS.find((p) => p.key === profile.carePlanKey) || null),
    },
};
