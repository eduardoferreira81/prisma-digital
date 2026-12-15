"""Validate the public release, and optionally the three authorized private annexes.

Run with --private-dir only against a local authorized folder. Never uploads or
extracts private content. The original release manifest is read, not rewritten.
"""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "Releases" / "SHA256-Release-Candidate-0.4.1.txt"
PUBLIC = ROOT / "releases" / "0.4.1"


def digest(data):
    return sha256(data).hexdigest()


def entries(data):
    return [(digest_value, name) for digest_value, name in
            (line.split("  ", 1) for line in data.splitlines() if line)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--private-dir", type=Path)
    args = parser.parse_args()
    rows = entries(MANIFEST.read_text(encoding="utf-8"))
    assert len(rows) == 7 and len({name for _, name in rows}) == 7
    public = entries((PUBLIC / "SHA256SUMS.txt").read_text(encoding="utf-8"))
    assert set(public) == {(expect, name) for expect, name in rows if (PUBLIC / name).is_file()}
    assets = {}
    archives = []
    for expected, name in rows:
        path = PUBLIC / name
        if not path.is_file():
            if args.private_dir is None:
                print(f"Private annex not verified: {name}")
                continue
            path = args.private_dir / name
        actual = digest(path.read_bytes())
        assert actual == expected, (name, actual, expected)
        if path.suffix == ".zip":
            archives.append(path)
        else:
            assets[name] = actual
    print(f"{len(assets)} individual SHA-256 hashes verified.")
    if args.private_dir:
        assert len(archives) == 2 and len(assets) == 5
    for path in archives:
        with ZipFile(path) as bundle:
            names = bundle.namelist()
            assert len(names) == len(set(names)) and bundle.testzip() is None
            inner = entries(bundle.read("SHA256SUMS.txt").decode("utf-8"))
            assert len(inner) + 1 == len(names)
            assert set(names) == {name for _, name in inner} | {"SHA256SUMS.txt"}
            matches = {}
            for expected, name in inner:
                actual = digest(bundle.read(name))
                assert actual == expected, name
                leaf = name.rsplit("/", 1)[-1]
                if leaf in assets:
                    assert leaf not in matches and actual == assets[leaf], leaf
                    matches[leaf] = actual
            assert matches == assets
        print(f"{path.name}: package SHA-256 and {len(inner)} member hashes verified; "
              "the five individual binaries match byte for byte.")


if __name__ == "__main__":
    main()
