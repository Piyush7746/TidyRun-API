// Bookings: create (re-priced on the server), list, cancel, complete, rebook reminders.
const { supabase } = require('../../lib/supabase');
const { requireAuth } = require('../../lib/auth');
const { serviceByKey } = require('../../lib/catalog');
const { badInput, unwrap, notFound } = require('../../lib/errors');
const { ownRow, loadReminderSettings, isUuid } = require('../../lib/loaders');
const { toBooking } = require('../../lib/mappers');
const { slotProblem } = require('../../lib/schedule');
const { reminderInfo, latestCompletedPerCategory } = require('../../lib/reminders');
const { notify, emitToUser } = require('../../lib/notify');
const { formatLong, formatSlot } = require('../../lib/dates');
const { quote } = require('./catalog');

const STATUS = { CONFIRMED: 'confirmed', COMPLETED: 'completed', CANCELLED: 'cancelled' };

function paymentLabel(method, cardLast4) {
    if (method === 'PAYPAL') return 'PayPal';
    if (!/^\d{4}$/.test(String(cardLast4 || ''))) throw badInput('Card payments need the last 4 digits of the card.');
    return `Card •••• ${cardLast4}`;
}

// Turn this service's reminder on/off at checkout (matches "Remind me to rebook").
async function applyRemindChoice(userId, category, remind, settings) {
    if (remind === undefined || remind === null) return;
    const per = { ...(settings.per_service || {}) };
    if (remind === false) per[category] = 'never';
    else if (per[category] === 'never') per[category] = 'default';
    else return;
    unwrap(await supabase.from('reminder_settings').upsert({
        user_id: userId,
        default_days: settings.default_days,
        per_service: per,
        push: settings.push,
        email: settings.email,
        in_app: settings.in_app,
        updated_at: new Date().toISOString(),
    }));
}

async function setStatus(context, id, from, to) {
    const user = requireAuth(context);
    if (!isUuid(id)) throw notFound('Booking');
    const row = await ownRow('bookings', id, user.id, 'Booking');
    if (row.status !== from) throw badInput(`Only ${from} bookings can be ${to}.`);
    const now = new Date().toISOString();
    const patch = { status: to, updated_at: now };
    if (to === STATUS.COMPLETED) patch.completed_at = now;
    if (to === STATUS.CANCELLED) patch.cancelled_at = now;
    const updated = unwrap(await supabase.from('bookings').update(patch).eq('id', id).eq('user_id', user.id).select().single());
    emitToUser(context.io, user.id, 'booking:updated', { id, status: to });
    return updated;
}

module.exports = {
    Query: {
        myBookings: async (_p, { status }, context) => {
            const user = requireAuth(context);
            let q = supabase.from('bookings').select('*').eq('user_id', user.id);
            if (status) q = q.eq('status', STATUS[status]);
            const rows = unwrap(await q.order('scheduled_date', { ascending: status === 'CONFIRMED' }).order('slot'));
            return rows.map(toBooking);
        },
        booking: async (_p, { id }, context) => {
            const user = requireAuth(context);
            if (!isUuid(id)) return null;
            const row = unwrap(await supabase.from('bookings').select('*').eq('id', id).eq('user_id', user.id).maybeSingle());
            return toBooking(row);
        },
        rebookDue: async (_p, _a, context) => {
            const user = requireAuth(context);
            const settings = await loadReminderSettings(context);
            const rows = unwrap(await supabase.from('bookings').select('*').eq('user_id', user.id).eq('status', 'completed'));
            const due = latestCompletedPerCategory(rows)
                .map((row) => ({ row, info: reminderInfo(row, settings) }))
                .filter(({ info }) => info && info.daysLeft != null && info.daysLeft <= 0)
                .sort((a, b) => a.info.daysLeft - b.info.daysLeft)[0];
            return due ? toBooking(due.row) : null;
        },
    },
    Mutation: {
        createBooking: async (_p, { input }, context) => {
            const user = requireAuth(context);
            const svc = serviceByKey(input.category);
            if (!svc) throw badInput('Unknown service.');
            if (!isUuid(input.addressId)) throw badInput('Choose where we should come.');
            if (input.category === 'car' && !isUuid(input.vehicleId)) throw badInput('Choose a vehicle for detailing.');

            // Re-price on the server: never trust totals from the browser.
            const q = await quote({ ...input, province: null }, context);
            const { address, vehicle, vehicleName } = q._ctx;
            if (!address) throw notFound('Address');
            if (input.category === 'car' && !vehicle) throw notFound('Vehicle');
            if (q.subtotal <= 0) throw badInput(input.category === 'car' ? 'Choose a detailing package.' : 'Select at least one area or room.');

            const problem = await slotProblem(input.date, input.slot);
            if (problem) throw badInput(problem);

            let phone = null;
            if (input.phoneId) {
                if (!isUuid(input.phoneId)) throw notFound('Phone');
                phone = (await ownRow('phones', input.phoneId, user.id, 'Phone')).number;
            }

            const row = unwrap(await supabase.from('bookings').insert({
                user_id: user.id,
                category: input.category,
                config: q.config,
                summary: q.summary,
                address_id: address.id,
                address_text: `${address.label} · ${address.line1}`,
                province: q.province,
                phone,
                vehicle_id: vehicle?.id || null,
                vehicle_text: vehicle ? `${vehicleName} · ${vehicle.type}` : null,
                scheduled_date: input.date,
                slot: input.slot,
                notes: input.notes ? String(input.notes).slice(0, 1000) : null,
                lines: q.lines,
                subtotal: q.subtotal,
                tax: q.tax,
                total: q.total,
                tax_label: q.taxLabel,
                promo_code: q.promoApplied,
                payment_method: paymentLabel(input.paymentMethod, input.cardLast4),
            }).select().single());

            const settings = await loadReminderSettings(context);
            await applyRemindChoice(user.id, input.category, input.remind, settings);
            context.memo?.delete('reminderSettings');

            await notify({
                userId: user.id,
                kind: 'booking',
                title: `Booking ${row.reference} confirmed`,
                body: `${svc.name} on ${formatLong(row.scheduled_date)} at ${formatSlot(row.slot)} — ${row.address_text}.`,
                bookingId: row.id,
                io: context.io,
                email: true,
            });
            return toBooking(row);
        },
        cancelBooking: async (_p, { id }, context) =>
            toBooking(await setStatus(context, id, STATUS.CONFIRMED, STATUS.CANCELLED)),
        completeBooking: async (_p, { id }, context) => {
            const row = await setStatus(context, id, STATUS.CONFIRMED, STATUS.COMPLETED);
            await notify({
                userId: row.user_id,
                kind: 'invoice',
                title: `Invoice ${row.reference}`,
                body: `Thanks for choosing TidyRun! Your ${serviceByKey(row.category).reminderWord} invoice is ready.`,
                bookingId: row.id,
                io: context.io,
            });
            return toBooking(row);
        },
    },
    Booking: {
        reminder: async (b, _a, context) => {
            if (!b._row || b._row.status !== 'completed') return null;
            return reminderInfo(b._row, await loadReminderSettings(context));
        },
    },
};
