"""Draw original print-resolution case charts from verified itemized inputs."""
from pathlib import Path
import json
import re
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'Artwork/Figures'
REG = ROOT / 'Illustration Briefs/Part-V-VI-Figure-Register.json'
CASES = json.loads((ROOT / 'QA/case-fixtures.json').read_text(encoding="utf-8"))['cases']
MS = ROOT / 'Manuscript'
NAVY, MUTED, PALE = '#142a42', '#435c71', '#eef3f6'
TEAL, BLUE, AQUA, ORANGE = '#246b80', '#375779', '#b5d4db', '#edbd87'
FONT_DIR = Path('/usr/share/fonts/truetype/artifacts')
REGISTRY = []
W, H = 1620, 610


def font(size, weight='regular'):
    path = (FONT_DIR / ('merriweather/Merriweather_700Bold.ttf' if weight == 'serif'
                        else 'inter/Inter_700Bold.ttf' if weight == 'bold'
                        else 'inter/Inter_400Regular.ttf'))
    return ImageFont.truetype(str(path), size)


def number(v):
    return f'${abs(v):,.0f}' if v >= 0 else f'−${abs(v):,.0f}'


def start(title):
    im = Image.new('RGB', (W, H), PALE)
    canvas = ImageDraw.Draw(im)
    label(canvas, 48, 32, title, 45, 'serif')
    return im, canvas


def label(draw, x, y, value, size=34, weight='regular', color=NAVY, anchor='lt'):
    bounds = draw.textbbox((x, y), value, font=font(size, weight), anchor=anchor)
    assert bounds[0] >= 0 and bounds[1] >= 0 and bounds[2] <= W and bounds[3] <= H, bounds
    draw.text((x, y), value, anchor=anchor, font=font(size, weight), fill=color)


def register(im, ident, ch, title, caption, alt, kind, values, labels):
    assert ident not in {entry['id'] for entry in REGISTRY}
    im.save(OUT / f'{ident}.png', dpi=(300, 300), optimize=True)
    REGISTRY.append(dict(ch=ch, id=ident, title=title, caption=caption, alt=alt,
                         kind=kind, values=values, labels=labels))


def tables(ch):
    raw = (MS / f'ch{ch}.md').read_text(encoding="utf-8")
    table = re.search(r'(?m)(?:^\|.*\|\n){3,}', raw)[0]
    return [[c.strip() for c in ln.strip('|').split('|')] for ln in table.splitlines()[2:]]


def val(amount):
    return int(amount.replace('−', '-').replace('$', '').replace(',', ''))


def segment(draw, x1, x2, y, thickness, color, hatch=False):
    draw.rectangle((x1, y, x2, y+thickness), fill=color)
    if hatch:
        for x in range(x1, x2+1, 21):
            span = min(x2-x, thickness)
            draw.line((x, y+thickness, x+span, y+thickness-span), fill=NAVY, width=2)


def customer_figure():
    rows = tables(21)
    accounts = [r[0] for r in rows]
    sales, contr = ([val(r[i]) for r in rows] for i in (1, 4))
    title = 'The biggest customer did not contribute most'
    im, a = start(title)
    for x, key, amounts, cap in [(48, 'Revenue', sales, 40000), (837, 'Contribution', contr, 8000)]:
        a.rounded_rectangle((x, 115, x+730, 535), 11, fill='#fffdf9', outline='#91a7b8', width=2)
        label(a,x+27,145,key,33,'bold')
        for i,(acct,v) in enumerate(zip(accounts, amounts)):
            y=220+145*i
            label(a,x+27,y,acct,30)
            segment(a,x+27,x+27+round(v/cap*630),y+48,43,[TEAL,BLUE][i])
            label(a,x+693,y,number(v),34,'bold',anchor='rt')
    label(a,48,558,'Independent zero-based scales; compare bars within each panel.',28,color=MUTED)
    register(im,'F21-01',21,title,'After attributable service costs and before shared overhead, Juniper made the larger contribution.',
             'Bay Street sold $36,000 and contributed $4,000. Juniper sold $24,000 and contributed $7,200.',
             'currency',sales+contr,['Bay Street revenue','Juniper revenue','Bay Street contribution','Juniper contribution'])


def bid_figure():
    rows=tables(22)
    hours=[val(r[4]) for r in rows]
    contrib=[val(r[3]) for r in rows]
    gap=[val(r[6]) for r in rows]
    title='Two bids, one 80-hour lead opening'
    im,a=start(title)
    pos=435; span=1080
    for i,(r,h,c,g) in enumerate(zip(rows,hours,contrib,gap)):
        y=180+185*i
        label(a,48,y+5,r[0],34,'bold')
        label(a,48,y+61,f'{number(c)} contribution',30)
        end=pos+round(span*h/hours[0]); full=pos+span
        segment(a,pos,end,y,61,TEAL)
        label(a,pos+16,y+15,f'{h} hours booked',34,'bold','#ffffff')
        if end<full:
            segment(a,end,full,y,61,AQUA,True)
            a.rectangle((end+16,y+8,full-10,y+54),fill=PALE)
            label(a,end+30,y+15,f'{hours[0]-h} hours available',32,'bold')
        label(a,pos,y+82,f'{number(g)} peak modeled cash deficit',31)
    register(im,'F22-01',22,title,'A smaller commitment can preserve scarce lead time and working cash.',
             'Upgrade: 80 hours, $5,800 contribution and $7,000 peak cash deficit. Visits: 44 booked hours, 36 available, $4,300 contribution and $2,000 deficit.',
             'hour',hours+contrib+gap,['Upgrade hours','Visit hours','Upgrade contribution','Visit contribution','Upgrade peak deficit','Visit peak deficit'])


def price_figure():
    title='At a higher price, count two thresholds'
    im,a=start(title)
    def x(n): return int(235+(n-10)*79)
    def y(n): return int(438-n/12)
    label(a,48,119,'Operating result  /  $540 per job',34,'bold')
    for v in [0,1500,3000]:
        a.line((200,y(v),1480,y(v)),fill='#8299aa',width=3)
        label(a,173,y(v)-16,number(v),31,anchor='rt')
    a.line((x(10),y(-600),x(25),y(3000)),fill=TEAL,width=8)
    for n,description in [(12.5,'12.5 jobs to break even'),(18.75,'18.75 to match $1,500')]:
        yy=y(n*240-3000)
        xx=x(n)
        a.ellipse((xx-12,yy-12,xx+12,yy+12),fill=NAVY)
        box=a.textbbox((xx+20,yy-47),description,font=font(30,'bold'),anchor='lt')
        a.rounded_rectangle((box[0]-5,box[1]-4,box[2]+6,box[3]+4),4,fill=PALE)
        label(a,xx+20,yy-47,description,30,'bold')
    for n in [10,15,20,25]:
        label(a,x(n),503,str(n),29,anchor='mt')
    label(a,48,548,'Whole-job thresholds: 13 to break even; 19 to match or beat the original result.',31,color=MUTED)
    register(im,'F23-01',23,title,'Operating break-even and preserving the previous $1,500 profit are different thresholds.',
             'At $540 per job, costs assumed unchanged, break-even is 12.5 modeled jobs. Matching $1,500 operating profit takes 18.75. Whole-job thresholds: 13 and 19.',
             'line',[240,3000,12.5,18.75,13,19],['contribution per job','fixed costs','break-even modeled jobs','preserve result modeled jobs','break-even whole jobs','preserve result whole jobs'])


def capacity_figure():
    rows=tables(24)
    legacy=[val(row[4]) for row in rows]
    result=[val(row[5]) for row in rows]
    title='Growth changes what overhead has to recover'
    im,a=start(title)
    for index,(row,fixed,left) in enumerate(zip(rows,legacy,result)):
        at=151+119*index; leftx=470
        mid=leftx+round(fixed/32000*800); end=mid+round(left/32000*800)
        label(a,48,at+12,row[0].replace('Expanded, ','Expanded: '),30)
        segment(a,leftx,mid,at,62,BLUE)
        segment(a,mid,end,at,62,AQUA)
        label(a,leftx+29,at+16,number(fixed)+' fixed',30,'bold','#ffffff')
        label(a,end+25,at+16,number(left)+' result',31,'bold')
    label(a,48,546,'Zero-based bars show contribution before fixed operating costs are deducted.',28,color=MUTED)
    register(im,'F24-01',24,title,'At $80,000 in revenue, the larger operation earns less operating profit than it did at $60,000.',
             'Existing capacity: $15,000 fixed and $6,000 operating result. Slow expansion: $23,500 fixed and $2,100 result. Stronger expansion: $23,500 fixed and $6,900 result.',
             'currency',legacy+result,['Existing fixed','Slow ramp fixed','Stronger demand fixed','Existing result','Slow ramp result','Stronger demand result'])


def mounting_diagram():
    title='The part fits; the fastener pattern does not'
    im,a=start(title)
    for i,header in enumerate(['Existing plate', 'Replacement plate']):
        x=115+750*i
        label(a,x,135,header,36,'bold')
        a.rounded_rectangle((x,200,x+600,481),25,outline=TEAL,width=9)
        a.line((x+10,340,x+590,340),fill='#758b9c',width=4)
        pattern=[(145,0),(455,0)] if not i else [(180,-58),(420,58)]
        for dx,dy in pattern:
            cx=x+dx
            cy=340+dy
            a.ellipse((cx-25,cy-25,cx+25,cy+25),fill=NAVY)
    label(a,115,526,'Simplified plan views. Not to scale.',30,color=MUTED)
    register(im,'F25-01',25,title,'The incompatible mounting pattern added one short return visit.',
             'The existing plate shows two fastening points on a common centerline. The replacement shows two fastening points offset from it.',
             'diagram',[],[])


def cash_timeline():
    row = CASES[1]
    values = [0]+[x[2] for x in row['cash']]
    title='A remodel’s cash gap can reopen'
    im,a=start(title)
    def y(v): return 315-int(v/48)
    xs=[115+270*i for i in range(len(values))]
    a.line((48,y(0),1563,y(0)),fill='#8299aa',width=3)
    for i,(x,v) in enumerate(zip(xs,values)):
        yy=y(v)
        if i:
            x0,y0=xs[i-1],y(values[i-1])
            a.line((x0,y0,x,y0,x,yy),fill=TEAL,width=7)
        a.ellipse((x-10,yy-10,x+10,yy+10),fill=NAVY)
        label(a,x,yy-49 if v>=0 else yy+22,number(v),35,'bold',anchor='mt')
    labels=['Opening','Booked','Staged','Progress paid','Costs paid','Cutoff']
    for x,caption in zip(xs,labels):
        label(a,x,540,caption,28,anchor='mt')
    register(im,'F25-02',25,title,'The remodel finishes with $4,450 of job cash but first needs up to $7,550.',
             'Opening $0; booked $8,000; staged −$5,000; progress paid $9,000; remaining costs paid −$7,550; cutoff $4,450.',
             'line',values,labels)


def receivable_segments():
    row=CASES[2]['expected']
    amounts=[row['received'],row['receivable'],row['unbilled']]
    title='Earned revenue is not all billed or collected'
    im,a=start(title)
    width=1492; x0=64; denom=row['earned']; running=0
    labels=['Cash collected','Billed and unpaid','Earned, not billed']
    for i,(amount,name) in enumerate(zip(amounts,labels)):
        start_x=x0+int(width*running/denom)
        running+=amount
        end_x=x0+int(width*running/denom)
        segment(a,start_x,end_x,167,102,[TEAL,BLUE,ORANGE][i],hatch=i==2)
        bx=65+i*520
        a.rounded_rectangle((bx,329,bx+476,493),10,fill='#fffdf9',outline='#7d98ac',width=2)
        segment(a,bx+18,bx+58,356,21,[TEAL,BLUE,ORANGE][i],hatch=i==2)
        label(a,bx+70,348,name,30,'bold')
        label(a,bx+18,404,number(amount),46,'bold')
    label(a,64,548,'Total earned $30,000. Total billed $28,200.',31,color=MUTED)
    register(im,'F25-03',25,title,'Only $4,200 of the $6,000 still to collect is on issued invoices.',
             'Earned $30,000 equals collected $24,000 plus billed and unpaid $4,200 plus earned and not billed $1,800.',
             'currency',amounts,labels)


def loss_intervention():
    case=CASES[3]; mid=case['midjob']
    fixed=mid['incurred']; before=mid['original_to_complete']; after=mid['actual_to_complete']
    title='The intervention reduced a loss; it did not erase it'
    im,a=start(title)
    def x(v): return 410+round(v/29000*1010)
    for val_,top,caption in [(case['expected']['earned'],102,'Contract $24,000')]:
        at=x(val_)
        a.line((at,top+47,at,495),fill='#3d4853',width=4)
        label(a,at,top,caption,29,'bold',anchor='mt')
    for i,(caption,rem) in enumerate([('Before intervention',before),('Actual at completion',after)]):
        y=208+i*157
        label(a,48,y+16,caption,30,'bold')
        segment(a,x(0),x(fixed),y,65,BLUE)
        segment(a,x(fixed),x(fixed+rem),y,65,AQUA)
        a.line((x(case['expected']['earned']),y,x(case['expected']['earned']),y+65),fill=NAVY,width=4)
        label(a,460,y+18,number(fixed)+' incurred',32,'bold','#ffffff')
        label(a,x(fixed)+20,y+18,number(rem),32,'bold')
        label(a,x(fixed)+20,y+82,'Remaining work',26)
        label(a,x(0),y+82,number(fixed+rem)+' total direct cost',31)
    label(a,48,545,'The original estimate was $18,000. Remaining costs were $900 below the mid-job forecast.',29,color=MUTED)
    register(im,'F25-04',25,title,'The contractor spent $900 less on remaining work than forecast and still closed at a loss.',
             'Incurred $16,000 plus forecast $10,600 gave $26,600. Actual remaining cost $9,700 gave $25,700. Contract price $24,000; initial cost estimate $18,000.',
             'currency',[fixed,before,after,case['expected']['earned'],case['expected']['estimated_cost']],
             ['incurred at review','to finish forecast','to finish actual','contract','initial cost estimate'])


def weekly_fork():
    title='A receipt changes the week only if it arrives on time'
    im,a=start(title)
    a.rounded_rectangle((48,116,1542,272),10,fill='#fffdf9',outline='#91a7b8',width=2)
    label(a,70,143,'Opening usable cash: $8,200',34,'bold')
    label(a,70,208,'Payments due by Thursday: −$11,400',34,'bold')
    a.line((810,272,810,306,410,306,410,338),fill=TEAL,width=6)
    a.line((810,306,1180,306,1180,338),fill=TEAL,width=6)
    for i,(caption,v) in enumerate([('Confirmed-only balance',-3200),('If expected $4,000 arrives first',800)]):
        x=48+770*i
        a.rounded_rectangle((x,338,x+724,493),10,fill=[ORANGE,AQUA][i],outline='#91a7b8',width=2)
        label(a,x+23,360,caption,31,'bold')
        label(a,x+23,424,number(v),40,'bold')
    label(a,48,548,'Compare both cash views before authorizing another outlay.',31,color=MUTED)
    register(im,'F26-01',26,title,'Without the expected receipt, the near-term forecast shows a funding gap.',
             'Opening cash $8,200 minus $11,400 due leaves −$3,200 confirmed-only; a $4,000 receipt first would leave $800.',
             'currency',[8200,-11400,-3200,4000,800],['opening','scheduled payments','confirmed-only balance','expected receipt','balance if received first'])


for render in [customer_figure,bid_figure,price_figure,capacity_figure,mounting_diagram,
               cash_timeline,receivable_segments,loss_intervention,weekly_fork]:
    render()
REG.write_text(json.dumps(REGISTRY,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
print(f'{len(REGISTRY)} figures at {W} × {H}; all text boxes within bounds')
