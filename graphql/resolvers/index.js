const scalars = require('./scalars');
const auth = require('./auth');
const profile = require('./profile');
const catalog = require('./catalog');
const account = require('./account');
const bookings = require('./bookings');
const reminders = require('./reminders');
const shop = require('./shop');

// Merge resolver maps from each domain module. Add new modules here.
// Only capitalized keys (Query, Mutation, type names like Booking) are merged,
// so modules can also export lowercase helpers for other modules to reuse.
const modules = [auth, profile, catalog, account, bookings, reminders, shop];

const resolvers = {
    ...scalars,
    Query: { health: () => 'ok' },
    Mutation: {},
};

for (const mod of modules) {
    for (const [key, value] of Object.entries(mod)) {
        if (!/^[A-Z]/.test(key)) continue;
        resolvers[key] = { ...(resolvers[key] || {}), ...value };
    }
}

module.exports = { resolvers };
