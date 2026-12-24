# NHFR — National Healthcare Referral System

Use `/auth/signup` to register a patient or request a referring or receiving doctor account. Use `/auth/login` to sign in. Patients can share their patient ID with a referring doctor. A platform admin approves clinicians in Verification. Public registration cannot create an admin or claim an existing record.

**Demo only.** Use fictional data. This release does not verify email ownership or provide password recovery. The server stores salted scrypt hashes and revocable eight-hour sessions. No shared access code is needed.

## Run locally

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev` and open http://localhost:3000. PGlite initializes the local database on first use. Run `node --import tsx --test tests/accounts.test.ts` for isolated account and role tests.

## Repository layout

- The root Vite app uses React pages in `src/pages` and components in `src/components`.
- The `api` workspace exposes the Express routes in `src/api-app.ts` on Vercel. Local development uses `server.ts`.
- The `src/db` workspace contains the Drizzle schema, database clients and seed data. Apply the SQL files in `supabase/migrations` in order for a new Supabase database. The second migration blocks direct access by browser roles. Apply 003_accounts.sql before switching to account sign-in. Admin credentials are provisioned separately by the database operator.

Run `npm run lint` for TypeScript and `npm run build` for the web build. Deploy from the repository root. Check `/api/v1/health` and `/api/v1/public/stats` to verify the API and database.

## Deployment

Vercel runs the API in Mumbai. Its Supabase integration supplies the production-only POSTGRES_URL for the transaction pooler. Use POSTGRES_URL_NON_POOLING for migrations. The API verifies the pooler certificate with the [Supabase root CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) in src/db. Set PRESCRIPTION_SIGNING_SECRET for consistent signed links across instances.

Local development and previews without database credentials use PGlite. Keep production credentials server-side.
