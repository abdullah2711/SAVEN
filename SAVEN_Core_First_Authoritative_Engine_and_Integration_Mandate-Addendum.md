---

# Mandatory Addendum — Navigation, Authorization Integrity and Document Printing

Treat the following owner-observed defects as evidence of potentially systemic architectural failures. Correct their underlying mechanisms across the entire application, not merely the individual pages where they were discovered.

## 1. Sidebar and navigation behaviour

Reconstruct and standardize the sidebar behaviour across Core, Studio and Operations.

- When the sidebar is collapsed, display only the appropriate module icons. Remove expansion arrows, displaced labels and other elements intended exclusively for the expanded sidebar.
- Clicking a module to expand or collapse its navigation must not navigate to another page, reload the current workspace or reset any scroll position.
- Preserve the sidebar's independent scroll position when expanding modules, selecting pages, editing documents or refreshing application state.
- Preserve the active workspace, selected document, unsaved changes and relevant form state during sidebar interactions.
- Clearly distinguish between module expansion and actual page navigation.
- Maintain appropriate active-page highlighting, module expansion state, hover states, tooltips in collapsed mode and keyboard accessibility.
- Ensure consistent behaviour across desktop, tablet and mobile, in both light and dark themes.

Inspect the actual browser behaviour through repeated navigation and interaction. Do not consider this requirement satisfied merely because the sidebar renders correctly.

## 2. Complete reconstruction of authorization enforcement

**This is a critical release-blocking requirement.**

The owner observed that an auditor with no write permissions could still modify multiple transactions. This is unacceptable.

Hiding buttons, disabling controls or removing navigation destinations is merely an interface-level convenience. It is not authorization enforcement.

Establish a single authoritative authorization mechanism that governs every business operation, regardless of where it originates.

```mermaid
flowchart TD
    A["UI, Studio, AI, API or import"] --> B["Authoritative authorization"]
    B --> C{"Operation permitted?"}
    C -->|Yes| D["Business validation and execution"]
    C -->|No| E["Refuse without business-state changes"]
    D --> F["Record effects and audit evidence"]
```

### Mandatory enforcement

Every applicable command, read and business-state mutation must evaluate:

- Authenticated identity and active business membership.
- Product and feature entitlement.
- Module, page and action permissions.
- Record-level and resource-level restrictions.
- Company, branch, warehouse, project and cost-centre scope.
- Account, party, item, employee and other relevant restrictions.
- Sensitive-field permissions.
- Financial and operational authority limits.
- Approval assignment and document lifecycle restrictions.

Apply authorization consistently to creating, editing, submitting, approving, posting, cancelling, reversing, deleting, importing, exporting, printing, configuring and executing background actions.

The authorization decision must remain authoritative regardless of whether the request originates from a native form, AI Assistant, Studio application, external API, import, scheduled job or contextual document action.

Do not create separate, inconsistent implementations of permissions for different modules.

### Auditor role requirements

The default auditor role must be genuinely read-only.

An authorized auditor may view relevant records, inspect financial information, examine document relationships, trace transactions, review audit history and perform separately permitted export, download or printing operations.

An auditor without explicit modification authority must not be able to alter any business transaction, configuration, approval, allocation, document status or underlying record.

Apply this principle to every read-only role, not just the default auditor persona.

### Frontend versus backend responsibility

The frontend reference engine must enforce the same business-operation authorization contract, rather than merely simulate restrictions visually.

The production PostgreSQL backend must independently and authoritatively enforce that contract. Never rely on browser state, UI restrictions or AI behaviour as a production security boundary.

Document the precise enforcement requirements for backend agents, including service identities, effective permissions, resource scopes, transaction boundaries and denied-operation audit requirements.

### Acceptance requirements

Conduct a comprehensive defensive authorization review using synthetic test businesses and explicitly configured test roles.

Verify every meaningful operation for authorized and unauthorized personas. Establish that refused operations leave financial records, stock, allocations, settings, document sequences and all related business state unchanged.

Verify that changed or revoked permissions take effect correctly and that reports, dashboards, search, exports, print formats and related-record information respect the same effective scope.

The role and access system must not receive acceptance until these requirements are demonstrated.

## 3. Complete document-printing architecture

The present printing system is unacceptable. Printing the browser page, application shell or visible form is not a professional document-printing mechanism.

Build a proper shared, document-oriented printing architecture across SAVEN.

### Print-format management

Provide a dedicated print-format register and designer supporting:

- Creating, editing and duplicating formats.
- Assigning formats to document types.
- Configuring default formats.
- Version history and archiving.
- Business identity, logos and contact information.
- Page size, margins and orientation.
- Headers, footers and page numbering.
- Field selection, positioning and formatting.
- Line-item tables, balances and totals.
- Conditional sections.
- Custom fields.
- Live preview using representative document data.

The designer must produce actual reusable document templates, not simply change the styling of the current browser page.

### Standard formats

Provide professionally designed default formats for every applicable document type, including:

| Document | Required format examples |
|---|---|
| Sales invoice | Standard invoice, compact invoice, internal accounting voucher |
| POS transaction | Thermal receipt, standard invoice |
| Purchase bill | Purchase document, internal accounting voucher |
| Receipt | Customer payment acknowledgement, internal receipt voucher |
| Payment | Supplier payment acknowledgement, internal payment voucher |
| Quotation | Professional customer quotation |
| Orders | Sales and purchase order documents |
| Stock movements | GRN, GDN, transfer and adjustment documents |
| Journal entry | Internal journal voucher |
| Payroll | Payslip, payroll register and settlement evidence |
| Manufacturing and WIP | Production, material consumption and cost documents |
| Assets | Acquisition, disposal and movement documents |
| Reports | Professionally paginated accounting and management reports |

Support authority-specific invoice formats contextually when the applicable statutory integration is enabled.

Distinguish external documents intended for customers and suppliers from internal accounting and audit vouchers. Do not expose internal accounting or confidential information in external-facing formats without appropriate configuration and authority.

### Printing behaviour

- Provide one consistent contextual print action.
- Allow users to select an eligible format before printing or generating the document.
- Generate output from the selected template and authorized document data.
- Exclude the sidebar, application header, buttons, navigation, form controls and unrelated interface elements.
- Handle multiple pages correctly, including repeated table headers, page breaks and totals.
- Preserve document identity, historical transaction values and applicable format versions.
- Support PDF generation and physical printing using the same governed document-rendering mechanism.
- Use subtle SAVEN branding where appropriate, not oversized promotional branding.
- Never silently fall back to printing the application page when document generation fails.

### Independent print acceptance

Inspect the actual generated print output, not merely a screenshot of a print-preview interface.

Test documents with:

- Single and multiple line items.
- Multiple pages.
- Long descriptions.
- Custom fields.
- Discounts and taxes.
- Different currencies and decimal precision.
- Draft, posted and cancelled states.
- Restricted financial fields.
- Multiple paper sizes and thermal layouts.

Verify that printed figures reconcile to the authoritative source document and that no unauthorized information is included.

## 4. System-wide correction and permanent governance

The reported sidebar, permissions and printing failures indicate insufficient verification of shared application mechanisms.

Review every comparable implementation throughout SAVEN. Do not correct only the examples specifically identified by the owner.

Add permanent engineering requirements and regression coverage for:

- Independent navigation and workspace state.
- Authoritative operation-level access enforcement.
- Read-only role integrity.
- Permission-aware data retrieval and aggregation.
- Shared document rendering and template management.
- Actual browser interaction and printed-output verification.

Incorporate these requirements into the existing completion register, acceptance matrix, engineering standards and three-cycle audit programme.

**Authorization integrity and professional document printing are independent release-blocking acceptance gates. No amount of passing page-rendering tests can compensate for their failure.**

---
