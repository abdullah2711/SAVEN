# Native statutory electronic invoicing — FBR and PRA

**Status:** simulated frontend implementation and integration contract. No production
authority connection is present. No official invoice number or verification QR is
generated. The browser may record a **simulated acknowledgement** only.

**Implementation:** `docs/design/save/ui/integrations-store.js`,
`docs/design/save/ui/integrations.js`, Sales Invoice and POS statutory actions, contract
version 4, tests `tests/design-integrations.test.mjs`, and browser journey
`integrations` in `tools/design-regression.mjs`.

## 1. Official research sources

Accessed 30 November 2026. Production implementation must re-check current versions.

### FBR Digital Invoicing

- FBR Digital Invoicing Technical Assistance:
  https://fbr.gov.pk/di-technical-assistance/173967/173970
- FBR Digital Invoicing FAQs:
  https://fbr.gov.pk/faqs/173967/173969
- FBR Digital Invoicing Legal Provisions:
  https://www.fbr.gov.pk/di-legal-provisions/173967/173968
- Technical Specification for DI API v1.12:
  https://download1.fbr.gov.pk/Docs/20257301172130815TechnicalDocumentationforDIAPIV1.12.pdf
- Digital Invoicing User Manual:
  https://download1.fbr.gov.pk/Docs/20254171643756444DI-User-Manual.pdf
- List of FBR Licensed Integrators:
  https://www.fbr.gov.pk/list-of-license-interprator/173967/173971

Recorded official points:

- Electronic invoicing is mandatory for notified registered persons; SRO 709(I)/2025 dated
  22 April 2025 sets corporate integration from 1 June 2025 and non-corporate from
  1 July 2025, subject to extensions/law.
- Integration of POS/ERP/invoicing systems through a valid FBR licensed integrator is
  mandatory for notified persons. PRAL acts as licensed integrator for specified rules and
  provides free integration on demand. SAVEN must not represent itself as a licensed
  integrator without the actual licence/arrangement.
- The FBR API documentation defines sandbox and production endpoints:
  - sandbox: `https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb`
  - production: `https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata`
  - validation: `https://gw.fbr.gov.pk/di_data/v1/di/validateinvoicedata`
- Authentication is a bearer token (FBR IRIS-issued for the registered NTN through the
  authorized integrator arrangement), sent in the `Authorization` header. Tokens are
  secrets and are never stored in the browser fixture.
- The documented invoice header includes `invoiceType`, `invoiceDate`, seller NTN/CNIC,
  seller business name/province/address, buyer NTN/CNIC, buyer business name/province/
  address, buyer registration type, `invoiceRefNo`, `scenarioId` (sandbox), and `items`.
- Documented item fields include `hsCode`, `productDescription`, `rate`, `uoM`, `quantity`,
  `totalValues`, `valueSalesExcludingST`, `fixedNotifiedValueOrRetailPrice`,
  `salesTaxApplicable`, `salesTaxWithheldAtSource`, `extraTax`, `furtherTax`,
  `sroScheduleNo`, `fedPayable`, `discount`, `saleType`, `sroItemSerialNo`.
- Cancellation/correction is through statutory debit/credit-note treatment, not deleting or
  rewriting the original invoice.
- No downloadable FBR software is assumed; integration is through the authorized
  integrator/API route.
- The fixture uses a synthetic item classification mapping. Real HS code, sale type, SRO,
  rate and exemption classification must be supplied/confirmed by the taxpayer/integrator
  and kept configurable.

### PRA Electronic Invoicing (Punjab)

- PRA IRIS/e-IMS portal:
  https://e.pra.punjab.gov.pk/
- PRA POS Component and e-IMS User Manual:
  https://e.pra.punjab.gov.pk/templates/POS_COMPONENT_and_eIMS_User_Manual.pdf
- PRA Technical Specification — Software Fiscal Device 1.2:
  https://reg.pra.punjab.gov.pk/NewsDirectory/UserGuide/Technical%20Specification%20Software%20Fiscal%20Device%201.2-PRA.pdf
- PRA registration:
  https://reg.pra.punjab.gov.pk/Home.aspx

Recorded official points:

- PRA operates the Electronic Invoice Monitoring System (e-IMS), with POS/taxpayer
  registration, a POS ID/registration reference, service-category classification and a
  Software Fiscal Device integration.
- The PRA route is not FBR’s API. PRA registration, POS component onboarding, fiscal-device
  messages, credentials and service categories are issued through PRA/e-IMS onboarding and
  the Software Fiscal Device specification.
- The exact PRA production endpoint, message schema, authentication mechanism and response
  fields are not assumed by the frontend. They must be obtained from the current PRA
  onboarding package/SFD specification and configured as a backend adapter.
- PRA uses a fiscal invoice number and verification QR after successful e-IMS processing.
  The fixture never invents either.

## 2. Implemented frontend contract

### Integrations destinations

| Destination | Purpose |
|---|---|
| Overview | Connector status, package entitlement, activity, compliance visibility |
| FBR Digital Invoicing | Guided FBR setup, registration, credential reference, locations, item classification, test and activation |
| PRA Electronic Invoicing | Independent PRA setup, registration/POS ID/service category/fiscal-device reference, credential reference, test and activation |
| FBR Invoice Register | Posted SAVEN invoices/credit notes with simulated submission state, references and source access |
| PRA Invoice Register | Separate PRA register |
| Exceptions | Rejected, unconfirmed and pending transmissions with retry |
| Reconciliation | SAVEN totals against retained submission records and visible differences |

### Configuration

- FBR and PRA are enabled/configured independently.
- Package entitlement is separate from user permission. Disabling a connector or changing a
  package does not delete submissions, official references or accounting evidence.
- Credential fields accept only a **reference** such as `vault://company/fbr-token`. Tokens,
  private keys and passwords never belong in the frontend or ordinary settings.
- Environments are sandbox/testing and production. The UI records simulated tests only.
- FBR item classification mapping is visible and configurable.
- PRA registration/POS ID/service category/fiscal-device reference are separate fields.
- Automatic submission is opt-in per connector; manual submission remains available.

### Submission relationship

- One SAVEN invoice remains one authoritative business document.
- A submission is a linked statutory record with its own attempt, status, payload snapshot,
  response, reference, QR/verification data, user and history.
- Submission never creates duplicate revenue, receivable, payment, tax, stock or COGS.
- An existing posted invoice can be submitted without recreation.
- A duplicate acknowledgement retry returns the retained result; it does not create a second
  statutory reference for the same invoice.
- Credit notes and debit notes use a distinct document type and retain the original invoice
  relationship.
- An unsubmitted invoice remains visibly “not submitted”; it is never labelled exempt or
  compliant.

### Status model

| Status | Meaning |
|---|---|
| not submitted | No matching statutory record |
| pending | Transmitted/queued, official outcome unknown |
| simulated-acknowledged | Browser fixture acknowledgement; explicitly not official |
| submitted / acknowledged | Production acknowledgement retained by backend |
| rejected | Authority rejected the submission |
| unconfirmed | Timeout/unknown outcome requiring reconciliation |
| corrected | Linked correction/credit/debit note relationship |
| not applicable | Explicit configured classification, never inferred from omission |

### Printing

- Standard SAVEN invoice.
- FBR electronic invoice format.
- PRA electronic invoice format.
- POS receipt formats.
- Only a production authority response may supply an official reference and QR. The fixture
  displays a clear simulation banner and a non-verifiable QR placeholder; it does not draw a
  fake QR or an official-looking number.

## 3. Backend and database requirements

### Commands

```text
POST /api/integrations/{authority}/config
POST /api/integrations/{authority}/test
POST /api/integrations/{authority}/enable
POST /api/statutory/submissions
GET  /api/statutory/submissions
POST /api/statutory/submissions/{id}/retry
POST /api/statutory/reconcile
```

Every command requires authenticated actor/tenant/company, permission, entitlement,
idempotency key, expected policy/config version, exact payload, correlation ID and audit.
Configuration writes use a secret-manager reference, never a raw credential in the request
body.

### Authoritative submission record

`authority`, `authority_environment`, `company_id`, `invoice_id`, `invoice_kind`
(sale/credit-note/debit-note), `invoice_version`, canonical payload hash, payload snapshot,
attempt, idempotency key, status, HTTP/authority response code, official reference, QR
payload/object reference, verification URL, submitted_at, acknowledged_at, user,
correlation ID, error classification, retry lineage, correction links, evidence IDs.

State transitions are append-only except controlled status projection. A timeout is
`unconfirmed`, never automatically retried with a new idempotency key. Reconciliation must
query/import authority records or explicitly remain unconfirmed.

### FBR mapping

- Snapshot seller/buyer identities, province/address, registration type, invoice type/date,
  reference, scenario and line classification at submission.
- Reject missing HS code/sale type/SRO/rate rather than inventing them.
- Do not quote production until the licensed-integrator arrangement, token issuance, current
  API version, scenario tests and authority onboarding are verified.
- Store the bearer token only in the server secret manager; never log it.
- Handle authority validation errors, rate limits, timeouts, duplicate reference and
  credit-note relationships.

### PRA mapping

- Obtain the current PRA onboarding/SFD specification and issued POS/device identifiers.
- Store registration number, POS ID, service category, fiscal-device reference and
  credential reference.
- Implement the PRA message format separately from FBR.
- Persist the fiscal invoice number, verification QR and response exactly as returned.
- Reconcile against PRA e-IMS records; do not infer success from a printed receipt.

### Permissions and entitlements

- Permissions: view integrations; configure; transmit; review exceptions; permitted
  corrections; print electronic invoices; access statutory registers/reconciliation.
- Package entitlement controls whether the connector is available at all.
- Disabling/package change must preserve historical records and evidence.
- Server must recheck permission, entitlement, connector state, invoice state, duplicate
  submission, period and statutory classification on every command.

### Restoration and correction

- Corrections use linked credit/debit notes or the authority’s permitted correction process.
- Never delete a statutory record to hide a failure.
- Preserve source invoice, attempt, payload, response, reference, QR, evidence and user.
- Reconcile unknown outcomes before permitting a new transmission.

## 4. Verification

- Node `design-integrations.test.mjs`: independent FBR/PRA fields, simulated acknowledgement,
  duplicate prevention, rejected classification, enable/disable retention, reconciliation,
  credit-note type, print format with no fabricated reference/QR, package entitlement.
- Browser `integrations` journey: overview, FBR test, invoice submission, linked register,
  PRA independent setup and activation, reconciliation.
- Browser `pos` journey: statutory submission from the original POS receipt.
- Screenshots: `docs/design/evidence/2026-11-30-integrations-overview.png` and
  `2026-11-30-fbr-setup.png`.
- Full route crawl includes the seven Integrations destinations.

## 5. Residual production gates

1. FBR licensed-integrator agreement/PRAL arrangement and production/sandbox credentials.
2. Current FBR API version, scenario tests and response/QR schema confirmation.
3. PRA e-IMS onboarding, SFD specification/version, POS ID and credentials.
4. Secret manager, mTLS/token handling, egress allow-list and audit retention.
5. Authority certificate/QR verification and production print validation.
6. Statutory classification (HS code, sale type, SRO, service category, exemptions) confirmed
   by the taxpayer/integrator.
7. Reconciliation import/verification with official records.
8. Independent project-supervisor and owner acceptance.

No item above is satisfied by the browser fixture merely displaying a successful simulation.
