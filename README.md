# TidyRun API

Node.js + Express + Apollo Server (GraphQL) backend for TidyRun, using Supabase (Postgres + Auth).

## Setup

```bash
npm install
cp .env.example .env   # fill in Supabase keys (service role key required)
supabase db push       # applies supabase/migrations (or paste them into the Supabase SQL editor, in order)
npm run dev            # GraphQL at http://localhost:3001/graphql (opens Apollo Sandbox in a browser)
```

Google sign-in: enable the Google provider in Supabase → Authentication → Providers, and add
`http://localhost:3000/auth/callback` to the allowed redirect URLs.

## Schema (`graphql/typeDefs.js`)

**Public:** `services`, `service(slug)`, `taxRates`, `carePlans`, `products`, `product(id)`,
`quote(input)`, `orderQuote(input)`, `availability(days)`, `checkPromo(code)`, `submitContact`, `signUp`, `login`

**Signed in:** `me`, `myProfile`, `updateProfile`, `myAddresses|myPhones|myVehicles` + add/update/delete,
`myBookings(status)`, `booking(id)`, `rebookDue`, `createBooking`, `cancelBooking`, `completeBooking`,
`reminderSettings`, `updateReminderSettings`, `setServiceReminder`, `notifications`, `unreadNotificationCount`,
`markNotificationRead`, `markAllNotificationsRead`, `subscribeCarePlan`, `cancelCarePlan`, `placeOrder`, `order(id)`, `myOrders`

Send `Authorization: Bearer <supabase access token>` for authenticated operations.
`GET /health` is kept as plain REST for uptime checks.

## How pricing works

`lib/catalog.js` holds the service catalog and pricing rules (ported from the client demo) and `lib/pricing.js` is a pure
pricing engine. Every quote and every booking is priced on the server: `createBooking` re-prices the config, so totals from the
browser are never trusted. Tax comes from the `tax_rates` table by the service address's province (falls back to a built-in table
if the DB can't be read), the care-plan discount from the user's profile, and promo codes from `promo_codes`.

## Reminders & realtime

- `lib/reminderJob.js` runs daily at 9:00 AM St. John's time (and on start): for each user's latest completed booking per service it
  creates a one-time "time to rebook" notification and emails it if the email channel is on (Brevo SMTP). Disable with `DISABLE_REMINDER_JOB=true`.
- Socket.IO: clients connect with `auth: { token }`; signed-in sockets join `user:<id>` and receive `notification` and `booking:updated`.

## Structure

- `index.js` starts the HTTP server + reminder job
- `app.js` Express + Apollo Server + Socket.IO wiring (`createApp()`)
- `graphql/typeDefs.js` schema; `graphql/resolvers/` one module per domain (auth, profile, catalog, account, bookings, reminders, shop)
- `graphql/context.js` per-request context (`user`, `io`, `memo`)
- `lib/` catalog, pricing, tax, schedule, reminders, notify, loaders, mappers, Supabase/Redis/mail helpers
- `supabase/migrations` SQL migrations
- `tests/` Vitest + Supertest (`pricing.test.js` covers the pricing engine and reminder maths)

## Adding a feature

1. Add types/fields to `graphql/typeDefs.js`
2. Create `graphql/resolvers/<feature>.js` exporting `{ Query, Mutation, <TypeName> }` (lowercase exports are helpers and aren't merged)
3. Register it in `graphql/resolvers/index.js`

## Demo-only behaviour

Payments are mocked (only the card's last 4 digits are stored), care-plan billing doesn't charge, and `completeBooking` is exposed to
customers so the demo flow can finish a job. Before launch: Stripe/PayPal, Stripe Billing for plans, and move `completeBooking` to a crew/admin role.

## Deployment (Vercel)

Production: https://tidyrun-api.vercel.app (GraphQL at `/graphql`).

- `api/index.js` runs the Express app as a Vercel function; `vercel.json` routes every path to it.
- Socket.IO and the in-process reminder timer only run with `npm run dev` / `npm start`.
  On Vercel, a daily Vercel Cron calls `GET /cron/reminders` (12:30 UTC = 9:00 St. John's),
  authenticated with `CRON_SECRET`.
- Production env vars: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
  `FRONTEND_URL` (comma-separated allowed sites), `CRON_SECRET`, `DISABLE_REMINDER_JOB=true`.
- Deploy: `npx vercel deploy --prod`. Auth redirect URLs live in `supabase/config.toml`
  (`supabase config push`).

