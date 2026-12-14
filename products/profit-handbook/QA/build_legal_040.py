"""Create stand-alone counsel ZIP only from the verified private 0.4.0 edition.
Usage: python QA/build_legal_040.py <directory-with-canonical-standalones>
Does not transmit or publish. Run after Library byte normalization, if any.
"""
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
import sys

root = Path(__file__).resolve().parents[1]
if len(sys.argv) != 2:
    raise SystemExit(__doc__)
canonical = Path(sys.argv[1]).resolve(strict=True)
output = root / "Releases/Prisma-Handbook-Editorial-Review-0.4.0-Legal-Review.zip"
tmp = output.with_suffix(".tmp")
release = sorted((root / "PDF").glob("*.pdf"))
release += sorted((root / "EPUB").glob("*.epub"))
release += sorted((root / "Worksheets").glob("Prisma-Contractor-Toolkit-*.xlsx"))
if len(release) != 4 or sorted(x.suffix for x in release) != [".epub", ".pdf", ".xlsx", ".xlsx"]:
    raise SystemExit(f"Expected canonical PDF, EPUB, Clean and Demo; found {release}")
official = {}
for p in release:
    c = (canonical / p.name).read_bytes()
    if c != p.read_bytes():
        raise SystemExit(f"Binary mismatch against the standalone delivery: {p.name}")
    official[p.relative_to(root).as_posix()] = c

files = set(release)
files.add(root / "README.md")
for name in ("Manuscript", "Commercial", "Research", "Editorial Standard",
             "Artwork", "Illustration Briefs", "Worksheets"):
    for p in (root / name).rglob("*"):
        rel = p.relative_to(root)
        if (p.is_file() and not p.is_symlink() and p.suffix not in (".zip", ".tmp", ".pyc")
                and not any(s.startswith(".") or s in ("previews", "__pycache__") for s in rel.parts)):
            files.add(p)
for p in (root / "QA").iterdir():
    if p.is_file() and not p.is_symlink() and ("040" in p.stem or p.suffix == ".json"):
        files.add(p)
required = [
    "QA/JURIDICO-HANDOFF-040.md", "QA/RELATORIO-RISCO-JURIDICO-040.md",
    "QA/RELATORIO-FINANCEIRO-040.md", "QA/ORIGINALIDADE-040.md",
    "QA/PROCEDIMENTO-ERRATAS-040.md", "QA/PASSAGEM-D-040.md",
    "Artwork/ASSET-LICENSES.md", "Manuscript/Complete-Manuscript.md",
    "Commercial/Listing-and-Launch-DRAFT.md", "Research/EVIDENCE-REGISTER.md",
]
absent = [x for x in required if root / x not in files]
if absent:
    raise SystemExit(f"Counsel files not ready: {absent}")

manifest_name = "SHA256-LEGAL-REVIEW-0.4.0.txt"
rows = []
with ZipFile(tmp, "w", compression=ZIP_DEFLATED, compresslevel=8) as z:
    for p in sorted(files):
        n = p.relative_to(root).as_posix()
        data = p.read_bytes()
        rows.append((sha256(data).hexdigest(), n))
        z.writestr(n, data)
    z.writestr(manifest_name, "".join(f"{digest}  {n}\n" for digest, n in rows))
with ZipFile(tmp) as z:
    if z.testzip() is not None or set(z.namelist()) != {n for _, n in rows} | {manifest_name}:
        raise SystemExit("Invalid ZIP structure or archive membership")
    for d, n in rows:
        if sha256(z.read(n)).hexdigest() != d:
            raise SystemExit(f"Archive SHA-256 mismatch: {n}")
    for n, data in official.items():
        if z.read(n) != data:
            raise SystemExit(f"Archive canonical mismatch: {n}")
tmp.replace(output)
print(f"Legal-review ZIP: {len(rows)} validated files; all four official standalones identical.")
print(f"{sha256(output.read_bytes()).hexdigest()}  {output.name}")
