// Daily sweep: for each user's latest completed booking per service, create the
// "time to rebook" notification (and email) once it's due. Idempotent thanks to the
// unique index notifications_rebook_once.
const cron = require('node-cron');
const { supabase } = require('./supabase');
const { serviceByKey, SCHEDULE } = require('./catalog');
const { defaultSettings, reminderInfo, latestCompletedPerCategory } = require('./reminders');
const { notify } = require('./notify');

async function runReminderSweep(io) {
    const { data: rows, error } = await supabase
        .from('bookings')
        .select('id, user_id, category, status, completed_at, scheduled_date')
        .eq('status', 'completed');
    if (error) {
        console.error('[reminders] sweep failed:', error.message);
        return 0;
    }
    const byUser = new Map();
    for (const r of rows || []) {
        if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
        byUser.get(r.user_id).push(r);
    }
    const { data: settingsRows } = await supabase.from('reminder_settings').select('*').in('user_id', [...byUser.keys()]);
    const settingsFor = new Map((settingsRows || []).map((s) => [s.user_id, s]));

    let created = 0;
    for (const [userId, list] of byUser) {
        const settings = settingsFor.get(userId) || defaultSettings();
        for (const b of latestCompletedPerCategory(list)) {
            const info = reminderInfo(b, settings);
            if (!info || info.daysLeft == null || info.daysLeft > 0) continue;
            const svc = serviceByKey(b.category);
            const n = await notify({
                userId,
                kind: 'rebook',
                title: svc.reminderTitle,
                body: `Your last ${svc.reminderWord} was ${info.daysSince} days ago — ready to book again?`,
                bookingId: b.id,
                io,
                email: true,
            });
            if (n) created += 1;
        }
    }
    if (created) console.log(`[reminders] created ${created} rebook reminder(s)`);
    return created;
}

function scheduleReminderJob(io) {
    // 9:00 AM every day, St. John's time
    cron.schedule('0 9 * * *', () => runReminderSweep(io), { timezone: SCHEDULE.timeZone });
    // Catch up on start so a restart never skips a day
    runReminderSweep(io).catch((err) => console.error('[reminders]', err.message));
}

module.exports = { runReminderSweep, scheduleReminderJob };
