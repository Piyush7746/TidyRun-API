// Saved addresses, phone numbers and vehicles.
const { supabase } = require('../../lib/supabase');
const { requireAuth } = require('../../lib/auth');
const { getTaxRates, getTax } = require('../../lib/tax');
const { taxLabelFor } = require('../../lib/pricing');
const { VEHICLE_SIZES } = require('../../lib/catalog');
const { badInput, unwrap } = require('../../lib/errors');
const { ownRow } = require('../../lib/loaders');
const { toAddress, toPhone, toVehicle } = require('../../lib/mappers');
const { check } = require('../../lib/validators');

const PHONE_TYPES = ['Primary', 'Secondary', 'Work'];
const req = (v, name, max = 120) => {
    const s = String(v ?? '').trim();
    if (!s) throw badInput(`${name} is required.`);
    if (s.length > max) throw badInput(`${name} is too long.`);
    return s;
};

async function addressRow(input) {
    const rates = await getTaxRates();
    if (!rates[input.province]) throw badInput('Unknown province.');
    return {
        label: req(input.label, 'Label', 60),
        line1: req(input.line1, 'Street address', 200),
        city: check.city(input.city),
        province: input.province,
        postal_code: check.postalCode(input.postalCode),
    };
}

const phoneRow = (input) => {
    const number = check.phone(input.number);
    const type = input.type || 'Primary';
    if (!PHONE_TYPES.includes(type)) throw badInput('Unknown phone type.');
    return { number, type };
};

const vehicleRow = (input) => {
    if (!VEHICLE_SIZES[input.type]) throw badInput('Unknown vehicle type.');
    const year = input.year == null ? null : Number(input.year);
    if (year != null && (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1)) throw badInput('Enter a valid year.');
    return { year, make: check.makeModel(input.make, 'make'), model: check.makeModel(input.model, 'model'), type: input.type };
};

// The first address is the default; setting isDefault clears it on the others.
async function applyDefault(userId, id, isDefault) {
    if (!isDefault) {
        const { count } = await supabase.from('addresses').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_default', true);
        if (count) return;
    }
    unwrap(await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId).neq('id', id));
    unwrap(await supabase.from('addresses').update({ is_default: true }).eq('id', id).eq('user_id', userId));
}

// Generic list / delete helpers for the three tables.
const listOwn = async (table, userId, order) =>
    unwrap(await supabase.from(table).select('*').eq('user_id', userId).order(order.col, { ascending: order.asc }));

async function deleteOwn(table, id, userId, what) {
    await ownRow(table, id, userId, what);
    unwrap(await supabase.from(table).delete().eq('id', id).eq('user_id', userId));
    return true;
}

module.exports = {
    Query: {
        myAddresses: async (_p, _a, context) => {
            const user = requireAuth(context);
            const rows = await listOwn('addresses', user.id, { col: 'created_at', asc: true });
            return rows.sort((a, b) => Number(b.is_default) - Number(a.is_default)).map(toAddress);
        },
        myPhones: async (_p, _a, context) => {
            const user = requireAuth(context);
            const rows = await listOwn('phones', user.id, { col: 'created_at', asc: true });
            return rows.sort((a, b) => Number(b.type === 'Primary') - Number(a.type === 'Primary')).map(toPhone);
        },
        myVehicles: async (_p, _a, context) => {
            const user = requireAuth(context);
            return (await listOwn('vehicles', user.id, { col: 'created_at', asc: true })).map(toVehicle);
        },
    },
    Mutation: {
        addAddress: async (_p, { input }, context) => {
            const user = requireAuth(context);
            const row = unwrap(await supabase.from('addresses').insert({ ...(await addressRow(input)), user_id: user.id }).select().single());
            await applyDefault(user.id, row.id, !!input.isDefault);
            return toAddress(await ownRow('addresses', row.id, user.id, 'Address'));
        },
        updateAddress: async (_p, { id, input }, context) => {
            const user = requireAuth(context);
            await ownRow('addresses', id, user.id, 'Address');
            unwrap(await supabase.from('addresses').update({ ...(await addressRow(input)), updated_at: new Date().toISOString() }).eq('id', id).eq('user_id', user.id));
            if (input.isDefault) await applyDefault(user.id, id, true);
            return toAddress(await ownRow('addresses', id, user.id, 'Address'));
        },
        deleteAddress: async (_p, { id }, context) => {
            const user = requireAuth(context);
            const row = await ownRow('addresses', id, user.id, 'Address');
            await deleteOwn('addresses', id, user.id, 'Address');
            if (row.is_default) {
                const next = unwrap(await supabase.from('addresses').select('id').eq('user_id', user.id).order('created_at').limit(1));
                if (next?.[0]) await applyDefault(user.id, next[0].id, true);
            }
            return true;
        },

        addPhone: async (_p, { input }, context) => {
            const user = requireAuth(context);
            const row = phoneRow(input);
            if (row.type === 'Primary') unwrap(await supabase.from('phones').update({ type: 'Secondary' }).eq('user_id', user.id).eq('type', 'Primary'));
            return toPhone(unwrap(await supabase.from('phones').insert({ ...row, user_id: user.id }).select().single()));
        },
        updatePhone: async (_p, { id, input }, context) => {
            const user = requireAuth(context);
            await ownRow('phones', id, user.id, 'Phone');
            const row = phoneRow(input);
            if (row.type === 'Primary') unwrap(await supabase.from('phones').update({ type: 'Secondary' }).eq('user_id', user.id).eq('type', 'Primary').neq('id', id));
            return toPhone(unwrap(await supabase.from('phones').update(row).eq('id', id).eq('user_id', user.id).select().single()));
        },
        deletePhone: (_p, { id }, context) => deleteOwn('phones', id, requireAuth(context).id, 'Phone'),

        addVehicle: async (_p, { input }, context) => {
            const user = requireAuth(context);
            return toVehicle(unwrap(await supabase.from('vehicles').insert({ ...vehicleRow(input), user_id: user.id }).select().single()));
        },
        updateVehicle: async (_p, { id, input }, context) => {
            const user = requireAuth(context);
            await ownRow('vehicles', id, user.id, 'Vehicle');
            return toVehicle(unwrap(await supabase.from('vehicles').update(vehicleRow(input)).eq('id', id).eq('user_id', user.id).select().single()));
        },
        deleteVehicle: (_p, { id }, context) => deleteOwn('vehicles', id, requireAuth(context).id, 'Vehicle'),
    },
    Address: {
        taxLabel: async (a) => {
            const t = await getTax(a.province);
            return taxLabelFor(t.code, t);
        },
    },
};
