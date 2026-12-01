const { GraphQLError } = require('graphql');
const { supabase } = require('../../lib/supabase');
const { requireAuth } = require('../../lib/auth');

// DB rows are snake_case; GraphQL fields are camelCase.
const toProfile = (row) => row && ({
    id: row.id,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
});

module.exports = {
    Query: {
        myProfile: async (_parent, _args, context) => {
            const user = requireAuth(context);
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', user.id)
                .maybeSingle();
            if (error) throw new GraphQLError(error.message);
            return toProfile(data);
        },
    },
    Mutation: {
        updateProfile: async (_parent, { input }, context) => {
            const user = requireAuth(context);
            const { data, error } = await supabase
                .from('profiles')
                .update({
                    full_name: input.fullName,
                    avatar_url: input.avatarUrl,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', user.id)
                .select()
                .single();
            if (error) throw new GraphQLError(error.message);
            return toProfile(data);
        },
    },
};
