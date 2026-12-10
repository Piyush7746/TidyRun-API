const { GraphQLError } = require('graphql');
const { supabase } = require('../../lib/supabase');
const { check } = require('../../lib/validators');

const toSession = (s) => s && ({
    accessToken: s.access_token,
    refreshToken: s.refresh_token,
    expiresAt: s.expires_at,
});

const badInput = (message) =>
    new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });

module.exports = {
    Query: {
        me: (_parent, _args, { user }) => user && { id: user.id, email: user.email },
    },
    Mutation: {
        signUp: async (_parent, args) => {
            const email = check.email(args.email);
            const password = check.password(args.password);
            const fullName = args.fullName ? check.name(args.fullName, 'Full name') : null;
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: fullName ? { data: { full_name: fullName } } : undefined,
            });
            if (error) throw badInput(error.message);
            return { user: data.user, session: toSession(data.session) };
        },
        login: async (_parent, { email, password }) => {
            const { data, error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) {
                throw new GraphQLError(error.message, { extensions: { code: 'UNAUTHENTICATED' } });
            }
            return { user: data.user, session: toSession(data.session) };
        },
    },
};
