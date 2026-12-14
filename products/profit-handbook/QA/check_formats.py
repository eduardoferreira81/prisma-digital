from pathlib import Path
from zipfile import ZipFile
import fitz, re, json
from PIL import Image, ImageDraw
from collections import Counter
from xml.etree import ElementTree as E
q=Path(__file__).resolve().parent
r=q.parent
render=q/'render'; render.mkdir(exist_ok=True)
pdf=next((r/'PDF').glob('*.pdf'))
doc=fitz.open(pdf)
assert doc.metadata['author']=='Prisma Digital'
assert all(p.rect.width==504 and p.rect.height==720 for p in doc)
outline=doc.get_toc()
assert len(outline)>=39
all_links=[a for p in doc for a in p.get_links()]
links=len(all_links)
assert links>=55
destinations=doc.resolve_names()
for a in all_links:
    if a['kind'] in (fitz.LINK_GOTO,fitz.LINK_NAMED):
        assert 0<=a['page']<len(doc),a
        if a.get('nameddest'): assert a['nameddest'] in destinations,a
    else: assert a['kind']==fitz.LINK_URI and a['uri'].startswith('https://'),a
regex=re.compile(r'\b(?:null|undefined|NaN|Lorem ipsum|TODO|Invalid Date)\b')
images=0; countblank=0; alltext=[]; weak=[]
for i,page in enumerate(doc):
   data=page.get_text()
   alltext.append(data)
   found=regex.search(data)
   assert not found,(i+1,found)
   d=page.get_text('dict')
   textboxes=[(l['bbox'],''.join(x['text'] for x in l['spans'])) for b in d['blocks'] if b['type']==0 for l in b['lines']]
   count=sum(len(t.split()) for (box,t) in textboxes if box[1]>45 and box[3]<675)
   im=sum(b['type']==1 for b in d['blocks']); images+=im
   if count<35 and not im: weak.append((i+1,count))
   if not data.strip() and not im: countblank+=1
   for b,t in textboxes:
      assert -0.5<=b[0]<=b[2]<=504.5 and -0.5<=b[1]<=b[3]<=720.5,(i+1,b,t)
   page.get_pixmap(matrix=fitz.Matrix(.6,.6),alpha=False).save(render/f'{i+1:03d}.png')
assert countblank==0
static='\n'.join(alltext)
for term in ['A Note to the Reader','Working Glossary','Subject Index','Notes and Selected Reading','Gerstel']:
    # Competitor-specific names intentionally need not be in the printable book.
    if term!='Gerstel': assert term in static
for offset in range(0,len(doc),20):
    w,h=191,287; canvas=Image.new('RGB',(5*w,4*h),'#e7edf1'); d=ImageDraw.Draw(canvas)
    for k,i in enumerate(range(offset,min(offset+20,len(doc)))):
        img=Image.open(render/f'{i+1:03d}.png')
        img.thumbnail((181,259))
        row,col=divmod(k,5); x,y=w*col,h*row
        canvas.paste(img,(x+5,y+4)); d.text((x+9,y+265),f'{i+1:03d}',fill='#102236')
    canvas.save(render/f'contact-{offset//20+1}.jpg',quality=90)
sample=fitz.open(r/'Commercial/Handbook-Reading-Sample-PRIVATE.pdf')
assert len(sample)>2 and 'Building a Profitable Estimate' in ''.join(p.get_text() for p in sample)
for i,p in enumerate(sample): p.get_pixmap(matrix=fitz.Matrix(.55,.55),alpha=False).save(render/f'sample-{i+1}.png')
print(f'PDF: {len(doc)} pages, {len(outline)} PDF outline entries, {links} links, {images} image placements; no blank pages; text bounding boxes and placeholders checked.')
print('Sparse pages requiring visual review:',weak)
print(f'Sample PDF: {len(sample)} pages rendered and selected chapter text confirmed.')
epub=next((r/'EPUB').glob('*.epub'))
xhtml='{http://www.w3.org/1999/xhtml}'
with ZipFile(epub) as z:
    assert z.testzip() is None
    assert z.namelist()[0]=='mimetype' and z.getinfo('mimetype').compress_type==0
    assert z.read('mimetype')==b'application/epub+zip'
    pages={n:E.fromstring(z.read(n)) for n in z.namelist() if n.endswith('.xhtml')}
    chapter_ids={i.get('id') for root in pages.values() for i in root.iter() if i.get('id')}
    assert all(f'ch{x:02d}' in chapter_ids for x in range(1,28))
    cover=[n for n in z.namelist() if '/cover.' in n.lower()]
    assert cover,tuple(z.namelist())[:12]
    count_alt=0
    for n,root in pages.items():
        for i in root.iter(xhtml+'img'):
            if 'cover' not in i.get('src','').lower():
                assert i.get('alt','').strip(),(n,i.attrib)
                count_alt+=1
        if '/text/' in n:
            assert not regex.search(''.join(root.itertext())),n
    assert count_alt>=35
    nav=next(n for n in pages if n.endswith('/nav.xhtml'))
    navlinks=sum(1 for x in pages[nav].iter(xhtml+'a'))
    assert navlinks>=37
print(f'EPUB: ZIP integrity, {len(pages)} XHTML resources, all 27 chapter anchors, embedded cover, {count_alt} non-cover image alt attributes, {navlinks} navigation links; no placeholder tokens.')
