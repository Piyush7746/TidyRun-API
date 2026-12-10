const { DEFAULT_REMINDER_DAYS, REMINDER_CHOICES } = require('./catalog');
const { todayISO, addDays, daysBetween, formatDate } = require('./dates');

const CATEGORIES = ['house', 'car', 'junk'];
const SETTING_VALUES = ['default', 'never', ...REMINDER_CHOICES.map(String)];

// Shape stored in `reminder_settings`; used when a user has no row yet.
const defaultSettings = () => ({
    default_days: DEFAULT_REMINDER_DAYS,
    per_service: { house: 'default', car: 'default', junk: 'default' },
    push: true,
    email: true,
    in_app: true,
});

// Days between a completed service and its rebook reminder, or null when off.
function cadenceFor(settings, category) {
    const per = settings.per_service?.[category] ?? 'default';
    if (per === 'never') return null;
    if (per === 'default') return settings.default_days ?? null;
    const n = Number(per);
    return Number.isFinite(n) ? n : settings.default_days ?? null;
}

// Reminder state for a completed booking row.
function reminderInfo(booking, settings, today = todayISO()) {
    const serviceDate = (booking.completed_at || booking.scheduled_date || '').slice(0, 10);
    if (booking.status !== 'completed' || !serviceDate) return null;
    const cadence = cadenceFor(settings, booking.category);
    const daysSince = daysBetween(serviceDate, today);
    if (cadence == null) return { cadence: null, daysSince, daysLeft: null, dueOn: null, text: 'Reminders off' };
    const daysLeft = cadence - daysSince;
    return {
        cadence,
        daysSince,
        daysLeft,
        dueOn: addDays(serviceDate, cadence),
        text: daysLeft <= 0 ? 'Rebook due' : `Reminder in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
    };
}

// Only the most recent completed booking per category drives a reminder.
function latestCompletedPerCategory(rows) {
    const latest = new Map();
    for (const b of rows) {
        if (b.status !== 'completed') continue;
        const key = b.category;
        const when = b.completed_at || b.scheduled_date;
        const cur = latest.get(key);
        if (!cur || (cur.completed_at || cur.scheduled_date) < when) latest.set(key, b);
    }
    return [...latest.values()];
}

function nextReminderText(category, settings, latest) {
    const cadence = cadenceFor(settings, category);
    if (cadence == null) return 'No reminders';
    if (!latest) return 'After your first booking';
    const info = reminderInfo(latest, settings);
    if (info.daysLeft <= 0) return `Due now — last service ${formatDate(latest.completed_at?.slice(0, 10) || latest.scheduled_date)}`;
    return `Next reminder ${formatDate(info.dueOn)}`;
}

module.exports = { CATEGORIES, SETTING_VALUES, defaultSettings, cadenceFor, reminderInfo, latestCompletedPerCategory, nextReminderText };
