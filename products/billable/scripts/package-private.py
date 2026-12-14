#!/usr/bin/env python3
"""Assemble already-verified private release files. This command never publishes."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
from hashlib import sha256
import subprocess, sys

root=Path(__file__).resolve().parent.parent
out=root/'dist'/'release'
out.mkdir(parents=True,exist_ok=True)
version='0.3.0'
base=f'Prisma-Billable-{version}'
exe=root/'desktop'/'out'/f'{base}-Setup-x64.exe'
manual=root/'docs'/f'{base}-User-Guide.pdf'
verify=root/'docs'/'evidence'/'installer.txt'
def digest(f):
    with open(f,'rb') as data:
        h=sha256()
        for b in iter(lambda:data.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def git(*a):
    return subprocess.check_output(['git','-C',str(root),*a])
if git('status','--porcelain').strip():
    sys.exit('Commit the exact source and audit evidence before assembling.')
if not exe.is_file() or exe.stat().st_size<10*1024*1024 or digest(exe) not in verify.read_text():
    sys.exit('Static extraction evidence must match the final x64 Setup.')
with exe.open('rb') as f:
    assert f.read(2)==b'MZ'
pub=out/f'{base}-Windows-x64.zip'
licenses={
    'Third-party/LICENSE.electron.txt':root/'desktop/out/win-unpacked/LICENSE.electron.txt',
    'Third-party/LICENSES.chromium.html':root/'desktop/out/win-unpacked/LICENSES.chromium.html',
    'Third-party/LICENSE-NSIS.txt':root/'desktop/installer/LICENSE-NSIS.txt',
    'Third-party/THIRD-PARTY-NOTICES.txt':root/'desktop/THIRD-PARTY-NOTICES.txt'
}
contents={exe.name:exe,manual.name:manual,'START-HERE.md':root/'START-HERE.md',**licenses}
with ZipFile(pub,'w',compression=ZIP_DEFLATED,compresslevel=5) as zip:
    for name,path in sorted(contents.items()):
        zip.write(path,name,compress_type=ZIP_STORED if path==exe else ZIP_DEFLATED)
    zip.writestr('SHA256SUMS.txt',''.join(f'{digest(p)}  {n}\n' for n,p in sorted(contents.items())))
with ZipFile(pub) as zip:
    assert zip.testzip() is None
    for name,path in contents.items():
        assert sha256(zip.read(name)).hexdigest()==digest(path)
src=out/f'{base}-Source.zip'
git('archive','--format=zip',f'--prefix={base}-Source/','-o',str(src),'HEAD')
with ZipFile(src) as zip:
    names=zip.namelist()
    assert zip.testzip() is None and not any('/node_modules/' in n or '/.cache/' in n or '/dist/' in n for n in names)
    assert zip.read(f'{base}-Source/docs/{manual.name}')==manual.read_bytes()
audit=out/f'{base}-Audit.zip'
with ZipFile(audit,'w',compression=ZIP_DEFLATED,compresslevel=6) as zip:
    for path in sorted([*map(lambda x:root/x, ['README.md','START-HERE.md']), *list((root/'docs').rglob('*')), *list((root/'commercial').rglob('*'))]):
        if path.is_file() and not path.is_symlink() and path.suffix not in ('.py','.pyc') and 'history' not in path.relative_to(root).parts:
            zip.write(path,path.relative_to(root).as_posix())
with ZipFile(audit) as zip:
    assert zip.testzip() is None
manifest=out/f'{base}-SHA256SUMS.txt'
manifest.write_text(''.join(f'{digest(p)}  {p.name}\n' for p in (pub,src,audit,manual,exe)),encoding='ascii')
for p in (pub,src,audit,manifest):print(f'{p.name}: {p.stat().st_size:,} bytes')
print(git('rev-parse','HEAD').decode().strip())
