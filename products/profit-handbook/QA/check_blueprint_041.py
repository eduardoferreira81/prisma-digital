"""Compare native cover pixels, EPUB asset bytes, edition metadata and frozen source."""
import sys,io
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
from PIL import Image
from xml.etree import ElementTree as ET
import pymupdf
src, full, sample, epub, old_pdf = map(Path, sys.argv[1:])
original=src.read_bytes()
assert sha256(original).hexdigest()=='b83643458204cf0cdee29dcf67b5834886e98b532a59a619cb9c95aa8761a902'
expected=Image.open(io.BytesIO(original))
assert expected.mode=='RGB' and expected.size==(1400,2000)
for p,pages in ((full,149),(sample,13)):
    doc=pymupdf.open(p)
    assert len(doc)==pages and 'Release Candidate 0.4.1' in doc.metadata['subject']
    assert doc.metadata['author']=='Prisma Digital' and "The Small Contractor's Profit Handbook"==doc.metadata['title']
    page=doc[0]; assert tuple(page.rect)==(0,0,504,720)
    candidates=[]
    for image in page.get_images():
        if image[2:4]==(1400,2000) and page.rect in page.get_image_rects(image[0]):
            candidates.append(image[0])
    assert len(candidates)==1,(p,candidates)
    emb=Image.open(io.BytesIO(doc.extract_image(candidates[0])['image'])).convert('RGB')
    assert emb.tobytes()==expected.tobytes(),p
    print(f'{p.name}: {pages} pages; full-cover 7x10in source pixels identical; metadata 0.4.1.')
with ZipFile(epub) as z:
    assert z.testzip() is None
    assert z.read('EPUB/media/Prisma_Handbook_Capa_Blueprint.png')==original
    root=ET.fromstring(z.read('EPUB/content.opf'))
    opf='{http://www.idpf.org/2007/opf}'
    dc='{http://purl.org/dc/elements/1.1/}'
    m=root.find(opf+'metadata')
    assert m.find(dc+'language').text=='en-US'
    assert 'Release Candidate 0.4.1' in m.find(dc+'description').text
    assert any('cover-image' in x.get('properties','') and x.get('href').endswith(src.name)
               for x in root.find(opf+'manifest'))
    assert not any('Handbook-Cover-Proof' in n for n in z.namelist())
print('EPUB: source PNG embedded byte-for-byte, correct manifest cover designation and edition metadata.')
a,b=pymupdf.open(old_pdf),pymupdf.open(full)
assert len(a)==len(b)
delta=[i for i,(x,y) in enumerate(zip(a,b),1) if x.get_pixmap(matrix=pymupdf.Matrix(.45,.45)).samples!=y.get_pixmap(matrix=pymupdf.Matrix(.45,.45)).samples]
print('Rendered differences versus frozen 0.4.0; pages:',delta)
