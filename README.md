# NHFR — National Healthcare Referral System

Open `/demo` to choose a fictional patient, referring doctor, receiving doctor or admin without signing in. Existing sign-in and signup links also show the role picker. Public visitors can use all demo roles. Never enter real patient data.

The admin Assignments page at `/admin/referrals` checks for unassigned emergency cases after 30 minutes and other cases after three hours. Checks run on requests, including queue refreshes. There is no independent timer. Emergency transfers must proceed directly.

## Run locally

Use Node.js 24 and npm. Run `npm ci`, then `NHFR_DEMO_MODE=true npm run dev` and open http://localhost:3000. PGlite initializes the isolated demo schema on first use. Run `node --import tsx --test tests/*.test.ts` to test both the demo and the retained account backend.

## Demo isolation

Set `NHFR_DEMO_MODE=true` on the server for this frontend. With the target database configured, run `NHFR_DEMO_MODE=true node --import tsx scripts/setup-demo.ts` before deploying. This creates and seeds the separate `nhfr_demo` schema. The public demo ignores account sessions and disables signup and login. Account records remain in the original schema. Restoring private operation also requires restoring the account frontend and applying migration 004 to the account schema.

## Repository layout

- The root Vite app uses React pages in `src/pages` and components in `src/components`.
- The `api` workspace exposes the Express routes in `src/api-app.ts` on Vercel. Local development uses `server.ts`.
- The `src/db` workspace contains the Drizzle schema, database clients and seed data. Apply the SQL files in `supabase/migrations` in order for a new Supabase database. The second migration blocks direct access by browser roles. Apply 003_accounts.sql before switching to account sign-in. Admin credentials are provisioned separately by the database operator.

Run `npm run lint` for TypeScript and `npm run build` for the web build. Deploy from the repository root. Check `/api/v1/health` and `/api/v1/public/stats` to verify the API and database.

## Deployment

Vercel runs the API in Mumbai. Its Supabase integration supplies the production-only POSTGRES_URL for the transaction pooler. Use POSTGRES_URL_NON_POOLING for migrations. The API verifies the pooler certificate with the [Supabase root CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) in src/db. Set PRESCRIPTION_SIGNING_SECRET for consistent signed links across instances.

Local development and previews without database credentials use PGlite. Keep production credentials server-side.
