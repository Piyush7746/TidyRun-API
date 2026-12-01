const { getUserFromAuthHeader } = require('../lib/auth');

// Builds the per-request context passed to every resolver.
async function buildContext({ req }) {
    const user = await getUserFromAuthHeader(req.headers.authorization);
    return {
        user,
        io: req.app.get('io'),
    };
}

module.exports = { buildContext };
