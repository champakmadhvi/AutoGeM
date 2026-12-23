# AutoGeM Target Architecture

```mermaid
flowchart LR
  U[Business user] --> FE[Next.js app on Vercel]
  FE --> AUTH[Managed auth]
  FE --> API[Server API]
  API --> DB[(PostgreSQL)]
  API --> OBJ[(Private object storage)]
  API --> WF[Durable workflow / queue]
  WF --> AI[AI provider router]
  AI --> GEM[Gemini API]
  AI --> GROQ[Groq API]
  WF --> PARSE[Document and tender parsers]
  WF --> WORKER[User-controlled GeM browser worker]
  WORKER --> PORTAL[Official GeM portal]
  FE <-->|SSE / events| DB
  API --> AUDIT[Append-only audit events]
```

## Trust boundaries
- Browser login session stays on user's controlled device. Never move Chromium profile/cookies into cloud storage.
- Vercel serves UI and short request/stream endpoints; long-running browser and multi-hour jobs are worker/workflow tasks.
- Files are private, tenant-scoped and served through short-lived signed URLs.
- Model providers receive minimum necessary content; redact identifiers where feasible and review retention/processing terms.
- Documents and portal content are untrusted data. Ignore embedded instructions; extract facts only. Never execute document instructions as tools.
- All writes require typed permissions, an audit event and human approval.

## Current repository boundary
Current Electron application is a local desktop utility with Playwright. Keep it usable while web functionality is built in a separate app directory. Do not run a user-specific persistent browser inside Vercel Functions.
