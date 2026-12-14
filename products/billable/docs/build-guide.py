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
EV = DOCS.parent / 'commercial'
LOGO = DOCS.parent / 'web/assets/prisma-digital.png'
DEFAULT_OUTPUT = DOCS.parent / 'dist' / 'Prisma-Billable-0.3.0-User-Guide.pdf'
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
    text(cv,'PRISMA DIGITAL   /   BILLABLE 0.3.0',M,24,8,rgb,'Helvetica-Bold')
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
    image(cv,LOGO,M,745,67,68)
    eyebrow(cv,'PRIVATE CANDIDATE USER GUIDE',M+88,712,CYAN)
    text(cv,'INDEPENDENT PROFESSIONALS   /   0.3.0',M+88,692,9,LIGHT,'Helvetica-Bold')
    text(cv,'Prisma Billable',M,630,43,WHITE,'Helvetica-Bold')
    para(cv,'Track your time. Recover lost revenue. Know your real profit.',M,603,CW,17,21,LIGHT)
    y=image(cv,EV/'overview-first-fold.png',M,531,CW,264,clip=.72)
    label=para(cv,'Real Billable dashboard in Chromium. All shown records are fictional.',M,y-10,size=9,color=LIGHT)
    rule(cv,M,W-M,label-18,'#344762')
    for i,(num,title) in enumerate([('02','Install, update and open'),('05','Read project profitability'),('03','Record and recover time'),('06','Reports, CSV and backup'),('04','Bill and reconcile')]):
        x=M+(i%2)*256; y=label-43-(i//2)*26
        text(cv,num,x,y,10,CYAN,'Helvetica-Bold');text(cv,title,x+27,y,11,WHITE)
    footer(cv,1,True);cv.showPage()
def setup(cv):
    y=page(cv,2,'Install and update','Open your workspace','This guide is for the private Windows x64 audit candidate. It is not a commercial release.')
    y=step(cv,1,'Verify and extract the Windows ZIP','Download the ZIP and compare the SHA-256 in the audit manifest. Extract the whole ZIP and launch the included Setup. Keep Windows protection enabled; if your policy stops the installer, record the result instead of overriding it.',y)
    y=step(cv,2,'Open the program or the demo','Use the Prisma Billable shortcut. The installed edition is designed to run on the device without an account or separate Node installation. Select <b>Explore sample data</b> on Overview to try a fictional session. Exit demo without saving changes into your own workspace.',y)
    y=step(cv,3,'Keep a separate recovery copy','In <b>Settings &amp; Backup</b>, download a verified .pbak before updating. Close Billable, keep the Windows user account unchanged and use the authorized newer installer. Reopen and check a historical record, receipt and balance.',y)
    note(cv,'This candidate is unsigned','An installer inspected on Linux is not a test of the Windows experience. Keep protection enabled, especially SmartScreen and any policy from your organization.',y)
    cv.showPage()
def time(cv):
    y=page(cv,3,'Time and calendar','Record and recover time','Start recording before you know which project to choose. Classify it when you have a moment.')
    y=step(cv,1,'Use the timer from any area','Click <b>Start timer</b> or choose a project first. Once running, <b>Timer details</b> adds activity and notes. Pause excludes the gap. Resume and stop to save. Ctrl+Shift+T starts or pauses without leaving the current area.',y)
    y=step(cv,2,'Use favorites and recent work','A saved time entry can be favorited in <b>Time</b>; visible favorites start directly from the timer bar. <b>Start recent</b> copies the recent classification into a new timer. Enter time manually by duration and date or by local start and end.',y)
    y=step(cv,3,'Resolve a clock discontinuity','If the application restarts or time cannot be reconciled, choose <b>Review interrupted timer</b>. Keep only verified time, enter a known duration, or discard the draft. The app does not invent unattended hours or monitor other apps.',y)
    y=step(cv,4,'Classify before charging','Open the unclassified inbox from Time, select entries and classify to a project. Fix conflicting intervals before billing. Open Calendar to add an entry by date or slot. Move and resize eligible records, or open them via Enter and adjust the fields. Gap settings adjusts review days and hours. A gap does not prove unrecorded work.',y)
    note(cv,'Local time and rounding','An ambiguous daylight-saving time asks for a choice; a nonexistent time is refused. Reports use the workspace time zone for positioned entries; choose it in Settings without changing stored instants. Billing rounding never replaces the original elapsed time.',y)
    cv.showPage()
def bill(cv):
    y=page(cv,4,'Billing and expenses','Bill and reconcile','Keep a record of charges and receipts handled elsewhere. Billable does not move money or issue a tax invoice.')
    y=step(cv,1,'Set a client, project, and pricing type','In <b>Clients</b>, add the account. In <b>Projects</b>, choose hourly, fixed price or non-billable. Set billing and direct internal rates if known. New rates affect new snapshots only; dated rules can be added in Settings.',y)
    y=step(cv,2,'Add expenses and source lines','Record a project expense, choose whether it is reimbursable and add an optional receipt. Under Billing, filter or select visible sources to create a charge. Choose eligible time or expense lines, or a portion of a fixed contract. Supply the reference, dates, and any discount.',y)
    y=step(cv,3,'Enter receipts, reversals, and corrections','Open the charge to record a full or partial receipt. Reverse a receipt from its history with a reason. If necessary, void the original charge with a reason and create a replacement; linked time is not silently editable.',y)
    y=table(cv,['Fixture','Result','Interpretation'],[('$1,000 charge','$700 outstanding','After $400 received and $100 reversed.'),('$300 net receipts','$700 outstanding','The reversal did not erase the original.')],y,[135,133,244])
    note(cv,'Share deliberately','Use Open billing document for a scoped statement. Check exactly which records and branding the preview shows. Exporting never sends it to a customer.',y)
    cv.showPage()
def profit(cv):
    y=page(cv,5,'Profitability and estimates','Read the operating result','Economic result is a management estimate, not accounting profit. Missing costs and rates are not treated as zero.')
    y=step(cv,1,'Distinguish the numbers','Period net billing uses issue and void dates. Period net receipts uses receipt and reversal dates. Open on period issues is the current balance for charges issued in the selected dates; total receivables ignores dates but keeps client and project filters. A time-based project uses historical rates; a fixed contract does not add hourly revenue. A fixed contract with no attribution date stays outside a month-specific result.',y)
    y=step(cv,2,'Compare projects and clients','Compare periods, sort by result or hourly rate, and open a name to see the components. Read the alerts. Lifetime budget consumption does not drop when you narrow the date filter.',y)
    y=step(cv,3,'Calculate the next quote','Hourly target uses usable billable hours and a percentage margin, not markup. Fixed project accounts for direct cost and a risk reserve, then shows break-even and additional-hour scenarios. Save a scenario or confirm copying it into a matching project.',y)
    y=image(cv,DOCS/'evidence'/'profitability-table.png',M,y,CW,176)-10
    para(cv,'Actual Profitability screen with fictional records. No customer data.',M,y,size=9,color=MUTED)
    cv.showPage()
def records(cv):
    y=page(cv,6,'Reporting and recovery','Own your records','A report is not a backup. A workspace backup is not automatically synchronized.')
    y=step(cv,1,'Review a report before exporting','Pick a report and relevant dates, client and project. Use Client copy only after choosing a client or project. Internal costs and margins are omitted from that copy. Print / Save PDF opens the applicable print flow; CSV covers all rows matched by the chosen controls.',y)
    y=step(cv,2,'Migrate with a CSV preview','Choose the data type first. Map headers to Billable fields, review the preview and confirm. Rows with timestamps need an explicit offset; date and duration are accepted without guessing a start time. The limited Clockify template is for an English Detailed Report with one person and unbilled entries in one confirmed offset. Use generic mapping for other sources.',y)
    y=step(cv,3,'Make and verify a .pbak','Choose full plain backup or Back up with password. Both include receipts. For encrypted files, Verify and restore asks for the original, exact password before a separate confirmation. Restoring replaces the current workspace; it does not merge.',y)
    y=note(cv,'Keep the password separately','A lost password may make an encrypted backup permanently unrecoverable. This does not encrypt the live workspace. Store private copies away from the device, and verify a restore before discarding any backup.',y)
    cv.showPage()
def main():
    parser=ArgumentParser()
    parser.add_argument('--output',type=Path,default=DEFAULT_OUTPUT)
    output=parser.parse_args().output;output.parent.mkdir(parents=True,exist_ok=True)
    cv=canvas.Canvas(str(output),pagesize=(W,H),invariant=1,pageCompression=1)
    cv.setTitle('Prisma Billable 0.3.0 | User Guide');cv.setAuthor('Prisma Digital')
    cover(cv);setup(cv);time(cv);bill(cv);profit(cv);records(cv);cv.save()
if __name__=='__main__':main()
