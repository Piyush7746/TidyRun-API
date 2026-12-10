const { getUserFromAuthHeader } = require('../lib/auth');

// Builds the per-request context passed to every resolver.
// `memo` caches rows shared by several resolvers in one request (see lib/loaders.js).
async function buildContext({ req }) {
    const user = await getUserFromAuthHeader(req.headers.authorization);
    return {
        user,
        io: req.app.get('io'),
        memo: new Map(),
    };
}

module.exports = { buildContext };
