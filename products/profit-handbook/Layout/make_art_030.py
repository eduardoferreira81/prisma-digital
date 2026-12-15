"""Original cover and field sketches; no external visuals or brand redrawing."""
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
txt(d,(153,148),'PRISMA DIGITAL  /  FIELD LIBRARY',40,blue,bold=True)
d.line((153,244,1945,244),fill=muted,width=4)
for row,label in enumerate(['The Small',"Contractor’s",'Profit Handbook']):
    size=[166,178,183][row]
    while d.textlength(label,font=font(size,True,True))>1780:size-=1
    txt(d,(146,329+row*222),label,size,cream,True,True)
d.line((155,1025,380,1025),fill=orange,width=7)
txt(d,(153,1090),'Estimating Job Prices, Tracking Costs,',61,soft)
txt(d,(153,1177),'and Understanding Profit',61,soft)
# Axonometric cutaway of an ordinary framed room, drawn in-house.
x0,y0=700,2490
def q(x,y,z=0):return (round(x0+21*x+15*y),round(y0-6*x+9*y-18*z))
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
d.line((663,2720,1900,2720),fill=muted,width=4)
txt(d,(667,2752),'FIELD STUDY 01   /   EXPOSED WORK',34,soft,bold=True)
src=Image.open(logo).convert('RGBA'); im.paste(src,(143,2375),src)
d.line((153,2858,1945,2858),fill=muted,width=4)
txt(d,(153,2890),'EDITORIAL REVIEW 0.3.0  /  PRIVATE PROOF',32,soft,bold=True)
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
ink='#11283D'; c='#29677B'; line='#8BA8B5'; paper='#EDF4F6'; accent='#AD5B2C'
def plate(id,title,labels,which):
    im=Image.new('RGB',(1620,640),paper); d=ImageDraw.Draw(im)
    txt(d,(49,33),title,57,ink,True,True)
    d.line((52,132,1560,132),fill=line,width=3)
    for i,(label,sub) in enumerate(labels):
        x=57+i*517
        d.rounded_rectangle((x,163,x+475,584),radius=18,fill='#FFFFFF',outline='#C1D3DA',width=3)
        if which=='wall':
            # Same wall drawn three ways so the added handling is visible.
            for j in range(5): d.line((x+85+j*63,237,x+85+j*63,405),fill=c,width=8)
            d.rectangle((x+82,232,x+339,412),outline=ink,width=9)
            if i!=0:
                d.rectangle((x+112,270,x+317,414),fill='#C8DDE4',outline=c,width=5)
            if i==1:
                d.rectangle((x+150,310,x+267,383),fill='#FFFFFF',outline=accent,width=7)
                d.line((x+150,383,x+267,310),fill=accent,width=4)
            if i==2:
                d.line((x+150,310,x+267,310,x+267,383,x+150,383,x+150,310),fill=c,width=5)
        else:
            # Consistent room plan; accent traces the work still to be priced.
            d.rectangle((x+95,234,x+368,414),outline=ink,width=8)
            d.line((x+225,234,x+225,325,x+367,325),fill=c,width=6)
            if i==0:
                for j in range(7): d.line((x+105+j*15,245,x+105+j*15,316),fill=line,width=4)
            if i==1:
                d.line((x+100,402,x+218,402,x+218,333,x+357,333),fill=accent,width=9)
            if i==2:
                for y in range(248,399,16):d.line((x+242,y,x+354,y),fill=line,width=3)
                d.rectangle((x+244,364,x+350,400),outline=accent,width=6)
        txt(d,(x+23,457),label,38,ink,bold=True)
        txt(d,(x+23,514),sub,27,c)
    im.save(F/f'{id}.png',dpi=(300,300))
f13=dict(ch=13,id='F13-V3',title='What a reopened wall adds',caption='A reopened wall creates a second set of operations. Removal and making good belong in the cost record even when the original close-up passed inspection.',alt='Three elevations of the same wall show open framing, a finished wall with a section removed, and a patched wall. The added stages are opening, removal, repair and verification, beyond the original installation.',kind='qualitative',placement='## The cost of opening the wall twice')
f16=dict(ch=16,id='F16-V3',title='Walk the remaining work by room',caption='A room-by-room walk can surface labor, access and inspection tasks that an overall percent-complete estimate misses.',alt='Three schematic floor plans identify a finished area, an area whose work remains and an area awaiting inspection. Annotations distinguish completed work from cost still to estimate.',kind='qualitative',placement='## Make the remaining work concrete')
plate('F13-V3',f13['title'],[('Original work','Frame and close'),('Reopened area','Expose and remove'),('Restored area','Patch and verify')],'wall')
plate('F16-V3',f16['title'],[('Room A','Installed'),('Room B','Access and labor remain'),('Room C','Inspection still due')],'plan')
(R/'Illustration Briefs/Figure-030-Register.json').write_text(json.dumps([f13,f16],indent=2,ensure_ascii=False)+'\n', encoding="utf-8")
