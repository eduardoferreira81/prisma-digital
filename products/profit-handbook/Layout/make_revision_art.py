"""Render original 0.2 charts; all values derive from named manuscript cases."""
from pathlib import Path
import json
from PIL import Image,ImageDraw,ImageFont
r=Path(__file__).resolve().parents[1]
out=r/'Artwork/Figures'
fontroot=Path('/usr/share/fonts/truetype/artifacts')
def font(name,size,bold=False):
    folder={'Inter':'inter','Merriweather':'merriweather'}[name]
    return ImageFont.truetype(str(fontroot/folder/f'{name}_{"700Bold" if bold else "400Regular"}.ttf'),size)
ink='#14273a'; accent='#245b77'; cyan='#117987'; rust='#a24a2d'
def canvas(title,sub):
    im=Image.new('RGB',(1620,650),'#edf3f6')
    d=ImageDraw.Draw(im)
    d.text((48,29),title,font=font('Merriweather',46,True),fill=ink)
    d.text((50,107),sub,font=font('Inter',26),fill=accent)
    return im,d
def money(n): return ('−' if n<0 else '')+'$'+f'{abs(n):,}'
def bar(title,sub,labs,vals,maxv,formatv,path):
    im,d=canvas(title,sub)
    for i,(lab,n) in enumerate(zip(labs,vals)):
        y=179+i*134
        d.text((50,y+23),lab,font=font('Inter',32),fill=ink)
        d.line((530,y-10,530,y+76),fill='#586e7d',width=3)
        x=530+int(780*n/maxv)
        d.rounded_rectangle((530,y,x,y+70),8,fill=[accent,rust,cyan][i])
        d.text((x+18,y+18),formatv(n),font=font('Inter',34,True),fill=ink)
    d.text((50,597),'Zero-based bars   /   USD',font=font('Inter',24),fill=accent)
    im.save(out/path,dpi=(300,300))
data=[
dict(ch=8,id='F08-R2',title='One discount, two different decisions',caption='Discounting the original scope removes $960 of the planned result; selling a smaller scope at the same lower price leaves $2,850 after assigned overhead.',alt='Result after overhead: original full scope $3,000; discounted full scope $2,040; narrower scope at the discounted price $2,850.',kind='currency',labels=['Full scope, original price','Full scope, lower price','Narrower scope, lower price'],values=[3000,2040,2850],placement='Alternative for the same booking window'),
dict(ch=17,id='F17-R2',title='Two jobs share one bank balance',caption='Staggering the second job by one week reduces the low point, but even the staggered schedule breaches the $1,500 cash floor.',alt='Weeks 0–4, same start: $9,000, $3,500, negative $2,500, $3,000, $11,000. Weeks 0–5, staggered start: $9,000, $5,000, negative $500, $1,500, $7,000, $10,000.',kind='line',labels=['Both start in week 1','B starts one week later'],values=[[9000,3500,-2500,3000,11000],[9000,5000,-500,1500,7000,10000]],placement='Week | A receipts'),
dict(ch=23,id='F23-R2',title='Fewer sales, more contribution per quote',caption='At constant modeled variable cost, the higher price increases contribution per eligible quote, despite the lower completion count. The comparison does not establish a causal demand response.',alt='Earlier price: 25 of 40 jobs, $112.50 contribution per eligible quote. Higher price: 20 of 40 jobs, $120.00 contribution per eligible quote.',kind='currency',labels=['Earlier: 25 of 40','Higher: 20 of 40'],values=[112.5,120],placement='Read the smaller volume before you read the higher margin'),
]
a=data[0]
bar(a['title'],'Result after allocated overhead, before tax',a['labels'],a['values'],3300,money,'F08-R2.png')
c=data[2]
bar(c['title'],'Each cohort includes 40 eligible quotes',c['labels'],c['values'],135,lambda n:f'${n:,.2f}','F23-R2.png')
a=data[1]
im,d=canvas(a['title'],'End-of-week usable cash   /   Both options begin at $9,000')
def Y(v): return int(495-v/34)
for v,lab in [(0,'$0'),(1500,'$1,500 floor')]:
    y=Y(v)
    for x in range(200,1550,25): d.line((x,y,min(1550,x+14),y),fill='#6d879a',width=2)
    d.text((54,y-12),lab,font=font('Inter',24,True),fill=accent)
labels_to_draw=[]
for j,series in enumerate(a['values']):
    pts=[(245+i*245,Y(v)) for i,v in enumerate(series)]
    col=[rust,cyan][j]
    d.line(pts,fill=col,width=6)
    for i,((x,y),v) in enumerate(zip(pts,series)):
        if j==1:
            d.rectangle((x-9,y-9,x+9,y+9),fill=col)
        else: d.ellipse((x-9,y-9,x+9,y+9),fill=col)
        if j==1 and i==0: continue
        offset = 12 if j==0 and i in (1,2) else -39
        dx = 64 if j==0 and v<0 else 0
        labels_to_draw.append(((x+dx,y+offset),money(v)))
for point,label in labels_to_draw:
    f=font('Inter',25,True)
    l,t,r_,b=d.textbbox(point,label,font=f,anchor='mt')
    d.rounded_rectangle((l-5,t-2,r_+5,b+3),radius=4,fill='#edf3f6')
    d.text(point,label,font=f,fill=ink,anchor='mt')
for i in range(6):
    d.text((245+245*i,604),f'W{i}',font=font('Inter',25,True),fill=accent,anchor='mt')
d.ellipse((845,97,865,117),fill=rust);d.text((876,94),'Same start',font=font('Inter',25),fill=ink)
d.rectangle((1132,97,1152,117),fill=cyan);d.text((1164,94),'Staggered start',font=font('Inter',25),fill=ink)
im.save(out/'F17-R2.png',dpi=(300,300))
(r/'Illustration Briefs/Revision-Figure-Register.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n', encoding="utf-8")
(r/'Illustration Briefs/Revision-Quantitative-Briefs.md').write_text('\n'.join([
'# New quantitative artwork · Editorial Review 0.2.0','',
'Original assets. Use width up to 5.4 inches at 300 ppi; raster 1620 × 650 px. Keep in the applicable chapter near the source table or subsection. Text labels and distinct point shapes supplement color. Editable chart renderer: Layout/make_revision_art.py.','',
*sum(([f"## {f['id']} · ch. {f['ch']} · {f['title']}",f"Place near: **{f['placement']}**. Use the displayed labels, values and stated assumptions; numbers are not industry benchmarks.",f"**Caption:** {f['caption']}",f"**Alt:** {f['alt']}",''] for f in data),[])]), encoding="utf-8")
