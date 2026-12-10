// Public catalog + pricing: services, tax, care plans, merch, quotes, availability.
const { SERVICES, CARE_PLANS, PRODUCTS, SHIPPING, serviceBySlug, configuratorFor } = require('../../lib/catalog');
const { priceService, priceOrder, taxLabelFor, PricingError } = require('../../lib/pricing');
const { getTaxRates, getTax, findPromo } = require('../../lib/tax');
const { quoteContext } = require('../../lib/quoteContext');
const { availability } = require('../../lib/schedule');
const { loadProfileRow } = require('../../lib/loaders');
const { toCarePlan } = require('../../lib/mappers');
const { badInput } = require('../../lib/errors');

const toService = (s) => s && ({ ...s, options: configuratorFor(s.key) });
const CATEGORIES = SERVICES.map((s) => s.key);

// Resolves order items against the catalog; throws BAD_USER_INPUT on anything invalid.
function resolveOrderItems(items) {
    if (!items?.length) throw badInput('Your cart is empty.');
    return items.map(({ productId, color, size, qty }) => {
        const product = PRODUCTS.find((p) => p.id === productId);
        if (!product) throw badInput(`Unknown product: ${productId}`);
        if (!product.colors.some((c) => c.name === color)) throw badInput(`${product.name} doesn't come in ${color}.`);
        if (!product.sizes.includes(size)) throw badInput(`${product.name} doesn't come in size ${size}.`);
        if (!Number.isInteger(qty) || qty < 1 || qty > 10) throw badInput('Quantity must be between 1 and 10.');
        return { product, color, size, qty };
    });
}

async function orderTax(context) {
    const profile = context.user ? await loadProfileRow(context) : null;
    return getTax(profile?.home_province || 'NL');
}

async function quote(input, context) {
    if (!CATEGORIES.includes(input.category)) throw badInput('Unknown service.');
    const ctx = await quoteContext(input, context);
    const config = { ...(input.config || {}) };
    if (ctx.vehicleType) config.vehicleType = ctx.vehicleType;
    try {
        const q = priceService(input.category, config, ctx);
        return { category: input.category, ...q, promoMessage: ctx.promoMessage, _ctx: ctx };
    } catch (err) {
        if (err instanceof PricingError) throw badInput(err.message);
        throw err;
    }
}

module.exports = {
    quote, // reused by createBooking
    resolveOrderItems,
    orderTax,
    Query: {
        services: () => SERVICES.map(toService),
        service: (_p, { slug }) => toService(serviceBySlug(slug)),
        taxRates: async () => {
            const rates = await getTaxRates();
            return Object.entries(rates).map(([code, t]) => ({ code, ...t, label: taxLabelFor(code, t) }));
        },
        carePlans: () => CARE_PLANS.map(toCarePlan),
        products: () => PRODUCTS,
        product: (_p, { id }) => PRODUCTS.find((p) => p.id === id) || null,
        quote: (_p, { input }, context) => quote(input, context),
        orderQuote: async (_p, { input }, context) => {
            const items = resolveOrderItems(input.items);
            const tax = await orderTax(context);
            return priceOrder(items, { fulfillment: input.fulfillment, tax, province: tax.code, shipping: SHIPPING });
        },
        availability: (_p, { days }) => availability(days),
        checkPromo: async (_p, { code }) => {
            const promo = await findPromo(code);
            return promo
                ? { valid: true, code: promo.code, percentOff: promo.percentOff, message: `${promo.code} applied — ${promo.percentOff}% off` }
                : { valid: false, code: null, percentOff: null, message: "That code isn't valid" };
        },
    },
};
