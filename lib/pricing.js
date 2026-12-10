// Pure pricing engine. Same rules as the client demo, but authoritative:
// the UI only displays what this returns, and createBooking re-prices on the server.
const { HOUSE, CAR, JUNK, VEHICLE_SIZES, CARE_PLANS, serviceByKey } = require('./catalog');

const r2 = (n) => Math.round(n * 100) / 100;
const clampInt = (v, min, max, dflt) => {
    const n = Number.parseInt(v, 10);
    if (Number.isNaN(n)) return dflt;
    return Math.min(max, Math.max(min, n));
};
const pick = (list, key, dflt) => list.find((x) => x.key === key) || list.find((x) => x.key === dflt) || list[0];
const flags = (obj, allowed) => {
    const out = {};
    for (const k of allowed) if (obj && obj[k]) out[k] = true;
    return out;
};

class PricingError extends Error {}

// Fill defaults, drop unknown keys, clamp quantities. Returns a clean config.
function normalizeConfig(category, raw = {}) {
    if (category === 'house') {
        const property = pick(HOUSE.properties, raw.property, 'two');
        const scope = pick(HOUSE.scopes, raw.scope, 'full');
        const rooms = {};
        for (const item of HOUSE.alaCarte) {
            const q = clampInt(raw.rooms?.[item.key], 0, item.max, 0);
            if (q) rooms[item.key] = q;
        }
        return {
            property: property.key,
            scope: scope.key,
            baths: clampInt(raw.baths, property.baths, HOUSE.maxBaths, property.baths),
            areas: flags(raw.areas, HOUSE.areas.map((a) => a.key)),
            extras: flags(raw.extras, HOUSE.partialExtras.map((a) => a.key)),
            rooms,
        };
    }
    if (category === 'car') {
        const season = raw.season === 'winter' ? 'winter' : 'year';
        const pkg = pick(CAR.packages[season], raw.package, season === 'winter' ? 'wstandard' : 'standard');
        const ceramic = season === 'year' ? pick(CAR.ceramic, raw.ceramic, 'none').key : 'none';
        return {
            season,
            package: pkg.key,
            ceramic,
            addOns: flags(raw.addOns, CAR.addOns[season].map((a) => a.key)),
            vehicleType: VEHICLE_SIZES[raw.vehicleType] ? raw.vehicleType : 'Sedan',
        };
    }
    if (category === 'junk') {
        const load = pick(JUNK.loads, raw.load, 'half');
        const item = pick(JUNK.singleItems, raw.item, 'couch');
        const categories = flags(raw.categories, JUNK.categories.map((c) => c.key));
        return {
            load: load.key,
            item: item.key,
            itemQty: clampInt(raw.itemQty, 1, JUNK.maxSingleQty, 1),
            categories,
            appliances: categories.appl ? clampInt(raw.appliances, 1, JUNK.maxAppliances, 1) : 0,
            location: pick(JUNK.locations, raw.location, 'curb').key,
        };
    }
    throw new PricingError(`Unknown service category: ${category}`);
}

function serviceLines(category, c, { planKey } = {}) {
    const L = [];
    const add = (label, amount) => L.push({ label, amount: r2(amount) });

    if (category === 'house') {
        const p = HOUSE.properties.find((x) => x.key === c.property);
        if (c.scope === 'full' || c.scope === 'move') {
            const move = c.scope === 'move';
            add(`${p.label} · ${move ? 'move-in/out clean' : 'full deep clean'}`, Math.round(p.price * (move ? HOUSE.moveMultiplier : 1)));
            const extra = Math.max(0, c.baths - p.baths);
            if (extra) add(`Extra bathroom${extra > 1 ? ` ×${extra}` : ''}`, extra * HOUSE.extraBathPrice);
        } else if (c.scope === 'partial') {
            for (const a of HOUSE.areas) if (c.areas[a.key]) add(a.label, Math.round(p.price * a.share));
            for (const x of HOUSE.partialExtras) if (c.extras[x.key]) add(x.label, x.price);
        } else {
            for (const a of HOUSE.alaCarte) {
                const q = c.rooms[a.key] || 0;
                if (q) add(`${a.label}${q > 1 ? ` ×${q}` : ''}`, a.price * q);
            }
            const t = L.reduce((s, l) => s + l.amount, 0);
            if (t > 0 && t < HOUSE.alcMinimum) add('Minimum visit adjustment', HOUSE.alcMinimum - t);
        }
    } else if (category === 'car') {
        const m = VEHICLE_SIZES[c.vehicleType] || 1;
        const pkg = CAR.packages[c.season].find((x) => x.key === c.package);
        const included = pkg.includedAddOns || [];
        add(`${pkg.label} detail (${c.vehicleType})`, Math.round(pkg.price * m));
        if (c.season === 'year' && c.ceramic !== 'none') {
            const cer = CAR.ceramic.find((x) => x.key === c.ceramic);
            add(`Ceramic coating · ${cer.label}`, cer.price);
        }
        for (const a of CAR.addOns[c.season]) if (c.addOns[a.key] && !included.includes(a.key)) add(a.label, a.price);
        const plan = CARE_PLANS.find((x) => x.key === planKey);
        if (plan) {
            const t = L.reduce((s, l) => s + l.amount, 0);
            add(`${plan.name} member discount (−${plan.discountPercent}%)`, -r2((t * plan.discountPercent) / 100));
        }
    } else {
        if (c.load === 'single') {
            const it = JUNK.singleItems.find((x) => x.key === c.item);
            add(`${it.label}${c.itemQty > 1 ? ` ×${c.itemQty}` : ''}`, it.price * c.itemQty);
        } else {
            const load = JUNK.loads.find((x) => x.key === c.load);
            add(load.label, load.price);
            for (const cat of JUNK.categories) if (c.categories[cat.key] && cat.price) add(cat.lineLabel || cat.label, cat.price);
            if (c.categories.appl && c.appliances) add(`Appliance disposal${c.appliances > 1 ? ` ×${c.appliances}` : ''}`, JUNK.appliancePrice * c.appliances);
        }
        const loc = JUNK.locations.find((x) => x.key === c.location);
        if (loc.price) add('Inside carry-out', loc.price);
    }
    return L;
}

const pct = (rate) => `${+(rate * 100).toFixed(3)}%`;
const taxLabelFor = (code, tax) => `${tax.type} (${code}) ${pct(tax.rate)}`;

/**
 * Price a configured service.
 * @param {'house'|'car'|'junk'} category
 * @param {object} rawConfig
 * @param {{ province: string, tax: {type:string, rate:number}, planKey?: string,
 *           promo?: {code:string, percentOff:number}, vehicleName?: string }} ctx
 */
function priceService(category, rawConfig, ctx) {
    const config = normalizeConfig(category, rawConfig);
    const lines = serviceLines(category, config, ctx);
    let subtotal = r2(lines.reduce((s, l) => s + l.amount, 0));
    let promoApplied = null;
    if (ctx.promo && subtotal > 0) {
        const off = r2((subtotal * ctx.promo.percentOff) / 100);
        lines.push({ label: `Promo ${ctx.promo.code} (−${ctx.promo.percentOff}%)`, amount: -off });
        subtotal = r2(subtotal - off);
        promoApplied = ctx.promo.code;
    }
    const tax = r2(subtotal * ctx.tax.rate);
    return {
        config,
        lines,
        subtotal,
        tax,
        total: r2(subtotal + tax),
        province: ctx.province,
        taxRate: ctx.tax.rate,
        taxLabel: taxLabelFor(ctx.province, ctx.tax),
        promoApplied,
        summary: summarize(category, config, ctx),
        duration: durationFor(category, config),
    };
}

function summarize(category, c, { vehicleName } = {}) {
    if (category === 'house') {
        const p = HOUSE.properties.find((x) => x.key === c.property);
        if (c.scope === 'alc') {
            const rooms = HOUSE.alaCarte.filter((a) => c.rooms[a.key]).map((a) => `${a.label}${c.rooms[a.key] > 1 ? ` ×${c.rooms[a.key]}` : ''}`);
            return `Room-by-room · ${rooms.join(', ') || 'nothing selected'}`;
        }
        if (c.scope === 'partial') {
            return `${p.label} · Partial: ${HOUSE.areas.filter((a) => c.areas[a.key]).map((a) => a.label).join(', ') || 'no areas'}`;
        }
        const scope = HOUSE.scopes.find((x) => x.key === c.scope);
        return `${p.label} · ${scope.label} · ${c.baths} bath${c.baths > 1 ? 's' : ''}`;
    }
    if (category === 'car') {
        const pkg = CAR.packages[c.season].find((x) => x.key === c.package);
        const cer = c.season === 'year' && c.ceramic !== 'none' ? ` + ceramic ${CAR.ceramic.find((x) => x.key === c.ceramic).label}` : '';
        return `${pkg.label} detail${cer} · ${vehicleName || c.vehicleType}`;
    }
    if (c.load === 'single') {
        const it = JUNK.singleItems.find((x) => x.key === c.item);
        const loc = JUNK.locations.find((x) => x.key === c.location);
        return `${it.label}${c.itemQty > 1 ? ` ×${c.itemQty}` : ''} · ${loc.label}`;
    }
    const load = JUNK.loads.find((x) => x.key === c.load);
    return `${load.label} · ${JUNK.categories.filter((x) => c.categories[x.key]).map((x) => x.label).join(', ') || 'Mixed items'}`;
}

function durationFor(category, c) {
    const svc = serviceByKey(category);
    return typeof svc.duration === 'string' ? svc.duration : svc.duration[c.scope];
}

// Shop orders: items already resolved to products.
function priceOrder(items, { fulfillment, tax, province, shipping }) {
    const lines = items.map(({ product, color, size, qty }) => ({
        label: `${product.name} · ${color}${product.sizes.length > 1 ? ` · ${size}` : ''}${qty > 1 ? ` ×${qty}` : ''}`,
        amount: r2(product.price * qty),
    }));
    const subtotal = r2(lines.reduce((s, l) => s + l.amount, 0));
    const ship = fulfillment === 'PICKUP' || subtotal >= shipping.freeOver || !subtotal ? 0 : shipping.flat;
    const taxAmt = r2((subtotal + ship) * tax.rate);
    return { lines, subtotal, shipping: ship, tax: taxAmt, total: r2(subtotal + ship + taxAmt), taxLabel: taxLabelFor(province, tax) };
}

module.exports = { priceService, priceOrder, normalizeConfig, summarize, taxLabelFor, PricingError, r2 };
