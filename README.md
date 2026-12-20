# NHFR — National Healthcare Referral System

Explore a sample referral from a referring doctor through provider acceptance and patient follow-up. Open `/auth/login` and choose a demo role.

**Use fictional data only.** Visitors share demo roles, including admin. Never connect a clinical database or upload real records. Vercel uses temporary storage per function instance, so changes can disappear or differ between requests.

## Run locally

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev` and open http://localhost:3000. PGlite initializes the local database on first use. Google sign-in is optional and requires Firebase environment variables.

## Repository layout

- The root Vite app uses React pages in `src/pages` and components in `src/components`.
- The `api` workspace exposes the Express routes in `src/api-app.ts` on Vercel. Local development uses `server.ts`.
- The `src/db` workspace contains the Drizzle schema, database clients and seed data. SQL lives in `supabase/migrations`.

Run `npm run lint` for TypeScript and `npm run build` for the web build. Deploy from the repository root. Check `/api/v1/health` and `/api/v1/public/stats` to verify the API and database.
