# Field service management application — 0.4.1 QA

FieldOps is the internal codename. This frozen Windows x64 QA candidate organizes requests, estimates, work orders, dispatch, maintenance, inventory, billing and operational profitability in a local workspace. Employee records are not synchronized accounts. No live GPS, bank/payment processing or certified tax invoicing is claimed.

- [User guide](docs/USER-GUIDE.md) · [Windows build](desktop/BUILD-WINDOWS.md)
- [Security and privacy design](docs/SECURITY.md) · [Source provenance](IMPORT-MANIFEST.md)
- [Existing audit captures and limitations](screenshots/)

![Full HD browser overview with fictional demo data](screenshots/18-overview-1920.png)

From this folder run `node --test tests/*.test.mjs`. Clean installation, SmartScreen and native update/rollback must be validated independently with isolated profiles. No QA finding should cause replacement of a buyer's workspace.
