# AutoGeM Web (foundation)

Next.js web workspace for the AI-assisted GeM seller platform.

## Local development
```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```
Visit http://localhost:3000.

Configure at least one server-only key:
- GEMINI_API_KEY
- GROQ_API_KEY

The AI route is intentionally server-side. Never expose provider keys via NEXT_PUBLIC variables.

## Current scope
- Seller-workspace dashboard and draft business profile UI
- Seller journey navigation
- Local document selection UI (not persisted yet)
- Activity stream for user-visible AI work
- Server-side Gemini-first / Groq-fallback text analysis endpoint

## Not yet production-ready
Authentication, PostgreSQL persistence, private object storage, upload scanning/OCR, durable job execution, real-time multi-user activity, and official GeM session bridge still need implementation/configuration. Do not use the demo profile form to store PAN/GST/bank data in production until secure persistence and access controls are implemented. No portal write or submission automation is implemented.

## Deployment
Import the repository into Vercel and set Root Directory to `web`. Add the server environment keys in Vercel Project Settings > Environment Variables. Link-based deployment will follow commits on the connected branch. Use a separate worker for long-lived browser sessions and durable workflows for long-running parsing; do not run the persistent Playwright browser in a serverless function.


## Tender discovery (MVP)

The `/tenders` workspace searches public ongoing bid listings on GeM BidPlus using the selected supply categories and extra keywords. It requests the public listing page to establish a session, then queries the portal's public search endpoint. No GeM login, password, OTP or CAPTCHA is used.

The endpoint is a public-facing portal implementation detail, not a stable published API contract. GeM may change its session token, response schema or request behavior. If search stops working, verify results directly at https://bidplus.gem.gov.in/all-bids. AutoGeM normalizes public listing fields and ranks keyword overlap only; it does not determine legal eligibility or bid suitability.

Before participating, open the official bid document and verify all requirements, dates, corrigenda, buyer terms, delivery locations and eligibility conditions. AutoGeM does not submit bids.
