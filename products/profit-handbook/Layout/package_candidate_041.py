"""Rebuild curated 0.4.1 packages from five official files re-opened from Library."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
import sys
R=Path(__file__).resolve().parents[1]
canon=Path(sys.argv[1]).resolve()
out=R/'Releases'
n='The-Small-Contractors-Profit-Handbook-Release-Candidate-0.4.1'
base=tuple(R/x for x in (f'PDF/{n}.pdf',f'EPUB/{n}.epub','Worksheets/Prisma-Contractor-Toolkit-Clean.xlsx',
                         'Worksheets/Prisma-Contractor-Toolkit-Demo.xlsx','Commercial/Handbook-Reading-Sample-PRIVATE.pdf'))
def digest(b):return sha256(b).hexdigest()
for p in base:
 assert (canon/p.name).read_bytes()==p.read_bytes(),p
def gather(folder,pred=lambda p:True):
 return {p for p in (R/folder).rglob('*') if p.is_file() and not p.is_symlink()
         and not any(e.startswith('.') or e=='__pycache__' for e in p.relative_to(R).parts)
         and pred(p)}
common=set(base)|{R/'README.md',R/'Releases/VERSION.txt'}
for d in ('Manuscript','Commercial','Editorial Standard','Illustration Briefs','Legal','Research','Benchmark'):
 common |= gather(d,lambda p:'040-results' not in p.name)
common |= gather('Artwork',lambda p:p.name not in {'build_parts_iii_iv.py'} or p.suffix=='.py')
common |= gather('Worksheets',lambda p:'previews' not in p.parts and not p.suffix=='.jpg')
common |= gather('QA/Release-Validation')
common|={R/'QA'/x for x in ('INTEGRACAO-BLUEPRINT-041.md','RELATORIO-CONCLUSIVO-041.md',
    'RELATORIO-RISCO-JURIDICO-040.md','JURIDICO-HANDOFF-040.md','ORIGINALIDADE-040.md',
    'RELATORIO-FINANCEIRO-040.md','PROCEDIMENTO-ERRATAS-040.md','regression-041.txt',
    'finance-table-tests-041.txt','blueprint-official-041.txt','canonical-pdf-041.txt',
    'epubcheck-041.txt','formats-041.txt','reflow-041.txt')}
audit=common|gather('QA/Evidence/041',lambda p:p.name not in {'pdf-cover.png','calibre-cover.png','mupdf-cover-toc.png','sample-1.png'})|gather('Layout',lambda p:'030' not in p.stem and '040' not in p.stem and p.name!='package_release.py')
audit|=gather('QA',lambda p:p.parent==R/'QA' and (p.suffix in ('.py','.mjs','.cjs','.sh','.json') or any(s in p.stem for s in ('041','regression'))))
def archive(suffix,files):
 path=out/f'Prisma-Handbook-RC-0.4.1-{suffix}.zip'
 rows=[]
 with ZipFile(path,'w',compression=ZIP_DEFLATED,compresslevel=7) as z:
  for p in sorted(files):
   assert p.is_file(),p
   key=p.relative_to(R).as_posix(); data=p.read_bytes()
   z.writestr(key,data); rows.append((digest(data),key))
  z.writestr('SHA256SUMS.txt',''.join(f'{sha}  {name}\n' for sha,name in rows))
 with ZipFile(path) as z:
  assert z.testzip() is None and len(z.namelist())==len(rows)+1
  for sha,key in rows: assert digest(z.read(key))==sha,key
  for p in base: assert z.read(p.relative_to(R).as_posix())==(canon/p.name).read_bytes()
 print(f'{path.name}: {len(rows)} internal hashes; 5 official binaries identical.')
 return path
a=archive('Audit',audit)
b=archive('Legal-Addendum',common)
d=out/'SHA256-Release-Candidate-0.4.1.txt'
d.write_text(''.join(f'{digest(p.read_bytes())}  {p.name}\n' for p in (*base,a,b)), encoding="utf-8")
