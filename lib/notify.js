// Creates in-app notifications, pushes them over Socket.IO, and emails when the
// user has the email channel on. Email and sockets are best-effort.
const { supabase } = require('./supabase');
const { sendEmail } = require('./mail');

const mailConfigured = () => Boolean(process.env.BREVO_SMTP_HOST && process.env.BREVO_SENDER_EMAIL);

const emitToUser = (io, userId, event, payload) => {
    if (io && userId) io.to(`user:${userId}`).emit(event, payload);
};

async function getChannels(userId) {
    const { data } = await supabase.from('reminder_settings').select('push, email, in_app').eq('user_id', userId).maybeSingle();
    return data || { push: true, email: true, in_app: true };
}

async function getEmail(userId) {
    try {
        const { data } = await supabase.auth.admin.getUserById(userId);
        return data?.user?.email || null;
    } catch {
        return null;
    }
}

/**
 * @param {{ userId: string, kind: string, title: string, body: string, bookingId?: string,
 *           io?: import('socket.io').Server, email?: boolean }} n
 */
async function notify({ userId, kind, title, body, bookingId = null, io, email = false }) {
    const { data, error } = await supabase
        .from('notifications')
        .insert({ user_id: userId, kind, title, body, booking_id: bookingId })
        .select()
        .single();
    if (error) {
        // 23505 = the rebook reminder for this booking already exists
        if (error.code !== '23505') console.error('[notify]', error.message);
        return null;
    }
    emitToUser(io, userId, 'notification', { id: data.id, kind, title });

    if (email && mailConfigured()) {
        const channels = await getChannels(userId);
        const to = channels.email ? await getEmail(userId) : null;
        if (to) {
            sendEmail({ to, subject: title, text: body, html: `<p>${body}</p><p>— TidyRun</p>` })
                .catch((err) => console.error('[mail]', err.message));
        }
    }
    return data;
}

module.exports = { notify, emitToUser };
