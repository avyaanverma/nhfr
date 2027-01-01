# NHRS · National Health Referral System

NHRS is an interactive demo of how a patient referral moves from one doctor to another. Switch roles to see who can accept a referral, what the patient sees, and how the referring doctor follows up.

**[Try the demo](https://nhfr.vercel.app/demo)** · [Explore the workflow](https://nhfr.vercel.app/workflow) · [Browse the specialist directory](https://nhfr.vercel.app/directory)

> **Use fictional data only.** Anyone can explore the demo roles. Never enter real patient details or upload medical records. Do not use this demo for clinical care or emergencies.

## Follow a referral

1. **Referring doctor** — Choose **Refer patient** and select a sample patient. Send a referral directly to a specialist or offer it to several eligible doctors.
2. **Receiving doctor** — Review incoming offers and assigned cases. After a visit, record the outcome for the referring doctor.
3. **Patient** — Open the referral tracker to check the status and see which doctor is handling the case.
4. **Administrator** — Review unassigned referrals and assign an eligible doctor.

## Run locally

Use Node.js 24.12 or later in the 24.x series and npm. From the repository root, run `npm ci`, then start the demo with the command for your shell.

**PowerShell**

```powershell
$env:NHFR_DEMO_MODE = "true"
npm run dev
```

**macOS or Linux**

```sh
NHFR_DEMO_MODE=true npm run dev
```

Open [localhost:3000/demo](http://localhost:3000/demo). A fresh checkout uses a local database with sample data. Leave external database credentials unset.

## Development checks

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check TypeScript types |
| `npm test` | Run API integration and multilingual UI regression tests |
| `npm run build` | Build the web app |
| `npm run test:build` | Verify built assets, SEO files and Vercel routing configuration |

Pull requests and pushes to `main` run all four checks on Node.js 24 and 26. The canonical repository keeps the existing React app, API and database npm workspaces together; `api/index.ts` is the Vercel function entry point. Keep production credentials out of tests and use isolated PGlite demo data.
