"""Lists, jobs and the meal plan, in the sample (everything stays on the one phone, so "another person" is the same
phone saying it is someone else). A leader hands things out; they show on that person's own list on Today; when they are
checked off the leaders see it; anyone adds to a group list; a leader adds and removes lists and lines, and plans meals
with cooks. The live service's side of this (who may save what, who gets nudged) is in test_worker.mjs and t04_live.py."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, Checks


def st(who): s = {'ta.sample-calloway.asked': '1'}; s.update({'ta.sample-calloway.cfg': '{"who":"%s"}' % who} if who else {}); return s
def tab(p, t): p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(300)
def fold(p, f):
    if p.get_attribute('button.sec[data-fold="%s"]' % f, 'aria-expanded') != 'true': p.click('button.sec[data-fold="%s"]' % f); p.wait_for_timeout(300)
def txt(p, sel): return p.inner_text(sel)
def iam(p, who):
    p.evaluate('window.scrollTo(0, 0)'); p.click('#whobtn'); p.click('[data-act="iam"][data-who="%s"]' % who); p.wait_for_timeout(350)
    if p.query_selector('#kidz.on'): p.click('.kz-x'); p.wait_for_timeout(200)
def toast(p): return p.inner_text('#toast')


c = Checks('t05_lists')
with App(storage=st('Pop')) as a:
    p = a.open('/tripapp/t/calloway/'); n = [0]
    def snap(name): n[0] += 1; a.shot('lists-%02d-%s' % (n[0], name))

    # ---------------- someone on the trip: what was given to him is on his own list ----------------
    mine = txt(p, '#li-mine')
    c.ok('Pop’s list' in mine and 'Your fishing rod and the tackle box' in mine and 'From Grandma Jo' in mine and 'Packing list' in mine and 'NEW' in mine.upper(), 'what a leader gave Pop is at the top of his Today, marked new, saying who it is from')
    p.evaluate('document.getElementById("li-mine").scrollIntoView({block:"center"})'); snap('pop-today')
    tab(p, 'info'); fold(p, 'l-pack'); b = '#fb-l-pack'
    c.ok('0 of 13 done' in txt(p, b) and 'Your fishing rod and the tackle box' in txt(p, b + ' .ck li >> nth=12') and 'From Grandma Jo' in txt(p, b + ' .ck li >> nth=12'), 'his packing list is the twelve everyone packs plus the one given to him')
    c.ok(p.query_selector(b + ' .li-to') is None and p.query_selector(b + ' [data-act="lsedit"]') is None and p.query_selector(b + ' [data-act="liwho"]') is None, 'he has no leader\'s tools: no "who is it for", no changing the list')
    p.click(b + ' .ck button >> nth=0'); p.wait_for_timeout(200)
    c.ok(p.evaluate('listDone(listOf("pack"), "Pop").done') == 1 and '1 of 13 done' in txt(p, b) and '1/13' in txt(p, 'button.sec[data-fold="l-pack"]'), 'a tap checks a line off, and the count follows')
    p.fill(b + ' .li-x', 'Lucky fishing hat'); p.press(b + ' .li-x', 'Enter'); p.wait_for_timeout(250)
    c.ok('Lucky fishing hat' in txt(p, b) and '1 of 14 done' in txt(p, b) and p.evaluate('liAdded("pack").filter(function (i) { return i.x === "Lucky fishing hat"; })[0].to') == 'Pop' and p.input_value(b + ' .li-x') == '', 'he adds something to his own list; it is his alone')
    p.fill(b + ' .li-x', 'lucky fishing hat'); p.press(b + ' .li-x', 'Enter'); p.wait_for_timeout(200); c.ok('already on the list' in toast(p) and '1 of 14 done' in txt(p, b), 'the same thing twice is not added')
    c.ok(p.query_selector(b + ' .ck li:has-text("Lucky fishing hat") [data-act="lidel"]') is not None and p.query_selector(b + ' .ck li:has-text("fishing rod") [data-act="lidel"]') is None, 'he can take his own line off, not the one a leader gave him')
    snap('pop-packing')
    fold(p, 'l-groc'); g = '#fb-l-groc'; p.fill(g + ' .li-x', 'Hot sauce <b>'); p.press(g + ' .li-x', 'Enter'); p.wait_for_timeout(250)
    c.ok('Hot sauce <b>' in txt(p, g) and p.query_selector(g + ' .ck b') is None and 'Birthday candles for Nora' in txt(p, g) and 'Added by Kim' in txt(p, g), 'anyone adds to the grocery list; what others added says who added it; words are shown as typed')
    fold(p, 'l-jobs'); j = '#fb-l-jobs'
    c.ok('Dan is on it' in txt(p, j + ' .ck li:has-text("Bring the big cooler")') and p.query_selector(j + ' .ck li:has-text("Bring the big cooler") button.on') is not None and 'Rob is on it' in txt(p, j + ' .ck li:has-text("Charcoal")'), 'the jobs list shows who has each job and which are done'); snap('pop-jobs')
    tab(p, 'today'); p.click('#li-mine .ck button >> nth=0'); p.wait_for_timeout(250)
    c.ok('fishing rod' not in txt(p, '#p-today') or '1 done' in txt(p, '#p-today'), 'checked off on Today, it leaves his to-do')
    c.ok(p.evaluate('val(ckKey(listOf("pack"), {k: "packrod00001", to: "Pop"}, "Pop"))') == 1, 'and it is the same checkmark his packing list shows')
    iam(p, 'Dan'); mine = txt(p, '#li-mine')
    c.ok('Dan’s list' in mine and 'You’re cooking' in mine and 'Taco night' in mine and 'with Meg' in mine and 'Bring the big cooler' not in mine, 'Dan\'s own list: his cooking night, and not the job he already checked off (%s)' % mine.replace('\n', ' | ')[:120]); snap('dan-today')

    # ---------------- a trip leader: hears what was checked off, hands things out ----------------
    iam(p, 'Jo'); d = txt(p, '#li-done')
    c.ok('Checked off' in d and 'Kim: The speaker and the long cord' in d and 'Dan: Bring the big cooler' in d and 'Pop: Your fishing rod' in d and d.index('Pop: Your fishing rod') < d.index('Kim:') < d.index('Dan:'), 'the leader\'s Today says what has been checked off, newest first')
    p.evaluate('document.getElementById("li-done").scrollIntoView({block:"center"})'); snap('jo-checked-off')
    p.click('[data-act="liack"]'); p.wait_for_timeout(200); c.ok(p.query_selector('#li-done') is None, 'Got it puts them away')
    tab(p, 'info'); fold(p, 'l-jobs')
    row = j + ' .ck li:has-text("Beach chairs")'; p.click(row + ' [data-act="liwho"]'); p.wait_for_timeout(250); snap('jo-who-is-on-it')
    c.ok('Who is on it?' in txt(p, '.sheet.on') and p.query_selector('.sheet.on [data-to="Bea"]') is None and p.query_selector('.sheet.on [data-to="Theo"]') is not None, 'handing a job out: everyone on the trip is offered, nobody at home')
    p.click('.sheet.on [data-to="Rob"]'); p.wait_for_timeout(250)
    c.ok('Given to Rob' in toast(p) and 'Rob is on it' in txt(p, row) and p.evaluate('val("li:" + liKey("Beach chairs, as many as fit")).to') == 'Rob', 'a starter line is given to Rob')
    p.select_option(j + ' .li-to', 'Dan'); p.fill(j + ' .li-x', 'Gas up the van'); p.press(j + ' .li-x', 'Enter'); p.wait_for_timeout(250)
    c.ok('Given to Dan' in toast(p) and 'Dan is on it' in txt(p, j + ' .ck li:has-text("Gas up the van")') and p.input_value(j + ' .li-to') == 'Dan', 'a new job is typed and given to Dan in one go; the choice stays for the next line')
    p.select_option(j + ' .li-to', ''); p.fill(j + ' .li-x', 'Water the plants'); p.press(j + ' .li-x', 'Enter'); p.wait_for_timeout(250)
    c.ok('is on it' not in txt(p, j + ' .ck li:has-text("Water the plants")'), 'or left for anyone')
    p.click(j + ' .ck li:has-text("Beach chairs") [data-act="liwho"]'); p.click('.sheet.on [data-to=""]'); p.wait_for_timeout(250)
    c.ok('is on it' not in txt(p, row) and p.evaluate('val("li:" + liKey("Beach chairs, as many as fit"))') is None, 'a job can be taken back'); snap('jo-jobs')
    fold(p, 'l-pack'); c.ok('Everyone:' in txt(p, b) and 'Pop 2/14' in txt(p, b) and 'given to one person' in txt(p, b).lower() and 'For Pop' in txt(p, b + ' .ck >> nth=1'), 'on the packing list the leader sees everyone\'s progress, and what was given to one person (%s)' % txt(p, b)[-260:].replace('\n', ' | '))
    p.select_option(b + ' .li-to', ''); p.fill(b + ' .li-x', 'Reef-safe sunscreen'); p.press(b + ' .li-x', 'Enter'); p.wait_for_timeout(250)
    c.ok('Pop 2/15' in txt(p, b) and 'Theo 0/13' in txt(p, b), 'something for everyone lands on every person\'s packing list')
    p.select_option(b + ' .li-to', 'Theo'); p.fill(b + ' .li-x', 'Floaties'); p.press(b + ' .li-x', 'Enter'); p.wait_for_timeout(250)
    c.ok('Theo 0/14' in txt(p, b) and 'Pop 2/15' in txt(p, b) and 'For Theo' in txt(p, b), 'something for one person lands only on theirs'); snap('jo-packing')
    rev = p.evaluate('T.rev || 1'); p.click(b + ' [data-act="lsedit"]'); p.wait_for_timeout(200); p.click(b + ' .ck li:has-text("A book") [data-act="lsdrop"]'); p.wait_for_timeout(300)
    c.ok('A book' not in txt(p, b + ' .ck >> nth=0') and p.evaluate('T.rev') == rev + 1 and p.evaluate('listDone(listOf("pack"), "Jo").done') == 4, 'a leader takes a starter line off; everyone else\'s checkmarks stay where they were')
    p.click('#toast button'); p.wait_for_timeout(300); c.ok('A book' in txt(p, b + ' .ck >> nth=0'), 'Undo puts it back')
    p.click(b + ' [data-act="lsedit"]'); p.wait_for_timeout(150)
    p.evaluate('window.scrollTo(0, document.body.scrollHeight)'); p.click('[data-act="lsadd"]'); p.fill('#ls-t', 'Beach bag'); p.click('[data-act="lssave"]'); p.wait_for_timeout(350)
    nid = p.evaluate('T.lists[T.lists.length - 1].id'); nb = '#fb-l-' + nid
    c.ok(p.evaluate('T.lists[T.lists.length - 1].t') == 'Beach bag' and 'Nothing on this list yet' in txt(p, nb) and p.get_attribute('button.sec[data-fold="l-%s"]' % nid, 'aria-expanded') == 'true', 'a leader adds a new list; it opens, empty')
    p.fill(nb + ' .li-x', 'Frisbee'); p.press(nb + ' .li-x', 'Enter'); p.wait_for_timeout(250); c.ok('0 of 1 done' in txt(p, nb), 'and takes its first line'); snap('jo-new-list')
    p.click(nb + ' [data-act="lsedit"]'); p.click(nb + ' [data-act="lsdel"]'); c.ok(p.evaluate('T.lists.length') == 6, 'removing a whole list asks for a second tap'); p.click(nb + ' [data-act="lsdel"]'); p.wait_for_timeout(300)
    c.ok(p.evaluate('T.lists.length') == 5 and p.evaluate('liAdded("%s").length' % nid) == 0, 'the second tap removes it, and its lines')

    # ---------------- the meal plan ----------------
    tab(p, 'eat'); slot = '.et-slot:has-text("Eat the fridge")'
    if p.query_selector(slot) is None or not p.is_visible(slot): p.click('[data-act="etday"][data-d="2027-06-18"]'); p.wait_for_timeout(250)
    c.ok('Nobody is down to cook yet' in txt(p, slot), 'a night in with no cooks says so to the leader')
    p.click(slot + ' [data-act="etedit"]'); p.wait_for_timeout(250); snap('jo-meal-sheet')
    p.fill('#et-what', 'Pizza on the grill'); p.click('#et-crew [data-who="Dan"]'); p.click('#et-crew [data-who="Kim"]'); c.ok(p.query_selector('#et-crew [data-who="Theo"]') is None and p.query_selector('#et-crew [data-who="Max"]') is not None, 'cooks can be any grown-up or big kid on the trip')
    p.click('[data-act="etsave"]'); p.wait_for_timeout(350)
    s = p.evaluate('etSlot("e-fri-d")'); c.ok(s['what'] == 'Pizza on the grill' and s['crew'] == ['Dan', 'Kim'] and 'Cooking: Dan and Kim' in txt(p, '.et-slot:has-text("Pizza on the grill")'), 'the leader sets what is for dinner and who cooks')
    tab(p, 'today'); c.ok('Fri, Jun 18 dinner: Pizza on the grill. Dan and Kim are cooking.' in txt(p, '#p-today'), 'and everyone is told')
    tab(p, 'eat'); p.evaluate('window.scrollTo(0, document.body.scrollHeight)'); p.click('[data-act="etadd"]'); p.select_option('#et-d', '2027-06-16'); p.fill('#et-meal', 'Lunch out'); p.fill('#et-at', '12:30 PM'); p.click('#et-kind [data-v="out"]')
    p.click('[data-act="etsave"]'); c.ok('Add at least one place' in toast(p), 'a meal out needs a place')
    p.fill('#et-opts', 'Crab Shack, Nags Head\nTaco Stand'); p.click('[data-act="etsave"]'); p.wait_for_timeout(350)
    lunch = p.evaluate('T.eat.filter(function (s) { return s.meal === "Lunch out"; })[0]')
    c.ok(lunch and [o['n'] for o in lunch['opts']] == ['Crab Shack', 'Taco Stand'] and lunch['opts'][0]['area'] == 'Nags Head' and lunch['d'] == '2027-06-16' and p.evaluate('T.eat.map(function (s) { return s.d; }).join()') == ','.join(sorted(p.evaluate('T.eat.map(function (s) { return s.d; })'))), 'a meal out is added with places to vote on, in its place in the week')
    c.ok(p.is_visible('.et-slot:has-text("Crab Shack") [data-act="etpick"]'), 'and everyone can heart a place'); snap('jo-eat')
    p.click('.et-slot:has-text("Crab Shack") [data-act="etedit"]'); p.click('[data-act="etdel"]'); p.click('[data-act="etdel"]'); p.wait_for_timeout(300)
    c.ok(p.evaluate('T.eat.filter(function (s) { return s.meal === "Lunch out"; }).length') == 0, 'two taps take a meal off')

    # ---------------- the person it was given to, then back to the leader ----------------
    iam(p, 'Dan'); mine = txt(p, '#li-mine')
    c.ok('Gas up the van' in mine and 'From Grandma Jo' in mine and 'Pizza on the grill' in mine and 'with Kim' in mine, 'Dan now has the new job and the new cooking night on his list'); p.evaluate('document.getElementById("li-mine").scrollIntoView({block:"center"})'); snap('dan-today-2')
    p.click('#li-mine .ck li:has-text("Gas up the van") button'); p.wait_for_timeout(250)
    iam(p, 'Meg'); d = txt(p, '#li-done') if p.query_selector('#li-done') else ''
    c.ok('Dan: Gas up the van' in d and 'Kim: The speaker' in d, 'the other trip leader hears about it too (and still has her own unread ones)')
    iam(p, 'Jo'); d = txt(p, '#li-done') if p.query_selector('#li-done') else ''
    c.ok('Dan: Gas up the van' in d and 'Kim:' not in d, 'Jo sees only what is new since she said Got it')
    iam(p, 'Theo'); tab(p, 'info'); fold(p, 'l-pack'); c.ok('Floaties' in txt(p, b) and 'Reef-safe sunscreen' in txt(p, b) and 'fishing rod' not in txt(p, b), 'a kid sees what was added for him and for everyone, not what is someone else\'s')
    iam(p, 'Bea'); c.ok(p.query_selector('#li-mine') is None, 'someone at home has no to-do list')
    tab(p, 'info'); fold(p, 'l-groc'); c.ok(p.query_selector(g + ' .li-add') is None and p.query_selector(g + ' .ck button') is None and 'Hot sauce' in txt(p, g), 'she can read the grocery list and cannot change it')
    fold(p, 'l-pack'); c.ok('nothing to pack' in txt(p, b), 'and has nothing to pack')
    c.ok(a.errors == [] and a.failed == [], 'no script errors or missing files (%s %s)' % (a.errors[:3], a.failed[:3])); c.ok(p.evaluate('ERRS.n') == 0, 'nothing caught while drawing (%s)' % p.evaluate('ERRS.last'))

    # every new button is big enough for a thumb
    iam(p, 'Jo'); small = []
    tab(p, 'info'); fold(p, 'l-jobs')
    small += p.evaluate('''Array.from(document.querySelectorAll('#fb-l-jobs button, #fb-l-jobs select, #fb-l-jobs input')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 43.5 || r.width < 43.5); }).map(function (e) { return (e.getAttribute('data-act') || e.className) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height); })''')
    tab(p, 'eat'); small += p.evaluate('''Array.from(document.querySelectorAll('#p-eat [data-act="etedit"], #p-eat [data-act="etadd"]')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 43.5 || r.width < 43.5); }).map(function (e) { return e.getAttribute('data-act'); })''')
    c.ok(small == [], 'the list and meal buttons are at least 44 points (%s)' % small[:8])
c.done()
