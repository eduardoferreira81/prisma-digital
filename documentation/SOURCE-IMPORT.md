# Prisma Digital — Source import instructions

The following source archives were located in the ChatGPT Project Library and their SHA-256 values were verified against the corresponding release manifests.

| Product | Version | Archive | SHA-256 | Target |
|---|---|---|---|---|
| FieldOps | 0.4.1 | Prisma-FieldOps-0.4.1-Source.zip | a7375624c1eb27f6b652158b25075840c0ca8bd65c3828bfc03e6a3afcb41217 | products/fieldops/ |
| ChangeOrder | 1.1.1 | Prisma-ChangeOrder-1.1.1-Source.zip | 9d2b8129898dc261bb0f71bdeb8cd5d16561eb1cab7640ff9c812dbe5c049e41 | products/changeorder/ |
| Billable | 0.3.0 | Prisma-Billable-0.3.0-Source.zip | 1df0cf414afee00e2b64532d1bd5d21e36b07e32e2fb1406380945da540935ee | products/billable/ |

## Important

The archives are not yet present in this Git repository. They were packaged together as Prisma-Digital-Source-Intake.zip for transfer to the Dell G7. The owner must place/extract that transfer bundle locally before Codex can import it.

## Codex import procedure

1. Locate Prisma-Digital-Source-Intake.zip in the local transfer/download folder.
2. Extract the three source archives into a temporary intake directory, not directly over product folders.
3. Verify each archive's SHA-256 against this table before extraction.
4. Inspect archive entries for secrets, credentials, real customer data, local machine state, and generated build artifacts. Do not commit any such material.
5. Extract the application source into its target directory. For ChangeOrder and Billable, remove the redundant top-level archive wrapper folder. For FieldOps, preserve its archive-relative layout.
6. Preserve source documentation, automated tests, license files and third-party notices.
7. Compare archive README/build instructions with the existing placeholder README and merge the useful product-specific information.
8. Run repository secret scanning and inspect the staged diff.
9. Commit and push the source import to this repository. Do not commit installers or large generated binaries; consider GitHub Releases separately after QA and release approval.
10. Report the commit SHA, imported file count, excluded files and reasons, and any import blockers.

Do not run release validation until source import and integrity checks are complete. Do not describe any product as approved for commercial release based solely on source import.
