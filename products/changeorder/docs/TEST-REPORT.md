# Prisma ChangeOrder 1.0 | Validation record (11 December 2026)

**Status: functional release candidate for independent audit. Not an approved release.** The core flows were exercised in the real browser app with synthetic records and the included loopback launcher.

| Scope | Result |
|---|---|
| Node tests on domain and storage | 15 passed with Chromium enabled. Exact cents, line rounding, margin/markup, approval snapshot, legal state set, invalid histories, partial bill and receipt, ledger totals, invalid backups, oversized/incorrect file types, CSV formula neutralization, and 10,000 synthetic orders. The bulk test is domain/validation, not a 10,000-order UI benchmark. |
| Chromium end-to-end · Chrome for Testing Headless Shell 159.0.8154.59, Linux | Passed. Demo is separate; customer, project and order created through UI; $80 cost plus 25% markup gives $100; recorded approval, completion, $60 billed and $15 received; checked $40 unbilled and $45 outstanding; attachment and ledger survive reload; UI backup restored into a fresh context; offline refresh; layout at 320/390 px; no unexpected network requests, JS or console errors. |
| Directory and order workflows in Chromium | Independent smoke checks passed: create/edit, proposed budget, archiving/restoration and scoped history, search/pagination, user text escaped, duplicate, invalid financial entries rejected, prices preserved after approval, attachments, explicit recovery/discard of unsaved Draft forms after reload. |
| Native print system in Chromium | All six report selections rendered as PDFs and had their headings validated. Long 96-row report retained first/last rows and repeated headers across nine pages. Two real PDF samples using demo data included. |
| IndexedDB and recovery | Real browser checked reload, two-tab concurrency (stale save rejected), and clean-profile restore preserving attachment bytes. Backup checksum corruption rejected without replacing records. |
| PWA | Manifest and Service Worker verified at loopback. Chromium CDP reported no installability errors; reload with offline simulation passed. Desktop install icon and a successful installed-window relaunch on Windows have not been verified. |
| Full Google Chrome, Microsoft Edge, Mozilla Firefox | Full Chrome and Edge processes could not start inside the available Linux command environment (blocked on browser startup); stock Firefox could not open a temporary WebDriver profile. A headless Chromium result is not a pass for those Windows browsers. |

## Reproduce
From the source root, use Node.js LTS. The production package does not need Playwright or Poppler. For browser testing, supply your own Playwright installation and Chrome executable:
```
PLAYWRIGHT_MODULE=/path/to/playwright CHROME_EXECUTABLE=/path/to/chrome node --test tests/domain.test.mjs tests/storage.test.mjs
PLAYWRIGHT_MODULE=/path/to/playwright CHROME_EXECUTABLE=/path/to/chrome node --test tests/app.e2e.cjs
PLAYWRIGHT_MODULE=/path/to/playwright CHROME_EXECUTABLE=/path/to/chrome node tests/reports.e2e.cjs
FIREFOX_BINARY=/path/to/firefox GECKODRIVER=/path/to/geckodriver python3 tests/firefox.e2e.py
```
The test launcher starts a short-lived loopback HTTP server. Run suites sequentially because they use the same port. Host PDF validation additionally requires Poppler.

## Audit gates before publishing
1. On a clean Windows profile, double-click the launcher and open the loopback address. Verify browser flows on desktop Chrome and Edge, and the same flows in Firefox. Do not clear any existing real profile data during testing.
2. Install from browser UI where supported, then reopen from the desktop icon without network access; separately verify regular browser operation. Do not equate an install icon or no diagnostics errors with a completed install test.
3. Restore a known backup with an attachment into a clean profile and confirm $100 approved, $60 billed, $15 received, $40 unbilled and $45 outstanding. Export a PDF and CSV. Use the enclosed synthetic example; do not upload private client data.
4. Only after launch approval: verify Hotmart downloadable-program delivery end-to-end inside the authorized producer account. No listing, purchase, offer, price, commission, or hosted site was created during this build.
