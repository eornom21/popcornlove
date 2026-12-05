"""The sample trip, used the way a family would: several people on one phone each, taps on everything.
Run:  python3 tripapp/_build/tests/t01_sample.py"""
import sys, os, io, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, Checks
from PIL import Image

K = 'ta.sample-calloway.'
def st(who, jump='2027-06-14', m=620):
    s = {K + 'asked': '1', K + 'jump': json.dumps({'d': jump, 'm': m}) if jump else '0'}
    if who: s[K + 'cfg'] = json.dumps({'who': who})
    return s
def tab(p, t): p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(200)
def fold(p, id): p.click('button.sec[data-fold="%s"]' % id); p.wait_for_timeout(250)
def txt(p, sel): return p.inner_text(sel)
c = Checks('t01_sample')

# ---- a first visit: nobody chosen yet
with App() as a:
    p = a.open('/tripapp/t/calloway/'); p.wait_for_selector('.sheet.on', timeout=4000)
    c.ok('Who are you?' in txt(p, '#sheet-c'), 'a first visit asks who you are')
    c.ok(p.evaluate('today()') == '2027-06-14', 'the sample opens in the middle of the trip')
    p.click('[data-act="iam"][data-who="Pop"]'); p.wait_for_timeout(300)
    c.ok(txt(p, '#whobtn').strip() == 'Pop', 'the chip at the top shows the person picked')
    c.ok('Just for Pop' in txt(p, '#p-today') and 'bench in the shade' in txt(p, '#p-today'), 'Pop sees the line written just for him')
    c.ok('Post an update' not in txt(p, '#p-today'), 'only the trip leader can post an update')
    tab(p, 'plan'); p.click('#pl-c1 .pl-h'); p.wait_for_timeout(150)
    c.ok('Just for Pop' in txt(p, '#pl-c1') and '219 steps' in txt(p, '#pl-c1'), 'a tap opens a stop, with his own line in it')
    c.ok(p.query_selector('#pl-c1 [data-act="pledit"]') is None, 'no Change button for someone who is not the leader')
    href = p.get_attribute('#pl-c1 a.btn', 'href'); c.ok(href.startswith('https://maps.apple.com/?daddr=Bodie%20Island%20Lighthouse'), 'Directions opens Apple Maps on an iPhone (%s)' % href[:60])
    c.ok(p.query_selector('#pl-c1 a[href*="uber.com"]') is None, 'no ride button on a house trip unless a stop asks for one')
    tab(p, 'eat'); p.click('[data-act="etday"][data-d="2027-06-15"]'); p.wait_for_timeout(200)
    slot = '.et-slot:has-text("Dinner out")'
    c.ok('My pick' in txt(p, slot) and 'in the lead' in txt(p, slot).lower(), 'his earlier pick shows, and the place with the most votes is marked')
    c.ok('Sam & Omie’s' not in txt(p, slot), 'one place shows for a meal until you ask for more')
    p.click('[data-act="etalt"]'); p.wait_for_timeout(150); c.ok('Sam & Omie’s' in txt(p, slot) and 'Jolly Roger' in txt(p, slot), 'the other places sit behind View alternatives')
    p.click('.et-opt:has-text("Miller") [data-act="etpick"]'); p.wait_for_timeout(200); c.ok(p.evaluate('val("ep:e-tue-d:Pop")') == -1, 'tapping his pick again takes the vote back')
    c.ok('Jolly Roger' in txt(p, slot + ' .et-opt >> nth=0'), 'the lead changes hands and the new favourite moves to the top')
    p.click('.et-opt:has-text("Jolly Roger") [data-act="etpick"]'); p.wait_for_timeout(200); c.ok(p.evaluate('val("ep:e-tue-d:Pop")') == 1 and 'Pop' in txt(p, '.et-opt:has-text("Jolly Roger") .et-votes'), 'tapping Pick this records his vote')
    tab(p, 'fun'); fold(p, 'hunt'); before = p.evaluate('huntScores().Pop || 0')
    p.click('.hu-item:has-text("A dolphin fin") [data-act="hugot"]'); p.wait_for_timeout(200); p.click('[data-act="hujust"]'); p.wait_for_timeout(250)
    c.ok(p.evaluate('huntScores().Pop') == before + 3, 'Got it gives the points (3 for the dolphin)')
    p.click('[data-act="hudare"]'); p.fill('#hs-x', '<b>Jo</b> doing a cartwheel'); p.click('[data-act="hssave"]'); p.wait_for_timeout(250)
    c.ok('<b>Jo</b> doing a cartwheel' in txt(p, '#p-fun') and p.query_selector('#p-fun .hu-item b') is None, 'a new hunt idea shows as typed, never as markup')
    fold(p, 'treats'); p.click('.tr-row:has-text("Saltwater taffy") [data-s="4"]'); p.wait_for_timeout(200)
    c.ok(p.evaluate('val("tr:4:Pop")') == 4 and '4.0 · 1 vote' in txt(p, '#p-fun'), 'a treat score is kept and averaged')
    fold(p, 'bingo'); sq = p.query_selector_all('.bg-grid button'); c.ok(len(sq) == 25 and sq[12].inner_text() == '★', 'a bingo card has 25 squares with a free one in the middle')
    for i in (10, 11, 13, 14): sq = p.query_selector_all('.bg-grid button'); sq[i].click(); p.wait_for_timeout(120)
    c.ok('BINGO' in txt(p, '#p-fun'), 'five in a row is a bingo')
    card_pop = [b.inner_text() for b in p.query_selector_all('.bg-grid button')]
    p.evaluate('window.scrollTo(0,0)'); p.click('#p-fun [data-act="chat"]'); p.wait_for_timeout(250)
    c.ok('Great-Gran Bea · at home'.lower() in txt(p, '#ch-box').lower(), 'the chat marks who is writing from home')
    p.fill('#ch-x', '<img src=x onerror="window.HACKED=1"> hi'); p.press('#ch-x', 'Enter'); p.wait_for_timeout(300)
    c.ok(p.evaluate('window.HACKED') is None and '<img src=x' in txt(p, '#ch-box'), 'chat lines are shown as text, never run')
    p.click('.shx')
    # the trip playlist: anyone adds a song; it waits for a trip leader
    c.ok('6 songs' in txt(p, 'button.sec[data-fold="music"]'), 'the playlist says how many songs it has')
    fold(p, 'music'); c.ok('Under the Boardwalk' in txt(p, '#mu-list') and 'has not linked the playlist yet' in txt(p, '#fb-music'), 'the playlist shows the songs so far, and says the link is not in yet')
    c.ok(p.query_selector('#mu-list [data-act="muin"]') is None, 'only a trip leader can mark a song as added')
    p.fill('#mu-x', 'Three Little Birds, Bob Marley'); p.press('#mu-x', 'Enter'); p.wait_for_timeout(250)
    c.ok('Three Little Birds, Bob Marley' in txt(p, '#mu-list >> .mu-row >> nth=0') and 'waiting for a trip leader' in txt(p, '#mu-list >> .mu-row >> nth=0'), 'a song he adds shows at once, at the top, waiting for a trip leader')
    c.ok(p.evaluate('document.activeElement && document.activeElement.id') == 'mu-x' and p.input_value('#mu-x') == '', 'the box is empty and ready for the next song')
    p.fill('#mu-x', 'three little birds, bob marley'); p.press('#mu-x', 'Enter'); p.wait_for_timeout(200); c.ok(p.evaluate('songs().length') == 7, 'the same song is not added twice')
    href = p.get_attribute('#mu-list .mu-row >> nth=0 >> a.mu-t', 'href'); c.ok(href == 'https://open.spotify.com/search/Three%20Little%20Birds%2C%20Bob%20Marley' and 'Tap a song to hear it on Spotify' in txt(p, '#mu-list'), 'a tap on a song opens a search in the app the leaders picked (%s)' % href)
    c.ok(p.query_selector('#mu-list .mu-row >> nth=0 >> [data-act="mudel"]') is not None and p.query_selector('#mu-list .mu-row:has-text("Baby Shark") [data-act="mudel"]') is None, 'he can take back his own song, not someone else’s')
    tab(p, 'info'); fold(p, 'l-pack'); p.click('#fb-l-pack .ck button >> nth=0'); p.wait_for_timeout(200)
    c.ok(p.evaluate('listDone(listOf("pack"), "Pop").done') == 1 and '1 of 13 done' in txt(p, '#p-info') and p.query_selector('#fb-l-pack .ck button.on') is not None, 'his own packing list checks off (the twelve everyone packs, and one a leader gave him)')
    fold(p, 'house'); c.ok('4471' in txt(p, '#p-info') and 'Change' not in txt(p, '#fb-house'), 'someone on the trip sees the door code but cannot change it')
    tab(p, 'today'); p.click('[data-act="spot"][data-x="Napping"]'); p.wait_for_timeout(200); c.ok('Napping · just now' in txt(p, '#p-today'), 'tapping where you are shows for the group')
    # a peeker leans in; a tap catches it
    p.evaluate('clearTimeout(PK.t); pkShow()'); p.wait_for_selector('#pk.on', timeout=5000); n0 = p.evaluate('+val("pk:Pop") || 0'); p.click('#pk'); p.wait_for_timeout(200)
    c.ok(p.evaluate('val("pk:Pop")') == n0 + 1, 'catching a peeker adds one to his count')
    c.ok(a.errors == [] and a.failed == [], 'no script errors or missing files as Pop (%s %s)' % (a.errors, a.failed)); c.ok(p.evaluate('ERRS.n') == 0, 'nothing caught while drawing as Pop')

# ---- the trip leader
with App(storage=st('Jo')) as a:
    p = a.open('/tripapp/t/calloway/')
    p.click('[data-act="postnews"]'); p.fill('#news-x', 'Dinner moved to 7. Meet on the deck.'); p.click('[data-act="newssave"]'); p.wait_for_timeout(250)
    c.ok('Dinner moved to 7. Meet on the deck.' in txt(p, '#p-today') and 'From Grandma Jo' in txt(p, '#p-today'), 'an update from a leader goes to the top of Today, with her name')
    # the trip playlist, as a leader: approve a song, then link the real playlist
    tab(p, 'fun'); c.ok('3 to add' in txt(p, 'button.sec[data-fold="music"]'), 'a trip leader sees how many songs are waiting for her')
    fold(p, 'music'); row = '#mu-list .mu-row:has-text("Here Comes the Sun")'
    c.ok('Find it' in txt(p, row) and p.get_attribute(row + ' a.btn', 'href').startswith('https://open.spotify.com/search/Here%20Comes%20the%20Sun'), 'a waiting song has Find it, which opens the search in Spotify')
    p.click(row + ' [data-act="muin"]'); p.wait_for_timeout(250); c.ok(p.evaluate('val("sg:song04").in') == 1 and 'on the playlist' in txt(p, row) and p.query_selector(row + ' [data-act="muin"]') is None, 'I added it puts the check on it')
    p.click('#toast button'); p.wait_for_timeout(250); c.ok(p.evaluate('!val("sg:song04").in') and p.query_selector(row + ' [data-act="muin"]') is not None, 'Undo takes the check back off')
    p.click(row + ' [data-act="muin"]'); p.wait_for_timeout(250)
    p.click('#fb-music [data-act="musicset"]'); p.fill('#mu-url', 'https://example.com/playlist/1'); p.click('[data-act="musicsave"]'); c.ok('not a playlist link' in txt(p, '#mu-err'), 'a link that is not from a music app is refused')
    p.fill('#mu-url', 'music.apple.com/us/playlist/beach-week/pl.u-abc123'); p.click('[data-act="musicsave"]'); p.wait_for_timeout(300)
    c.ok(p.evaluate('T.music.app') == 'apple' and p.get_attribute('#fb-music a.btn.pri', 'href') == 'https://music.apple.com/us/playlist/beach-week/pl.u-abc123', 'pasting an Apple Music link switches the app and gives everyone a Play button')
    c.ok('find it on Apple Music' in txt(p, '#mu-list') and 'music.apple.com/us/search?term=' in p.get_attribute('#mu-list .mu-row >> nth=0 >> a.mu-t', 'href'), 'and the song searches follow the app')
    tab(p, 'today'); c.ok('The trip playlist is up on Apple Music' in txt(p, '#p-today'), 'everyone is told the playlist is up')
    rev0 = p.evaluate('T.rev')
    tab(p, 'plan'); p.click('#pl-c3 .pl-h'); p.click('#pl-c3 [data-act="pledit"]'); p.wait_for_timeout(250)
    p.fill('#pe-at', '3:15 PM'); p.fill('#pe-tt', 'Jennette’s Pier <script>'); p.click('[data-act="plsave"]'); p.wait_for_timeout(300)
    c.ok(p.evaluate('findStop("2027-06-14","c3").x.at') == '3:15 PM' and p.evaluate('T.rev') == rev0 + 1, 'the leader changes a stop; the plan gets a new version number')
    c.ok('Jennette’s Pier <script>' in txt(p, '#pl-c3') and p.query_selector('#pl-c3 script') is None, 'a stop name with angle brackets is shown as typed')
    tab(p, 'today'); c.ok('is now at 3:15 PM' in txt(p, '#p-today'), 'everyone is told the stop moved')
    tab(p, 'plan'); p.click('[data-act="pladd"]'); p.fill('#pe-at', '4:30'); p.fill('#pe-tt', 'Mini golf'); p.click('[data-act="plsave"]'); p.wait_for_timeout(300)
    rows = [r.inner_text().split('\n')[0] for r in p.query_selector_all('.pl-row .tm')]
    c.ok('Mini golf' in txt(p, '#p-plan') and rows.index('4:30') > rows.index('3:15 PM') and rows.index('4:30') < rows.index('6:30 PM'), 'a new stop typed as "4:30" sorts into the afternoon (%s)' % rows)
    p.reload(); p.wait_for_selector('#main:not([hidden])'); tab(p, 'plan')
    c.ok('Mini golf' in txt(p, '#p-plan'), 'changes to the plan are still there after closing and opening')
    row = p.query_selector('.pl-row:has-text("Mini golf")'); row.query_selector('.pl-h').click(); p.wait_for_timeout(150); p.click('.pl-row:has-text("Mini golf") [data-act="pledit"]'); p.wait_for_timeout(200)
    p.click('[data-act="pldel"]'); c.ok(p.query_selector('.sheet.on') is not None, 'Remove asks for a second tap'); p.click('[data-act="pldel"]'); p.wait_for_timeout(300)
    c.ok('Mini golf' not in txt(p, '#p-plan'), 'the second tap removes the stop')
    ics = p.evaluate('icsText()'); n_timed = p.evaluate('T.days.reduce(function(n,d){return n+timed(d).length},0)')
    c.ok(ics.count('BEGIN:VEVENT') == n_timed and 'VALARM' not in ics and 'DTSTART:20270612T143000' in ics, 'the calendar file has every timed stop and no alerts (%d)' % n_timed)
    tab(p, 'info'); fold(p, 'house'); p.click('[data-act="homeedit"]'); p.fill('#hx-door', '9090'); p.click('[data-act="homesave"]'); p.wait_for_timeout(250)
    c.ok('9090' in txt(p, '#fb-house'), 'the leader can change the private details')
    fold(p, 'l-pack'); c.ok('Everyone:' in txt(p, '#fb-l-pack') and 'Pop 0/13' in txt(p, '#fb-l-pack') and 'Meg 0/12' in txt(p, '#fb-l-pack'), 'the leader sees how far along everyone’s packing is')
    # the album: a photo goes in, opens, and comes out again
    buf = io.BytesIO(); Image.new('RGB', (2400, 1600), (40, 120, 200)).save(buf, 'JPEG'); tab(p, 'fun'); fold(p, 'album')
    p.set_input_files('#pickphoto', {'name': 'beach.jpg', 'mimeType': 'image/jpeg', 'buffer': buf.getvalue()}); p.wait_for_selector('.al-grid img[src^="blob:"]', timeout=8000)
    c.ok(p.evaluate('ALB.items.length') == 1 and p.evaluate('ALB.items[0].by') == 'Jo', 'a photo lands in the album under her name')
    p.click('[data-act="albview"]'); p.wait_for_selector('#vimg[src^="blob:"]'); c.ok('1 of 1' in txt(p, '#viewer'), 'a tap opens the photo')
    # the small preview shows first and the full photo takes its place a moment later: wait for the big one
    try: p.wait_for_function('document.getElementById("vimg").naturalWidth > 500', timeout=5000)
    except Exception: pass
    w = p.evaluate('document.getElementById("vimg").naturalWidth'); c.ok(w == 1600, 'the kept photo is 1600 px wide (%s)' % w)
    p.click('[data-act="albdel"]'); p.click('[data-act="albdel"]'); p.wait_for_timeout(300); c.ok(p.evaluate('ALB.items.length') == 0, 'two taps on Remove take it out')
    c.ok(a.errors == [] and a.failed == [], 'no script errors or missing files as Jo (%s %s)' % (a.errors, a.failed)); c.ok(p.evaluate('ERRS.n') == 0, 'nothing caught while drawing as Jo')

# ---- a little kid, a big kid, and someone at home
with App(storage=st(None)) as a:
    p = a.open('/tripapp/t/calloway/'); p.click('#whobtn'); p.click('[data-act="iam"][data-who="Theo"]'); p.wait_for_selector('#kidz.on')
    k = txt(p, '#kidz'); c.ok('Theo’s' in k and 'A lighthouse with stripes!' in k and 'official step counter' in k, 'picking a kid opens their own page, with their own line')
    c.ok(len(p.query_selector_all('#kidz [data-act="say"]')) >= 4, 'every card has Read it to me')
    c.ok(p.evaluate('parseFloat(getComputedStyle(document.querySelector(".kz-card")).fontSize)') >= 24, 'an early reader gets big type')
    p.click('[data-act="kidday"][data-d="2027-06-17"]'); p.wait_for_timeout(200); k = txt(p, '#kidz')
    c.ok('Playground time' in k and 'fly like birds' not in k, 'on flying day the little kid sees the playground, not the lesson he is not in')
    p.click('.kz-x'); p.wait_for_timeout(200); c.ok(not p.evaluate('document.documentElement.classList.contains("locked")'), 'closing the kid page gives the app back')
    p.click('#whobtn'); p.click('[data-act="iam"][data-who="Max"]'); p.wait_for_selector('#kidz.on'); p.click('[data-act="kidday"][data-d="2027-06-17"]'); p.wait_for_timeout(200); k = txt(p, '#kidz')
    c.ok('Hang gliding day' in k and 'Be in the car at 8:30' in k and 'Playground' not in k, 'the big kid sees the lesson and his own instructions, not the playground')
    p.click('.kz-x'); p.click('#whobtn'); p.click('[data-act="iam"][data-who="Bea"]'); p.wait_for_timeout(300)
    t = txt(p, '#p-today'); c.ok('Send them a dare' in t and 'Take us home' not in t and 'At the pool' not in t, 'someone at home gets the album, the chat and the hunt, not directions')
    tab(p, 'info'); fold(p, 'house'); t = txt(p, '#p-info'); c.ok('4471' not in t and 'Milepost' not in t and 'Only people on the trip see these' in t, 'someone at home never sees the address or the door code')
    tab(p, 'eat'); c.ok(p.query_selector('[data-act="etpick"]') is None, 'someone at home sees the votes but has no vote')
    tab(p, 'fun'); fold(p, 'hunt'); c.ok(p.query_selector('[data-act="hugot"]') is None and 'Send a dare' in txt(p, '#p-fun'), 'someone at home can send a dare, not claim a find')
    fold(p, 'bingo'); card_bea = [b.inner_text() for b in p.query_selector_all('.bg-grid button')]
    c.ok(card_bea != card_pop and sorted(card_bea) != [], 'two people get bingo cards in different orders')
    c.ok(a.errors == [] and a.failed == [], 'no script errors or missing files as the kids and Bea (%s %s)' % (a.errors, a.failed)); c.ok(p.evaluate('ERRS.n') == 0, 'nothing caught while drawing')

# ---- before, after, and starting fresh
with App() as a:
    p = a.open('/tripapp/t/calloway/'); p.wait_for_selector('.sheet.on', timeout=4000); p.click('[data-act="iam"][data-who="Meg"]'); p.wait_for_timeout(250)
    p.click('[data-act="jump"][data-d=""]'); p.wait_for_timeout(250)
    t = txt(p, '#p-today'); c.ok('sleeps until Beach Week' in t and 'Meg’s list' in t and '0 of 12 packed' in t and 'Open my packing list' in t, 'before the trip: the count of sleeps and her packing')
    p.click('[data-act="jump"][data-d="2027-06-21"]'); p.wait_for_timeout(250); c.ok('That was Beach Week' in txt(p, '#p-today'), 'after the trip: a look back')
    p.click('[data-act="goto"][data-fold="wrapped"]'); p.wait_for_timeout(400); c.ok('Top hunter' in txt(p, '#p-fun'), 'Trip Wrapped names the top hunter')
    tab(p, 'info'); fold(p, 'set'); p.click('[data-act="resetdemo"]'); p.click('[data-act="resetdemo"]'); p.wait_for_selector('.sheet.on', timeout=6000)
    c.ok(p.evaluate('me()') == '' and p.evaluate('today()') == '2027-06-14', 'starting the sample fresh forgets who you were and goes back to day 3')
    c.ok(a.errors == [] and a.failed == [], 'no script errors or missing files before and after (%s %s)' % (a.errors, a.failed))

# ---- every button big enough for a thumb
with App(storage=st('Jo')) as a:
    p = a.open('/tripapp/t/calloway/'); small = []
    for t in ('today', 'plan', 'eat', 'fun', 'info'):
        tab(p, t)
        if t == 'plan': p.click('#pl-c1 .pl-h')
        if t == 'fun': fold(p, 'hunt')
        if t == 'info': fold(p, 'l-pack')
        small += p.evaluate('''Array.from(document.querySelectorAll('#p-%s button, #p-%s a, nav.tabs button, #whobtn')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 43.5 || r.width < 43.5) && !e.closest('.bg-grid') && !e.classList.contains('sm'); }).map(function (e) { var r = e.getBoundingClientRect(); return (e.textContent || '').trim().slice(0, 24) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); })''' % (t, t))
    c.ok(len(small) <= 2, 'buttons are at least 44 points, small chips and bingo squares aside (%s)' % small[:12])
c.done()
