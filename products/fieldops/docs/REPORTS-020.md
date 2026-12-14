# FieldOps 0.2 Reports

Open **Reports**, select a report and narrow it with the scope controls. Use **Export CSV** for analysis or **PDF / print** for a document. The preview caps the visible rows at 250; both outputs use the report's complete filtered result, subject to the print limit shown by the application.

## Purchase Commitments

This internal report lists open lines of issued purchase orders, dated by issue time in the workspace time zone. An order may have directly received and returned units; net received includes both. Remaining units carry the ordered rate saved on the purchase line, not a rate from the current catalog or a particular delivery. A $3.00 order for ten parts, seven received and two returned, shows five net received, five remaining and a $15.00 commitment. A purchase commitment is not an expense, invoice or payable.

## Supplier Receipts & Returns

This internal report lists receipts and vendor returns in posting order. Dates are the workspace's local dates. A return appears as negative units at its original receipt rate, even when that rate differs from the order. In the test fixture a $3.14 receipt of seven is $21.98; a return of two at that rate is −$6.28. Both are stock postings. Neither adds expense to the job. A separate inventory consumption posts the cost of materials used under the material-use workflow.

## Stock Availability

This internal report is a current snapshot by material and stock location. Available stock is physical quantity less reserved quantity. Projected stock is available stock plus open issued purchase-order units without a delivery date assumption. An open PO does not make material physically available. The snapshot has no historical date filter.

## Audience and amounts

Reports named customer or asset histories still require a customer selection. Their exported columns are customer-facing fields, not supplier names or financial costs. Exporting a report does not send it externally. The PDF shows USD; monetary CSV columns explicitly marked “(cents)” use integer cents, which avoids ambiguity and preserves precision. Text cells resembling spreadsheet formulas are escaped. Negative *numeric* amounts stay numeric in the CSV. For accounting use, reconcile separately: the app does not issue regulatory certificates or tax invoices.

## Validation

`node --test tests/reports-020.test.mjs` checks integer-cent reconciliation, reversal signs, reservations, stock filters, local-day boundaries, customer scoping and CSV protection.

On Linux Chromium, run the actual Reports screen, CSV renderer and print layout with:

```bash
CHROME_EXECUTABLE=/path/to/chrome PLAYWRIGHT_MODULE=/path/to/playwright node --test qa/reports-020-browser.cjs
```

This reproducible test uses fictional data with a simulated output bridge; it does not claim native Windows dialog, spooler or printer validation.
