# FieldOps 0.1.0: inspections, imports and reporting

## Inspections

- `template.add` takes `{name,fields:[{key,label,type,required?}]}`; keys are unique stable identifiers (ASCII letters, digits and underscores; first character must be a letter). Up to 100 fields.
- `template.revise` takes `{id,name?,fields}` and only accepts the latest version ID. A revision receives its own ID; the template family, prior versions, and snapshots on existing inspections stay intact.
- `inspection.add` takes `{templateId,jobId,values,customerFacing?}`. A cancelled, draft or missing job is ineligible. The stored inspection includes the selected template version, field-definition snapshot, linked job/customer/location, and UTC completion timestamp.
- Supported types are text, notes, finite number, pass/fail (`pass` or `fail`), yes/no (Boolean), not applicable (`n/a`), and photography (unique list of IDs for image attachments owned by that work order). Blank optional fields are stored as absent answers; a valid zero or false is not blank. Photographs are linked metadata, not copied binary payloads.
- External inspection reporting requires opt-in when the inspection is recorded and an explicit selected customer. Opt-in includes all answers in the external report; exclude internal notes or use a dedicated customer template. Photo fields show a photo count in report/CSV; they do not embed the photo bytes.
- No inspections, acknowledgment or commercial documents confer certification, compliance or fiscal status.

## CSV

`previewImport(state,csv,{entity,map?})` accepts catalog or customer data. The mapping object is destination key → zero-based source column number or exact trimmed header. Omitting it performs normalized matching for known fields. The result has `headers`, resolved `map`, valid `rows:[{line,values}]`, `errors:[{line,message}]` and `canImport`. Header and row numbers are 1-based physical lines including multiline fields. Each import requires at least one valid row and zero errors.

| Dataset | Required | Optional |
|---|---|---|
| Catalog | name, kind | sku, unit, costCents, priceCents, estimatedMinutes, minimum, category |
| Customers | name | kind, billingAddress, contactName, email, phone, role |

- Catalog types: service, labor, material, equipment. Customer type: residential or commercial; defaults to residential. One contact may be provided per row; add additional contacts through the customer workflow.
- A missing rate is not zero. Monetary inputs here are nonnegative integer US cents with no currency symbols, separators or decimal points. Leading zeroes in SKUs remain as supplied.
- Preview uses the same reducers as actual imports. `csv.import` takes `{entity,csv,map?}`; it re-validates against the current state and only commits when every row passes. Cancellation is not committing. Duplicate rules include existing records and prior valid rows in that same CSV. Catalog identification uses a case-insensitive SKU, or type and normalized name for items without a SKU. Customer duplicate detection follows the Work module’s same-name and contact/address tests. Names alone are not globally unique.
- UTF-8 input including optional BOM, comma delimiters, CRLF/LF/CR rows and quoted fields are supported. Input capped at 5,242,880 JavaScript code units, 100 columns and 10,000 data rows. Malformed quotes, incompatible row width and ambiguous/duplicate headers are rejected. Competitor-specific file compatibility has not been validated.
- `csvExport(reportDTO)` writes listed columns in order and protects potentially formula-like strings by prefixing an apostrophe, even after whitespace and control characters. Native numeric values are emitted as numeric strings without that prefix. Reports label monetary columns; their CSV underlying values are integer cents. Formula-like source text is therefore intentionally not a byte-identical CSV round-trip. Catalog export can reimport supported fields but does not restore archived state or historical transactions; use backups for fidelity.

## Reports and scope

`report(state,key,filters?)` returns `{title,audience,columns,rows,parameters}`. Column kinds are `cents`, `percent`, or ordinary text/number. Caller escapes display values, formats currency for PDF, and shapes pagination. Monetary unknowns remain null in DTO and blank in CSV; no estimates are substituted for missing values. Public DTOs never include customer contact fields, internal costs, margin, payment data, notes not explicitly recorded as included inspection answers, or records from other customers.

| Area | Report keys | Date basis |
|---|---|---|
| Dispatch | daily-dispatch, weekly-schedule, team-workload | Visit start in workspace zone. Totals are scheduled duration of qualifying visits, no duplication into job financials. |
| Job workflow | open-work-orders, completed-work-orders, customer-history, asset-history | Completion (then start, then creation if not present). External history covers completed jobs only. |
| Maintenance | upcoming-maintenance | Next due date after applying scheduling exceptions. |
| Inspection | inspection-results, internal-inspections | Inspection completion in workspace zone. |
| Inventory and catalog | inventory-balances, inventory-movements, catalog | Valuation/balances and catalog are current snapshots; movement filter is event date. |
| Financial | job-costing, profitability, receivables, unbilled, expenses | Job completion/start/creation for job cost/profitability/unbilled; invoice issuance date for filtered current receivables; cost activity date for expenses. |

Date filters are inclusive date-only values using the configured IANA workspace zone. With no date filter, daily uses workspace today and weekly uses the current Monday–Sunday; weekly can also take explicit dates. Dispatch rows include accountable UTC timestamps. Use `customerId` for public reports and `assetId` to restrict customer asset records to one asset. `teamId` applies to visits/workload. `status` applies to work-order records, not visit status. Global stock snapshots do not imply customer stock ownership. Direct-cost reporting uses Finance's appraisal logic for completeness and reversals; inventory-driven costs appear through job costing, rather than duplicated as manually posted expenses. No cash deposits or payment services are performed.

## Evidence and limitations

Node/Linux tests in `tests/extras.test.mjs` cover revisions, required and typed answers, safe/exclusive attachments, CSV quoting, source-line diagnostics, formula defense, duplicate detection, invalid and transactional import, catalog export round-trip, external report isolation, date filtering, same-job multiple visits, incomplete cost suppression, and reconciliation through partial receipts and reversal. These tests do not validate PDF, printing or Windows. Renderers and native packaging are separate.

A selector-only run using Node v24.24.0/Linux x64 on AMD EPYC 9V74 returned 100,000 profitability rows from 100,000 completed work orders and 200,000 cost records. Expected and actual gross-result totals matched at 380,000,000 cents. Illustrative single-run wall time was 1,159.2 ms and peak process RSS was 282,764 KiB. This is not a persisted-workspace, UI or Windows performance claim.

The profitability report supports `groupBy: 'job' | 'customer' | 'category' | 'location' | 'month'`. A complete aggregate margin is withheld when any included completed job has unknown values. Group margins are computed from total result divided by total positive revenue, never by averaging per-job percentages. Professional workload is separate; this lane does not allocate whole-job revenue across employees.
