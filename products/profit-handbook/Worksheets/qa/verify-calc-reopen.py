"""Read OOXML caches, without opening or modifying the release files.

Usage: python verify-calc-reopen.py RELEASE_DIR CALC_ROUNDTRIP_DIR
LibreOffice should convert disposable copies via '--headless --convert-to xlsx'.
"""
import math
from pathlib import Path
import posixpath
import sys
import xml.etree.ElementTree as E
from zipfile import ZipFile

M = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'


def formulas(path):
    result = {}
    with ZipFile(path) as z:
        assert z.testzip() is None
        assert not any('vba' in n.lower() or 'externallink' in n.lower() for n in z.namelist())
        workbook = E.fromstring(z.read('xl/workbook.xml'))
        relations = {r.attrib['Id']: r.attrib['Target']
                     for r in E.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
        sheets = workbook.find(M + 'sheets')
        assert len(sheets) == 10
        if 'xl/sharedStrings.xml' in z.namelist():
            strings = [ ''.join(t.text or '' for t in item.iter(M+'t'))
                        for item in E.fromstring(z.read('xl/sharedStrings.xml'))]
        else:
            strings = []
        for s in sheets:
            target = relations[s.attrib[R + 'id']]
            subpath = target.lstrip('/') if target.startswith('/') else posixpath.join('xl', target)
            root = E.fromstring(z.read(subpath))
            assert root.find(M+'sheetProtection') is not None, s.attrib['name']
            for c in root.iter(M+'c'):
                ctype = c.attrib.get('t', 'n')
                assert ctype != 'e', (s.attrib['name'], c.attrib['r'], c.findtext(M+'v'))
                f = c.find(M+'f')
                if f is None:
                    continue
                value = c.findtext(M+'v', '')
                if ctype == 's':
                    value = strings[int(value)]
                elif ctype == 'inlineStr':
                    value = ''.join(t.text or '' for t in c.iter(M+'t'))
                elif ctype in {'n','b'} and value != '':
                    value = float(value)
                result[s.attrib['name'], c.attrib['r']] = value
    return result


if __name__ == '__main__':
    release, calc = map(Path, sys.argv[1:])
    for version in ('Clean', 'Demo'):
        filename = f'Prisma-Contractor-Toolkit-{version}.xlsx'
        baseline = formulas(release/filename)
        reopened = formulas(calc/filename)
        assert set(baseline) == set(reopened), (set(baseline)-set(reopened), set(reopened)-set(baseline))
        for key in baseline:
            lhs, rhs = baseline[key], reopened[key]
            if isinstance(lhs, (int, float)) and isinstance(rhs, (int, float)):
                assert math.isclose(lhs, rhs, rel_tol=2e-13, abs_tol=1e-9), (key, lhs, rhs)
            else:
                assert lhs == rhs, (key, lhs, rhs)
        print(f'PASS {filename}: {len(baseline)} cached formula results agree after LibreOffice Calc reopen/recalculation and temporary XLSX export; 10 protected sheets retained.')
