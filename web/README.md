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
