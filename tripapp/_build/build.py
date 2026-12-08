#!/usr/bin/env python3
"""Builds the trip app from _build/src into the pages GitHub Pages serves.

    python3 tripapp/_build/build.py           build everything
    python3 tripapp/_build/build.py --check   say whether what is built matches the source (changes nothing)

What it writes (never edit these by hand):
  t/<id>/                 one folder per sample trip in _build/trips/<id>.json:
                          index.html (the app, told it is a sample), trip.json, sw.js, manifest.webmanifest, icons
  t/preview/              the same app, told to show the draft a trip leader just made on this phone (start/)
  app/shell.html, sw.js   the app with its "where does the trip come from" line left open; the service
                          (worker.js) fills that in for a live trip
  start/index.html        the trip leader's questions
  index.html              the front page
  privacy/index.html      the privacy page, for both names

One Holiday (a family's gathering is a kind of trip) is the same app in a host's words:
  app/holiday.html        the app with holiday.js, holplay.js, deck.js, holdata.js and holplay.css added and its words changed by HOL_WORDS below
  t/gather/               a gathering's first draft;  a sample whose kind is "gather" is built from the same page
  gather/index.html       the host's questions (start.html with gbuild.js)
  holiday/index.html      One Holiday's front page

The version: BUILD in src/core.js is the one number. This script stamps it into every sw.js, so the two
can never disagree. Bump it whenever anything under src/ or img/ changes, or phones keep the old files.
"""
import json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
SRC = os.path.join(HERE, 'src')
APP_JS = ['themes.js', 'core.js', 'sync.js', 'album.js', 'today.js', 'plan.js', 'eat.js', 'fun.js', 'music.js', 'lists.js', 'info.js', 'live.js', 'main.js']
BRAND = 'One Suitcase'        # the name, in one place (chosen Dec 5, 2026; trademark office and county checked: see claude/tripapp.md in the project)
CHECK = '--check' in sys.argv
changed = []


def read(*p):
    with open(os.path.join(*p), encoding='utf-8') as f:
        return f.read()


def write(rel, text, binary=False):
    path = os.path.join(ROOT, rel)
    data = text if binary else text.encode('utf-8')
    old = None
    if os.path.exists(path):
        with open(path, 'rb') as f:
            old = f.read()
    if old == data:
        return
    changed.append(rel)
    if CHECK:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(data)


def copy(src_rel, dst_rel):
    with open(os.path.join(ROOT, src_rel), 'rb') as f:
        write(dst_rel, f.read(), binary=True)


def no_close_tag(js, name):
    if re.search(r'</script', js, re.I):
        sys.exit(name + ' contains "</script": it would end the page early')
    return js


core = read(SRC, 'core.js')
m = re.search(r"var BUILD = '(ta-v\d+)'", core)
if not m:
    sys.exit('BUILD not found in core.js')
BUILD = m.group(1)

css = read(SRC, 'style.css')
js = '\n'.join(no_close_tag(read(SRC, f), f) for f in APP_JS)

# ---- One Holiday's words. The app says "trip", "trip leader" and "following from home"; a gathering has hosts, people who
# are coming, and people who can't be there. Applied in order to the holiday pages only. Every phrase is at least two words
# (or capitalised), so names in the code ("j.trip", "saveTrip", 'trip') are never touched; tests/t07_holiday.py reads the result.
HBRAND = 'One Holiday'
HOL_WORDS = [
    (r'Trip leaders', 'Hosts'), (r'Trip leader', 'Host'), (r'trip leaders', 'hosts'), (r'trip leader', 'host'),
    (r'Make one for your trip', 'Make one for your family'), (r'You lead this trip: open', 'You’re hosting: open'),
    (r'under Info', 'under your name at the top'), (r'under Fun', 'on the Family tab'), (r'Join the trip', 'Come on in'), (r'Everyone on your trip gets', 'Everyone who’s coming gets'), (r'Everyone on a trip gets', 'Everyone gets'),
    (r'every phone on the trip', 'every phone'), (r'Who’s on the trip', 'Who’s coming'), (r'The kids on this trip', 'The kids who are coming'),
    (r'(?<=[a-z] )people on the trip', 'people who are coming'), (r'Everyone on the trip', 'Everyone who’s coming'), (r'on this trip each have', 'who are coming each have'), (r'person on this trip has', 'person has'),
    (r'On the trip', 'Coming'), (r'off the trip', 'off the list'), (r'is on this trip', 'is'), (r'(?<=[a-z] )on the trip\b(?! playlist)', 'who are coming'),
    (r'family and friends following from home', 'everyone who can’t be there'), (r'everyone following from home', 'everyone who can’t be there'), (r'family following from home', 'family who can’t be there'), (r'People following from home', 'People who can’t be there'), (r'people following from home', 'people who can’t be there'),
    (r'Following from home', 'Can’t be there'), (r'You’re following from home', 'You can’t be there this year'), (r'following from home', 'can’t be there'),
    (r' · at home', ' · far away'), (r'cheering from home', 'cheering from far away'), (r'With everyone at home', 'The whole family'), (r'family at home can follow along', 'family who can’t come can follow along'), (r'for family at home', 'for family who can’t come'),
    (r'Trip Wrapped', 'Christmas, Wrapped'), (r'Trip bingo', 'Christmas bingo'), (r'Trip playlist', 'Family playlist'), (r'trip playlist', 'family playlist'), (r'The trip album', 'The album'), (r'Trip desk', 'Planning desk'), (r'trip desk', 'planning desk'),
    (r'Add the trip to my calendar', 'Add it all to my calendar'), (r'A lot of trips were', 'A lot of these were'), (r'Live trips ', 'Live gatherings '), (r'come with trips in', 'come with places in'), (r'Trips delete themselves', 'Gatherings delete themselves'), (r'Someone sent you a trip', 'Someone sent you a Christmas'), (r'A trip draft', 'A draft'),
    (r'Building your trip app', 'Building your app'), (r'Build your trip app', 'Build your family’s Christmas app'),
    (r'Each kid gets the trip in', 'Each kid gets Christmas in'), (r'What should this trip sound like', 'What should Christmas sound like'), (r'eight weeks after the trip', 'eight weeks after it ends'),
    (r'\b(your|this|the|a|real|live|Your|This|The|A|Opening your|on your) trip\b', r'\1 gathering'),
]
def hol_words(t):
    for a, b in HOL_WORDS:
        t = re.sub(a, b, t)
    return t
hol_js = '\n'.join(no_close_tag(read(SRC, f), f) for f in APP_JS[:-1] + ['holdata.js', 'holiday.js', 'holplay.js', 'deck.js', 'holtabs.js', 'main.js'])
shell = read(SRC, 'shell.html')
for mark in ('/*CSS*/', '/*JS*/', '/*BOOT*/{}/*END*/'):
    if shell.count(mark) != 1:
        sys.exit('shell.html must contain %s exactly once' % mark)
page = shell.replace('/*CSS*/', css).replace('/*JS*/', js)
HOL_NAV = [('today', 'home', 'Home'), ('plan', 'cal', 'Plan'), ('fun', 'trophy', 'Games'), ('board', 'chat', 'Family'), ('lists', 'gift', 'Lists')]      # One Holiday's own tabs (src/holtabs.js)
hol_shell = re.sub(r'(<nav class="tabs"[^>]*>).*?(</nav>)', lambda m: m.group(1) + ''.join('<button data-tab="%s"><svg class="ic" aria-hidden="true"><use href="#i-%s"/></svg><span>%s</span></button>' % t for t in HOL_NAV) + m.group(2), shell, flags=re.S)
hol_shell = hol_shell.replace('<section class="pane" id="p-info"></section>', '<section class="pane" id="p-info"></section>\n  <section class="pane" id="p-board"></section>\n  <section class="pane" id="p-lists"></section>')
if hol_shell.count('<button data-tab=') != 5 or 'id="p-lists"' not in hol_shell:
    sys.exit('the holiday page did not get its tabs')
hol_page = hol_words(hol_shell.replace('/*CSS*/', css + '\n' + read(SRC, 'holplay.css')).replace('/*JS*/', hol_js)).replace('content="#1c4a63"', 'content="#27356f"')

sw = read(SRC, 'sw.js')
if "var VERSION = 'ta-v" not in sw:
    sys.exit('VERSION not found in sw.js')
sw = re.sub(r"var VERSION = 'ta-v\d+'", "var VERSION = '%s'" % BUILD, sw)

themes_js = read(SRC, 'themes.js')
THEME_DEEP = dict(re.findall(r"(\w+):\s*\{ page: '[^']+', deep: '(#[0-9a-fA-F]{6})'", themes_js))


def boot(page_html, boot_obj, title, short):
    h = page_html.replace('/*BOOT*/{}/*END*/', json.dumps(boot_obj, separators=(',', ':')))
    h = h.replace('<title>Trip app</title>', '<title>%s</title>' % title)
    return h.replace('name="apple-mobile-web-app-title" content="Trip"', 'name="apple-mobile-web-app-title" content="%s"' % short)


def manifest(name, short, theme_key):
    deep = THEME_DEEP.get(theme_key, '#1c4a63')
    return json.dumps({
        'name': name, 'short_name': short, 'start_url': './', 'scope': './', 'id': './', 'display': 'standalone',
        'background_color': deep, 'theme_color': deep,
        'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
                  {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
                  {'src': 'icon-512m.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]}, indent=1)


def icons(folder, own):
    """A trip with its own painted icon (img/<id>/icon-*.png) uses it; the rest use the suitcase."""
    for n in ('icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-512m.png'):
        src = os.path.join('img', own, n) if own and os.path.exists(os.path.join(ROOT, 'img', own, n)) else os.path.join('img', 'icon', n)
        copy(src, os.path.join(folder, n))


def esc(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('"', '&quot;')


# ---- sample trips
def li_key(x):
    """The key a list line's checkmark is kept under: the same sum as liKey() in src/lists.js."""
    h, b = 2166136261, x.encode('utf-16-le')
    for i in range(0, len(b), 2):
        h = ((h ^ (b[i] | (b[i + 1] << 8))) * 16777619) & 0xffffffff
    d, out = '0123456789abcdefghijklmnopqrstuvwxyz', ''
    while h:
        out = d[h % 36] + out
        h //= 36
    return 'i' + ('000000' + out)[-7:]


def demo_keys(f, trip, names):
    """A sample's pretend entries name list lines by their place ("ck:pack:3:Jo", "li:jobs#0"); the app keeps them by the
    line's own key, so they are turned into that here and the sample file stays readable."""
    lists = {L['id']: L for L in trip.get('lists', [])}
    out = []
    for e in trip.get('demo', []):
        k = e[0]
        m = re.match(r'^ck:([^:]+):(\d+)(:.+)?$', k)
        if m and m.group(1) in lists:
            items = lists[m.group(1)]['items']
            if int(m.group(2)) >= len(items):
                sys.exit('%s: %s points past the end of its list' % (f, k))
            e = ['ck:%s:%s%s' % (m.group(1), li_key(items[int(m.group(2))]), m.group(3) or '')] + e[1:]
        m = re.match(r'^li:([^:#]+)#(\d+)$', k)
        if m:
            L = lists.get(m.group(1))
            if not L or int(m.group(2)) >= len(L['items']):
                sys.exit('%s: %s is not a line of a list' % (f, k))
            x = L['items'][int(m.group(2))]
            e = ['li:' + li_key(x), dict(e[1], l=L['id'], x=x)] + e[2:]
        if e[0].startswith('li:'):
            v = e[1]
            if v.get('l') not in lists or any(v.get(w) and v[w] not in names for w in ('b', 'to')):
                sys.exit('%s: %s names a list or a person the trip does not have' % (f, k))
        out.append(e)
    trip['demo'] = out


samples = []
trips_dir = os.path.join(HERE, 'trips')
for f in sorted(os.listdir(trips_dir)):
    if not f.endswith('.json'):
        continue
    trip = json.loads(read(trips_dir, f))
    gather = trip.get('kind') == 'gather'
    trip['madeWith'] = HBRAND if gather else BRAND
    tid = f[:-5]
    if trip.get('id') != tid:
        sys.exit('%s: "id" must be %s' % (f, tid))
    if len(trip.get('bingo', [])) not in (0,) and len(trip['bingo']) < 24:
        sys.exit('%s: bingo needs at least 24 squares (or none)' % f)
    names = [p['n'] for p in trip['people']]
    demo_keys(f, trip, names)
    for d in trip['days']:
        for x in d.get('items', []):
            for who in list((x.get('for') or {}).keys()) + list(x.get('who') or []):
                if who not in names:
                    sys.exit('%s: "%s" on %s is not in people' % (f, who, x.get('tt')))
    for s in trip.get('eat', []):
        for who in s.get('crew') or []:
            if who not in names:
                sys.exit('%s: cook "%s" is not in people' % (f, who))
    folder = os.path.join('t', tid)
    short = trip.get('short') or trip['name']
    write(os.path.join(folder, 'index.html'), boot(hol_page if gather else page, {'sample': 1, 'hol': 1} if gather else {'sample': 1}, esc(trip['name']), esc(short)))
    write(os.path.join(folder, 'trip.json'), json.dumps(trip, ensure_ascii=False, separators=(',', ':')))
    write(os.path.join(folder, 'sw.js'), sw)
    write(os.path.join(folder, 'manifest.webmanifest'), manifest(trip['name'], short, (trip.get('theme') or {}).get('key', 'beach')))
    icons(folder, 'holiday' if gather else tid)
    samples.append(tid)

# ---- the draft preview, and the open shell the service fills in
write('t/preview/index.html', boot(page, {'preview': 1}, 'Your trip, first draft', 'My trip'))
write('t/preview/sw.js', sw)
write('t/preview/manifest.webmanifest', manifest('Your trip (first draft)', 'My trip', 'beach'))
icons('t/preview', '')
write('app/shell.html', page)
write('t/gather/index.html', boot(hol_page, {'preview': 1, 'hol': 1}, 'Your gathering, first draft', 'Our holiday'))
write('t/gather/sw.js', sw)
write('t/gather/manifest.webmanifest', manifest('Your gathering (first draft)', 'Our holiday', 'xmas'))
icons('t/gather', 'holiday')
write('app/holiday.html', hol_page)
write('app/sw.js', sw)

# ---- the question page and the front page
for name, out, hol in (('start.html', 'start/index.html', False), ('start.html', 'gather/index.html', True), ('landing.html', 'index.html', False), ('holiday.html', 'holiday/index.html', True), ('privacy.html', 'privacy/index.html', False)):
    h = read(SRC, name)
    h = h.replace('/*THEMES*/', themes_js).replace('/*HOLQ*/', no_close_tag(read(SRC, 'gbuild.js'), 'gbuild.js') if hol else '').replace('/*HOL*/0', '1' if hol else '0')
    for inc in re.findall(r'/\*INC:([\w.\-]+)\*/', h):
        h = h.replace('/*INC:%s*/' % inc, no_close_tag(read(SRC, inc), inc) if inc.endswith('.js') else read(SRC, inc))
    if hol and name == 'start.html':
        h = hol_words(h).replace('--deep:#1c4a63;--accent:#e2623f;--gold:#f0b24a;--tint:#e3f1f0', '--deep:#27356f;--accent:#c4243a;--gold:#e9b94e;--tint:#e9edf8').replace('src="../img/mascot.webp"', 'src="../img/pk/snowman.webp"').replace('../img/icon/icon-192.png', '../img/holiday/icon-192.png')
    write(out, h.replace('/*BUILD*/', BUILD).replace('{{BRAND}}', HBRAND if hol else BRAND))

if CHECK:
    if changed:
        print('NOT up to date. Run build.py. Would change:')
        for c in changed:
            print('  ' + c)
        sys.exit(1)
    print('Up to date (%s).' % BUILD)
else:
    print('%s: built %d sample(s) %s; wrote %d file(s)' % (BUILD, len(samples), samples, len(changed)))
    print('app page: %.0f KB' % (len(page.encode('utf-8')) / 1024))
