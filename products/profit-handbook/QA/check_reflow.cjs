const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
 const page=await browser.newPage();
 const root=path.resolve(process.argv[2]);
 const textdir=path.join(root,'EPUB','text');
 const chapters=fs.readdirSync(textdir).filter(n=>/\.xhtml$/.test(n));
 let checked=0;
 try {
  for (const [width,height,font] of [[320,650,16],[375,720,22],[768,1024,18],[1024,768,24]]) {
   await page.setViewportSize({width,height});
   for(const n of chapters){
    await page.goto(pathToFileURL(path.join(textdir,n)).href,{waitUntil:'load'});
    await page.addStyleTag({content:`html, body{font-size:${font}px !important;} body{box-sizing:border-box !important;}`});
    const v=await page.evaluate(()=>{
      const bad=[...document.images].filter(i=>!i.complete||!i.naturalWidth);
      const wide=[...document.querySelectorAll('div.table-scroll')];
      const badTable=wide.filter(i=>i.clientWidth&&getComputedStyle(i).overflowX!=='auto');
      return {images:bad.length,badTable:badTable.length,overflow:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth};
    });
    assert.equal(v.images,0,n);
    assert.equal(v.badTable,0,n);
    assert(v.overflow<=2,`${n} ${width}x${height} at ${font}px: ${JSON.stringify(v)}`);
    const chapter=await page.evaluate(() => {const m=document.querySelector('h1')?.textContent.trim().match(/^(\d+)\./); return m?'ch'+m[1].padStart(2,'0'):null;});
    if ((width===375 && ['ch08','ch25'].includes(chapter)) || (width===768 && ['ch09','ch17'].includes(chapter))) {
      if(chapter==='ch25') {
        const table=page.locator('.table-scroll').first();
        if(await table.count()) {
          await table.scrollIntoViewIfNeeded();
          const moved=await table.evaluate(el=>{el.scrollLeft=el.scrollWidth;return el.scrollLeft>0;});
          assert(moved,'Wide table must scroll to reveal right-hand columns');
          await page.screenshot({path:'QA/render/epub-375-ch25-right.png'});
          await table.evaluate(el=>{el.scrollLeft=0;});
        }
      }
      await page.screenshot({path:`QA/render/epub-${width}-${chapter}.png`});
    }
    checked++;
   }
  }
 } finally {await browser.close();}
 console.log(`Chromium XHTML reflow: ${checked} combinations of ${chapters.length} content documents × 4 viewport/font settings passed. Local styles, images and scroll wrappers; not native Apple Books/Kindle/Kobo verification.`);
})().catch(e=>{console.error(e);process.exit(1);});
