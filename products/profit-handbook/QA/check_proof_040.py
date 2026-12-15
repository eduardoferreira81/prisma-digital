"""Production proof checks. Usage: check_proof_040.py PDF EPUB [baseline-030-dir] [--edition LABEL].
These complement, not replace, visual inspection and EPUBCheck.
"""
import argparse, re, json, collections, unicodedata
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import pymupdf
from pypdf import PdfReader
from PIL import Image
P=Path
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('pdf', type=P)
parser.add_argument('ebook', type=P)
parser.add_argument('baseline', type=P, nargs='?')
parser.add_argument('--edition', default='Editorial Review 0.4.0')
args=parser.parse_args()
pdf,ebook=args.pdf,args.ebook
doc=pymupdf.open(pdf)
root=PdfReader(pdf).trailer['/Root']
assert all(k in root for k in ('/StructTreeRoot','/MarkInfo','/Lang'))
assert str(root['/Lang'])=='en-US'
def norm(s):
    return ' '.join(unicodedata.normalize('NFKC',s).replace('’',"'").replace('−','-').replace('\xad','').split())
outline=doc.get_toc()
marks={re.match(r'^([0-9]{1,2})\. ',t)[1]: (t, p) for _,t,p in outline if re.match(r'^[0-9]{1,2}\. ',t)}
assert list(marks)==[str(i) for i in range(1,28)]
for letter, idx in zip(('I','II','III','IV','V','VI'),(1,4,11,17,21,25)):
    p=next(p for _,t,p in outline if t.startswith(f'Part {letter}.'))
    assert p==marks[str(idx)][1],(letter,p,marks[str(idx)])
assert marks['27'][0]=='27. A 30-Day Profit Review'
all_pdf=norm(' '.join(p.get_text() for p in doc))
ns='{http://www.w3.org/1999/xhtml}'
with ZipFile(ebook) as z:
    all_e=norm(' '.join(' '.join(ET.fromstring(z.read(n)).itertext()) for n in z.namelist() if '/text/' in n and n.endswith('.xhtml')))
    chapters={}
    for n in z.namelist():
        if not n.endswith('.xhtml'): continue
        eroot=ET.fromstring(z.read(n))
        for h in eroot.iter(ns+'h1'):
            ident=h.attrib.get('id')
            if not ident:
                ident=next((p.attrib.get('id') for p in eroot.iter(ns+'section') if h in list(p)),None)
            if ident and re.fullmatch(r'ch\d\d',ident):
                chapters[str(int(ident[2:]))]=norm(' '.join(h.itertext()))
    assert len(chapters)==27,chapters
    for k,(text,page) in marks.items():
        assert norm(text)==chapters[k],(k,text,chapters[k])
        assert norm(text) in norm(doc[page-1].get_text()),(k,page)
    footer=args.edition
    for tokens in ("Maya Ortiz", "Alder Line Remodeling", "Ben Carter", "Cedar Run Home Repair",
                   "Denise Shaw", "Rivet Electric", "−$7,550", "−$10,000", "$4,200",
                   "$10,666.67", "30-Day Profit Review Workbook", footer):
        assert norm(tokens) in all_pdf and norm(tokens) in all_e,tokens
groups={}
for path in P('Illustration Briefs').glob('*Register*.json'):
    for f in json.loads(path.read_text(encoding="utf-8")):
        assert f['id'] not in groups, (path,f['id'])
        groups[f['id']]=f
current=list(P('Artwork/Figures').glob('*.png'))
assert len(current)==44 and set(groups)=={f.stem for f in current}
for fig in current:
    with Image.open(fig) as im:
        assert im.width>=780 and im.height>=235,(fig,im.size)
    assert groups[fig.stem]['alt'].strip() and groups[fig.stem]['caption'].strip()
    assert f'{fig.stem} ·' in all_pdf and f'{fig.stem} ·' in all_e,fig
    if args.baseline:
        before=args.baseline/'Artwork'/'Figures'/fig.name
        assert before.read_bytes()==fig.read_bytes(),fig
print(f'{len(marks)} matched chapter headings; six part openers same leaf as first chapter; 12 fiction/financial/version sentinels in both outputs.')
print(f'{len(groups)} distinct image IDs with printed captions and alternate text. Quantitative and qualitative figure pixels unchanged from 0.3.0.' if args.baseline else f'{len(groups)} figure IDs audited.')
print('PDF tag tree, marked state and en-US language found; not PDF/UA certification.')
