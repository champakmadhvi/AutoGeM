# AutoGeM Web

Next.js web workspace for the AI-assisted GeM seller platform.

## Local development

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

Visit http://localhost:3000.

## Environment

Required public Supabase settings:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

The publishable key is intended for browser use. Database and Storage access must remain protected by RLS. Never expose a Supabase secret/service-role key through `NEXT_PUBLIC_*` variables or commit credentials.

Configure at least one server-only AI provider key:
- `GEMINI_API_KEY`
- `GROQ_API_KEY`

## Supabase setup

Apply the migrations in `supabase/migrations/` in timestamp order (or use the Supabase CLI). The initial schema migration creates:
- `business_profiles`, `supply_categories`, `tender_shortlists`, and `business_documents`
- A private `business-documents` Storage bucket
- Per-user RLS policies for all tables and Storage objects
- Trigger-function execution restrictions, fixed search paths, and optimized ownership policies in the security-hardening migration

Authentication uses Supabase Auth with the SSR cookie client. In Supabase Dashboard → Authentication → URL Configuration, set the production Site URL and add the deployed app's `/auth/callback` URL plus local development callback URL to the Redirect URLs allow-list. Enable email confirmation as desired. The login screen supports email/password registration, sign-in, and password reset.

## Data and migration notes

The dashboard business profile persists through the authenticated `/api/business-profile` route. Document listing, upload, download and deletion use the private Supabase Storage bucket and the `business_documents` table. The browser never receives a service-role key.

**Existing MongoDB accounts and GridFS files are not automatically imported.** Users who had accounts in the previous MongoDB version must create a new Supabase Auth account. Old MongoDB data is not deleted by this application change; export and securely migrate any records you need before retiring the old database. Do not paste database passwords or Supabase secret keys into source control or chat.

## Current application scope

- Seller workspace dashboard and persistent business profile
- Supabase Auth email/password account flow and password recovery
- Private Supabase Storage document vault with owner-scoped metadata
- Server-side Gemini-first / Groq-fallback text analysis endpoint
- Public GeM tender discovery MVP
- Seller journey navigation and category configuration draft

## Tender discovery

The /tenders workspace loads the signed-in seller's saved business_profiles.supply_categories and combines those categories with optional product/service keywords. The authenticated Next.js API sends the search request to a separately hosted Playwright worker. This avoids relying on Vercel's outbound network path to reach GeM, which may refuse datacenter connections.

### Deploy the external worker

The worker source and Dockerfile are in worker/gem-scraper/. Deploy that directory as a Docker service on a host with outbound access to https://bidplus.gem.gov.in (for example, Railway, Render, or Fly.io). Build using its Dockerfile and expose port 8080.

Configure these server-only environment variables on the worker:
- GEM_SCRAPER_WORKER_TOKEN: a long, random bearer token. Generate a different secret for this service; do not commit it or paste it into chat.
- PORT: optional; defaults to 8080.

Configure these server-only environment variables in the Vercel project:
- GEM_SCRAPER_WORKER_URL: the worker's HTTPS base URL, without a trailing slash.
- GEM_SCRAPER_WORKER_TOKEN: exactly the same bearer token configured on the worker.

Do not use a NEXT_PUBLIC_ prefix for either variable. The worker exposes GET /health and an authenticated POST /search. The Next.js route checks worker health before starting a search and retries transient connection/server failures once with a short backoff. If the worker is missing or unavailable, AutoGeM returns a specific error instead of presenting an empty bid list.

The worker uses the official Playwright container image and browser, reads GeM's public page token, and makes same-origin searches with browser-managed cookies. It has bounded search pages and execution time. If GeM presents CAPTCHA/security verification, it stops; it does not solve or bypass verification. The service must be reachable over HTTPS and should be deployed in a region/network where GeM is accessible.

This uses GeM's public portal behavior, not a stable published API contract. GeM may change its token, markup, or response schema. Verify results directly at https://bidplus.gem.gov.in/all-bids. AutoGeM ranks keyword overlap only; it does not determine legal eligibility or bid suitability.

Before participating, open the official bid document and verify requirements, dates, corrigenda, buyer terms, delivery locations and eligibility. AutoGeM does not submit bids.

## Security hardening

Before production use with sensitive identity or financial records, validate file signatures (not just MIME type), add malware scanning, rate limits, audit logging, backup/retention controls, and test RLS using at least two separate accounts. Review Supabase Auth email settings and account recovery. Never upload GeM passwords, OTPs or CAPTCHA data. No authenticated GeM portal action or bid submission is automated.
