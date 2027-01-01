import json, urllib.request
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8791/'
def sql(q): return json.loads(urllib.request.urlopen(urllib.request.Request(B+'_sql',data=q.encode())).read())
n=bad=0
def ok(what,c,extra=''):
    global n,bad; n+=1
    if not c: bad+=1; print('NO ',what,extra)
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    errs=[]
    def dev(w,h,touch,store=None,url=''):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,device_scale_factor=2 if touch else 1)
        c.add_init_script("window.__arStop=true;window.__arApi='%s'.slice(0,-1);"%B+''.join("if(!sessionStorage.s)localStorage.setItem(%s,%s);"%(json.dumps(k),json.dumps(v)) for k,v in (store or {}).items())+"sessionStorage.s=1;")
        p=c.new_page(); p.on('pageerror',lambda e:errs.append(str(e))); p.on('console',lambda m:errs.append(m.text) if m.type=='error' and '403' not in m.text and 'Failed to load' not in m.text else None)
        p.goto(B+url,wait_until='networkidle'); p.wait_for_timeout(700); return p
    F="n=>{window.__arSkip=1;for(let i=0;i<n;i++)__ar.tick(1/60);window.__arSkip=0;__ar.tick(1/60)}"
    def enter(p,code,name,same=None):
        p.evaluate("window.__arGate('')"); p.fill('#gcode',code); p.click('#ggo'); p.wait_for_timeout(500)
        if name is None: return
        p.fill('#gwho',name); p.click('#gwgo'); p.wait_for_timeout(600)
        if same is not None: p.click('#gyes' if same else '#gnot'); p.wait_for_timeout(700)
    names=lambda p:p.evaluate("__ar.runs().map(r=>r.name)")
    sync=lambda p:(p.evaluate("__ar.cloud.sync()"),p.wait_for_timeout(500))
    old={'mb.code':'x','ar.boards':json.dumps([{'id':'roldone1','name':'From before','p':'rv000-pg00','t':1,'best':12.5}])}
    ph=dev(402,874,True,old); ok('old family code does not sign anyone in',ph.evaluate("document.documentElement.classList.contains('guest')")); ph.screenshot(path='/tmp/g1.png')
    enter(ph,'wrong one',None); ok('wrong code said',"not the code" in ph.inner_text('#gmsg'),ph.inner_text('#gmsg'))
    ph.evaluate("window.__arGate('')"); ph.fill('#gcode','TEST marbles'); ph.click('#ggo'); ph.wait_for_timeout(500); ph.screenshot(path='/tmp/g2.png'); ph.fill('#gwho','Uncle Dave'); ph.click('#gwgo'); ph.wait_for_timeout(900)
    ok('in',not ph.evaluate("document.documentElement.classList.contains('locked')")); ok('older board is his now',sql("select owner,name from boards")==[{'owner':'uncle dave','name':'From before'}],sql("select * from boards"))
    # build on the phone
    ph.click('#bnew'); ph.wait_for_timeout(200); ok('new board is empty',ph.evaluate("__ar.G.pieces.length")==0); ph.evaluate("__ar.addPiece('rv');__ar.addPiece('dm')"); ph.fill('#edname','River thing'); ph.click('#edback'); ph.wait_for_timeout(200); sync(ph)
    ok('phone has two',names(ph)==['River thing','From before'],names(ph))
    pc=dev(1440,900,False); enter(pc,'test marbles','uncle dave'); t=pc.inner_text('#gsamet'); ok('asks is that you','named Uncle Dave is already' in t and '2 boards' in t,t); pc.screenshot(path='/tmp/g3.png'); pc.click('#gyes'); pc.wait_for_timeout(900)
    ok('computer has both',names(pc)==['River thing','From before'],names(pc)); ok('named as first typed',pc.evaluate("__ar.cloud.who()")=='Uncle Dave')
    # change on the computer, see it on the phone
    pc.click('#mine article:nth-child(1) [data-edit]'); pc.wait_for_timeout(200); pc.evaluate("__ar.addPiece('pg')"); pc.click('#edback'); sync(pc); sync(ph); ok('computer change reaches phone',ph.evaluate("__ar.runs()[0].p")==pc.evaluate("__ar.runs()[0].p"))
    # phone sits in the builder while the computer changes the same board
    ph.click('#mine article:nth-child(1) [data-edit]'); ph.wait_for_timeout(200); pc.click('#mine article:nth-child(1) [data-edit]'); pc.wait_for_timeout(150); pc.evaluate("__ar.addPiece('sl')"); pc.click('#edback'); sync(pc); sync(ph); ok('open board catches up',ph.evaluate("__ar.G.pieces.length")==4,ph.evaluate("__ar.G.pieces.length"))
    # both change it, phone without signal
    urllib.request.urlopen(B+'_down?1'); ph.evaluate("__ar.addPiece('bp')"); sync(ph); ph.click('#edback'); ph.wait_for_timeout(200); ok('no signal is said',"Can't reach" in ph.inner_text('#shnote'),ph.inner_text('#shnote')); urllib.request.urlopen(B+'_down?0')
    pc.click('#mine article:nth-child(1) [data-edit]'); pc.wait_for_timeout(150); pc.evaluate("__ar.addPiece('zz')"); pc.click('#edback'); sync(pc); sync(ph); sync(ph); sync(pc)
    ok('both kept',sorted(names(ph))==['From before','River thing','River thing (2)'] and sorted(names(pc))==sorted(names(ph)),(names(ph),names(pc))); ok('nothing left waiting',ph.evaluate("__ar.cloud.waiting()")==0 and pc.evaluate("__ar.cloud.waiting()")==0)
    # shelf
    ph.click("#mine article:has(h3:text-is('River thing')) .onsh"); ph.wait_for_timeout(600); ok('on the shelf here','Built by you' in ph.inner_text('#shelf'))
    am=dev(1280,720,False,url='?run=pg00-rv000&name=From%20a%20text'); enter(am,'test marbles','Amy'); ok('a board that was sent is still open after the code',am.evaluate("__ar.G.mode")=='ed' and am.input_value('#edname')=='From a text'); am.click('#edback'); am.wait_for_timeout(300)
    ok('she sees it','Built by Uncle Dave' in am.inner_text('#shelf') and 'Nobody has raced' in am.inner_text('#shelf'),am.inner_text('#shelf')); ok('not his private ones',am.locator('#shelf article').count()==1 and names(am)==[])
    am.click('#shelf [data-sr]'); am.wait_for_timeout(300); ok('plays under her name',am.input_value('#players input')=='Amy'); am.click('#sgo')
    for _ in range(200):
        am.evaluate(F,60)
        if am.evaluate("__ar.G.mode")=='res': break
    r=am.evaluate("({m:__ar.G.mode,note:document.getElementById('rnote').textContent})"); am.wait_for_timeout(900); w=sql("select best,who from boards where s=1"); ok('her time is kept',w[0]['who']=='Amy' and w[0]['best']>3,(w,r)); am.screenshot(path='/tmp/amres.png')
    am.click('#redit'); am.wait_for_timeout(200); ok('changing it makes her own copy',am.input_value('#edname')=='River thing (mine)',am.input_value('#edname')); am.evaluate("__ar.addPiece('rv')"); am.click('#edback'); sync(am); ok('hers now',names(am)==['River thing (mine)']); sync(ph); ok('he sees her time','Amy' in ph.inner_text('#shelf') and 'Amy' in ph.inner_text('#mine'))
    ok('his board is as it was',sql("select count(*) as n from boards where owner='uncle dave' and d=0")[0]['n']==3)
    # delete on phone goes from computer
    ph.click("#mine article:has(h3:text-is('From before')) [data-del]"); ph.click('#asky'); ph.wait_for_timeout(200); sync(ph); sync(pc); ok('deleted on both','From before' not in names(pc)+names(ph))
    # painted marble
    ph.evaluate("__ar.paintOpen(null,'home')"); ph.wait_for_timeout(300); ph.fill('#pbname','Old Blue'); ph.click('#pbtools [data-coat]'); ph.click('#pbkeep'); ph.wait_for_timeout(300); sync(ph); sync(pc); ok('painted marble follows',pc.evaluate("__ar.MINE.map(m=>m.name)")==['Old Blue'],pc.evaluate("__ar.MINE.map(m=>m.name)")); print('marble size',sql("select length(d) as n from marbles"))
    pc.wait_for_timeout(200); ok('and shows','Old Blue' in pc.inner_text('#marbs')); pc.click('#marbs [data-bin]'); pc.click('#asky'); sync(pc); sync(ph); ok('thrown away on both',ph.evaluate("__ar.MINE.length")==0)
    ph.evaluate(F,3); ph.evaluate("document.getElementById('home').scrollTo(0,430)"); ph.wait_for_timeout(200); ph.screenshot(path='/tmp/h-ph.png'); pc.evaluate(F,3); pc.evaluate("document.getElementById('home').scrollTo(0,360)"); pc.wait_for_timeout(200); pc.screenshot(path='/tmp/h-pc.png')
    # deleting a board that is on everyone's shelf asks where from
    ph.click("#mine article:has(h3:text-is('River thing')) [data-del]"); ph.wait_for_timeout(200); ph.screenshot(path='/tmp/del-ph.png'); ok('asks where from',ph.is_visible('#askz') and 'shelf too' in ph.inner_text('#askt'),ph.inner_text('#askt')); ph.click('#askn'); ok('keep it keeps it','River thing' in names(ph))
    ph.click("#mine article:has(h3:text-is('River thing')) [data-del]"); ph.click('#asky'); ph.wait_for_timeout(200); sync(ph); sync(pc); sync(am); ok('gone from his boards on both','River thing' not in names(ph)+names(pc),(names(ph),names(pc))); ok('still on the shelf for her, with her time','River thing' in am.inner_text('#shelf') and 'Amy' in am.inner_text('#shelf')); ok('and for him','Take it off' in pc.inner_text('#shelf') and 'Take it off' not in am.inner_text('#shelf')); ok('nothing waiting',ph.evaluate("__ar.cloud.waiting()")==0)
    pc.evaluate("document.getElementById('shhead').scrollIntoView()"); pc.evaluate(F,3); pc.screenshot(path='/tmp/shelf-pc.png')
    pc.click('#shelf [data-sc]'); pc.wait_for_timeout(300); pc.evaluate("__ar.addPiece('pg')"); pc.click('#edback'); sync(pc); ok('a copy brings it back',len(names(pc))==2,names(pc))
    pc.click('#shelf [data-off]'); pc.wait_for_timeout(200); ok('says it is the last copy','deletes it for good' in pc.inner_text('#askt') and not pc.is_visible('#askz'),pc.inner_text('#askt')); pc.click('#asky'); sync(pc); sync(am); ok('off for everyone',am.locator('#shelf article').count()==0)
    # put the copy out, then delete it everywhere, from the builder
    c=pc.evaluate("__ar.runs()[0].name"); pc.click('#mine article:nth-child(1) .onsh'); pc.wait_for_timeout(600); sync(am); ok('out again',am.locator('#shelf article').count()==1); pc.click('#mine article:nth-child(1) [data-edit]'); pc.wait_for_timeout(200); pc.click('#edmore'); pc.click('#mdel'); pc.wait_for_timeout(200); ok('builder asks too',pc.is_visible('#askz')); pc.click('#askz'); pc.wait_for_timeout(300); sync(pc); sync(am); ok('gone everywhere',c not in names(pc) and am.locator('#shelf article').count()==0)
    pc.click('#mine article:nth-child(1) [data-del]'); pc.wait_for_timeout(150); ok('a private one asks the plain way','for good' in pc.inner_text('#askt') and not pc.is_visible('#askz')); pc.click('#askn'); pc.click('#mine article:nth-child(1) .onsh'); pc.wait_for_timeout(600); sync(ph)
    # switch person
    pc.evaluate("document.getElementById('bwho').click()"); pc.wait_for_timeout(500); ok('says boards are kept','Your boards are kept' in pc.inner_text('#askt'),pc.inner_text('#askt')); pc.click('#asky'); pc.wait_for_timeout(1500); ok('asks for a name, not the code',pc.is_visible('#gwho') and not pc.is_visible('#gcode')); pc.fill('#gwho','Will'); pc.click('#gwgo'); pc.wait_for_timeout(900); ok('Will starts clean',names(pc)==[] and "Uncle Dave" in pc.inner_text('#shelf'),names(pc)); sync(ph); ok("Dave's are still there",len(names(ph))==1,names(ph))
    s0=sql("select sum(u) as u from boards"); [sync(ph) for _ in range(3)]; ok('quiet when nothing changes',sql("select sum(u) as u from boards")==s0); print('errors',errs); b.close()
print(n-bad,'of',n)
