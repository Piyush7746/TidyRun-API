// Merch orders (demo payments) and the public contact form.
const { supabase } = require('../../lib/supabase');
const { check } = require('../../lib/validators');
const { requireAuth } = require('../../lib/auth');
const { SHIPPING } = require('../../lib/catalog');
const { priceOrder } = require('../../lib/pricing');
const { badInput, unwrap } = require('../../lib/errors');
const { isUuid } = require('../../lib/loaders');
const { toOrder } = require('../../lib/mappers');
const { notify } = require('../../lib/notify');
const { resolveOrderItems, orderTax } = require('./catalog');

const CONTACT_TOPICS = ['Booking question', 'Request an estimate', 'Fleet / commercial', 'Care plans', 'Merch order', 'Other'];

module.exports = {
    Query: {
        order: async (_p, { id }, context) => {
            const user = requireAuth(context);
            if (!isUuid(id)) return null;
            return toOrder(unwrap(await supabase.from('orders').select('*').eq('id', id).eq('user_id', user.id).maybeSingle()));
        },
        myOrders: async (_p, _a, context) => {
            const user = requireAuth(context);
            return unwrap(await supabase.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false })).map(toOrder);
        },
    },
    Mutation: {
        placeOrder: async (_p, { input }, context) => {
            const user = requireAuth(context);
            const items = resolveOrderItems(input.items);
            const tax = await orderTax(context);
            const priced = priceOrder(items, { fulfillment: input.fulfillment, tax, province: tax.code, shipping: SHIPPING });
            let method = 'PayPal';
            if (input.paymentMethod === 'CARD') {
                if (!/^\d{4}$/.test(String(input.cardLast4 || ''))) throw badInput('Card payments need the last 4 digits of the card.');
                method = `Card •••• ${input.cardLast4}`;
            }
            const row = unwrap(await supabase.from('orders').insert({
                user_id: user.id,
                items: items.map(({ product, color, size, qty }) => ({ productId: product.id, color, size, qty, price: product.price })),
                lines: priced.lines,
                subtotal: priced.subtotal,
                shipping: priced.shipping,
                tax: priced.tax,
                total: priced.total,
                tax_label: priced.taxLabel,
                fulfillment: input.fulfillment,
                payment_method: method,
            }).select().single());
            await notify({
                userId: user.id,
                kind: 'order',
                title: `Order ${row.reference} placed`,
                body: toOrder(row).note,
                io: context.io,
                email: true,
            });
            return toOrder(row);
        },
        submitContact: async (_p, { input }, context) => {
            if (!String(input.name || '').trim()) throw badInput('Please add your name.');
            const name = check.name(input.name);
            const email = check.email(input.email);
            const phone = check.optionalPhone(input.phone);
            const message = String(input.message || '').trim();
            if (message.length < 5) throw badInput('Tell us a little more in the message.');
            if (!CONTACT_TOPICS.includes(input.topic)) throw badInput('Pick a topic.');
            const row = unwrap(await supabase.from('contact_messages').insert({
                user_id: context.user?.id || null,
                name: name.slice(0, 120),
                email: email.slice(0, 200),
                phone,
                topic: input.topic,
                details: input.details ? String(input.details).slice(0, 2000) : null,
                message: message.slice(0, 5000),
            }).select('ticket').single());
            return { ticket: row.ticket };
        },
    },
};
