// Works out everything the pricing engine needs beyond the config itself:
// tax province, vehicle size, care-plan discount and promo code.
const { supabase } = require('./supabase');
const { getTax, getTaxRates, findPromo } = require('./tax');
const { loadProfileRow, isUuid } = require('./loaders');
const { unwrap } = require('./errors');
const { vehicleName } = require('./mappers');

async function quoteContext({ category, addressId, vehicleId, province, promoCode }, context) {
    const userId = context.user?.id;
    const profile = userId ? await loadProfileRow(context) : null;
    const rates = await getTaxRates();

    let address = null;
    if (userId && isUuid(addressId)) {
        address = unwrap(await supabase.from('addresses').select('*').eq('id', addressId).eq('user_id', userId).maybeSingle());
    }
    let vehicle = null;
    if (userId && category === 'car' && isUuid(vehicleId)) {
        vehicle = unwrap(await supabase.from('vehicles').select('*').eq('id', vehicleId).eq('user_id', userId).maybeSingle());
    }

    const prov = address?.province
        || (rates[province] ? province : null)
        || profile?.home_province
        || 'NL';
    const tax = await getTax(prov);

    let promo = null;
    let promoMessage = null;
    if (promoCode && String(promoCode).trim()) {
        promo = await findPromo(promoCode);
        promoMessage = promo ? `${promo.code} applied — ${promo.percentOff}% off` : "That code isn't valid";
    }

    return {
        province: tax.code,
        tax,
        planKey: category === 'car' ? profile?.care_plan || null : null,
        promo,
        promoMessage,
        address,
        vehicle,
        vehicleName: vehicle ? vehicleName(vehicle) : null,
        vehicleType: vehicle?.type || null,
    };
}

module.exports = { quoteContext };
