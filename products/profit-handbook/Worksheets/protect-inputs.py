from copy import deepcopy
from pathlib import Path
import io, json, re, sys, zipfile, xml.etree.ElementTree as E
N='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
q=lambda name: f'{{{N}}}{name}'
E.register_namespace('',N)
filename=Path(sys.argv[1])
read=filename.read_bytes()
patched={}
report=[]
with zipfile.ZipFile(io.BytesIO(read)) as z:
    workbook=E.fromstring(z.read('xl/workbook.xml'))
    calc=workbook.find(q('calcPr'))
    if calc is None:
        calc=E.SubElement(workbook,q('calcPr'))
    calc.attrib.update(calcMode='autoNoTable',iterate='1',iterateCount='100',iterateDelta='0.001')
    patched['xl/workbook.xml']=E.tostring(workbook,encoding='utf-8',xml_declaration=True)
    styles=E.fromstring(z.read('xl/styles.xml'))
    fills=styles.find(q('fills'))
    xfs=styles.find(q('cellXfs'))
    amber=set()
    for i,fill in enumerate(fills):
        elt=fill.find('.//'+q('fgColor'))
        if elt is not None and elt.get('rgb','').upper().endswith('FFF3D8'):
            amber.add(i)
    assert amber,'Input fill was not exported'
    cloned={}
    for part in (x for x in z.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+\.xml',x)):
        sh=E.fromstring(z.read(part))
        for cell in sh.iter(q('c')):
            index=int(cell.get('s','0'))
            attr=xfs[index]
            if int(attr.get('fillId','0')) not in amber:
                continue
            assert cell.find(q('f')) is None, f'Unexpected formula in an input style at {part}:{cell.attrib}'
            if index not in cloned:
                new=deepcopy(attr)
                new.set('applyProtection','1')
                p=new.find(q('protection'))
                if p is None:p=E.SubElement(new,q('protection'))
                p.set('locked','0')
                cloned[index]=len(xfs)
                xfs.append(new)
            cell.set('s',str(cloned[index]))
        cells=[c.attrib['r'] for c in sh.iter(q('c')) if int(c.get('s','0')) in cloned.values()]
        assert cells,part
        assert sh.find(q('sheetProtection')) is None
        kids=list(sh)
        retain={q('sheetPr'),q('dimension'),q('sheetViews'),q('sheetFormatPr'),q('cols'),q('sheetData'),q('sheetCalcPr')}
        position=next((i for i,node in enumerate(kids) if node.tag not in retain),len(kids))
        sh.insert(position,E.Element(q('sheetProtection'),sheet='1',objects='1',scenarios='1',selectLockedCells='0',selectUnlockedCells='0'))
        patched[part]=E.tostring(sh,encoding='utf-8',xml_declaration=True)
        report.append((part,len(cells)))
    xfs.set('count',str(len(xfs)))
    patched['xl/styles.xml']=E.tostring(styles,encoding='utf-8',xml_declaration=True)
    with zipfile.ZipFile(filename.with_suffix('.patched'), 'w',zipfile.ZIP_DEFLATED) as out:
        for item in z.namelist(): out.writestr(item, patched[item] if item in patched else z.read(item))
    filename.with_suffix('.patched').replace(filename)
with zipfile.ZipFile(filename) as z:
    assert z.testzip() is None
    assert not any('vba' in f.lower() or 'externalLink' in f for f in z.namelist())
print(filename.name,json.dumps(report))
