const auth = require('./auth');
const profile = require('./profile');

// Merge resolver maps from each domain module. Add new modules here.
const modules = [auth, profile];

const resolvers = {
    Query: { health: () => 'ok' },
    Mutation: {},
};

for (const mod of modules) {
    Object.assign(resolvers.Query, mod.Query);
    Object.assign(resolvers.Mutation, mod.Mutation);
}

module.exports = { resolvers };
