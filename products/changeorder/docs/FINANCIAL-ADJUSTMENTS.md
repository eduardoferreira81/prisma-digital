# Correct a recorded invoice or receipt

1. Open the change order, then **Billing and receipts**. Find the active entry in billing or receipt history and choose **Adjust**.
2. Choose **Correct this entry** to preserve the original, offset it and post a replacement together. Use **Reverse without replacement** to offset it without recording a new amount.
3. Enter the adjustment reason and effective reversal date. For a correction, also check the replacement amount, date, reference and notes. Save. The original, negative reversal and any corrected entry remain visible; the workspace calculates balances using their net amount.

A paid invoice cannot be reversed or reduced below the receipts recorded against that order. Correct or reverse the affected receipt first, then adjust the invoice. A reversed posting cannot be reversed a second time. An active corrected posting can itself be adjusted without changing earlier entries. Archived orders must be restored before posting an adjustment.

**Billed** records a milestone in the status history. A later adjustment can make an order appear in **Unbilled work** again, without removing the historical milestone. The order detail explains when billing was reopened. **Net billed** and **Net received** already include corrections and reversals.

These entries are local records, not actual refunds, payments, accounting credit notes or changes to invoices sent through other software. The adjustment author is the local workspace name, not a verified identity. Do not open a workspace with corrections in an older release that only accepts positive entries; keep a pre-upgrade backup. The ledger CSV remains an order-level net summary; use the single-order report or workspace backup when the lines and reasons are needed.

## Validation

- Domain tests: preserved originals and adjustment metadata; one exact offset per entry; atomic correction can replace a paid invoice when the final balance is valid; balance limits, invalid dates, blank reasons and archived records; rejects forged, cross-order and duplicate offsets; recalculates reporting totals and unbilled filter.
- Real Chromium app: keyboard opened the adjustment form and moved focus; paid reversal safely blocked; receipt and billing corrections posted; unbilled balance reopened; mobile at 390 px did not overflow; reloaded IndexedDB retained the original, negative and replacement rows exactly for both ledgers.
- Native Windows installation and usability remain separate validation gates.
