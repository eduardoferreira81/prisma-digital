"""Verify the NSIS finish-page launch target against pinned setup payloads."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--setups", type=Path, required=True)
    parser.add_argument("--seven", type=Path, required=True)
    parser.add_argument("--work", type=Path, required=True)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    shell = (root / "shared/prisma-installer/modern-ui.nsh").read_text(encoding="utf-8")
    assert '!define MUI_FINISHPAGE_RUN "$INSTDIR\\app\\${PRISMA_PRODUCT}.exe"' in shell
    assert "!define MUI_FINISHPAGE_RUN_NOTCHECKED" in shell
    assert shell.index("MUI_FINISHPAGE_RUN_NOTCHECKED") < shell.index("!insertmacro MUI_PAGE_FINISH")
    records = json.loads((root / "qa/windows-final/evidence/round10/build-manifest.json").read_text(encoding="utf-8"))["records"]
    results = []
    with tempfile.TemporaryDirectory(prefix="optional-launch-", dir=args.work) as temp:
        for record in records:
            product = record["product"]
            if product not in ("fieldops", "changeorder", "billable"):
                raise ValueError("Unexpected product")
            script = (root / f"products/{product}/desktop/installer/setup.nsi").read_text(encoding="utf-8")
            match = re.search(r'^!define PRISMA_PRODUCT "([^"\\/]+)"$', script, re.M)
            if not match or "shared\\prisma-installer\\modern-ui.nsh" not in script:
                raise ValueError("Missing shared launch configuration")
            name = match.group(1) + ".exe"
            setup = args.setups / record["setup"]
            if sha(setup) != record["setupSha256"].lower():
                raise ValueError("Setup hash mismatch: " + product)
            dest = Path(temp) / product
            dest.mkdir()
            subprocess.run([str(args.seven), "e", str(setup), "-o" + str(dest),
                            ".staging\\" + name, "-y", "-bso0", "-bsp0"], check=True)
            exe = dest / name
            if not exe.is_file() or sha(exe) != record["exeSha256"].lower():
                raise ValueError("Launch payload mismatch: " + product)
            results.append({"product": product, "setupSha256": sha(setup),
                            "launchTarget": "app/" + name, "exeSha256": sha(exe),
                            "defaultChecked": False, "launchExecuted": False})
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
