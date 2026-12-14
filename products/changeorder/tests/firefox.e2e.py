"""Run against an official Firefox executable and geckodriver. No app dependencies."""
import json, os, subprocess, time, urllib.request, urllib.error, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
driver=os.environ.get('GECKODRIVER','geckodriver')
firefox=os.environ.get('FIREFOX_BINARY')
PORT=48732
LOCAL='http://127.0.0.1:48731/'
WD=f'http://127.0.0.1:{PORT}/'

def cmd(method,path,payload=None):
    data=None if payload is None else json.dumps(payload).encode()
    req=urllib.request.Request(WD+path,method=method,data=data,headers={'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(req,timeout=35) as r: return json.load(r)['value']
    except urllib.error.HTTPError as error:
        raise RuntimeError(f'WebDriver {method} {path}: {error.read().decode()}') from error

def retry(f):
    for _ in range(80):
        try:
            v=f()
            if v:return v
        except (OSError,AssertionError): pass
        time.sleep(.12)
    raise AssertionError('Browser condition not met')

with tempfile.TemporaryDirectory(prefix='changeorder-firefox-') as profiles, subprocess.Popen(['node','serve.mjs'],cwd=ROOT,stdout=subprocess.DEVNULL) as server, subprocess.Popen([driver,'--host','127.0.0.1','--port',str(PORT),'--profile-root',profiles],stdout=subprocess.DEVNULL) as gecko:
    session=''
    try:
        retry(lambda:cmd('GET','status').get('ready'))
        opts={'args':['-headless']}
        if firefox: opts['binary']=firefox
        ss=cmd('POST','session',{'capabilities':{'alwaysMatch':{'browserName':'firefox','moz:firefoxOptions':opts}}})
        session='session/'+ss['sessionId']
        print('Firefox',ss['capabilities']['browserVersion'], flush=True)
        cmd('POST',session+'/url',{'url':LOCAL})
        def js(script,*args):
            return cmd('POST',session+'/execute/sync',{'script':script,'args':list(args)})
        def click(selector):
            retry(lambda:js("const b=document.querySelector(arguments[0]);if(b){b.click();return true}return false",selector))
        def bytext(scope,label):
            retry(lambda:js("const b=[...document.querySelectorAll(arguments[0])].find(n=>n.textContent.trim()===arguments[1]);if(b){b.click();return true}return false",scope,label))
        def setv(selector,value):
            assert js("const x=document.querySelector(arguments[0]);if(!x)return false;x.value=arguments[1];x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}));return !!x.value",selector,value)
        def contains(q,s):return retry(lambda:js("return document.querySelector(arguments[0])?.textContent.includes(arguments[1])",q,s))
        contains('#content','Orders by status')
        bytext('#content button','Explore sample data')
        contains('#notice','isolated demo')
        click('#nav [data-page=reports]');contains('.co-report-sheet','Financial Summary')
        bytext('#content button','Exit demo');contains('#content','Add a customer'.lower())
        click('#nav [data-page=customers]');bytext('#content button','New customer')
        setv('dialog [name=name]','Firefox Customer');click('dialog [type=submit]');contains('#content','Firefox Customer')
        click('#nav [data-page=projects]');bytext('#content button','New project')
        setv('dialog [name=name]','Firefox Renovation')
        customer=js("return document.querySelector('dialog [name=customerId] option:nth-child(2)').value")
        setv('dialog [name=customerId]',customer);click('dialog [type=submit]');contains('#content','Firefox Renovation')
        click('#nav [data-page=orders]');bytext('#content button','New change order')
        project=js("return document.querySelector('main [name=project] option:nth-child(2)').value")
        setv('main [name=project]',project);setv('main [name=title]','Firefox extra work');setv('main [name=line-description]','Labor');setv('main [name=unit]','80');setv('main [name=rate]','25')
        contains('#content','$100.00');bytext('#content button','Save change order')
        contains('#content','Status history')
        retry(lambda:js("return !!navigator.serviceWorker.controller"))
        print('PASS: demo and report, customer/project, $80 + 25% markup = $100, saved order.',flush=True)
        cmd('POST',session+'/refresh',{})
        contains('#content','Orders by status')
        click('#nav [data-page=orders]');contains('#content','Firefox extra work')
        print('PASS: persisted order after normal online reload.',flush=True)
        server.terminate();server.wait(timeout=5)
        # WebDriver refresh may explicitly bypass the Service Worker. Use a normal
        # same-origin navigation to a new document with no launcher listening.
        js("setTimeout(() => location.assign('/?offline-audit=1'), 0); return true")
        retry(lambda:js("return location.search==='?offline-audit=1' && !!navigator.serviceWorker.controller"))
        contains('#content','Orders by status')
        click('#nav [data-page=orders]');contains('#content','Firefox extra work')
        print('PASS: regular navigation via service-worker cache with launcher stopped.',flush=True)
    finally:
        if session:cmd('DELETE',session)
        if server.poll() is None:server.terminate()
        gecko.terminate()
