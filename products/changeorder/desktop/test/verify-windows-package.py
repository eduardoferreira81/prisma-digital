"""Verify an extracted offline installer against the staged Electron payload.

Usage: python verify-windows-package.py INSTALLER UNPACKED_APP_DIR EXTRACTED_NSIS_DIR
The extraction step must be performed with a local, trusted NSIS reader (e.g. 7-Zip).
"""
from hashlib import sha256
from pathlib import Path
import json
import struct
import sys

installer = Path(sys.argv[1])
source = Path(sys.argv[2])
extracted = Path(sys.argv[3])

def digest(path):
    with path.open('rb') as stream:
        h = sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
        return h.hexdigest()

def pe(path):
    with path.open('rb') as stream:
        assert stream.read(2) == b'MZ', ('MZ', path.name)
        stream.seek(0x3c)
        pe_offset, = struct.unpack('<I', stream.read(4))
        stream.seek(pe_offset)
        assert stream.read(4) == b'PE\x00\x00', ('PE', path.name)
        machine, = struct.unpack('<H', stream.read(2))
        optional_offset = pe_offset + 24
        stream.seek(optional_offset)
        magic, = struct.unpack('<H', stream.read(2))
        assert magic in (0x10b, 0x20b)
        stream.seek(optional_offset + (96 if magic == 0x10b else 112) + 4 * 8)
        certificate_offset, certificate_length = struct.unpack('<II', stream.read(8))
    return machine, certificate_offset, certificate_length

executables = list(extracted.rglob('Prisma ChangeOrder.exe'))
assert len(executables) == 1, 'Missing/duplicate bundled app executable'
app_root = executables[0].parent
count = 0
unpacked_size = 0
for item in sorted(source.rglob('*')):
    if item.is_file():
        relative = item.relative_to(source)
        copy = app_root / relative
        assert copy.is_file(), ('Missing bundled file', relative)
        assert digest(copy) == digest(item), ('Bundle bytes differ', relative)
        count += 1
        unpacked_size += item.stat().st_size

for required in ('LICENSE.electron.txt', 'LICENSES.chromium.html',
    'resources/LICENSE-NSIS.txt', 'resources/THIRD-PARTY-NOTICES.txt',
    'resources/app.asar', 'locales/en-US.pak'):
    assert (app_root / required).is_file(), required

assert not (app_root / 'resources/web').exists(), 'Unexpected loose web payload'
with (app_root / 'resources/app.asar').open('rb') as stream:
    _, header_size = struct.unpack('<II', stream.read(8))
    assert 12 <= header_size <= 8 * 1024 * 1024, 'Unexpected ASAR header size'
    header = stream.read(header_size)
    string_size, = struct.unpack_from('<I', header, 4)
    assert 0 < string_size <= len(header) - 8
    page = json.loads(header[8:8 + string_size])['files']['web']['files']['index.html']
    assert not page.get('unpacked') and page['integrity']['algorithm'] == 'SHA256'

assert pe(installer) == (0x14c, 0, 0), 'Expected unsigned x86 NSIS setup stub'
assert pe(executables[0]) == (0x8664, 0, 0), 'Expected unsigned x64 Electron shell'
assert (app_root / 'PrismaChangeOrder.install-marker').is_file()
print(f'PASS: checked {count} extracted runtime files, {unpacked_size:,} bytes, SHA-256 exact match.')
print('PASS: setup PE machine=0x014c (NSIS stub); Electron PE machine=0x8664 (x64). Both have no Authenticode certificate table.')
print(f'Installer: {installer.name} ({installer.stat().st_size:,} bytes)')
print(f'SHA-256: {digest(installer)}')
