"""T06. Every sync uploads the phone's WHOLE copy and downloads the whole copy back. How big does that get, what does
it cost per poll, and what happens at the Worker's 400,000-character body limit? Real worker.js; real app for the last part."""
import asyncio, json, random, time
from playwright.async_api import async_playwright
from harness import *
random.seed(7)
PEOPLE = ['Nate', 'Courtenay', 'Will', 'Abby', 'Charlie', 'Vivi', 'Amy', 'Grandma', 'Uncle Dave']
def uid(): return ''.join(random.choice('abcdefghijklmnopqrstuvwxyz0123456789') for _ in range(12))
def words(n): return ' '.join(random.choice(['Kids', 'Winter', 'Waterproof', 'Stainless', 'Insulated', 'Wireless', 'Bluetooth', 'Set', 'Pack', 'Large', 'Blue', 'Gift', 'Deluxe', 'with', 'Case', 'for', 'Women', 'Men', '12-Piece', 'Rechargeable']) for _ in range(n))
def build(items_each, rounds, days, T):
    st = {}
    for who in PEOPLE:
        for i in range(items_each):
            k = uid(); name = words(16)[:140]   # Amazon titles routinely fill the 140 characters
            st['w:' + k] = [{'o': who, 'n': name, 'u': 'https://www.amazon.com/dp/B0' + uid()[:8].upper(), 'i': 'https://m.media-amazon.com/images/I/71' + uid() + 'L._AC_SL1500_.jpg', 'x': random.choice(['', '', 'size M', 'any color is fine']), 'p': random.choice([0, 12.99, 24.5, 49, 130]), 'a': who}, T - random.randint(0, 2000000000)]
            if random.random() < 0.6: st['c:' + k] = [{'b': random.choice(PEOPLE)}, T - random.randint(0, 1000000000)]
    g = uid(); st['bd:game'] = [{'id': g}, T]
    for r in range(rounds):
        rid = uid(); st['bd:%s:x' % rid] = [{'i': r % 36, 'h': random.choice(PEOPLE), 'g': g, 'done': True}, T - r]
        for who in PEOPLE[1:]:
            st['bd:%s:f:%s' % (rid, who)] = [words(22)[:300], T - r]; st['bd:%s:v:%s' % (rid, who)] = [random.choice(['real'] + PEOPLE), T - r]
    for who in PEOPLE:
        for dday in range(days): st['tr:%s:202612%02d' % (who, dday + 1)] = [{'k': random.randint(0, 15), 'x': random.randint(300, 700), 'y': random.randint(200, 800)}, T - dday]
        for other in PEOPLE:
            if other != who: st['sb:%s|%s' % (who, other)] = [{'n': random.randint(1, 40)}, T]
        st['sbs:' + who] = [{o: random.randint(1, 40) for o in PEOPLE if o != who}, T]
        for pre in ('s:triv:', 's:ff:'): st[pre + who] = [{'b': 7, 'n': 3, 'l': 5}, T]
        st['s:pk:' + who] = [{'b': 31}, T]; st['s:nn:' + who] = [{'b': 93, 'v': 1, 'r': 4}, T]
        for kind in 'ms': st['rk:%s:%s' % (kind, who)] = [{'r': [words(4) for _ in range(10)]}, T]
    return st
async def main():
    site = Site(); w = RealWorker()
    try:
        T = now_ms()
        print('%-58s %6s %9s %9s %8s' % ('what the family has made', 'keys', 'upload', 'download', 'ms in worker (Node, this machine)'))
        for label, (items, rounds, days) in [('first week: 5 gifts each, 3 Balderdash rounds, 5 tree days', (5, 3, 5)), ('mid December: 15 each, 12 rounds, 14 days', (15, 12, 14)), ('Christmas Eve: 25 each, 30 rounds, 24 days', (25, 30, 24)), ('heavy: 40 each, 60 rounds, 24 days', (40, 60, 24)), ('heavier: 50 each, 80 rounds, 24 days', (50, 80, 24)), ('too much: 60 each, 100 rounds, 24 days', (60, 100, 24))]:
            w.reset(); st = build(items, rounds, days, T)
            body = json.dumps({'code': 'test code', 'state': st}, separators=(',', ':'), ensure_ascii=False).encode()
            s1 = w.call('/sync', body)                      # first save
            ms = []
            for _ in range(5):
                t0 = time.perf_counter(); s, out, _ct = w.call('/sync', body); ms.append((time.perf_counter() - t0) * 1000)   # an idle poll: nothing changed
            inner = sorted(x['ms'] for x in w.stats()['log'][-5:])[2]
            if items == 25: xmas = len(body)
            print('%-58s %6d %8.0fK %8.0fK %8.1f   status %d%s' % (label, len(st), len(body) / 1000, len(out) / 1000, inner, s, '  <- every sync now refused' if s != 200 else ''))
        print('per phone with the Christmas Eve copy: a normal poll every 40 s moves ~%.1f MB/hour; with a snowball fight on (6 s) ~%.0f MB/hour; with Balderdash open (2.5 s) ~%.0f MB/hour (uncompressed JSON, both directions)' % tuple(2 * xmas / 1e6 * 3600 / iv for iv in (40, 6, 2.5)))
        # what a phone does once the copy is over the limit
        w.reset(); big = build(60, 100, 24, T)
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Amy', extra=LIT, local=big) as a:
                await a.evaluate("new Promise(r => syncNow(r))")
                await a.evaluate("put('w:new000000001', {o:'Amy', n:'One more thing', u:'', i:'', x:'', p:0, a:'Amy'}, true)"); await a.wait_for_timeout(800)
                print('phone holding a %.0fK copy: S.err=%r, header %r, status %r; new item on the server: %s' % (len(json.dumps(big)) / 1000, await a.evaluate("S.err"), await a.evaluate("document.getElementById('whobtn').textContent"), await a.evaluate("(famSheet(), document.getElementById('fam-st').textContent)"), 'w:new000000001' in w.state()))
                print('localStorage mh.sync on that phone: %.0fK characters' % (await a.evaluate("localStorage.getItem('mh.sync').length") / 1000))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
