// TidyRun service catalog and pricing rules (single source of truth).
// Ported from the "TidyRun Demo" client prototype. Prices are CAD, before tax.
// Tax rates live in the `tax_rates` table (see lib/tax.js); TAX_FALLBACK is only
// used if that table can't be read.

const IMG = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=70`;

const IMAGES = {
    hero: IMG('1581578731548-c64695cc6952'),
    house: IMG('1556911220-bff31c812dba'),
    car: IMG('1607860108855-64acf2078ed9'),
    junk: IMG('1532996122724-e3c354a0b15b'),
    winter: IMG('1483664852095-d6cc6870702d'),
    team: IMG('1521791136064-7986c2920216'),
    cap: IMG('1588850561407-ed78c282e89b'),
    hoodie: IMG('1556821840-3a63f95609a7'),
};

const SERVICES = [
    {
        key: 'house',
        slug: 'house-cleaning',
        name: 'House Deep Cleaning',
        short: 'House',
        fromPrice: 149,
        description: 'Full-home, partial or room-by-room deep cleans for condos, bungalows, duplexes and two-storeys.',
        includes: ['Kitchen & baths', 'Fridge / oven', 'Baseboards & windows', 'Move-in / out'],
        image: IMAGES.house,
        duration: {
            full: 'Estimated 4–6 hours · 2-person crew',
            move: 'Estimated 6–8 hours · 2–3 person crew',
            partial: 'Estimated 2–3 hours · 2-person crew',
            alc: 'Estimated 1–3 hours · 1–2 cleaners',
        },
        reminderTitle: 'Time for another deep clean?',
        reminderWord: 'deep cleaning',
    },
    {
        key: 'car',
        slug: 'car-detailing',
        name: 'Car Detailing',
        short: 'Car',
        fromPrice: 70,
        description: 'Mobile detailing at your door — Basic to Ultimate packages, winter salt protection and ceramic coating.',
        includes: ['Basic → Ultimate', 'Winter salt packages', 'Ceramic 1/3/5-yr', 'Care plans'],
        image: IMAGES.car,
        duration: 'Estimated 3 hours · mobile detailing at your address',
        reminderTitle: 'Ready for another detail?',
        reminderWord: 'car detailing',
    },
    {
        key: 'junk',
        slug: 'dump-run',
        name: 'Dump Run / Junk Removal',
        short: 'Junk',
        fromPrice: 45,
        description: 'Single items to full truck loads. Household junk, yard waste, reno debris and old appliances.',
        includes: ['Same-week pickup', 'Loading included', 'Yard waste', 'Appliances'],
        image: IMAGES.junk,
        duration: 'Estimated 1 hour · 2-person crew + truck',
        reminderTitle: 'More to haul away?',
        reminderWord: 'dump run',
    },
];

// ---- House -------------------------------------------------------------
// [key, label, desc, basePrice, bathsIncluded]
const HOUSE = {
    properties: [
        { key: 'condo', label: 'Apartment / Condo', desc: '1–2 bed', price: 149, baths: 1 },
        { key: 'split', label: 'Split Entry', desc: '2 levels', price: 219, baths: 2 },
        { key: 'duplex', label: 'Duplex', desc: 'Up/down units', price: 239, baths: 2 },
        { key: 'bung', label: 'Full Bungalow', desc: 'Main + basement', price: 199, baths: 1 },
        { key: 'two', label: 'Two-Story Home', desc: '3+ bed', price: 249, baths: 2 },
    ],
    scopes: [
        { key: 'full', label: 'Full home deep clean', desc: 'Every room, top to bottom — everything included', sub: 'from $149' },
        { key: 'partial', label: 'Partial home clean', desc: 'Only the areas you choose', sub: 'from $22 per area' },
        { key: 'alc', label: 'Room-by-room', desc: 'Itemized rooms & tasks, any home', sub: 'Minimum visit $79' },
        { key: 'move', label: 'Move-in / move-out', desc: 'Empty-home clean incl. inside appliances & cabinets', sub: 'from $201' },
    ],
    moveMultiplier: 1.35,
    extraBathPrice: 35,
    maxBaths: 6,
    alcMinimum: 79,
    fullIncludes: [
        'Kitchen: counters, backsplash, sink, appliance exteriors', 'Inside fridge & oven',
        'Bathrooms: tub, shower, toilet, descaling', 'Dusting of all surfaces & light fixtures',
        'Baseboards, doors, frames & switches', 'Interior windows, sills & tracks',
        'Floors vacuumed & mopped', 'Garbage removed',
    ],
    moveIncludes: [
        'Everything in a full deep clean', 'Inside all cabinets, drawers & closets',
        'Inside fridge, oven, dishwasher & microwave', 'Wall spot-cleaning & scuff removal',
        'Vents, blinds & window tracks', 'Final walkthrough checklist',
    ],
    // share = fraction of the property's base price
    areas: [
        { key: 'kitchen', label: 'Kitchen', desc: 'Counters, sink, appliance exteriors, floor', share: 0.3 },
        { key: 'baths', label: 'Bathrooms', desc: 'All bathrooms sanitized & descaled', share: 0.25 },
        { key: 'living', label: 'Living & dining areas', desc: 'Dusting, surfaces, floors', share: 0.2 },
        { key: 'beds', label: 'Bedrooms', desc: 'Dusting, surfaces, floors', share: 0.2 },
        { key: 'basement', label: 'Basement / rec room', desc: 'Dusting, surfaces, floors', share: 0.15 },
    ],
    partialExtras: [
        { key: 'fridge', label: 'Inside fridge', price: 35 },
        { key: 'oven', label: 'Inside oven', price: 35 },
        { key: 'windows', label: 'Interior windows', price: 45 },
    ],
    alaCarte: [
        { key: 'kitchen', label: 'Kitchen deep clean', price: 89, max: 1 },
        { key: 'bath', label: 'Bathroom sanitization', price: 49, max: 4 },
        { key: 'bed', label: 'Bedroom', price: 35, max: 6 },
        { key: 'living', label: 'Living / dining room', price: 39, max: 3 },
        { key: 'fridge', label: 'Inside fridge', price: 35, max: 1 },
        { key: 'oven', label: 'Inside oven', price: 35, max: 1 },
        { key: 'windows', label: 'Interior windows (per room)', price: 15, max: 10 },
        { key: 'baseboards', label: 'Baseboards (per room)', price: 12, max: 10 },
    ],
};

// ---- Car ---------------------------------------------------------------
const VEHICLE_SIZES = { Sedan: 1, SUV: 1.2, 'Pickup Truck': 1.3, Van: 1.3 };

const CAR = {
    sizes: Object.entries(VEHICLE_SIZES).map(([type, multiplier]) => ({ type, multiplier })),
    seasons: [
        { key: 'year', label: 'Year-round', note: 'Regular care for paint, interior and resale value.' },
        { key: 'winter', label: 'Winter', note: 'Built for salt, slush and road brine — Nov to April.' },
    ],
    packages: {
        year: [
            { key: 'basic', label: 'Basic', price: 70, tag: 'Regular maintenance', includes: ['Exterior hand wash & dry', 'Tire & rim cleaning', 'Interior vacuum', 'Dash & console wipe-down', 'Windows inside & out'] },
            { key: 'standard', label: 'Standard', price: 120, tag: 'Ideal monthly upkeep', popular: true, includes: ['Everything in Basic', 'Wax & polish', 'Deep vacuum of carpets & seats', 'Upholstery shampoo or leather care', 'Door jambs + light stain removal'] },
            { key: 'premium', label: 'Premium', price: 180, tag: 'Deep clean or pre-sale', includedAddOns: ['engine', 'odor'], includes: ['Everything in Standard', 'Engine bay cleaning', 'Clay bar treatment', 'Full interior steam clean', 'Odor neutralizing', 'Paint sealant & tire shine'] },
            { key: 'ultimate', label: 'Ultimate', price: 250, tag: 'Luxury, shows & weddings', includedAddOns: ['engine', 'odor', 'pet', 'head'], includes: ['Everything in Premium', 'Paint correction', 'Headlight restoration', 'Pet hair removal', 'Fabric / leather protection'] },
        ],
        winter: [
            { key: 'wbasic', label: 'Winter Basic', price: 90, tag: 'Essential salt defence', includes: ['Hand wash to remove salt & grime', 'Quick interior vacuum', 'High-touch wipe-down', 'Light salt-stain treatment', 'Tire shine'] },
            { key: 'wstandard', label: 'Winter Standard', price: 150, tag: 'For heavy-salt commuters', popular: true, includes: ['Everything in Winter Basic', 'Decontamination wash', 'Deep vacuum incl. trunk', 'Disinfecting wipe-down', 'Salt-stain removal on carpets', 'Spray ceramic topper'] },
            { key: 'wpremium', label: 'Winter Premium', price: 220, tag: 'Protected all season', includedAddOns: ['head'], includes: ['Everything in Winter Standard', 'Iron & salt decontamination', 'Hand-applied spray ceramic', 'Wheel-well deep clean', 'Advanced salt extraction', 'Anti-fog + glass repellent', 'Headlight brightening'] },
        ],
    },
    addOns: {
        year: [
            { key: 'pet', label: 'Pet hair removal', price: 40 },
            { key: 'odor', label: 'Odor removal', price: 50 },
            { key: 'head', label: 'Headlight restoration', price: 40 },
            { key: 'engine', label: 'Engine bay cleaning', price: 30 },
            { key: 'seat', label: 'Seat deep clean', price: 40 },
            { key: 'salt', label: 'Salt removal', price: 100 },
        ],
        winter: [
            { key: 'salt', label: 'Salt removal (carpets & body)', price: 100 },
            { key: 'wseal', label: 'Winter ceramic sealant', price: 150 },
            { key: 'mats', label: 'All-weather mats treatment', price: 45 },
            { key: 'under', label: 'Undercarriage salt flush', price: 180 },
            { key: 'pet', label: 'Pet hair removal', price: 40 },
            { key: 'engine', label: 'Engine bay cleaning', price: 30 },
        ],
    },
    ceramic: [
        { key: 'none', label: 'None', price: 0 },
        { key: '1y', label: '1-year', price: 300 },
        { key: '3y', label: '3-year', price: 600 },
        { key: '5y', label: '5-year', price: 900 },
    ],
};

// ---- Junk --------------------------------------------------------------
const JUNK = {
    loads: [
        { key: 'single', label: 'Single item', desc: '1–3 bulky items', price: 0, fill: 8, sub: 'from $45' },
        { key: 'quarter', label: 'Quarter load', desc: 'A few large items', price: 129, fill: 25 },
        { key: 'half', label: 'Half load', desc: 'Garage clear-out', price: 225, fill: 50 },
        { key: 'full', label: 'Full truck', desc: 'Whole-home clean-out', price: 399, fill: 100 },
    ],
    singleItems: [
        { key: 'mattress', label: 'Mattress / box spring', price: 45 },
        { key: 'couch', label: 'Couch / sofa', price: 65 },
        { key: 'appliance', label: 'Appliance', price: 85, note: 'incl. disposal' },
        { key: 'furniture', label: 'Other furniture', price: 55 },
    ],
    maxSingleQty: 3,
    categories: [
        { key: 'household', label: 'Household junk', price: 0 },
        { key: 'yard', label: 'Yard waste', price: 0 },
        { key: 'reno', label: 'Renovation debris', price: 25, lineLabel: 'Renovation debris (landfill fee)' },
        { key: 'appl', label: 'Old appliances', price: 0 },
    ],
    appliancePrice: 40,
    maxAppliances: 6,
    locations: [
        { key: 'curb', label: 'Curbside / driveway', price: 0 },
        { key: 'garage', label: 'Garage or shed', price: 0 },
        { key: 'inside', label: 'Inside home (stairs / carry)', price: 25 },
    ],
};

// ---- Care plans (car detailing memberships) -------------------------------
const CARE_PLANS = [
    { key: 'bronze', name: 'Bronze', monthlyPrice: 59, tagline: 'Keep it fresh', discountPercent: 10, perks: ['1 basic interior or exterior clean / month', '10% off any full detail', 'Priority scheduling'] },
    { key: 'silver', name: 'Silver', monthlyPrice: 119, tagline: 'Best entry-level detail plan', discountPercent: 15, perks: ['1 full interior or exterior detail / month', 'Free stain treatment', '15% off add-ons', 'Priority scheduling'] },
    { key: 'gold', name: 'Gold', monthlyPrice: 199, tagline: 'Premium care, inside and out', discountPercent: 20, popular: true, perks: ['1 full detail (interior + exterior) / month', 'Free odor neutralizer', 'Free winter salt protection', '20% off extra details'] },
    { key: 'platinum', name: 'Platinum', monthlyPrice: 399, tagline: 'Hands-off luxury', discountPercent: 25, perks: ['Weekly maintenance wash', 'Monthly full detail', 'Free pickup & drop-off', 'Ceramic maintenance', 'Same-day service guarantee'] },
];

// ---- Merch -------------------------------------------------------------
const PRODUCTS = [
    { id: 'cap', name: 'Dad Cap', kind: 'Headwear', price: 32, image: IMAGES.cap, description: 'Unstructured cotton-twill cap with an embroidered TidyRun mark and adjustable brass buckle.', colors: [['Navy', '#1f2a44'], ['Stone', '#d8d2c4'], ['Black', '#15191e']], sizes: ['One size'] },
    { id: 'beanie', name: 'Harbour Beanie', kind: 'Headwear', price: 28, image: null, description: "Chunky rib knit with a fold-over cuff and woven label. Built for St. John's winters.", colors: [['Fog', '#b9bec4'], ['Navy', '#1f2a44'], ['Rust', '#a5502f']], sizes: ['One size'] },
    { id: 'hoodie', name: 'Crew Hoodie', kind: 'Hoodie', price: 65, image: IMAGES.hoodie, description: 'Heavyweight brushed fleece, lined hood, kangaroo pocket and a large back print.', colors: [['Black', '#15191e'], ['Heather grey', '#9aa0a6'], ['Navy', '#1f2a44']], sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
    { id: 'crew', name: 'Everyday Crewneck', kind: 'Sweatshirt', price: 55, image: null, description: 'Midweight crewneck sweatshirt with ribbed cuffs and a small chest embroidery.', colors: [['Oat', '#e6dccb'], ['Forest', '#2f4a3a'], ['Navy', '#1f2a44']], sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
].map((p) => ({ ...p, colors: p.colors.map(([name, hex]) => ({ name, hex })) }));

const SHIPPING = { flat: 9.99, freeOver: 75 };

// ---- Scheduling ----------------------------------------------------------
const SCHEDULE = {
    timeZone: 'America/St_Johns',
    daysAhead: 14,
    closedWeekdays: [0], // Sunday
    slots: ['08:00', '09:30', '11:00', '12:30', '14:00', '15:30'],
    crewsPerSlot: 2,
};

// ---- Reminders -----------------------------------------------------------
const REMINDER_CHOICES = [30, 60, 90];
const DEFAULT_REMINDER_DAYS = 60;

const TAX_FALLBACK = {
    NL: { name: 'Newfoundland and Labrador', type: 'HST', rate: 0.15 },
    NS: { name: 'Nova Scotia', type: 'HST', rate: 0.14 },
    NB: { name: 'New Brunswick', type: 'HST', rate: 0.15 },
    PE: { name: 'Prince Edward Island', type: 'HST', rate: 0.15 },
    ON: { name: 'Ontario', type: 'HST', rate: 0.13 },
    QC: { name: 'Quebec', type: 'GST+QST', rate: 0.14975 },
    AB: { name: 'Alberta', type: 'GST', rate: 0.05 },
    BC: { name: 'British Columbia', type: 'GST+PST', rate: 0.12 },
};

const serviceByKey = (key) => SERVICES.find((s) => s.key === key) || null;
const serviceBySlug = (slug) => SERVICES.find((s) => s.slug === slug) || null;

// Options the configurator UI needs for one service.
function configuratorFor(key) {
    if (key === 'house') return HOUSE;
    if (key === 'car') return { ...CAR, carePlanDiscounts: CARE_PLANS.map(({ key: k, name, discountPercent }) => ({ key: k, name, discountPercent })) };
    if (key === 'junk') return JUNK;
    return null;
}

module.exports = {
    IMAGES, SERVICES, HOUSE, CAR, JUNK, VEHICLE_SIZES, CARE_PLANS, PRODUCTS, SHIPPING,
    SCHEDULE, REMINDER_CHOICES, DEFAULT_REMINDER_DAYS, TAX_FALLBACK,
    serviceByKey, serviceBySlug, configuratorFor,
};
