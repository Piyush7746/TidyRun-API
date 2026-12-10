// Vercel entry point: runs the Express app as one serverless function.
// The app is built once per function instance and reused across requests.
// (Locally, `npm run dev` uses index.js, which also starts Socket.IO and the reminder timer.)
const { createApp } = require('../app');

let appPromise;

module.exports = async (req, res) => {
    appPromise ||= createApp().then(({ app }) => app);
    const app = await appPromise;
    return app(req, res);
};
