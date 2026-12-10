const { supabase } = require('./supabase');
const { SCHEDULE } = require('./catalog');
const { unwrap } = require('./errors');
const { DOW, MON, todayISO, addDays, weekday, formatLong, formatSlot } = require('./dates');

const dayMeta = (iso) => {
    const [, m, d] = iso.split('-').map(Number);
    return { date: iso, dow: DOW[weekday(iso)], day: d, month: MON[m - 1], label: formatLong(iso) };
};

// Bookable dates: tomorrow through `days` days out (business time zone).
function bookableDates(days = SCHEDULE.daysAhead, today = todayISO()) {
    return Array.from({ length: days }, (_, i) => addDays(today, i + 1));
}

async function bookedCounts(fromIso, toIso) {
    const rows = unwrap(await supabase
        .from('bookings')
        .select('scheduled_date, slot')
        .eq('status', 'confirmed')
        .gte('scheduled_date', fromIso)
        .lte('scheduled_date', toIso));
    const counts = new Map();
    for (const r of rows || []) {
        const k = `${r.scheduled_date}|${r.slot}`;
        counts.set(k, (counts.get(k) || 0) + 1);
    }
    return counts;
}

async function availability(days = SCHEDULE.daysAhead) {
    const n = Math.min(Math.max(Number(days) || SCHEDULE.daysAhead, 1), 31);
    const dates = bookableDates(n);
    const counts = await bookedCounts(dates[0], dates[dates.length - 1]);
    return dates.map((iso) => {
        const closed = SCHEDULE.closedWeekdays.includes(weekday(iso));
        return {
            ...dayMeta(iso),
            closed,
            slots: closed ? [] : SCHEDULE.slots.map((time) => ({
                time,
                label: formatSlot(time),
                available: (counts.get(`${iso}|${time}`) || 0) < SCHEDULE.crewsPerSlot,
            })),
        };
    });
}

// Throws a message string when the slot can't be booked; returns nothing when OK.
async function slotProblem(date, slot) {
    const dates = bookableDates(SCHEDULE.daysAhead);
    if (!dates.includes(date)) return 'Pick a date within the next two weeks.';
    if (SCHEDULE.closedWeekdays.includes(weekday(date))) return "We're closed that day.";
    if (!SCHEDULE.slots.includes(slot)) return 'That time slot does not exist.';
    const counts = await bookedCounts(date, date);
    if ((counts.get(`${date}|${slot}`) || 0) >= SCHEDULE.crewsPerSlot) return 'That slot was just booked — please pick another time.';
    return null;
}

module.exports = { availability, slotProblem, bookableDates };
