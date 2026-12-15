"""Render NSIS 24-bit assets from the approved, untouched PNG. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

directory = Path(__file__).resolve().parent
original = Image.open(directory.parents[1] / "branding" / "prisma-digital-original.png").convert("RGB")


def render(name, size, logo_size, y, rule=False):
    color = original.getpixel((0, 0))
    canvas = Image.new("RGB", size, color)
    logo = original.copy()
    logo.thumbnail(logo_size, Image.Resampling.LANCZOS)
    canvas.paste(logo, ((canvas.width - logo.width) // 2, y))
    if rule:
        draw = ImageDraw.Draw(canvas)
        draw.rectangle((0, canvas.height - 4, canvas.width - 1, canvas.height - 1), fill=(0, 200, 255))
    canvas.save(directory / name, format="BMP")


render("wizard.bmp", (164, 314), (136, 150), 76, rule=True)
render("header.bmp", (150, 57), (46, 49), 4)
