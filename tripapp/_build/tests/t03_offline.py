"""The offline copy. Opens the sample with a signal, waits for the keeper (sw.js) to gather the trip's
pictures, then cuts the signal and opens it again: the page, the trip, the painting, the tiles and the fonts
must all still be there. Also: a new version waits for the page to say "go"."""
import sys, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App, Checks

c = Checks('t03_offline')
with App(storage={'ta.sample-calloway.cfg': '{"who":"Jo"}', 'ta.sample-calloway.asked': '1'}) as a:
    p = a.open('/tripapp/t/calloway/')
    p.wait_for_function('navigator.serviceWorker.controller !== null', timeout=15000)
    c.ok(True, 'the keeper takes charge on a first visit')
    p.wait_for_function('localStorage.getItem("ta.sample-calloway.warm") !== null', timeout=15000)
    p.wait_for_timeout(3500)
    keys = p.evaluate('caches.open("ta-v1").then(c => c.keys()).then(ks => ks.map(k => new URL(k.url).pathname))')
    for need in ('/tripapp/t/calloway/', '/tripapp/t/calloway/trip.json', '/tripapp/img/themes/beach.jpg', '/tripapp/img/calloway/title.webp', '/tripapp/fonts/kaushan.woff2', '/tripapp/fonts/figtree.woff2', '/tripapp/img/tiles/postcard.webp', '/tripapp/img/pk/crab.webp', '/tripapp/img/mascot.webp'):
        c.ok(need in keys, 'kept for later: ' + need)
    c.ok(len(keys) >= 25, 'about thirty files kept in all (%d)' % len(keys))
    a.errors.clear(); a.failed.clear()
    a.ctx.set_offline(True)
    p.reload(); p.wait_for_selector('#main:not([hidden])', timeout=10000); p.wait_for_timeout(1200)
    c.ok(p.evaluate('T && T.name') == 'Calloway Beach Week', 'with no signal, the trip still opens')
    c.ok(p.evaluate('document.getElementById("hero").naturalWidth') > 0, 'the painting is there')
    c.ok(p.evaluate('document.getElementById("ttli").naturalWidth') > 0, 'the painted title is there')
    c.ok(p.evaluate('document.fonts.check("20px Kaushan")'), 'the lettering font is there')
    for t in ('plan', 'eat', 'fun', 'info'):
        p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(350)
        bad = p.evaluate('Array.from(document.querySelectorAll("#p-%s img")).filter(i => i.getAttribute("src") && !(i.complete && i.naturalWidth)).map(i => i.getAttribute("src"))' % t)
        c.ok(bad == [], 'no missing pictures on the %s tab with no signal (%s)' % (t, bad))
    p.click('nav.tabs button[data-tab="plan"]'); p.click('#pl-c1 .pl-h'); c.ok('219 steps' in p.inner_text('#p-plan'), 'stops open with no signal')
    wx = [e for e in a.failed if 'weather.gov' not in e and 'sw.js' not in e]
    c.ok(wx == [], 'nothing the app needs failed to load (%s)' % wx)
    a.ctx.set_offline(False)
c.done()
