"""T27. Charlie's and Vivi's own Home (v27): who gets it, what is on it, and the read-aloud recordings
(every recorded line has its file, the words on the page match the recording, a tap plays and a second tap stops,
a line whose words changed or a missing file falls back to the phone's own voice).
Prints one line per check and RESULT: ok, or RESULT: n failed."""
import asyncio, json, os, re
from playwright.async_api import async_playwright
from harness import *

FAILS = []
def check(name, ok, detail=''):
    print('%s  %s%s' % ('ok  ' if ok else 'FAIL', name, (' | ' + str(detail)) if detail != '' else ''))
    if not ok: FAILS.append(name)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SPEAK = """window.__said = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: function () { return [{ lang: 'en-US', name: 'A' }, { lang: 'en-GB', name: 'B' }]; }, cancel: function () {},
  speak: function (u) { window.__said.push([u.text, u.voice && u.voice.name, u.lang]); setTimeout(function () { if (u.onend) u.onend(); }, 150); } } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };"""

async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with phone(p, site, who='Vivi', browser=b) as pg:
                ev = pg.evaluate
                await pg.wait_for_timeout(1200)
                ids = await ev("Object.keys(KID_SAY)")
                files = sorted(f[:-4] for f in os.listdir(os.path.join(ROOT, 'audio', 'k')) if f.endswith('.mp3'))
                check('54 recorded lines, and exactly one file for each', len(ids) == 54 and sorted(ids) == files, [x for x in set(ids) ^ set(files)])
                check('no recording is empty or huge', all(4000 < os.path.getsize(os.path.join(ROOT, 'audio', 'k', f + '.mp3')) < 120000 for f in files))
                check('Vivi gets her own Home; the grown-ups\' schedule and music are hidden', await ev("document.getElementById('p-home').classList.contains('kidz') && document.querySelector('#kidhome h2').textContent === 'Vivi’s Christmas' && Array.prototype.every.call(document.querySelectorAll('#p-home .uponly'), function (e) { return e.offsetParent === null; })"))
                n = await ev("xmasInfo().sleeps")
                check('the count of sleeps is on it and matches the header', await ev("document.querySelector('#kidhome .kz-ct b').textContent") == str(n), n)
                check('every coming event is there in Vivi\'s words', await ev("document.querySelectorAll('#kidhome .kz-ev [data-say^=\"e-\"]').length === EVENTS.filter(function (e) { return daysUntil(e.d) >= 0; }).length && document.querySelector('#kidhome [data-say=\"e-skate-v\"]').getAttribute('data-sayt') === KID_EV.skate.v"))
                onpage = await ev("Array.prototype.map.call(document.querySelectorAll('#kidhome [data-say]'), function (x) { return [x.getAttribute('data-say'), !!kzClip(x.getAttribute('data-say'), x.getAttribute('data-sayt'))]; })")
                check('every Read it to me on the page has a recording that matches its words', len(onpage) >= 7 and all(x[1] for x in onpage), onpage)
                check('the page fetched those recordings ahead of the first tap', await ev("Array.prototype.every.call(document.querySelectorAll('#kidhome [data-say]'), function (x) { var u = KZ.urls[x.getAttribute('data-say')]; return !!u && u !== 'wait'; })"))
                check('every button is at least 44 points and named', await ev("Array.prototype.every.call(document.querySelectorAll('#kidhome button'), function (x) { var r = x.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && (x.textContent.trim() || x.getAttribute('aria-label')); })"))
                await ev("document.querySelector('#kidhome .kz-hi [data-say]').click()"); await pg.wait_for_timeout(500)
                check('a tap plays the recording and marks the button', await ev("KZ.cur === 's%d' && !KZ.au.paused && KZ.au.currentTime > 0 && document.querySelector('#kidhome .kz-hi [data-say]').classList.contains('kz-on') && document.querySelector('#kidhome .kz-hi [data-say]').getAttribute('aria-pressed') === 'true'" % n))
                await ev("document.querySelector('#kidhome .kz-hi [data-say]').click()"); await pg.wait_for_timeout(150)
                check('a second tap stops it', await ev("KZ.cur === '' && KZ.au.paused && !document.querySelector('#kidhome .kz-on')"))
                await ev("document.querySelector('#kidhome [data-say=\"e-skate-v\"]').click()"); await pg.wait_for_timeout(300)
                await ev("document.querySelector('#kidhome [data-say=\"tree\"]').click()"); await pg.wait_for_timeout(300)
                check('starting another line stops the first', await ev("KZ.cur === 'tree' && document.querySelectorAll('#kidhome .kz-on').length === 1"))
                await ev("showTab('games')"); await pg.wait_for_timeout(150)
                check('leaving Home stops the reading', await ev("KZ.cur === '' && KZ.au.paused"))
                await ev("showTab('home')"); await pg.wait_for_timeout(200)
                q0 = await ev("document.querySelector('.kz-q').textContent")
                check('the joke hides its answer until asked', not await ev("!!document.querySelector('.kz-a')"))
                await ev("document.querySelector('[data-act=kzans]').click()")
                check('Tell me! shows the answer', await ev("!!document.querySelector('.kz-a') && !document.querySelector('[data-act=kzans]')"))
                await ev("document.querySelector('[data-act=kznext]').click()")
                check('Another one brings a different joke, closed', await ev("document.querySelector('.kz-q').textContent") != q0 and not await ev("!!document.querySelector('.kz-a')"))
                await pg.wait_for_timeout(900)
                await ev("document.querySelector('#kidhome .kz-jk [data-say]').click()"); await pg.wait_for_timeout(7500)
                check('reading a joke aloud ends with the answer on the page', await ev("KZ.cur === '' && !!document.querySelector('.kz-a')"))
                jokes = await ev("KID_JOKES.map(function (j) { return j[0] + ' ' + j[1]; }).join(' ')")
                check('no joke on the kids\' page doubts Santa', not re.search(r"believe|isn.t real|not real", jokes, re.I))
                check('a kid still has five tabs (Notes since v39) and no Lists', await ev("Array.prototype.filter.call(document.querySelectorAll('nav.tabs button'), function (x) { return x.offsetParent !== null; }).length") == 5)
                check('no script errors', not [e for e in pg.errs if 'Failed to load' not in e], pg.errs[:3])
            async with phone(p, site, who='Charlie', browser=b) as pg:
                ev = pg.evaluate
                await pg.wait_for_timeout(800)
                check('Charlie gets his own page in his own words', await ev("document.querySelector('#kidhome h2').textContent === 'Charlie’s Christmas' && document.querySelector('#kidhome [data-say=\"e-fondue-c\"]').getAttribute('data-sayt') === KID_EV.fondue.c && !document.querySelector('#kidhome .kz-v')"))
                # a line whose words have changed since it was recorded, and a recording that will not load
                await pg.add_script_tag(content=SPEAK)
                await ev("kzSay('e-skate-c', 'Ice skating is cancelled. We are sledding.')"); await pg.wait_for_timeout(400)
                said = await ev("window.__said")
                check('changed words are read by the phone\'s own voice, a British one where it has one', len(said) == 1 and said[0][0].startswith('Ice skating is cancelled') and said[0][1] == 'B', said)
                await pg.route('**/audio/k/s3.mp3*', lambda r: r.abort())
                await ev("delete KZ.urls.s3; kzSay('s3', kidSleepLine(3))"); await pg.wait_for_timeout(900)
                said = await ev("window.__said")
                check('a recording that will not load falls back to that voice too', len(said) == 2 and 'three sleeps' in said[1][0], said)
                check('and the button is released afterwards', await ev("KZ.cur === ''"))
            async with phone(p, site, who='Nate', browser=b) as pg:
                ev = pg.evaluate
                await pg.wait_for_timeout(600)
                check('a grown-up keeps the regular Home: schedule and music, no kids\' page', await ev("!document.getElementById('p-home').classList.contains('kidz') && document.getElementById('kidhome').innerHTML === '' && document.getElementById('sched').offsetParent !== null && document.querySelectorAll('#sched li').length === EVENTS.length"))
                check('and fetched no recordings', await ev("Object.keys(KZ.urls).length") == 0)
            async with phone(p, site, connected=False, browser=b) as pg:
                await pg.wait_for_timeout(400)
                check('a phone that is not connected keeps the regular Home', await pg.evaluate("document.getElementById('kidhome').innerHTML === '' && document.getElementById('sched').offsetParent !== null"))
            await b.close()
    finally: site.stop()
    print('RESULT: ' + ('ok' if not FAILS else '%d failed: %s' % (len(FAILS), '; '.join(FAILS))))
asyncio.run(main())
