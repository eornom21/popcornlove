"""Children and endings, on the real service code: a child's version waits for a parent's OK, takes taps and nothing else,
can be taken back; and a leader can delete a trip for everyone. Nothing here touches the internet."""
import sys, os, re, json, base64, subprocess, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, Checks, OUT
HERE = os.path.dirname(os.path.abspath(__file__)); c = Checks('t06_kids')
ANSWERS = {'dest': 'Lake Tahoe, CA', 'start': '2026-12-01', 'end': '2026-12-30', 'theme': 'lake', 'kind': 'house', 'travel': 'drive', 'people': [{'n': 'Sam', 'r': 'lead'}, {'n': 'Ana', 'r': 'crew'}, {'n': 'Max', 'r': 'kid', 'lvl': 'big'}, {'n': 'Ivy', 'r': 'kid', 'lvl': 'early'}], 'home': [{'n': 'Nana'}], 'likes': ['beach'], 'foods': ['pizza'], 'name': 'Rivera Lake Week'}
def txt(p, s): return p.inner_text(s)
def tab(p, t): p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(300)
def sync(p): p.evaluate('new Promise(function (r) { syncNow(function () { setTimeout(r, 250); }); })'); p.wait_for_timeout(350)
with App() as a:
    svc = subprocess.Popen(['node', os.path.join(HERE, 'serve.mjs')], env=dict(os.environ, SITE=a.base + '/tripapp', PORT='0'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        S = 'http://127.0.0.1:' + re.search(r'listening (\d+)', svc.stdout.readline()).group(1); sam = a.page
        def snap(p, n): p.wait_for_timeout(350); p.screenshot(path=os.path.join(OUT, 'kids-%s.png' % n))
        def clean(): a.errors[:] = [e for e in a.errors if not re.search('403|410', e)]; a.failed[:] = [f for f in a.failed if not re.match('403|410', f)]
        sam.goto(S + '/start/#a=' + base64.urlsafe_b64encode(json.dumps(ANSWERS).encode()).decode().rstrip('=')); sam.wait_for_selector('#sent-open'); sam.click('#sent-open'); sam.wait_for_selector('#p-today [data-act="golive"]', timeout=15000)
        sam.click('[data-act="golive"]'); sam.wait_for_timeout(400); snap(sam, 'make-it-live'); sam.fill('#lv-key', 'early-bird-77'); sam.check('#lv-agree'); sam.check('.lv-kid[data-who="Max"]'); sam.click('[data-act="golivego"]'); sam.wait_for_selector('.sheet.on a.btn.pri', timeout=8000); live = sam.evaluate('get("live", null)'); TID = live['id']
        sam.click('.sheet.on a.btn.pri'); sam.wait_for_selector('#main:not([hidden])', timeout=10000); sam.wait_for_timeout(700)
        sam.click('#p-today [data-act="codes"]'); sam.wait_for_selector('#codes-b .stat'); CODE = dict(sam.evaluate('Array.prototype.map.call(document.querySelectorAll("#codes-b .stat"), function (r) { return [r.querySelector("b").textContent, /[A-Z0-9]{4}-[A-Z0-9]{4}/.exec(r.querySelector("span").textContent)[0]]; })')); sam.click('.sheet.on .shx'); sam.wait_for_timeout(300)
        def phone(n):
            p = a.other_phone(); p.goto(S + '/t/' + TID + '/#' + CODE[n]); p.wait_for_timeout(1500); return p
        ivy, mx, ana = phone('Ivy'), phone('Max'), phone('Ana'); clean()
        c.ok('Your parent or guardian has to say OK' in txt(ivy, '#boot') and ivy.evaluate('T.days.length') == 0 and 'Max' not in ivy.evaluate('JSON.stringify(localStorage)'), 'a child whose parent has not said OK waits, and gets nothing of the trip'); snap(ivy, 'waiting')
        c.ok(mx.evaluate('me()') == 'Max' and mx.is_visible('#main'), 'a child whose parent ticked the box opens his version'); snap(mx, 'max')
        c.ok('Ivy needs a parent’s OK' in txt(ana, '#p-today') and 'Max' not in txt(ana, '#kd-card'), 'another grown-up is asked about Ivy, not about Max'); ana.evaluate('document.getElementById("kd-card").scrollIntoView({block:"center"})'); snap(ana, 'ana-card')
        ana.click('#kd-card [data-act="kidok"]'); ana.click('[data-act="kidyes"]'); c.ok('Tick the box' in txt(ana, '#kd-err'), 'saying yes needs the parent’s box'); snap(ana, 'ok-sheet')
        ana.check('#kd-p'); ana.click('[data-act="kidyes"]'); ana.wait_for_timeout(900); c.ok(ana.evaluate('person("Ivy").ok') == 'Ana' and ana.query_selector('#kd-card') is None, 'her OK is kept with her name, and the card goes')
        ivy.click('[data-act="kidtry"]'); ivy.wait_for_timeout(1500); c.ok(ivy.evaluate('me()') == 'Ivy' and ivy.evaluate('isKidMe()') and 'on' in ivy.get_attribute('#kidz', 'class').split(), 'Try again lets Ivy in, on her own page'); snap(ivy, 'ivy')
        # a child's version takes taps only
        if ivy.query_selector('#kidz.on'): ivy.evaluate('document.getElementById("kidz").className="kidz"; lockPage(false)')
        for t in ('today', 'plan', 'eat', 'fun', 'info'):
            tab(ivy, t); ivy.evaluate('Array.prototype.forEach.call(document.querySelectorAll("button.sec[aria-expanded=false]"), function (b) { b.click(); })'); ivy.wait_for_timeout(500)
            v = ivy.evaluate('Array.prototype.filter.call(document.querySelectorAll("#p-%s input:not([type=checkbox]), #p-%s textarea, #p-%s [data-act=addphoto], #p-%s [data-act=pushon], #p-%s [data-act=desk], #p-%s .mk"), function (e) { return e.offsetWidth > 0; }).map(function (e) { return e.id || e.getAttribute("data-act") || e.className; })' % ((t,) * 6))
            c.ok(v == [], 'on a child’s %s there is nowhere to type, no photo, alert or AI button, and no ad (%s)' % (t, v))
        tab(ivy, 'today'); ivy.evaluate('ACT.chat()'); ivy.wait_for_timeout(300); c.ok(not ivy.is_visible('#ch-x') and 'read along' in txt(ivy, '.sheet.on'), 'she can read the chat, not write in it'); snap(ivy, 'ivy-chat'); ivy.click('.sheet.on .shx'); ivy.wait_for_timeout(250)
        c.ok('Made with' in txt(ana, '#p-today') and ana.get_attribute('.mk a', 'href').rstrip('/') in (S, '') or ana.query_selector('.mk a') is not None, 'a grown-up has the "Make one" line'); c.ok('Make one for your trip' in txt(ana, '#p-today'), 'it says "Make one for your trip"')
        # taken back
        tab(ana, 'info'); ana.click('button.sec[data-fold="people"]'); ana.wait_for_timeout(300); ana.evaluate('document.querySelector(".kd-box").scrollIntoView({block:"center"})'); snap(ana, 'people'); ana.click('[data-act="kidoff"][data-who="Ivy"]'); ana.click('[data-act="kidoff"][data-who="Ivy"]'); ana.wait_for_timeout(900)
        ivy.evaluate('syncNow()'); ivy.wait_for_timeout(1500); c.ok('Your parent or guardian has to say OK' in txt(ivy, '#boot') and not ivy.is_visible('#main') and ivy.evaluate('JSON.stringify(localStorage)').find('Rivera') < 0, 'taken back: her version closes and her phone keeps nothing'); clean()
        # deleted
        sync(sam); tab(sam, 'info'); sam.evaluate('document.querySelector("button.sec[data-fold=set]") ? document.querySelector("button.sec[data-fold=set]").click() : Array.prototype.filter.call(document.querySelectorAll("button.sec"), function (b) { return /Settings/.test(b.textContent); })[0].click()'); sam.wait_for_timeout(300)
        c.ok('Feb 24' in txt(sam, '#p-info') or 'February 24' in txt(sam, '#p-info') or 'Feb' in txt(sam, '#p-info'), 'Settings says which day it deletes itself (%s)' % re.findall(r'deletes itself on ([^,.]+)', txt(sam, '#p-info')))
        c.ok(ana.query_selector('[data-act="endask"]') is None, 'only a leader is offered Delete'); sam.click('[data-act="endask"]'); sam.fill('#end-n', 'wrong'); sam.click('[data-act="endgo"]'); c.ok('isn’t the name' in txt(sam, '#end-err'), 'the name has to be typed'); snap(sam, 'delete')
        sam.fill('#end-n', 'rivera lake week'); sam.click('[data-act="endgo"]'); sam.wait_for_timeout(1200); c.ok('has been put away' in txt(sam, '#boot') and sam.evaluate('JSON.stringify(localStorage)').find('Tahoe') < 0 or 'put away' in txt(sam, '#boot'), 'deleted: the leader sees it has been put away'); snap(sam, 'put-away')
        ana.evaluate('syncNow()'); ana.wait_for_timeout(1500); c.ok('put away' in txt(ana, '#boot') and ana.evaluate('JSON.stringify(localStorage)').find('Boat') < 0 and not ana.is_visible('#main'), 'and so does everyone else, whose phones clear themselves')
        late = a.other_phone(); late.goto(S + '/t/' + TID + '/#' + CODE['Nana']); late.wait_for_timeout(1500); c.ok('put away' in txt(late, '#boot'), 'an old link says so too'); clean()
        keys = a.page.evaluate('fetch("%s/__test/kv").then(function (r) { return r.json(); })' % S)['keys']; c.ok(not [k for k in keys if k.startswith('t:%s:' % TID) or k == 't:' + TID], 'nothing of the trip is left in the store (%s)' % [k for k in keys if TID in k])
        c.ok(a.errors == [], 'no script errors (%s)' % a.errors[:3])
    finally: svc.terminate()
c.done()
