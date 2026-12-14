# Prisma FieldOps 0.1.0 — Quick Start & User Guide

**Private evaluation candidate.** Use fictional records first. Keep Windows protections on. Verify the installer SHA-256 before opening it. If Windows blocks the installer, record the message; do not bypass it. This release does not require a Prisma account, payment processor, or network connection for core work. One workstation is the source of truth. Team records are not employee logins.

## See the workflow before entering real data

1. Open the fictional demo. Its data and backup destination are separate from the live workspace.
2. In **Overview**, use the dispatch date. Open the appointment queue, unassigned work list, overdue jobs, or billing drill-down as needed.
3. Open **Requests** or **Work orders**. The seeded *Annex electrical service* job has two visits. Its direct costs total $550 in the case; its $1,000 bill, $400 receipt, and $100 receipt reversal leave $700 due.
4. In **Inventory**, view movements rather than treating the ending count as a transaction. The illustrative fixture with 100 received, 12 used, and 2 returned ends at 90.
5. In **Reports**, view the output before saving it. An internal receivables report and a customer-facing estimate are deliberately different documents.

## Daily operations

| Area | Workflow |
|---|---|
| Customers & locations | Create a customer and service location, check for duplicates, then add notes. Archived customer history stays attached. |
| Requests & estimates | Capture what the customer asked for, preferred date, and next follow-up. Convert a request without retyping its customer/location. Use revisions to preserve prior lines. Changing a catalog entry does not reprice existing estimate snapshots. |
| Work orders | Record the scope; schedule one or more visits; assign a locally tracked professional. Track status, actual costs, completion and attachments. Record acknowledgment manually; this is not an electronic-signature certification. |
| Schedule & dispatch | Choose day, week, month or agenda. Filter or assign manually. Use the edit controls as the keyboard alternative to drag. Check shared availability, overlap and travel buffers. The app does not calculate road routes. For ambiguous local times, check which occurrence the appointment should use. |
| Assets, maintenance & inspections | Link an asset to a location and preserve service history. Review maintenance occurrences and exceptions before generating work orders. Inspection records preserve the version of the chosen template. Use inspections as operational checklists, not regulatory certifications. |
| Inventory & expenses | Post receipts, consumption, returns or documented adjustments. Standard valuation is an operational estimate. Do not enter an inventory posting again as an outside materials expense for the same cost. |
| Billing & profitability | Review completed unbilled work, create a billing record, and log partial receipts as received. Use reversal actions rather than editing financial history. Read cash, receivables, and modeled job results separately. Where the required costs are unknown, a complete margin cannot be inferred. |
| Settings & backup | Set the company, time zone and branding; confirm the workspace before previewing and restoring. Keep a verified backup before application or device maintenance. |

## Export, privacy, and recovery

Use the correct audience for reports. Customer-facing documents must not contain internal costs or margins; preview every document before sharing. Store exported reports and backups securely. CSV imports use mapping and preview; review rejects and duplicates before confirming. Competitor migration compatibility is not claimed.

The desktop build creates a portable **.pfbak** archive that includes supported attachments and can optionally be password protected. Losing the password can permanently prevent recovery. Password protection applies to backups only: the active database is not encrypted by FieldOps. A restore preview does not modify data; confirming restore replaces the selected workspace if its revision still matches. A demo backup is not a live restore. Uninstall/reinstall data retention is an intended behavior pending native validation.

Financial figures are operational analysis based on the records and assumptions supplied. FieldOps is not paid accounting, payroll, a bank connection, a certified tax-invoice system or individualized professional advice. For product questions, contact prismadigitalglobalcontact@gmail.com.
