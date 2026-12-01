# TidyRun API

Node.js + Express + Apollo Server (GraphQL) backend for TidyRun, using Supabase (Postgres + Auth).

## Setup

```bash
npm install
cp .env.example .env   # fill in Supabase keys
npm run dev            # GraphQL at http://localhost:3001/graphql (opens Apollo Sandbox in a browser)
```

## Schema (`graphql/typeDefs.js`)

- `Query.health`, `Query.me`, `Query.myProfile`
- `Mutation.signUp`, `Mutation.login`, `Mutation.updateProfile`

Send `Authorization: Bearer <supabase access token>` for authenticated operations.
`GET /health` is kept as plain REST for uptime checks.

## Structure

- `index.js` starts the HTTP server
- `app.js` Express + Apollo Server + Socket.IO wiring (`createApp()`)
- `graphql/typeDefs.js` schema
- `graphql/resolvers/` one resolver module per domain, merged in `index.js`
- `graphql/context.js` per-request context (`user`, `io`)
- `lib/auth.js` token verification + `requireAuth(context)`
- `lib/` Supabase, Redis, cache and mail helpers
- `supabase/migrations` SQL migrations (`supabase db push`)
- `tests/` Vitest + Supertest against `/graphql`

## Adding a feature

1. Add types/fields to `graphql/typeDefs.js`
2. Create `graphql/resolvers/<feature>.js` exporting `{ Query, Mutation }`
3. Register it in `graphql/resolvers/index.js`
