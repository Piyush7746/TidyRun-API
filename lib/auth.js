const { GraphQLError } = require('graphql');
const { createAnonClient } = require('./supabase');

// Resolves the Supabase user from an `Authorization: Bearer <token>` header.
// Returns null (not an error) for missing/invalid tokens so public operations still work.
async function getUserFromAuthHeader(authHeader) {
    const token = authHeader?.split(' ')[1];
    if (!token) return null;

    const { data: { user }, error } = await createAnonClient().auth.getUser(token);
    if (error || !user) return null;
    return user;
}

// Call at the top of any resolver that requires a logged-in user.
function requireAuth(context) {
    if (!context.user) {
        throw new GraphQLError('Authentication required.', {
            extensions: { code: 'UNAUTHENTICATED', http: { status: 401 } },
        });
    }
    return context.user;
}

module.exports = { getUserFromAuthHeader, requireAuth };
