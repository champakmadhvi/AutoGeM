# AutoGeM AI Seller Workspace — Product Blueprint

Research date: 2026-12-23.

## Product goal
Expand AutoGeM from a local public-tender discovery utility into a seller-side workbench that helps an Indian business prepare, understand, track and execute its GeM work. The app collects a business profile and source documents once, maintains reusable structured facts, discovers relevant bids, prepares catalogue/bid/order work packages, and shows every action and checkpoint in a transparent activity timeline.

This is an assistance and workflow product, not an unattended bidder. A human must review and explicitly approve every legally or financially consequential portal action. Login, OTP, CAPTCHA and security challenges stay with the user in the official GeM browser. Do not bypass bot controls, access restrictions, or store GeM passwords/OTP.

## GeM seller journey used as product backbone
The GeM Interactive LMS Seller Journey lists six seller courses:
1. Registration & Account Management
2. Catalogue Management
3. Bid and RA Participation
4. Order Fulfillment
5. Forward Auction
6. Vivad Se Vishwas

Official references:
- Seller help: https://gem.gov.in/support/sellers/?lang=english
- Help centre: https://gem.gov.in/help
- Buyer/seller support: https://gem.gov.in/support/buyers_sellers/?lang=english
- Seller LMS catalogue: https://elearning.gem.gov.in/course/index.php?categoryid=2
- Seller training landing page: https://gem.gov.in/training/training_module
- User-provided final user manual (15 Feb 2024): https://assets-bg.gem.gov.in/resources/upload/shared_doc/final-user-manual-15-02-24_1708410155.pdf
- GeM handbook: https://assets-bg.gem.gov.in/resources/pdf/GeM_handbook.pdf

The supplied 2024 manual and training landing page were not machine-readable in this research environment. They must be re-reviewed through a user-authenticated browser before claiming the current UI or exact procedures are verified. The LMS course names and handbook establish the top-level journey, not every portal screen or rule.

## Primary user journey
1. Sign in to AutoGeM using a managed identity provider and create a workspace for one legal business/entity.
2. Complete the business profile: legal name, organisation type, GSTIN/PAN references, Udyam/MSME and startup/local-content declarations where applicable, address, authorised signatories, bank details metadata, product/service categories, capability, delivery regions, capacity and contacts.
3. Upload business documents into private storage. Show progress, type, parsed status, expiry, source page/section, confidence and missing/ambiguous fields.
4. AI extracts facts into a review queue. User confirms the canonical fact ledger; model output never silently becomes a legal declaration.
5. Connect to GeM by opening a dedicated visible browser session or using an official supported integration if one is available. User logs in directly and handles OTP/CAPTCHA.
6. System runs a user-approved plan: discover notices, parse bid/BOQ attachments, compare eligibility, prepare draft response material, prepare catalogue drafts, and monitor order milestones.
7. Each unit of work appears in an event stream with status, inputs, outputs, provider/model, timestamps, source evidence, retry state and user decision.
8. Human reviews and approves final submission/action in official GeM. Capture reference number and evidence afterwards.

## Feature inventory

### A. Identity, workspace and access
- Email/passwordless sign-in and optional MFA through a managed identity provider.
- Multi-tenant workspace and roles: Owner, Admin, Bid Manager, Catalogue Manager, Operations, Finance, Read-only Auditor.
- Invite/revoke members; least-privilege permissions; immutable audit history.
- Business profile wizard with completeness and document-expiry indicators.
- No GeM password fields in AutoGeM. Never store raw OTP or CAPTCHA answers.

### B. Business document vault
- Private object storage with tenant-scoped access, short-lived signed downloads and encryption.
- Upload PDF, DOCX, XLSX, CSV, images and ZIP with type/size allowlists and malware scanning.
- Parse PAN, GST registration, Udyam, incorporation/partnership docs, authorisation letters, bank proof, ISO/quality certificates, product datasheets, test reports, past performance, work orders, completion certificates, turnover/net-worth/CA certificates, audited statements and declarations.
- Each fact stores source document, page/sheet, extraction method, confidence, extracted timestamp and verification status.
- Versioning, expiry reminders, duplicate detection, missing-document checklist, export/delete controls.
- Do not infer eligibility from a document's mere presence; validate exact tender clauses and applicable rules.

### C. AI orchestration (Gemini + Groq)
- Provider adapter with independent API keys stored server-side only.
- Gemini primary for long-context document understanding, multimodal documents and structured extraction; Groq for fast classification, routing, short summaries and inexpensive drafting. Keep routing configurable and benchmark actual model availability/cost.
- All model outputs are schema-validated, evidence-linked and confidence-scored.
- Fallback provider, timeouts, exponential backoff, retry ceilings, rate limiting, token/cost metering and per-workspace budgets.
- Prompt/version registry, provider/model traces, redaction and human review for sensitive output.
- Model text must never directly trigger portal writes or bid submission.

### D. Tender discovery (extend existing AutoGeM)
- Preserve current location and BOQ-title searches.
- Add saved searches by state/city/district, buyer organisation, category, keywords/regex, product/service, bid type, publish/end date, estimated value and qualification flags (only if visible and reliably extractable).
- Schedule searches only within permitted access patterns; respect terms, rate limits and technical restrictions.
- Deduplicate by bid number + amendment/version; retain snapshots and deltas.
- Parse bid notices, BOQ, corrigenda, annexures, ATC and technical specs.
- Alert on new bid, amendment, closing-date movement, pre-bid meeting, query deadlines and submission milestones.
- Store source URL, fetched time, exact filters, matched reason, document links, extraction confidence and raw evidence.
- Prefer public pages/documents. Avoid scraping behind login unless expressly permitted; use visible, user-triggered interactions.

### E. Tender qualification and go/no-go
- Extract turnover, experience, OEM status, authorisation, certifications, EMD/exemption, MSE/startup relaxations, local content, delivery locations, technical parameters, sample/demo, past performance, legal declarations, deadlines and forms.
- Map each requirement to verified business facts/documents.
- Mark each clause Met / Not met / Needs evidence / Unclear / Not applicable; cite exact page/clause.
- Separate hard disqualifiers; never represent AI confidence as a legal guarantee.
- Explain risks and missing evidence. Go/no-go is advisory only.

### F. Bid response studio
- Parse BOQ lines and technical compliance matrices.
- Generate clause-wise compliance matrix with sources and unresolved gaps.
- Draft technical response, methodology, delivery plan, QA plan, warranty/service commitments, company profile and cover letters from approved facts only.
- Generate forms/declarations only from user-confirmed facts; flag legal declarations for professional review.
- Commercial worksheet for landed costs, taxes, freight, installation, warranty, service, overhead, margin, bid security and cash flow; show formulas and assumptions.
- Compare relevant public award/market information only where reliably available; label source/date and never fabricate benchmarking.
- Submission checklist, file format validation, attachment matrix and deadline calendar.
- Named authorised user reviews exact files, values, terms and final portal screen before any submission.

### G. Catalogue / offerings studio
- Import product/service master data from Excel/CSV.
- Generate draft descriptions, keywords, specification mapping, image checklist and category suggestions.
- Validate mandatory attributes against current official category form; distinguish facts from AI-suggested copy.
- Track offer price, stock, delivery locations, lead time, warranty and refresh reminders.
- Version drafts; preserve previous values.
- No live catalogue change without explicit per-change approval.

### H. Orders and fulfillment
- Import/track order details and milestones using supported GeM access.
- Parse order, consignee, quantity, delivery date, inspection/acceptance requirements and special terms.
- Plan inventory reservation, procurement, packing, dispatch, e-way bill/invoice evidence, delivery proof and communications.
- Track acceptance/CRAC/inspection, invoice generation, payment status and overdue escalations only when portal exposes the state.
- Generate draft dispatch notes, acknowledgements and invoice support documents.
- Human approval for dispatch confirmation, invoice creation, acceptance of contractual change or financial statement.

### I. Support, disputes and post-order
- Complaint/incident tracker, response drafts, evidence bundle, ticket number and status.
- Warranty/after-sales obligations and due dates.
- Vivad Se Vishwas case folder: timeline, notices, amount/deposit ledger, documents, draft chronology and counsel review.
- Never file legal responses, accept settlement terms or waive rights autonomously.

### J. Dashboard, activity and control plane
- Business readiness and profile completeness.
- Bid pipeline: discovered, qualification review, go/no-go, drafting, awaiting approval, submitted (user-confirmed), won/lost/closed.
- Catalogue quality, order fulfillment, delivery deadlines, invoices/payment receivables and support cases.
- AI activity feed shows what/why/source/evidence/tool/provider/model/result/duration/token cost/warnings/approval request.
- Pause/resume/cancel, inspect plan, edit inputs and retry failed steps.
- In-app and optional email/WhatsApp notifications (consent and provider setup required).
- Downloadable audit pack.

## AI agent roles
1. Intake & Profile Agent — onboarding and completeness checklist.
2. Document Intelligence Agent — parse and evidence-map files.
3. Tender Discovery Agent — saved searches and bid ingestion.
4. Bid Document Analyst — amendments, BOQ, ATC and clause extraction.
5. Eligibility Analyst — requirements-to-evidence matrix.
6. Bid Strategy Analyst — advisory go/no-go and commercial assumptions.
7. Response Drafter — draft from verified facts.
8. Catalogue Assistant — product/service master and offering drafts.
9. Order Operations Assistant — milestone and fulfillment task preparation.
10. Finance Reconciliation Assistant — invoice/payment evidence tracker, not accounting authority.
11. Support/Dispute Assistant — tickets and evidence bundle drafts.
12. Compliance Auditor — check facts, sources, approvals and audit completeness.

Use a deterministic workflow/state machine. Agents are not unrestricted autonomous peers. Each tool has explicit permissions and typed schemas; writes require a separate approval path.

## Target architecture
- Frontend: Next.js + TypeScript + Tailwind/shadcn on Vercel.
- Auth: Auth.js, Clerk or Supabase Auth (choose after environment review); do not build password storage.
- Database: PostgreSQL (Neon/Supabase) with tenant_id on all records and row-level policies.
- File storage: private S3-compatible storage or Vercel Blob with signed access and lifecycle rules.
- AI: Gemini API + Groq API behind provider adapter. Keys in server environment only; never NEXT_PUBLIC.
- Queue/workflows: durable workflow/queue for multi-step parsing and monitoring. Vercel Functions for short API/streaming.
- GeM browser worker: separate user-controlled desktop/managed browser worker using Playwright, visible browser and tenant-scoped session. Never upload browser profile/cookies to cloud.
- Realtime: SSE/WebSocket or database realtime for activity.
- Observability: structured logs, traces, usage/cost budgets and redaction.
- Deployment: Git-connected Vercel frontend/API; separate worker hosting for long tasks.

### Important deployment constraint
Vercel Functions have plan/runtime-dependent duration limits (Hobby currently max 300 seconds; Pro/Enterprise generally up to 800 seconds, with extended beta options). Use durable workflows/queues or a separate worker for long-running tender parsing and browser sessions. A visible interactive GeM session is not a normal stateless serverless request. References: https://vercel.com/docs/functions/limitations and https://vercel.com/docs/functions/configuring-functions/duration.

## Suggested data model
users, workspaces, workspace_members, businesses, business_facts, documents, document_extractions, saved_searches, bids, bid_versions, bid_documents, bid_events, requirements, eligibility_assessments, compliance_items, bid_workspaces, response_drafts, commercial_scenarios, approval_requests, catalog_items, catalogue_versions, catalogue_attributes, purchase_orders, order_milestones, deliveries, invoices, payment_events, incidents, support_tickets, dispute_cases, workflow_runs, workflow_steps, activity_events, approvals, model_usage, audit_events, notifications, integration_sessions.

Tenant isolation and role/access policies are mandatory.

## Delivery roadmap
### Phase 0 — safety and architecture
Confirm GeM acceptable-use/access rules and current API availability; separate permitted automation from user-driven browser tasks; choose auth/database/storage/queue; threat model and data retention plan.

### Phase 1 — web foundation
Login, tenant/workspace, business profile wizard, document vault, AI provider adapter and activity timeline. Preserve current desktop tender finder; build a desktop-worker bridge contract rather than porting Chromium to Vercel.

### Phase 2 — tender intelligence MVP
Saved searches, attachment/corrigenda ingestion, deduplication, AI parsing, clause extraction, evidence-based eligibility matrix and alerts.

### Phase 3 — bid response studio
Compliance matrix, draft response, commercial calculator, submission checklist and approval gates. No automatic bid submission.

### Phase 4 — catalogue and order operations
Catalogue drafts/refresh checks, order/dispatch milestones, invoice/payment evidence tracker.

### Phase 5 — disputes, reporting and scale
Ticket/dispute case files, audit packs, multi-user controls, cost optimisation and analytics.

## MVP acceptance criteria
- User creates workspace and business profile.
- Supported documents upload; extracted facts retain page-level provenance and can be edited/confirmed.
- Gemini/Groq calls happen server-side and log provider/model/usage.
- User runs saved bid searches and inspects evidence-backed results.
- Bid extraction returns source-linked fields and explicit unknowns.
- Eligibility matrix links clauses to business evidence or gaps.
- Activity feed shows every stage, retry, warning, model, evidence and approval.
- No GeM credential/OTP/CAPTCHA is collected.
- No submission, catalogue publication, financial commitment, legal filing or contract change without explicit final approval.
- Tests cover tenant isolation, file access, prompt injection in documents, schema validation, model failure, idempotent retries and audit integrity.
