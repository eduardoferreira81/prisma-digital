# Repository intake status

This file records the source packages identified for migration into this repository. It is not evidence that source code has already been committed.

## Source candidates located

| Product | Candidate package | SHA-256 |
|---|---|---|
| FieldOps 0.4.1 | Prisma-FieldOps-0.4.1-Source.zip | `a7375624c1eb27f6b652158b25075840c0ca8bd65c3828bfc03e6a3afcb41217` |
| ChangeOrder 1.1.1 | Prisma-ChangeOrder-1.1.1-Source.zip | `9d2b8129898dc261bb0f71bdeb8cd5d16561eb1cab7640ff9c812dbe5c049e41` |
| Billable 0.3.0 | Prisma-Billable-0.3.0-Source.zip | `1df0cf414afee00e2b64532d1bd5d21e36b07e32e2fb1406380945da540935ee` |
| Profit Handbook 0.4.1 | PDF, EPUB, workbook and audit/ legal addendum archives identified | See Library release manifest; source manuscript package still requires identification |

## Import requirements

1. Obtain the exact source archive for each product and verify its SHA-256 against its release manifest.
2. Inspect archive paths before extraction. Reject secrets, credentials, real customer data, machine-specific files and unlicensed assets.
3. Extract source files into the matching `products/<slug>/` directory, removing only the archive's redundant top-level wrapper directory.
4. Preserve product-specific README, build instructions, tests, third-party notices, licenses and changelogs.
5. Keep installers and generated build outputs out of source directories. Use GitHub Releases for approved distributable binaries where appropriate.
6. Run static scans and product tests after import.
7. Record the source archive checksum, imported commit and exclusions in each product's `IMPORT-MANIFEST.md`.

## Current state

The repository was initially empty. The initial governance scaffold is being established first. Product source code is not yet present until the verified source packages are imported.
