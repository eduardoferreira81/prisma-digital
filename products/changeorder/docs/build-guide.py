#!/usr/bin/env python3
"""Build the English user guide from actual release evidence.
Run: python3 docs/build-guide.py (requires reportlab, Pillow, and pdftoppm).
The output is an authoring draft; the shipped PDF is the committed canonical file.
Optional evidence screenshots are used only when present.
"""
from argparse import ArgumentParser
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from xml.sax.saxutils import escape

from PIL import Image
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

DOCS = Path(__file__).resolve().parent
EV = DOCS / 'evidence'
LOGO = DOCS.parent / 'web/assets/prisma-digital.png'
DEFAULT_OUTPUT = DOCS.parent / 'dist' / 'Prisma-ChangeOrder-User-Guide.authoring.pdf'
W, H, M = 612, 792, 50
INK = '#102039'
NAVY = '#081326'
PANEL = '#142540'
CYAN = '#00D9F5'
BLUE = '#007087'
MUTED = '#465872'
PALE = '#F0F5FA'
LINE = '#CFDCE9'
WHITE = '#F5F7FA'
LIGHT = '#B4C4DC'
CW = W-2*M

def c(v):
    return HexColor(v)

def para(cv, text, x, top, w=CW, size=11, leading=None, color=INK, bold=False):
    p = Paragraph(text, ParagraphStyle('body', fontName='Helvetica-Bold' if bold else 'Helvetica',
                  fontSize=size, leading=leading or size*1.35, textColor=c(color)))
    _, height = p.wrap(w, H)
    if height > top-37:
        raise RuntimeError(f'Paragraph would cross the footer: {text[:90]}')
    p.drawOn(cv,x,top-height)
    return top-height

def text(cv, value, x, y, size=11, color=INK, font='Helvetica'):
    cv.setFont(font,size)
    cv.setFillColor(c(color))
    cv.drawString(x,y,value)

def lines(cv, value, x, y, size=11, color=INK, font='Helvetica-Bold'):
    return para(cv,escape(value),x,y,size=size,color=color,bold=font.endswith('Bold'))

def rule(cv,x1,x2,y,color=LINE):
    cv.setStrokeColor(c(color))
    cv.setLineWidth(.65)
    cv.line(x1,y,x2,y)

def box(cv,x,top,w,h,fill=PALE,stroke=None,r=9):
    cv.setFillColor(c(fill))
    if stroke:
        cv.setStrokeColor(c(stroke))
    cv.roundRect(x,top-h,w,h,r,stroke=bool(stroke),fill=1)

def image(cv,source,x,top,maxw,maxh,clip=None,crop=None):
    im = Image.open(source)
    ow,oh=im.size
    if clip:
        im=im.crop((0,0,ow,round(oh*clip)))
    if crop:
        im=im.crop(tuple(round(v*(ow if i%2==0 else oh)) for i,v in enumerate(crop)))
    w,h=im.size
    scale=min(maxw/w,maxh/h)
    cv.drawImage(ImageReader(im),x,top-h*scale,w*scale,h*scale,mask='auto')
    return top-h*scale

def eyebrow(cv,value,x,y,color=BLUE):
    cv.saveState()
    t=cv.beginText()
    t.setTextOrigin(x,y)
    t.setCharSpace(1.1)
    t.setFont('Helvetica-Bold',9)
    t.setFillColor(c(color))
    t.textOut(value.upper())
    cv.drawText(t)
    cv.restoreState()

def footer(cv,n,dark=False):
    rgb=LIGHT if dark else MUTED
    rule(cv,M,W-M,40,'#344762' if dark else LINE)
    text(cv,'PRISMA DIGITAL   /   CHANGEORDER 1.1.1',M,24,8,rgb,'Helvetica-Bold')
    cv.setFont('Helvetica',8)
    cv.setFillColor(c(rgb))
    cv.drawRightString(W-M,24,f'USER GUIDE    /    {n:02d}')

def page(cv,n,section,title,sub):
    cv.setFillColor(c(NAVY))
    cv.rect(0,H-28,W,28,stroke=0,fill=1)
    eyebrow(cv,f'{n-1:02d}  /  {section}',M,725)
    text(cv,title,M,679,30,INK,'Helvetica-Bold')
    top=para(cv,sub,M,662,size=11.7,leading=16,color=MUTED)-22
    footer(cv,n)
    return top

def step(cv,n,title,body,top):
    cv.setFillColor(c(PANEL))
    cv.circle(M+13,top-15,13,stroke=0,fill=1)
    cv.setFillColor(c(CYAN))
    cv.setFont('Helvetica-Bold',10)
    cv.drawCentredString(M+13,top-18.5,str(n))
    x=M+37
    y=para(cv,escape(title),x,top-1,CW-37,size=12.2,bold=True)
    return para(cv,body,x,y-4,CW-37,size=10.8,leading=15.2,color=MUTED)-17

def note(cv,title,body,top,fill=PALE):
    p=Paragraph(body,ParagraphStyle('note',fontName='Helvetica',fontSize=10.25,leading=14,textColor=c(INK)))
    _,height=p.wrap(CW-34,H)
    if top-(height+43)<49:
        raise RuntimeError(f'Note crosses footer: {title}')
    box(cv,M,top,CW,height+43,fill)
    eyebrow(cv,title,M+17,top-18)
    p.drawOn(cv,M+17,top-28-height)
    return top-height-55

def small_heading(cv,title,top):
    return para(cv,escape(title),M,top,size=14,bold=True)-7

def table(cv,columns,rows,top,widths):
    x=M
    rowh=25
    cv.setFillColor(c(PANEL))
    cv.rect(x,top-rowh,CW,rowh,stroke=0,fill=1)
    at=x
    for col,width in zip(columns,widths):
        text(cv,col,at+9,top-16,9.4,WHITE,'Helvetica-Bold')
        at+=width
    y=top-rowh
    for i,row in enumerate(rows):
        cv.setFillColor(c(PALE if i%2==0 else '#FFFFFF'))
        cv.rect(x,y-rowh,CW,rowh,stroke=0,fill=1)
        at=x
        for j,(val,width) in enumerate(zip(row,widths)):
            text(cv,val,at+9,y-16,9.3,INK,'Helvetica-Bold' if j==0 else 'Helvetica')
            at+=width
        rule(cv,x,x+CW,y-rowh)
        y-=rowh
    return y-14

def cover(cv):
    cv.setFillColor(c(NAVY));cv.rect(0,0,W,H,stroke=0,fill=1)
    image(cv,LOGO,M,744,67,68)
    eyebrow(cv,'Product guide',M+87,713,CYAN)
    text(cv,'LOCAL-FIRST WORKSPACE   /   1.1.1',M+87,692,9,LIGHT,'Helvetica-Bold')
    text(cv,'Prisma ChangeOrder',M,625,40,WHITE,'Helvetica-Bold')
    para(cv,'A practical guide for contractors who need to know what changed, what was approved, what was completed, and what still needs to be billed.',M,601,CW-32,14,20,LIGHT)
    y=image(cv,EV/'dashboard.png',M,520,CW,259,clip=.63)
    label=para(cv,'Actual dashboard with fictional sample data.',M,y-9,size=9.3,color=LIGHT)
    rule(cv,M,W-M,label-21,'#344762')
    for i,(num,section) in enumerate([
        ('02','Set up the app'),('05','Share a report'),
        ('03','Create your first order'),('06','Back up and update safely'),
        ('04','Record approval and billing'),('07','Optional operating controls'),
    ]):
        col=i%2;row=i//2;x=M+col*256; ty=label-48-row*27
        text(cv,num,x,ty,10,CYAN,'Helvetica-Bold');text(cv,section,x+27,ty,10.7,WHITE)
    footer(cv,1,True);cv.showPage()

def setup(cv):
    y=page(cv,2,'Install and orient','Set up the app','The Windows desktop edition includes what it needs to run. No Prisma account, subscription, browser setup or Internet connection is required.')
    y=step(cv,1,'Extract the download','In File Explorer, extract the ZIP to a folder you can find again. Open the included <b>Setup</b> application.',y)
    y=step(cv,2,'Follow Windows setup','When setup finishes, ChangeOrder opens. To open it again, look for <b>Prisma ChangeOrder</b> in Start or use the desktop shortcut. Use the window close button to exit.',y)
    y=step(cv,3,'Check a Windows warning before proceeding','The installer is not digitally signed by Prisma Digital. Windows may warn about an unknown publisher or your organization may block it. Verify the download source and SHA-256; do not disable protections or override organizational policy.',y)
    y=step(cv,4,'Start with a clean workspace or move your records','The installed app does not read records from a previous browser preview. To transfer them, export a backup from the original browser and restore it inside the installed app. See page 6.',y)
    note(cv,'Try before entering real data','Select <b>Explore sample data</b> from the Dashboard. The <b>Demo mode</b> banner identifies the fictional workspace. Demo edits do not affect your saved records and are discarded when you exit or reload. Choose <b>Exit demo</b> to return.',y)
    cv.showPage()

def create(cv):
    y=page(cv,3,'Customers, projects and orders','Create your first order','Start with a customer and a project. The extra work belongs to that project, so you do not have to enter the same contact details each time.')
    y=step(cv,1,'Add a customer','Open <b>Customers</b> and select <b>New customer</b>. Enter a full name, then add company and contact details as needed. Use <b>View</b> to see linked projects and orders. Archiving retains linked history.',y)
    y=step(cv,2,'Add the job site','Open <b>Projects</b> and select <b>New project</b>. Pick the customer, give the project a name and add the site, dates or optional original budget.',y)
    y=step(cv,3,'Record the extra scope','Use <b>Record extra work</b> on the initial Dashboard or create an order from <b>Change orders</b>. The only active project is preselected. Enter a clear title and save a draft; add scope, pricing and files when ready. Use <b>Cost catalog</b> in Settings for reusable items, then copy a saved cost into an estimate. Copies can be edited without changing the catalog.',y)
    y=step(cv,4,'Check the estimate before recording approval','Choose <b>Markup on cost</b> or <b>Margin on final price</b>. A 25% markup on $80 is $100; a 25% margin on $80 is $106.67. Review your scope and estimate, then save the order as a Draft.',y)
    y=note(cv,'Keep the evidence with the record','Keep an external copy of client approval. The status history records who entered the change, when it happened and the amount recorded. From the Dashboard, <b>Awaiting approval</b> puts the oldest submission first; this is waiting time, not a contractual due date. It does not send the request, sign on anyone\'s behalf, or certify a legal agreement.',y)
    screenshot=EV/'order-detail.png'
    if screenshot.is_file():
        y=image(cv,screenshot,M,y,CW,110,crop=(.195,.166,.98,.282))-8
        para(cv,'Actual order detail: amount columns are separate from the status badge. Sample records are fictional.',M,y,size=9,color=MUTED)
    cv.showPage()

def lifecycle(cv):
    y=page(cv,4,'Approvals and the billing ledger','From approved to paid','An approved amount, an invoice amount and cash received are different numbers. Use the order detail to keep those records separate.')
    box(cv,M,y,CW,49,PANEL)
    eyebrow(cv,'Typical workflow',M+14,y-16,CYAN)
    text(cv,'Draft  >  Submitted  >  Approved  >  In Progress  >  Completed  >  Billed',M+14,y-34,10.4,WHITE,'Helvetica-Bold')
    y-=64
    y=para(cv,'Open <b>Record status change</b>. Pick the next state, then record your name, date and notes. For <b>Approved</b>, record the amount authorized outside the app. Use actual rejection or cancellation when appropriate; available transitions depend on the current state.',M,y,size=10.7,leading=15.1,color=MUTED)-15
    y=small_heading(cv,'Worked example: moving a sink supply line',y)
    y=table(cv,['Entry','Calculation','Result'],[
        ('Estimated','80.00 cost + 25% markup','$100.00'),
        ('Approved and completed','Approved amount is recorded before work','$100.00'),
        ('Billed','Record one external invoice for $60.00','$60.00'),
        ('Received','Record one external receipt for $15.00','$15.00'),
        ('Unbilled','100.00 completed minus 60.00 billed','$40.00'),
        ('Outstanding','60.00 billed minus 15.00 received','$45.00'),
    ],y,[140,257,115])
    y=para(cv,'In <b>Billing and receipts</b>, use <b>Add billing entry</b> and <b>Add receipt</b>. Keep the dates, references and amounts from your external records. A partially billed order remains Completed; record Billed after the full approved work value has been billed. This does not mean the invoice has been paid.',M,y,size=10.7,leading=15,color=MUTED)-14
    note(cv,'Correct an entry without erasing it','Use <b>Adjust</b> beside a billing or receipt entry. Record the reason and date; correction adds an offset and a replacement, while reversal only adds the offset. If a billing correction would leave receipts higher than billing, correct the receipts first. This does not move money.',y)
    cv.showPage()

def reports(cv,report_png):
    y=page(cv,5,'Reporting and handoff','Share a clear record','Create a customer-ready document from the same saved records you use to run the job.')
    y=step(cv,1,'Choose the report and its scope','Open <b>Reports</b>. Pick Change Order Report, Project Summary, Approved Extras, Unbilled Services, Financial Summary or Customer History. Select the relevant record or filters where offered.',y)
    y=step(cv,2,'Review and save the PDF','Check the preview, then select <b>Save as PDF</b> in the Windows app and pick a folder and filename. In the separate browser build, use <b>Print / Save as PDF</b> and select a PDF destination. Review all pages before sharing.',y)
    with Image.open(report_png) as im:
        iw,ih=im.size
        preview=im.crop((round(iw*.042),round(ih*.025),round(iw*.958),round(ih*.49)))
        cropped=Path(report_png).with_name('cropped-report.png');preview.save(cropped)
    y=para(cv,'To include job photos, check only the files intended for this report. Configure your company name, contact and an optional logo under <b>Settings &amp; backup → Report branding</b>. Branding is printed on documents only.',M,y,size=10,leading=14,color=MUTED)-12
    image_top=y
    box(cv,M,image_top,CW,233,'#FFFFFF',LINE,7)
    y=image(cv,cropped,M+9,image_top-9,CW-18,215)-11
    y=min(y,image_top-246)
    y=para(cv,'Detail from an actual Change Order Report PDF, generated using the app\'s fictional demo records.',M,y,size=9.2,color=MUTED)-12
    para(cv,'Exporting or printing a report does not send it to anyone. Check names, contact details and amounts before sharing outside your business.',M,y,size=10,leading=13.5,color=MUTED)
    cv.showPage()

def backups(cv):
    y=page(cv,6,'Data protection and updates','Back up and update safely','Records are stored under your Windows account on this device. A separate portable backup protects your job history and lets you move it to another machine.')
    y=step(cv,1,'Download and verify a usable backup','Open <b>Settings &amp; backup</b> and select <b>Download verified backup</b>. Confirm the .pcobak file downloaded. It includes customers, projects, order histories, billing, receipts, branding and attachments. Keep a copy somewhere separate, private and access-controlled: the backup is not encrypted.',y)
    y=step(cv,2,'Restore only after preserving existing records','For a transfer or recovery, open ChangeOrder in the destination account or workspace, exit Demo mode, and select the .pcobak file (or an older ChangeOrder JSON backup) under <b>Backup file</b>. Choose <b>Verify and restore</b>, review the summary, then select <b>Replace with backup</b> only if you intend to replace the destination. Restoration is not a merge. Review a known project and attachment after restoring.',y)
    y=step(cv,3,'Use CSV for analysis, not recovery','<b>Export CSV</b> gives you an order ledger for review. It is not a full backup and cannot restore your workspace. Make a fresh backup before installing an update or moving to another computer.',y)
    y=step(cv,4,'Update under the same Windows account','Download a fresh backup. Close ChangeOrder and run the newer installer under the same Windows account. Open ChangeOrder from Start and check a known order and attachment. There are no automatic online updates.',y)
    note(cv,'If the app looks empty','Check that you are not in Demo mode and that you are using the original Windows account. The app and browser preview use separate workspaces. Avoid clearing data; use a trusted backup if needed.',y)
    cv.showPage()

def optional_controls(cv):
    y=page(cv,7,'Optional operating controls','Keep your view simple','None of these controls is required to create an order or record a payment. They work on this device only.')
    y=step(cv,1,'Record a direct cost when known','Open a saved order and use <b>Actual job cost</b>. A blank value means unknown; a zero is an explicit cost. The gross result combines the approved completed value and the actual direct cost. It is not cash received, net profit, or tax accounting.',y)
    y=step(cv,2,'Set the opening contract amount','Set <b>Original contract value</b> on the project separately from the internal cost budget. Project View compares the starting contract, active approved extras, and their sum. This calculation does not amend a contract or create an invoice.',y)
    y=step(cv,3,'Prioritize approvals and inspect posted amounts','In an order, open <b>Scope, reason and internal notes</b> and enter an optional approval target. The queue prioritizes expired and upcoming targets. On the Dashboard, <b>Monthly billing and receipts</b> separates the net amounts by posting date over six months when postings exist.',y)
    y=step(cv,4,'Move catalog items using your own spreadsheet','Under <b>Settings &amp; backup</b>, download the catalog CSV template or export existing items. Import UTF-8 in the workspace currency and review the preview. Imports add new items but never overwrite existing prices. Use a .pcobak file for full workspace recovery.',y)
    cv.showPage()

def main():
    for asset in (LOGO,EV/'dashboard.png',EV/'reports-demo-order.pdf'):
        if not asset.is_file():
            raise SystemExit(f'Missing required release evidence: {asset}')
    parser=ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    output=parser.parse_args().output
    output.parent.mkdir(parents=True, exist_ok=True)
    cv=canvas.Canvas(str(output),pagesize=(W,H),invariant=1,pageCompression=1)
    cv.setTitle('Prisma ChangeOrder 1.1.1 - User Guide')
    cv.setAuthor('Prisma Digital')
    cv.setSubject('Installation, change orders, financial tracking, reports and backup')
    with TemporaryDirectory(prefix='prisma-report-preview-') as td:
        png=Path(td)/'report.png'
        run(['pdftoppm','-f','1','-l','1','-singlefile','-r','150','-png',
             str(EV/'reports-demo-order.pdf'),str(png.with_suffix(''))],check=True)
        cover(cv);setup(cv);create(cv);lifecycle(cv);reports(cv,png);backups(cv);optional_controls(cv)
        cv.save()
    print(output)

if __name__=='__main__':
    main()
