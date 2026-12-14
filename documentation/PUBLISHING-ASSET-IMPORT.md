# Prisma Digital — publishing asset import instructions

The following binary publishing assets were located in the Project Library and packaged for transfer to the Dell G7. Their SHA-256 values are recorded in `SHA256-MANIFEST.txt` inside `Prisma-Digital-Publishing-Assets-0.4.1.zip`.

## Included artifacts

- Handbook PDF 0.4.1 release candidate.
- Handbook EPUB 0.4.1 release candidate.
- Contractor Toolkit Clean workbook 0.4.1.
- Contractor Toolkit Demo workbook 0.4.1.

## Required repository locations

- PDF and EPUB: `products/profit-handbook/releases/0.4.1/`
- Workbooks: `products/profit-handbook/toolkit/0.4.1/`

## Codex import procedure

1. Download `Prisma-Digital-Publishing-Assets-0.4.1.zip` to the Dell G7.
2. Extract to a temporary intake directory.
3. Verify every file against `SHA256-MANIFEST.txt` before staging.
4. Inspect the PDF and EPUB metadata and confirm that the release candidate matches the intended manuscript version.
5. Inspect both workbooks for hidden sheets, external links, macros, embedded personal information and formula integrity. Do not modify the source artifacts during intake.
6. Preserve the exact bytes and filenames listed in the manifest. Do not overwrite a different version or artifact.
7. Commit the PDF, EPUB and both XLSX files into the required locations above. Keep the manifest beside the release artifacts.
8. Add an artifact README documenting version, intended use, known limitations, validation status, source checksums and relationship between the book and workbooks.
9. Run secret/privacy scans and inspect the staged diff before push.
10. Report commit SHA and each committed file's SHA-256.

## Git storage policy

Keep source code, editable documents, approved publication artifacts, product documentation, tests, changelogs and release manifests in this repository, organized by product and version. Do not store secrets, credentials, personal customer data, private operational exports, local machine state, or unrelated temporary files. Large installers and binaries should use GitHub Releases or Git LFS when justified; avoid bloating normal source history. Keep all versions immutable: new versions go in new versioned directories and prior releases are not silently replaced.

Importing files does not constitute QA approval or authorization to publish or sell them.