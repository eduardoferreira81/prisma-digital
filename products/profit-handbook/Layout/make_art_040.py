"""0.4 cover, thumbnail and promo plate; no external visuals or brand redrawing."""
from pathlib import Path
from hashlib import sha256
from PIL import Image, ImageDraw, ImageFont
import json
R=Path(__file__).resolve().parents[1]
A=R/'Artwork'; F=A/'Figures'
fontroot=Path('/usr/share/fonts/truetype/artifacts')
def font(n,serif=False,bold=False):
    fam='Merriweather' if serif else 'Inter'
    return ImageFont.truetype(str(fontroot/fam.lower()/f'{fam}_{"700Bold" if bold else "400Regular"}.ttf'),n)
def txt(d,p,s,size,color,ser=False,bold=False):
    d.text(p,s,font=font(size,ser,bold),fill=color)
navy='#091525'; cream='#F8F5ED'; blue='#86C8E1'; soft='#AEC3D2'; muted='#29485C'; orange='#FFC08A'
logo=A/'prisma-digital-original.png'
assert sha256(logo.read_bytes()).hexdigest()=='8f4ac9cb068227cc96f722f58f05b099241f109ff107ec96d61a24acfa18fda7'
im=Image.new('RGB',(2100,3000),navy); d=ImageDraw.Draw(im)
# A dark pavilion for the existing room study, not a stock building or graph.
src=Image.open(logo).convert('RGB')
# Match the identity asset’s own navy behind the original rectangular pixels.
logo_navy=src.getpixel((0,0))
for y in range(274,2860):
    fac=max(0,1-abs(y-2100)/1850)
    col=tuple(round(a+(b-a)*fac*.66) for a,b in zip((9,21,37),(18,43,64)))
    d.line((0,y,2099,y),fill=col,width=1)
txt(d,(155,153),'PRISMA DIGITAL   /   FIELD LIBRARY',41,blue,bold=True)
d.line((153,246,1945,246),fill='#4B7589',width=4)
for row,label in enumerate(['The Small',"Contractor’s",'Profit Handbook']):
    size=[169,180,185][row]
    while d.textlength(label,font=font(size,True,True))>1780:size-=1
    txt(d,(146,334+row*208),label,size,cream,True,True)
d.line((157,981,364,981),fill=orange,width=7)
txt(d,(154,1050),'Estimating Job Prices, Tracking Costs,',67,'#DFEAF0')
txt(d,(154,1144),'and Understanding Profit',67,'#DFEAF0')
# Axonometric cutaway of an ordinary framed room, drawn in-house.
x0,y0=475,2360
def q(x,y,z=0):return (round(x0+27*x+16*y),round(y0-7*x+11*y-23*z))
def l(a,b,col=blue,w=6):d.line((q(*a),q(*b)),fill=col,width=w)
def shape(points,col,line=muted,w=4):
    p=[q(*v) for v in points]; d.polygon(p,fill=col);d.line(p+[p[0]],fill=line,width=w)
shape([(0,0),(40,0),(40,22),(0,22)],'#102638')
for j in range(0,41,4):l((j,0),(j,22),muted,3)
for j in range(0,23,2):l((0,j),(40,j),muted,3)
shape([(0,0),(40,0),(40,0,29),(0,0,29)],'#102235')
for x in range(0,41,4):
    l((x,0,0),(x,0,29),blue if x<32 else '#4D7690',5)
l((0,0,29),(40,0,29),blue,8)
l((0,0,27),(40,0,27),blue,5)
l((0,0,0),(40,0,0),blue,7)
shape([(0,0),(0,22),(0,22,29),(0,0,29)],'#142C41',blue,6)
for j in range(0,23,4):l((0,j,0),(0,j,29),'#41657E',4)
for j in range(0,23,4):l((0,j,29),(40,j,29),'#527A93',5)
shape([(0,0,29),(29,0,29),(29,8,29),(0,8,29)],'#244459',blue,7)
l((12,0,0),(12,12,0),orange,10)
l((12,12,0),(32,12,0),orange,10)
l((32,12,0),(32,12,6),orange,5)
d.line((153,2679,1945,2679),fill='#4B7589',width=4)
# Exact unaltered approved bitmap at native dimensions; no re-created mark.
d.rounded_rectangle((154,2721,340,2920), radius=14, fill=logo_navy)
# Source is composited at full proportions. Downsample only in the composite.
badge=src.resize((165,179),Image.Resampling.LANCZOS)
im.paste(badge,(165,2731))
txt(d,(397,2768),'EDITORIAL REVIEW 0.4.0',48,cream,bold=True)
txt(d,(399,2839),'PRIVATE PROOF',35,blue,bold=True)
im.save(A/'Handbook-Cover-Proof.jpg',quality=96,subsampling=0,dpi=(300,300))
im.resize((150,214),Image.Resampling.LANCZOS).save(A/'Cover-Thumbnail.png')
pr=Image.new('RGB',(1450,1080),'#E8EFF2'); z=ImageDraw.Draw(pr)
pr.paste(im.resize((650,929),Image.Resampling.LANCZOS),(72,68))
txt(z,(783,318),'PRIVATE EDITORIAL PROOF',28,'#255D72',bold=True)
txt(z,(783,410),'The numbers',62,navy,True,True)
txt(z,(783,499),'behind the job.',62,navy,True,True)
z.line((783,625,1310,625),fill='#6A8A9D',width=2)
txt(z,(783,678),'Handbook and practice worksheets',29,navy)
pr.save(A/'Handbook-Promo-Preview.jpg',quality=94,subsampling=0)
# Separate promotional mockup, using the same approved cover and no render assets.
m=Image.new('RGB',(1500,1100),'#E8EFF2'); md=ImageDraw.Draw(m)
face=im.resize((626,894),Image.Resampling.LANCZOS)
mock=Image.new('RGB',(690,970),'#E8EFF2'); z=ImageDraw.Draw(mock)
z.polygon([(31,26),(650,26),(673,54),(673,920),(634,953),(31,923)],fill='#B9CAD4')
z.polygon([(650,26),(673,54),(673,920),(650,921)],fill='#CDDCE4')
mock.paste(face,(22,24))
m.paste(mock,(38,62))
md=ImageDraw.Draw(m)
txt(md,(820,235),'PRIVATE EDITORIAL PROOF',28,'#265D71',bold=True)
txt(md,(820,342),'A field guide',69,navy,True,True)
txt(md,(820,443),'to job finances',69,navy,True,True)
md.line((822,583,1360,583),fill='#819BA9',width=2)
txt(md,(822,638),'Illustrated handbook and practice worksheets',27,navy)
m.save(A/'Handbook-Promo-Mockup.jpg',quality=94,subsampling=0)
