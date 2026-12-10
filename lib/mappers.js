// DB rows are snake_case; GraphQL fields are camelCase.
const { VEHICLE_SIZES, serviceByKey } = require('./catalog');
const { formatLong, formatSlot } = require('./dates');

const num = (v) => (v == null ? v : Number(v));

const toAddress = (r) => r && ({
    id: r.id,
    label: r.label,
    line1: r.line1,
    city: r.city,
    province: r.province,
    postalCode: r.postal_code || '',
    isDefault: !!r.is_default,
});

const toPhone = (r) => r && ({ id: r.id, number: r.number, type: r.type });

const vehicleName = (r) => [r.year, r.make, r.model].filter(Boolean).join(' ');
const toVehicle = (r) => r && ({
    id: r.id,
    year: r.year,
    make: r.make,
    model: r.model,
    type: r.type,
    sizeMultiplier: VEHICLE_SIZES[r.type] || 1,
    displayName: vehicleName(r),
});

const toBooking = (r) => r && ({
    id: r.id,
    reference: r.reference,
    category: r.category,
    serviceName: serviceByKey(r.category)?.name || r.category,
    image: serviceByKey(r.category)?.image || null,
    summary: r.summary,
    config: r.config,
    status: String(r.status).toUpperCase(),
    scheduledDate: r.scheduled_date,
    slot: r.slot,
    whenText: `${formatLong(r.scheduled_date)} · ${formatSlot(r.slot)}`,
    addressId: r.address_id,
    addressText: r.address_text,
    province: r.province,
    phone: r.phone,
    vehicleId: r.vehicle_id,
    vehicleText: r.vehicle_text,
    notes: r.notes,
    lines: r.lines || [],
    subtotal: num(r.subtotal),
    tax: num(r.tax),
    total: num(r.total),
    taxLabel: r.tax_label,
    promoCode: r.promo_code,
    paymentMethod: r.payment_method,
    completedAt: r.completed_at,
    createdAt: r.created_at,
    _row: r, // used by the Booking.reminder field resolver
});

const toNotification = (r) => r && ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    bookingId: r.booking_id,
    read: !!r.read_at,
    createdAt: r.created_at,
});

const orderNote = (fulfillment) => (fulfillment === 'PICKUP'
    ? "Pickup ready tomorrow at our St. John's shop — we'll text you."
    : 'Ships in 1–2 business days. Tracking will be emailed.');

const toOrder = (r) => r && ({
    id: r.id,
    reference: r.reference,
    lines: r.lines || [],
    subtotal: num(r.subtotal),
    shipping: num(r.shipping),
    tax: num(r.tax),
    total: num(r.total),
    taxLabel: r.tax_label,
    fulfillment: r.fulfillment,
    paymentMethod: r.payment_method,
    note: orderNote(r.fulfillment),
    createdAt: r.created_at,
});

const toCarePlan = (p) => (p ? { ...p, popular: !!p.popular } : null);

module.exports = { toCarePlan, toAddress, toPhone, toVehicle, vehicleName, toBooking, toNotification, toOrder, orderNote };
