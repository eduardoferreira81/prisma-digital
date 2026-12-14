# Catalog CSV exchange (optional)

Use **Settings & backup → Cost catalog → Download CSV template**. Replace the example with your own materials, labor, equipment and other recurring costs. Save as UTF-8 CSV and choose **Import catalog CSV**. Confirm **Add previewed items** only once the file passes validation and the preview looks right. **Export catalog CSV** exports only the reusable cost catalog, not customers, orders, snapshots or attachments. Use a full `.pcobak` archive for workspace recovery.

| Header (in order) | Rule |
| --- | --- |
| `Category` | Materials, Labor, Equipment or Other (case-insensitive) |
| `Description` | 1–180 characters; duplicate matching ignores case and surrounding spaces within the same category |
| `Unit Cost` | Zero or positive, maximum 1 billion, up to two decimals, no grouping, formula, or currency symbol |
| `Currency` | Workspace currency code (for example USD or BRL); no conversion |

Both comma and semicolon field separators are supported with quoted fields, doubled quotes, and LF or CRLF. Decimal comma is supported in the semicolon variant only. The file must be at most 256 KiB, with at most 250 rows and no more than 250 saved catalog items total. Exact-price matches are skipped. A different unit cost for an existing category and description cancels the whole import; review it manually or use a different description. CSV never changes historical order lines or overwrites an existing catalog item. The preview lists the first 20 new rows and counts all rows to add and skip, and there is no write until confirmed. Import and export work locally.

Exports quote and escape fields. Formula-looking descriptions get a visible `Prisma text: ` prefix so that exported contents are text, not spreadsheet formulas. ChangeOrder reverses its prefix when re-importing matching escaped descriptions. As a separate precaution, do not execute macros or formulas from a third-party workbook used to prepare a CSV. The format follows [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) quoting conventions with the semicolon variant described above; see [OWASP CSV Injection](https://owasp.org/www-community/attacks/CSV_Injection) about spreadsheet handling.
