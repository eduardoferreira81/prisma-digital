"""Build from versioned chapter Markdown. Execute from any directory."""
import pathlib as p, json, subprocess as s, re, os, sys
r=p.Path(__file__).resolve().parents[1]
os.chdir(r)
P=p.Path
work=P('Layout/.tmp')
work.mkdir(parents=True,exist_ok=True)
name='The-Small-Contractors-Profit-Handbook-Release-Candidate-0.4.1'
meta="""---
title: "The Small Contractor's Profit Handbook"
subtitle: "Estimating Job Prices, Tracking Costs, and Understanding Profit"
author: Prisma Digital
publisher: Prisma Digital
lang: en-US
date: 2026-12-12
description: "Private Release Candidate 0.4.1. An illustrated management guide for independent contractors and small construction businesses."
identifier: "urn:uuid:0768cd60-39cd-433c-88ad-5eab0422ba2c"
rights: "Copyright 2026 Prisma Digital. Private release candidate. Not for sale."
---
"""
parts={1:('I','The Profit Problem','One finished job can reveal where the money went: into too small a price, too much time on site, or a delay between the work and the check.'),
4:('II','Pricing for Profit','Before a price goes on the quote, it starts as a set of assumptions about the work, the crew, and everything the business has to recover.'),
11:('III','Protecting Your Profit','Once the work starts, the original quote tells only part of the story. Actual cost, documented changes, and the work still ahead tell the rest.'),
17:('IV','Cash Flow and Financial Control','A profitable job can still leave the business short of cash on the day a supplier needs to be paid. The dates on which money moves can matter as much as the amounts.'),
21:('V','Building a Better Business','Job records give a small business a way to compare customers, prices, and the capacity it would take to do different work.'),
25:('VI',"The Contractor’s Profit System",'Four complete jobs bring the records together. The weekly and 30-day reviews show how the same questions can fit into a small business’s routine.')}
figs={}
for js in sorted(P('Illustration Briefs').glob('*Register*.json')):
    for f in json.loads(js.read_text(encoding="utf-8")):
        if (P('Artwork/Figures') / (f['id']+'.png')).is_file():
            figs.setdefault(int(f['ch']),[]).append(f)
required=[P(f'Manuscript/ch{i:02}.md') for i in range(1,28)]
assert all(f.is_file() and len(f.read_text(encoding="utf-8").split())>650 for f in required), 'Missing substantive chapters'
def chapter(i,withfig=True):
    text=required[i-1].read_text(encoding="utf-8").strip()
    title,body=text.split('\n',1)
    title=re.sub(r'\s*\{#.*?\}\s*$','',title)
    title=re.sub(r'^#\s*(?:Chapter\s+)?\d+\s*(?:[:.—–-])\s*','',title)
    result=f'# {i}. {title} {{#ch{i:02}}}\n{body}\n'
    if withfig:
        blocks=re.split(r'\n\s*\n',body.strip())
        before={}
        entries=figs.get(i,[])
        # Place the main teaching aid inside the chapter, not on a separate endplate.
        for j,f in enumerate(entries):
            # Case chart placement follows the respective narrative, not a gallery.
            if f.get('placement'):
                ix=next((idx for idx,b in enumerate(blocks) if f['placement'] in b),None)
                assert ix is not None, (i,f['placement'])
                k=min(ix+(2 if blocks[ix].startswith('#') else 1),len(blocks)-1)
            elif i==25 and '-' in f['id']:
                case=int(f['id'].split('-')[-1])
                pattern=(r'^##+ Case '+str(case+1)+r':' if case<4 else r'^##+ What to do')
                k=next((idx for idx,b in enumerate(blocks) if re.search(pattern,b)),len(blocks)-1)
            else:
                fraction=0.33+j*0.26
                k=min(max(2,int(len(blocks)*fraction)),len(blocks)-2)
                # Never insert a figure between a heading and its following paragraph.
                while k>1 and blocks[k-1].startswith('#'): k-=1
            caps=f"**{f['id']} · {f['title']}.** {f['caption']}"
            before.setdefault(k,[]).append(f"![{caps}](Artwork/Figures/{f['id']}.png){{width=100%}}\n\n*Figure description:* {f['alt']}")
        seq=[]
        for k,b in enumerate(blocks):
            seq.extend(before.get(k,[]))
            seq.append(b)
        result=f'# {i}. {title} {{#ch{i:02}}}\n\n'+'\n\n'.join(seq)+'\n'
    return result
pb='\n\n\\clearpage\n\n'
pieces=[P('Manuscript/front.md').read_text(encoding="utf-8")]
for i in range(1,28):
    if i in parts:
        rn,t,d=parts[i]
        pieces.append(f'# Part {rn}. {t} {{#part-{rn.lower()}}}\n\n{d}\n')
    pieces.append(chapter(i))
appendix=P('Manuscript/appendices.md').read_text(encoding="utf-8")
pieces.extend(re.split(r'\n(?=# Appendix )',appendix))
pieces.append(P('Manuscript/notes.md').read_text(encoding="utf-8"))
combined='\n\n'.join(pieces)
P('Manuscript/Complete-Manuscript.md').write_text(meta+'\n'+combined, encoding="utf-8")
format='markdown-tex_math_dollars+implicit_figures+raw_tex'
def run(*args):
    print('>',*args,flush=True)
    s.run(args,check=True)
def render(md,pdf,toc=False):
    from weasyprint import HTML, CSS
    args=['pandoc',str(md),'-f',format,'--standalone','--template=Layout/book.html','--metadata','title=The Small Contractor’s Profit Handbook']
    if toc: args+=['--toc','--toc-depth=1']
    html=s.check_output(args,text=True)
    # The introductory statement has 10 rows and one final total. Keep
    # the same type size while tightening cell padding on that table only.
    def first_statement(m):
        t=m[0]
        if re.search(r'Simplified operating statement, one\s+illustrative month', t):
            t=t.replace('<table>', '<table class="opening-statement">', 1)
        return t
    html=re.sub(r'<table\b[^>]*>.*?</table>', first_statement, html, flags=re.S)
    html=re.sub(r'<p><em>Figure description:</em>.*?</p>','',html,flags=re.S)
    # The alt sentence supplements the shorter printed caption.
    for entries in figs.values():
        from html import escape
        for f in entries:
            pattern=r'(<img src="Artwork/Figures/'+re.escape(f['id'])+r'\.png"[^>]*?alt=")[^"]*(")'
            html=re.sub(pattern,lambda m:m[1]+escape(f['alt'],quote=True)+m[2],html)
    HTML(string=html,base_url=r.as_uri()+'/').write_pdf(pdf,stylesheets=[CSS(filename='Layout/print.css')],pdf_tags=True)

# Allow wide tables to scroll on capable narrow readers; preserve their native HTML semantics.
def lua_string(v): return '[==['+v+']==]'
alt_filter=work/'epub-accessibility.lua'
alt_filter.write_text('local alts = {\n'+',\n'.join('  [ '+lua_string(f['id']+'.png')+' ] = '+lua_string(f['alt']) for a in figs.values() for f in a)+'\n}\n'+'''
function Image(img)
  local key = img.src:match("([^/]+)$")
  if alts[key] then img.caption = {pandoc.Str(alts[key])}; return img end
end
function Table(tbl)
  if #tbl.colspecs > 3 then
    return pandoc.Div({tbl},pandoc.Attr('',{'table-scroll'},{role='region',tabindex='0',['aria-label']='Scrollable data table'}))
  end
end
''', encoding="utf-8")
run('pandoc','Manuscript/Complete-Manuscript.md','-f',format,'-t','epub3',f'--lua-filter={alt_filter}','--split-level=1','--toc-depth=1','--css=Layout/reflow.css','--epub-cover-image=Artwork/Prisma_Handbook_Capa_Blueprint.png','-o',f'EPUB/{name}.epub')
render(P('Manuscript/Complete-Manuscript.md'),f'PDF/{name}.pdf',True)
sample=work/'sample.md'
sample.write_text('# A preview of Release Candidate 0.4.1\n\nTwo complete chapters on reading markup and margin and building a job estimate. This advance sample is for review only. It does not offer the book for sale. Original chapter numbering is retained.\n\n'+chapter(8)+'\n\n'+chapter(9), encoding="utf-8")
sample.write_text(re.sub(r'\[([^\]]+)\]\(#ch(?!08|09)\d{2}\)',r'\1',sample.read_text(encoding="utf-8")), encoding="utf-8")
render(sample,'Commercial/Handbook-Reading-Sample-PRIVATE.pdf')
