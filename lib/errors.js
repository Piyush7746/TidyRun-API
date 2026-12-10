const { GraphQLError } = require('graphql');

const badInput = (message) => new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
const notFound = (what = 'Record') => new GraphQLError(`${what} not found.`, { extensions: { code: 'NOT_FOUND' } });
const dbError = (error) => {
    console.error('[db]', error.message);
    return new GraphQLError('Something went wrong saving or loading your data.', { extensions: { code: 'INTERNAL_SERVER_ERROR' } });
};

// Throw on a Supabase { error }, else return data.
const unwrap = ({ data, error }) => {
    if (error) throw dbError(error);
    return data;
};

// Per-request memo so field resolvers don't refetch the same row (see graphql/context.js).
const memo = (context, key, fn) => {
    if (!context.memo) context.memo = new Map();
    if (!context.memo.has(key)) context.memo.set(key, fn());
    return context.memo.get(key);
};

module.exports = { badInput, notFound, dbError, unwrap, memo };
