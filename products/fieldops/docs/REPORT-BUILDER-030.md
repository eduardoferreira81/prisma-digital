# Custom report builder

From **Reports**, select **Custom report builder**. Pick a source, select **New template**, give the layout a local name, and choose columns, sort direction and optional totals. A grouped layout shows only the selected group, its row count and the approved numeric fields selected for totals. A detail layout shows individual records. To add a total to a detail layout, also include the field as a column. The final row is labeled **Total** in PDF and CSV; grouped figures already roll up the detail records, so the total row should not be added again.

Choose scope on every run. Dates (inclusive in workspace time), the selected customer/work order and supplier/storage selections are never saved in reusable layouts. Changing the saved template clears scope. **Clear scope** clears current filters but keeps the layout. **Edit template** changes the layout; **Delete template** removes layout only. Templates travel in portable workspace backups because they are part of workspace settings, not a separate external service.

## Sources and security

- **Work Order Economics** is internal. It selects completed work by local completion date, at most one row per work order. Recognized revenue differs from billed cash; its current outstanding balance belongs to the selected work orders, not to the report dates. Profitability totals are not reported if any selected job lacks a required numeric amount. Customers and locations with identical display names are grouped separately by stable identifiers that stay out of the report.
- **Open Supplier Commitments** is internal. Dates refer to issue, with current open quantities after posted receipts and returns. See **Purchase Commitments** for valuation and financial distinctions. It does not total quantities across distinct materials. A zero-cost commitment constitutes an explicit zero, not a missing cost.
- **Customer Work Summary** is an external format limited to the selected customer’s completed work. The domain rejects export before customer selection or with a work order from another customer. Columns are limited to completion date, work title, customer/location name and status. No financial fields, notes, attachments or internal layout nickname can be selected or exported. Review work titles and location labels before sharing a document.

Amounts are formatted using the workspace currency. CSV uses exact integer cents for USD or minor units identified with the active currency code. No currency conversion or mixed-currency aggregation is performed. Layouts use stored currencies only via the active report; not custom exchange rates. Readability for a wide layout is improved by a landscape PDF. Exported customer files are not sent automatically. Desktop installation, native Windows file dialogs and printer drivers are not covered by the Linux Chromium evidence.

## Verification

- `node --test tests/report-builder-030.test.mjs`: allowed and rejected layouts, backup validator, grouping, ordering, totals, explicit unknown costs, current currency/minor units, local date criteria and external customer boundary.
- `CHROME_EXECUTABLE=/path/to/chrome node --test qa/reports-030-browser.cjs`: actual Reports screen, create/edit/use/delete, source scope, re-open, encrypted restore via the real disk store, scoped 92-row CSV plus explicit total, page-repeated headers over a wide PDF, exact figures, and an external PDF without other customers or internal economics. Uses Linux Chromium with a substituted desktop-output bridge.
