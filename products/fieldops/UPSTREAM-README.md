# Prisma FieldOps 0.4.1 | Private integration candidate

Offline field-service management for Windows x64. This is a **private QA candidate**, not a commercial release or an in-place upgrade. The installer, user profile, registry entry, shortcuts and sample workspaces are separate from 0.1.0, 0.2.0, 0.3.0, 0.4.0 and the separate in-place upgrade test pair. Existing releases and the approved Prisma Digital logo are unchanged.

## Start with fictional data
- **Overview:** review the six priority indicators first. Open an indicator for its underlying records. In Performance & trends, choose a period and review the preceding period of the same length. Billing, revenue and receipts are different measures.
- **Schedule & dispatch:** choose Day to see professionals side by side, or Week to see a professional × day matrix. Select a scheduled block and use **Move or reassign visit** for a keyboard alternative to dragging. Capacity bands reflect configured hours and time off; unavailable or conflicting slots are not silently rescheduled.
- **Estimates:** use **Add line** and remove unused lines without losing other inputs. A saved estimate makes its base scope available as a reusable package. Choose **Add alternatives** for 2–6 mutually exclusive options, each with one or more lines, and optional add-ons. Export a proposal without recording acceptance. Select, review, and confirm customer acceptance manually; **Create work order** copies only selected lines once.
- **Purchasing & Inventory:** turn on purchasing in the isolated workspace to record supplier orders, deliveries/returns, transfers, reservations and counts in one ledger. These are local records, not orders sent to suppliers.
- **Service agreements & Inspections:** agreements add terms to recurring plans. Record renewals, warranties and returns separately. Use the visual inspector editor for sections and conditional fields; customer reports omit internal observations.
- **Reports:** build a private reusable layout or choose purchase commitments, supplier receipts/returns or available stock, or one of the existing dispatch and money reports. PDF and CSV use the active filters. Wide PDFs use landscape; customer reports omit internal costs.

## New in 0.4.1 QA
- Work orders are filtered and searched across the entire register, then shown 50 at a time with a direct page jump. The most recent records are still first.
- Keyboard focus returns to the task after a save; changed or removed actions fall back to the workspace instead of a different record.
- A retry clears the previous form error before validation, then presents any current error.

## New in 0.4.0
- Independently choose one option in each of up to three groups, with optional add-ons.
- Page through all appointment and professional records. Use keyboard-accessible controls to find a visit in a busy cell. Cross-page moves are available through the edit dialog.
- Review historical duration ranges and future capacity scenarios without promising outcomes or changing any appointments.
- Build a scoped operational report joining visits, job details and settlement data without counting revenue multiple times.
- Enable minimized tray notices separately, or leave them off. Closing the app exits it.
- The desktop no longer uses synchronous mixed-module loading. See `docs/COMPATIBILITY-040.md`.

## Introduced in 0.3.0
- **Operational intelligence:** compare observed visit durations with estimates, work capacity, quote outcomes, returns, profitability, bottlenecks and monthly history. A planning benchmark is not a promise.
- **Custom reports:** build a local layout from approved columns, filters, grouping, ordering and totals. External output always requires a customer scope.
- **Inspection logic:** combine numeric and presence rules with AND/OR, at the field or section level.
- **Currency:** select an operational currency before recording amounts. All amounts in a workspace share the same unit, with exact 0, 2 or 3 decimal places as applicable. No exchange conversion.
- **Local alerts:** review work and stock alerts; optional generic OS notifications remain off by default. No closed-app scheduler.
- **Safer replacement:** inspect a legacy archive, verify an encrypted preventive copy before replacing a saved Live workspace, and export a recovery copy. See `docs/MIGRATION-030.md`.

## Local browser evaluation
Run `python3 -m http.server 8765 --bind 127.0.0.1` here and open `http://127.0.0.1:8765`. The loopback server is for browser QA, not required by the standalone Windows application. Use **Open demo**. Browser storage is separate from the desktop. Native dialogs and protected backup/restore require the desktop application.

## Evidence
- `node --test tests/*.test.mjs`
- Set `CHROME_EXECUTABLE` to a compatible Chromium and `PLAYWRIGHT_MODULE` to the local Playwright path. Run `node --test qa/*-browser.cjs tests/*.browser.cjs` and `node qa/browser.cjs`. Selected tests need Poppler (`pdfinfo`, `pdftotext`).
- Set `FIELDOPS_FROZEN` to an extracted, unchanged 0.1.0 source folder; run `node --test qa/frozen-compat.cjs`.
- See `docs/WINDOWS-QA.md` for native checks; static packaging and Linux Chromium are not native Windows approval.
