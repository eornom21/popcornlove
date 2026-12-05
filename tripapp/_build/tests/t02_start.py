"""Walks the trip leader's questions on a phone-size screen, builds the first draft and opens it.
Saves screenshots (start-*.png and a contact sheet) and checks the draft that comes out."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, Checks, OUT
from PIL import Image
import re
PREVIEW = re.compile(r'/t/preview/')

c = Checks('t02_start'); shots = []
with App() as a:
    p = a.open('/tripapp/start/', wait='#main h1')
    def snap(n): shots.append(a.shot('start-%02d-%s' % (len(shots) + 1, n)))
    def nxt(): p.click('#next'); p.wait_for_timeout(200)
    snap('hello'); c.ok(p.inner_text('#next') == 'Start', 'the first button says Start'); nxt()
    c.ok('Where are you going' in p.inner_text('h1'), 'step 1 asks where')
    nxt(); c.ok('where you’re going' in p.inner_text('#err'), 'an empty destination is not accepted')
    p.fill('#q-dest', 'Lake Tahoe, California'); p.fill('#q-town', 'Tahoe City, CA'); snap('where'); nxt()
    nxt(); c.ok('both dates' in p.inner_text('#err'), 'dates are required')
    p.fill('#q-start', '2027-07-10'); p.dispatch_event('#q-start', 'change'); c.ok(p.input_value('#q-end') == '2027-07-16', 'the last day fills itself in a week out (%s)' % p.input_value('#q-end'))
    p.fill('#q-end', '2027-07-15'); p.dispatch_event('#q-end', 'change'); c.ok('6 days' in p.inner_text('#q-days'), 'it counts the days'); snap('when'); nxt()
    nxt(); c.ok(p.inner_text('#err') != '', 'a theme is required')
    p.click('[data-theme="lake"]'); c.ok(p.get_attribute('[data-theme="lake"]', 'aria-pressed') == 'true', 'the tapped painting is picked'); p.wait_for_timeout(500); snap('theme'); nxt()
    p.click('[data-kind="house"]'); p.click('[data-travel="drive"]'); snap('how'); nxt()
    p.fill('.person[data-i="0"] .pn', 'Sam'); p.fill('.person[data-i="0"] .pa', 'Plans everything')
    for name, role, about in (('Lee', 'lead', ''), ('Ana', 'crew', 'Early riser'), ('Max', 'kid:big', ''), ('Ivy', 'kid:early', 'Loves ducks')):
        p.click('#q-addp'); i = p.evaluate('document.querySelectorAll("#q-people .person").length') - 1
        p.fill('.person[data-i="%d"] .pn' % i, name)
        if role != 'crew': p.click('[data-role="%d:%s"]' % (i, role))
        if about: p.fill('.person[data-i="%d"] .pa' % i, about)
    c.ok(p.input_value('.person[data-i="3"] .pn') == 'Max', 'names survive the role taps')
    p.click('#q-addp'); snap('who'); nxt()          # the blank last row is dropped
    p.fill('#q-homen', 'Nana'); p.click('#q-homeadd'); p.fill('#q-homen', 'Uncle Ray'); snap('home'); nxt()   # typed but not added: still counts
    for k in ('water', 'hike', 'relax', 'games'): p.click('[data-like="%s"]' % k)
    p.click('[data-pace="balanced"]'); snap('likes'); nxt()
    for k in ('pizza', 'bbq', 'icecream'): p.click('[data-food="%s"]' % k)
    p.fill('#q-eats', 'The Dockside Grill'); snap('food'); nxt()
    c.ok('listen with' in p.inner_text('h1'), 'a step asks which music app the group uses'); p.click('[data-music="apple"]'); p.click('[data-music="spotify"]')
    c.ok(p.get_attribute('[data-music="spotify"]', 'aria-pressed') == 'true' and p.get_attribute('[data-music="apple"]', 'aria-pressed') == 'false', 'one music app at a time'); snap('music'); nxt()
    p.fill('#q-musts', 'Rent a pontoon boat Mon 10am\nFireworks on the beach, Wednesday 9pm\nPancake breakfast'); snap('musts'); nxt()
    p.fill('#q-stay', 'Pinecone Cabin'); snap('stay'); nxt()
    c.ok(p.inner_text('#next') == 'Build my app', 'the last button says Build my app')
    p.click('[data-name]'); c.ok(p.input_value('#q-name') != '', 'a suggested name fills the box'); p.fill('#q-name', 'Rivera Lake Week'); snap('name')
    ans = json.loads(p.evaluate('localStorage.getItem("ta.answers")'))
    c.ok(len(ans['people']) == 5 and ans['people'][4]['lvl'] == 'early' and len(ans['home']) == 2 and ans['music'] == 'spotify', 'answers are kept as typed (%d people, %d at home)' % (len(ans['people']), len(ans['home'])))
    nxt(); p.wait_for_timeout(600); snap('building')
    p.wait_for_url(PREVIEW, timeout=9000); p.wait_for_selector('#main:not([hidden])'); p.wait_for_timeout(900)
    snap('draft-today')
    T = json.loads(p.evaluate('JSON.stringify(T)'))
    c.ok(T['name'] == 'Rivera Lake Week' and T['theme']['key'] == 'lake' and len(T['days']) == 6, 'the draft has the name, the look and six days')
    c.ok(p.evaluate('me()') == 'Sam' and p.evaluate('isLead()'), 'the app opens as the trip leader')
    c.ok(p.evaluate('leads().map(function (p) { return p.n; }).join()') == 'Sam,Lee' and T['music']['app'] == 'spotify', 'the second trip leader and the music app came through')
    mon = [d for d in T['days'] if d['d'] == '2027-07-12'][0]; c.ok(any(x['tt'] == 'Rent a pontoon boat' and x['at'] == '10:00 AM' for x in mon['items']), 'the pontoon boat is on Monday at 10')
    wed = [d for d in T['days'] if d['d'] == '2027-07-14'][0]; c.ok(any(x['tt'] == 'Fireworks on the beach' and x['at'] == '9:00 PM' for x in wed['items']), 'the fireworks are on Wednesday at 9 PM (%s)' % [(x['at'], x['tt']) for x in wed['items']])
    c.ok(p.is_visible('#ribbon') and 'first draft' in p.inner_text('#ribbon'), 'the ribbon says it is a first draft')
    c.ok(p.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--deep").trim()') == '#2f4a3c', 'the lake colours are on')
    for t in ('plan', 'eat', 'fun', 'info'):
        p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(250); snap('draft-' + t)
    # the leader changes an idea into a real stop; it is kept across a reload
    p.click('nav.tabs button[data-tab="plan"]'); p.click('[data-act="plday"][data-d="2027-07-13"]'); p.wait_for_timeout(200)
    idea = p.query_selector('.pl-row:has(.tg.idea) .pl-h'); c.ok(idea is not None, 'Tuesday has an idea to fill in')
    if idea:
        idea.click(); p.wait_for_timeout(200); c.ok('Not picked yet' in p.inner_text('#p-plan'), 'the leader is told the idea is not picked yet'); snap('draft-idea')
        p.click('[data-act="pledit"]:visible'); p.fill('#pe-tt', 'Hike to Eagle Rock'); p.fill('#pe-map', 'Eagle Rock Trailhead'); p.click('[data-act="plsave"]'); p.wait_for_timeout(300)
        c.ok('Hike to Eagle Rock' in p.inner_text('#p-plan') and p.query_selector('.pl-row:has-text("Hike to Eagle Rock") .tg.idea') is None, 'the changed stop shows, and is no longer an idea')
        p.reload(); p.wait_for_selector('#main:not([hidden])'); p.wait_for_timeout(400)
        c.ok('Hike to Eagle Rock' in p.evaluate('JSON.stringify(T)'), 'the change is still there after closing and opening')
    # text the draft: the link rebuilds the same trip on another phone
    p.click('nav.tabs button[data-tab="today"]'); p.click('[data-act="sharedraft"]'); p.wait_for_timeout(250); snap('draft-share')
    link = p.get_attribute('[data-act="copy"]', 'data-x'); c.ok('/tripapp/start/#a=' in link and len(link) < 4000, 'the share link points at the questions page and is short enough to text (%d characters)' % len(link))
    q = a.other_phone(); q.goto(link); q.wait_for_selector('#sent-open'); c.ok('Rivera Lake Week' in q.inner_text('#main'), 'the other phone is told whose trip arrived')
    c.ok(q.evaluate('location.hash') == '', 'the answers do not stay in the address bar')
    q.click('#sent-open'); q.wait_for_url(PREVIEW); q.wait_for_selector('#main:not([hidden])'); q.wait_for_timeout(500)
    c.ok(q.evaluate('T.name') == 'Rivera Lake Week' and q.evaluate('T.days.length') == 6, 'and opens the same draft')
    c.ok('Hike to Eagle Rock' not in q.evaluate('JSON.stringify(T)'), 'without the change made by hand on the first phone')
    # coming back to the questions: the answers are still there and the draft opens as it was
    p.goto(a.base + '/tripapp/start/'); p.wait_for_selector('#main h1'); c.ok('draft in progress' in p.inner_text('#main') and p.inner_text('#next') == 'Keep going', 'coming back, the page offers the draft in progress'); snap('back')
    p.click('[data-open]'); p.wait_for_url(PREVIEW); p.wait_for_selector('#main:not([hidden])'); c.ok('Hike to Eagle Rock' in p.evaluate('JSON.stringify(T)'), 'opening it again keeps the change made by hand')
    c.ok(a.errors == [] and a.failed == [], 'no script errors or missing files (%s %s)' % (a.errors, a.failed))
    c.ok(p.evaluate('ERRS.n') == 0, 'nothing was caught while drawing')
ims = [Image.open(f).convert('RGB').resize((390, 844)) for f in shots]
for i in range(0, len(ims), 8):
    sheet = Image.new('RGB', (4 * 400 - 10, 2 * 854 - 10), (255, 255, 255))
    for j, im in enumerate(ims[i:i + 8]): sheet.paste(im, ((j % 4) * 400, (j // 4) * 854))
    sheet.save(os.path.join(OUT, 'start-sheet-%d.jpg' % (i // 8 + 1)), quality=82)
c.done()
