# Historical source archive verification

Verified on 2026-12-16 against the preserved delivery manifests and, where available, original authoring Git objects. These are source candidates, not new releases, current source snapshots or runnable Windows evidence. No original archives, executables, private audit packets or raw historic Git objects are included here.

| Product and candidate | Original source ZIP SHA-256 | Regular files checked | Original Git commit (author timestamp) |
|---|---|---:|---|
| FieldOps 0.1.0 | `d69431ce3c1f58f48c52cce125e13e600aedacc8ac4f35e1a6248acad8de6138` | 49/49 matched Git | `2fc1b92003fecad4f0d89d68add73b66867f6450` (2026-12-12T16:46:46-03:00) |
| FieldOps 0.2.0 | `01773bea0c94e4d2141e1ae5880391d443b90f1ea8c19d9b25dffc619a1dd66f` | 96 ZIP entries | No original commit verified |
| FieldOps 0.3.0 | `8aaff42c1e54c9dcd94e25779bd14d1c20c4a96e501130e804f8b2924ad91a70` | 130 ZIP entries | No original commit verified |
| FieldOps 0.4.0 | `707c9ec34efd858307841f5597655c2b712c3c48b7f40b08efe974fa79a591b7` | 155 ZIP entries | No original commit verified |
| ChangeOrder 1.0, first delivery | `cd20d4223b798bf007736729edf1e7cedc6062596c6a0fb26bb4c1c051f0ae3a` | 68/68 matched Git | `c752da9d8652e752c7d92e3726f4aa73474dbfea` (2026-12-11T18:43:55-03:00) |
| ChangeOrder 1.0, revised delivery | `9ee3f8b7c9df610633a9823500862379154ba1b42aa744aa42c19882f0899a18` | 68/68 matched Git | `bd3e15efede12b428da970f6d9fac84a4335c6a3` (2026-12-11T18:44:20-03:00) |
| ChangeOrder 1.0.1 | `e109dd1d06bcccf967a070bbfd52cc758e7e3ed3bd5d05ef2ecc39742c3f1a64` | 71/71 matched Git | `26669accf5c784490725fb0ca109d1d0075f344a` (2026-12-11T19:12:25-03:00) |
| ChangeOrder 1.1.0 | `56db93ed5baa84681c3795fe38a364af416d3d611877f59c3eafeb7fbb71bc68` | 94/94 matched Git | `cacaa143fa9fb95e9fa18680e7644051fc3dd321` (2026-12-11T19:41:00-03:00) |
| ChangeOrder 1.1.1 | `9d2b8129898dc261bb0f71bdeb8cd5d16561eb1cab7640ff9c812dbe5c049e41` | 109/109 matched Git | `511c49881e9c9b1e7d4c8d5fbd08d20065ee9194` (2026-12-11T19:54:58-03:00) |

All nine computed ZIP hashes agreed with their original delivery manifests. Their contents passed the ZIP CRC check and contained no duplicate case-folded member paths, absolute paths, parent traversal segments or symlinks. Directory entries are not included in the counts. For the six authoring matches, remove only the archive's enclosing product directory, then compare each file's Git blob ID with the corresponding path from `git ls-tree -r <commit>`. This proves the archived members match those objects; it does not say the ZIP contains the complete tree. Commit timestamps are author timestamps, not publication timestamps.

The two 1.0 downloads share the same filename. Verify the SHA-256 before using either; neither replaces the other. The 1.1.0 implementation commit `b49bf8f` is not the archival source match: the distributed source matches `cacaa143`. The three later FieldOps candidates retain archive-level provenance only. The FieldOps 0.4.1 QA history remains separately tracked and is not an original 0.4.0 archive.

If a native migration test is explicitly reopened, the evidence above identifies the sources to look for; it does not verify Windows installer identity, compatibility or migration results. Preserve original candidates and use isolated, fictional workspaces. Before any code import, review selected files for private content, license, credentials and asset provenance; no tags until the applicable public trees can be identified without overstating completeness.
