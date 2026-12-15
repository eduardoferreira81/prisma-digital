from pathlib import Path
import hashlib, math, json
from PIL import Image, ImageDraw, ImageFont
root=Path(__file__).resolve().parents[1]
art=root/'Artwork'
out=art/'Figures'
out.mkdir(exist_ok=True)
ST='/usr/share/fonts/truetype/artifacts'
def font(family,weight,size):
    prefix={'inter':'Inter','merriweather':'Merriweather'}[family]
    style={'normal':'400Regular','bold':'700Bold'}[weight]
    return ImageFont.truetype(f'{ST}/{family}/{prefix}_{style}.ttf',size)
def it(n): return font('inter','normal',n)
def bold(n): return font('inter','bold',n)
def ser(n): return font('merriweather','bold',n)

logo=art/'prisma-digital-original.png'
assert hashlib.sha256(logo.read_bytes()).hexdigest()=='8f4ac9cb068227cc96f722f58f05b099241f109ff107ec96d61a24acfa18fda7'
base=Image.new('RGB',(2100,3000),'#091526'); d=ImageDraw.Draw(base)
d.text((190,240),'P R I S M A   D I G I T A L   /   F I E L D   L I B R A R Y',font=bold(38),fill='#62d9e9')
d.line((190,337,1900,337),fill='#34516B',width=3)
d.text((180,527),'The Small',font=ser(175),fill='#F4F1EA')
d.text((180,753),"Contractor's",font=ser(175),fill='#F4F1EA')
d.text((178,1001),'Profit Handbook',font=ser(186),fill='#f5f3ed')
d.line((192,1295,470,1295),fill='#FF9A45',width=8)
d.text((190,1375),'How to Price Jobs, Control Costs,',font=it(66),fill='#C9DBE8')
d.text((190,1467),'and Protect Your Profit',font=it(66),fill='#C9DBE8')
# Editable original stylized staircase elevation. Deliberately not a technical drawing.
x0,y0=660,2560
for y in range(1770,2620,65):
    d.line((650,y,1900,y),fill='#142B40',width=2)
for x in range(650,1901,65):
    d.line((x,1770,x,2615),fill='#142B40',width=2)
xy=[(x0,y0)]
for j in range(7):
    x,y=xy[-1]; xy.extend([(x,y-93),(x+150,y-93)])
d.line(xy,fill='#62d9e9',width=8)
d.line([(x+32,y+37) for x,y in xy],fill='#315978',width=4)
d.line((x0,2580,1850,1845),fill='#315978',width=3)
d.line((x0,2660,1860,2660),fill='#4b6884',width=3)
for x in (x0,1860):
    d.line((x,2625,x,2695),fill='#4b6884',width=3)
d.text((667,2730),'DIAGRAM 001  /  STUDY IN STEPS',font=bold(32),fill='#81acc0')
base.paste(Image.open(logo),(185,2411))
d=ImageDraw.Draw(base)
d.line((190,2840,1900,2840),fill='#34516B',width=3)
d.text((190,2890),'EDITORIAL REVIEW 0.2.0  ·  PRIVATE PROOF',font=bold(32),fill='#94a9bd')
base.save(art/'Handbook-Cover-Proof.jpg',quality=96,subsampling=0,dpi=(300,300))
thumb=base.resize((150,214),Image.Resampling.LANCZOS)
thumb.save(art/'Cover-Thumbnail.png')
# A flat desk preview, deliberately no mock printed spine or claims.
preview=Image.new('RGB',(1450,1080),'#dbe3e8'); pd=ImageDraw.Draw(preview)
pd.rectangle((67,54,752,1020),fill='#afbdca')
preview.paste(base.resize((658,940),Image.Resampling.LANCZOS),(48,47))
pd.text((770,290),'PRIVATE REVIEW',font=bold(27),fill='#28627c')
pd.text((770,367),'The numbers',font=ser(62),fill='#091526')
pd.text((770,451),'behind the job.',font=ser(62),fill='#091526')
pd.line((772,580,1320,580),fill='#9fb3c2',width=2)
pd.text((772,636),'PDF / EPUB / Worksheets',font=it(34),fill='#344d61')
preview.save(art/'Handbook-Promo-Preview.jpg',quality=94,subsampling=0)

# One key visual per chapter; extra numeric material lives in the verified tables.
# Labels intentionally state stage and decision, not universal formulas.
flows={
1:('Follow one job',['Price promised','Resources used','Invoice sent','Cash received'],'Four records answer different questions about a single job.'),
3:('Build the overhead ledger',['Find recurring costs','Choose one treatment','Spread for pricing','Schedule actual cash'],'The pricing allowance and cash schedule are two views of the same underlying expense.'),
4:('Classify in two dimensions',['Trace to job?','Check cost behavior','Assign exactly once','Document exceptions'],'A job-traceable cost is not automatically variable, and shared overhead is not automatically fixed.'),
6:('Price materials at the job',['Purchase quantity','Delivery and handling','Usable yield','Credit or disposal'],'Track purchase quantities separately from what can actually be installed.'),
9:('Build a quote from scope',['Define what is included','Estimate resources','Assign overhead and risk','Set and review price'],'Contingency is a planned cost allowance, not the target profit.'),
10:('Stress-test the same quote',['Favorable assumptions','Expected assumptions','Adverse assumptions','Decision and trigger'],'Hold scope and price constant when isolating the effect of a cost assumption.'),
11:('Identify a change',['Compare to scope','Record the request','Flag cost and schedule','Resolve before proceeding'],'Keep clarification, correction, and requested additions separate.'),
13:('Investigate a production loss',['Notice the variance','Separate cause from symptom','Test a process change','Compare the next job'],'Rework and wasted materials consume real capacity even without a separate customer invoice.'),
14:('Follow a subcontract scope',['Define boundaries','Verify dependencies','Record exceptions','Close and reconcile'],'A cheap quote and a complete quote are different things.'),
16:('Re-estimate the finish',['Record actual cost','Rebuild remaining cost','Confirm supported revenue','Choose corrective action'],'Old assumptions do not get to survive just because the estimate originally balanced.'),
18:('Plan collection milestones',['Confirm local requirements','Connect payment to scope','Map outgoing cash','Test a late receipt'],'Run the cash forecast with a realistic collection date, not just the date printed on an invoice.'),
19:('Review an outstanding invoice',['Confirm delivery','Check the due date','Identify the blocker','Set the next step'],'An administrative problem and a disputed amount call for different conversations.'),
20:('Size a reserve from exposure',['Set a cash floor','Find the projected low','Stress-test delays','Plan staged funding'],'A reserve comes from an explicit cash exposure, not a universal percentage.'),
21:('Read profit by customer',['Start from job margin','Add account-specific burden','Check collection patterns','Choose terms and capacity'],'Treat long payment timing as a cash and risk characteristic, not an invented expense.'),
22:('Decide whether to bid',['Confirm scope fit','Check scarce capacity','Model downside and cash','Accept, redesign, or pass'],'Large revenue can still be a poor use of the next available crew week.'),
23:('Test a price change',['Set a viable price','Model volume response','Compare contribution','Review observed results'],'Keep observed quote outcomes separate from assumed customer response.'),
24:('Model the capacity step',['List incremental costs','Allow for ramp-up','Test collections','Define a stop trigger'],'A new truck or crew can raise overhead before extra production pays for it.'),
25:('Reconcile the job records',['Original baseline','Approved revisions','Cost and billing cutoff','Cash and final result'],'A single cutoff makes billed, collected, and unpaid amounts auditable.'),
26:('Close the weekly review',['Read the few exceptions','Rank by consequence','Assign a next action','Return to prior decisions'],'Write down what someone will do, by when, instead of simply noting the variance.'),
27:('Thirty days in four passes',['Record baseline costs','Compare pricing scenarios','Review active jobs','Repeat the measurement'],'The usable output is a small routine and a baseline, not a stack of unused forms.')
}
data=[]
for ch,(title,labels,caption) in flows.items():
    im=Image.new('RGB',(1620,350),'#eef3f6'); a=ImageDraw.Draw(im)
    a.text((38,25),title,font=ser(44),fill='#142a42')
    for i,label in enumerate(labels):
        x=38+i*394
        a.rounded_rectangle((x,112,x+367,315),radius=16,fill='#fffdf9',outline='#a7b7c2',width=2)
        a.text((x+19,130),str(i+1).zfill(2),font=bold(29),fill='#295875')
        ws=label.split(); lines=['']
        for w in ws:
            t=(lines[-1]+' '+w).strip()
            if a.textlength(t,font=bold(35))>325: lines.append(w)
            else: lines[-1]=t
        a.multiline_text((x+19,188),'\n'.join(lines),font=bold(35),spacing=7,fill='#15263b')
    ident=f'F{ch:02}'
    im.save(out/f'{ident}.png',dpi=(300,300))
    data.append(dict(ch=ch,id=ident,title=title,caption=caption,alt='; then '.join(labels)+'.',kind='process',values=labels))
charts={
2:('From revenue to operating income',['Revenue','Gross profit','Operating income'],[54000,16200,4700],'The same month at three points in the operating statement.','currency'),
5:('A smaller denominator raises labor cost',['1,800 productive hours','1,500 productive hours'],[40,48],'Annual loaded labor is $72,000 in both cases; paid hours stay at 2,080.','hour'),
7:('Break-even at a 40% contribution ratio',['Fixed operating costs','Contribution at $15,000 sales'],[6000,6000],'At $15,000 in illustrative sales, $6,000 of contribution exactly covers fixed operating costs.','currency'),
8:('One $8,000 cost, two selling prices',['25% markup','25% target margin'],[10000,10666.67],'The same percentage uses a different denominator. The markup price earns a 20% margin.','currency'),
12:('Do not collapse the change-order stages',['Signed extra','Invoiced for extra','Collected for extra'],[2500,0,0],'At the cutoff, the extra has a signed $2,500 value and $1,500 incurred cost, but no separate invoice or receipt.','currency'),
15:('Forecast vs. actual gross profit',['Estimated gross profit','Actual gross profit'],[6000,3000],'The $20,000 price stays fixed while direct cost rises from $14,000 to $17,000.','currency'),
17:('Cumulative project cash by week',['0','1','2','3','4','5'],[4000,-1000,-5000,1000,-4000,6000],'With no opening project cash, the worst balance is −$5,000 in week 2; final net cash is $6,000.','line'),
}
for ch,(title,labels,values,caption,unit) in charts.items():
    im=Image.new('RGB',(1620,560),'#eef3f6'); a=ImageDraw.Draw(im)
    a.text((42,28),title,font=ser(47),fill='#142a42')
    if unit=='line':
        def Y(v): return int(320-v/42)
        a.line((120,Y(0),1520,Y(0)),fill='#324a60',width=3)
        pts=[(160+i*260,Y(v)) for i,v in enumerate(values)]
        a.line(pts,fill='#237987',width=8)
        for (x,y),label,v in zip(pts,labels,values):
            a.ellipse((x-11,y-11,x+11,y+11),fill='#142a42')
            a.text((x,y-52 if v>=0 else y+15),f'${v:,.0f}'.replace('$-','−$'),font=bold(34),fill='#142a42',anchor='mt')
            a.text((x,514),'Week '+label,font=it(28),fill='#142a42',anchor='mt')
    else:
        maxv=max(values) or 1
        for i,(l,v) in enumerate(zip(labels,values)):
            y=137+i*111
            a.text((48,y+13),l,font=it(33),fill='#142a42')
            a.line((616,y,616,y+66),fill='#8098ac',width=3)
            x2=616+int(790*v/maxv)
            if v: a.rounded_rectangle((616,y,x2,y+64),radius=8,fill='#246b80' if not i else '#375779')
            label=(f'${v:,.2f}' if v%1 else f'${v:,.0f}')+('/hr' if unit=='hour' else '')
            a.text((x2+18,y+16),label,font=bold(35),fill='#142a42')
        a.text((48,489),'Bars start at zero  /  USD',font=it(26),fill='#354d64')
    ident=f'F{ch:02}'
    im.save(out/f'{ident}.png',dpi=(300,300))
    alt='; '.join(f'{l}: ${v:,.2f}' for l,v in zip(labels,values))+'.'
    data.append(dict(ch=ch,id=ident,title=title,caption=caption,alt=alt,kind=unit,labels=labels,values=values))
data.sort(key=lambda item:item['ch'])
(root/'Illustration Briefs/Figure-Register.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n', encoding="utf-8")
lines=['# Illustration and chart register','', 'Original diagrams, editable renderer in Layout/make_art.py. Flow maps are 1620 × 350 pixels; charts are 1620 × 560. Place at end of the assigned chapter, near the related narrative or example in a subsequent final-art pass. Nominal width no more than 5.4 in (300 ppi), proportion preserved. No artistic substitute should change numerical labels. Data tables and case timelines in the manuscript provide parallel text.','']
for f in data:
    lines+=['## '+f['id']+' · Chapter '+str(f['ch'])+' · '+f['title'],'','**Purpose/placement.** End-of-chapter synthesis of the decision in the caption. **Design.** '+('Read left to right, numbered cards with distinct stages.' if f['kind']=='process' else 'Use explicit USD values; start magnitude bars at zero, or show the crossed zero line in weekly order.')+' **Caption.** '+f['caption'],'','**Alternative text.** '+f['alt'],'','**Source inputs.** '+str(f['values']),'']
lines+=['## Narrative art, optional for final production','','N01 (ch. 1): Ben inventorying a job behind the tailgate of a parked work truck; quiet pencil/ink, tools and receipts, no legible financial figures, landscape 3:2 at 1800 × 1200 minimum. Alt: A contractor compares a job note with a receipt. Caption: Reconstruct the job before estimating the next one. N02 (ch. 16): an unoccupied remodel with three separate work areas at visibly different stages of completion, 3:2 at 1800 × 1200 minimum. Alt: Several rooms are at different stages of completion. Caption: Cost to finish depends on the work still remaining. These are enhancement briefs, not missing figures; no placeholders are inserted. The formal direction is coordinated with the editorial reviewer.','']
(root/'Illustration Briefs/Figure-Register.md').write_text('\n'.join(lines), encoding="utf-8")
