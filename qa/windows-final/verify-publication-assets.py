"""Verify frozen Maker and Handbook release assets against their manifests."""
from pathlib import Path
import hashlib

root = Path(__file__).resolve().parents[2]
releases = (
    root / "products/maker-profit-kit/releases/1.0",
    root / "products/profit-handbook/releases/0.4.1",
)
failed = False
for release in releases:
    for line in (release / "SHA256SUMS.txt").read_text(encoding="utf-8-sig").splitlines():
        expected, name = line.split(None, 1)
        name = name.strip()
        target = release / name
        if Path(name).name != name or not target.is_file():
            print("MISSING", release.name, name)
            failed = True
            continue
        actual = hashlib.sha256(target.read_bytes()).hexdigest()
        ok = actual == expected
        print("PASS" if ok else "FAIL", release.name, name, actual)
        failed |= not ok
raise SystemExit(1 if failed else 0)
