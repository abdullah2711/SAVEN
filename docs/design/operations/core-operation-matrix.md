# SAVEN Core operation matrix — generated inventory

Source revision: `c1ec848c62bc0447e0ee34fb5ff9334c522243da`
Definitions: 48 · commands: 46 · reads: 2 · direct UI operations: 20 · pages: 232 (173 built) · gaps: 0

| Operation | Kind | Status | Canonical implementation | UI consumers | Tests |
|---|---|---|---|---|---|
| `sales.invoice.create` | command | canonical | screens.js · commandInvoice | business-commands.js, screens.js, studio-model.js, studio.js | 6 |
| `purchasing.bill.create` | command | canonical | screens.js · commandInvoice | business-commands.js, screens.js, studio.js | 3 |
| `accounting.journal.prepare` | command | canonical | screens.js · commandJournal | assistant.js, business-commands.js, screens.js, studio-model.js, studio.js | 2 |
| `accounting.journal.update` | command | canonical | screens.js · commandJournalUpdate | business-commands.js, screens.js | 0 |
| `accounting.journal.cancel` | command | canonical | screens.js · commandJournalCancel | business-commands.js, screens.js | 0 |
| `accounting.journal.delete` | command | canonical | screens.js · commandJournalDelete | business-commands.js, screens.js | 0 |
| `accounting.journal.duplicate` | command | canonical | screens.js · commandJournalDuplicate | business-commands.js, screens.js | 0 |
| `payments.receipt.allocate` | command | canonical | screens.js · commandPayment | business-commands.js, screens.js, studio-model.js, studio.js | 5 |
| `payments.payment.allocate` | command | canonical | screens.js · commandPayment | business-commands.js, screens.js, studio.js | 2 |
| `payments.credit.allocate` | command | canonical | screens.js · commandCreditApply | business-commands.js, screens.js | 1 |
| `payments.advance.create` | command | canonical | screens.js · commandAdvanceCreate | business-commands.js, screens.js | 3 |
| `payments.advance.apply` | command | canonical | screens.js · commandAdvanceApply | business-commands.js, screens.js | 3 |
| `inventory.issue` | command | canonical | inventory.js · commandStockIssue | app.js, business-commands.js, inventory.js, orders.js, pos.js, screens.js, studio.js | 3 |
| `inventory.receipt` | command | canonical | inventory.js · commandStockReceipt | app.js, business-commands.js, inventory.js, orders.js, screens.js, studio.js | 2 |
| `inventory.revalue` | command | canonical | inventory.js · commandStockRevalue | app.js, business-commands.js, inventory.js | 2 |
| `inventory.transfer` | command | canonical | inventory.js · commandStockTransfer | app.js, business-commands.js, inventory.js, studio.js | 2 |
| `wip.cost.accumulate` | command | canonical | wip.js · commandWipCost | app.js, business-commands.js, studio.js, wip.js | 2 |
| `wip.release` | command | canonical | wip.js · commandWipRelease | app.js, business-commands.js, studio.js, wip.js | 2 |
| `manufacturing.order.create` | command | canonical | manufacturing.js · commandWorkOrder | app.js, business-commands.js, manufacturing.js | 2 |
| `payroll.run.create` | command | canonical | hrm.js · commandPayrollRun | app.js, business-commands.js, hrm.js | 2 |
| `tax.entry.prepare` | command | canonical | screens.js · commandTaxEntry | business-commands.js, screens.js | 1 |
| `assets.acquire` | command | canonical | assets.js · commandAssetAcquire | app.js, assets.js, business-commands.js, studio.js | 2 |
| `assets.depreciation.run` | command | canonical | assets.js · commandDepreciationRun | app.js, assets.js, business-commands.js, studio.js | 2 |
| `master.party.upsert` | command | canonical | screens.js · commandPartyUpsert | business-commands.js, screens.js | 1 |
| `master.item.upsert` | command | canonical | screens.js · commandItemUpsert | business-commands.js, screens.js | 1 |
| `sales.quote.create` | command | canonical | orders.js · commandQuote | app.js, business-commands.js | 2 |
| `sales.order.create` | command | canonical | orders.js · commandSalesOrder | app.js, business-commands.js | 2 |
| `purchasing.order.create` | command | canonical | orders.js · commandPurchaseOrder | app.js, business-commands.js | 2 |
| `sales.return.create` | command | canonical | screens.js · commandReturn | business-commands.js, screens.js | 2 |
| `purchasing.return.create` | command | canonical | screens.js · commandReturn | business-commands.js, screens.js | 1 |
| `pos.sale.complete` | command | canonical | screens.js · commandPosSale | business-commands.js, screens.js | 0 |
| `pos.return.create` | command | canonical | screens.js · commandPosReturn | business-commands.js, screens.js | 0 |
| `pos.sale.abort` | command | canonical | screens.js · commandPosAbort | business-commands.js, screens.js | 0 |
| `document.submit` | command | canonical | screens.js · commandDocumentSubmit | business-commands.js, core-command-service.js, screens.js | 1 |
| `sales.order.invoice.create` | command | canonical | screens.js · commandOrderInvoice | business-commands.js, screens.js | 1 |
| `import.commit` | command | canonical | import.js · commandImportCommit | app.js, business-commands.js | 1 |
| `settings.update` | command | canonical | screens.js · commandSettingsUpdate | business-commands.js, screens.js | 0 |
| `access.role.save` | command | canonical | screens.js · commandAccessRoleSave | business-commands.js, screens.js | 0 |
| `access.user.save` | command | canonical | screens.js · commandAccessUserSave | business-commands.js, screens.js | 0 |
| `access.admin.delegate` | command | canonical | screens.js · commandAccessAdminDelegate | business-commands.js, screens.js | 0 |
| `print.template.save` | command | canonical | screens.js · commandPrintSave | business-commands.js, screens.js | 0 |
| `document.cancel` | command | canonical | screens.js · commandCancel | business-commands.js, core-command-service.js, screens.js | 5 |
| `document.delete` | command | canonical | screens.js · commandDocumentDelete | business-commands.js, core-command-service.js, screens.js | 1 |
| `document.reverse` | command | canonical | screens.js · commandReverse | business-commands.js, screens.js | 2 |
| `approval.decide` | command | canonical | screens.js · commandApproval | business-commands.js, core-command-service.js, screens.js | 2 |
| `communication.send` | command | canonical | communications.js · commandCommunication | app.js, business-commands.js | 2 |
| `report.read` | read | canonical | screens.js · commandReport | business-commands.js, screens.js | 2 |
| `search.read` | read | canonical | screens.js · commandSearch | business-commands.js, screens.js | 2 |
| `import.validate` | ui-read | direct-read-preview | — | import.js | 0 |
| `import.commit.ui` | ui-mutation | direct-covered | — | import.js | 0 |
| `accounting.journal.update.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `accounting.journal.cancel.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `accounting.journal.delete.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `accounting.journal.duplicate.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `accounting.journal.reverse.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `approval.request` | ui-mutation | direct-covered | — | screens.js | 0 |
| `approval.decide.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `document.delete.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `document.submit.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `pos.checkout.ui` | ui-mutation | direct-covered | — | pos.js | 0 |
| `pos.return.ui` | ui-mutation | direct-covered | — | pos.js | 0 |
| `pos.abort.ui` | ui-mutation | direct-covered | — | pos.js | 0 |
| `order.convert.invoice` | ui-mutation | direct-covered | — | orders.js | 0 |
| `settings.save.ui` | ui-mutation | direct-covered | — | screens.js | 0 |
| `access.user.save.ui` | ui-mutation | direct-covered | — | access.js, screens.js | 0 |
| `access.role.save.ui` | ui-mutation | direct-covered | — | access.js, screens.js | 0 |
| `access.admin.delegate.ui` | ui-mutation | direct-covered | — | access.js, screens.js | 0 |
| `print.save` | ui-mutation | direct-covered | — | print-engine.js, screens.js | 0 |

## Gaps

- None.
