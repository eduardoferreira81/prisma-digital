"""Read-only release evidence audit. Does not grant commercial or legal approval."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
QA = ROOT / "qa/windows-final"


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def check_setup(directory, record):
    name = record["setup"]
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._ -]*\.exe", name):
        raise ValueError("Invalid setup name")
    if not re.fullmatch(r"[a-fA-F0-9]{64}", record["setupSha256"]):
        raise ValueError("Invalid setup hash")
    file = directory / name
    if not file.is_file():
        return {"product": record["product"], "status": "missing"}
    actual = sha256(file)
    return {"product": record["product"], "sha256": actual,
            "status": "pass" if actual == record["setupSha256"].lower() else "fail"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--setups", type=Path, required=True,
                        help="Directory containing the three round 10 QA installers")
    args = parser.parse_args()
    checks = []
    commands = [
        ("maker-candidate", [sys.executable, "products/maker-profit-kit/verify-release-candidate.py"]),
        ("frozen-assets", [sys.executable, "qa/windows-final/verify-publication-assets.py"]),
    ]
    manifests = sorted((QA / "evidence").glob("*/manifest-sha256.json"))
    required = {"round" + str(n) for n in range(7, 16)}
    missing = sorted(required - {manifest.parent.name for manifest in manifests})
    for name in missing:
        checks.append({"check": "evidence-" + name, "status": "missing"})
    for manifest in manifests:
        commands.append(("evidence-" + manifest.parent.name,
                         ["node", "qa/windows-final/verify-evidence-manifest.cjs",
                          str(manifest.parent.relative_to(ROOT))]))
    for name, command in commands:
        result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True)
        checks.append({"check": name, "exitCode": result.returncode,
                       "status": "pass" if result.returncode == 0 else "fail"})
    build = json.loads((QA / "evidence/round10/build-manifest.json").read_text(encoding="utf-8-sig"))
    setups = [check_setup(args.setups, record) for record in build["records"]]
    print(json.dumps({"scope": "Integrity only; excludes legal, commercial and runtime approval",
                      "checks": checks, "setups": setups}, indent=2))
    return int({item["product"] for item in setups} != {"fieldops", "changeorder", "billable"}
               or len(setups) != 3 or
               any(item["status"] != "pass" for item in checks + setups))


if __name__ == "__main__":
    raise SystemExit(main())
