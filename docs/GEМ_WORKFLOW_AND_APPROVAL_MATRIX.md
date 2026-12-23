# AutoGeM Workflow & Approval Matrix

| Workflow | AI may do | Required human checkpoint | Never autonomous |
|---|---|---|---|
| Business onboarding | Explain fields, extract document facts, flag gaps | Confirm legal/entity fields and declarations | Invent or submit registration declarations |
| GeM login | Launch official browser and show status | User enters credentials, OTP and CAPTCHA | Capture credentials or bypass security controls |
| Tender discovery | Search permitted public notices, deduplicate, alert | User decides relevance | Circumvent access controls or prohibited scraping |
| Tender analysis | Parse bid docs, clauses, BOQ and amendments | User validates unclear/high-risk clauses | Guarantee eligibility or legal interpretation |
| Go/no-go | Score documented fit and expose risks | Authorised business user decides | Commit or reject on user's behalf |
| Bid drafting | Prepare text, compliance matrix and attachments | Review each representation and file | Fabricate experience, certifications, turnover or claims |
| Pricing | Calculate scenarios from entered costs and assumptions | Finance/owner approves price, tax and margin | Choose final bid price or submit quote |
| Bid submission | Prepare checklist and guide user in portal | Final read-back and explicit approval | Submit/modify bid, sign declarations or accept auction terms |
| Catalogue | Draft descriptions and specifications | Approve every publication/change | Publish or alter live offering unapproved |
| Order fulfillment | Plan tasks and draft documents/reminders | Confirm inventory, dispatch and evidence | Falsely mark shipment/delivery/acceptance |
| Invoice/payment | Reconcile evidence and prepare drafts | Finance confirms values and submission | Issue invoice, alter bank details or assert payment received |
| Support/disputes | Organise evidence and draft responses | Legal/authorised user reviews and files | Settle, waive rights or make legal filing |

## Approval record
Each approval stores workspace, actor, action type, exact rendered payload hash, source evidence IDs, decision, timestamp and optional reason. A payload change invalidates prior approval. Approval is single-use and expires after a configurable short period.
