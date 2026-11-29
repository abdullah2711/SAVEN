# Decision log — 21 November 2026 review

> **Current state is the last round (71).** Earlier sections are the chronological record
> and some are superseded: chart groups §258, accounting heads §257, tax six natures
> §251–255, tax-exclusive prices, authority defaults, party balances, rule conflicts and
> the closing proposal, Tax entry page and Unallocated party §269–294, the three entry
> types and final sales payable §291–301, six-digit target §240/§253, payment/stock menu
> §226–228, document menu §222, register widths §235/§236. Where a later section conflicts
> with an earlier one, the later section governs. The full resume checkpoint is
> `CHECKPOINT-2026-11-28.md`. **Chart codes:** rounds before 67 use four-digit demo
> codes; the active chart and all current code use six digits from round 67 onward.

Every instruction from the latest review, what was decided, what is implemented in
the prototype, and where the detail lives for the backend. Status: **done** in the
UI · **mapped** means specified here and in the map, not built · **deferred** with a
reason.

| # | Decision | Status | Where |
|---|---|---|---|
| 1 | Ledger filters are dropdowns, and every dropdown is a **multi-select with tick boxes** (five accounts, three parties, two projects, three cost centres at once) | done | §1 |
| 1a | The column chooser uses the same dropdown control, not a settings strip | done | §1 |
| 2 | Tax page is one rail entry with horizontal tabs | done | §2 |
| 3 | Certificates and Returns dropped; **Reconciliation & adjustments** replaces them | done | §2 |
| 4 | Tax rules replace "codes and rates", with scope (all items, a group, a single item) and per-line override | done | §2 |
| 5 | Purchase-side withholding is **Withholding**; sales-side deduction is **Advance tax** | done | §2 |
| 6 | Opening/debit/credit/closing strip removed from the ledger; the stat component itself redesigned as cards where it is used | done | §3 |
| 7 | Favicon: plum mark in light browser themes, ivory in dark | done | §4 |
| 8 | Journal register: columns mirror the form, filters equal columns plus a column chooser, sortable headers | done | §5 |
| 9 | Duplicate "New journal" removed; the page action is the only one | done | §5 |
| 10 | Clicking a voucher opens the **complete record**, with actions by state | done | §6 |
| 11 | Journal form: Entry / More info tabs, entry subtype, project + location + cost centre per line | done | §7 |
| 12 | Quick entry mode (ERPNext style) | mapped | §7 |
| 13 | Form register in Setup: duplicate, edit, activate a form | mapped | §8 |
| 14 | Bank/cash line requires the bank account or cash custodian in the party field | mapped | §7 |
| 15 | Columns for fields added to a form appear in the register and ledger automatically | mapped | §8 |
| 16 | Projects and **Locations** are dimensions on every line; project may be empty ("None") | done | §9 |
| 17 | Branch selector removed from the top bar — the books are company-wide, branch is a field | done | §9 |
| 18 | Items, warehouses and branches can belong to one or more projects, for access scoping | mapped | §9 |
| 19 | Cash & bank scope: link accounts and custodians, reconcile, keep a reconciliation register; adjustments go through journals | mapped | §10 |
| 20 | Sub-module navigation uses horizontal tabs rather than more rail entries | done | §2, §10 |
| 21 | Payments may be made from Payments or from a journal entry; a journal payment does not allocate invoices | mapped | §11 |

---

## 1. Multi-select ledger filters

The control is one component used by every filter **and** by the column chooser:

- A label above, like every other field in the bar, so it lines up with the date
  inputs.
- A trigger styled exactly like the other inputs, showing the current state:
  `All` · a single value · `3 selected` · `All columns` · `4 of 8`.
- The panel opens below the trigger with a **search field** at the top, then a header
  with **Select all**, a live count (`1 of 9`) and **Clear**, then a scrollable list of
  rows with plum checkboxes and a hover state per row. Search filters the list as you
  type; Select all applies to the filtered list only, so choosing 20 of 300 accounts is
  search, Select all, clear the search, done. No matches shows an empty line, not a
  blank panel.
- Opens on click, closes on outside click or Escape, and only one panel is open at a
  time. The trigger keeps a visible focus ring and `aria-expanded`.
- The column chooser is the same control, labelled **Columns**, and it never changes
  what is filtered — only what is displayed.

Empty means **all**. Combinations are AND
across filters and OR inside one filter:

```
(date range) AND (account IN […]) AND (party IN […]) AND (project IN […])
AND (location IN […]) AND (cost centre IN […]) AND (voucher type IN […])
AND (text matches)
```

- Account, party, project, location, cost centre and voucher type are multi-select.
- Empty set = no restriction, not "nothing selected".
- The column chooser is separate from the filters; it changes what is shown, never
  what is selected.
- Backend: filters map to `IN` lists on indexed columns; a saved view stores the
  arrays, not the SQL.
- Sorting is server-safe: sort key and direction are parameters, and the sort is
  applied before pagination.

## 2. Taxes — one page, five tabs

Rail entry: **Taxes**. Tabs: `Rules` · `Registers` · `Withholding` · `Advance tax` ·
`Reconciliation & adjustments`.

- **Rules** replaces "codes and rates". A rule has a kind (sales tax, purchase tax,
  withholding, advance tax), a rate, inclusive or exclusive, an account per side, a
  scope (all items, a group, or one item/service) and an effective range. Rules are
  defaults; any line may override the rate or switch tax off.
- **Registers** holds output and input tax lines with their reconciliation against
  the control accounts.
- **Withholding** is purchase-side only: tax we deduct from a supplier and owe to the
  authority. It is a liability from the moment of withholding.
- **Advance tax** is sales-side only: tax a customer deducts from our invoice and
  pays on our behalf. It is our asset until the return claims it.
- **Reconciliation & adjustments** covers recorded versus actual differences:
  rounding, a late rate, a credit note, a filing adjustment. Each adjustment carries
  a reason, a period, an account and evidence.
- **Certificates** and **Returns** are removed from the product. Certificates are an
  MVP-3 concern; a return is a report produced from the registers, not a workflow.
- The business can run without this page: a document line may carry a custom tax
  amount with any account flagged as a tax account.

## 3. The stat strip

- Removed from the general ledger entirely. A ledger has no "closing balance" card;
  the first and last row, or the trial balance, answer that.
- The component itself is redesigned as bordered cards with a label, a figure and a
  basis line, and is used on the dashboard only.
- Any future use of it states the period and links to the page that explains the
  number.

## 4. Favicon

`favicon.svg` uses the SA7EN mark, plum `#4A2935` by default and ivory `#F7F3EA`
under `prefers-color-scheme: dark`, so it reads on light and dark browser chrome. It
is independent of the application theme.

## 5. Journal register

- Columns: date, voucher, description, debit, credit, state, voucher type, subtype,
  party, project, location, cost centre — the column chooser controls the optional
  ones.
- Filters: one per column (multi-select where the values repeat) plus text search,
  plus the column chooser. **Filters = columns + column chooser.**
- Headers sort ascending and descending; the sort is shown by an arrow and is
  preserved when filters change.
- A single **New journal** action on the page heading. The duplicate inside the panel
  is gone.
- Clicking a row or voucher opens the record.

## 6. Record page

Opened from the register or the ledger. Shows the document header, every line with
its dimensions, totals, state and the audit line.

Actions by state:

| State | Allowed |
|---|---|
| Draft | Edit, submit for approval, duplicate, delete |
| Awaiting approval | Withdraw, duplicate; edit only after withdrawal |
| Returned | Edit, resubmit, duplicate, delete |
| Posted | Duplicate, print, reverse (a new document); no edit, no delete except an administrator soft delete |

- Duplicate creates a draft copy with a new number reserved, not a linked clone.
- Delete on a posted document is an administrator soft delete: hidden from lists,
  kept in the database and the audit log.
- Reversal is the normal correction for both journals and invoices.

## 7. Journal form

- **Tabs**: `Entry` and `More info`. Entry holds date, reference, narrative and entry
  subtype. More info holds branch, entry type (normal, adjusting, opening), workflow
  decision and the evidence area.
- **Entry subtype** is the ERPNext "entry type" equivalent: journal, expense, payment,
  opening, adjustment. The voucher type stays "Journal entry".
- **Every line carries account, party, project, location, cost centre, description,
  debit, credit.**
- **Party is mandatory when the account is a control account.**
- **Bank or cash accounts require a counterparty in the same column**: the bank
  account for a bank line, the cash custodian or cash location for a cash line. The
  column is labelled Party; the options depend on the account type.
- **Project and location and cost centre can be made mandatory in Setup**, per
  company. When set, an entry without them is refused at submission.
- **Quick entry (mapped)**: a compact single-line grid for repetitive journals —
  date and reference fixed, one debit line and one credit line per row, Enter
  creates the next row, totals in the footer. Same validation as the full form.
- No multi-currency in this phase; the currency field is fixed to the company
  currency until after MVP-2.

## 8. Forms register (Setup)

- Setup holds a register of forms: journal entry, sales invoice, purchase invoice,
  payment, party, item, and any custom form.
- A form can be **duplicated**, edited and activated; the original stays available.
- Editing covers field visibility, required state, order, grouping, defaults and
  custom fields, exactly as `FORMS_AND_VIEWS.md` specifies.
- Required-by-ledger fields cannot be hidden; a configuration that would do so is
  refused when the form is activated.
- **A field added to a form becomes a column in its register and in the ledger**
  (the ledger shows it as an optional column), and can be used in filters and saved
  views. This is how "user adds a weather field" works without code.

## 9. Projects and locations

- **Project is optional**; empty means "no project". The fake Head Office project is
  gone.
- **Location** is a dimension on every line, alongside project and cost centre.
  Branches, outlets and warehouses are locations.
- **Books are company-wide.** The top-bar branch selector is removed: a branch is a
  field on an entry, not a separate set of books.
- **Items, warehouses and locations can belong to one or more projects.** A new-brand
  item can be scoped to that project so another project's accountant cannot post it.
  A location can serve several projects; a project never belongs to a single
  location.
- **Access**: a project accountant holds permissions across modules but is scoped to
  one or more projects. The scope is enforced on every query, not only in lists.
- Project totals (revenue, cost, net) come from the tagged lines and reconcile to the
  unfiltered ledger.

## 10. Cash & bank scope

Cash & bank does not create balances; the ledger does. Its job is:

1. Link each bank account to its control account, and each cash location to a
   custodian and a cash account.
2. Reconcile bank statements against the ledger.
3. Keep a **reconciliation register**: date, account, statement balance, ledger
   balance, difference, reason, who reconciled, evidence.
4. Any difference is corrected by a journal entry, never by editing the
   reconciliation.
5. Show a register/ledger per bank account or cash location, the same way a party
   ledger is shown from the party record.

## 11. Payments

- A payment can be recorded in **Payments** (with allocation against invoices) or as
  a **journal entry** with a payment subtype.
- The journal route does not allocate invoices; the party allocation is created in
  Payments or by the allocation screen. The ledger treats both identically except for
  the source.
- Paying the holding tax to the authority is a payment to the tax authority, not a
  tax adjustment.

---

## What is deferred and why

- **Quick entry** — mapped above; the full form must settle first.
- **Forms register UI** — mapped; the configuration model already exists in
  `FORMS_AND_VIEWS.md`.
- **Bank/cash party options** — the column exists and validates control accounts;
  the bank/custodian option list arrives with the Cash & bank build.
- **Cash & bank tabs and reconciliation register** — mapped in §10.
- **Item/warehouse/location project scoping and access enforcement** — mapped in §9;
  it is a permission layer, not a screen.
- **Certificates, returns, multi-currency** — out of scope for this phase by the
  owner's direction.

---

# Round 2 — journal entry form

## 12. Form layout

- **Journal review sits at the bottom of the page**, full width, under the form. It
  is not a right-hand sidebar. It shows the state badge, any blocking problems as a
  list, then Debit / Credit / Difference / Workflow.
- The form is one column, max 1180px, so long narration and a nine-column line table
  both fit without competing for width.

## 13. Numbering

- Numbers are assigned from a series, not typed: `JV-11-2026-0001` — prefix, month,
  year, four-digit sequence. Same pattern for `SI-`, `PI-`, `PV-` (payment) and
  `RV-` (receipt).
- The sequence and format are **fixed once the first entry exists**. A custom format
  can only be set in Setup before that point; afterwards the field is read-only and
  Setup refuses the change.
- Month and year come from the posting date at submission, not from the creation
  date, and a reversal gets its own number in the same series.
- The number is shown read-only on the form so the preparer can quote it.

## 14. Posting time

- The database stores a full timestamp. The form carries a date and a time field;
  the time defaults to now and is recorded at posting.
- The preparer may override the time for a genuinely earlier entry.
- Guards: no future date or time, nothing before the business creation date, and
  nothing inside a closed period. Each refusal names the reason and the boundary.
- The same timestamp rule applies to POS and any other back-dated capture.

## 15. Narration

A multi-line textarea (five rows, resizable), not a single-line input. It prints on
the voucher and is required.

## 16. Entry subtype

Journal entry, bank entry, cash entry, contra entry, expense entry, debit note,
credit note, depreciation, accrual, prepayment, write off, opening entry,
adjustment, reversal. The voucher type stays "Journal entry"; subtype is the
classification the ledger and reports group by.

## 17. Account, party and sub-account

- The account picker is a searchable single-select in the same visual language as
  the filter dropdowns: search field, filtered list, keyboard focus.
- The column is labelled **Party / sub-account**.
- A **control account** (receivables, payables) requires a party.
- A **bank account** requires the bank account record; a **cash account** requires
  the cash custodian or cash location. They appear in the same column because they
  are the same concept: the subledger entry that the control balance is made of.
- Options are grouped by kind (customer, supplier, bank, cash) and are always
  present, so enabling the field on an account change actually offers choices.

## 18. Location, not branch — decision

There is **one** dimension: **Location**. A location has a kind — head office,
branch, outlet, warehouse, project site. We do not keep a separate "branch" field
beside it.

Reasons: two parallel dimensions invite contradictory data (branch Karachi with
location Lahore), double the filtering and reporting permutations, and every
downstream module (stock, POS, projects) then has to decide which one to trust. One
list with a kind gives the same information, one validation, one filter.

- Every posting line carries a location; the header also sets a default that the
  lines inherit.
- The top-bar branch selector is gone: the books are company-wide and location is a
  field, not a set of books.

## 19. Accounts versus project-specific accounts

Do **not** bake the project into the account name (`Cash in hand — Quetta Tunnel`).
That multiplies the chart, breaks comparatives, and makes every new project a chart
migration.

- Keep accounts generic. Use the **project** and **location** dimensions on the line.
- If a balance must be separated operationally, that is what the party/sub-account
  subledger is for — parties, banks and cash custodians.
- Reports filter by dimension; the chart stays stable.
- Project-scoped access is a permission on the dimension, not a different account.

## 20. Actions and states

- The page heading carries only **Back to register**. Print is an icon in the form
  header; the overflow **⋮** menu holds the rest.
- Menu: Save draft · Submit · Submit for approval · Duplicate · Cancel entry ·
  Delete.
- What is shown depends on state and permission: a draft can be edited, submitted,
  duplicated or deleted; a submitted entry can be withdrawn or duplicated; a posted
  entry can be duplicated, printed, reversed (a new document) and, for an
  administrator, soft-deleted.
- Opening an existing entry uses the same form. A posted entry renders read-only with
  the reversal and duplicate actions.
- No placeholder text remains in the UI: no "Print design example", no "sample
  draft" badges. The header shows the real voucher number and its state.

## 21. Still to build in this area

- Quick entry grid (compact two-line, Enter advances) using the same validation.
- The menu's state machine against real permissions.
- The forms register in Setup (duplicate/edit/activate), which is what makes fields
  like "weather" appear in the register and ledger as columns.

---

# Round 3 — pickers, sub-accounts, identity fields

## 22. One picker everywhere

Every dropdown in the journal form now uses the same component as the filters:
searchable where the list can be long, keyboard reachable, same trigger height,
same panel.

- Account, party/sub-account, project, location, cost centre, entry subtype, entry
  type.
- Panels are positioned **fixed** to the viewport when opened, so a scrolling table
  can no longer clip them. The panel follows the trigger's box and flips when it
  would leave the screen.
- The raw native `<select>` is gone from this form.

## 23. Party / sub-account options follow the account

The list is filtered by what the selected account actually requires:

| Account kind | Options offered |
|---|---|
| receivable control | customers only |
| payable control | suppliers only |
| bank account | the business's bank accounts only |
| cash account | cash custodians and cash locations only |
| anything else | field disabled |

A customer can never be chosen on a bank line. The label stays "Party /
sub-account" because it is one concept: the entry inside the control balance.

## 24. Identity fields

Every document records two identities, because they are often different people:

- **Created by** — who prepared the draft; also created at, and the source
  (User or AI).
- **Submitted by** — who submitted it for posting or approval; also submitted at.
- Approval adds **Approved by** and the decision time.

A preparer may submit their own entry when policy allows; otherwise the entry waits
for an approver. An AI-originated draft names the model as source and still requires
a human submitter. All five fields print on the audit trail of the voucher and are
filterable in registers.

## 25. More info tab

Holds what is not part of the double entry: entry type, the audit strip (created by,
created at, submitted by, source) and **any custom field added to this form in
Setup**. On a fresh install it shows the audit strip and a note; it is never empty
by accident.

## 26. Accounts, projects, locations, branches — how they relate

- **Account** — a line in the chart. It says *what* the money was (rent, sales,
  receivables). Balances live here and only here.
- **Control account** — an account whose balance is the total of a **sub-account**
  ledger: trade receivables (customers), trade payables (suppliers), and the bank
  and cash accounts (bank accounts, cash custodians). The chart shows one balance;
  the sub-account shows who or where.
- **Location** — *where* it happened: head office, branch, outlet, warehouse, site.
  One list with a kind, not a separate "branch" dimension.
- **Project** — *for what* it happened: a job, a client engagement, a new brand,
  an internal initiative. Optional; empty means no project.
- **Item** — *what was sold or bought*, when the line is about goods or services
  rather than an account.

Where each one is a log, and where it gives statistics:

| Dimension | Journal log | Statistics |
|---|---|---|
| Account | every line | ledger, trial balance, statements |
| Party / sub-account | every control line | party ledger, ageing, statements, credit exposure |
| Location | every line | sales and cost by location, stock by location, cash by custodian |
| Project | every line, optional | project P&L, cost against budget, margin |
| Item | invoice and stock lines | item sales, purchase, margin, movement history |

The rule: **balances are only ever on accounts**. Dimensions never carry a balance
of their own; they slice the account balances. That is why a project report and the
trial balance can never disagree, and why no account is ever renamed for a project.

## 27. Still open in this form

- Quick entry grid.
- The action menu's state machine against real permissions.
- Custom fields appearing in the register and ledger as columns (needs the forms
  register in Setup).

---

# Round 4 — selection bug, files, cancellation

## 28. Dropdown selection bug (fixed)

Selecting an option set the field to `undefined` and relabelled the trigger to "All".
Two causes: the option handler read `data-code` after the component moved to
`data-value`, and the multi-select text updater reacted to the hidden input's change
event and recomputed the label from an empty checkbox set. Fixed by reading the right
attribute and ignoring non-checkbox change events. Verified: selecting an option in
line 1 changes only line 1.

## 29. File upload

Choosing files now records name, size and type on the draft and renders them with a
remove action. The bytes are still not uploaded in this build; the field exists so
the contract is visible.

## 30. Journal line scrollbar

The line grid always shows a horizontal scrollbar (`overflow-x: scroll`, stable
gutter) so a wide grid never hides columns silently.

## 31. Entry type placement

Entry type belongs to the entry, so it sits on the **Entry** tab beside the subtype.
More info holds only the audit strip and the note about custom fields.

## 32. Cancellation and deletion — corrected logic

Reversal is **a choice, not a requirement**.

| Action | Ledger | Register | Number | Log |
|---|---|---|---|---|
| Cancel | effect removed | stays, marked cancelled | kept, never reused | cancel recorded |
| Delete (after cancel, or a draft) | already out | removed | kept, never reused | delete recorded with the full previous state |
| Reverse | opposite entry added | both stay | new number | reversal recorded |

- A deleted entry is gone from every screen, but the audit log keeps what it was,
  who deleted it, when, and the values it had. The log is the permanent record.
- The sequence never reuses a number: if entry 3 is deleted, the next entry is 4.
- Delete is offered only for drafts and cancelled entries. A posted entry must be
  cancelled first, which is what guarantees the ledger is never silently changed.
- The record page shows the current state and only the actions valid for it.

---

# Round 5 — line fields, dimensions, balances

## 33. Journal lines

The line grid is now: **Account · Party/sub-account · Project · Location · Cost
centre · Debit · Credit · remove**. The per-line description is gone — the narration
at the header says what the entry is, and repeating it on every line was noise.

The grid keeps a **permanent horizontal scrollbar** by holding a fixed minimum width
(1120px) inside a scroll container, so a column can never disappear unnoticed.

## 34. Entry type is gone

The voucher is a journal entry by definition; the classification the ledger needs is
the **subtype** (bank, cash, contra, expense, debit/credit note, depreciation,
accrual, prepayment, write off, opening, adjustment, reversal). The old "adjusting"
entry type is replaced by the **adjustment** subtype, which is the only case where a
control line may omit the party.

## 35. Location lives on the line only

- No header location field: a single journal may move balance between locations, so
  each line carries its own.
- There is **no branch concept anywhere**. A branch is a location whose kind is
  `branch`. One list, one filter, one dimension.
- Projects and locations are the only two business dimensions. Balances can be
  viewed by either.

## 36. Balances by project or location — how it actually works

Profit and loss by dimension is easy: every line carries the dimension, so summing
income and expense lines by project or location gives the result directly.

A **balance** is different: it is a property of an account, and it can only be sliced
by a dimension if every posting that moves it carries that dimension. Three cases:

1. **Ordinary accounts** (rent, sales, fixed assets, loans). The dimension is on the
   ledger line, so balance by project/location = sum of the lines tagged that way.
   Works immediately.
2. **Control accounts** (receivables, payables). The account balance is the sum of
   party open items, and an open item is created by a document. So the dimension must
   be captured **on the document header** and copied to the open item. Then
   "payables for location X" = sum of open items tagged X. Tagging only the ledger
   line is not enough, because the line nets to zero against the control account.
3. **Unallocated amounts** (advance received, payment on account). They belong to a
   party but not to a project or location. They must either carry a dimension at the
   time of receipt or be reported as "unallocated" so the totals still reconcile.

**Rule to build by:** dimension on the document, inherited by every line and every
open item; report balances by dimension only where every posting carries one; always
show an "unallocated" column so the slice totals equal the account total. If a
mandatory-dimension policy is switched on in Setup, no posting can be saved without
it, and the slice is always complete.

## 37. Evidence upload

- The evidence area is a drop zone: drag files onto it or choose them; names, sizes
  and types appear immediately with a remove action.
- Bytes are not stored in this build. The field, the validation and the list are in
  place so the contract is visible.
- Handing over the two icon files: put the SVGs in
  `docs/design/save/ui/icons/` in the repository (or paste their markup in chat);
  chat attachments are not readable by this session. Once they are in the repo, they
  replace the two drawn glyphs in `icons.js`.

---

# Round 6 — one location per entry, dimension pages, setup heads, membership

## 38. The journal scrollbar is part of the page, not of the desktop

The line grid holds a fixed minimum width, so it always overflows its container.
The native scrollbar is hidden and a **custom track is drawn below the grid at all
times**; the thumb can be dragged and the track clicked, and it follows the grid
when the grid scrolls.

Reason: Firefox on Linux (and most touchpads) hide the overlay scrollbar until the
user starts scrolling, so an overflowing grid looked like it had no horizontal
scroll at all. The indicator is now always present, independent of the desktop's
scrollbar setting.

## 39. One location for the whole entry (supersedes §35)

- Location is a **single field on the journal header**: where this entry was made.
- Lines carry account, party/sub-account, project, cost centre, debit, credit.
- A **branch is a location whose kind is `branch`**. There is no branch table, no
  branch field and no branch report anywhere in Accounting.
- A movement of balance between two locations is therefore **two entries** — one
  issued at the origin location, one received at the destination — or two separate
  vouchers. The ledger stays company-wide and balanced.

Why this replaced the per-line location: the owner wants location to answer "where
was this entry made", not to be a second project-like dimension tracked line by
line. Project stays line-level because work is often split across projects inside
one document; location rarely is.

## 40. Balances sliced by project or location — deliberately not built

§36 explains how such a slice would have to work. The decision is now to **skip
it**:

- Profit and loss by project or location already works, because every line carries
  the dimension; the Projects and Locations dashboards show it.
- Balances are not sliced by dimension. Instead, a party or sub-account can record
  **which projects and locations it belongs to** (§43). Blank means all.
- Membership is a data field for picking and filtering. It carries no balance, it
  never restricts the ledger, and it is not an access control.

This keeps one rule: **balances live on accounts; dimensions slice activity.**

## 41. Switching business happens at sign-in, not in the topbar

The company dropdown is gone. The topbar shows the active business name as text.
A person who belongs to several businesses signs out and chooses the business at
sign-in, from the businesses they are a member of.

Backend consequence: a session is bound to exactly one company. Switching issues a
new session scope; every command carries the company it was authorised for. The
role selector that remains in the shell is the retained preview control, not a
company switcher.

## 42. Projects and Locations are accounting pages with a dashboard

Two new pages, each with two tabs:

| Tab | Contents |
|---|---|
| Projects / Locations | register of every row with code, name, manager or kind, state, postings, revenue, cost, net; footer totals; a create form |
| Dashboard | five figures (count, postings, revenue, cost, net), then one panel per project/location containing its ledger sliced by **accounting head**: postings, debit, credit, net, with a footer of revenue, cost and net |

- Every figure derives from the fixture ledger lines tagged with the dimension.
- Rows with no dimension are shown as **No project assigned / No location
  recorded**, so the panels add back to the whole ledger instead of quietly
  dropping postings.
- A new project or location appears immediately in the journal pickers, because the
  option lists are built per render instead of once.
- The standalone **Projects** module in Operations remains the delivery workspace.
  These two pages are the accounting view of the same dimension. Having both rail
  entries named “Projects” is noted as an open naming decision in §46.

## 43. Accounting heads are created in Setup

Setup now lists every accounting head (code, name, class, control, state) and has a
create form: code, name, class, control type.

- A new head appears immediately in the chart of accounts, the journal account
  picker, the default-account panel and the Projects/Locations head statistics.
- Codes are validated for uniqueness and shape (4–8 digits).
- A **receivable** or **payable** control head makes the party field mandatory on
  every line that uses it; that is what keeps the chart balance equal to its
  subledger.
- Party & sub-account **membership** is edited in the same page: for every customer,
  supplier, bank account and cash custodian, the projects and locations it belongs
  to. Blank means all. Stored per session in this build.

## 44. The footer sentence is gone

“Posted entries are immutable; corrections are reversals” was removed from the
journal form. It contradicted the agreed cancellation rule and repeated a policy
the record page already states. The form footer now reads
`Voucher · date time · location`.

The record page keeps the accurate rule: cancel removes the ledger effect and keeps
the register row, delete removes it from the register, the number is never reused,
the audit log keeps everything, and a reversal is optional.

## 45. Party / sub-account identity and membership are different fields

- **Identity** (round 3): who created, when, from which source (User or AI), and who
  submitted. Audit only.
- **Membership** (this round): which projects and locations the sub-account belongs
  to. Selection convenience only.

Neither of them moves a balance.

## 46. Open

- Two rail entries called “Projects” (Accounting dimension page and Operations
  module). Decide whether the accounting one becomes “Project ledger”, or the
  module one is removed from the rail.
- Membership is display-only until party and sub-account records exist in storage.
- Quick entry grid; custom fields as register columns; bank/cash reconciliation;
  payments allocation; invoices; period lock enforcement.
- Every figure is still a fixture. No posting, allocation or persistence.

---

# Round 7 — projects and locations as data fields, ledger totals

## 47. Project and location are plain data fields

Both are now treated the same way:

- they are created in **Setup** (Projects panel, Locations panel), next to the
  accounting heads;
- their pages are **read-only registers with a dashboard**, not editors;
- a journal line carries **project** (optional) and the voucher carries one
  **location**;
- a new code is visible in the journal form immediately, because the option lists
  are built on render;
- neither one holds a balance. They slice activity; balances stay on accounts.

A branch is a location whose kind is `branch`. There is no branch table, field or
report.

## 48. Balances by project — what is possible and what is not

This is the honest answer to “can I see which payables belong to project X”.

**Profit and loss by project or location: yes, already built.** Every line carries
the dimension, so summing income and expense lines per project gives a result that
adds back to the trial balance. The Projects and Locations dashboards show exactly
that, by accounting head.

**A balance by project: not from the ledger alone.** Three different cases:

1. **Ordinary accounts** (rent, sales, fixed assets, loans, owner capital). The
   balance is the sum of the tagged lines, so slicing it works today. Nothing to
   build.
2. **Control accounts** (trade receivables, trade payables, bank and cash
   sub-accounts). Their balance is **not** the sum of their ledger lines: the
   control line and the party line net to zero. “Receivables by project” read from
   the ledger would therefore be meaningless. To get it you need the dimension on
   the **document** (the invoice, the bill, the payment), copied to the **open
   item**, with allocations inheriting it. The report then comes from the
   open-item subledger, not from the general ledger. Required pieces:
   documents, open items, allocations, a mandatory-dimension policy if the owner
   wants complete coverage, and an **unallocated** bucket for advances and
   on-account money so the slice still equals the control balance.
3. **Unallocated money** (advance, payment on account, unapplied credit). It
   belongs to a party but maybe not to a project or a location. It must either
   carry a dimension at receipt or be reported as unallocated.

So the decision is: **do not slice balances by project or location in this build.**
We do not have invoices, parties or open items yet, and inventing a project balance
from the ledger would produce a number that cannot reconcile. Revisit this only
after the party subledger exists, and then only as a subledger report with an
unallocated column.

What is explicitly forbidden as a shortcut: splitting a control balance across
projects by percentage, tagging only the control line and calling it a balance, or
letting different screens compute a balance differently.

## 49. General ledger totals at the top

A totals strip now sits between the panel heading and the table, so the numbers are
visible without scrolling:

| Field | Meaning |
|---|---|
| Lines | lines currently shown, and the whole-period count when a filter is active |
| Total debit | sum of the debit column, filtered |
| Total credit | sum of the credit column, filtered |
| Net debit | debit minus credit; labelled “in balance” when they agree, “one-sided view” when an account filter makes them differ |
| Whole period | only when filters are active: lines, debit and credit with no filters |

The table footer keeps its total row; the strip is the same figure, placed where it
is seen first.

## 50. Open

- The party subledger (parties, invoices, allocations) is the prerequisite for any
  project balance report; decide after it exists.
- Two rail entries are called “Projects” (Accounting data-field page and the
  Operations module). Decide whether to rename one.
- Membership set in Setup is still display-only until party records exist.

## 51. Supplied icons

The owner supplied two Flaticon glyphs — print (`print_3917119`) and vertical menu
(`menu-dots-vertical_3917764`). They are stored as source files in
`docs/design/save/ui/icons/`, inlined into `ui/icons.js` with `fill="currentColor"`
so they follow the theme, and used in the journal header for print and the overflow
menu. No network request is made. Attribution and licence terms are recorded in
`docs/design/ASSETS.md`; the free licence requires it, so it must travel with the
design if it is published.

---

# Round 8 — data fields only, tabbed Setup, filtered totals

## 52. Ledger totals, corrected

- The extra “Whole period, no filters: …” sentence is gone. It repeated what the
  strip already says and appeared only to explain a number nobody asked for.
- The fourth figure is **dynamic**:
  - debits larger → **Net debit**, positive value;
  - credits larger → **Net credit**, positive value;
  - equal → **Net**, 0.00, “in balance”.
  The old version always said “Net debit” and printed a negative number when the
  credit side was larger.
- The strip still shows lines shown versus lines in the period when a filter is on.

## 53. Projects and locations are data fields, not pages

The two accounting pages for Projects and Locations are **removed**. They were a
half-measure: the owner wants them to behave exactly like any other data field.

- They are created in **Setup → Projects & locations**.
- They are chosen on the journal: **project per line** (optional), **one location
  per voucher**.
- They slice reports; they never carry a balance.
- The standalone **Projects module** in Operations stays as the delivery workspace.
  The duplicate rail entry is therefore gone.

## 54. Setup is tabbed

One page, six tabs, one section each, so nothing is crowded:

| Tab | Contents |
|---|---|
| Organisation | legal name, base currency, fiscal year, current period, terms, credit behaviour |
| Numbering | document prefixes and the next journal number |
| Default accounts | control and default accounts, read from the chart flags |
| Accounting heads | head table plus the create form |
| Projects & locations | project table and form, location table and form, cost centres |
| Approvals & periods | review threshold, self approval, period lock, correction route |

## 55. Membership belongs to the party, not to Setup

The membership editor in Setup is removed. Which projects and locations a party or
sub-account may be used on is a field **on that party or sub-account form**, exactly
as the owner described:

- creating a customer or supplier asks for the projects and locations it is allowed
  on;
- creating a bank or cash sub-account asks the same;
- blank means all.

The journal now follows that order:

1. choose the **account**,
2. choose the **project** (and the voucher's **location** at the top),
3. choose the **party / sub-account**, filtered to what is allowed for that account
   kind and for the chosen project and location,
4. choose the **cost centre**,
5. enter debit or credit.

Consequences built in this round:

- Column order is Account · Project · Party/sub-account · Cost centre · Debit ·
  Credit.
- The party list is filtered by the account kind **and** by the party's allowed
  projects and locations.
- Changing the project or the voucher location clears a party that is no longer
  allowed, so an invalid combination cannot be saved.
- `PARTY_ACCESS` in `accounting-model.js` holds the sample restrictions used to
  demonstrate the rule (Atlas Studio, Meridian Pharma, Willow Supplies). The other
  parties are unrestricted, which is what “blank means all” looks like.

The party register and the bank/cash sub-account forms do not exist yet; when they
are built they carry these two fields and the journal needs no further change.

## 56. Filter box no longer runs under its neighbour

Selecting two or three values made the filter trigger grow, because the text span
had no `min-width` inside its flex row and refused to shrink. It now truncates with
an ellipsis (`min-width:0`, `max-width:320px` on the filter control), so a long
selection can never overlap the next block.

---

# Round 9 — cash & bank, items, taxes, reports, and the two registers completed

## 57. Cash & bank

One page, exactly like the journal page: a register and a form.

- The register lists every **sub-account** — the party inside the control head —
  with code, name, bank reference, kind, control account, postings and balance.
- The form asks for code, name, kind (bank or cash), reference, and **which projects
  and locations it may be used on**. Blank means all.
- Bank sub-accounts belong to control **1010**, cash sub-accounts to **1000**. The
  journal only offers a bank name on a bank line and a cash custodian on a cash
  line, narrowed by the chosen projects and locations.
- The head keeps the balance. The page shows four figures: bank, cash, the part of
  the controls named to a sub-account, and **unallocated** — the part no document has
  named yet. The fixture leaves 5,110.00 unallocated on purpose, so the concept is
  visible instead of hidden.
- Bank lines in the fixture now name their sub-account, so per-account balances are
  real and add up to the control.

## 58. Items

One page, register plus form, same philosophy.

- Code, name, unit, **income head**, **expense head**, **tax rule**, and the
  **inventory-tracked** flag.
- Accounting stores accounts and the tax default; Inventory owns quantity, valuation
  and movement. Item lines appear in the ledger only when invoices exist, so the
  register says that rather than inventing usage figures.

## 59. Taxes

Five tabs, all built, one page:

| Tab | Contents |
|---|---|
| Rules | register of rules with kind, rate, basis, account, scope, effective date, allowed projects and locations; a form creates a new rule |
| Registers | output and input tax lines derived from documents, with base, tax, effective rate, project and location, and totals |
| Withholding | expected against recorded, from the withholding rules and this period's expense base |
| Advance tax | the same for tax a customer deducts from our invoices |
| Reconciliation | tax account register total against the ledger balance, with a difference per account |

- A rule is a default; a document line may override or switch it off.
- Withholding and advance are zero in the fixture because nothing has been withheld
  or deducted yet. The page says so and shows the expected gap; it does not pretend
  the money moved.

## 60. Chart of accounts

Completed:

- group total on every class row (Assets, Liabilities, Equity, Income, Expenses);
- closing balance of every head, marked **Dr** or **Cr**;
- control badge (`receivable`, `payable`) on the head;
- the detail panel shows control type and closing balance;
- the chart now carries inventory, petty cash, advance tax receivable, withholding
  tax payable and bank charges, so the default-account list points at real heads.

## 61. Trial balance

Completed:

- a totals strip: heads, period debit, period credit, net or difference, balanced
  badge;
- all amounts formatted with thousands separators and two decimals;
- opening net, movement and closing debit/credit per head, click through to the
  ledger.

## 62. Reports

One page, five tabs, every figure from the same ledger:

| Tab | Contents |
|---|---|
| Ageing | receivables and payables by bucket with totals, plus the depreciation schedule |
| Profit & loss | income and expense per head, totals, result for the period |
| Financial position | assets, liabilities, equity, accumulated result, and the equation check |
| Cash flow | opening cash, receipts, payments, net movement, closing, movement by document type |
| Equity | capital accounts, accumulated result, total equity |

None of it presents a statutory statement; each panel says what it does and does not
include.

## 63. What is still not built

- Parties register and party page (with allowed projects and locations on the form).
- Payments with allocation.
- Sales and purchase invoices.
- Bank statement reconciliation.
- Period close with an enforced lock.
- Quick entry grid, forms register, custom fields as columns, persistence.

---

# Round 10 — parties, payments, invoices, close, and a real Settings module

## 64. Cash and bank controls are data, not fixed codes

- The chart marks a head as a **bank control** or a **cash control**; 1010, 1000 and
  1020 now carry that flag.
- The sub-account form **chooses the control head** from every head flagged bank or
  cash, so a business with two cash controls sees both and can attach accounts to
  either.
- The cash & bank page totals are computed from those controls, not from fixed
  codes: bank controls, cash controls, the part named to a sub-account, and what is
  unallocated.
- The journal follows the same flag: a bank control accepts bank sub-accounts, a
  cash control accepts cash ones. No code is hard-coded any more.
- New control heads are created in Settings → Accounting → Accounting heads.

## 65. Parties

- One register of customers and suppliers: code, name, type, group, terms, credit
  limit, control balance, status.
- A row opens the party: balance, terms, limit use, tax identity, group, allowed
  projects and locations, and the statement (date, voucher, source, debit, credit,
  running balance).
- The party form collects the allowed projects and locations at creation; the party
  page can change them later. The journal reads the party record directly, so an
  access change applies immediately.
- Balances come from the party's control account lines, so they agree with the
  receivables and payables control heads by construction.

## 66. Payments

- Register of receipts and payments with direction, party, cash/bank sub-account,
  amount, what it settles and its state.
- The form allocates **oldest open document first** and shows the remainder as an
  advance on account. Open documents are derived from invoices and bills minus
  what already settled them.
- Session documents are numbered `RCT-…` / `PMT-…` and appear in the register. They
  do not write a ledger entry in this build.

## 67. Sales and purchase invoices

- Register of invoices and bills with date, number, party, due date, net, tax, gross
  and state.
- The form has party, dates, narration and three service lines with quantity and
  unit price; **Calculate** refreshes the totals, **Save** adds a session document
  numbered in the `SI-` / `PI-` series.
- The documents say plainly that nothing posts yet. When posting exists, the same
  form writes receivables/payables, income/expense and the tax control.

## 68. Period close

- Checklist with the trial balance proof (computed), tax registers, party control
  schedules, bank proof, drafts and named sign-off.
- **Lock November 2026** requires a sign-off name and a date, then sets a session
  lock; **Reopen** is available with the warning that a real reopen needs an
  administrator and a reason.
- The lock is the same switch as Settings → Periods, so the two pages cannot
  disagree.

## 69. Settings is its own module

Accounting no longer carries a Setup page. Settings (Workspace settings) now holds
seven working pages, reached from the rail:

| Page | Contents |
|---|---|
| Company | legal identity, addresses, base currency, fiscal year, active period |
| Accounting | numbering, default accounts, accounting heads, projects & locations, approvals — the five accounting tabs |
| People & access | users, roles, scope, invitations |
| Periods | every period with its state and the shared lock |
| Forms & fields | standard field counts per form and custom fields added to them |
| Saved views | named list views with their scope and detail |
| Print & templates | letterheads, sizes and what prints |

The journal's "more info" guidance now points at Forms & fields for custom fields.

---

# Round 11 — every form is complete and can be amended

## 70. The same form creates and updates

Every master-data form is now **create-or-edit**: the list has an **Edit** action, the
form loads that record, the heading says which record is being edited, and **Save
changes** updates it in place. **Cancel** returns the form to create mode. There is
no second, separate edit dialog, so the fields cannot drift apart.

This applies to cash and bank sub-accounts, parties, items, tax rules, projects and
locations.

## 71. Field completeness

| Form | Fields |
|---|---|
| Cash / bank sub-account | code, name, control head, kind, bank name, branch, account/IBAN/till, currency, opening balance, status, notes, allowed projects, allowed locations |
| Party | code, name, type, group, contact person, phone, email, currency, terms, credit limit, opening balance, tax identity, status, billing address, notes, allowed projects, allowed locations |
| Item | code, name, group, unit, description, income head, expense head, tax rule, tracked flag, sale price, purchase price, status |
| Tax rule | code, name, kind, rate, basis, account, scope, effective from, effective to, status, line override, description, allowed projects, allowed locations |
| Project | code, name, manager, state, start, end, budget, description |
| Location | code, name, kind, address, contact person, phone, notes |
| Journal entry | date, time, number, subtype, location, narration, lines (account, project, party, cost centre, debit, credit), evidence, audit strip, custom fields |
| Receipt / payment | direction, party, cash/bank account, date, method, reference, instrument number and date, amount, notes |
| Sales invoice / purchase bill | party, date, due date, terms, reference, location, narration, three lines, notes |
| Company settings | legal name, trading name, tax identity, registration, currency, fiscal year, period, week start, time zone, date format, address, city, country, phone, email, website |
| Numbering | prefix and next number for journals, sales, purchases, payments, receipts, plus padding |
| Default accounts | eight real account selectors (receivables, payables, input tax, output tax, inventory, rounding, bank, cash) |
| Approvals | review threshold, self-approval policy, period lock policy, reopen authority, closed-period posting, correction route |
| People | name, email, phone, role, scope, status |
| Forms & fields | form, label, type, required, help text |
| Saved views | name, scope, detail, shared or private |
| Print | name, size, logo, QR, margin, footer |

## 72. Settings and Accounting are one chain

- Custom fields added in Settings → Forms & fields appear on the journal's **More
  info** tab, marked required when they are required, and are saved with the draft.
- Default accounts, numbering and approval policy are edited in Settings → Accounting
  and take effect in the forms that use them.
- The company identity edited in Settings → Company is the identity printed on every
  document.

All of it is still session state: the forms validate with the browser's required and
pattern rules plus the accounting rules (control accounts need a party, allowed
projects and locations narrow the picker), and nothing pretends to persist.

---

# Round 12 — registers and forms are separate pages, everywhere

## 73. A register lists; a form opens on its own page

The inline “New …” form at the bottom of a page is gone. Every accounting register
now behaves like the journal:

- the page is **only the register**;
- the **page action** creates a new record (`New sub-account`, `New party`, `New
  item`, `New tax rule`, `New receipt or payment`, `New invoice`, `New bill`);
- **clicking a row** opens that record in the same form;
- **Save** returns to the register, **Cancel** returns without saving.

The URL carries the mode and the record (`mode=editor&code=…`), so an open form is a
real page: it can be bookmarked, refreshed, reached with the browser back button, and
shared. The heading shows “New …” or “Edit …” and the badge shows which record is
open.

Applied to:

| Page | Create from | Edit from |
|---|---|---|
| Cash & bank | page action, register button | row click |
| Parties | page action | party page “Edit party”, register Edit |
| Items | page action | row click |
| Taxes → Rules | page action, register button | row click |
| Payments | page action, register button | — (documents are fixed once saved) |
| Sales invoices / purchase bills | page action, register button | — |
| Journal entries | page action | record page (draft) |

## 74. One form, two jobs

There is no separate edit dialog. Each record type has **one form component** that
accepts an optional record code: empty renders a blank form, a code loads the record
and switches the labels. That is what keeps create and edit from drifting apart.

The binders are scoped to their own form (`[data-cash-form] [data-form-cancel]`, and
so on), so two editors on the same page cannot capture each other's buttons. Save
navigates back to that register.

## 75. What still uses an inline form

Settings is configuration, not a register: Company, Numbering, Default accounts,
Approvals, People, Forms & fields, Views and Print keep their inline forms because
each edits one settings object. The registers that live *inside* Settings — projects,
locations and accounting heads — still use inline forms; moving them onto the same
page pattern is the next step.

## 76. One create button, not two

The duplicate “New …” button inside the register panel is gone. The page action at
the top right is the single create entry point; rows still open their own record.
This applies to cash & bank, tax rules, payments and invoices.

## 77. Permanent scroll indicator on every table

The always-visible horizontal indicator that started on the journal line grid is now
on **every table**: cash & bank, parties, items, tax rules and registers, payments,
invoices, trial balance, chart, general ledger and the settings tables.

- The native bar is hidden; a custom track sits under the table and is always drawn,
  with a draggable thumb and click-to-jump.
- It follows the table when the table scrolls and recalculates on resize.
- A table that fits shows a full-width thumb; a wide table shows the real proportion,
  so nobody has to guess that columns are cut off.

## 78. A whole row opens its form

Clicking anywhere on a register row opens that record — not just the code or a small
button.

- Cash & bank, items, tax rules: the row opens the editor directly.
- Parties: the row opens the party form; the **Statement** button inside the row
  opens the party page, and its click does not bubble to the row.
- Every clickable row shows a pointer cursor and a highlight on hover.

Document registers (payments, invoices) stay read-only because their records are not
editable after saving; their create action is the page button.

## 79. Every register can be searched and filtered

Each accounting register now has a filter bar above the table:

| Register | Search covers | Filters |
|---|---|---|
| Cash & bank | code, name, reference, kind, control-head name, project, location | kind, control head, status |
| Parties | code, name, group, contact, email, phone | type, status |
| Items | code, name, group, unit, description | — |
| Taxes → Rules | code, name, kind, scope, description | — |
| Payments | reference, party, cash/bank account, against, method | direction |
| Sales and purchase invoices | number, party, date, due date | — |

Details:

- Search is **instant**: typing re-renders the list, and the caret is restored so the
  field stays usable.
- The filter state lives outside the page, so it survives a re-render, opening a
  record and coming back, and switching between register and form.
- **Reset** clears that register's filters only.
- The count in the panel head reads “shown of total”, and the footer total follows the
  filtered rows, so a filtered list never pretends to be the whole book.
- Statistics at the top of the page stay unfiltered: they are control totals, not
  search results.

---

# Round 13 — no cash stats strip, and control accounts always need a party

## 80. Cash & bank loses the statistics strip

The four figures at the top of the page are removed for now. The page opens straight
into the filter bar and the register. The counts and totals that matter are still
there: “4 of 4 accounts” in the panel head and the total of the rows shown in the
footer. The figures can come back when the owner asks for them.

## 81. Every control line needs a party — with no exception

This **revokes the earlier adjustment exception**. A line on a control account can no
longer exist without a party or sub-account, whatever the subtype.

What the rule covers: any head carrying a control flag — receivable, payable, bank,
cash, and any future control such as an asset or inventory control — because the rule
reads the flag, not the account code.

Where it is enforced:

| Place | Behaviour |
|---|---|
| Journal line | The party picker only enables on a control account and its list is limited to that kind |
| Journal review panel | Lists “1100 Trade receivables needs a party or sub-account” and cannot read “Ready to post” |
| Save draft / Submit / Submit for approval | Blocked with a message naming the line, e.g. “1100 Trade receivables on line 1 is a control account. Choose a party or sub-account before continuing.” |
| Model validation (`reviewJournal`) | Throws for any control line without a party, for every caller |

The party itself is the sub-account: a customer for 1100, a supplier for 2100, a bank
sub-account for a bank control, a cash sub-account for a cash control. Those records
carry the allowed projects and locations, so the picker is narrowed by both the
account kind and the access rule.

## 82. Cash & bank can be read at any date

The register has a **Balances as at** date in its filter bar.

- Empty means **current balances** — the badge says so.
- A date shows each sub-account's balance as it stood at the close of that day, and
  the postings count follows the same cut-off.
- Underneath, the small line keeps the **current** balance visible, so the two can be
  compared without switching back.
- The footer total and the “shown of total” count follow the chosen date too.
- **Reset to current** clears the date along with the other filters.

The rule is inclusive: a document dated on the chosen day is included, which is what
“balance at the end of that day” means. If the owner later wants opening-of-day
figures, that is a second option on the same control rather than a different report.

---

# Round 14 — journal opens in its form, GL party/sub-account, scrollbar on top

## 83. A journal entry opens in the form that created it

Clicking a row (or the voucher) in the journal register now opens the **journal form**,
not a separate record view.

- The URL carries `mode=editor&code=<voucher>`; the form loads that document.
- **Draft or returned from approval** → the form is editable: save, submit, submit for
  approval, duplicate, delete.
- **Posted** → the form is read-only: every field is disabled, a banner explains the
  state, and the menu offers only what is valid — **Cancel entry** (removes the ledger
  effect, keeps the row), **Duplicate** (starts a correction), and **Delete** once
  cancelled.
- **Cancelled** → read-only, with Delete and Duplicate.
- Numbers are never reused. Save/Submit return to the register; the row shows the new
  state.

The principle is the same for every document: a register opens the document in its
own form, and the state decides which actions are offered. Documents that are posted
are never edited in place — they are cancelled, duplicated or reversed.

## 84. General ledger: Party / sub-account

- The column formerly called **Party** is **Party / sub-account**, and it shows the
  **line's** party when there is one — so a 1010 line shows *Standard Bank — current
  0123456789*, a 1000 line shows the cash custodian, and a 1100 line shows the
  customer.
- **Party type** follows the account: Bank, Cash, Customer or Supplier.
- The filter is **Party / sub-account** and lists customers, suppliers and every cash
  and bank sub-account. Filtering by one sub-account shows exactly its lines, which
  is the register question “what moved through this account”.
- Sub-account balances themselves stay out of the party register; the cash & bank
  page owns those, and the GL shows their transactions.

## 85. The scroll indicator sits above the table

The permanent horizontal indicator moved from below the table to **above it**, so it
is reachable before scrolling. This matters most in the general ledger, where 470
rows make a bottom bar useless. It is still always drawn, draggable and clickable,
and it recalculates on resize.

---

# Round 15 — journal export, correct back button, GL rows open their document

## 86. Journal register exports

The register has **Export CSV** beside Print. It exports the rows currently shown,
with the columns the register uses: date, voucher, description, debit, credit, state,
voucher type, subtype, party/sub-account, project, location and cost centre. Export
respects the filters and the sort.

## 87. “Back to register” returns to the page you came from

The editor’s back button used a generic `register` route that always resolved to the
journal register, so leaving a cash sub-account form dropped you in Journals. It now
returns to **the register of the page being edited** (`tab` preserved, editor mode
cleared). Cash & bank → cash, parties → parties, items → items, taxes → taxes,
payments → payments, invoices → invoices, journals → journals.

## 88. A ledger row opens the document, not a detail dialog

Clicking a general-ledger row no longer expands an inline detail. It opens the
transaction where it belongs:

| Row source | Destination |
|---|---|
| Journal | journal form at that voucher (`mode=editor&code=…`) |
| Sales invoice | Sales invoices register, filtered to that document |
| Supplier bill | Purchase invoices register, filtered to that document |
| Payment | Payments register, filtered to that document |

The register filter is pre-filled with the voucher, so the document is the only row
shown and its surrounding context is intact.

---

# Round 16 — the four conflicts settled

## 89. Numbering has one source, and it is Settings

The settings page still showed `JE-2026-` / `0201` while the journal form generated
`JV-MM-YYYY-0001`. That was a mistake in the settings page, not two valid choices.

- `NUMBERING` in the accounting model is now the only place a series is defined:
  journal prefix with month and year segments, plus sales, purchase, payment and
  receipt prefixes, the next number and the padding.
- The journal form builds its number from it: prefix, month, year, padded sequence.
- Settings → Accounting → Numbering renders those values and **saves back into them**.
- Creating a new journal re-reads the settings, so a changed prefix or next number is
  used immediately. The number is still frozen once the first document exists, and a
  deleted or cancelled number is never reused.

## 90. No cash and bank statistics

The cash & bank strip stays removed. For this phase the **cash flow report** answers
the question, with opening cash, receipts, payments, net movement and closing cash.
The register keeps its own per-account balances, search, filters and balance-as-at
date.

## 91. Every document follows the same cancel/delete rule

Confirmed: journals, payments, invoices and bills all use the same lifecycle —
draft, submitted, posted, cancelled — with **cancel removing the ledger effect while
keeping the register row**, **delete removing the row** (draft or cancelled only), a
number that is never reused, and an audit log that keeps everything.

Sales and purchase **returns** are the exception that will get their own flow: a
credit note against an invoice and a debit note against a bill, each linked to the
original document. That flow will be built with the invoice modules, not improvised
here.

## 92. Projects, locations and heads inside Settings — explained, still open

The remaining “conflict” is an inconsistency, not a contradiction:

- Every **register** in Accounting opens its form on a separate page.
- Inside **Settings → Accounting**, the three configuration lists (projects,
  locations, accounting heads) still show a table and an inline form on the same tab.

Both are edit-in-place master data; the difference is only the interaction. The
question is whether those three should follow the register + form-page rule too, or
stay inline because they are configuration. **Awaiting the owner’s decision.**

---

# Round 17 — settings registers, parties without a statement page, chart and trial together

## 93. Settings → Accounting is tabs of registers, each with its own form page

The Accounting settings page keeps its tabs, but each list is now a **register** and
its form opens on a **separate page** — the same rule as every other register.

| Tab | Register | Form |
|---|---|---|
| Numbering | series and next numbers | saved in place (configuration form) |
| Default accounts | account selectors | saved in place (configuration form) |
| Accounting heads | code, name, class, control, opening, closing, state | separate page |
| Projects | code, name, manager, state, dates, budget | separate page |
| Locations | code, name, kind, address, contact | separate page |
| Party groups | code, name, applies to, description | separate page |
| Item groups | code, name, description | separate page |
| Taxes | rules register + default withholding | separate page for a rule |
| Approvals | policy fields | saved in place (configuration form) |

The editor URL is `mode=editor&form=<tab>&code=<id>`, Save returns to the tab it
belongs to, and the open tab is remembered for the session. Clicking a row edits it;
the page action in each register creates a new one.

## 94. Party groups and item groups exist

They were missing. Both are now registers with forms:

- **Party groups** — code, name, applies to (customers, suppliers or both) and a
  description. A group classifies customers and suppliers for reporting and defaults.
- **Item groups** — code, name and description; the basis for item reporting and
  default accounts or tax.

## 95. Parties: no statistics, filters and balances, statement goes to the ledger

- The statistics strip is removed.
- Filters: search (code, name, group, contact, email, phone), type, status,
  **balance direction** (debit / credit / zero) and **balances as at** a date, with the
  current balance kept underneath — the same control the cash register uses.
- The party page is gone. **Open** on a row sets the party filter on the **general
  ledger** and goes there; the user chooses the dates. Clicking the row itself opens
  the party form for editing.

## 96. Cash & bank goes to the ledger too

Each sub-account row has **Open**, which sets the party filter to that sub-account and
opens the general ledger. The register stays the place for the balance, the search,
the filters and the balance-as-at date.

## 97. Items carry default sales and purchase tax; tax setup moves to Settings

- The item form now asks for a **default sales tax** and a **default purchase tax**
  (a tax rule each). Both are defaults: an invoice or bill line may change them.
- The register shows the two tax columns instead of one.
- **Taxes leaves Accounting.** Settings → Accounting → Taxes holds the tax rules
  register and its form, plus **default withholding** for sales tax and income tax on
  receipts and on payments. The comprehensive tax module (registers, returns,
  certificates) comes later.

## 98. Chart of accounts and trial balance are one page, two tabs

- The Accounting page is **Chart of accounts**, with tabs **Chart of accounts** and
  **Trial balance**. The separate Trial balance page is gone.
- **Chart register**: a normal table, grouped by class (Assets, Liabilities, Equity,
  Income, Expenses) with a collapsible class row and a class total. Columns: **code**,
  account name, class, head, control, opening, period debit, period credit, closing
  (Dr/Cr). Clicking a row opens the account form; **New account** opens the same form
  empty.
- **Trial balance**: three descriptive columns — **code**, **class**, **head**,
  **account name** — then opening, period debit, period credit and closing debit and
  credit, with totals. Filters: date range, class, head and search. Export CSV.
- The account form is a separate page (`mode=editor&code=…`) that adds or updates a
  head and returns to the register.

## 99. Period close moves to Settings

Accounting no longer has a Period close or a Taxes page. **Settings → Periods** lists
the periods and owns the lock: closing a past period locks it against entries, and
only an administrator may lock or reopen. The close checklist is retired from the rail
and its checks live in the periods page and the reports.

## 100. What is left, explicitly

So nothing is forgotten, this is the current remaining list:

1. **Payments** page review (register, form, allocation, defaults from the tax
   withholding settings).
2. **Sales and purchase invoice** page review, including returns (credit and debit
   notes linked to the original).
3. **Every form reviewed field by field**, with its effect on the register columns.
4. **Print formats** review for every document.
5. **Settings pages and their forms** reviewed (Company, People, Periods, Forms,
   Views, Print).
6. Posting from invoices and payments into the ledger; persistence; bank
   reconciliation; permissions enforcement.

---

# Round 18 — chart and trial corrections, naming, cost centres

## 101. Chart of accounts is a register, not a trial

- The **New journal** page action is gone from the chart page. Its own **New account**
  button is the action; nothing else belongs there.
- The class **collapse/expand** is removed. The tab is a plain register of every
  account, one row each.
- Columns are the account's own information: **code, account name, accounting head,
  accounting group, control, currency, description, state** and its **closing
  balance**. Opening and period movement belong to the trial tab, not here.
- Clicking a row opens the account form page; **New account** opens the same form
  empty.

## 102. Trial balance opening has debit and credit columns

The trial now shows **opening debit** and **opening credit** separately (the net
opening figure split by sign), alongside period debit, period credit, closing debit
and closing credit, with matching totals. The columns before the amounts are code,
accounting head, accounting group and account name.

## 103. Naming: accounting head and accounting group

The names were inverted. From now on:

- **Accounting head** = the class of the account: asset, liability, equity, income,
  expense. This is the `type` field.
- **Accounting group** = the reporting bucket the account sits in: Assets,
  Liabilities, Equity, Income, Expenses. This is the `group` field.

Labels are updated in the settings register, both account forms (which now ask for
the group explicitly), the chart register and the trial balance. Field names in the
data are unchanged (`type` and `group`), so nothing else breaks.

## 104. Cost centres are a register in Settings

Cost centres were a hard-coded list with no page. They are now records with a code,
a name, a description and a state, and Settings → Accounting has a **Cost centres**
tab like Projects and Locations, with its own form page. The journal's cost-centre
picker reads the register and follows the names.

---

# Round 19 — trial to reports, items filters, invoice returns

## 105. Trial balance moves to Reports

The Chart of accounts page is now one thing: the **account register**. The exact trial
balance lives on **Reports** as its own tab (Ageing · Trial balance · Profit & loss ·
Financial position · Cash flow · Equity). The chart keeps no tabs.

## 106. Items: no statistics, real filters

The three figures at the top are removed. The register filters by search (code, name,
group, unit, description), **group**, **stock** (tracked or service) and **status**.
The form stays as it is for now; its field-by-field review is still pending.

## 107. Invoices and bills: returns, filters, no statistics

Both invoice pages follow the same rules.

- **No statistics strip.**
- **Two tabs**: documents and **Returns**.
- Document register filters: search (number, party, date), **party** and reset.
- Columns add **Returned** and **Balance** next to net, tax and gross, and the state
  becomes *posted*, *partly returned* or *returned*.
- Each row has a **menu** with **Open** and **Return**.
  - **Open** loads the document in the invoice form; posted documents are read-only
    with a Return action, session documents remain editable.
  - **Return** opens the return form with that document already chosen and the
    balance prefilled.
- The **Returns** tab lists every return with its original document, party, net, tax,
  gross and reason, and has a **New return** button so a return can be created
  without opening an invoice first.
- A saved return is numbered `SR-2026-…` for sales and `PR-2026-…` for purchases,
  updates the original's **Returned** and **Balance**, and never changes the
  original's number or state beyond the return status.
- Partial returns are allowed; the maximum is the outstanding balance, and the tax is
  split in the same proportion as the original.

---

# Round 20 — Payment / Receipts and paying an invoice at the same time

## 108. The page is Payment / Receipts

- Renamed in the rail and the page title.
- **No statistics.**
- Filters: search (reference, party, account, document), **type** (payments and
  receipts, receipts only, payments only) and **party**.
- Columns: date, reference, **type**, party, **method**, cash/bank account, **against**
  (invoice or advance), amount and state.
- A document may carry **more than one method**: bank, cash, or an **advance already
  paid**. Each row has a method, an account or advance reference, its own reference
  and an amount. The rows make the total.
- The total is allocated across the party's open invoices **oldest first**; anything
  left is kept as an **advance**. Party is mandatory.

## 109. An invoice can record its payment while it is created

- The invoice and bill forms have **Record payment with this document**:
  *No — post the document only* or *Yes — record the money now*.
- Choosing Yes reveals the same payment rows as the payment page (bank, cash,
  advance), each with account, reference and amount.
- Saving the invoice then also creates the receipt (sales) or payment (purchase),
  automatically against that invoice, with the remainder as an advance — so the user
  does not have to post two documents for one transaction.
- The invoice register now shows **Paid** beside **Returned**, and
  **Balance = Gross − Returned − Paid**. Payments already recorded in the fixture are
  counted too, so the balance always reflects what is actually still open.
- Posted documents stay read-only; their payment section is not offered.

## 110. Kept honest

Returns and payments update the register balances immediately, but nothing is posted
to the ledger yet. The balances are the documents' own arithmetic: gross, less what
was returned, less what was paid.

## 111. Every register has filters and an export

- Accounting: cash & bank, parties, items, payments/receipts, invoices/bills and
  returns now carry **Export CSV** alongside their filters. Chart, ledger and the
  journal register already had theirs.
- Settings: accounting heads, projects, locations, cost centres, party groups, item
  groups, tax rules, people, saved views and print templates each gained a **search
  filter** (plus status or kind where it matters) and **Export CSV**.
- The export is table-based: it writes exactly the rows currently on screen, with the
  filters applied, so what is exported is what is seen.

---

# Round 21 — Inventory, Manufacturing and Assets

## 112. Inventory

Fifteen pages, all working on the shared item master and one stock ledger.

- **Dashboard** — stock value, value by warehouse, below reorder and recent
  movements.
- **Items** — the tracked items with on-hand, average cost, value and reorder point.
- **Groups** — links to the shared item groups in Settings.
- **Warehouses** — register and form: code, name, accounting location, address,
  custodian, bins, state.
- **Balances** — quantity, average cost and value per item per warehouse, derived
  from movements only.
- **Movements** — every in/out line with source document, reference, project, reason,
  filters by warehouse and direction.
- **Goods receipt, Delivery note, Transfer, Stock count, Adjustment** — form pages
  that write movements; a transfer writes a matching out and in; a count writes the
  variance as an adjustment.
- **Valuation** — weighted average per item with totals.
- **Reorder** — items below their point with a suggested quantity.
- **Reports** — value by item, movement summary by warehouse.
- **Settings** — costing method, negative stock, default accounts and warehouse.

Balances are **never stored**: quantity and value are computed from the movement
ledger, so the dashboard, balances, valuation and reorder cannot disagree.

## 113. Manufacturing

- **Dashboard** — open orders, produced, scrap, material shortages.
- **Bills of material** — register and form: finished item, output quantity, one
  component with quantity, one operation with work centre and minutes, version.
- **Routings** — the operations of each BOM, with rate and step.
- **Work centres** — register and form: rate, capacity, calendar.
- **Planning** — suggested quantity per active BOM, with a short/ready check on
  components.
- **Work orders** — register and form, with **Release → Issue → Produce → Close**
  actions; issue consumes components and produce receives output as stock movements.
- **Scrap** — recorded against the order and reflected in yield.
- **Subcontracting** — the flow is described and the document is the next increment.
- **Costing** — material (issued × average cost) plus labour (routing minutes × rate)
  per order and per unit.
- **Reports** — order status and material consumption.

## 114. Assets

- **Dashboard** — net book value, cost, accumulated depreciation, monthly charge.
- **Register** — code, asset, category, location, custodian, acquisition date, cost,
  accumulated, NBV, status, with filters and export.
- **Categories** — method, rate, life and the three accounts.
- **Acquisitions** — capitalise an asset (the form is the asset form).
- **Depreciation** — the monthly charge per asset and a **Run November charge** that
  updates accumulated depreciation for the session and records the run.
- **Impairment, Transfers, Disposals** — forms that write down, move custody, or
  dispose with proceeds and gain/loss.
- **Reports** — movement schedule by category and a twelve-month forecast.

## 115. Linking to Accounting

- Items are the same records in Accounting and Inventory; Accounting holds the
  accounts and tax defaults, Inventory holds quantity, cost and reorder.
- Stock movements carry project and location; warehouses point at accounting
  locations.
- Manufacturing issues and receipts are stock movements, so inventory value changes
  follow production.
- Assets use the accounting locations and will post to asset, depreciation and
  expense accounts when posting exists.
- Nothing posts to the ledger yet: every module carries the contract and says so.

## 116. Audit state

Registers all have search, relevant filters, permanent scroll indicator, counts and
CSV export. Forms open on their own page, validate, and return to their register.

Not yet complete, stated plainly:

- Subcontracting document flow.
- Standard-cost comparison on the costing page.
- Inventory and manufacturing defaults are on their module pages, not yet in Settings.
- Field-by-field form audit across every module is still to be done, and the print
  formats review.
- Posting from operations to the ledger, persistence and permissions remain backend
  work.

---

# Round 22 — print register, module settings, and the audit pass

## 117. Print formats are a register per document

Settings → Print & templates now holds **one row per document** — journal, sales
invoice, purchase bill, receipt, payment, delivery note, goods receipt, stock
transfer, stock count, stock adjustment, work order, bill of material, asset register,
depreciation schedule, party statement, trial balance, financial statements — with
paper size, logo, QR, copies, margin and footer. Rows are editable and new templates
can be added.

## 118. Inventory and manufacturing settings pages

Settings gained **Inventory** (costing method, negative stock, default warehouse,
inventory/issue/adjustment accounts, landed cost, count tolerance) and
**Manufacturing** (material issue policy, BOM requirement, default work centre, scrap,
labour, overhead and WIP accounts, auto-close). They are configuration forms saved for
the session.

## 119. Subcontracting and standard costing

- Subcontract: send components (issue movement) and receive the finished item
  (receipt movement), with a register of documents and their status.
- Costing shows **standard** (item purchase price × quantity) and **variance** against
  actual material plus labour.

## 120. Field gaps closed

Journal external reference; party bank name and account; item barcode; asset serial,
supplier and purchase document; invoice project per line; payment withholding rates
with withheld and net shown. Registers gained the columns where a field matters
(invoice project, payment withheld/net, item barcode, asset serial).

## 121. Audit result

`docs/design/FORM_AUDIT.md` records the full pass. Automated probes render every page
and every editor across Accounting, Settings, Inventory, Manufacturing and Assets with
zero failures. Open items are listed there: per-line invoice tax, withholding
allocation, negative-stock enforcement, ledger posting, template-driven print output.

---

# Round 23 — currencies, reconciliations, header filters

## 122. Currency is a choice, not free text

- `CURRENCIES` holds the primary currency and the allowed list.
- Settings → Company now chooses the **primary currency** and the **allowed
  currencies** from a list.
- The cash/bank form and the party form use a currency dropdown; when the currency is
  not the primary one an **exchange rate to the primary** is required.
- Every record stores the currency and the rate it was entered at, while balances stay
  in the primary currency. The rule extends to documents as they are connected.

## 123. Reconciliations are records, not an auto-matcher

Two new pages, one for cash and bank and one for parties.

**Form**: choose the sub-account (or party), the date, and the system shows the
closing balance at that date. Add difference rows (reason, reference, amount), enter
the **original balance** from the statement, attach supporting files, and save.

**Result**: `unreconciled = original − (system + differences)`. Zero means
reconciled; anything else stays visible with its amount.

**Registers** list date, account/party, system balance, differences, original,
unreconciled and state; each row prints, and the whole register prints.

## 124. Excel-style filters in the ledger header

The general ledger has a second header row: date from/to, account, description and
party text filters, and selects for project, location, cost centre, voucher type and
party type. They sit under the column they filter, complement the sort arrows, and
the existing top bar still holds the multi-select filters and reset. This is the trial
layout before making it the standard for every table.

## 125. Dropdowns that no longer fall off the page

The multi-select panel now flips above its trigger when there is not enough room
below, and caps its height to the available space with an inner scroll. This fixes the
clipped dropdowns in the cash/bank and party forms.

## 126. Cash & bank filters completed

Added a **location** filter alongside search, kind, control head, status and balances
as at.

---

# Round 24 — ledger filters live in the headers

## 127. What stays on top, what moves to the header

- **Top bar** keeps the universal, data-level filters: the date range, the free-text
  search, **Reset** and the column chooser.
- **Header row** now carries the per-column filters and the sort. Every column gets
  its own filter box, and every header is sortable.

Why: the per-column filters are generated from the column list itself. When a form is
amended and a new field is added to the register, its column appears with its filter
and its sort automatically — no new top-bar component is required for each field.

## 128. Implementation

- `colValue(row, key)` maps a column key to the value that column shows; sorting and
  filtering both use it.
- Filters live in `GL.cf` keyed by column; the register filters its rows with a
  substring match on the mapped value, so text, numbers, party, project, location,
  voucher, subtype and new fields all behave the same.
- Every header is a sort button; the sort arrow shows the current key and direction.
- The old dimension multi-selects were removed from the top bar; the party shortcut
  from the party register still sets the party filter directly.

## 129. Header filter UI

The filter row is compact: 26px inputs, one per column, aligned under the header, no
date controls in the header (the date range stays on top). The table keeps its
permanent scroll indicator above the rows.

This is applied to the general ledger first. Once approved it becomes the shared
pattern for every register.

---

# Round 25 — reconciliation is a tab, and the form works

## 130. Reconciliation lives inside its page

The separate rail pages are gone. **Cash & bank** and **Parties** each have two tabs:

- **Register** — the accounts/parties.
- **Reconciliation** — the register of reconciliations for that page, with its own
  **New reconciliation** button.

Opening a reconciliation uses the same page with the editor (`tab=cash|parties`,
`form=recon`), and saving returns to the Reconciliation tab.

## 131. The form actually works

- Choosing the account/party **re-renders and pulls the system closing balance** for
  the date; changing the date pulls it again.
- Differences are **rows you add and remove**, not a fixed three.
- The summary (system, differences, original, unreconciled) updates **as you type**
  the amounts or the original balance.
- Supporting files are chosen through a proper button and listed with a remove action.
- Save stores every difference, the system and original balances, the unreconciled
  result, the files and the state; Print prints the document or the register.

---

# Round 26 — real column menus in the ledger header

## 132. The header filter is a menu, not a text box

Each column header now has a small **▾** that opens a column menu:

1. **Sort ascending** and **Sort descending** for that column, at the top.
2. A **search** for the values.
3. **Select all / Clear** with the value count.
4. A **checkbox list of the distinct values** in that column — tick one or several.

The selected count shows on the ▾ button, the menu reopens after a selection so more
values can be picked, and the register filters to exactly the ticked values (empty
means all). Clicking outside closes it; choosing a sort closes it.

The date column keeps sorting only, because the date range is a top-bar filter.

This replaces the plain text inputs from the previous attempt. The top bar still holds
the date range, search, reset and column chooser.

## 133. Column menu refinements

- **Sort** is one row: the word “Sort” with ↑ and ↓ arrow buttons. The active direction
  is highlighted; there are no longer two stacked text rows.
- **Apply filter** closes the menu and applies the ticked values. Ticking values no
  longer changes the register immediately, so a filter cannot jump while several
  values are being chosen.
- The menu is **left-aligned to its column** and clamped inside the viewport, so the
  Debit and Credit menus no longer hang off the edge or look misaligned.
- The panel clips its own content: long values are truncated with an ellipsis inside
  the list, not spilled outside the menu.

Verified: ticking Payment in the voucher-type menu left the register at 470 rows until
Apply, then filtered it to 160 and closed the menu.

## 134. Column menu polish

- Checkbox and value are on **one line**, vertically centred (the row needed to be a
  flex row inside the panel).
- **Debit, credit and balance** values in the menu are shown like the table: thousands
  separators and two decimals (0.00, 5,000.00, 20,756.63). The stored value stays the
  exact number, so selection still matches.

## 135. Column menu: anchored, visible, one sort control

- The menu is **anchored directly under its header button** and always opens downward;
  its height is capped to the space available, with the value list scrolling inside.
  It no longer jumps up near the top of the screen or appears like a floating message
  window.
- Raised above the table and surrounding panels, so it is never hidden underneath a
  component.
- The filter control is a **bordered button with a chevron icon** and a count badge
  when values are selected, so it is obvious that the header is clickable.
- Sorting is a **single toggle**: `↕` when inactive, `↑` or `↓` when active; clicking
  it flips the direction instead of offering two separate buttons.

## 136. Numeric menu values

Debit, credit and closing values in the menu show thousands separators and two
decimals, while the stored value stays exact for matching.

---

# Round 27 — journal register matches the ledger, reversal, party reset

## 137. The journal register uses the ledger's table pattern

- Top bar keeps only the universal filters: **search**, **Reset** and the column
  chooser.
- Every column header has the same menu as the ledger: **sort toggle** (↕ → ↑ → ↓),
  value search, select all/clear, checkbox list and **Apply filter**. All columns sort.
- Rows filter to exactly the chosen values.

## 138. Custom fields become register columns

Fields added in Settings → Forms & fields for the journal form appear **automatically**
as columns in the register, with their own header menu and sort, and their values are
stored with the draft when saved. No register change is needed when a field is added.

## 139. Reversal is an action on a posted entry

The overflow menu on a posted journal now offers **Reverse entry**. It drafts a new
journal with every debit and credit swapped, numbers it in the session series and
opens it for review; the original stays posted. Cancelling remains the way to remove
the ledger effect without a visible correction; reversal is the visible alternative.

## 140. Party resets when the account changes

Changing a line's account clears the chosen party/sub-account immediately, so a party
from a receivable can never remain on a bank line. The list is then filtered by the new
account kind and the allowed projects and locations.

---

# Round 28 — journal data filters and party corrections

## 141. Journal register has its data filters back

The top bar carries **From/To**, **Search** and **Reset**; the register filters by
period and text, while each header keeps its own value menu and sort. Columns,
custom fields and filtering stay as built in round 27.

## 142. Parties register matches the ledger

- Top: **search**, **balances as at** (the date) and reset.
- Every header has the same menu as the ledger and journal: sort toggle, value search,
  select all/clear, checkbox values and Apply.
- Type, status and balance moved out of the top bar into their column menus.

## 143. Party form corrected

- **Party no. is system generated** in sequence (`Party-0001`, …) and read-only.
- **Group is a dropdown** of the party groups created in Settings.
- **Control account** is chosen from the receivable heads for a customer and the
  payable heads for a supplier; a saved party keeps its own control account.
- **Currency and exchange rate removed** from the party form: a party is master data,
  not a transaction. Currency and rates apply to journals, invoices and payments.
- Bank name placeholder is simply “Party bank name”.

## 144. Opening balances keep the control reconciled

An opening balance on a party posts an **opening journal**: the control account
(1100/2100) against **3100 Opening balance equity**, dated at the business start. The
party balance and the control account therefore move together and the trial balance
still agrees. Editing the opening replaces that journal instead of duplicating it.

## 145. Reconciliation register and form

- Register: top **search and From/To date filters**, export, print and New; the row is
  clickable and opens the form (no per-row Open/Print buttons).
- Saved reconciliations expose **Cancel record** and **Delete record**; cancelled
  records stay in the register with a cancelled badge, deleted ones are removed.
- Difference rows use the full form width with wide reason and reference fields.

## 146. Still to do

Reconciliation register does not yet have the per-column value menus; it has the top
filters, clickable rows and the same table style. Adding its header menus is the next
small step. Party numbering confirmed as Party-0001 for the first generated code.
**Resolved in §151.**


---

# Round 29 — optional policy fields, form dropdown fix, reconciliation menus

Owner review: the allowed-projects and allowed-locations dropdowns still failed inside
the party and cash forms, the reconciliation difference rows were squeezed by the
second column, terms and credit limit were fixed rather than optional, and native
dropdowns read as generic.

## 147. The form multi-select bug was label styling, not the popover

The dropdown was never the problem and it stays. `.form-grid label` sets every label
in a form to a stacked column (`flex-direction: column`) so field captions sit above
their inputs — but `.ms-row` option rows are labels too, and they live inside that
grid. Each option therefore rendered as a centred checkbox with its text on a line
below, the panel doubled in height, and it looked clipped or squeezed.

The fix targets the rows, not the component: `.form-grid .ms-row` returns the row to
`flex-direction: row` with a 15px checkbox, normal ink colour and 13px text. The panel
keeps its fixed-position flip and height cap, so it opens above or below the trigger
and stays inside the viewport. Verified on the party form (projects) and the cash form
(locations) at the full page height.

A first attempt replaced the control with an inline check grid. The owner rejected
that: the dropdown is expected, and hiding the symptom was not the fix. The check-grid
markup, helper and styles have been removed.

## 148. Payment terms and credit limit are optional

Both carry “Optional” as the placeholder and save as 0/blank when left empty; a
supplier rarely has either. A credit limit is still the figure an invoice checks
against, so raising it from the party form is the normal path when an invoice pushes
exposure — and that edit is recorded.

## 149. Policy changes are logged

`PARTY_CHANGES` records the party, field, old value, new value, date and user for
**control account, payment terms and credit limit** on every edit. The party form
shows its last five changes under “Recent policy changes”. Nothing else on the party
is logged; contact and address are ordinary master data.

## 150. Changing the party type swaps the control account in place

Choosing Customer lists receivable heads; Supplier lists payable heads. The swap
happens in the existing select instead of rerendering the form, so unsaved name,
contact, open balance and access are not lost. The old listener rerendered the whole
form, which silently reset the type back to Customer — the reason a supplier could
never reach 2100. Verified: customer → `1100 Trade receivables`, supplier → `2100
Trade payables`.

The leftover “enter an exchange rate” guard, from fields that no longer exist, also
blocked every new party save. Removed with the fields.

## 151. Reconciliation register matches the other registers

- Top bar: **Search** and **From/To** dates, reset.
- Every column — date, account, system, differences, original, unreconciled, state —
  has the same menu as the ledger, journal and party registers: one sort toggle,
  value search, select all/clear, checkbox values and **Apply filter**.
- State values are the words on screen (Reconciled, Difference, Cancelled), not the
  stored codes.
- Filters and sort reset when switching between the cash and party tabs, because the
  accounts and values differ.
- Rows still open the form; cancel and delete live on the saved record.

## 152. Field styling

Native `<select>` loses the platform arrow for one quiet chevron, gains a hover
border and a focus ring that matches the other fields, and the number spinner is
removed so “Payment terms” no longer looks like a 2000s control. The chevron rule
repeats the field selectors because `.form-grid select`'s background shorthand was
overriding a plain `select` rule — the previous attempt drew nothing.

The same `.form-grid label` rule was the cause of the stacked option rows in §147;
both are fixed at the component level rather than by changing the markup.

`.form-grid > .wide` now spans both columns, so the reconciliation difference table,
summary, files and action row use the full width instead of being squeezed beneath
the right-hand field column.

## 153. Numbering and opening journals

Party numbering confirmed at `Party-0001`. The opening journal is keyed by party
code (`OB-Party-0001`), so editing the opening replaces that entry; verified one
entry only, with 7,000 after changing 5,000 to 7,000, and the party balance matching.


---

# Round 30 — one real dropdown, cash numbering, cash and payment registers

Owner review: native form dropdowns read as old software; the cash sub-account number
was typed by hand; the cash register and the payments register did not match the
ledger-style filters and table.

## 154. One dropdown component for every form select

The browser's own select popup cannot be styled, so `bindSelects()` enhances every
`<select>` on the accounting screens at bind time:

- the native select stays in the form, transparent and sized over the control, so its
  value, `required` validation and `FormData` entry are unchanged and existing change
  listeners still fire;
- the visible control is a button with the selected text and one quiet chevron;
- the list is ours: rounded surface, hover tint, a tick and accent text on the current
  option, search when there are more than seven options, and the same flip/height cap
  as the multi-select;
- picking an option sets the native value, dispatches `change`, updates the label and
  closes. Programmatic option swaps dispatch `change` too, which is how the party
  control account follows a type change.

It applies to forms, filters and settings on the accounting pages, including journal
line selects and settings currency/period fields. Selects in the shell top bar and in
dialogs are deliberately left native.

## 155. Cash and bank sub-accounts are numbered CB-0001

The code is generated in sequence (`CB-0001`, `CB-0002`, …), shown read-only on the
form with a note, and independent of the control head. The sample accounts were
renumbered CB-0001–CB-0004 so the register reads as one series. Verified: the new form
offers CB-0005 and a saved sub-account appears as CB-0005.

## 156. Cash register uses the common register UI

- Top bar: **search**, **balances as at** (the date) and **Reset to current**.
- Every column — code, account, kind, control head, status, postings, balance,
  projects, locations — has the shared menu: sort toggle, value search, select
  all/clear, checkbox values and Apply.
- Kind, control head, status and location therefore left the top bar and now live in
  their column menus. Clicking a row still opens the form and Open still goes to the
  ledger.
- Filtering is applied, not live: ticking values changes nothing until **Apply**.
  Verified: kind = bank shows CB-0001 and CB-0002; sort by balance ascending puts the
  smaller balance first; reset restores all four.

## 157. Payments register uses the common register UI

- Top bar: **search**, **From/To**, **Reset**.
- All eleven columns have the shared menu and sort: date, reference, type, party,
  method, cash/bank, against, amount, withheld, net, state.
- Type (receipt/payment) and party moved from the top bar into the column menus.
- Totals still sum the filtered rows; the footer states “Total shown · n of n”.
  Verified: type = payment narrows 80 to 24; From 2026-11-29 narrows further; reset
  restores 80.

The payments **form** is untouched in this round and remains the next page to review.

## 158. The cash form had the same blocked-save bug as the party form

A leftover “enter an exchange rate” guard from removed currency fields stopped every
new sub-account save. It was the last occurrence and is gone; the save path is now the
generated code, name, control head and access only.


---

# Round 31 — payments settle documents, not tax

Owner direction: the payment/receipt module exists to point at the exact invoice or
bill and track what is still open. Tax is already dealt with in invoicing, so it has
no place on this form.

## 159. What the module is for

A journal entry can move money, but it cannot say which invoice paid for it. This
module records a receipt or a payment against one or more named invoices or bills,
shows the outstanding on each, and lets the amount be settled in full or in part.
One document can settle two invoices; one invoice can be settled over two documents.

## 160. The form no longer carries tax or a header reference

The sales-tax and income-tax percentage fields are gone, and so is the top reference
block. The header is now **type, party, date, notes** plus a read-only **party
outstanding**. The document number is shown in the panel head.

## 161. Rows, not a hidden automatic allocation

Each row is one document:

| Invoice or bill | Method | Cash / bank sub-account | Outstanding | Amount set off |
|---|---|---|---|---|

- The document list is fetched for the chosen party and contains only documents with
  something still open. Choosing one fills **Outstanding** from the system and puts
  that figure in the amount, which stays editable.
- **Method** is bank transfer, cheque or cash. A cash row lists cash sub-accounts; a
  bank or cheque row lists bank sub-accounts, so the wrong kind cannot be picked.
- **Amount set off** may be less than the outstanding. Several rows are allowed.
- A document already used in another row is disabled in the list, and the same
  document cannot be over-settled: the save check compares each row and the sum per
  document with the system outstanding.
- A saved document reduces every later outstanding for that party, so the next
  payment sees the new figure.

## 162. Outstanding means the receivable or payable, not the gross invoice

The figure comes from the invoice line on the control account (1100 or 2100). Tax is
already credited or debited to its own tax control account, so the invoice gross
(100) and the receivable (say 80 after withholding) are different numbers, and it is
the 80 that a settlement reduces. The row cap, the party total and the saved
allocation all use the control amount. Verified on a 69,447.55 receivable: a 100.00
part-payment left 69,347.55 open on the same document, and the next document saved
without touching the first one's balance.

## 163. Numbering is PAY- and RCPT- with month and year

- Receipts: `RCPT-MM-YYYY-0001`, `RCPT-MM-YYYY-0002`, …
- Payments: `PAY-MM-YYYY-0001`, `PAY-MM-YYYY-0002`, …

The two series count separately and take the month and year from the document date.
The number is shown before saving and is consumed only when the document saves.
Settings → Accounting → Numbering now defaults to the prefixes `PAY` and `RCPT` and
shows the exact format beside each field. The quick-payment path inside the invoice
form uses the same series, and applies no more than the invoice's net receivable.

## 164. The register loses columns that no longer mean anything

**Withheld** and **Net** are gone; with no withholding on this document, net would
always equal amount. The table is Date · Number · Type · Party · Method · Cash/bank ·
Settled · Amount · State, tightened so the amount and state are visible without
scrolling; long account names truncate with a tooltip.

## 165. Still to do on this module

- Advances and on-account money are not recorded here; the invoice path still keeps a
  remainder as an advance, but the payments form settles documents only.
- A saved payment cannot be edited, cancelled or deleted yet.
- Nothing posts to the ledger in this build, and multi-currency settlement is not
  modelled.


---

# Round 32 — payment rows open, cheque removed, balances follow

Owner review of the payment form: the row dropdowns did not visibly open, the
cheque method should not exist, and the invoice balances must move with a settlement.

## 166. Why the row dropdowns did not open, and the fix

The options were in the DOM, sized and hit-testable, but painted underneath the
settlement table. The control lives inside a table cell inside a scroll container,
and the floating list was still a descendant of that container. Hovering and
clicking the coordinates worked; the user saw nothing.

The list is now **moved to `document.body` while open** and positioned in viewport
coordinates; on close it returns to its control, and a re-render removes any list
left in the body. This is a property of the one select component, so it also fixes
the same situation in journal line cells and any future table form. Verified: the
document list opens with all open invoices and their due amounts, and the
sub-account list opens with only the accounts that match the chosen method.

## 167. Cheque is not a method

A cheque is bank money: it is deposited into a bank account or cashed at a counter.
Keeping it beside “bank transfer” and “cash” implied a third channel with its own
account, which is wrong. The method list is now **Bank transfer** and **Cash**; the
sub-account list follows the method (bank accounts or cash accounts). If cheque
tracking is needed later it belongs in an instrument/reference field or a clearing
account on the bank row, not as a method — recorded here so the backend models it
that way.

## 168. A settlement updates the document balance

`openItems` now subtracts both fixture settlements and payments saved in this session
from the document's control amount. The invoice register reads the same allocations,
so **Paid** and **Balance** move together.

Verified on DEMO-SI-124 (Atlas Studio): before the receipt the register showed Paid
“—” and Balance 69,447.55; after a 100.00 part-receipt it showed Paid 100.00 and
Balance 69,347.55, with the gross unchanged at 69,447.55. The receivable/payable
control line is the figure being settled; the document gross is not.

## 169. Backend contract for this module

Recorded for the backend work even though this build is session-only:

- A payment or receipt is one durable document with its own number, date, party,
  direction and state.
- Each allocation row is durable and points at a document: `payment_id`,
  `document_id`, `amount`, `method`, `cash_bank_account_id`.
- At post time the server must re-read the document's outstanding under a lock,
  reject amounts above it, and update the subledger and the control account in the
  same transaction. A document may be settled by many payments and a payment may
  settle many documents.
- Tax is never recalculated here: the tax control entries were created by the
  invoice or bill. The payment moves only the receivable/payable and the cash or
  bank account.
- The number series (`RCPT-MM-YYYY-nnnn`, `PAY-MM-YYYY-nnnn`) is allocated only on
  successful save, and never reused after cancellation.


---

# Round 33 — every list is searchable, scrolling it no longer closes it

Owner review: the party list had a search box but the lists inside the settlement
rows did not; scrolling a list closed it; and the party list sometimes appeared away
from its field.

## 170. Search is part of the list, not a large-list extra

The search box used to appear only when a select had more than seven options. That
made the party list searchable and the row lists (documents, methods, two bank
accounts) not. Every list now renders the search field and the filter runs on the
visible options, whatever their number. The counts and “No match” line follow the
search.

## 171. Scrolling inside the list closed it

`bindSelects()` listened for `scroll` on the window with capture, so a scroll event
coming from the list's own options area was treated as a page scroll and closed the
panel. The listener now ignores events whose target is inside `.ss-panel`; a real page
scroll still closes the list and removes its floated copy from the body.

A dropdown that survives a page scroll would otherwise sit at old viewport
coordinates while the field moves, so page scroll and window resize both close it on
purpose. Inner-list scrolling only moves the options.

## 172. Why a list sometimes opened away from its field

When there was not enough room below, the old code flipped upward and then clamped
the top to 8px from the top of the screen. A tall list in a short space could therefore
detach from its trigger and appear somewhere else. The placement now:

- caps the list height to the room actually available above or below (minimum 120px),
- puts it 4px from the trigger on the chosen side,
- never lets it cross the viewport top, and
- clamps its left edge inside the window.

Verified with the field near the bottom of a 620px viewport: trigger top 480, bottom
523; the 215px list was placed at 261–476 with a 4px gap above and stayed fully on
screen.

## 173. What did not change

The values, the search of the option list, the disabled handling, the selection and
the page data are unchanged. These are presentation fixes only; the backend contract
from §169 still stands.


---

# Round 34 — search, invoice registers, the invoice form, uploads and previews

This round takes the owner's list for registers, invoices, evidence and illustrative
entries. Some items are complete, some are deliberately partial; both are recorded.

## 174. Page search stopped after one character

Every register search used to re-render the whole page on each `input` event, then
find the replacement field and restore focus and caret. The field the user was typing
into was therefore destroyed on every keystroke, and typing depended on that manual
restore winning a race. In practice typing stopped after the first character on the
owner's machine.

The fix removes the race instead of tuning it: the value is stored on every keystroke,
but the re-render is **debounced by 150 ms**. While the user is typing the field is
never replaced, so focus and caret never move; after the pause the page renders and the
caret is restored in the next animation frame. Applied to the shared register binder
(cash, parties, payments, invoices, items, taxes, settings registers), the journal
register, both reconciliation registers and the general ledger. The GL search, which
previously only filtered on submit, is now live with the same behaviour.

## 175. Invoice registers use the common register UI

Both Sales and Purchases, and their **Returns** tabs, now follow the ledger pattern:

- Top bar: search, **From/To**, reset (plus New return on the Returns tab).
- Every column has the shared menu: sort toggle, value search, select all/clear,
  checkbox values and **Apply**.
- The sales/bill columns are date, number, customer/supplier, project, due, net, tax,
  gross, returned, paid, balance and state; the returns columns are date, return,
  original, party, net, tax, gross and reason.
- Clicking a document row opens it. The row menu still offers Open and Return.
- Returns and main registers keep separate filter and sort state.

## 176. The invoice and bill form

- **One description box**, not narration and notes. The separate per-line description
  is gone; the line is identified by its item.
- **Location** is on the document; the owner's point that payments do not need a
  location is respected, and no location was added there.
- Rows are, in order: **Item → Account → Project → Qty → Unit price → Total → Tax % →
  Total after tax**, with Remove. Choosing an item fills its income (sales) or expense
  (purchase) account and its tax rate from the item's tax rule; both stay editable.
- One row is present by default and **Add item row** appends more. Totals sit under
  the columns: net total, sales tax total, invoice total.
- **Gross receivable/payable**, then the withholding section, then the net
  receivable/payable after withholding.
- Withholding rows: type (for sales, advance tax withheld by the customer or sales tax
  withheld; for purchases, income tax or sales tax), rate (common rates or **Custom
  amount**), basis (before sales tax, after sales tax, sales tax only) and the
  calculated amount. **Add withholding row** appends.
- **Record payment** rows use bank transfer or cash, a matching sub-account, an amount,
  and show **total received** and **difference from the net due**; rows can be added
  and removed. One row exists by default.

## 177. What withholding does to the control account

- Sales: the customer's advance tax reduces what we receive. The control debit (1100)
  becomes **gross − withholding**; the withheld part is debited to the advance tax
  account (1400), which is our asset.
- Purchases: withholding is deducted from the supplier. The control credit (2100)
  becomes **gross − withholding**; the withheld part is credited to withholding payable
  (2150), which we owe to the authority.
- The **net due after withholding is the amount the receivable/payable control
  carries**. Session invoices now store `netDue`; the register's balance and the open
  documents offered in payments use it. A receipt therefore settles the control
  amount, not the invoice gross.
- Sales tax stays in output tax (2200) and input tax in (1300); the invoice preview
  shows it separately.

## 178. Default tax accounts and item tax defaults

Taxes gained a **Default accounts** tab: output sales tax, input tax, withholding
payable and advance tax deducted. The illustrative entries use these accounts, so
changing a default changes the preview. The item form already carried the income head,
expense head and sales/purchase tax defaults; the invoice row now reads them when an
item is chosen. Item-group level tax scope is not built — rules are selected per item
today.

## 179. Supporting documents on forms

A shared evidence area now sits on the invoice/bill, payment/receipt, party and cash
sub-account forms (and remains on the journal):

- drop files on the area, click it to choose, or press **Ctrl+V** while the form has
  focus;
- multiple files, any type; PDF, image, spreadsheet, CSV, video are named as examples;
- each file shows its name and size with Remove.

This build records **names and sizes only**; bytes are not persisted. A real
implementation must store the bytes, hash them, scan them, and keep an immutable link
to the document and user (§169's backend note applies).

## 180. Opening payment and invoice records

- Payment and receipt register rows open a record view: party, date, amount, method,
  the allocation rows (document, method, account, amount), notes and state. Session
  records can be **cancelled** (stay in the register with a badge) or **deleted**;
  fixture documents are read-only.
- Invoice and bill register rows open the form (session drafts editable, fixture
  documents read-only with Return available). This matches the journal register.

## 181. Illustrative entry is part of the form

Where an action touches the ledger, the form ends with a balanced preview listing
**account number and name, party/sub-account and debit/credit**: journal (already
present), payment/receipt, sales invoice and purchase bill, party opening balance and
cash sub-account opening balance. A receipt debits the cash/bank control with the
sub-account as its party and credits the receivable; a payment does the reverse.
Totals must balance; the note says it is illustrative and posts nothing in this build.

## 182. Still open in this area

- Invoice numbering remains the `SI-2026-…` / `PI-2026-…` series; only receipts and
  payments use `RCPT-` / `PAY-` month-year numbers.
- Posted fixture documents are read-only. Editing a saved session invoice keeps its
  number; cancelling/deleting an invoice is not built (returns are the reduction path).
- Tax rules cannot yet be scoped to an item group; the rule is chosen per item.
- Evidence bytes, hashing, scanning and retention are backend work; only names and
  sizes are kept here.
- Withholding rows use the default tax accounts; per-row account override is not built.
- Multi-currency invoices, per-line discounts and per-line tax overrides remain open.
- The evidence area is on the journal, invoice/bill, payment/receipt, party and cash
  forms. Item, tax-rule, return and settings forms do not have it yet; adding it there
  is the same component with a different key.


---

# Round 35 — the tax pages were built but not linked

Owner question: “where is the tax module?” The pages existed at
`#module=accounting&tab=taxes` but the Accounting page map never listed **Taxes**, so
the rail, the page headings and the generated documentation did not show it. The
module was reachable only by typing the hash.

## 183. Taxes is now an Accounting page

`pages-map.js` gained the Taxes entry with the six tabs that already existed: Rules,
Registers, Withholding, Advance tax, Reconciliation and Default accounts. The rules
tab is the register and form; the Default accounts tab holds output tax, input tax,
withholding payable and advance tax. The rail now shows Accounting → Taxes in order
between Items and Sales invoices.

This also means the earlier round 34 tax-defaults work is discoverable rather than
hidden.

## 184. Two visual fixes found in the review

- **Invoice and bill registers** put balance and state off-screen. The table is now a
  fixed 13-column layout with compact padding and a slightly smaller type size;
  party, project and number ellipsis with a title. Every column, including Balance and
  State, is visible at the normal workspace width.
- **Item rows** on the invoice form gave item and account too little room while
  project had too much. Item and account are now 19% each, project 13%, with the
  numeric columns adjusted to match. “4000 · Service revenue” no longer truncates.

A register whose only filter is search (taxes, heads, projects, locations, and similar
settings registers) no longer stretches that field across the whole page; it is capped
at 520px. The invoice form was checked at 1280px as well; item/account/project widths
were rebalanced so “4000 · Service revenue” and “No project” read in full, and the
receivable badge now updates as amounts are typed instead of waiting for a re-render.

## 186. No empty preview tables

A form with no ledger effect (for example a party or cash form with a zero opening
balance, or a payment with no allocation rows) now shows “No ledger effect from this
form as filled.” instead of a table of zeros. This was visible as a stray “Balanced
illustration 0.00 / 0.00” block on the cash and party forms.

## 185. Still open in this area

- Taxes remains under **Accounting** (where the owner asked for the rules and default
  accounts), not as a separate rail module. The Tax catalogue module remains a later
  market-MVP page and is not the rules register.
- The rules page has no per-item-group scope yet; it is per rule with a scope field.
- The reconciliation tab is a workpaper, not automatic matching.


---

# Round 36 — tax accounts, withholding by party, row layout, payment vouchers

Owner review of the sales invoice form. The form's logic was accepted; this round
fixes the accounts, the row layout and the documents it creates.

## 187. Sales tax and withholding have separate default accounts

The Default accounts tab now holds five accounts: **output sales tax**, **input tax**,
**income tax withholding payable**, **sales tax withheld** and **advance tax deducted
by customer**. The illustrative entry picks by withholding type:

- sales invoice, advance tax withheld → advance tax receivable (our asset);
- sales invoice, sales tax withheld → sales tax withheld;
- purchase bill, income tax withholding → withholding tax payable;
- purchase bill, sales tax withheld → sales tax withheld.

A new liability account **2210 Sales tax withheld** exists in the chart for this.
A withholding row no longer collapses into one amount: each type posts to its own
account in the preview, so two withholding rows with different types show two lines.
Lines that land on the same account and party are aggregated, so a sales-tax override
that equals the sales-tax-withheld account does not print twice.

## 188. Tax account on the document

The **Sales tax total** row now carries an account selector. It defaults to output tax
(sales) or input tax (purchase) but can be overridden on the document. Only accounts
whose **subtype is `tax`** are offered. Accounts gained a subtype field in the chart
form (ordinary, tax, control, bank, cash), and the chart marks 1300, 2200, 2210, 1400
and 2150 as tax accounts. The chosen account is stored on the invoice and used by the
illustrative entry.

## 189. Withholding defaults from tax rules

Tax rules already had a scope of everything / item group / item; the scope now has a
**Scope target** (group or item). When an item is chosen on an invoice:

- its income or expense account and sales/purchase tax rate are filled from the item;
- a matching **advance tax** rule (sales) or **withholding** rule (purchase) fills the
  withholding rate and basis when the row has no rate yet.

The user can always override the rate, basis or amount; a row that already has a rate
is never replaced. Item-group matching uses the item's group name or group code.

## 190. Withholding row layout and custom amount

The rate list starts with **Custom amount**, then **Choose rate**, then the common
rates. The placeholder is explicitly selected while the row has no rate, so an
untouched row does not silently become “Custom”; the default rule can fill 0.5% or
4.5% as intended. Choosing Custom shows an
amount box directly under the rate in the same cell. Withholding, payment and item
tables were rebalanced to fixed percentage widths so nothing overflows: item 16/19/14/
6/9/9/6/13/8, withholding 24/30/20/14/12, payment 22/48/18/12.

## 191. Withholding by party register

Taxes has a new **Party withholding** tab. It lists each party, the type (advance tax
withheld by customer, sales tax withheld, or withholding deducted), the amount and a
Filed / Not filed state with a toggle. The amount comes from the fixture ledger lines
on the advance, withholding and sales-tax-withheld accounts plus session invoices with
withholding rows. Marking **Filed** is a reconciliation note for this session; it does
not submit anything to an authority. It is how the owner checks a party's certificate
against the withheld amount we claim.

## 192. The invoice payment is a separate voucher

Recording payment with an invoice now says so explicitly: the form shows the receipt
or payment number that will be created (`RCPT-MM-YYYY-nnnn` / `PAY-MM-YYYY-nnnn`) and
states that it is a separate document. The Payment / Receipts register already stores
it as such (its own number, allocations, method and account); the record view now has
a **Print voucher** button and each allocation links back to its invoice or bill. The
invoice remains its own document with its own number and can be printed separately.
This is a session build: printing uses the browser, and no PDF/template engine is
connected.

## 193. Still open in this area

- The tax-rule scope target is stored and matched, but there is no item-group screen
  that lists all rules for a group yet.
- Withholding rows use the default accounts; per-row account override is not built.
- “Filed” is a manual note with no attachment or authority reference.
- Sales tax withholding on a purchase uses the same sales-tax-withheld account; a
  separate purchase-side account may be added when the tax module is completed.
- Payment voucher printing has no branded template; it prints the record page.


---

# Round 37 — line discounts and the tax base they use

## 194. Discount on every item line

The item table has a **Discount** column between unit price and total:

- No discount, 5%, 10%, 15%, 20%, **Custom %** or **Custom amount**.
- Custom % and Custom amount show a value box in the same cell.
- A custom amount is capped at the line's original value.
- Line calculation is: original = qty × price; discount; net = original − discount;
  tax = rate applied to the tax base; total after tax = net + tax.
- The totals under the columns now read **Original total · Discount total · Net total ·
  Sales tax total · Invoice total**.

The illustrative entry posts the line's revenue at its **net after discount**, so a
discount reduces revenue (and the receivable) rather than being posted as a separate
expense.

## 195. Tax on the discounted amount, or on the original

Taxes → **Calculation** holds the owner's setting:

- **Tax the discounted amount** (default): tax = rate × (qty × price − discount).
- **Tax the original amount**: tax = rate × (qty × price), even though the customer
  pays the discounted net plus that tax. This is for authorities that require tax on
  the list price.

The setting is document-wide and cannot be changed on an invoice or bill; it applies
to every sales invoice and purchase bill. It is held in the tax module because it is a
tax policy, not a per-document choice.

Example verified: qty 1 at 100.00 with a 10% line discount.

- Tax after discount: original 100.00, discount −10.00, net 90.00, tax 9.00, invoice
  total 99.00, advance tax 0.45, net receivable 98.55.
- Tax on the original: net 90.00 but tax 10.00, invoice total 100.00.

The illustrative entry always balances: control = net + tax − withholding; revenue =
net; tax accounts receive the tax as calculated.

## 196. Backend contract for this setting

This is a policy version, not a display option. A posted document must store or
reference the tax-base policy that was active when it was created, so a later change
to the setting cannot silently alter or re-explain an old invoice. Recalculation,
credit notes and returns must use the original document's policy version.

Discount codes, document-level discounts and rounding rules are not built; the line
discount is a percentage or an amount per line. The setting applies to purchase bills
as well, because the same tax-base question arises for input tax.


---

# Round 38 — the receipt voucher in the preview, complete opened documents

## 197. Recording payment shows both entries

When “Record payment with this document” is set and a payment amount exists, the
invoice form now ends with **two** illustrative entries:

1. the invoice or bill entry (revenue/expense, tax, receivable/payable and
   withholding), and
2. the **receipt or payment voucher** entry — bank or cash debit, receivable/payable
   credit, with the voucher number it will create.

If the money received is more than the net due, the preview says that the excess is
kept as an advance and is not part of that entry. If it is less, the difference is
shown in the payment section. The two documents remain separate: the invoice keeps
its number, the voucher gets `RCPT-`/`PAY-`.

## 198. Opened documents show the whole document

The owner reported that some transactions opened to an incomplete form. The cause was
that the fixture documents carried only register totals, so the editor deliberately
showed a summary. That is now fixed at the source and in the view:

- Fixture invoices and bills derive their line rows from the posted ledger: revenue or
  expense lines become item rows (qty 1, that account's amount, the effective tax
  rate), the tax control line becomes the tax account, and advance/withholding lines
  become withholding rows.
- A posted invoice now opens as a **complete read-only document**: party, date, due,
  location, description, item table, totals, withholding table and the balanced
  illustrative entry. It is still not editable; Return remains the reduction path.
- Fixture payments derive their allocation from the voucher's `againstVoucher`, so the
  record view shows the document, method, cash/bank account and amount instead of
  “no allocation rows”.
- Payment and receipt rows open the record view with allocation links and the Print
  voucher button.

The item column on a posted fixture shows “—” because the fixture stores accounts, not
item codes. Session invoices keep their items and open with the full editable form.

## 199. Still open

- A posted fixture cannot be edited (by design); only returns reduce it.
- The payment record is a read-only voucher, not an editable form; editing a saved
  session payment is not built.
- Item and tax-rule forms were already complete when opened; no change was needed
  there.


---

# Round 39 — item statistics, separate modules, advances, returns and stock

## 200. Item-wise statistics are stored, not reconstructed

Invoice and bill lines keep the item code with quantity, price, discount, tax rate and
the calculated net/tax/gross. That is enough for both inventory and non-inventory
items. The database contract is a document-line row with `item_id`, `quantity`,
`unit_price`, `discount`, `tax_rule_version`, `net`, `tax`, `gross`; reports aggregate
those rows, never re-price from today's item master. Item cost/valuation columns are
added when inventory posting is connected.

## 201. Reports is a separate module

`Reports` is now a top-level module with pages, not tabs inside Accounting:
Revenue, Ageing, Trial balance, Profit or loss, Financial position, Cash flow and
Equity. The Accounting rail no longer carries Reports. Each page renders one report
panel; the report builder/library remains a later planned page.

The new **Revenue** page has a dashboard (net revenue, sales tax, gross, customers,
items sold, top customer, top item) and two register tabs:

- **By customer** — invoices, net, tax, gross, paid, balance and share.
- **By item** — item, name, quantity, net, tax, gross, distinct customers and invoices.

Customer figures include fixture invoices; item figures start empty because fixture
invoices store accounts, not item codes, and fill as item-based invoices are saved.
Inventory and non-inventory items are treated the same in the statistics.

## 202. Taxes is a separate module

`Taxes` is a top-level module with standalone pages — Rules, Registers, Withholding,
Advance tax, Reconciliation, Party withholding, Default accounts and Calculation. The
tab bar is gone from the module; each page shows only its own panel. Tax-rule editing
returns to Tax rules. Accounting no longer carries Taxes.

## 203. Purchase bills, not purchase invoices

The Accounting page, register heading and tab call the purchase document **Purchase
bills**; the form heading stays **Purchase bill**. The purchase module keeps its own
catalogue name.

## 204. Advances

Accounting has an **Advances** page with two tabs, exactly as the owner asked:

- **Balances** — one row per party and direction (received from a customer, paid to a
  supplier) with the number of advances, total, applied and remaining balance.
- **Transactions** — every advance voucher and every application to an invoice in one
  date-ordered register: date, reference, party, type, amount, document and state.

The page has two forms:

- **New advance** records a separate `ADV-YYYY-nnnn` voucher with party, direction,
  date, amount, method, cash/bank sub-account and notes.
- **Apply to invoice** is its own page: choose the party, the open advance (showing its
  available balance), one of that party's open documents (showing its outstanding) and
  the amount to apply. The advance balance and document balance both reduce.

Applications are kept in `ADVANCE_APPLIED`; `paidFor` and `openItems` include them, so
invoice balances fall and the advance's unapplied amount falls together.

This build does not post the advance or its application to the ledger; the records are
session documents. The backend must create the cash/party entry and the application
atomically, with the advance as a distinct voucher.

## 205. Sales and purchase returns

The return form now loads the selected document completely: party, invoice number,
invoice total and already-returned amount, then one row per original line with item,
account, quantity sold, returned quantity, unit price (net of the original discount),
tax rate, net, tax and total. Rows can be added or removed. The return totals become
the return voucher; the original document stays posted and its balance falls by the
return total. The pending-balance figure is no longer the focus of the form.

The refund/credit belongs to the party's own control account (receivable for a
customer, payable for a supplier), not a separate refund account; a fully paid
invoice therefore produces a credit balance for that party. This build records the
return and reduces the invoice balance but does not post the party-ledger movement or
an inventory return movement; those are backend work. The line accounts are carried
on the return record for that purpose.

## 206. Inventory section on invoices and bills

When an invoice or bill contains tracked items, the form shows an **Inventory**
section: update stock yes/no and the warehouse. Saving with “Yes” records a separate
goods issue (sales) or goods receipt (purchase) movement voucher in `STOCK_MOVES`,
linked to the document, for the tracked item lines. This is session data; the
inventory register/valuation is not updated yet. Service and non-inventory lines never
create a movement.

## 207. One items page

The Inventory module is renamed **Items** in the rail and heading. Its Items page uses
the same item master and item form as sales invoices, covering inventory goods,
non-inventory goods and services with unit, income/expense heads, tax defaults and the
tracked flag. The separate Accounting → Items page is removed from navigation; the
route remains for links but is no longer a second register.

## 208. Register columns are not squeezed together

The invoice and purchase-bill registers had been forced into a fixed 13-column layout
to fit everything on screen. On a normal laptop width that made headings and values
collide. The register now uses automatic column widths with a minimum table width of
1280px: date, number, party, project, due, net, tax, gross, returned, paid, balance,
state and the row menu each keep their natural width, with 14px cell padding. If the
window is narrower the table scrolls inside its own panel using the existing top
scroll track, rather than compressing the columns. Party, project and number ellipsis
with a tooltip when long.

## 209. Applying an advance from the invoice or bill

The invoice and bill forms have an **Apply advances** section after the payment rows
when the chosen party has an open advance in the matching direction:

- one row per advance: the advance voucher with its available balance, and the amount
  to apply;
- a total applied; rows can be added and removed;
- the illustrative section gets a third entry: for a customer advance, debit 2300
  Customer advances received and credit the receivable; for a supplier advance, debit
  the payable and credit 1250 Supplier advances paid. It is a separate entry because
  no new cash moves.

On save the advance's applied amount and the invoice's paid balance move together.
Payments plus advances cannot exceed the net due. Editing a saved session invoice
reverses its previous applications before applying the new rows. If the party has no
open advance the section says so and points to Accounting → Advances.

The chart gained **2300 Customer advances received** (liability) and **1250 Supplier
advances paid** (asset), both subtype `advance`.

## 210. Still open

- Inventory movement records are not written into the inventory ledger or valuation.
- Returns do not yet post party-ledger credits or stock returns.
- Advances are session vouchers and applications; no ledger posting.
- Item-wise revenue starts with item-based session documents; fixture invoices have
  no item codes.
- The report library/builder and scheduled exports remain planned.


---

# Round 40 — inventory cost effect and default item accounts

## 210. Default item accounts by rule

Items → **Default accounts** is a rule register instead of item-by-item settings:

| Default account for | Item group | Account |
|---|---|---|
| Inventory asset / Cost of sales / Sales income / Purchase expense | All items or one group | any account |

A group-specific rule wins over the all-items rule. The rules fill item lines and the
inventory/cost-of-sales entries. The item form can still name its own income or expense
head. Four rules exist by default: 1200 Inventory, 5100 Cost of sales, 4000 Service
revenue and 5000 Operating expenses. The chart gained **5100 Cost of sales**.

## 211. Inventory now has a cost effect

- A sales invoice with tracked lines and “Update stock = Yes” shows a separate
  **Illustrative inventory issue**: debit Cost of sales and credit Inventory at cost.
  This is the cost side of the sale; the invoice line still carries the revenue.
- A purchase bill with tracked lines posts the line to the **Inventory** account from
  the default rules (the bill itself is the goods receipt). Non-tracked lines keep the
  expense rule. The stock receipt voucher is still recorded on save.
- Unit cost comes from the item's purchase cost when present; otherwise the line price
  is used as a stand-in. That fallback is a demo convenience, not a valuation policy.

The document still stores the stock movement (`STOCK_MOVES`) and the accounts used.

## 212. Still open

- The inventory ledger and valuation are not updated; the entry is illustrative and
  the stock voucher is session data.
- Unit cost must come from the valuation method (FIFO/weighted average) in the
  backend; using the line price is not acceptable for production.
- Purchase receipt clearing (goods received not invoiced) is not modelled; tracked
  bill lines go straight to inventory.
- Item group rules match the item's group name; a group screen that lists all rules is
  still to be added.


---

# Round 41 — advance outstanding, advance entries and application documents

## 213. The invoice shows what is left after advances

The document summary now reads Gross, Withholding, Net receivable/payable, **Advances
applied** and **Balance after advances**. The payment section's difference line uses
the same figure: net due − payments − advances, never below zero. Typing an advance
amount updates the advance total, the balance and the difference immediately.

## 214. Advance forms have illustrative entries

- **New advance**: money received debits the cash/bank control with the sub-account as
  party and credits 2300 Customer advances received; money paid debits 1250 Supplier
  advances paid and credits cash/bank. The preview updates as the party, direction,
  account and amount are filled.
- **Apply to invoice**: a customer advance application debits 2300 and credits the
  receivable (1100); a supplier one debits the payable (2100) and credits 1250. The
  preview updates with the chosen advance and amount.

## 215. Every application is a document

Each application gets an `ADVA-2026-nnnn` reference, party, advance reference,
document, date and amount. The Advances → Transactions tab lists both the advance
vouchers (`ADV-…`) and the application documents (`ADVA-…`), with the applied amount
and the document. Applications from the invoice form and from the Advances page use
the same series.

## 216. Only the party's documents are offered

The Apply form resolves the party from the selected advance, lists only advances for
that party, and lists only that party's open documents (invoices for a customer
advance, bills for a supplier advance). Changing the party rebuilds both lists. The
save path re-checks that the document belongs to the advance's party and that the
amount is within both balances.

## 217. Demo advances and tab switching

The Advances page ships with three sample advances so both tabs have data:

- `ADV-2026-0001` Atlas Studio, received 25,000, 5,000 applied to DEMO-SI-291 by
  application `ADVA-2026-0001`;
- `ADV-2026-0002` Willow Supplies, paid 10,000;
- `ADV-2026-0003` Sapphire Retail, received 4,000 at the counter.

Balances shows 20,000 / 4,000 / 10,000 remaining; Transactions shows the three
vouchers and the application in date order. Tab buttons are explicit `type="button"`
and carry `data-adv-tab`; clicking either tab re-renders the page with that tab active.
Verified in the browser with a click, not only by URL.

## 218. Rows open the advance transaction record

The registers were not clickable; that is what "cannot open a transaction" meant.

- **Balances** rows are links: clicking a party switches to Transactions filtered to
  that party, with a “Party · name ×” chip to clear the filter.
- **Transactions** rows open a read-only record for the voucher:
  - `ADV-…`: party, date, amount, applied, unapplied, method, account, notes and every
    `ADVA-…` application against a document;
  - `ADVA-…`: the application itself with the advance, date, amount and a link to the
    invoice or bill it settled.
- The record has **Apply to invoice** when the advance still has a balance, **Print**
  and **Close**. The document link opens the invoice or bill.

Verified by clicking a balance row (switches to Transactions) and a transaction row
(navigates to `ADVA-2026-0001`).

## 219. Still open

- The application is a session document; it is not posted to the ledger separately.
  The backend must post Dr customer advances / Cr receivable (or Dr payable / Cr
  supplier advances) with the application as its source document.
- Applying an advance does not create a cash movement by design.


---

# Round 42 — inventory receipt on bills, advance account filtering, document menu

## 220. Purchase bills show the inventory receipt

A tracked purchase bill now has a separate **Illustrative inventory receipt**:

- Debit **Inventory** (rule account) with the line amount **after discount and before
  sales tax**;
- Credit **2400 Goods received clearing**.

The bill line itself debits the clearing account (2400), so the clearing nets out when
the goods are received. The clearing account was added to the chart and to the default
item account rules as an event. The purchase account selector now offers the inventory
and clearing accounts alongside expenses, so a tracked line can carry 2400.

Sales keeps the cost entry (Cost of sales against Inventory at cost).

## 221. Advances: account list follows the method

The New advance form filtered nothing: choosing Cash still listed bank sub-accounts.
The account list is now rebuilt on method change — Cash lists only cash sub-accounts,
Bank transfer lists only bank sub-accounts — and the default list is bank-only.

## 222. Invoice/bill document menu

Sales invoices and purchase bills now have the three-dot menu that the journal had:

- **Return** — opens the return form for that document;
- **Duplicate** — copies the document into a new draft and opens it;
- **Cancel document** and **Delete document** — for session documents; cancel keeps it
  in the register with a cancelled state, delete removes it;
- **Print** — browser print.

Posted fixture documents show Return, Duplicate and Print; they cannot be cancelled or
deleted. Session documents show the full set.


---

# Round 43 — duplicate inventory preview removed

## 223. One preview per entry

A patch had inserted the inventory and advance previews twice in the invoice and bill
form, and had also placed them inside the payment form's settlement section where
`stockEntry` does not exist. The payment section is restored to the document table and
its own notes; the invoice/bill form now renders exactly one invoice entry, one
payment voucher (when recording payment), one inventory issue/receipt (when stock is
updated) and one advance application (when advances are applied). Verified by counting
the rendered previews and loading both the payment and invoice forms.


---

# Round 44 — sales return entries and exact invoice values

## 224. Returns show their ledger effect

The return form now ends with a balanced illustrative entry:

- **Sales return**: debit Sales returns (4100) and output tax, credit the customer
  receivable for the gross return. For tracked items a second entry reverses cost of
  sales: debit Inventory, credit Cost of sales.
- **Purchase return**: debit the supplier payable; credit input tax; credit Purchase
  returns (5200) for non-tracked lines and Inventory for tracked lines at their net
  amount.

Two accounts were added: **4100 Sales returns** and **5200 Purchase returns**. The tax
account follows the original document's tax account when present, otherwise the tax
defaults.

## 225. The price is taken from the invoice

The unit price on a return line is no longer an editable box. It is the invoice's unit
net after discount, shown as text, and the net/tax/total are calculated from the
returned quantity. Only a manually added line (for something not on the original)
shows a price input.

This keeps the return tied to the original document, while still allowing a partial
quantity or a free line.


---

# Round 45 — less crowded documents, payment and stock as menu actions

## 226. Payment and stock left the invoice/bill form

The embedded Record payment and Inventory sections were making the document form too
long. Both are now actions in the three-dot menu:

- **Create payment / receipt** — opens the payment/receipt form with the party, date,
  notes and the document's outstanding already filled, and one allocation row for this
  invoice or bill. The user chooses the method, sub-account and amount.
- **Record inventory** — opens a separate goods issue (sales) or goods receipt
  (purchase) form pre-filled with the tracked items, exact quantities, warehouse and
  value. Saving records a stock voucher linked to the document and shows the
  illustrative inventory entry (cost of sales against inventory for a sale; inventory
  against goods received clearing for a purchase).

The document is saved first; the menu actions are available on the saved document.

## 227. Return quantities reach the inventory movement

Saving a return now records a stock movement for its tracked returned lines, for the
exact returned quantity and net value: a receipt back into stock for a sales return, an
issue back to the supplier for a purchase return. When the inventory ledger is
connected it must apply these quantities to the item/warehouse balance and valuation;
the stock voucher is the source, not the invoice.

## 228. Still open

- A saved return has no three-dot menu yet; its refund/payment action is not built.
  The return itself records the stock movement automatically.
- Stock vouchers are session records; the inventory ledger, valuation and quantity
  balances are not updated yet.
- The menu actions appear on saved session documents; posted fixture documents show
  Return/Duplicate/Print only.


---

# Round 46 — logic recheck and fixes found

## 229. Full render/bind sweep

Every Accounting view (dashboard, ledger, journals, parties, cash, payments,
advances, sales invoices, purchase bills, items, taxes, reports, approvals, opening,
recurring, setup, close, receivables, payables, ageing), every editor (journal, cash,
party, item, tax rule, payment, payment record, advance new/apply/record, sales new/
posted/return/stock, purchase new/return/stock) and every tax and report page renders
and binds without an error. Verified by a scripted sweep.

## 230. Fixes from the functional checks

- **Payment and inventory menu actions were shown on new documents** where there is
  nothing to act on. They are now limited to a saved document. Print remains.
- **The menu did nothing on posted fixture documents** because bindings sat behind the
  editable form, which does not exist for a read-only document. Return, Duplicate,
  Create payment/receipt, Record inventory and Print are now bound for the read-only
  document too. Verified by clicking both actions on DEMO-SI-291 and receiving the
  expected navigation objects.
- **Return save rejected every line** after the price became read-only: the unit price
  was stored on the cell but the capture looked on the row, so it sent 0. The capture
  now reads the price cell. A full return of DEMO-SI-291 saves and appears as
  `SR-2026-301`.
- Tax on the original amount was verified: a 100.00 line with a 10% discount and “tax
  the original amount” produces 10.00 tax, not 9.00.
- Advance account filtering was verified: Cash lists only the two cash sub-accounts;
  applying 1,000 from ADV-2026-0001 to DEMO-SI-124 works and shows only Atlas Studio's
  eight open documents.
- A full return of an invoice that already had 5,000 applied leaves the party/invoice
  balance at −5,000, i.e. a credit for the customer. That is the intended receivable
  behaviour, not an error; the register should present it as a credit.

## 231. Still open

- The return form has no refund/payment menu action yet.
- The stock editor was added but not exercised with a tracked session document in the
  sweep; its save path is the same STOCK_MOVES record used by the old inline section.


---

# Round 47 — item row widths and payment action check

## 232. Balanced item row

The invoice/bill item row had one very wide account and very narrow quantity/tax
boxes. The ten columns are now 13 / 19 / 12 / 7 / 8 / 13 / 7 / 6 / 9 / 6 percent
(item, account, project, qty, price, discount, total, tax %, after tax, remove). At the
normal workspace width the item, account, project and discount labels read in full and
the numeric boxes are comfortable. If the window is narrower the table still scrolls.

## 233. Create payment / receipt verified

The action was checked through the real binding: on a posted invoice it prepares the
payment form with the invoice document, party, date and the remaining balance
(DEMO-SI-291 → Falcon Chemicals, 32,135.33), then navigates to Payment / Receipts. A
toast now confirms “Payment form prepared from …”. The action is hidden on unsaved
documents and bound for both editable and read-only documents.


---

# Round 48 — split payments across accounts and methods

## 234. Two banks are two lines in the preview

`paymentEntryLines` grouped cash/bank by the control account only, so two different
banks that share 1010 collapsed into one debit line. It now groups by control **and**
sub-account, so each bank/cash sub-account is its own line with its own party name.

## 235. One invoice can be paid in more than one way

The document list no longer disables an invoice that is already used in another row.
Selecting the same invoice again fills the **remaining** outstanding after the amounts
already allocated in the other rows. Saving validates the sum per document against its
outstanding, not each row separately. A receipt can therefore be 50 by one bank and 50
by another against the same invoice.

The payment document now shows **Split across methods** when several rows settle one
document, and the `against` column lists each document once rather than repeating it.


---

# Round 49 — full-width workspace and permanent table scroll

## 236. The empty right side

The workspace was capped at 1540px and centred, which left a large empty band on wide
screens. It now uses the full width beside the rail; padding stays 40px, so content
still has breathing room. The dashboard, registers and forms use the available width.

## 237. Every wide data-entry table scrolls

Form tables get a horizontal track above them whenever their content is wider than the
panel, not only the registers. The existing scroll-track binder now runs over every
`.table-scroll`; it creates the track only when the table actually overflows (registers
keep their permanent track). Item, withholding, payment, return and payment-line tables
have sensible minimum widths — 900, 700, 600, 900 and 720px — so at narrow windows they
scroll with full columns instead of squeezing the boxes.

Verified at 1024px: the invoice item table shows the scroll track and keeps its column
widths; at 1600px the workspace reaches the right edge.


---

# Round 50 — one Return action, menus close

## 238. Return lives only in the three-dot menu

The separate Return button in the invoice/bill header duplicated the menu action. It is
removed; Return, Duplicate, Create payment/receipt, Record inventory and Print are all
in the one menu.

## 239. The menu closes

A document-level click now closes any open `details.form-menu` when the click is
outside it, and also after choosing an item inside it. Verified: opening the menu on
DEMO-SI-291 and clicking the page closes it; the standalone Return button no longer
exists.


---

# Round 51 — chart of accounts architecture concluded

Full contract: `docs/design/CHART-OF-ACCOUNTS-DESIGN.md`. No code changed in this round.

## 240. Six-digit codes

`D GG AAA`: class (1–5) + two-digit group (01–99) + three-digit account (001–999).
99 groups per class, 999 accounts per group. Group and account numbers are allocated in
sequence in Settings and never reused; codes are immutable after posting. The demo
four-digit chart is replaced outright.

## 241. Control accounts are only for reconciliation

Controls cover: cash, bank, trade receivables, trade payables, advance tax receivable,
supplier advances, customer advances, inventory, fixed-asset cost and accumulated
depreciation per class, input tax per authority, output tax per authority, sales tax
withheld per authority, income tax withholding payable, and goods received clearing.

**No control for sales.** Sales is income; AR controls the party balance, and
item/customer statistics come from invoice lines. A sales control per item or customer
would duplicate AR and make reconciliation ambiguous.

**One AR and one AP control for now** (102001/201001). “Segment” means an optional
second AR/AP control for parties that must reconcile separately — domestic/foreign,
group companies, a separate business line. Each party belongs to exactly one AR control;
segments are dimensions unless separate reporting demands a control. Not needed yet.

## 242. Tax authorities (refined by §247)

Output tax, input tax and sales tax withheld can belong to different authorities
(national, provincial, local). Each authority gets its own control account per tax type,
and a tax rule points to it. Income tax withholding is one payable control per legal
entity, because one entity pays one income-tax authority. Output/input tax lines may be
party-less (the document carries the party); sales-tax withheld and advance-tax lines
require the party.

## 243. Fixed assets

The asset register is the subledger. Per asset: acquisition cost and document, capital
additions, depreciation method/life/residual, depreciation expense and accumulated
depreciation, revaluation/impairment events, project/location assignment with
depreciation allocation percentages and effective dates, transfer history and disposal.
Postings: acquisition/addition Dr cost; depreciation Dr expense split by project and Cr
accumulated; revaluation to revaluation surplus; impairment to expense/accumulated;
transfer changes future split; disposal clears cost/accumulated and recognises
gain/loss. Class-level cost and accumulated accounts provide the GL while the register
tracks each asset.

## 244. Statistics are database facts

Cash/bank by sub-account; parties by journal lines tagged party; sales by item/customer
from invoice lines; purchases by supplier/item from bill lines; tax by tax entries with
authority/rule/party/item/period; fixed assets from the register and depreciation lines.
Controls reconcile totals; dimensions produce the statistics. Money is stored in integer
minor units.

## 245. Migration

Demonstration fixtures are remapped from four-digit to six-digit codes using the table
in the design document. No alias table is kept in the demo; selectors, seeds and tests
move to the new codes. Real data, when it exists, will need an explicit mapping and
review before this cutover.

## 246. Open confirmations

The design document lists the five points to confirm: group catalogue names/seeds, one
AR/AP control vs segments, demo tax authorities, fixed-asset classes, and the migration
table. Build starts after those are accepted.


---

# Round 52 — tax controls and authorities concluded

## 247. One tax control per type, authority as a sub-account

The owner's proposal is accepted and is better than one control per authority.
Authorities do not get their own GL account; they are sub-accounts under the tax-type
control, exactly like bank accounts under the bank control.

| Control | Code | Sub-accounts |
|---|---|---|
| Output sales tax | 202001 | output tax authorities/registrations |
| Input tax | 104001 | input tax authorities/registrations |
| Sales tax withheld | 202002 | withholding authorities/registrations |
| Income tax withholding | 202005 | one authority per legal entity |
| Advance tax receivable | 102002 | one authority per legal entity |

The control balance is the sum of its authority sub-accounts. A tax rule points at the
control and the authority. A separate control is used only when a separate legal entity
or currency must reconcile independently. This keeps the chart stable as provinces,
cities or new registrations are added.

## 248. Party tax tracking

Party is a dimension on tax entries, not a control. Each entry stores document, line,
party, authority, rule, direction, base, rate, amount, period, certificate,
filed/paid state and claim state.

This produces:

- **input tax by supplier** — claimed input per supplier/authority/period, compared
  with authority data and the supplier certificate; flags “not reported”, “mismatch”,
  “claim unmatched”, “matched”;
- **output tax by customer** — what the customer may claim and the certificate issued;
- **sales tax withheld** — by customer/supplier, authority and certificate;
- **withholding** — by supplier, authority, certificate and deposit/filed state;
- **advance tax** — by customer, authority, certificate and claimed state.

A supplier that charges input tax without filing output cannot be detected from our
books alone. The system records the claim, evidence and reconciliation status, and
compares against authority filing/payment data when that data is imported. It does not
pretend to know without that data.

## 249. Tax module shape

- **Authorities** register: name, jurisdiction, registration, tax types, filing
  frequency, control account, effective dates.
- **Rules**: tax type, authority, control account, rate, basis, scope, effective dates.
- **Tax entries** created by documents; never entered by hand.
- **Registers**: output, input, withholding, advance — by period, authority, party,
  document.
- **Tax control reconciliation**: control → authority sub-account → tax ledger.
- **Party tax reconciliation**: input claims by supplier, certificates, filed/paid
  state, exceptions.
- **Defaults and Calculation** as already built.

## 250. Open confirmation

The design document now asks for confirmation of the tax control set and the authorities
to seed as demo sub-accounts (for example two sales-tax authorities and one income-tax
authority). No code has changed for this revision yet.


---

# Round 53 — tax module built: six natures, authorities, entries, party reconciliation

## 251. Six tax natures, two advances

Input, output, **advance income tax**, **advance sales tax**, withholding income tax
and withholding sales tax are distinct. Advance income and advance sales have separate
default accounts (102002 and 1024 in the demo chart; 102002/102004 after migration).

## 252. Authorities are sub-accounts

Each tax nature has one control account; authorities are sub-accounts under it. The
Authorities page has six tabs, one per nature, showing registration, filing frequency,
entry count, taxable base and tax balance per authority. No per-authority GL account.

## 253. Rules form

The rule is a form, not a row editor:

- name, **nature** (six), authority, rate, basis, account (tax-subtype accounts),
  effective dates, status;
- **Applies to**: one item group **or** specific items, never both. Choosing one
  disables the other; saving clears the unused selection;
- projects/locations access as before.

## 254. Tax entries and party reconciliation

- **Tax entries** are generated by invoices/bills, filterable by search, dates, nature
  and authority, with base, rate, tax and period; a row opens the document.
- **Party reconciliation** groups entries by party and nature with base, tax and a
  Verified note (the later §279 removes “at risk”; states are Verified/Unverified). No tax
  sub-account is used for parties; party is a dimension
  on tax entries.

## 255. Module pages

Tax module pages are now Rules, Authorities, Tax entries, Party reconciliation, Default
accounts and Calculation. Defaults cover all six natures. The old Registers,
Withholding, Advance and Reconciliation tabs are removed from the navigation.

Verified: all six tax pages render and bind; a rule with nature output, SRB authority,
5% and group Services saves; a tax-entry row opens DEMO-SI-291; party status toggles
from Unverified to Verified.


---

# Round 54 — tax module verification

## 256. Checks run

- Rules, Authorities, Tax entries, Party reconciliation, Default accounts and
  Calculation all render and bind.
- A rule with nature output, SRB authority, 5% and group Services saves.
- The authority must match the selected nature; save rejects a mismatch.
- Applies-to toggles one item group or specific items; the unused control is disabled
  and cleared on save.
- Default accounts save and reopen with the chosen account (output changed to 2210 in
  the check).
- Tax entries filter and a row opens DEMO-SI-291.
- Party reconciliation toggles Unverified → Verified.
- Sales invoice withholding offers advance income and advance sales; the advance sales
  entry reaches the 1024 control in the preview.
- The “New tax rule” action appears only on the Rules page.


---

# Round 55 — accounting groups live in the chart

## 257. Accounting heads are only five

Assets, liabilities, equity, income and expenses are the accounting heads. The
Settings → Accounting → **Accounting heads** tab was a second account register and is
removed. Accounts are created and edited only from Chart of accounts.

## 258. Accounting groups tab

Chart of accounts now has two tabs: **Accounts** and **Accounting groups**.

Groups are seeded for the six-digit chart: Assets 01 Cash and bank, 02 Receivables and
advances, 03 Inventory, 04 Tax assets, 05 Fixed assets, 06 Accumulated depreciation,
07 Other assets; Liabilities 01 Payables, 02 Tax liabilities, 03 Advances, 04 Clearing,
05 Loans; Equity 01 Capital and reserves; Income 01 Sales goods, 02 Services, 03 Other,
04 Sales returns; Expenses 01 Cost of sales, 02 Operating, 03 Payroll, 04 Impairment and
tax, 05 Purchase returns.

The group register shows class, group number, name, description, account count and
state. The group form assigns the next number inside the chosen class; numbers are not
reused. The account form chooses a group from the list and refuses a group whose class
does not match the account head. Existing demo accounts are mapped into these groups by
code so the register is not empty.

The group number becomes the middle segment of the six-digit account code
(`head + group + account`). The full six-digit migration is still the chart rebuild.

## 259. Verification

Chart page renders both tabs; the groups register lists 22 groups; adding “Test group”
from the group form succeeds; group navigation opens the form; the account form shows
the groups dropdown; account save validates the group class.


---

# Round 56 — documentation alignment

## 260. Authoritative current state

- **Accounting heads** are only asset, liability, equity, income and expense. The
  Settings → Accounting → Accounting heads register is removed.
- **Accounting groups** are created in Chart of accounts → Accounting groups, numbered
  per head and tagged to accounts. The group number is the middle segment of the
  planned six-digit code.
- **Chart codes**: six-digit `D GG AAA` is the target. The demo still uses four-digit
  codes; account-code generation and full migration are not done. The chart design
  document marks this.
- **Tax** has six natures: input, output, advance income, advance sales, withholding
  income, withholding sales. Authorities are sub-accounts of the nature control in the
  design; in the demo they are records and authority balances are derived from tax
  entries. Pages: Rules, Authorities, Tax entries, Party reconciliation, Reconciliation,
  Default accounts (with the calculation basis), and prices are tax-exclusive.
- **Party tax reconciliation** uses tax-entry dimensions, no tax sub-account.
- **Reports, Taxes and Items** are top-level modules; Accounting no longer carries
  them.
- **Purchase documents** are Purchase bills; the register and page use that name.
- **Invoices/bills** no longer embed payment or inventory sections: the three-dot menu
  creates the payment/receipt or the goods issue/receipt from saved document data.
  Returns record their own exact stock movement.
- **Register widths** are readable; wide form tables scroll rather than squeeze.
- **Payments** allow split rows against one document and show separate bank lines.

## 261. Supersession notes

- §43 (accounting heads created in Setup) is superseded by §257/§258.
- The five default tax accounts in §178/§204 are superseded by the six natures in
  §251; the module tabs in §183/§202 are superseded by §255.
- The earlier “one control per tax authority” wording in §242 is refined by §247:
  authorities are sub-accounts.
- The embedded payment/inventory sections in §176 are superseded by §226.

## 262. Documents audited

`CHART-OF-ACCOUNTS-DESIGN.md`, `CONTEXT_HANDOFF.md`, `SYSTEM_LOGIC_MAP.md`,
`DECISIONS-2026-11-21.md` and the page map were checked for the above. Implemented
versus target is stated explicitly; no document claims the six-digit chart or real
authority sub-accounts are built.


---

# Round 57 — tax feedback: authorities, filters, reconciliation, calculation

## 263. What tax basis means

*Superseded by §269: the price is always tax-exclusive; this section records the earlier
choice.*

The rule's “Price basis” was inclusive vs exclusive:

- **Tax exclusive** — the rate applies to the line net; tax is added.
- **Tax inclusive** — the price already contains tax; the base is extracted and the tax is
  part of the price.

It is not the discount setting; that policy lives under Default accounts.

## 264. Authority form and multi-nature authorities

Authorities are no longer seeded-only. The register has **New authority** and each row
opens an edit form: name, registration, filing frequency, status and a
checkbox list of the **six tax natures**. One authority can serve all six or only some;
it appears in every tab it is assigned to. A rule authority must handle the rule's
nature.

## 265. Authority filtering and balances

The six authority registers now have search, **balances as at** a date, sorting on
name/registration/frequency/entries/balance, and reset. Balance is the sum of tax
entries up to the date.

## 266. Tax entries

Entries have search, From/To, nature and authority filters, sortable columns, and row
links. A row opens the invoice or bill that created it; a return entry opens the
returns register; a reconciliation adjustment row opens the Reconciliation page with
that entry expanded.

## 267. Party reconciliation and tax adjustments

The party page has search, nature, status, sorting and reset. A new **Reconciliation**
page has the adjustment register and form. Example: party A has 100 input tax against
FBR and 30 is later found invalid — record a **decrease** of 30 for nature input, party
A, authority FBR. The adjustment creates a negative tax entry, reducing both the party
balance and FBR's input-tax balance, without editing the original bill. Input decrease
posts to tax adjustment expense against input tax control; output/withholding/advance
adjust the corresponding control. The authority must handle the selected nature.

## 268. Calculation moved under defaults

The separate Calculation page is removed. The sales-tax basis select (discounted vs
original amount) now sits at the bottom of **Default accounts**, with the six default
accounts. Each account selector offers only tax-subtype accounts of the correct side
(asset for input and advances, liability for output and withholding).

Verified: all six pages render; a reconciliation of 30 records; a new authority with a
selected nature saves.


---

# Round 58 — exclusive prices and tax adjustment postings

## 269. Prices are always tax-exclusive

The line price is net. Tax is added; there is no inclusive-price mode. The rule form no
longer offers a price basis — it states “Tax exclusive” — and the rule register no
longer has a price-basis column. Saving a rule forces `basis: 'exclusive'`; document
and withholding calculations treat the line as net. The only tax-base policy is the
discount setting under Default accounts (tax the discounted or original net).

## 270. How a party tax adjustment posts

*The offset policy here is generalised by §280: the voucher now chooses an explicit
active offset account.*

A tax adjustment is its own voucher, not an edit of the invoice/bill. It carries nature,
party, authority, direction (increase/decrease), amount, reason and an **offset**:

- **Expense/income** (default): the loss or gain goes to Tax adjustment expense/income.
- **Party balance**: the offset is AR for a customer-side adjustment or AP for a
  supplier-side adjustment.

Examples:

| Adjustment | Entry |
|---|---|
| Input 100 → 70, loss borne (supplier default) | Dr Tax adjustment expense 30 · Cr Input tax control 30 |
| Input 100 → 70, recovered from supplier | Dr Trade payables 30 · Cr Input tax control 30 |
| Output 100 → 70, customer credited | Dr Output tax control 30 · Cr Trade receivables 30 |
| Withholding 50 → 20, returned to supplier | Dr Withholding tax payable 30 · Cr Trade payables 30 |
| Advance income 40 → 10, customer owes it | Dr Trade receivables 30 · Cr Advance income tax receivable 30 |

Every line carries the party; the tax control line also carries the authority
sub-account. The party tax balance and the authority balance fall/rise together. AR/AP
moves only with the party offset. The source invoice/bill and its tax entry are never
changed; the adjustment is linked by party, authority and reference.

Accounts added for the P&L side: **Tax adjustment expense** (5300 in the demo) and
**Tax adjustment income** (4200). The six-digit chart maps them later.

## 271. Form and register

*Superseded by §275–276: the form is a separate page and registers use column menus.*

The Reconciliation page has a register showing date, reference, nature, party,
authority, signed amount (− for a decrease, + for an increase), offset and reason, with
an **Entry** control that expands the debit/credit lines. The form has nature, authority,
party, date, direction, **offset** (P&L or party balance), amount and reason, plus a live
illustrative entry. The authority must handle the selected nature; the amount must be
positive; the entry is session data until posting is connected.

## 272. Implementation

Price basis fixed to exclusive in the rule form and removed from the register. The
reconciliation voucher stores the offset and its balanced entry, renders a live preview,
and keeps an expandable entry on the register. Tax entries include adjustments, so
authority and party balances move together; an adjustment row opens the reconciliation.
The P&L accounts 5300 and 4200 exist in the demo chart. This remains a session build;
no ledger write.

Verified: the rule register/form have no price-basis control; the six-page tax module
renders; the authority form lists six natures and saves; an input decrease with party
offset posts Dr Trade payables / Cr Recoverable input tax with FBR on the control line;
the entry balances; the Settings → Accounting tax tab is gone and Control accounts no
longer duplicates tax defaults.


---

# Round 59 — authority defaults, system rules, merged reconciliation, registers

## 273. The authority belongs to the document, not the rule

The rule form no longer asks for an authority. **Default accounts** now holds one control
account and one **default authority per tax nature**. A rule points at its nature, rate
and scope; the control account and authority are applied when the document posts.

Invoices and bills now show a **tax authority** field instead of a sales/purchase tax
account field. It defaults to the authority set for output or input tax and may be
changed on that document. The control account comes from Default accounts. A withholding
row uses the document authority when that authority handles the withholding nature;
otherwise it uses the default authority for that nature. Fixture history keeps the
authority snapshot current at build time, so changing a default does not rewrite old
entries.

## 274. Tax rules are system numbered

Rules are numbered `TAX-0001`, `TAX-0002`, … by the system. The form shows the number
read-only and assigns the next number on save; it is never typed or reused. The name
remains the user's. Seeded rules and item tax references were migrated to the new
numbers.

## 275. Party balances and adjustments are one page

*The page is renamed **Parties** in §279; the two tabs and separate form remain.*

The separate Party reconciliation and Reconciliation top-level pages are merged into one
**Reconciliation** page with two tabs:

- **Party balances** — party/kind balances with status and the verified/unverified action.
- **Reconciliations** — the adjustment register.

The adjustment form is no longer on the register page. **New reconciliation** opens a
separate voucher form page; saving returns to the register with the new entry expanded.
Clicking a register row shows or hides its debit/credit entry.

## 276. Standard register formatting

All tax registers now use the same pattern as the other registers:

- top bar with search, the relevant date range or as-at date, Reset, and New where it
  applies;
- sort on every column through the header;
- a per-column filter menu with a single sort toggle, value search, Select all, Clear,
  checkbox values and **Apply filter**.

Type, status, authority and similar filters live in the column menus, not as extra
selects in the top bar. This applies to Rules, Authorities, Tax entries, Party balances
and Reconciliations.

## 277. Authority routing

Clicking an authority opened the tax-rule form because the app passed only the code to
the tax editor and dropped the form type. The route now passes `form`, the editor picks
the authority form, and the page heading and description match. Editing an authority
opens the authority form; editing a rule opens the rule form.

## 278. Invoice and bill authority

The invoice/bill form's tax-account select is replaced by a tax-authority select. The
selected authority is stored on the document, shown on the illustrative tax line, and
used for its tax entries. Returns carry the original document's authority. The control
account is derived from Default accounts, not typed on the document.

Verified: the authority route opens the authority form; the default page holds six
account/authority pairs; a new rule saves as `TAX-0005`; a column filter reduces the
rules register and Reset restores it; the Reconciliation page has two tabs with no form
on the register; New reconciliation opens the separate form; a saved adjustment returns
to the register with its entry expanded; a new invoice shows the default authority and
has no tax-account field.


---

# Round 60 — explicit offset accounts, six party balances, rule conflicts

## 279. Parties page and six separate party balances

The merged page is named **Parties**, not Reconciliation. It keeps two tabs:

- **Party balances**
- **Reconciliations**

Party balances now has **six nature tabs** — input, output, advance income, advance sales,
withholding income, withholding sales — instead of one mixed list. Each tab shows its own
control account, party rows, entries, base and tax total. The selected nature and control
are stated in the panel and footer. The default tab is output because the demo has
output history.

The verification state is only **Verified** or **Unverified**. There is no “at risk”
state. The badge and the action button are spaced apart.

The balance logic is explicit:

- **Control** = sum of the entries for that nature, i.e. the total of its authority
  sub-accounts.
- **Authority** = sum of the entries for that authority inside the nature.
- **Party** = sum of the entries for that party inside the nature.
- The three views use the same tax entries; the control is the total of both.

## 280. The reconciliation form asks for the offset account

The form no longer asks for a P&L/party policy. It shows the tax side fixed by the
selected nature, party and authority:

```
control account · party · authority
```

and asks for an **offset account**. The picker lists all active accounts with the normal
searchable dropdown. The entry is built from the chosen account:

- the tax control line is debited or credited according to the nature and direction;
- the offset account receives the opposite side;
- party is on both lines; authority is on the tax control line only.

The offset account must be active and must not be the same as the tax control. Default
suggestions are 5300 for asset natures and 4200 for liability natures; the accountant can
choose receivables, payables, cash, expense or any other active account.

## 281. Multi-group rules and conflict detection

Rules now support **several item groups** with the same multi-select as items. Scope is:

- **All items** — a fallback rule;
- **Item groups** — one or more groups;
- **Specific items** — one or more items.

A specific group/item rule must not overlap another active specific rule of the same tax
nature whose effective dates overlap. On overlap the form blocks saving and names the
conflicting rule and scope, for example:

> This rule overlaps TAX-0005 (Rule A) on: Packaging. Remove Packaging from TAX-0005 or remove it from this rule.

- Group vs group checks the intersection of groups.
- Item vs item checks the intersection of item codes.
- Group vs item checks each item's group.
- **All items vs all items** conflicts; **all items vs a specific rule** is allowed
  because the specific rule is the narrower rule and the all-items rule is the fallback.
- Archived rules and non-overlapping effective dates are ignored.
- The conflict is shown inline in the form and as a toast.

Verified: the offset picker has all active accounts and the preview follows the chosen
account; the Parties page has six nature tabs and only Verified/Unverified; a first group
rule saves as TAX-0005 and a second overlapping rule is blocked with the group and rule
number named.


---

# Round 61 — authority form, parties date filter, tax closing proposal

## 282. Jurisdiction removed from the authority form

The authority form now asks only for name, registration, filing frequency, status and the
six tax natures. Jurisdiction is not required and is not shown as a register column.
Existing seeded jurisdiction values were removed.

## 283. Parties balances get an as-at date and lose the base column

Party balances now has a **Balances as at** date on the top filter bar, alongside search
and Reset. The register derives the party rows from tax entries up to that date.

The **Base** column was removed from party balances: the row is about the net tax balance,
not the taxable base. The table is now Party · Entries · Tax balance · Verification.
The six nature tabs, column filter menus, Verified/Unverified action and Export CSV remain.

## 284. Tax period closing proposal

`docs/design/TAX-PERIOD-CLOSING.md` records the proposed model for periodic and annual
closing, including:

- close = lock + snapshot + reconcile + file + settle + carry forward, not a zeroing
  journal;
- a separate lifecycle for each of the six natures;
- a `TaxPeriod` per authority and nature with immutable snapshot and filed evidence;
- an explicit **Unallocated** row when a difference has no identifiable party, so the
  control still equals identified parties plus unallocated;
- annual close per authority tax year, with carry-forward/write-off rules;
- the decisions the owner must make before implementation.

This is a discussion draft. No closing page, snapshot, return or unallocated adjustment
is implemented yet.


---

# Round 62 — adjustment page, Unallocated party, closing discussion

## 285. Parties and Adjustments are separate pages

The **Reconciliation** name is removed from the tax UI. The tax module now has:

- **Parties** — six tax-nature party tabs plus final sales payable only, with as-at balances and
  Verified/Unverified.
- **Adjustments** — the register of every tax adjustment entry, with New adjustment
  opening a separate form page.

The adjustment register uses the normal top bar, column filter menus, CSV export and
expandable debit/credit entry. Reference numbers are `ADJ-YYYY-nnnn`. Tax-entry rows of
kind adjustment open this page with the entry expanded.

The form still fixes the tax side by nature (control, party, authority) and asks for an
explicit offset account. Cross-control settlements — for example advance tax applied to
another tax liability — are not one-sided adjustments; they need a settlement voucher
that moves both tax controls and will be designed with the closing model.

## 286. Unallocated party for authority-level differences

The adjustment party field now offers **Unallocated — authority-level difference**. It is
a system row, not a customer or supplier. It satisfies the control-line party requirement
without blaming a real party, and it appears in party balances so the control still
reconciles:

```
control = identified party balances + Unallocated
```

Example: system input tax is 100, but the authority allows 90 and no party can be
identified. Record input, Unallocated, authority FBR, decrease 10, offset 5300:

```
Dr 5300 Tax adjustment expense       10   Unallocated
Cr 1300 Input tax control            10   Unallocated · FBR
```

The input control and FBR sub-account fall to 90, the Unallocated input row shows −10,
and the 10 goes to expense. No real party is accused. If the party is identified later,
post a second adjustment to move the amount from Unallocated to that party.

Tax control accounts are excluded from the offset-account picker: a tax control may only
move through its own tax entries or a settlement voucher, so the authority/party
subledgers cannot be broken by a one-sided adjustment.

Verified: Parties has six tabs and no adjustment form; Adjustments has its own register
and New page; an Unallocated input decrease of 10 saved as ADJ-2026-0001, appeared in the
adjustment register and as an Unallocated party balance.


---

# Round 63 — unified Tax entry page and closing settlements

*The combined type and generic settlement types are superseded by the three clear types
in §291; effective/filed dates and final sales payable control are added in §292–294.*

## 287. One Tax entry page for adjustments and closings

The separate Adjustments page is now **Tax entry**. It contains one register of
adjustments, closings and combined entries, plus one form with three types:

- **Adjustment** — one tax control against a non-tax account.
- **Closing / settlement** — settles open tax entries against another tax control or
  bank/expense.
- **Adjustment + closing** — posts the adjustment first, then closes the remaining open
  amount.

The existing all-entries register is renamed **Tax ledger**. Its rows for adjustments
and closings open the Tax entry page with the entry expanded.

## 288. Closing creates negative tax entries per source

A closing does not delete or edit the original tax entries. It selects open entries by
nature, authority and period(s), then creates a negative settlement tax entry against
each source entry:

```
negative tax entry = source party · source authority · source period · amount
```

The original entry remains. The settlement negative entry is dated at closing, so:

- balances after the closing date are reduced/zero;
- balances as at an earlier date still show the original position;
- party and authority history remains inspectable.

The closing also posts the GL entry:

| Closing type | GL entry |
|---|---|
| Input offset against output | Dr output control / Cr input control |
| Withholding income/sales paid | Dr withholding control / Cr bank |
| Advance income applied | Dr income tax expense / Cr advance income |
| Advance sales applied to output | Dr output control / Cr advance sales |
| Advance sales written off | Dr expense / Cr advance sales |
| Output tax paid | Dr output control / Cr bank |

The form can settle **all open periods** or selected months. It only settles entries
dated on or before the closing date and allocates FIFO by entry date inside each
selected period. One closing can cover three months at once; the allocation records each
source period. If the filing needs per-month
audit, post separate closings per month. Both are supported. A combined adjustment is
attributed to the latest selected closing period so it reduces that filing's available
amount; for a month-specific adjustment, post it separately or split the closing.

## 289. Bank/cash sub-accounts

When an adjustment offset account is a bank/cash control, the form shows the bank/cash
sub-account. Closing types that pay cash or bank also select the sub-account. The GL line
carries the sub-account; the tax control line carries the authority.

## 290. Withholding and advances are different closing types

- **Withholding** is always paid in cash/bank; it is not offset against output. The
  closing type targets the withholding control and bank.
- **Advance income tax** is applied to income tax expense (5400 in the demo) or income
  tax payable (2160) / another non-tax liability account.
- **Advance sales tax** can be applied to the output tax control or written off to a
  sales-tax expense account.
- **Input/output offset** is only for claimable input. Unclaimable input is first adjusted
  to expense/Unallocated, then the remaining claimable amount is closed.

The general journal now blocks tax control lines and points to Tax entry. When a
party-level adjustment is used, the selected party balance can reach zero. When an
**Unallocated** adjustment is used, the unidentified amount remains as an Unallocated
row; the total party balance and the control still agree. It cannot be both unidentified
and zero against a real party.

Verified: adjustment-only and combined entries save; a closing created `SET-2026-0001`,
negative settlement entries and zeroed the selected input party; as-at before the closing
still showed 100; a combined unallocated adjustment left the Unallocated row and history
intact; a combined October closing selected with October periods settled 90 after the 10
adjustment, not 100.


---

# Round 64 — three entry types, final sales payable and sample data

## 291. Three entry types only

Tax entry now has exactly three forms:

- **Adjustment** — one tax balance, by the amount the user chooses, at the chosen date;
  the remainder carries forward.
- **Withholding payment** — pays open withholding income/sales tax from bank/cash.
- **Closing** — works at the effective period-end date and closes all open balances for the
  selected authority.

The combined adjustment + closing type and the earlier generic settlement types are gone
from the user interface.

## 292. Effective date and filed date

A closing records two dates:

- **Period end / effective date** — the date the tax balances are zeroed and the negative
  tax entries are dated. Example: 30 June.
- **Filed on** — the date the return was actually filed. Example: 5 July.

The closing register shows both. Party and authority balances therefore reduce from the
period-end date, not the filing date. A party with 50 at the current date and 35
accumulated to 30 June closes 35 on 30 June and keeps 15 after it.

## 293. Sales tax closing and final sales payable control

The sales tax closing computes all open input, output and advance sales tax for the
authority up to the period end:

```
output - input - advance sales = net
```

Entry:

```
Dr Output tax control
Cr Input tax control
Cr Advance sales tax
Cr Final sales tax payable       (or Dr Final sales tax receivable if net negative)
```

The net moves to **2220 Final sales tax payable**, a control account with authority
sub-accounts and an Unallocated party dimension. A seventh authority tab, **Final sales
tax payable**, is available for these authorities. The remaining outstanding balance can
be paid by the **Final sales payment** closing kind:

```
Dr 2220 Final sales tax payable
Cr Bank / Cash
```

If the closing is paid immediately, the closing form can pay the net directly from
bank/cash instead of leaving it in 2220.

The three closing kinds are:

- Sales tax return
- Final sales payment
- Income tax closing

**Withholding payment** is a separate entry type, not a closing kind. It pays open
withholding to bank/cash without a period selection.

Income tax closing applies open advance income tax to **2160 Income tax payable** or
**5400 Income tax expense**; the remainder carries forward.

## 294. Sample data and accounts

The demo now contains a healthy opening tax dataset for June and July 2026 across all six
natures:

- output 34,000, input 14,000, advance sales 10,000 for SRB in June
- July output 5,000, input 2,000, advance sales 1,000
- advance income tax under FBR, plus withholding income and sales samples

New accounts:

| Demo code | Target six-digit | Account |
|---|---|---|
| 2220 | 202006 | Final sales tax payable (control) |
| 1220 | 102006 | Final sales tax receivable |
| 2160 | 202007 | Income tax payable (non-control) |
| 5400 | 503001 | Income tax expense |

The sales tax closing test for June 30 therefore produces 10,000 final sales tax payable,
leaving July activity open. The closing uses net control balances after adjustments, so
a partial adjustment reduces the closing amount and the residual stays in party/
Unallocated detail. The effective-date test uses 30 June vs filed 5 July.

Verified: three entry sections render; sales closing of June created `CLS-2026-0001` with
10,000 final payable; party balances for June zeroed while July activity remained; final
sales payment cleared the authority balance; withholding payment cleared the sample
withholding; income tax closing applied 3,000 of advance income and left 1,000 carrying
forward.


---

# Round 65 — adjustment supports all six tax natures

## 295. Nature-driven authority and offset

The Adjustment section previously rendered all six nature options but did not tie the
authority list or the default offset to the chosen nature. The authority could stay on a
value that does not handle the selected nature, and the offset stayed on the input
default, so the form did not reliably reflect the selected nature.

The form now synchronizes on every nature change:

- The authority list is rebuilt from active authorities that handle that nature.
- The default authority for the nature is selected when the current one is not valid
  (FBR for input, output, advance income and withholding income; SRB for advance sales
  and withholding sales).
- The default offset follows the control side: **5300 Tax adjustment expense** for the
  asset natures (input, advance income, advance sales) and **4200 Tax adjustment income**
  for the liability natures (output, withholding income, withholding sales). A manually
  chosen offset is kept.
- Programmatic value changes now dispatch `change` on the native select, so the custom
  select display updates too. Before this, the offset control kept showing 5300 after
  switching to output even though the underlying value was 4200; the form looked stuck
  on the input defaults.

## 296. Verification

All six natures were saved in sequence through the real form and checked in the
register: Input tax, Output tax, Advance income tax, Advance sales tax,
Withholding — income tax and Withholding — sales tax. Each row carried the correct
nature label, amount, authority and control account; the offset defaults were
5300/5300/5300/4200/4200/4200 for input, advance income, advance sales, output,
withholding income and withholding sales. The custom select display was also checked
through real clicks: after choosing Output tax the trigger read "Output tax" and the
offset read "4200 · Tax adjustment income"; choosing Advance sales tax read
"Advance sales tax", "SRB — Sindh" and "5300 · Tax adjustment expense". No form error was
raised.

The authority lists after switching were:

| Nature | Authorities |
|---|---|
| Input, output | FBR, SRB, PRA |
| Advance income, withholding income | FBR |
| Advance sales, withholding sales | SRB, PRA |

---

# Round 66 — session checkpoint, all-six adjustment and full context

## 297. Source state

The tax workflow is checkpointed on branch `opencode/design-theme-v1` in the worktree
`/home/esc/saven/wt-design-theme`. Application commits before this documentation
checkpoint:

- `08ab592` — three entry types, final sales tax closing, final sales payable control,
  effective/filed dates, sample June/July data, accounts 2220/1220/2160/5400.
- `bf4a9ea` — adjustment supports all six natures; authority and offset follow the
  nature; generated module pages regenerated.
- `77c5cd1` — stale “combined” editor subtitle removed.

This is a fixture UI. It does not change `main`, the live native app, the database,
production configuration or client records.

## 298. Adjustment, all six natures

The adjustment form exposes Input tax, Output tax, Advance income tax, Advance sales
tax, Withholding — income tax and Withholding — sales tax. On a nature change it:

- rebuilds the authority list from active authorities that handle that nature;
- selects FBR for input, output, advance income and withholding income, and SRB for
  advance sales and withholding sales when the current authority is invalid;
- switches the default offset to **5300 Tax adjustment expense** for the asset natures
  (input, advance income, advance sales) or **4200 Tax adjustment income** for the
  liability natures (output, withholding income, withholding sales);
- keeps a manually chosen offset;
- dispatches `change` after a programmatic value change so the custom select's visible
  label matches the native value.

One reason the form could look stuck on the input defaults was the custom-select
display: the underlying offset was 4200 after choosing output, but the visible trigger
could still read 5300. The native select held the correct value; the label did not.

## 299. Closing and final sales payable

Sales tax closing:

```
Dr output tax control
Cr input tax control
Cr advance sales tax control
Cr 2220 Final sales tax payable        (or Dr 1220 Final sales tax receivable)
```

- It closes all open input/output/advance sales entries dated on or before the effective
  period-end date, using net control balances after adjustments.
- The final payable has authority sub-accounts and the `Unallocated` party. A seventh
  Authority tab and a seventh Party tab expose it.
- A negative net goes to **1220 Final sales tax receivable**.
- **Final sales payment** pays 2220 from bank/cash.
- Filing date (`filedOn`) is stored separately from the effective date. Balances zero
  from the period end.

Withholding payment is a separate bank/cash payment. Income tax closing applies open
advance income tax to **2160 Income tax payable** or **5400 Income tax expense**; the
remainder carries forward.

## 300. Verification evidence

- All six natures were selected through the visible custom dropdown and saved. Result:
  6 saved, 6 register rows, no errors, no `undefined`.
- Authority/offset by nature: input FBR/5300; output FBR/4200; advance income FBR/5300;
  advance sales SRB/5300; withholding income FBR/4200; withholding sales SRB/4200.
- June SRB closing: output 34,000 − input 14,000 − advance sales 10,000 = **10,000**
  final payable; `CLS-2026-0001` recorded; final payment cleared it to zero.
- Partial adjustment of 1,000 input before closing produced 11,000 final payable and
  left the residual party/Unallocated detail; the control net closed to zero.
- June as-at test: party balances zero at 30 June, July activity still visible.
- Withholding payment cleared the sample withholding. Income tax closing applied 3,000
  of advance income and left 1,000.
- Pay-now sales closing credited bank/cash and left the final payable at zero.
- General journal blocks tax control lines.
- All UI JavaScript parses; page docs, design library, inventory annotation, catalog
  and feature catalog regenerate; `tools/validate_plan.py` passes.

## 301. Remaining gaps

No period snapshot, filing state, hard lock or annual carry-forward. No real ledger
posting/persistence. No final sales receivable/refund payment flow. No cancel/reverse of
tax vouchers. Adjustment does not cover 2220/1220 directly. No full income-tax return
computation. Final sales payable is pooled to `Unallocated`. `TAX_SETTLEMENTS` remains
legacy state and is not created by the current form.

The complete code map, exact probe method, resume order and next actions are in
`CHECKPOINT-2026-11-28.md`.

---

# Round 67 — six-digit chart, filing-date guard and richer data

## 302. Six-digit chart implemented

The demo chart is migrated from four-digit demo codes to the six-digit `D GG AAA`
target. There is no alias table and no four-digit code in the active chart, fixtures,
journal defaults, bank controls, tax defaults, opening balances or tax registers.

The chart now has **40 accounts**, including:

- cash/bank `101001`, `101002`, `101003`;
- receivables, advances and final sales receivable `102001`, `102002`, `102004`,
  `102005`, `102006`;
- inventory, WIP and raw materials `103001`, `103002`, `103003`;
- input tax `104001`;
- fixed assets `105001`–`105003` and accumulated depreciation `106001`–`106003`;
- payables and tax liabilities `201001`, `202001`, `202002`, `202005`, `202006`,
  `202007`, advances `203001`, clearing `204001`, labour clearing `205001`;
- equity `301001`, `301002`;
- income `402001`, `403001`, `404001`;
- expenses `501001`, `502001`, `502002`, `503001`, `503002`, `504001`, `504002`,
  `505001`.

The group segment of every code matches the seeded Chart → Accounting groups (503
impairment/tax, 504 depreciation/overhead, 505 purchase returns, etc.). The new-account
form now requires exactly six digits (`pattern="[0-9]{6}"`, `maxlength="6"`). Fixtures,
invoices, payments, tax entries, opening balances and reports were remapped together. The migration table in
`CHART-OF-ACCOUNTS-DESIGN.md` is retained as the historical mapping and is marked
complete.

## 303. Filing-date guard

Tax closing now rejects impossible filing dates:

- **Filed-on before period end** — rejected. Example: period end 31 July 2026, filed on
  5 July 2026.
- **Period end after today** — rejected; a future period cannot be closed.
- **Filed-on after today** — rejected; a return cannot be filed in the future.
- The same guard applies to **income tax closing**.
- Withholding payment, final sales payment and adjustment dates are also blocked when
  they are in the future.
- The native date inputs carry `min`/`max` constraints, and the submit handler checks
  them explicitly so the user gets a clear message instead of a silent browser block.

The valid example is period end 30 June 2026, filed on 5 July 2026: the entry is dated
30 June, and the filing date is retained on the record.

## 304. Richer sample data

The tax sample now has **193 ledger entries** across all six natures, three authorities
(FBR, SRB, PRA) and January–November 2026:

- SRB June remains exactly output 34,000, input 14,000, advance sales 10,000, so the
  owner's closing example is still a clean test.
- SRB July remains output 5,000, input 2,000, advance sales 1,000.
- FBR and PRA cover every month, including advance income/withholding income and
  advance sales/withholding sales.
- SRB activity resumes in August–November so the June example is not disturbed.
- Six seeded adjustments `ADJ-2026-0001`–`ADJ-2026-0006` cover all six natures.
- Eight tax rules cover all six natures, including specific Services and Packaging
  group scopes.
- The chart has 40 six-digit accounts, including fixed assets, WIP, raw materials,
  labour clearing and overhead applied.

## 305. Verification

- Chart register: 40 of 40 accounts, all six digits, zero four-digit codes.
- Account form source: pattern `[0-9]{6}`, maxlength 6.
- Filing guard: period end 31 July / filed 5 July is rejected; future period end is
  rejected; future filed-on is rejected; income-tax closing uses the same guard.
- Valid June close still produces **10,000 final sales payable**; final payment clears it.
- All six adjustment natures save through the visible custom dropdown with the new
  offset accounts **503002 Tax adjustment expense** and **403001 Tax adjustment income**.
- Six seeded adjustments appear in the Tax entry register.
- 193 tax ledger rows; 8 rules; three authority tabs and seven party tabs render.
- Trial balance and statements remain balanced with the six-digit chart.
- All UI JavaScript parses; both generators, inventory annotation, catalog, feature
  catalog and `tools/validate_plan.py` pass.

## 306. Remaining

No tax-period snapshot, filing state, hard lock or annual carry-forward. No real ledger
posting/persistence. No final sales receivable/refund payment. No cancel/reverse of tax
vouchers. Adjustment does not cover 202006/102006 directly. No full income-tax return.
The demo chart migration is complete; a production chart/data migration remains a
controlled gate with backup, reconciliation and explicit authorization.

Full details and the resume order are in `CHECKPOINT-2026-11-28.md`.

---

# Round 68 — recorded tax entries open in the full form

*The always-visible action bar in this round is superseded by the status workflow and
header menu in round 69.*

## 307. Tax ledger row behaviour

The Tax ledger now opens something for every row:

- **Sales invoice / purchase bill** — opens the source document form.
- **Sales return / purchase return** — opens the return register.
- **Adjustment, withholding payment or closing** — opens the **same Tax entry form**,
  prefilled from the recorded voucher.
- **Opening sample entry** — opens a read-only detail page. There is no source voucher;
  the page says so and offers Print, Back and a session-only delete. Previously this
  row did nothing.

## 308. Recorded voucher form

The recorded voucher page uses the same sections and fields as New tax entry:

- entry type is shown but locked; a recorded voucher cannot change type;
- closing kind is locked; a recorded closing cannot become a different closing;
- adjustment nature, authority, party, direction, amount and offset are editable;
- withholding nature, authority, amount, date, bank and reason are editable;
- closing authority, dates, reference, amount, target, bank and reason are editable;
- saving replaces the same voucher ID and recalculates its tax entries; a failed
  validation restores the original record;
- **Submit changes**, **Delete**, **Print** and **Cancel** are always visible on a
  recorded voucher. New entries show **Record tax entry**, **Print** and **Cancel**.

Delete removes the voucher from the session and removes its tax entries. Print uses the
browser print view. Cancel returns to the Tax entry register. Tax vouchers are immutable
in the production contract; this session editor is a design review facility.

## 309. Verification

- `ADJ-2026-0006` opens prefilled with date, reason, nature, party, amount, offset and
  the recorded GL entry.
- Changing the amount from 80 to 90 and saving keeps six adjustment rows (no duplicate)
  and updates the register.
- Deleting the voucher removes its row and tax entries.
- A sales closing opens prefilled; saving updates the reason without duplicating the
  closing. An invalid filed-on date restores the original record.
- A withholding payment opens prefilled; saving updates the reason.
- A new tax entry still saves and gets the next ID (`ADJ-2026-0007` in the probe).
- Opening entry detail shows Print, Back and Delete opening entry; delete removes it
  from the session ledger.
- No console errors; all UI JavaScript parses.

---

# Round 69 — tax voucher workflow, statuses and audit

## 310. Status model

Tax entry now follows the journal-style workflow:

| Status | Tax effect | Editable | Available actions |
|---|---|---|---|
| New | none | yes | Save draft, Submit, Submit for approval |
| Draft | none | yes | Save draft, Submit, Submit for approval, Cancel entry |
| Pending approval | none | no | Approve & post, Cancel entry |
| Posted | applied to tax controls, party and authority balances | no | Cancel entry |
| Cancelled | none; retained in the register | no | Delete |

- **Save draft** stores the voucher and shows it in the Tax entry register with a
  **Draft** badge. It does not appear in the Tax ledger and does not change any tax
  balance.
- **Submit** validates and posts the voucher. It appears in the Tax ledger and changes
  the control, authority and party balances.
- **Submit for approval** stores the voucher as **Pending approval**. It has no tax
  effect until approved.
- **Approve & post** changes a pending voucher to posted and applies its effect.
- **Cancel entry** changes any non-cancelled voucher to **Cancelled**. The tax effect is
  removed, but the row stays in the register.
- **Delete** is available only after cancellation. It removes the voucher from the
  register and the tax ledger. The audit log keeps the record.

## 311. Form actions and print

The recorded tax-entry form now uses the same header pattern as the journal:

- status badge;
- print icon;
- three-dot menu containing only the actions valid for the current status.

The old large action bar is gone. A posted voucher shows the read-only callout and
only **Cancel entry** in the menu. A cancelled voucher shows only **Delete**. A draft
shows Save draft, Submit, Submit for approval and Cancel entry. A pending voucher shows
Approve & post and Cancel entry.

## 312. Audit trail

Every action writes to `TAX_AUDIT` with timestamp, action, voucher ID, detail and actor.
The Tax entry register shows the latest eight audit rows, including rows for vouchers
that have been deleted. The audit record is not removed by delete.

## 313. Draft, pending and cancelled effects

`taxEntries()` includes only vouchers whose status is `posted` (legacy records without a
status are treated as posted). Draft and pending vouchers therefore do not appear in the
Tax ledger, party balances or authority balances. Cancelled vouchers also disappear from
those balances while remaining visible in the Tax entry register.

## 314. Verification

- Save draft: register row appears with **Draft**; Tax ledger stays at 193 entries.
- Submit draft: status becomes **Posted**; Tax ledger increases to 194.
- Submit for approval: status **Pending approval**; Tax ledger stays at 194.
- Approve: status **Posted**; Tax ledger increases to 195.
- Cancel: status **Cancelled**; Tax ledger returns to 193 and the row remains.
- Delete after cancel: row is removed; the audit trail still contains save, submit,
  approval, cancel and delete actions.
- Print icon increments the print action; the three-dot menu shows only valid actions.
- New form still shows Save draft, Submit and Submit for approval.

---

# Round 70 — invoice/bill actions, linked cancellation and inventory ledger

## 315. Invoice and bill header actions

Invoice and bill forms now use the document-header pattern:

- status badge;
- separate **Print** icon button;
- three-dot menu for the document actions.

The print action is no longer inside the menu. For session-created documents the menu
shows **Cancel document** while posted and **Delete document** only after cancellation.
Fixture documents remain read-only reference documents and do not expose destructive
actions.

## 316. Linked documents and cancellation

Cancelling a session invoice or bill now checks its links:

- receipts/payments allocated to it;
- inventory movements recorded against it;
- returns;
- advance applications.

If any exist, the confirmation lists them and says they will be deleted before the
document is cancelled. After confirmation the linked session payment, stock movements,
returns and advance applications are removed, then the document is marked cancelled.
If a payment also settles another document, cancellation stops and asks the user to
remove that allocation in Payments first. A document can be deleted only after
cancellation and only when no links remain.

## 317. Duplicate payment and status columns

- The **Create payment / receipt** action checks the current balance. If the document is
  already settled it refuses to open a payment form.
- The payment form only offers documents with an outstanding balance, so a full receipt
  cannot be recorded twice.
- The invoice/bill register now has:
  - **Document status** — posted, partially returned, returned, cancelled.
  - **Payment / receipt** — unpaid, partially paid, paid/settled, returned, cancelled.
  - **Inventory status** — **N/A** for services/untracked items; not recorded, partial,
    fully received or fully issued for tracked items.

## 318. Inventory ledger in the Inventory module

Inventory recording moved out of Accounting:

- the invoice/bill menu opens **Inventory → Inventory ledger → invoice stock**;
- the form shows ordered, already moved and remaining quantities per tracked item;
- a user can receive/issue less than the invoice quantity; the invoice remains
  **Partial** until the remaining quantity is moved;
- all movements are written to the shared `STOCK_MOVES` ledger used by Inventory, so
  balances, movements and item on-hand values update together;
- the Inventory ledger has a **New inventory entry** form for manual receipt/issue;
- the Items page shows **On hand** and a stock status per item, with **N/A** for
  services.

## 319. Verification

- Invoice header shows a separate print icon and three-dot menu.
- Full payment on `DEMO-SI-291` produced `RCPT-11-2026-0001` for 32,135.33, balance 0;
  a second payment attempt was refused with “already settled; no balance is open.”
- A tracked-invoice test recorded 4 then 6 units; inventory status moved from Partial to
  fully moved.
- Cancelling an invoice with an inventory movement prompted for the linked movement,
  removed it, and left the invoice cancelled in the register.
- Inventory ledger form and invoice-linked partial form both render and save.
- Register status columns show document/payment/inventory states; services show N/A.

---

# Round 71 — completion audit, item validation and module plan

## 320. Item required on every invoice/bill line

A save is now rejected unless every line has:

- a valid item from the item master;
- an active account;
- quantity greater than zero;
- non-negative price;
- tax rate from 0 to 100.

The document date must be present and the due date cannot be earlier than the document
date. Free-text invoice/bill lines are not allowed in this item-based form.

## 321. Inventory prevention checks

Issues are blocked when the requested quantity is more than stock on hand. This applies
to manual inventory-ledger issues, goods issues and invoice-linked sales movements.
Negative stock is not silently accepted.

## 322. Audit activity

Invoice/bill activity and inventory movement activity are retained in session audit
arrays and shown as recent activity in their registers. The tax module already has its
own audit trail. These are session audit records, not server-persisted logs.

## 323. Completion audit and plan

The full audit, agreed UI rules, current gaps, data models for items/batches, selling,
buying, HRM and manufacturing, and the phased delivery plan are recorded in
`FRONTEND-COMPLETION-AUDIT.md`.

The audit explicitly separates:

- what is implemented in the fixture;
- what is partial;
- what is only planned;
- the P0/P1/P2 sequence and five verification passes required before anything is called
  complete.

It also records that the asset, manufacturing, HRM, selling, buying, POS and broader
finance modules are not complete merely because a page exists. No placeholder is to be
described as finished.

## 324. Immediate fixes in this increment

- Invoice/bill item and line validation.
- Negative-stock guard.
- Invoice/bill and inventory activity audit panels.
- Asset dashboard column mismatch corrected.

## 325. Frontend functional reconstruction — 30 November 2026

The owner rejected the 29 November completion claim and required a unified functional
frontend rather than independent modules. The 30 November increment therefore:

- derives one balanced session voucher from each posted invoice, bill, receipt/payment,
  return, POS sale, asset movement, production and payroll run, and makes ledger, trial,
  P&L, position, cash flow and party balances read the same set;
- moves sales invoices/returns under Selling, purchase bills/returns under Buying,
  statements under Reports, and makes Approvals a standalone module with its own pages;
- replaces POS cash/card fields with configurable payment methods linked to `CASH_BANK`
  sub-accounts, adds profiles/sessions, split tender/change, receipts and line-level
  returns with original cost and refund method;
- replaces mutable asset cost/accumulated figures with dated movements, separate
  impairment/revaluation, generated/register-only postings, period depreciation and
  opening import;
- adds BOM-free production with material issue, incurred/absorbed cost and finished batch;
- adds attendance, working calendars, contract-version payroll inputs, proration,
  exceptions, immutable snapshots and payroll journals;
- implements Drive, protected system attachments and the shared item-image attachment;
- makes numbering, approval threshold/self-approval, negative stock, default accounts
  and company identity affect their workflows;
- corrects trial hierarchy/cash-flow derivation and moves invoice conversion directly to
  the prepopulated destination document.

This supersedes the 29 November claim that these modules were complete. It does not erase
the retained requirements or historical decisions. Finance and broader BI remain deferred
by owner direction; all other approved scope remains traceable. The build is still a
browser-session prototype, not a backend or production release. Evidence is in
`FRONTEND-COMPLETION-2026-11-30.md`, `SCOPE-RECONCILIATION-2026-11-30.md`,
`AUDIT-2026-11-30.md` and `BACKEND-HANDOVER.md`.
