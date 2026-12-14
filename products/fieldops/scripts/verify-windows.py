#!/usr/bin/env python3
"""Static verification only, no installer execution. Pass path to 7zz."""
import filecmp, hashlib, json, pathlib, struct, subprocess, sys, tempfile

root=pathlib.Path(__file__).resolve().parent.parent
desktop=root/'desktop'
version=json.loads((desktop/'package.json').read_text())['version']
stage=desktop/'out'/'win-unpacked'
setup=desktop/'out'/f'Prisma-FieldOps-{version}-Setup-x64.exe'
seven=sys.argv[1]

def run(*a):
    return subprocess.run([str(x) for x in a],check=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)

def allfiles(p):
    return {str(f.relative_to(p)) for f in p.rglob('*') if f.is_file()}

def identical(a,b):
    af,bf=allfiles(a),allfiles(b)
    assert af==bf,(af-bf,bf-af)
    for name in sorted(af):
        assert filecmp.cmp(a/name,b/name,shallow=False),name
    return len(af),sum((a/name).stat().st_size for name in af)

def pe(path,machine):
    with path.open('rb') as f:
        assert f.read(2)==b'MZ'
        f.seek(0x3c)
        off=struct.unpack('<I',f.read(4))[0]
        f.seek(off)
        assert f.read(4)==b'PE\0\0'
        assert struct.unpack('<H',f.read(2))[0]==machine
        f.seek(off+24)
        magic=struct.unpack('<H',f.read(2))[0]
        assert magic in (0x10b,0x20b)
        f.seek(off+24+(96 if magic==0x10b else 112)+32)
        assert f.read(8)==bytes(8),'Expected absent Authenticode certificate'
    return f'0x{machine:04x}'

web=stage/'resources'/'web'
files,size=identical(desktop/'build'/'web',web)
for folder in ('src','assets'):
    identical(root/folder,web/folder)
assert filecmp.cmp(root/'index.html',web/'index.html',shallow=False)
run(seven,'t',setup)
with tempfile.TemporaryDirectory(prefix='fieldops-static-',dir=desktop/'out') as temp:
    temp=pathlib.Path(temp)
    run(seven,'x','-y','-o'+str(temp/'setup'),setup)
    extracted=temp/'setup'/'.staging'
    marker=extracted/'PrismaFieldOpsQA041.install-marker'
    assert filecmp.cmp(marker,desktop/'installer'/'install-marker.txt',shallow=False),'Invalid NSIS marker'
    marker.unlink()  # not part of the staged runtime; checked separately
    n,b=identical(stage,extracted)
    asar=stage/'resources'/'app.asar'
    dest=temp/'asar'
    run('node','-e','require(process.argv[1]).extractAll(process.argv[2],process.argv[3]);',desktop/'node_modules'/'@electron'/'asar',asar,dest)
    assert allfiles(dest)=={'main.cjs','preload.cjs','protocol.cjs','storage.cjs','notifications-030.cjs','validators.cjs','package.json'},allfiles(dest)
    for name in ('main.cjs','preload.cjs','protocol.cjs','storage.cjs','notifications-030.cjs','validators.cjs'):
        assert filecmp.cmp(dest/name,desktop/name,shallow=False),name
    assert json.loads((dest/'package.json').read_text())['version']==version
fuse=run('node','-e',"(async()=>{const {getCurrentFuseWire}=require(process.argv[1]);const wire=await getCurrentFuseWire(process.argv[2]);for(const [k,b] of [[0,48],[2,48],[3,48],[4,49],[5,49],[7,48]])if(wire[k]!==b) throw Error('Unexpected fuse '+k);})().catch(e=>{console.error(e);process.exitCode=1});",desktop/'node_modules'/'@electron'/'fuses',stage/'Prisma FieldOps 0.4.1 QA.exe')
sha=hashlib.sha256(setup.read_bytes()).hexdigest()
print('Windows x64 static verification only; Windows installation or execution not tested.')
print(f'PASS: packaged main/preload/protocol/storage match source; exact web overlay ({files} files, {size:,} bytes); product {version}.')
print(f'PASS: 7-Zip integrity test and extraction; compared {n} runtime files, {b:,} bytes, exact byte match; NSIS marker also verified.')
print(f'PASS: setup PE machine={pe(setup,0x014c)} (NSIS stub); Electron PE machine={pe(stage/"Prisma FieldOps 0.4.1 QA.exe",0x8664)} (x64). Both lack an Authenticode certificate.')
print('PASS: Electron fuses require ASAR with embedded integrity and disable node runtime, environment options, CLI inspector, and excess file protocol privileges.')
print(f'Installer: {setup.name} ({setup.stat().st_size:,} bytes)\nSHA-256: {sha}')
