import { describe, it, expect } from 'vitest';
import { priceService, priceOrder, normalizeConfig } from '../lib/pricing.js';
import { reminderInfo, cadenceFor, defaultSettings } from '../lib/reminders.js';
import { PRODUCTS, SHIPPING } from '../lib/catalog.js';

const NL = { province: 'NL', tax: { type: 'HST', rate: 0.15 } };

describe('priceService', () => {
    it('house: two-story full clean with an extra bathroom', () => {
        const q = priceService('house', { property: 'two', scope: 'full', baths: 3 }, NL);
        expect(q.lines).toEqual([
            { label: 'Two-Story Home · full deep clean', amount: 249 },
            { label: 'Extra bathroom', amount: 35 },
        ]);
        expect(q.subtotal).toBe(284);
        expect(q.tax).toBe(42.6);
        expect(q.total).toBe(326.6);
        expect(q.taxLabel).toBe('HST (NL) 15%');
    });

    it('house: move-out applies the 1.35× multiplier', () => {
        const q = priceService('house', { property: 'condo', scope: 'move', baths: 1 }, NL);
        expect(q.lines[0].amount).toBe(201);
    });

    it('house: room-by-room tops up to the $79 minimum', () => {
        const q = priceService('house', { scope: 'alc', rooms: { bed: 1 } }, NL);
        expect(q.subtotal).toBe(79);
        expect(q.lines.at(-1).label).toBe('Minimum visit adjustment');
    });

    it('car: SUV multiplier, add-ons, and add-ons included in the package are free', () => {
        const q = priceService('car', { season: 'year', package: 'standard', addOns: { pet: true }, vehicleType: 'SUV' }, NL);
        expect(q.subtotal).toBe(184);
        const ult = priceService('car', { package: 'ultimate', addOns: { pet: true }, vehicleType: 'Sedan' }, NL);
        expect(ult.subtotal).toBe(250);
    });

    it('car: care plan discount then promo', () => {
        const q = priceService('car', { package: 'basic', vehicleType: 'Sedan' }, { ...NL, planKey: 'gold', promo: { code: 'WELCOME10', percentOff: 10 } });
        expect(q.lines.map((l) => l.amount)).toEqual([70, -14, -5.6]);
        expect(q.subtotal).toBe(50.4);
    });

    it('junk: half load with reno debris and inside carry-out', () => {
        const q = priceService('junk', { load: 'half', categories: { household: true, reno: true }, location: 'inside' }, NL);
        expect(q.subtotal).toBe(275);
    });

    it('normalizes bad input instead of trusting it', () => {
        const c = normalizeConfig('house', { property: 'castle', baths: 99, rooms: { bed: 50 } });
        expect(c.property).toBe('two');
        expect(c.baths).toBe(6);
        expect(c.rooms.bed).toBe(6);
        expect(() => normalizeConfig('boat', {})).toThrow();
    });
});

describe('priceOrder', () => {
    it('charges shipping under $75 and taxes shipping', () => {
        const cap = PRODUCTS.find((p) => p.id === 'cap');
        const o = priceOrder([{ product: cap, color: 'Navy', size: 'One size', qty: 1 }], { fulfillment: 'SHIP', tax: NL.tax, province: 'NL', shipping: SHIPPING });
        expect(o.shipping).toBe(9.99);
        expect(o.total).toBe(Math.round((32 + 9.99) * 1.15 * 100) / 100);
    });
});

describe('reminders', () => {
    it('uses the default cadence unless overridden', () => {
        const s = { ...defaultSettings(), per_service: { house: 'default', car: '30', junk: 'never' } };
        expect(cadenceFor(s, 'house')).toBe(60);
        expect(cadenceFor(s, 'car')).toBe(30);
        expect(cadenceFor(s, 'junk')).toBeNull();
    });

    it('reports days left and due state', () => {
        const b = { status: 'completed', category: 'house', completed_at: '2026-09-18T15:00:00Z', scheduled_date: '2026-09-18' };
        expect(reminderInfo(b, defaultSettings(), '2026-11-19')).toMatchObject({ daysSince: 62, daysLeft: -2, text: 'Rebook due' });
        expect(reminderInfo(b, defaultSettings(), '2026-10-18').text).toBe('Reminder in 30 days');
    });
});
