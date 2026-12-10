// Date helpers that work on plain 'YYYY-MM-DD' strings in the business time zone
// (St. John's), so a booking date never shifts with the server's own time zone.
const { SCHEDULE } = require('./catalog');

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function todayISO(timeZone = SCHEDULE.timeZone, now = new Date()) {
    // en-CA formats as YYYY-MM-DD
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const toUTC = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
};
const fromUTC = (dt) => dt.toISOString().slice(0, 10);

const addDays = (iso, n) => {
    const dt = toUTC(iso);
    dt.setUTCDate(dt.getUTCDate() + n);
    return fromUTC(dt);
};
const daysBetween = (fromIso, toIso) => Math.round((toUTC(toIso) - toUTC(fromIso)) / 864e5);
const weekday = (iso) => toUTC(iso).getUTCDay();
const isISODate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromUTC(toUTC(s)) === s;

const formatLong = (iso) => {
    const dt = toUTC(iso);
    return `${DOW[dt.getUTCDay()]}, ${MON[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
};
const formatDate = (iso) => {
    const dt = toUTC(iso);
    return `${MON[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
};
const formatSlot = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    const suffix = h >= 12 ? 'PM' : 'AM';
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
};

module.exports = { DOW, MON, todayISO, addDays, daysBetween, weekday, isISODate, formatLong, formatDate, formatSlot };
