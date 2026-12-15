# Historical software sources

These are engineering candidates, not released products or installers. The
archive branch is separate from `main`. A version is an immutable commit
link, not the moving branch tip. Each recovery of the same product changes
the same archive directory so Git, not copied parallel directories,
maintains the history. Earlier imports never replace the current product.

## Prisma Billable

| Version | Archived source | Original Git commit | Original author time | Host test |
| --- | --- | --- | --- | --- |
| 0.1.0 | [36 original files and SHA-256 manifest](https://github.com/eduardoferreira81/prisma-digital/tree/bb4a5413e5dd4adf4c083705ffc4ecfd4ba117b9/history/billable) | `20acda20432e4aac245f6997f47e99f94f88646e` | 2026-12-11 21:21:52 UTC−03 | 34 passed, one skipped |
| 0.2.0 | [51 original files and SHA-256 manifest](https://github.com/eduardoferreira81/prisma-digital/tree/c72ca3bcb5c96f4ff17a950b100d692bd3c5fbb5/history/billable) | `591f801524cb9691faf7cb8e4c78b39e5d4ee983` | 2026-12-11 22:09:14 UTC−03 | 51 passed, one skipped |
| 0.3.0 | [Current source intake](../products/billable/IMPORT-MANIFEST.md) | Listed separately in the source intake | See intake | See candidate QA |

See each archive's `PROVENANCE.md` and `RESTORE.md`. The edition-specific
build and test inputs were compared byte for byte with the source Git
objects. The tests used Node 24 on Linux and do not establish native Windows
installation, upgrade or rollback. Archived dependencies are not a current
security baseline. Use synthetic data only.

The recovery excludes release binaries, distribution ZIPs, private QA
evidence and commercial drafts. It does not reconstruct original author
commits in the public repository or publish the original Git ancestor history.
No public release tag has been created. Archived editorial attachments and
the remaining historical ChangeOrder and FieldOps sources still require
independent intake; they are not implied by the inventory.
