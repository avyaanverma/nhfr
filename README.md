# NHFR — National Healthcare Referral System

Explore a sample referral from a referring doctor through provider acceptance and patient follow-up. Open `/auth/login` and enter the demo code to choose a role.

**Use fictional data only.** Visitors share demo roles, including admin. Never connect a clinical database or upload real records. The Vercel production demo persists shared records in Supabase Postgres. Anyone with the code can select any demo role.

## Run locally

Use Node.js 24 and npm. Set `NHFR_DEMO_CODE` in the ignored root `.env` to 32 random bytes encoded as 64 lowercase hex characters (generate with `openssl rand -hex 32`). Set the same variable separately in each deployment before publishing. Missing or malformed values disable workspace access. Never use a VITE_ prefix.

The shared access code protects the demo only. Browser sessions expire after eight hours. Sign out clears the browser cookie. Rotate the code and restart or redeploy to invalidate all sessions. Replace the shared gate and demo role selection with account-based authorization before any real use.

Run `npm ci`, then `npm run dev` and open http://localhost:3000. PGlite initializes the local database on first use. Google sign-in is optional and requires Firebase environment variables.

## Repository layout

- The root Vite app uses React pages in `src/pages` and components in `src/components`.
- The `api` workspace exposes the Express routes in `src/api-app.ts` on Vercel. Local development uses `server.ts`.
- The `src/db` workspace contains the Drizzle schema, database clients and seed data. Apply the SQL files in `supabase/migrations` in order for a new Supabase database. The second migration blocks direct access by browser roles.

Run `npm run lint` for TypeScript and `npm run build` for the web build. Deploy from the repository root. Check `/api/v1/health` and `/api/v1/public/stats` to verify the API and database.

## Deployment

Vercel runs the API in Mumbai. Its Supabase integration supplies the production-only POSTGRES_URL for the transaction pooler. Use POSTGRES_URL_NON_POOLING for migrations. The API verifies the pooler certificate with the [Supabase root CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) in src/db. Set PRESCRIPTION_SIGNING_SECRET for consistent signed links across instances.

Local development and previews without database credentials use PGlite. Keep production credentials server-side.
