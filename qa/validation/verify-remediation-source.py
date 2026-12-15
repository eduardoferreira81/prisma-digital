"""Verify SHA-256 for the exact tracked source files of the QA candidate branch."""
import argparse
import hashlib
from pathlib import Path, PurePosixPath
import subprocess

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MANIFEST = ROOT / "qa/reports/windows-2026-12-14/remediation-source.sha256"
ORIGINAL = "a5ccc6f9562c0789ef3121e89cc542d1134fe23a"


def digest(path):
    with path.open("rb") as fh:
        return hashlib.file_digest(fh, "sha256").hexdigest()


def checked_path(relative):
    path = PurePosixPath(relative)
    if not path.parts or path.parts[0] != "products" or ".." in path.parts or "\\" in relative:
        raise ValueError(f"Invalid product-relative path: {relative}")
    return ROOT.joinpath(*path.parts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Record changed product files from the committed QA candidate")
    args = parser.parse_args()
    if args.write:
        entries = subprocess.check_output(
            ["git", "diff", "--name-only", "--diff-filter=AM", "-z", ORIGINAL, "HEAD", "--", "products/"],
            cwd=ROOT,
        ).decode("utf-8").strip("\x00").split("\x00")
        rows = []
        for name in sorted(entries):
            path = checked_path(name)
            blob = subprocess.check_output(["git", "show", f"HEAD:{name}"], cwd=ROOT)
            sha256 = hashlib.sha256(blob).hexdigest()
            if digest(path) != sha256:
                raise ValueError(f"Working copy differs from committed source: {name}")
            rows.append(f"{sha256}  {name}\n")
        DEFAULT_MANIFEST.write_text("".join(rows), encoding="utf-8", newline="\n")

    count = 0
    errors = []
    for row in DEFAULT_MANIFEST.read_text(encoding="utf-8").splitlines():
        expected, name = row.split("  ", 1)
        count += 1
        path = checked_path(name)
        if not path.is_file() or digest(path) != expected:
            errors.append(name)
    if errors or not count:
        raise SystemExit("Missing or changed QA source: " + ", ".join(errors))
    print(f"{count} QA source file hashes match.")


if __name__ == "__main__":
    main()
