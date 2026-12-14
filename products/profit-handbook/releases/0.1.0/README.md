# Editorial Review 0.1.0: historical files

This folder preserves the first editorial review, not a commercial edition. Both versions of its PDF are preserved separately because their original bytes differ:

- **Standalone PDF:** the independently delivered file, dated December 12, 2026. It includes an embedded ChatGPT Content Credentials attachment.
- **Audit-copy PDF:** the 109-page file stored inside the original 0.1.0 audit ZIP. It matches the PDF entry in that ZIP's original release manifest. It has no embedded file.

Both PDFs are 7 × 10 in. Their extracted layout text and the rendered pixels of all 109 pages matched in the archive check (MuPDF at 72 dpi). That verifies the visible content under this test; it does not make the files binary-identical or establish that the attachment is their only structural difference.

The EPUB and two workbooks are byte-for-byte copies of the matching entries in the original audit ZIP and were checked against its manifest. SHA256SUMS.txt checks the five unmodified files preserved here. The original audit ZIP (SHA-256 `173cbd393299f4c71035f7828d4ca761041f2e5b806441a76b37a8ea15ffa348`) is not included. The full original edit tree is tracked separately as a provenance recovery task; this archive does not overwrite the 0.4.1 candidate.
