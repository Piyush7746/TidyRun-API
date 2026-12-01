const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    host: process.env.BREVO_SMTP_HOST,
    port: Number(process.env.BREVO_SMTP_PORT) || 587,
    auth: {
        user: process.env.BREVO_SMTP_USERNAME,
        pass: process.env.BREVO_SMTP_PASSWORD
    }
});

async function sendEmail({ to, subject, html, text }) {
    const from = `"${process.env.BREVO_SENDER_NAME || 'TidyRun'}" <${process.env.BREVO_SENDER_EMAIL}>`;
    return transporter.sendMail({ from, to, subject, html, text });
}

module.exports = { sendEmail };
