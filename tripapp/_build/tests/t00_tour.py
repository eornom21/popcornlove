"""A picture tour: opens the sample as several people, on several days, and saves phone-size screenshots
(/tmp/ta-tests/tour-*.png) plus contact sheets (tour-sheet-*.jpg) to look at. Prints any script errors."""
import sys, os, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, OUT
from PIL import Image

K = 'ta.sample-calloway.'
def st(who, jump='2027-06-14', m=620, extra=None):
    s = {K + 'asked': '1'}
    if who: s[K + 'cfg'] = '{"who":"%s"}' % who
    s[K + 'jump'] = '{"d":"%s","m":%d}' % (jump, m) if jump else '0'
    s.update(extra or {})
    return s

for f in glob.glob(os.path.join(OUT, 'tour-*')): os.remove(f)
n = [0]; errs = []
def snap(a, name, full=False):
    n[0] += 1; a.shot('tour-%02d-%s' % (n[0], name), full=full)
def tab(p, t): p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(250)
def fold(p, id): p.click('button.sec[data-fold="%s"]' % id); p.wait_for_timeout(300)

with App(storage=st('Jo')) as a:
    p = a.open('/tripapp/t/calloway/'); p.wait_for_timeout(700)
    snap(a, 'jo-today')
    p.evaluate('window.scrollTo(0, 620)'); p.wait_for_timeout(150); snap(a, 'jo-today-2')
    p.evaluate('window.scrollTo(0, 1500)'); p.wait_for_timeout(150); snap(a, 'jo-today-3')
    tab(p, 'plan'); p.click('#pl-c1 .pl-h'); p.wait_for_timeout(250); snap(a, 'jo-plan-open')
    p.click('[data-act="pledit"]:visible'); p.wait_for_timeout(350); snap(a, 'jo-plan-edit')
    p.click('.shx'); p.wait_for_timeout(200)
    tab(p, 'eat'); p.click('[data-act="etday"][data-d="2027-06-15"]:visible'); p.wait_for_timeout(250)
    p.evaluate('document.querySelector(\'[data-act="etday"][data-d="2027-06-15"]\').scrollIntoView()'); p.wait_for_timeout(150); snap(a, 'jo-eat-tue')
    p.click('[data-act="etalt"]:visible'); p.wait_for_timeout(250); snap(a, 'jo-eat-alts')
    tab(p, 'fun'); snap(a, 'jo-fun')
    for f in ['hunt', 'album', 'treats', 'bingo', 'kids', 'score', 'wrapped']:
        fold(p, f); p.evaluate('document.querySelector(\'button.sec[data-fold="%s"]\').scrollIntoView()' % f); p.wait_for_timeout(200); snap(a, 'jo-fun-' + f)
    p.evaluate('window.scrollTo(0,0)'); p.click('[data-act="chat"]:visible'); p.wait_for_timeout(350); snap(a, 'jo-chat')
    p.fill('#ch-x', 'On our way to the lighthouse!'); p.press('#ch-x', 'Enter'); p.wait_for_timeout(250); snap(a, 'jo-chat-sent')
    p.click('.shx'); p.wait_for_timeout(200)
    tab(p, 'info'); snap(a, 'jo-info')
    for f in ['house', 'i-rooms', 'i-beach', 'l-pack', 'people', 'set']:
        fold(p, f); p.evaluate('document.querySelector(\'button.sec[data-fold="%s"]\').scrollIntoView()' % f); p.wait_for_timeout(200); snap(a, 'jo-info-' + f)
    p.evaluate('window.scrollTo(0, document.body.scrollHeight)'); p.wait_for_timeout(150)
    p.click('[data-act="desk"]:visible'); p.wait_for_timeout(300); snap(a, 'jo-desk'); p.click('.shx'); p.wait_for_timeout(200)
    p.click('#whobtn'); p.wait_for_timeout(300); snap(a, 'who-sheet'); p.click('.shx')
    tab(p, 'today'); p.click('[data-act="driver"]:visible'); p.wait_for_timeout(300); snap(a, 'jo-driver'); p.click('.shx')
    p.click('[data-act="postnews"]:visible'); p.wait_for_timeout(300); snap(a, 'jo-postnews'); p.click('.shx')
    errs += a.errors + a.failed; errs.append('Jo ERRS ' + p.evaluate('JSON.stringify(ERRS)'))

for who, shots in (('Theo', 'kid'), ('Max', 'kid'), ('Bea', 'home'), ('Pop', 'crew')):
    with App(storage=st(who, jump='2027-06-14' if who != 'Max' else '2027-06-17', m=500)) as a:
        p = a.open('/tripapp/t/calloway/'); p.wait_for_timeout(500)
        if shots == 'kid':
            p.click('[data-act="mykid"]:visible') if p.query_selector('[data-act="mykid"]') else None
            p.wait_for_timeout(250)
            if p.query_selector('.sheet.on [data-act="kid"][data-who="%s"]' % who): p.click('.sheet.on [data-act="kid"][data-who="%s"]' % who); p.wait_for_timeout(300)
            snap(a, who.lower() + '-kidpage'); p.evaluate('document.getElementById("kidz").scrollTo(0, 700)'); p.wait_for_timeout(150); snap(a, who.lower() + '-kidpage-2')
        else:
            snap(a, who.lower() + '-today'); p.evaluate('window.scrollTo(0, 560)'); p.wait_for_timeout(150); snap(a, who.lower() + '-today-2')
            if shots == 'home':
                tab(p, 'fun'); fold(p, 'hunt'); snap(a, 'bea-hunt'); tab(p, 'info'); fold(p, 'house'); snap(a, 'bea-house'); tab(p, 'eat'); snap(a, 'bea-eat')
        errs += a.errors + a.failed; errs.append(who + ' ERRS ' + p.evaluate('JSON.stringify(ERRS)'))

with App(storage=st('Meg', jump=None)) as a:      # before the trip: the real today
    p = a.open('/tripapp/t/calloway/'); p.wait_for_timeout(500); snap(a, 'before-today'); p.evaluate('window.scrollTo(0, 500)'); p.wait_for_timeout(150); snap(a, 'before-today-2')
    tab(p, 'plan'); snap(a, 'before-plan'); errs += a.errors + a.failed
with App(storage=st('Meg', jump='2027-06-21')) as a:   # after
    p = a.open('/tripapp/t/calloway/'); p.wait_for_timeout(500); snap(a, 'after-today'); p.click('[data-act="goto"][data-fold="wrapped"]:visible'); p.wait_for_timeout(500); snap(a, 'after-wrapped'); errs += a.errors + a.failed
with App(storage={}) as a:                         # a first visit: nobody chosen yet
    p = a.open('/tripapp/t/calloway/'); p.wait_for_timeout(1500); snap(a, 'first-visit'); p.click('.shx'); p.wait_for_timeout(200); snap(a, 'first-visit-nobody')
    tab(p, 'fun'); fold(p, 'hunt'); snap(a, 'nobody-hunt'); errs += a.errors + a.failed
with App(w=820, h=1180, storage=st('Jo')) as a:    # an iPad
    p = a.open('/tripapp/t/calloway/'); p.wait_for_timeout(700); a.shot('tour-ipad-today'); tab(p, 'plan'); a.shot('tour-ipad-plan'); errs += a.errors + a.failed

print('shots:', n[0]); print('problems:', [e for e in errs if 'ERRS {"n":0' not in e])
files = sorted(glob.glob(os.path.join(OUT, 'tour-[0-9]*.png')))
per = 8
for i in range(0, len(files), per):
    ims = [Image.open(f).convert('RGB') for f in files[i:i + per]]
    w, h = 390, 844
    sheet = Image.new('RGB', (4 * w + 30, 2 * h + 10), (255, 255, 255))
    for j, im in enumerate(ims): sheet.paste(im.resize((w, h)), ((j % 4) * (w + 10), (j // 4) * (h + 10)))
    out = os.path.join(OUT, 'tour-sheet-%d.jpg' % (i // per + 1)); sheet.save(out, quality=82)
    print(out, [os.path.basename(f)[5:-4] for f in files[i:i + per]])
