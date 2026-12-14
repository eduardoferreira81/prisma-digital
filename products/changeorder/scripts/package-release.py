#!/usr/bin/env python3
"""Assemble private Windows audit artifacts from a built installer and committed sources."""
import argparse
import hashlib
import json
import re
from pathlib import Path
import shutil
import subprocess
import zipfile

P = argparse.ArgumentParser(description=__doc__)
P.add_argument('setup', type=Path, help='path to the Windows Setup .exe from the desktop build')
P.add_argument('--out', type=Path, default=Path('dist/windows-audit'))
P.add_argument('--version', help='filename version; defaults to the version in desktop/package.json')
P.add_argument('--notices', type=Path, help='optionally include a separate third-party notices directory')
P.add_argument('--manual', type=Path, help='verified copy of the PDF served as the separate download, if normalized by delivery')
A = P.parse_args()
ROOT = Path(__file__).resolve().parent.parent
GUIDE = ROOT/'docs/Prisma-ChangeOrder-User-Guide.pdf'
version = A.version or json.loads((ROOT/'desktop/package.json').read_text())['version']
if not re.fullmatch(r'[0-9]+\.[0-9]+(?:\.[0-9]+)?',version):
    P.error('Use a numeric release version.')
BASE = 'Prisma-ChangeOrder-'+version
OUT = A.out.resolve()
OUT.mkdir(parents=True, exist_ok=True)

def digest(file_or_stream):
    h = hashlib.sha256()
    if hasattr(file_or_stream,'read'):
        for block in iter(lambda:file_or_stream.read(1024*1024), b''):
            h.update(block)
    else:
        with file_or_stream.open('rb') as f:
            return digest(f)
    return h.hexdigest()

def git(*args, **kw):
    return subprocess.run(['git','-C',str(ROOT),*args],check=True,**kw)

if not A.setup.is_file() or A.setup.suffix.lower() != '.exe' or A.setup.stat().st_size < 10 * 1024 * 1024:
    P.error('A complete Windows Setup exe with its offline runtime is required.')
with A.setup.open('rb') as f:
    if f.read(2) != b'MZ':
        P.error('Setup does not have a valid Windows executable header.')
if git('status','--porcelain','--untracked-files=normal',capture_output=True).stdout.strip():
    P.error('Commit the exact tracked release source before packaging (generated output should be ignored).')

def checksum_lines(members):
    return ''.join(f'{digest(p)}  {n}\n' for n,p in sorted(members.items()))

setup_name=A.setup.name
manual=OUT/GUIDE.name
if A.manual and digest(A.manual)!=digest(GUIDE):
    P.error("The separately distributed PDF must match the committed canonical guide.")
shutil.copyfile(GUIDE,manual)
quick=OUT/'START-HERE.txt'
guide_text=(ROOT/'START-HERE.md').read_text(encoding='utf-8')
quick.write_text(guide_text.replace('**','').replace('## ','').replace('# ',''),encoding='utf-8',newline='\r\n')
members={setup_name:A.setup,GUIDE.name:manual,quick.name:quick}
if A.notices:
    for file in sorted(A.notices.rglob('*')):
        if file.is_file() and not file.is_symlink():
            members['Third-party-notices/'+file.relative_to(A.notices).as_posix()]=file
zipname = OUT/(BASE+'-Windows-x64.zip')
with zipfile.ZipFile(zipname,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
    for name,file in sorted(members.items()):
        z.write(file,name,compress_type=zipfile.ZIP_STORED if name.endswith('.exe') else zipfile.ZIP_DEFLATED)
    z.writestr('SHA256SUMS.txt',checksum_lines(members))
with zipfile.ZipFile(zipname) as z:
    if z.testzip():
        raise SystemExit('ZIP CRC check failed')
    for name, file in members.items():
        with z.open(name) as extracted:
            if digest(extracted)!=digest(file):
                raise SystemExit('ZIP member hash differed: '+name)
source=OUT/(BASE+'-Source.zip')
git('archive','--format=zip','--prefix='+BASE+'-Source/','-o',str(source),'HEAD')
with zipfile.ZipFile(source) as z:
    if z.testzip() or not any(n.endswith('/web/app.mjs') for n in z.namelist()):
        raise SystemExit('Source archive verification failed')
    with z.open(BASE+'-Source/docs/'+GUIDE.name) as source_guide:
        if digest(source_guide)!=digest(manual):
            raise SystemExit('PDF in source archive differs from the commercial PDF')
sha=git('rev-parse','HEAD',capture_output=True,text=True).stdout.strip()
rev_file=OUT/(BASE+'-Source-Commit.txt')
rev_file.write_text(sha+'\n', encoding='ascii')
local=[zipname,source,manual,rev_file]
for name,suffix in (
    ('QA-WINDOWS.md','-Relatorio.md'),
    ('KNOWN-LIMITATIONS.md','-Limitacoes.md'),
    ('VALIDACAO-WINDOWS-EDUARDO.md','-Roteiro-Windows.md'),
):
    original=ROOT/'docs'/name
    if original.is_file():
        file=OUT/(BASE+suffix)
        shutil.copyfile(original,file)
        local.append(file)
(OUT/(BASE+'-SHA256SUMS.txt')).write_text(checksum_lines({p.name:p for p in local}),encoding='utf-8')
for f in sorted(OUT.iterdir()):
    if f.is_file():
        print(f'{f.stat().st_size:>12,} bytes  {f.name}')
