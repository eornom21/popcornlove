"""A live trip, end to end, on this computer: the real service code (worker.js, run by tests/serve.mjs with a stand-in
store and a pretend model) and five phones. A leader's draft is made live; a second leader, someone on the trip, a kid
and a grandparent at home each join with their own code; things one phone does show up on the others.
Nothing here touches the internet or anything deployed."""
import sys, os, re, json, base64, subprocess, io, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, Checks, OUT
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
c = Checks('t04_live')
ANSWERS = {'dest': 'Lake Tahoe, CA', 'start': '2027-07-10', 'end': '2027-07-16', 'theme': 'lake', 'kind': 'house', 'travel': 'drive',
           'people': [{'n': 'Sam', 'r': 'lead'}, {'n': 'Lee', 'r': 'lead'}, {'n': 'Ana', 'r': 'crew', 'about': 'Early riser'}, {'n': 'Max', 'r': 'kid', 'lvl': 'big'}, {'n': 'Ivy', 'r': 'kid', 'lvl': 'early'}],
           'home': [{'n': 'Nana'}, {'n': 'Uncle Ray'}], 'likes': ['beach', 'hike', 'games'], 'foods': ['pizza', 'seafood'], 'eats': 'The Dockside Grill',
           'musts': 'Boat day Tue 10am\nSunset hike on Friday', 'stay': 'The cabin on Pine Road', 'music': 'spotify', 'name': 'Rivera Lake Week'}


def tab(p, t): p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(300)
def fold(p, f): p.click('button.sec[data-fold="%s"]' % f); p.wait_for_timeout(300)
def txt(p, sel): return p.inner_text(sel)
def sync(p): p.evaluate('new Promise(function (r) { syncNow(function () { setTimeout(r, 250); }); })'); p.wait_for_timeout(350)
def wait(p, expr, timeout=8000):
    """Like wait_for_function, without eval (the service's pages do not allow it): asks the page until the answer is true."""
    end = time.time() + timeout / 1000
    while time.time() < end:
        if p.evaluate(expr): return True
        p.wait_for_timeout(100)
    raise AssertionError('never became true: ' + expr)
def closesheet(p):
    if p.query_selector('.sheet.on .shx'): p.click('.sheet.on .shx'); p.wait_for_timeout(250)


with App() as a:
    svc = subprocess.Popen(['node', os.path.join(HERE, 'serve.mjs')], env=dict(os.environ, SITE=a.base + '/tripapp', FAKE_MODEL='1', PORT='0'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        line = svc.stdout.readline(); m = re.search(r'listening (\d+)', line)
        if not m: raise SystemExit('the service did not start: ' + line + svc.stdout.read())
        S = 'http://127.0.0.1:' + m.group(1)
        shots = [0]
        def snap(p, name): shots[0] += 1; p.screenshot(path=os.path.join(OUT, 'live-%02d-%s.png' % (shots[0], name)))
        def kv(key=None): return a.page.evaluate('fetch("%s/__test/kv%s").then(function (r) { return r.json(); })' % (S, '?key=' + key if key else ''))

        # ---------------- a leader's first draft, opened on the service, is made live ----------------
        sam = a.page
        b64 = base64.urlsafe_b64encode(json.dumps(ANSWERS).encode()).decode().rstrip('=')
        sam.goto(S + '/start/#a=' + b64); sam.wait_for_selector('#sent-open', timeout=8000); sam.click('#sent-open'); sam.wait_for_url(re.compile(r'/t/preview/'), timeout=15000); sam.wait_for_selector('#main:not([hidden])', timeout=8000); sam.wait_for_timeout(500)
        c.ok(sam.evaluate('PREVIEW && SVC') and 'Ready? Make it live' in txt(sam, '#p-today'), 'a draft opened on the service offers "Make it live"')
        sam.evaluate('document.querySelector(\'[data-act="golive"]\').scrollIntoView({block:"center"})'); snap(sam, 'draft-make-it-live')
        sam.click('[data-act="golive"]'); sam.click('[data-act="golivego"]'); c.ok('Type your early access key' in txt(sam, '#lv-err'), 'it asks for the early access key')
        sam.fill('#lv-key', 'not-the-key'); sam.click('[data-act="golivego"]'); c.ok('18 or older' in txt(sam, '#lv-err'), 'and for the box that says the maker is a grown-up')
        c.ok(sam.evaluate('Array.prototype.map.call(document.querySelectorAll(".lv-kid"), function (b) { return b.getAttribute("data-who"); }).join()') == 'Max,Ivy' and sam.evaluate('!Array.prototype.some.call(document.querySelectorAll(".sheet.on input[type=checkbox]"), function (b) { return b.checked; })'), 'each kid has a box for their own parent to tick, and nothing is ticked beforehand')
        sam.check('#lv-agree'); sam.check('.lv-kid[data-who="Max"]'); sam.click('[data-act="golivego"]'); wait(sam, 'document.getElementById("lv-err").textContent.length > 0', timeout=8000)
        c.ok('didn’t match' in txt(sam, '#lv-err'), 'a wrong key is refused, in plain words'); snap(sam, 'draft-wrong-key')
        sam.fill('#lv-key', 'early-bird-77'); sam.click('[data-act="golivego"]'); sam.wait_for_selector('.sheet.on a.btn.pri', timeout=8000)
        live = sam.evaluate('get("live", null)'); link = sam.get_attribute('.sheet.on a.btn.pri', 'href')
        c.ok(live and re.match(r'^[a-z0-9]{10}$', live['id']) and link == live['url'] + '#' + live['code'] and 'all 7 people have a code' in txt(sam, '.sheet.on'), 'the right key makes the trip live: an address and a code for all seven (%s)' % (live and live['url']))
        snap(sam, 'draft-is-live'); TID = live['id']; a.errors[:] = [e for e in a.errors if '403' not in e]; a.failed[:] = [f for f in a.failed if '403' not in f]
        sam.click('.sheet.on a.btn.pri'); sam.wait_for_selector('#main:not([hidden])', timeout=10000); sam.wait_for_timeout(700)
        c.ok(sam.evaluate('LIVE && me()') == 'Sam' and sam.evaluate('isLead()') and live['code'] not in sam.url and live['code'].replace('-', '') not in sam.url and sam.url.split('#')[0] == S + '/t/' + TID + '/', 'the link opens the live trip as its leader, and the code does not stay in the address bar (%s)' % sam.url)
        c.ok(sam.evaluate('T.name') == 'Rivera Lake Week' and sam.evaluate('T.id') == TID and sam.evaluate('!T.demo') and sam.evaluate('T.days.length') == 7, 'it is the same plan, without the pretend entries of a draft')
        c.ok('Send everyone their link' in txt(sam, '#p-today') and 'The other 6 people' in txt(sam, '#p-today'), 'the leader\'s first card says to send everyone their link'); snap(sam, 'sam-today')
        sam.click('#p-today [data-act="codes"]'); sam.wait_for_selector('#codes-b .stat', timeout=8000)
        rows = sam.evaluate('Array.prototype.map.call(document.querySelectorAll("#codes-b .stat"), function (r) { return [r.querySelector("b").textContent, r.querySelector("span").textContent, r.querySelector("a").getAttribute("href"), r.querySelector("[data-act=copy]").getAttribute("data-x")]; })')
        CODE = {r[0]: re.search(r'[A-Z0-9]{4}-[A-Z0-9]{4}', r[1]).group(0) for r in rows}
        c.ok(len(rows) == 7 and len(set(CODE.values())) == 7 and list(CODE)[:2] == ['Sam', 'Lee'], 'the codes sheet lists all seven, each with their own code')
        c.ok(all(r[3] == S + '/t/' + TID + '/#' + CODE[r[0]] and r[2].startswith('sms:') and CODE[r[0]] in r[2] for r in rows), 'each has a link that carries their code, and a ready-written text'); sam.wait_for_timeout(500); snap(sam, 'sam-codes')
        closesheet(sam); sam.click('[data-act="sentx"]'); c.ok('Send everyone their link' not in txt(sam, '#p-today'), 'Done puts the card away')

        # ---------------- the others join, each with their own link ----------------
        def join(name, wait='#main:not([hidden])'):
            p = a.other_phone(); p.goto(S + '/t/' + TID + '/#' + CODE[name]); p.wait_for_selector(wait, timeout=10000); p.wait_for_timeout(700); return p
        ana = join('Ana'); nana = join('Nana'); lee = join('Lee')
        c.ok(ana.evaluate('me()') == 'Ana' and ana.evaluate('myRole()') == 'crew' and not ana.evaluate('isLead()') and CODE['Ana'] not in ana.url, 'someone on the trip opens her link and is herself')
        c.ok(ana.query_selector('[data-act="postnews"]') is None and 'Send everyone their link' not in txt(ana, '#p-today'), 'she has no leader\'s tools')
        c.ok(nana.evaluate('myRole()') == 'home' and 'The album' in txt(nana, '#p-today') and 'Take us home' not in txt(nana, '#p-today'), 'a grandparent at home opens hers and gets the at-home version'); snap(nana, 'nana-today')
        c.ok(lee.evaluate('isLead()') and lee.query_selector('[data-act="postnews"]') is not None, 'the second trip leader has the leader\'s tools too')
        stranger = a.other_phone(); stranger.goto(S + '/t/' + TID + '/'); stranger.wait_for_selector('#boot:not([hidden])', timeout=8000); stranger.wait_for_timeout(600)
        c.ok('This trip is private' in txt(stranger, '#boot') and 'Rivera Lake Week' in txt(stranger, 'body') and stranger.evaluate('T.days.length') == 0 and txt(stranger, '#whobtn').strip() == 'Join', 'a phone with no code sees the trip\'s name and "This trip is private", and nothing else')
        c.ok(stranger.evaluate('JSON.stringify(localStorage)').find('Dockside') < 0 and 'Boat day' not in txt(stranger, 'body'), 'nothing about the plan reaches it'); snap(stranger, 'stranger')
        stranger.click('[data-act="family"]'); stranger.fill('#fam-code', 'AAAA-BBBB'); stranger.click('[data-act="join"]'); wait(stranger, '/didn’t match/.test(document.getElementById("fam-err").textContent)', timeout=8000)
        c.ok(True, 'a guessed code is refused'); a.errors[:] = [e for e in a.errors if '403' not in e]; a.failed[:] = [f for f in a.failed if '403' not in f]
        stranger.fill('#fam-code', CODE['Max'].lower().replace('-', ' ')); stranger.click('[data-act="join"]'); stranger.wait_for_selector('#main:not([hidden])', timeout=8000); stranger.wait_for_timeout(500)
        c.ok(stranger.evaluate('me()') == 'Max' and stranger.evaluate('myRole()') == 'kid', 'a code typed by hand, in small letters with a space, works'); maxp = stranger

        # ---------------- what one phone does, the others see ----------------
        sam.click('[data-act="postnews"]'); sam.fill('#news-x', 'Boat leaves at 10 sharp'); sam.click('[data-act="newssave"]'); sam.wait_for_timeout(500)
        sync(ana); sync(nana)
        c.ok('Boat leaves at 10 sharp' in txt(ana, '#p-today') and 'From Sam' in txt(ana, '#p-today') and 'Boat leaves at 10 sharp' in txt(nana, '#p-today'), 'a leader posts an update: the others have it, signed, at the top of Today')
        tab(sam, 'info'); fold(sam, 'house'); sam.click('[data-act="homeedit"]'); sam.fill('#hx-a', '8 Pine Road'); sam.fill('#hx-door', '2468'); sam.fill('#hx-wifi', 'cabin / trout'); sam.click('[data-act="homesave"]'); sam.wait_for_timeout(500)
        sync(ana); sync(nana); tab(ana, 'info'); fold(ana, 'house'); tab(nana, 'info'); fold(nana, 'house')
        c.ok('2468' in txt(ana, '#fb-house') and '8 Pine Road' in txt(ana, '#fb-house'), 'the leader adds the address and door code: people on the trip see them')
        c.ok('2468' not in txt(nana, '#fb-house') and 'Only people on the trip see these' in txt(nana, '#fb-house') and nana.evaluate('JSON.stringify(localStorage)').find('2468') < 0, 'family at home is never sent them: not on the screen, not in what the phone keeps'); snap(nana, 'nana-house')
        # lists, where-am-I, chat, a dare, a song
        L = ana.evaluate('T.lists.filter(function (l) { return l.per; })[0].id'); fold(ana, 'l-' + L); ana.click('#fb-l-%s .ck button >> nth=0' % L); ana.click('#fb-l-%s .ck button >> nth=1' % L); ana.wait_for_timeout(1300)
        sync(sam); fold(sam, 'l-' + L); c.ok('Ana 2/' in txt(sam, '#fb-l-' + L), 'she ticks two things off her packing list: the leader sees how far along she is')
        tab(ana, 'today'); ana.click('[data-act="spot"] >> nth=0'); ana.wait_for_timeout(500); spot = ana.evaluate('val("st:Ana").x')
        ana.click('[data-act="chat"]:visible'); ana.fill('#ch-x', 'Made it to the cabin!'); ana.press('#ch-x', 'Enter'); ana.wait_for_timeout(500); closesheet(ana)
        tab(nana, 'today'); nana.click('[data-act="chat"]:visible'); nana.fill('#ch-x', 'Have fun, loves'); nana.press('#ch-x', 'Enter'); nana.wait_for_timeout(500); sync(nana)
        c.ok('Made it to the cabin!' in txt(nana, '#ch-box') and 'Have fun, loves' in txt(nana, '#ch-box'), 'the chat reaches home, and home answers'); snap(nana, 'nana-chat'); closesheet(nana)
        sync(sam); tab(sam, 'today'); c.ok(spot in txt(sam, '#p-today') and 'Ana' in txt(sam, '#p-today'), 'where Ana said she is shows on the leader\'s phone (%s)' % spot)
        sam.click('[data-act="chat"]:visible'); c.ok('Have fun, loves' in txt(sam, '#ch-box') and 'at home' in txt(sam, '#ch-box').lower(), 'and Nana\'s line is marked as from home'); closesheet(sam)
        tab(nana, 'fun'); fold(nana, 'hunt'); nana.click('[data-act="hudare"]'); nana.fill('#hs-x', 'A duck on a paddleboard'); nana.click('.sheet.on .btn.pri'); nana.wait_for_timeout(500)
        fold(nana, 'music'); nana.fill('#mu-x', 'Moon River, Andy Williams'); nana.press('#mu-x', 'Enter'); nana.wait_for_timeout(600)
        c.ok(nana.query_selector('#p-eat [data-act="etpick"]') is None and nana.query_selector('#fb-album [data-act="addphoto"]') is None, 'at home there is no voting on dinner and no adding photos')
        sync(sam); tab(sam, 'fun'); c.ok('1 to add' in txt(sam, 'button.sec[data-fold="music"]'), 'Nana\'s song is waiting for a trip leader')
        fold(sam, 'hunt'); c.ok('A duck on a paddleboard' in txt(sam, '#fb-hunt'), 'and her dare is on the photo hunt')
        fold(sam, 'music'); row = '#mu-list .mu-row:has-text("Moon River")'; sam.click(row + ' [data-act="muin"]'); sam.wait_for_timeout(500)
        sync(nana); c.ok('on the playlist' in txt(nana, '#mu-list .mu-row:has-text("Moon River")'), 'a leader marks it added: Nana sees it is on the playlist'); snap(sam, 'sam-playlist')
        sam.click('#fb-music [data-act="musicset"]'); sam.fill('#mu-url', 'https://open.spotify.com/playlist/37i9dQZF1DXtest'); sam.click('[data-act="musicsave"]'); sam.wait_for_timeout(700)
        sync(ana); ana.wait_for_timeout(600); tab(ana, 'fun'); fold(ana, 'music')
        c.ok(ana.get_attribute('#fb-music a.btn.pri', 'href') == 'https://open.spotify.com/playlist/37i9dQZF1DXtest' and ana.evaluate('T.rev') == sam.evaluate('T.rev') == 2, 'the leader links the real playlist: everyone gets a Play button, and the plan\'s number moved on for all')

        # ---------------- lists and jobs: given, seen, checked off, heard about ----------------
        tab(ana, 'info'); fold(ana, 'l-' + L); ana.click('#fb-l-%s .ck button >> nth=3' % L); ana.wait_for_timeout(150)
        c.ok(ana.query_selector('#fb-l-%s .ck li >> nth=3 >> button.on' % L) is not None, 'a checkmark shows on her own phone at once, before the service has answered')
        ana.wait_for_timeout(1200); fold(ana, 'l-groc'); ana.fill('#fb-l-groc .li-x', 'Marshmallows'); ana.press('#fb-l-groc .li-x', 'Enter'); ana.wait_for_timeout(600)
        tab(sam, 'info'); sync(sam); fold(sam, 'l-groc'); c.ok('Marshmallows' in txt(sam, '#fb-l-groc') and 'Added by Ana' in txt(sam, '#fb-l-groc'), 'she adds to the grocery list: the leader sees it, and who added it')
        fold(sam, 'l-jobs'); job = sam.evaluate('listOf("jobs").items[0]'); jrow = '#fb-l-jobs .ck li:has-text("%s")' % job
        sam.click(jrow + ' [data-act="liwho"]'); sam.click('.sheet.on [data-to="Ana"]'); sam.wait_for_timeout(600)
        c.ok('Ana is on it' in txt(sam, jrow), 'the leader gives her a job from the jobs list')
        tab(ana, 'today'); sync(ana); ana.wait_for_timeout(300)
        c.ok(('New for you from Sam: ' + job) in txt(ana, '#toast') and ana.query_selector('#li-mine') is not None and job in txt(ana, '#li-mine') and 'From Sam' in txt(ana, '#li-mine') and 'NEW' in txt(ana, '#li-mine').upper(), 'her phone says "New for you from Sam", and the job is on her own list on Today'); snap(ana, 'ana-new-for-you')
        ana.click('#li-mine .ck button >> nth=0'); ana.wait_for_timeout(700); tab(sam, 'today'); sync(sam); sam.wait_for_timeout(300)
        c.ok(('Ana checked off: ' + job) in txt(sam, '#toast') and sam.query_selector('#li-done') is not None and ('Ana: ' + job) in txt(sam, '#li-done'), 'she checks it off: the leader\'s phone says so, and it is on the leader\'s Today'); snap(sam, 'sam-checked-off')
        sync(lee); tab(lee, 'today'); c.ok(lee.query_selector('#li-done') is not None and ('Ana: ' + job) in txt(lee, '#li-done'), 'the other trip leader hears it too')
        sam.click('[data-act="liack"]'); sam.wait_for_timeout(200); c.ok(sam.query_selector('#li-done') is None, 'Got it puts it away')
        tab(nana, 'info'); sync(nana); fold(nana, 'l-groc'); c.ok('Marshmallows' in txt(nana, '#fb-l-groc') and nana.query_selector('#fb-l-groc .li-add') is None and nana.query_selector('#fb-l-groc .ck button') is None, 'Nana at home can read the grocery list, not change it')
        tab(sam, 'fun'); tab(ana, 'fun'); tab(nana, 'fun')

        # ---------------- the plan changes; two leaders at once ----------------
        tab(sam, 'plan'); d2 = sam.evaluate('T.days[1].d'); s2 = sam.evaluate('T.days[1].items[0].id'); t2 = sam.evaluate('T.days[1].items[0].tt')
        sam.click('[data-act="plday"][data-d="%s"]' % d2); sam.click('#pl-%s .pl-h' % s2); sam.click('#pl-%s [data-act="pledit"]' % s2); sam.fill('#pe-at', '8:15 AM'); sam.click('[data-act="plsave"]'); sam.wait_for_timeout(700)
        c.ok(sam.evaluate('T.rev') == 3 and sam.evaluate('T.days[1].items[0].at') == '8:15 AM', 'a leader moves a stop')
        # Lee has not heard yet (his phone last checked a few seconds ago) and changes another stop on the old plan
        c.ok(lee.evaluate('T.rev') < 3, 'the other leader\'s phone still has the older plan')
        tab(lee, 'plan'); d3 = lee.evaluate('T.days[2].d'); s3 = lee.evaluate('T.days[2].items[0].id')
        lee.click('[data-act="plday"][data-d="%s"]' % d3); lee.click('#pl-%s .pl-h' % s3); lee.click('#pl-%s [data-act="pledit"]' % s3); lee.fill('#pe-tt', 'Lee’s pancake breakfast'); lee.click('[data-act="plsave"]')
        wait(lee, '/Someone else changed the plan/.test(document.getElementById("toast").textContent)', timeout=8000); lee.wait_for_timeout(400)
        c.ok(lee.evaluate('T.rev') == 3 and lee.evaluate('T.days[1].items[0].at') == '8:15 AM' and lee.evaluate('T.days[2].items[0].tt') != 'Lee’s pancake breakfast', 'his save is refused, not written over hers: he is told, and his phone now shows the latest plan'); snap(lee, 'lee-stale')
        a.errors[:] = [e for e in a.errors if '409' not in e]; a.failed[:] = [f for f in a.failed if '409' not in f]
        lee.click('#pl-%s .pl-h' % s3) if lee.query_selector('#pl-%s [data-act="pledit"]' % s3) is None else None
        lee.click('#pl-%s [data-act="pledit"]' % s3); lee.fill('#pe-tt', 'Lee’s pancake breakfast'); lee.click('[data-act="plsave"]'); lee.wait_for_timeout(800)
        c.ok(lee.evaluate('T.rev') == 4, 'made again on the latest plan, it saves')
        sync(sam); sam.wait_for_timeout(700); sync(ana); ana.wait_for_timeout(700)
        c.ok(sam.evaluate('T.days[2].items[0].tt') == 'Lee’s pancake breakfast' and sam.evaluate('T.days[1].items[0].at') == '8:15 AM' and ana.evaluate('T.rev') == 4, 'both leaders\' changes are in everyone\'s plan')
        tab(ana, 'today'); c.ok('pancake breakfast' in txt(ana, '#p-today') and 'From Lee' in txt(ana, '#p-today'), 'and the note at the top of Today says which leader changed it')

        # ---------------- the album ----------------
        buf = io.BytesIO(); Image.effect_noise((2400, 1600), 60).convert('RGB').save(buf, 'JPEG', quality=85)
        tab(sam, 'fun'); fold(sam, 'album'); sam.set_input_files('#pickphoto', {'name': 'lake.jpg', 'mimeType': 'image/jpeg', 'buffer': buf.getvalue()})
        wait(sam, 'ALB.items.length === 1 && ALB.q.length === 0', timeout=15000); sam.wait_for_timeout(600)
        c.ok(sam.evaluate('ALB.items[0].by') == 'Sam', 'a leader adds a photo')
        sync(nana); wait(nana, 'ALB.items.length === 1', timeout=8000); fold(nana, 'album') if nana.query_selector('#fb-album.folded') else None; nana.wait_for_selector('#fb-album .al-grid img[src^="blob:"]', timeout=8000)
        nana.click('#fb-album [data-act="albview"]'); wait(nana, 'document.getElementById("vimg").naturalWidth > 500', timeout=8000)
        c.ok(nana.evaluate('document.getElementById("vimg").naturalWidth') == 1600, 'Nana, at home, is told there is a new photo and opens it full size'); snap(nana, 'nana-photo'); nana.keyboard.press('Escape')
        keys = kv()['keys']; c.ok(any(k.startswith('t:%s:af:' % TID) for k in keys) and any(k.startswith('t:%s:at:' % TID) for k in keys), 'the photo and its preview are kept by the service under the trip')

        # ---------------- the trip desk ----------------
        tab(sam, 'info'); sam.evaluate('window.scrollTo(0, document.body.scrollHeight)'); sam.click('[data-act="desk"]:visible'); sam.wait_for_timeout(300)
        n_ideas = sam.evaluate('ideasLeft()'); c.ok(n_ideas > 0 and ('Pick real places for my %d idea' % n_ideas) in txt(sam, '#desk-b'), 'the trip desk offers to pick real places for the %d ideas in the draft' % n_ideas)
        sam.click('[data-act="deskplan"]'); sam.wait_for_selector('[data-act="deskapply"]', timeout=15000)
        c.ok('What would change' in txt(sam, '#desk-b') and 'Picked place 1' in txt(sam, '#desk-b') and sam.evaluate('ideasLeft()') == n_ideas, 'it answers with what would change; nothing has changed yet'); snap(sam, 'sam-desk')
        sam.click('[data-act="deskapply"]'); wait(sam, '/Everyone’s app has the new plan/.test(document.getElementById("desk-b").textContent)', timeout=10000)
        c.ok(sam.evaluate('ideasLeft()') == 0 and sam.evaluate('T.rev') == 5 and sam.evaluate('T.days.some(function (d) { return d.items.some(function (x) { return x.ai && /Picked place/.test(x.tt); }); })'), 'approved: the ideas are real stops now, marked as the desk\'s picks')
        sam.fill('#desk-x', 'Add mini golf one afternoon'); sam.press('#desk-x', 'Enter'); sam.wait_for_selector('[data-act="deskapply"]', timeout=15000); sam.click('[data-act="deskapply"]')
        wait(sam, 'T.rev === 6', timeout=10000); closesheet(sam)
        sync(maxp); maxp.wait_for_timeout(800)
        golf = maxp.evaluate('(function () { for (var i = 0; i < T.days.length; i++) for (var j = 0; j < T.days[i].items.length; j++) if (T.days[i].items[j].tt === "Mini golf") return T.days[i].items[j]; return null; })()')
        c.ok(golf and golf['at'] == '4:00 PM' and golf.get('ai') == 1 and 'links' not in golf and golf['kid']['b'] == 'Lowest score wins.', 'a typed request adds mini golf: the kid\'s phone has it, with his words, and without the link the model tried to add')
        asked = sam.evaluate('fetch("%s/__test/model").then(function (r) { return r.json(); })' % S)['asked']
        c.ok(len(asked) == 2 and 'Please finish it' in asked[0]['ask'] and asked[1]['ask'] == 'Add mini golf one afternoon', 'the model was asked twice, once for each request')
        tab(sam, 'plan'); gd = sam.evaluate('(function () { for (var i = 0; i < T.days.length; i++) if (T.days[i].items.some(function (x) { return x.tt === "Mini golf"; })) return T.days[i].d; })()')
        sam.click('[data-act="plday"][data-d="%s"]' % gd); sam.click('.pl-row:has-text("Mini golf") .pl-h'); snap(sam, 'sam-plan-golf')

        # ---------------- the meal plan, by hand ----------------
        tab(sam, 'eat'); sam.evaluate('window.scrollTo(0, document.body.scrollHeight)'); sam.click('[data-act="etadd"]'); dlast = sam.evaluate('T.dates[1]')
        sam.select_option('#et-d', dlast); sam.fill('#et-meal', 'Last breakfast'); sam.fill('#et-at', '8:00 AM'); sam.click('#et-kind [data-v="in"]'); sam.fill('#et-what', 'Use up the eggs'); sam.click('#et-crew [data-who="Ana"]'); sam.click('#et-crew [data-who="Max"]'); sam.click('[data-act="etsave"]'); sam.wait_for_timeout(900)
        sync(ana); ana.wait_for_timeout(900); tab(ana, 'today')
        c.ok('You’re cooking' in txt(ana, '#li-mine') and 'Use up the eggs' in txt(ana, '#li-mine') and 'with Max' in txt(ana, '#li-mine') and 'Ana and Max are cooking' in txt(ana, '#p-today'), 'the leader plans a meal and names the cooks: it is on the cook\'s own list, and everyone is told')
        closesheet(sam)

        # ---------------- people come and go ----------------
        tab(sam, 'info'); fold(sam, 'people'); sam.click('[data-act="ppl"]'); sam.wait_for_timeout(300); snap(sam, 'sam-people')
        sam.click('.pp-row:has-text("Uncle Ray") [data-act="ppldel"]'); sam.select_option('.pp-row:has-text("Ana") select', 'lead'); sam.fill('#ppl-n', 'Gus'); sam.press('#ppl-n', 'Enter'); sam.wait_for_timeout(200)
        c.ok('Gus' in txt(sam, '#ppl-b') and 'Uncle Ray' not in txt(sam, '#ppl-b') and sam.query_selector('.pp-row:has-text("Sam") [data-act="ppldel"]') is None, 'the leader takes one person off, adds another and makes a third a trip leader; she cannot remove herself')
        sam.click('[data-act="pplsave"]'); sam.wait_for_selector('#codes-b .stat', timeout=10000)
        codes2 = {r[0]: r[1] for r in sam.evaluate('Array.prototype.map.call(document.querySelectorAll("#codes-b .stat"), function (r) { return [r.querySelector("b").textContent, /[A-Z0-9]{4}-[A-Z0-9]{4}/.exec(r.querySelector("span").textContent)[0]]; })')}
        c.ok('Gus' in codes2 and 'Uncle Ray' not in codes2 and codes2['Ana'] == CODE['Ana'] and codes2['Nana'] == CODE['Nana'] and len(codes2) == 7, 'the new person has a code; everyone else kept theirs'); closesheet(sam)
        sync(ana); ana.wait_for_timeout(800); c.ok(ana.evaluate('isLead()') and ana.query_selector('#p-today [data-act="postnews"]') is not None, 'the person made a trip leader gets the leader\'s tools without doing anything')
        ray = a.other_phone(); ray.goto(S + '/t/' + TID + '/#' + CODE['Uncle Ray']); ray.wait_for_selector('#boot:not([hidden])', timeout=8000); ray.wait_for_timeout(600)
        c.ok('didn’t match' in txt(ray, '#boot'), 'the link of the person taken off no longer opens the trip'); a.errors[:] = [e for e in a.errors if '403' not in e]; a.failed[:] = [f for f in a.failed if '403' not in f]

        # ---------------- no signal ----------------
        wait(ana, 'navigator.serviceWorker.controller !== null', timeout=15000); ana.wait_for_timeout(4500)
        ana.context.set_offline(True); ana.reload(); ana.wait_for_selector('#main:not([hidden])', timeout=10000); ana.wait_for_timeout(800)
        c.ok(ana.evaluate('T.name') == 'Rivera Lake Week' and ana.evaluate('me()') == 'Ana' and ana.evaluate('document.getElementById("hero").naturalWidth') > 0, 'with no signal, the live trip still opens as her, painting and all')
        tab(ana, 'info'); fold(ana, 'l-' + L); ana.click('#fb-l-%s .ck button >> nth=2' % L); ana.wait_for_timeout(1500)
        c.ok(ana.evaluate('waitingCount()') == 1, 'a checkmark made with no signal waits on the phone')
        a.errors[:] = [e for e in a.errors if 'ERR_INTERNET_DISCONNECTED' not in e and 'Failed to fetch' not in e]; a.failed[:] = [f for f in a.failed if '/t/' + TID not in f and 'weather' not in f]
        ana.context.set_offline(False); sync(ana); sync(sam); tab(sam, 'info'); fold(sam, 'l-' + L)
        nd = ana.evaluate('listDone(listOf("%s"), "Ana").done' % L)
        c.ok(ana.evaluate('waitingCount()') == 0 and nd == 4 and ('Ana %d/' % nd) in txt(sam, '#fb-l-' + L), 'and is sent when the signal is back (the leader sees all %d of hers)' % nd)

        # ---------------- leaving ----------------
        maxp.click('#whobtn'); maxp.click('[data-act="leave"]'); maxp.click('[data-act="leave"]'); maxp.wait_for_selector('#boot:not([hidden])', timeout=10000); maxp.wait_for_timeout(500)
        c.ok('This trip is private' in txt(maxp, '#boot') and maxp.evaluate('JSON.stringify(localStorage)').find('Mini golf') < 0, 'Leave on this phone: the trip is gone from it, and it is back at the private screen')

        junk = [e for e in a.errors if 'weather' not in e]; lost = [f for f in a.failed if 'weather' not in f]
        c.ok(junk == [], 'no script errors and no content-rule violations on any phone (%s)' % junk[:4]); c.ok(lost == [], 'nothing failed to load (%s)' % lost[:4])
        for nm, p in (('Sam', sam), ('Ana', ana), ('Nana', nana), ('Lee', lee)): c.ok(p.evaluate('ERRS.n') == 0, 'nothing caught while drawing on %s\'s phone (%s)' % (nm, p.evaluate('ERRS.last')))
    finally:
        svc.terminate()
c.done()
