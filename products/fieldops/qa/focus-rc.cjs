'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=process.env.FIELDOPS_UI_ROOT||path.resolve(__dirname,'..'), out=path.resolve(__dirname,'evidence');fs.mkdirSync(out,{recursive:true});
const allowed={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png'};
const srv=http.createServer((req,res)=>{let file;
 try{const url=new URL(req.url,'http://127.0.0.1');file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!allowed[path.extname(file)])throw Error();
 res.setHeader('Content-Type',allowed[path.extname(file)]);res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}});
(async()=>{
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+srv.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext({viewport:{width:1366,height:768},acceptDownloads:true});
 const p=await ctx.newPage(); const errors=[], external=[];p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:'))external.push(r.url());});
 const open=async(name)=>{await p.locator('nav').getByRole('button',{name,exact:true}).click();await p.locator('main h1').waitFor();assert(!await p.getByText('Unable to show this view').count(),await p.locator('main').innerText());};
 const by=(name)=>p.getByRole('button',{name,exact:true});
 const field=(name)=>p.locator('#modal-form [name="'+name+'"]');
 const opt=async(name,i=1)=>await field(name).selectOption({index:i});
 const save=async()=>{await p.locator('#modal-form').getByRole('button',{name:'Save',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('dialog').open||Boolean(document.querySelector('#form-error')?.textContent));const e=await p.locator('#form-error').allTextContents();assert(!e.some(Boolean),JSON.stringify(e));};
 await p.goto(base);await p.locator('main h1').waitFor();
 await open('Customers & locations');
 const origin=p.locator('main').getByRole('button',{name:'New customer',exact:true});
 // Keyboard-only activation and ordinary form submission cause full view replacement.
 await origin.focus();await p.keyboard.press('Enter');
 await field('name').fill('Keyboard regression fixture');
 await save();await p.locator('dialog').waitFor({state:'hidden'});
 await p.getByText('Keyboard regression fixture',{exact:true}).first().waitFor();
 assert.equal(await origin.evaluate(el=>document.activeElement===el),true,
              'Focused context after save: '+await p.evaluate(()=>document.activeElement?.outerHTML.slice(0,150)));
 // Append a second record, cancel, and ensure the same entry point retains focus.
 await p.keyboard.press('Enter');await field('name').fill('Never saved');await p.keyboard.press('Escape');
 await p.locator('dialog').waitFor({state:'hidden'});
 assert.equal(await origin.evaluate(el=>document.activeElement===el),true);
 assert.equal(await p.getByText('Never saved',{exact:true}).count(),0);
 await p.screenshot({path:path.join(out,'19-keyboard-return-after-save.png')});
 const archived=p.locator('main').getByRole('row').filter({hasText:'Keyboard regression fixture'});
 const archive=archived.getByRole('button',{name:'Archive',exact:true});
 await archive.focus();await p.keyboard.press('Enter');await field('reason').fill('Fictional test archive');await save();
 await p.locator('dialog').waitFor({state:'hidden'});await archived.getByRole('button',{name:'Restore',exact:true}).waitFor();
 assert.equal(await p.locator('main').evaluate(el=>document.activeElement===el),true,
              'If the original opposite action is gone, return focus to the workspace, not Restore.');
 console.log('PASS keyboard focus returns on Save and Escape (cancelled draft not saved); archived record with a changed action returns focus to main.');
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);srv.close();process.exitCode=1});
