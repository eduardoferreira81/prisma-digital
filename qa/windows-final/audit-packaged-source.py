"""Compare the actual packaged application code with the working source tree."""
import hashlib
import argparse
import json
from pathlib import Path, PurePosixPath
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "qa/windows-final/evidence/round10/build-manifest.json"
ROOT_CODE = {
    "fieldops": ["main.cjs", "preload.cjs", "protocol.cjs", "storage.cjs",
                 "qa-profile.cjs", "validators.cjs", "notifications-030.cjs"],
    "changeorder": ["main.cjs", "preload.cjs", "protocol.cjs"],
    "billable": ["main.cjs", "preload.cjs", "protocol.cjs"],
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def entries(node, prefix=""):
    for name, item in node["files"].items():
        if name in (".", "..") or "/" in name or "\\" in name or ":" in name or not name:
            raise ValueError("Invalid ASAR path")
        path = prefix + name
        if "files" in item:
            yield from entries(item, path + "/")
        else:
            yield path, item


def inspect(product, expected, archives):
    project = ROOT / "products" / product
    desktop = project / "desktop"
    archive = archives / product / "app.asar"
    with archive.open("rb") as stream:
        header = stream.read(16)
        marker, header_size, payload_size, json_size = struct.unpack("<4I", header)
        if marker != 4 or not 0 < json_size <= payload_size <= header_size <= 32 * 1024 * 1024:
            raise ValueError("Invalid ASAR header")
        tree = json.loads(stream.read(json_size))
        stream.seek(0)
        archive_hash = hashlib.file_digest(stream, "sha256").hexdigest()
        if archive_hash != expected.lower():
            raise ValueError(product + " ASAR hash mismatch")
        size = archive.stat().st_size
        files = dict(entries(tree))
        required = set(ROOT_CODE[product])
        prefix = "build/web/" if product == "fieldops" else "web/"
        web = project if product == "fieldops" else project / "web"
        if product == "fieldops":
            web_files = [web / "index.html"] + [
                q for folder in ("assets", "src") for q in (web / folder).rglob("*") if q.is_file()]
        else:
            web_files = [q for q in web.rglob("*") if q.is_file()]
        required.update(prefix + p.relative_to(web).as_posix() for p in web_files)
        missing = required - files.keys()
        if missing:
            raise ValueError(product + " missing " + ", ".join(sorted(missing)))
        metadata = files["package.json"]
        stream.seek(8 + header_size + int(metadata["offset"]))
        packaged_package = json.loads(stream.read(int(metadata["size"])))
        source_package = json.loads((desktop / "package.json").read_text(encoding="utf-8"))
        for key in ("name", "version", "main"):
            if packaged_package.get(key) != source_package.get(key):
                raise ValueError(product + " package metadata mismatch: " + key)
        checked = 0
        newline_normalized = []
        for name, item in files.items():
            if name in ROOT_CODE[product]:
                source = desktop / name
            elif name.startswith(prefix):
                source = web.joinpath(*PurePosixPath(name[len(prefix):]).parts)
            else:
                continue
            if item.get("unpacked") or "link" in item:
                raise ValueError(product + " unsupported ASAR member " + name)
            offset, length = int(item["offset"]), int(item["size"])
            start = 8 + header_size + offset
            if offset < 0 or length < 0 or start + length > size:
                raise ValueError(product + " invalid member bounds " + name)
            stream.seek(start)
            packaged, working = stream.read(length), source.read_bytes()
            if packaged != working:
                text = source.suffix.lower() in {".cjs", ".mjs", ".js", ".html", ".css", ".json", ".svg", ".txt"}
                if not text or packaged.replace(b"\r\n", b"\n") != working.replace(b"\r\n", b"\n"):
                    raise ValueError(product + " source mismatch " + name)
                newline_normalized.append(name)
            checked += 1
    return {"product": product, "asarSha256": archive_hash, "matchedSourceFiles": checked,
            "matchesAfterNewlineNormalization": newline_normalized}


def extract_and_inspect(records, setups, seven, work):
    with tempfile.TemporaryDirectory(prefix="source-audit-", dir=work) as temp:
        directory = Path(temp)
        for record in records:
            if record["product"] not in ROOT_CODE or Path(record["setup"]).name != record["setup"]:
                raise ValueError("Invalid build manifest entry")
            setup = setups / record["setup"]
            with setup.open("rb") as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != record["setupSha256"].lower():
                    raise ValueError(record["product"] + " setup hash mismatch")
            target = directory / record["product"]
            target.mkdir()
            subprocess.run([str(seven), "e", str(setup), "-o" + str(target),
                            r".staging\resources\app.asar", "-y", "-bso0", "-bsp0"], check=True)
        return [inspect(r["product"], r["asarSha256"], directory) for r in records]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--archives", type=Path,
                        help="Directory containing product/app.asar extracted from verified setups")
    source.add_argument("--setups", type=Path, help="Directory containing the round 10 setups")
    parser.add_argument("--seven", type=Path, help="Path to 7z.exe")
    parser.add_argument("--work", type=Path, help="Existing QA directory for temporary extraction")
    args = parser.parse_args()
    records = json.loads(MANIFEST.read_text(encoding="utf-8"))["records"]
    if args.setups:
        if not args.seven or not args.work:
            parser.error("--setups requires --seven and --work")
        results = extract_and_inspect(records, args.setups, args.seven, args.work)
    else:
        results = [inspect(r["product"], r["asarSha256"], args.archives) for r in records]
    print(json.dumps(results, indent=2))
