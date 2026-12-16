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

## Protection test before changing a generator

Use a synthetic fixture with one editable cell, one locked formula and an independent expected result. Test direct XLSX Office editing separately from native Sheets conversion; [Google's documentation](https://support.google.com/docs/answer/1218656?hl=en) distinguishes those modes. Use an authorized test editor: press an actual edit on each cell, record whether it is blocked, warns, or succeeds, then export and reopen in the other engines. Record original and converted protection settings and automation results. Retaining flags alone does not prove edit enforcement, and formula visibility or warnings are not a substitute for a lock. Do not upload real workbooks or user records for the synthetic test.

## Handbook 0.4.1: isolated Calc double save, 16 December 2026

A tiny CSV→XLSX control succeeded with a fresh writable profile. The previous exit 137 remains unexplained. Two exact frozen XLSX files were then opened and resaved to a separate directory, and those new files were opened and resaved again with a new profile. LibreOfficeDev 26.8.0.0.alpha0, Linux; no change to either source file.

| Variant | Original (SHA-256) | First save | Second save |
| --- | --- | --- | --- |
| Clean | `7a26af365e68fa9054db20378d01046979a05064036fb1816e22618cd3999e4d` | `12caa572f70a48c9ff70b159621301688f8d99d32e7575fe28e526b428be4af2` | `641f5a8f63cf038b49f5ababa131d5aeb96bf1f18ddb05878fcf9795c9feabb7` |
| Demo | `67e54602425b734187e3b7a8843c7c0fea08367603afe12e909050b0dd9aece6` | `4e5b32edc7d0285a08f70010e926d8f10727199d1ca449c94bbd1804b8a01f50` | `a62af35662216a85fa09e824122a8cb1e9ee3d9ae4a83c90bc9b291e5c4b280b` |

For **each pass**, all 322 formula cells per variant had the same cached result as the original (numeric comparison with relative tolerance 1e-10 and absolute tolerance 1e-9; non-numeric values exact). All sheets kept their protected/unprotected flag, number of validation rules, number of conditional-format ranges and freeze panes. Locks on the populated non-formula cells matched (Clean 321, Demo 456). This test did not perform manual editing, compare the full validation/format definitions, verify the flag on every empty or formula cell, or test retail Calc. It does not negate the prior Sheets conversion loss or qualify Excel Web, Excel Desktop or Maker's separate QA workbooks.

Repeat with `soffice -env:UserInstallation=file:///path/to/fresh/profile --headless --convert-to 'xlsx:Calc MS Excel 2007 XML' --outdir /path/to/new/out /path/to/input.xlsx` from a separate working folder; the input and output directories must differ. Hash both, then repeat with the first output as input and a new profile. Compare coordinate→cached value maps for all formula cells and capture the editing tests separately.

## Maker Profit Kit 1.0 official QA: isolated Calc double save, 16 December 2026

The Clean and Demo outputs from the official generator were opened and resaved as XLSX, then reopened and resaved again, each in an isolated writable LibreOfficeDev 26.8.0.0.alpha0 profile on Linux. The original hashes were verified before opening. The prior exit 137 did not recur in this run; its cause is unknown.

| Variant | Official QA input SHA-256 | First save SHA-256 | Second save SHA-256 |
| --- | --- | --- | --- |
| Clean | `f7e4a11295048fafdeb195f6663e5b1e9c8ddfdcd44095e56b416f48c10ee54e` | `156c1903bbe223832d5480c983ed527ca7a959e2c5ad8959468f98b3edd60125` | `e0975d180ba4541a02651fca9f4d31529d9422cb0d59b1c820a20fa3159af920` |
| Demo | `6bf7f8aa6da137308f2a9d27deea75aac2e56a05c21a8a93417bf16b022d8467` | `c6e02c00d006dd7a62857bc4539360aad04ecc252ccf374843a7c5718faf4202` | `3fd6de9a3ec1e7267da2295ba37229b637de35d6c100f02d17eb2f2556b30b35` |

All 3,436 formula cached values per variant matched at each pass using the same numeric tolerances as the Handbook run. The five data-validation rules by count, six conditional-format range groups by count, freeze panes and lock flags on populated non-formula cells (104 Clean, 169 Demo) did not change. The original Maker sheets were **not sheet-protected**; cell flags do not demonstrate protection, and none was added. The test does not qualify validation enforcement or editing, check visual display including localized dates, compare every definition, or prove equivalence with Excel Web, Excel Desktop, Google Sheets or retail Calc. The exported copies are evidence only, not release replacements.
