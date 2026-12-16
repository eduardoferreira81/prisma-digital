# Release gate for spreadsheets and toolkits

The functional baseline is Excel Desktop, Excel Web, Google Sheets and LibreOffice Calc. Apple Numbers is exploratory. Verify the original bytes first; save editable disposable copies separately by engine. Do not upload commercial source or personal data to an account service without authorization. Never feed a converted file back into the frozen release.

Use original, macro-free files; reject VBA, ActiveX, Power Query, mandatory add-ins, external links, and platform-exclusive formulas for core workflows. Treat native validation/protection/chart support as an item to test, not as a blanket guarantee. Visual variants may differ by platform, but data entry, rules, calculations, navigation and results must remain operational. A converted workbook losing protection must not be sold as protected.

| Capability | Test per engine and round trip |
| --- | --- |
| Input/validation | Normal, blank, invalid, duplicate, limit, stock and currency cases; note if invalid input is blocked or only flagged. |
| Formula/date | Recalculate single-digit ISO dates, ranges, empty periods, decimals, rounding and independently reconciled summaries. Compare display and stored values. |
| UI | Dashboard, known hyperlinks, edit cells, appropriate regions and headings; inspect charts, validation, format, freeze panes and protection. |
| Save/reopen | Export a disposable copy; reopen it in each mandatory engine; compare results, formulas, editability, formatting, and warnings. Register SHA-256 for every input and output. |

Record each row with engine/version/locale, exact file hash, feature and case, expected and observed result, and evidence. Outcomes: tested/approved, partially tested, compatible with listed limitations, or unsupported. Use not tested with no evidence. Do not remove a property that prevents buyers from altering formulas without first designing and testing an interoperable replacement; never market password/protection as security.
