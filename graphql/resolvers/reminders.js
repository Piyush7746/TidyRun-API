// Rebook reminder settings and the in-app inbox.
const { supabase } = require('../../lib/supabase');
const { requireAuth } = require('../../lib/auth');
const { serviceByKey, REMINDER_CHOICES } = require('../../lib/catalog');
const { badInput, unwrap, notFound } = require('../../lib/errors');
const { loadReminderSettings, isUuid } = require('../../lib/loaders');
const { toNotification } = require('../../lib/mappers');
const { CATEGORIES, SETTING_VALUES, cadenceFor, latestCompletedPerCategory, nextReminderText } = require('../../lib/reminders');

async function settingsView(context) {
    const user = requireAuth(context);
    const settings = await loadReminderSettings(context);
    const rows = unwrap(await supabase.from('bookings').select('category, status, completed_at, scheduled_date').eq('user_id', user.id).eq('status', 'completed'));
    const latest = latestCompletedPerCategory(rows);
    return {
        defaultDays: settings.default_days ?? null,
        services: CATEGORIES.map((category) => ({
            category,
            serviceName: serviceByKey(category).name,
            setting: String(settings.per_service?.[category] ?? 'default'),
            effectiveDays: cadenceFor(settings, category),
            nextText: nextReminderText(category, settings, latest.find((b) => b.category === category)),
        })),
        channels: { push: settings.push, email: settings.email, inApp: settings.in_app },
    };
}

async function saveSettings(context, patch) {
    const user = requireAuth(context);
    const current = await loadReminderSettings(context);
    const next = { ...current, ...patch };
    unwrap(await supabase.from('reminder_settings').upsert({
        user_id: user.id,
        default_days: next.default_days,
        per_service: next.per_service,
        push: next.push,
        email: next.email,
        in_app: next.in_app,
        updated_at: new Date().toISOString(),
    }));
    context.memo?.delete('reminderSettings');
    return settingsView(context);
}

module.exports = {
    Query: {
        reminderSettings: (_p, _a, context) => settingsView(context),
        notifications: async (_p, _a, context) => {
            const user = requireAuth(context);
            const rows = unwrap(await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50));
            return rows.map(toNotification);
        },
        unreadNotificationCount: async (_p, _a, context) => {
            const user = requireAuth(context);
            const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user.id).is('read_at', null);
            if (error) throw badInput(error.message);
            return count || 0;
        },
    },
    Mutation: {
        updateReminderSettings: (_p, { input }, context) => {
            const patch = {};
            if (input.defaultNever) patch.default_days = null;
            else if (input.defaultDays != null) {
                if (!REMINDER_CHOICES.includes(input.defaultDays)) throw badInput(`Reminders can be every ${REMINDER_CHOICES.join(', ')} days.`);
                patch.default_days = input.defaultDays;
            }
            if (typeof input.push === 'boolean') patch.push = input.push;
            if (typeof input.email === 'boolean') patch.email = input.email;
            if (typeof input.inApp === 'boolean') patch.in_app = input.inApp;
            return saveSettings(context, patch);
        },
        setServiceReminder: async (_p, { category, setting }, context) => {
            if (!CATEGORIES.includes(category)) throw badInput('Unknown service.');
            if (!SETTING_VALUES.includes(String(setting))) throw badInput('Choose default, 30, 60, 90 or never.');
            const current = await loadReminderSettings(context);
            return saveSettings(context, { per_service: { ...current.per_service, [category]: String(setting) } });
        },
        markNotificationRead: async (_p, { id }, context) => {
            const user = requireAuth(context);
            if (!isUuid(id)) throw notFound('Notification');
            const row = unwrap(await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).eq('user_id', user.id).select().maybeSingle());
            if (!row) throw notFound('Notification');
            return toNotification(row);
        },
        markAllNotificationsRead: async (_p, _a, context) => {
            const user = requireAuth(context);
            const rows = unwrap(await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null).select('id'));
            return rows?.length || 0;
        },
    },
};
