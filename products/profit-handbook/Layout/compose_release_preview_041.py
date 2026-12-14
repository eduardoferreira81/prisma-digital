"""Composite the approved Blueprint file without cropping or redrawing it."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
from hashlib import sha256
root=Path(__file__).resolve().parents[1]
art=root/'Artwork'
png=art/'Prisma_Handbook_Capa_Blueprint.png'
assert sha256(png.read_bytes()).hexdigest()=='b83643458204cf0cdee29dcf67b5834886e98b532a59a619cb9c95aa8761a902'
src=Image.open(png).convert('RGB')
assert src.size==(1400,2000)
root_fonts=Path('/usr/share/fonts/truetype/artifacts')
def font(size, serif=False, bold=False):
 f='Merriweather' if serif else 'Inter'
 return ImageFont.truetype(str(root_fonts/f.lower()/f'{f}_{"700Bold" if bold else "400Regular"}.ttf'),size)
def small(w): return src.resize((w,round(w*src.height/src.width)),Image.Resampling.LANCZOS)
small(150).save(art/'Cover-Thumbnail.png')
small(280).save(art/'Cover-Thumbnail-280.png')
canvas=Image.new('RGB',(1560,1060),'#EAF1F4')
d=ImageDraw.Draw(canvas)
main=small(600)
d.rectangle((88,118,112+600,118+main.height),fill='#CEDAE3')
canvas.paste(main,(76,96))
d.rectangle((765,307,1340,309),fill='#94ABB9')
d.text((770,243),'PRIVATE PROMOTIONAL PROOF',font=font(24,bold=True),fill='#20536C')
d.text((763,355),'The numbers',font=font(73,True,True),fill='#102337')
d.text((763,445),'behind the job.',font=font(73,True,True),fill='#102337')
d.text((771,583),'Two sample chapters: markup, margin,',font=font(28),fill='#264960')
d.text((771,628),'and a worked estimate.',font=font(28),fill='#264960')
canvas.save(art/'Handbook-Promo-Mockup.jpg',quality=95,subsampling=0)
canvas.resize((1092,742),Image.Resampling.LANCZOS).save(art/'Handbook-Promo-Preview.jpg',quality=95,subsampling=0)
