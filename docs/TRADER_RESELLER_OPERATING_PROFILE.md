# AutoGeM operating profile — Trader / Reseller

## Confirmed operating scope
- Business type: Trader / Reseller.
- Product families: stationery supplies, office supplies, packaging material, computer materials, housekeeping supplies.
- Scope: complete GeM seller operations.
- Users: one business owner (single-user workspace).

These are initial business preferences, not verified facts about legal registration, turnover, certifications, OEM relationships, stock, or GeM eligibility.

## Business-specific implications

### 1. Trader/reseller verification
The onboarding flow should distinguish a trader/reseller from a manufacturer and ask the owner to verify:
- Legal entity type and registered business details.
- GST/PAN references and applicable registrations.
- Whether the business has OEM authorisation, brand authorisation, distributor/dealer certificates or direct manufacturer supply arrangements.
- Whether it owns inventory, sources against confirmed orders, uses a hybrid model or drop-ships.
- Product brands, models, warranty/service coverage and delivery footprint.
- Any category-specific eligibility, certification, test report or experience evidence.

Do not claim OEM status or manufacturer status based on a brand name, invoice or catalogue listing. Tender conditions and the current GeM category rules must be checked for each offering.

### 2. Category-specific catalogue evidence

| Product family | Product attributes to capture | Potential evidence to collect |
|---|---|---|
| Stationery | brand, item type, paper size/GSM, colour, dimensions, pack size, unit | product datasheet, images, supplier invoice, quality evidence where required |
| Office supplies | item type, dimensions, material, model, warranty, installation/service | datasheet, warranty terms, supplier/OEM authorisation where applicable |
| Packaging | material, grade, dimensions, thickness/GSM, capacity, pack quantity, customisation | technical datasheet, sample/specification, test/quality evidence if required |
| Computer materials | exact make/model, processor/memory/storage/specs for devices, compatibility, warranty, service | OEM datasheet, authorisation where required, warranty and service proof, origin/local content evidence when asked |
| Housekeeping | product type, material/composition, dimensions/capacity, pack size, chemical composition where applicable | safety data sheet for chemicals, product datasheet, test/certification evidence where applicable |

These are preparation fields, not universal GeM mandatory attributes. Actual category forms and bid terms take precedence.

### 3. Tender fit model
The qualification assistant should compare:
- Exact category/product match.
- Brand/OEM authorisation conditions.
- Technical specification compliance.
- Turnover and experience conditions.
- Delivery location and capacity.
- EMD/security and exemption evidence.
- MSE/startup or other relaxations only when the business can prove eligibility and current tender terms allow them.
- Required certifications, samples, demonstrations and inspection conditions.
- Bid/RA dates, corrigenda and submission requirements.

Every requirement is classified as MET, NOT_MET, NEEDS_EVIDENCE, UNCLEAR or NOT_APPLICABLE, with page/paragraph citations. No pass/fail decision is final without owner review.

### 4. Single-owner operating model
Use one Owner role initially, but retain tenant and role abstractions in the database for future expansion. Owner can:
- Maintain business facts and documents.
- Review AI-extracted facts.
- Create saved searches and alerts.
- Approve bid drafts, commercial assumptions and catalogue changes.
- Confirm portal actions and record submission receipts.
- Review order milestones, invoices and dispute cases.

Avoid unnecessary team invitations, multi-approver complexity or employee roles in the first release.

### 5. Suggested first-release workflow
1. Owner onboarding and business fact confirmation.
2. Upload and verify core business documents.
3. Configure product families, brands, OEM relationships and delivery footprint.
4. Import product master from spreadsheet.
5. Run public tender discovery for selected categories/keywords.
6. Parse bid docs, BOQ and corrigenda.
7. Generate evidence-backed eligibility and missing-document matrix.
8. Draft response and commercial calculator.
9. Owner approves and completes final GeM portal submission.
10. Track order, delivery, acceptance, invoice and payment milestones.

## Documents to request progressively
Do not demand every possible document at onboarding. Start with legal identity and tax/registration evidence, then request category/tender-specific documents only when needed:
- Entity registration/constitution proof.
- PAN and GST registration evidence as applicable.
- Business address proof and authorised signatory proof.
- Udyam/MSME certificate only if claiming that status.
- Bank account proof/verified details for applicable portal steps.
- OEM/brand authorisation or dealership/distributor documents where applicable.
- Product datasheets, technical specifications, product images and warranty details.
- Relevant quality certificates, test reports or safety data sheets where applicable.
- Past purchase orders, supply records and completion/performance certificates where tender eligibility asks for them.
- Turnover/financial certificates where tender eligibility asks for them.

Never infer eligibility from the existence of a file. Match the exact clause, date, issuing authority, validity and scope.

## Product-specific saved search starter terms
- Stationery: stationery, paper, notebook, pen, file folder, printer cartridge, toner.
- Office: office supplies, office equipment, desk accessory, office furniture, printer.
- Packaging: corrugated box, carton, packaging material, adhesive tape, stretch film, bubble wrap.
- Computer: computer accessories, desktop, laptop, keyboard, mouse, cable, storage, networking accessory.
- Housekeeping: housekeeping material, cleaning supplies, garbage bag, tissue, mop, broom, cleaning chemical.

Use category-specific GeM taxonomy and buyer terminology when available. These are initial keyword seeds only; avoid assuming all results are relevant.
