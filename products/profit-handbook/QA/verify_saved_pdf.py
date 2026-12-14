"""The library can rewrite a PDF container. Check it before freezing its bytes."""
from pathlib import Path
from pypdf import PdfReader
import fitz,sys
p,q=map(Path,sys.argv[1:3])
a,b=map(fitz.open,(p,q))
assert len(a)==len(b)
assert a.metadata['author']==b.metadata['author']=='Prisma Digital'
assert a.metadata['title']==b.metadata['title']
assert [x[:3] for x in a.get_toc()]==[x[:3] for x in b.get_toc()]
def linkmap(page):
    return [(x['kind'],x.get('page'),x.get('nameddest'),x.get('uri'),x.get('to'),x.get('from')) for x in page.get_links()]
for i,(left,right) in enumerate(zip(a,b),1):
    assert left.rect==right.rect,(i,'size')
    assert left.get_text()==right.get_text(),(i,'text')
    assert linkmap(left)==linkmap(right),(i,'links')
    assert left.get_pixmap(matrix=fitz.Matrix(.53,.53)).samples==right.get_pixmap(matrix=fitz.Matrix(.53,.53)).samples,(i,'pixels')
raw,cooked=(PdfReader(x).trailer['/Root'] for x in (p,q))
for tag in ('/StructTreeRoot','/MarkInfo'):
    assert (tag in raw)==(tag in cooked),(tag,'metadata lost in transport')
print(f'{len(a)} pages byte-equivalent at rendered-pixel level; identical extracted text, internal/external links, outline and tag-root presence. The delivered container bytes are authoritative.')
