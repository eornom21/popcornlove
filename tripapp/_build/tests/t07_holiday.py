"""One Holiday: the questions on a phone, then a live family gathering on the real service code: the host, a guest, a child
and an aunt who can't come. The tree, the wish lists and their secrets, who's bringing what. Nothing touches the internet."""
import sys, os, re, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, Checks, OUT
HERE = os.path.dirname(os.path.abspath(__file__)); c = Checks('t07_holiday'); shots = []
def txt(p, s): return p.inner_text(s)
def tab(p, t):
    if t == 'info': p.click('#whobtn')          # not a tab of its own: your name opens it
    else: p.click('nav.tabs button[data-tab="%s"]' % t)
    p.wait_for_timeout(300)
def sync(p): p.evaluate('new Promise(function (r) { syncNow(function () { setTimeout(r, 250); }); })'); p.wait_for_timeout(350)
with App(tz='America/Los_Angeles') as a:
    svc = subprocess.Popen(['node', os.path.join(HERE, 'serve.mjs')], env=dict(os.environ, SITE=a.base + '/tripapp', FAKE_MODEL='1', PORT='0'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        S = 'http://127.0.0.1:' + re.search(r'listening (\d+)', svc.stdout.readline()).group(1); p = a.page
        def snap(q, n): q.wait_for_timeout(350); f = os.path.join(OUT, 'hol-%02d-%s.png' % (len(shots) + 1, n)); q.screenshot(path=f); shots.append(f)
        # ---------------- the front page, then the questions ----------------
        p.goto(S + '/holiday/'); p.wait_for_timeout(600); c.ok('One Holiday' in p.title() and p.get_attribute('meta[name=robots]', 'content') is not None, 'the front page opens, and stays out of Google'); snap(p, 'front')
        c.ok(p.evaluate('document.documentElement.scrollWidth') <= 390, 'it fits the phone'); p.goto(S + '/gather/'); p.wait_for_selector('#main h1')
        def nxt(): p.click('#next'); p.wait_for_timeout(250)
        snap(p, 'hello'); nxt(); c.ok('Who’s coming' in txt(p, 'h1'), 'the first question is who is coming'); p.fill('.person[data-i="0"] .pn', 'Rosa')
        for name, role in (('Ana', 'crew'), ('Max', 'kid:big')):
            p.click('#q-addp'); i = p.evaluate('document.querySelectorAll("#q-people .person").length') - 1; p.fill('.person[data-i="%d"] .pn' % i, name)
            if role != 'crew': p.click('[data-role="%d:%s"]' % (i, role))
        snap(p, 'who'); nxt(); p.fill('#q-homen', 'Aunt Jo'); p.click('#q-homeadd'); nxt()
        c.ok(p.input_value('#q-start')[5:] == '12-24' and p.input_value('#q-end')[5:] == '12-25', 'the dates start as Christmas Eve and Christmas Day'); p.fill('#q-start', '2026-12-24'); p.fill('#q-end', '2026-12-25'); p.fill('#q-arr', '3pm'); snap(p, 'when'); nxt()
        p.fill('#q-dest', 'Rosa’s house'); snap(p, 'where'); nxt()
        for k in ('cookies', 'lights', 'santa', 'gifts', 'photo'): p.click('[data-tog="trad"][data-v="%s"]' % k)
        c.ok(p.get_attribute('[data-tog="trad"][data-v="cookies"]', 'aria-pressed') == 'true', 'a tradition is picked by a tap'); snap(p, 'traditions'); nxt(); p.fill('#q-dishes', 'Ham\nRolls\nPie'); snap(p, 'food'); nxt(); p.fill('#q-musts', 'Church Christmas Eve at 5pm'); nxt(); nxt()
        c.ok('Name it' in txt(p, 'h1'), 'the last question is the name'); p.fill('#q-name', 'Rivera Christmas'); snap(p, 'name'); nxt(); p.wait_for_url(re.compile('/t/gather/'), timeout=12000); p.wait_for_selector('#main:not([hidden])'); p.wait_for_timeout(900); snap(p, 'draft')
        c.ok(p.evaluate('GA() && T.name') == 'Rivera Christmas' and p.evaluate('T.days[0].items.some(function (x) { return x.tt === "Church" && x.at === "5:00 PM"; })'), 'the draft is a gathering, with church at 5')
        body = p.evaluate('document.body.innerText'); c.ok(not re.search(r'\btrip\b', body, re.I), 'the word "trip" is not on Today (%s)' % re.findall(r'.{0,30}\btrip\b.{0,30}', body, re.I)[:3])
        # ---------------- live ----------------
        p.click('[data-act="golive"]'); p.wait_for_timeout(300); snap(p, 'make-it-live'); p.fill('#lv-key', 'early-bird-77'); p.check('#lv-agree'); p.check('.lv-kid[data-who="Max"]'); p.click('[data-act="golivego"]'); p.wait_for_selector('.sheet.on a.btn.pri', timeout=8000); live = p.evaluate('get("live", null)'); TID = live['id']
        p.click('.sheet.on a.btn.pri'); p.wait_for_selector('#main:not([hidden])', timeout=10000); p.wait_for_timeout(800); rosa = p; c.ok(rosa.evaluate('LIVE && GA() && isLead()') is True, 'it is live, and the host is in'); snap(rosa, 'rosa-today')
        rosa.click('#p-today [data-act="codes"]'); rosa.wait_for_selector('#codes-b .stat'); snap(rosa, 'codes'); sms = rosa.get_attribute('#codes-b .stat >> nth=1 >> a', 'href'); CODE = dict(rosa.evaluate('Array.prototype.map.call(document.querySelectorAll("#codes-b .stat"), function (r) { return [r.querySelector("b").textContent, /[A-Z0-9]{4}-[A-Z0-9]{4}/.exec(r.querySelector("span").textContent)[0]]; })')); rosa.click('.sheet.on .shx'); rosa.wait_for_timeout(300)
        c.ok('trip' not in sms.lower(), 'the ready-written text does not call it a trip (%s)' % sms[:160])
        def phone(n):
            q = a.other_phone(); q.goto(S + '/t/' + TID + '/#' + CODE[n]); q.wait_for_selector('#main:not([hidden])', timeout=10000); q.wait_for_timeout(900); return q
        ana, jo, mx = phone('Ana'), phone('Aunt Jo'), phone('Max'); snap(jo, 'jo-today'); snap(mx, 'max-today')
        c.ok(jo.evaluate('myRole()') == 'home' and mx.evaluate('isKidMe()'), 'everyone is who they should be')
        # the tree
        def hang(q, k):
            q.evaluate('holOpen("tree")'); q.wait_for_selector('.ft-o'); q.click('.ft-o[data-k="%d"]' % k); q.click('[data-act="trauto"]'); q.click('[data-act="trsave"]'); q.wait_for_timeout(600)
        hang(ana, 2); snap(ana, 'ana-tree'); hang(mx, 1); hang(jo, 5); rosa.evaluate("holOpen(\"tree\")"); sync(rosa); c.ok(rosa.evaluate('document.querySelectorAll("#ft-box .orn:not(.topper)").length') == 3 and '3 ornaments' in txt(rosa, '#hol'), 'three ornaments, one of them a child’s and one from far away, are on the host’s tree')
        for q in (ana, mx, jo, rosa): q.click('[data-act="holclose"]'); q.wait_for_timeout(250)
        # wish lists
        def wish(q, x): q.click('[data-act="giadd"]'); q.fill('#gi-x', x); q.fill('#gi-p', '$20'); q.fill('#gi-u', 'example.com/thing'); q.click('[data-act="gisave"]'); q.wait_for_timeout(600)
        tab(rosa, 'lists'); wish(rosa, 'Wool socks'); wish(rosa, 'A good pan'); snap(rosa, 'rosa-list'); c.ok(rosa.get_attribute('.gi-it a', 'href') == 'https://example.com/thing', 'a link typed short is made whole')
        tab(ana, 'lists'); sync(ana); ana.click('[data-act="giwho"][data-who="Rosa"]'); ana.click('.gi-it:has-text("Wool socks") [data-act="giget"]'); ana.wait_for_timeout(700); snap(ana, 'ana-getting')
        tab(jo, 'lists'); sync(jo); jo.click('[data-act="giwho"][data-who="Rosa"]'); jo.wait_for_timeout(300); c.ok('Ana has this one' in txt(jo, '.gi-it:has-text("Wool socks")') and jo.query_selector('.gi-it:has-text("A good pan") [data-act="giget"]') is not None, 'Aunt Jo, far away, sees that Ana has the socks and that the pan is free')
        sync(rosa); sync(rosa); c.ok('Ana' not in txt(rosa, '.gi-it:has-text("Wool socks")') and rosa.evaluate('Object.keys(localStorage).every(function (k) { return localStorage[k].indexOf("wc:") < 0; })'), 'Rosa’s phone is never sent who is getting it')
        jo.evaluate('put("wc:" + giAll()[0].id, { o: "Rosa", b: "Aunt Jo" }, true)'); jo.wait_for_timeout(900); sync(jo); sync(ana); c.ok(ana.evaluate('val("wc:" + giAll()[0].id).b') == 'Ana', 'the first to take it keeps it')
        ana.click('[data-act="giwho"][data-who="Max"]'); wish(ana, 'A kite'); sync(mx); c.ok(mx.evaluate('giAll().length') == 0 and 'kite' not in mx.evaluate('JSON.stringify(localStorage)') and 'Wish lists' not in txt(mx, '#p-today'), 'a grown-up adds to the child’s list; the child’s phone is sent no wish lists at all')
        c.ok('Wish lists' not in (tab(mx, 'lists') or txt(mx, '#p-lists')), 'and his Lists tab has none')
        for q in (ana, jo, rosa, mx): tab(q, 'today')
        # snowballs: Max (a child) throws one at his aunt, far away; she throws one back
        mx.evaluate('holOpen("snow")'); mx.click('[data-act="sbthrow"][data-who="Aunt Jo"]'); mx.wait_for_timeout(1400); c.ok('4 ready' in txt(mx, '#sbtime') and mx.evaluate('val("sb:Max:Aunt Jo")') == 1, 'Max throws a snowball and has four left'); snap(mx, 'max-snow'); sync(mx); mx.click('[data-act="holclose"]')
        sync(jo); jo.wait_for_selector('#splat.hit', timeout=8000); jo.wait_for_timeout(700); c.ok('Snowball from Max!' in txt(jo, '#splat'), 'it splats on Aunt Jo’s screen with his name'); snap(jo, 'jo-splat'); jo.click('[data-act="sbback"]'); jo.wait_for_timeout(1500); sync(jo); c.ok(jo.query_selector('#splat') is None and jo.evaluate('val("sv:Aunt Jo:Max")') == 1, 'she wipes it off with one back, and it does not land twice')
        mx.evaluate('kzOpen("Max")'); sync(mx); mx.wait_for_selector('#splat.hit', timeout=8000); mx.wait_for_timeout(500); c.ok('Aunt Jo' in txt(mx, '#splat'), 'hers lands on Max’s own page'); mx.click('[data-act="sbwipe"]'); mx.wait_for_timeout(700); mx.evaluate('ACT.kidclose()')
        rosa.evaluate('for (var i = 0; i < 7; i++) sbThrow("Ana")'); c.ok(rosa.evaluate('val("sb:Rosa:Ana")') == 5, 'five snowballs, then you wait'); sync(rosa); sync(ana); ana.wait_for_selector('#splat.hit', timeout=8000); c.ok('4 more right behind it' in txt(ana, '#splat'), 'a pile of them lands as one'); ana.wait_for_timeout(600); ana.click('[data-act="sbwipe"]'); ana.wait_for_timeout(2500); c.ok(ana.query_selector('#splat') is None, 'and once')
        # the note board
        tab(ana, 'board'); ana.click('[data-act="nbwrite"]'); ana.fill('#mb-t', 'Save me a seat <b>by the fire</b>'); ana.wait_for_timeout(200); ana.click('[data-act="nbpost"]'); ana.wait_for_timeout(900); sync(ana); c.ok(ana.evaluate('document.querySelectorAll(".mb-board .mb-n").length') == 1 and '<b>by the fire</b>' in txt(ana, '.mb-n .mb-t'), 'Ana pins a note; what she typed is only words')
        mx.evaluate('kzOpen("Max"); document.querySelector("#kidz [data-hol=notes]").click()'); sync(mx); mx.click('[data-act="nbwrite"]'); c.ok(not mx.is_visible('#mb-t') if mx.query_selector('#mb-t') else True, 'a child has nothing to type in'); mx.click('[data-act="nbq"][data-q="5"]'); mx.click('[data-act="nbpost"]'); mx.wait_for_timeout(900); sync(mx); c.ok(mx.evaluate('document.querySelectorAll("#hol .mb-board .mb-n").length') == 2, 'he pins a ready-made one, from his own page'); snap(mx, 'max-notes'); mx.click('[data-act="holclose"]'); mx.wait_for_timeout(300); mx.evaluate('ACT.kidclose()')
        sync(rosa); c.ok('ht-dot' in rosa.get_attribute('nav.tabs button[data-tab="board"]', 'class'), 'a dot on the host’s Family tab says there is something new'); tab(rosa, 'board'); rosa.wait_for_timeout(1500); c.ok('Save me a cookie!' in txt(rosa, '.mb-board'), 'and reads them'); rosa.click('.mb-n:has-text("seat")'); rosa.click('[data-act="nbdel"]'); rosa.wait_for_timeout(700); sync(rosa); sync(ana); c.ok(ana.evaluate('nbAll().length') == 1, 'a host can take one down'); tab(rosa, 'today'); c.ok('ht-dot' not in (rosa.get_attribute('nav.tabs button[data-tab="board"]', 'class') or ''), 'and nothing is new any more'); tab(ana, 'board'); ana.click('#p-board [data-v="photos"]'); ana.wait_for_timeout(300); c.ok(ana.is_visible('#p-board [data-act="addphoto"]') and ana.query_selector('#p-board .mb-board') is None, 'Photos is the other side of the Family tab'); ana.click('#p-board [data-v="list"]'); c.ok('Save me a cookie!' in txt(ana, '#p-board'), 'and the notes can be read as a list'); ana.click('#p-board [data-v="board"]')
        tab(jo, 'board'); jo.click('[data-act="nbwrite"]'); jo.fill('#mb-t', 'Miss you all'); jo.click('[data-act="nbpost"]'); jo.wait_for_timeout(900); sync(jo); sync(ana); c.ok(ana.evaluate('nbAll().some(function (n) { return n.b === "Aunt Jo"; })'), 'Aunt Jo pins one from far away')
        for q in (ana, jo): tab(q, 'today')
        # Deck the Wall
        ana.evaluate('holOpen("deck")'); ana.wait_for_timeout(900); ana.click('[data-act="dkfinish"]'); c.ok(not ana.is_visible('.dkfin-c'), 'an empty wall is not finished'); ana.click('[data-dkadd="stocking-red"]'); b = ana.query_selector('.dki').bounding_box(); ana.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); ana.mouse.down(); ana.mouse.move(b['x'] + 70, b['y'] + 60, steps=6); ana.mouse.up(); b2 = ana.query_selector('.dki').bounding_box(); c.ok(abs(b2['x'] - b['x']) > 20, 'a decoration is dragged into place')
        n0 = ana.evaluate('ALB.items.length'); ana.click('[data-act="dkfinish"]'); ana.fill('#dksig', 'Love, the Riveras'); ana.wait_for_timeout(1200); snap(ana, 'deck'); ana.click('[data-act="dkfinsave"]'); ana.wait_for_timeout(3000); c.ok(ana.evaluate('ALB.items.length') == n0 + 1, 'signed, and in the family album'); ana.click('[data-act="dkexit"]'); ana.wait_for_timeout(300); c.ok(not ana.evaluate('document.documentElement.classList.contains("locked")') and ana.evaluate('get("deck").items.length') == 1, 'the wall is kept, and the app is back')
        mx.evaluate('kzOpen("Max"); document.querySelector("#kidz [data-hol=deck]").click()'); mx.wait_for_timeout(700); mx.click('[data-dkadd="stocking-knit"]'); mx.click('[data-act="dkfinish"]'); mx.wait_for_timeout(500); c.ok(mx.query_selector('#dksig') is None and mx.query_selector('[data-act="dkfinsave"]') is None and 'Merry Christmas from Max' in txt(mx, '#dkfinc'), 'a child signs with a tap, and sends nothing to the album'); mx.click('[data-act="dkexit"]'); mx.wait_for_timeout(300); c.ok('on' in mx.get_attribute('#kidz', 'class').split(), 'and is back on his own page'); mx.evaluate('ACT.kidclose()')
        # the cottage
        tab(ana, 'today'); c.ok(ana.evaluate('$("hero").src').endswith('cot/off.jpg') and ana.is_visible('#cottip'), 'the cottage is asleep, with a hint'); [(ana.click('[data-cot="%s"]' % k, position={'x': 12, 'y': 70} if k == 'chim' else None), ana.wait_for_timeout(250)) for k in ('win', 'lamp', 'tree', 'chim')]; ana.wait_for_timeout(2000); c.ok(ana.evaluate('cotN()') == 4 and 'on' in ana.get_attribute('#sc-lit', 'class').split() and not ana.is_visible('#cottip'), 'four taps wake it up'); snap(ana, 'cottage')
        r = ana.evaluate('(function () { var a = $("hero").getBoundingClientRect(), o = $("sco").getBoundingClientRect(); return [o.left <= a.left + 1, o.right >= a.right - 1, o.top <= a.top + 1, o.bottom >= a.bottom - 1]; })()'); c.ok(all(r), 'the lights cover the painting (%s)' % r)
        # who's bringing what
        tab(ana, 'lists'); ana.click('[data-act="htls"][data-v="todo"]'); ana.wait_for_timeout(300); c.ok(ana.is_visible('#fb-l-bring'), 'who’s bringing what is already open'); ana.click('#fb-l-bring li:has-text("Rolls") [data-act="ligot"]'); ana.wait_for_timeout(700); snap(ana, 'ana-bring'); sync(rosa); rosa.evaluate('secGo("info", "l-bring")'); rosa.wait_for_timeout(400); c.ok(rosa.evaluate('TAB') == 'lists', 'a button made for the trip app’s tabs lands on the right one'); c.ok('Ana is on it' in txt(rosa, '#fb-l-bring li:has-text("Rolls")'), 'Ana takes the rolls: the host sees it')
        sync(mx); tab(mx, 'lists'); c.ok(mx.query_selector('[data-act="ligot"]') is None, 'a child is not asked to bring anything')
        # the tabs
        tab(ana, 'plan'); c.ok('What we’re eating' in txt(ana, '#p-plan') and ana.query_selector('#p-plan .et-slot') is not None, 'the day’s food is under the day’s plan'); ana.evaluate('showTab("eat")'); c.ok(ana.evaluate('TAB') == 'plan', 'there is no Eat tab'); tab(ana, 'fun'); snap(ana, 'games'); c.ok(ana.evaluate('document.querySelectorAll("#p-fun .gbx").length') == 7, 'seven games stand on the shelves'); ana.click('.gbx:has-text("Charades")'); ana.wait_for_timeout(300); c.ok('Show my word' in txt(ana, '#hol'), 'a box opens its game'); ana.click('[data-act="holclose"]'); tab(rosa, 'info'); c.ok('Rosa' in txt(rosa, '#p-info h3') and rosa.is_visible('[data-act="leave"]') and 'Settings' in txt(rosa, '#p-info') and rosa.query_selector('nav.tabs button.on') is None, 'your name opens the address, the people and the settings'); snap(rosa, 'details')
        # the scanner, Santa, the cards
        mx.evaluate('holOpen("nn")'); mx.wait_for_timeout(400); b = mx.query_selector('#nn-pad').bounding_box(); mx.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); mx.mouse.down(); mx.wait_for_timeout(3400); mx.mouse.up(); mx.wait_for_selector('.nn.card2', timeout=5000); snap(mx, 'max-scan'); c.ok('Nice' in txt(mx, '#nn-card') or 'Gold star' in txt(mx, '#nn-card'), 'the scanner finds the child nice'); mx.click('[data-act="holclose"]')
        ana.evaluate('holOpen("santa")'); snap(ana, 'santa'); ana.click('[data-act="holclose"]'); ana.evaluate('holOpen("cards")'); ana.click('.cd-m >> nth=0'); ana.wait_for_timeout(300); snap(ana, 'cards'); c.ok(len(txt(ana, '#hol')) > 20, 'a party game opens'); ana.click('[data-act="holclose"]')
        for q, n in ((rosa, 'host'), (ana, 'guest'), (jo, 'away'), (mx, 'child')):
            for t in ('today', 'plan', 'fun', 'board', 'lists', 'info'):
                tab(q, t); q.evaluate('Array.prototype.forEach.call(document.querySelectorAll("#p-%s .folded"), function (b) { b.classList.remove("folded"); })' % t); w = q.evaluate('document.getElementById("p-%s").textContent' % t); m = re.findall(r'.{0,40}\btrips?\b.{0,30}', w, re.I); c.ok(not m, 'the %s’s %s never says "trip" (%s)' % (n, t, m[:2])); c.ok(q.evaluate('document.documentElement.scrollWidth') <= 390, 'the %s’s %s fits the phone' % (n, t))
        c.ok('Make one for your family' in txt(ana, '#p-info') and mx.query_selector('.mk') is None, 'a grown-up sees "Make one for your family"; a child does not')
        c.ok(a.errors == [] and all(q.evaluate('ERRS.n') == 0 for q in (rosa, ana, jo, mx)), 'no script errors (%s)' % a.errors[:3]); c.ok(a.failed == [], 'nothing failed to load (%s)' % a.failed[:3])
    finally: svc.terminate()
from PIL import Image
ims = [Image.open(f).convert('RGB').resize((260, 563)) for f in shots]; W = Image.new('RGB', (268 * 7, 571 * ((len(ims) + 6) // 7)))
for i, m in enumerate(ims): W.paste(m, ((i % 7) * 268, (i // 7) * 571))
W.save(os.path.join(OUT, 'hol-sheet.png')); c.done()
