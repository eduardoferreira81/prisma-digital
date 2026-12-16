"""Derive QA app icons from the pinned Midnight Premium lockup, without redrawing it."""
import argparse
import hashlib
import io
import struct
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "branding/prisma-digital-original.png"
SHA256 = "8f4ac9cb068227cc96f722f58f05b099241f109ff107ec96d61a24acfa18fda7"
SIZES = (16, 20, 24, 32, 40, 48, 64, 96, 128, 256)
PRODUCTS = {"fieldops": "assets", "changeorder": "web/assets", "billable": "web/assets"}


def render():
    source = SOURCE.read_bytes()
    if hashlib.sha256(source).hexdigest() != SHA256:
        raise SystemExit("Original artwork does not match the approved SHA-256")
    lockup = Image.open(io.BytesIO(source)).convert("RGB")
    crop = lockup.crop((31, 0, 221, 190))
    frames = []
    for size in SIZES:
        edge = round(size * 0.83)
        margin = (size - edge) // 2
        canvas = Image.new("RGBA", (size, size), (1, 8, 23, 255))
        canvas.paste(crop.resize((edge, edge), Image.Resampling.LANCZOS), (margin, margin))
        png = io.BytesIO()
        canvas.save(png, "PNG")
        frames.append(png.getvalue())
    offset = 6 + 16 * len(SIZES)
    entries = []
    for size, png in zip(SIZES, frames):
        entries.append(struct.pack("<4B2H2I", size % 256, size % 256, 0, 0, 1, 32, len(png), offset))
        offset += len(png)
    ico = struct.pack("<HHH", 0, 1, len(SIZES)) + b"".join(entries + frames)
    icon = Image.open(io.BytesIO(ico))
    assert icon.ico.sizes() == {(size, size) for size in SIZES}
    for size, frame in zip(SIZES, frames):
        assert icon.ico.getimage((size, size)).tobytes() == Image.open(io.BytesIO(frame)).tobytes()
    return ico, frames[-1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    check = parser.parse_args().check
    ico, png = render()
    for product, asset_dir in PRODUCTS.items():
        base = ROOT / "products" / product
        for relative, content in (("desktop/build/icon.ico", ico), (f"{asset_dir}/prisma-app-icon.png", png)):
            target = base / relative
            if check:
                if target.read_bytes() != content:
                    raise SystemExit(f"Derived icon mismatch: {product}/{relative}")
            else:
                target.write_bytes(content)
    print(f"Three matched ICO sets: {len(SIZES)} decoded frames; original artwork unchanged.")


if __name__ == "__main__":
    main()
