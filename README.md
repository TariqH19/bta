# BTA Pay Sandbox

A small sandbox for testing BTA as a checkout payment method, saved demo methods, and crypto payment selection.

## Scope

- Customer accounts with BTA, demo card, demo bank, and crypto sandbox methods.
- Merchant profiles and shareable checkout sessions.
- A buyer selects a saved method and completes a simulated payment.
- EUR, USD and GBP checkout amounts use integer minor units.

This is not a payment processor. It does not collect card numbers, bank credentials, crypto keys, or move real money or crypto. Crypto payments only record a sandbox result; no blockchain is contacted.

## Stack

- `apps/api`: Fastify API, Prisma and MongoDB
- `apps/web`: Next.js customer, merchant and checkout pages
- `apps/mobile`: Expo customer app
- `packages/shared`: shared currency helpers

## Local setup

Requirements: Node.js 22+, pnpm 9+, Docker.

```bash
pnpm install
docker compose up -d mongo
# Copy apps/api/.env.example only if apps/api/.env does not already exist.
# Set DATABASE_URL to the intended MongoDB database and JWT_SECRET to 32+ random characters.
# For local setup, DATABASE_URL should point to localhost:27017/bta.
pnpm db:generate
pnpm db:push
pnpm dev
```

The active Prisma schema has been narrowed in source, but the shared Atlas `bta` database was not migrated. It still has collections from the previous schema. Do not point `pnpm db:push` at that shared database; Prisma may propose dropping those collections. Apply a reviewed migration after backing up and confirming the target.

- Web: http://localhost:3000
- API: http://localhost:4000/health
- Mobile: `pnpm --filter mobile start`

The MongoDB datasource must use a replica set for transactions if they are added later. Keep the URI scoped to the intended database. Never run schema changes against a shared database without reviewing the Prisma diff first.

## Main routes

- `/`: create an account or sign in
- `/methods`: manage sandbox payment methods
- `/merchant`: create checkout sessions
- `/checkout/[token]`: complete or cancel a sandbox checkout

See [the payment flow](docs/PAYMENT_FLOW.md) for the current model and API outline.
