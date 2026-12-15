"""Make the private frozen archive from the actual standalone delivery bytes.

Before use, materialize the four saved standalone files in VERIFY_DIR and
replace the working PDFs with those canonical bytes only after the comparison
documented in QA. Do not re-upload a rebuilt PDF after making this archive.
"""
from pathlib import Path
from zipfile import ZIP_DEFLATED,ZipFile
from hashlib import sha256
import sys
r=Path(__file__).resolve().parents[1]
version='0.4.0'
zpath=r/'Releases'/f'Prisma-Handbook-Editorial-Review-{version}-Audit.zip'
mf=r/'Releases'/'SHA256SUMS.txt'
external=r/'Releases'/f'SHA256-Editorial-Review-{version}.txt'
deliveries=[
    *sorted((r/'PDF').glob('*.pdf')),
    *sorted((r/'EPUB').glob('*.epub')),
    *sorted((r/'Worksheets').glob('Prisma-Contractor-Toolkit-*.xlsx'))
]
assert len(deliveries)==4,deliveries
verify=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
assert verify and verify.is_dir(), 'Pass the directory containing the canonical standalone copies.'
def digest(p):return sha256(p.read_bytes()).hexdigest()
for p in deliveries:
    assert digest(p)==digest(verify/p.name),f'Standalone differs from packaged file: {p.name}'
allowed={'Artwork','Benchmark','Commercial','EPUB','Editorial Standard','Illustration Briefs','Layout','Manuscript','PDF','QA','Releases','Research','Worksheets'}
rows=[]
for p in sorted(r.rglob('*')):
    if not p.is_file(): continue
    rel=p.relative_to(r)
    if rel.parts[0] not in allowed and rel.as_posix()!='README.md':continue
    if any(part in ('.tmp','scratch','render','__pycache__') or part.startswith('.git') for part in rel.parts): continue
    if p in (zpath,mf,external) or p.suffix=='.zip':continue
    rows.append((digest(p),rel.as_posix()))
mf.write_text(''.join(f'{d}  {n}\n' for d,n in rows), encoding="utf-8")
with ZipFile(zpath,'w',compression=ZIP_DEFLATED,compresslevel=8) as z:
    for _,n in rows: z.write(r/n,n)
    z.write(mf,mf.relative_to(r).as_posix())
with ZipFile(zpath) as z:
    assert z.testzip() is None
    for d,n in rows: assert sha256(z.read(n)).hexdigest()==d,n
    for p in deliveries: assert z.read(p.relative_to(r).as_posix())==(verify/p.name).read_bytes()
external.write_text(''.join(f'{digest(p)}  {p.name}\n' for p in [*deliveries,zpath]), encoding="utf-8")
print(f'{len(rows)} internal SHA-256 matches; 4 standalone files equal archive members by byte comparison.')
print(digest(zpath),zpath.stat().st_size)
