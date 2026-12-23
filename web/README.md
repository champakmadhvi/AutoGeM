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

Configure the Supabase project URL and publishable key before enabling Supabase-backed authentication or data routes:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

The publishable key is intended for browser use and is protected by Row Level Security. Never expose a Supabase secret/service-role key through `NEXT_PUBLIC_*` variables or commit credentials.

Configure at least one server-only AI provider key:
- `GEMINI_API_KEY`
- `GROQ_API_KEY`

## Supabase foundation

The Supabase migration is in `supabase/migrations/202612230001_initial_schema.sql`. Apply it to the intended Supabase project using the Supabase SQL Editor or Supabase CLI.

It creates:
- `business_profiles` for persistent seller profile details
- `supply_categories` for owner-scoped supply categories
- `tender_shortlists` for saved tender references and notes
- `business_documents` for private object metadata
- A private `business-documents` Storage bucket with per-user folder policies
- Row Level Security policies that restrict each table and storage object to the authenticated owner

Supabase browser and server client factories are available at `lib/supabase/client.ts` and `lib/supabase/server.ts`. The server client uses the Next.js cookie store and supports the Supabase SSR session pattern.

**Migration status:** this is the first foundation commit. The existing MongoDB authentication and GridFS document routes remain active until Supabase credentials are configured and the authentication, profile, and storage routes are migrated and verified. Do not remove MongoDB environment values or existing user data during this staged transition. No automatic MongoDB-to-Supabase data migration is performed by this SQL.

## Current application scope

- Seller-workspace dashboard and business profile UI
- Seller journey navigation
- Server-side Gemini-first / Groq-fallback text analysis endpoint
- Public GeM tender discovery MVP
- Existing MongoDB authentication and private GridFS document vault (temporary migration compatibility)
- Supabase schema, RLS, private Storage bucket, and SSR client foundation

## Tender discovery

The `/tenders` workspace searches public ongoing bid listings on GeM BidPlus using selected supply categories and extra keywords. It requests the public listing page to establish a session, then queries the portal's public search endpoint. No GeM login, password, OTP or CAPTCHA is used.

The endpoint is a public-facing portal implementation detail, not a stable published API contract. GeM may change its session token, response schema or request behavior. If search stops working, verify results directly at https://bidplus.gem.gov.in/all-bids. AutoGeM normalizes public listing fields and ranks keyword overlap only; it does not determine legal eligibility or bid suitability.

Before participating, open the official bid document and verify all requirements, dates, corrigenda, buyer terms, delivery locations and eligibility conditions. AutoGeM does not submit bids.

## Legacy MongoDB authentication and private document vault

The account flow is separate from GeM credentials:
- `/login` supports account creation and sign-in with email/password.
- Passwords are hashed with bcrypt; the application session is a signed, HTTP-only, same-site cookie.
- MongoDB stores account records and document metadata.
- Uploaded files are stored in a private MongoDB GridFS bucket. Listing, download and deletion are scoped to the authenticated owner.
- Uploads accept PDF, Office documents, CSV and common image formats, up to 15 MB each.

These routes are retained only to avoid disrupting existing accounts while the Supabase migration is completed. Do not treat the current application as fully migrated just because the Supabase schema is present.

## Security and production hardening

Before storing real PAN, GST, bank, identity or financial documents, complete the Supabase auth cutover, test RLS with separate user accounts, add email verification and rate limits, validate file signatures, add malware scanning, audit logging, backup/retention controls and test account recovery. Use least-privilege credentials and TLS. Do not upload GeM passwords, OTPs or CAPTCHA data. No authenticated GeM portal action or bid submission is automated.
