"""One Holiday: the questions on a phone, then a live family gathering on the real service code: the host, a guest, a child
and an aunt who can't come. The tree, the wish lists and their secrets, who's bringing what. Nothing touches the internet."""
import sys, os, re, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, Checks, OUT
HERE = os.path.dirname(os.path.abspath(__file__)); c = Checks('t07_holiday'); shots = []
def txt(p, s): return p.inner_text(s)
def tab(p, t): p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(300)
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
        rosa.evaluate('holOpen("gifts")'); wish(rosa, 'Wool socks'); wish(rosa, 'A good pan'); snap(rosa, 'rosa-list'); c.ok(rosa.get_attribute('.gi-it a', 'href') == 'https://example.com/thing', 'a link typed short is made whole')
        ana.evaluate('holOpen("gifts")'); sync(ana); ana.click('[data-act="giwho"][data-who="Rosa"]'); ana.click('.gi-it:has-text("Wool socks") [data-act="giget"]'); ana.wait_for_timeout(700); snap(ana, 'ana-getting')
        jo.evaluate('holOpen("gifts")'); sync(jo); jo.click('[data-act="giwho"][data-who="Rosa"]'); jo.wait_for_timeout(300); c.ok('Ana has this one' in txt(jo, '.gi-it:has-text("Wool socks")') and jo.query_selector('.gi-it:has-text("A good pan") [data-act="giget"]') is not None, 'Aunt Jo, far away, sees that Ana has the socks and that the pan is free')
        sync(rosa); sync(rosa); c.ok('Ana' not in txt(rosa, '.gi-it:has-text("Wool socks")') and rosa.evaluate('Object.keys(localStorage).every(function (k) { return localStorage[k].indexOf("wc:") < 0; })'), 'Rosa’s phone is never sent who is getting it')
        jo.evaluate('put("wc:" + giAll()[0].id, { o: "Rosa", b: "Aunt Jo" }, true)'); jo.wait_for_timeout(900); sync(jo); sync(ana); c.ok(ana.evaluate('val("wc:" + giAll()[0].id).b') == 'Ana', 'the first to take it keeps it')
        ana.click('[data-act="giwho"][data-who="Max"]'); wish(ana, 'A kite'); sync(mx); c.ok(mx.evaluate('giAll().length') == 0 and 'kite' not in mx.evaluate('JSON.stringify(localStorage)') and 'Wish lists' not in txt(mx, '#p-today'), 'a grown-up adds to the child’s list; the child’s phone is sent no wish lists at all')
        for q in (ana, jo, rosa): q.click('[data-act="holclose"]'); q.wait_for_timeout(250)
        # who's bringing what
        tab(ana, 'info'); ana.click('button.sec[data-fold="l-bring"]'); ana.wait_for_timeout(300); ana.click('#fb-l-bring li:has-text("Rolls") [data-act="ligot"]'); ana.wait_for_timeout(700); snap(ana, 'ana-bring'); sync(rosa); tab(rosa, 'info'); rosa.click('button.sec[data-fold="l-bring"]'); c.ok('Ana is on it' in txt(rosa, '#fb-l-bring li:has-text("Rolls")'), 'Ana takes the rolls: the host sees it')
        sync(mx); tab(mx, 'info'); c.ok(mx.query_selector('[data-act="ligot"]') is None, 'a child is not asked to bring anything')
        # the scanner, Santa, the cards
        mx.evaluate('holOpen("nn")'); mx.wait_for_timeout(400); b = mx.query_selector('#nn-pad').bounding_box(); mx.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); mx.mouse.down(); mx.wait_for_timeout(3400); mx.mouse.up(); mx.wait_for_selector('.nn.card2', timeout=5000); snap(mx, 'max-scan'); c.ok('Nice' in txt(mx, '#nn-card') or 'Gold star' in txt(mx, '#nn-card'), 'the scanner finds the child nice'); mx.click('[data-act="holclose"]')
        ana.evaluate('holOpen("santa")'); snap(ana, 'santa'); ana.click('[data-act="holclose"]'); ana.evaluate('holOpen("cards")'); ana.click('.cd-m >> nth=0'); ana.wait_for_timeout(300); snap(ana, 'cards'); c.ok(len(txt(ana, '#hol')) > 20, 'a party game opens'); ana.click('[data-act="holclose"]')
        for q, n in ((rosa, 'host'), (ana, 'guest'), (jo, 'away'), (mx, 'child')):
            for t in ('today', 'plan', 'eat', 'fun', 'info'):
                tab(q, t); q.evaluate('Array.prototype.forEach.call(document.querySelectorAll("#p-%s .folded"), function (b) { b.classList.remove("folded"); })' % t); w = q.evaluate('document.getElementById("p-%s").textContent' % t); m = re.findall(r'.{0,40}\btrips?\b.{0,30}', w, re.I); c.ok(not m, 'the %s’s %s never says "trip" (%s)' % (n, t, m[:2])); c.ok(q.evaluate('document.documentElement.scrollWidth') <= 390, 'the %s’s %s fits the phone' % (n, t))
        c.ok('Make one for your family' in txt(ana, '#p-info') and mx.query_selector('.mk') is None, 'a grown-up sees "Make one for your family"; a child does not')
        c.ok(a.errors == [] and all(q.evaluate('ERRS.n') == 0 for q in (rosa, ana, jo, mx)), 'no script errors (%s)' % a.errors[:3]); c.ok(a.failed == [], 'nothing failed to load (%s)' % a.failed[:3])
    finally: svc.terminate()
from PIL import Image
ims = [Image.open(f).convert('RGB').resize((260, 563)) for f in shots]; W = Image.new('RGB', (268 * 7, 571 * ((len(ims) + 6) // 7)))
for i, m in enumerate(ims): W.paste(m, ((i % 7) * 268, (i // 7) * 571))
W.save(os.path.join(OUT, 'hol-sheet.png')); c.done()
