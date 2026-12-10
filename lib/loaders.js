// Per-request loaders shared across resolver modules (memoized on context).
const { supabase } = require('./supabase');
const { unwrap, memo, notFound } = require('./errors');
const { defaultSettings } = require('./reminders');

const loadProfileRow = (context) => memo(context, 'profile', async () => {
    if (!context.user) return null;
    return unwrap(await supabase.from('profiles').select('*').eq('id', context.user.id).maybeSingle());
});

const loadReminderSettings = (context) => memo(context, 'reminderSettings', async () => {
    if (!context.user) return defaultSettings();
    const row = unwrap(await supabase.from('reminder_settings').select('*').eq('user_id', context.user.id).maybeSingle());
    return row || defaultSettings();
});

// Fetch one of the user's own rows (addresses / phones / vehicles / bookings / orders) or throw NOT_FOUND.
async function ownRow(table, id, userId, what) {
    const row = unwrap(await supabase.from(table).select('*').eq('id', id).eq('user_id', userId).maybeSingle());
    if (!row) throw notFound(what);
    return row;
}

const isUuid = (s) => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

module.exports = { loadProfileRow, loadReminderSettings, ownRow, isUuid };
