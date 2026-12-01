# TidyRun API

Node.js + Express backend for TidyRun, using Supabase (Postgres + Auth).

## Setup

```bash
npm install
cp .env.example .env   # fill in Supabase keys
npm run dev            # http://localhost:3001
```

## Endpoints

- `GET /health`
- `POST /api/auth/signup`, `POST /api/auth/login`
- `GET /api/profile` (requires `Authorization: Bearer <supabase access token>`)

## Structure

- `index.js` app, Socket.IO, route mounting
- `middleware/auth.js` verifies Supabase JWTs
- `lib/` Supabase, Redis, cache and mail helpers
- `routes/` Express routers
- `supabase/migrations` SQL migrations (`supabase db push`)
- `tests/` Vitest + Supertest
