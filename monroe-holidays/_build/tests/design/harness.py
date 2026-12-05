"""Design-review harness for the Monroe Holidays app.
Serves the app folder read-only, fakes the sync/album/peek service, seeds localStorage, takes screenshots.
Everything is written under MH_OUT/design (default /tmp/mh-tests/design), never into the repo."""
import asyncio, json, sys, os, socket, subprocess, time
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get('MH_ROOT', os.path.abspath(os.path.join(HERE, '..', '..', '..')))
DOUT = os.environ.get('MH_OUT', '/tmp/mh-tests') + '/design'
OUT = DOUT + '/shots'
os.makedirs(OUT, exist_ok=True)
NOW = int(time.time() * 1000)

VPS = {
    'iphone': dict(w=390, h=844, dsf=2, mobile=True, ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'),
    'se': dict(w=375, h=667, dsf=2, mobile=True, ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'),
    'ipadp': dict(w=820, h=1180, dsf=1, mobile=True, ua='Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'),
    'ipadl': dict(w=1180, h=820, dsf=1, mobile=True, ua='Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'),
}


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def start_server():
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.9)
    return srv, 'http://127.0.0.1:%d/index.html' % port


def e(v, dt=0):
    return [v, NOW - 500000 + dt]


def filled_state():
    """A believable family, mid-December: lists, claims, scores, rankings, tree, snowballs, scanner."""
    st = {}
    n = [0]
    def item(owner, name, url='', pic='', note='', price=0, by=None):
        n[0] += 1
        iid = 'it%02d' % n[0]
        st['w:' + iid] = e({'o': owner, 'n': name, 'u': url, 'i': pic, 'x': note, 'p': price, 'a': by or owner}, n[0])
        return iid
    # Nate (this phone)
    item('Nate', 'Klein Tools 93LCLG Self-Leveling Green Cross-Line Laser Level with Red Plumb Spot', 'https://www.amazon.com/dp/B07VVQ6TRG', 'img/deck/t/lantern.webp', '', 89.97)
    item('Nate', 'YETI Rambler 20 oz Tumbler', 'https://www.rei.com/product/123', 'img/deck/t/cocoa.webp', 'Any color but pink', 35)
    item('Nate', 'Wool socks', '', '', 'Darn Tough, size L', 0)
    item('Nate', 'Fly tying vise', 'https://www.homedepot.com/p/1', '', '', 124.5, by='Courtenay')
    # Courtenay
    c1 = item('Courtenay', 'Le Creuset Signature Enameled Cast Iron Round Dutch Oven, 5.5 qt, Cerise', 'https://www.amazon.com/dp/B00VA5HDWM', 'img/deck/t/doughbowl.webp', 'The red one', 419.95)
    c2 = item('Courtenay', 'Barefoot Dreams CozyChic throw', 'https://www.target.com/p/2', 'img/deck/t/blanket.webp', '', 147)
    c3 = item('Courtenay', 'Brass candlesticks, set of 3', 'https://www.etsy.com/listing/3', 'img/deck/t/candlesticks.webp', 'Any height', 48)
    c4 = item('Courtenay', 'Slippers', '', '', 'Size 8, the fuzzy kind', 0, by='Nate')
    c5 = item('Courtenay', 'Snow globe', 'https://www.walmart.com/ip/5', 'img/deck/t/snowglobe.webp', '', 24.99)
    st['c:' + c1] = e({'b': 'Nate'}, 50)
    st['c:' + c3] = e({'b': 'Amy'}, 51)
    # Vivi
    v1 = item('Vivi', 'LEGO Friends Heartlake City Community Kitchen 41747 Building Toy Set for Kids Ages 8+ with 3 Mini-Dolls', 'https://www.amazon.com/dp/B0BBS1BNNY', 'img/deck/t/gingerbread.webp', '', 79.99)
    v2 = item('Vivi', 'Teddy bear', 'https://www.target.com/p/7', 'img/deck/t/teddy.webp', 'A soft one', 19.99)
    v3 = item('Vivi', 'Rocking horse ornament', '', '', '', 0)
    st['c:' + v2] = e({'b': 'Nate'}, 52)
    # Charlie
    item('Charlie', 'Nutcracker ballet tickets', 'https://www.ticketmaster.com/e/9', 'img/deck/t/nutcracker.webp', 'Sat matinee', 60)
    item('Charlie', 'Wooden sled', 'https://www.llbean.com/p/10', 'img/deck/t/sled.webp', '', 149)
    # Grandma, Will
    item('Grandma', 'Poinsettia', '', 'img/deck/t/poinsettia.webp', 'Red', 0)
    item('Will', 'Marquee star light', 'https://www.amazon.com/dp/B08XYZ1234', 'img/deck/t/star.webp', '', 42)
    # scores
    for nm, b in (('Amy', 9), ('Nate', 8), ('Will', 7), ('Courtenay', 7), ('Charlie', 6), ('Grandma', 5)):
        st['s:triv:' + nm] = e({'b': b, 'n': 2, 'l': b})
    for nm, b in (('Charlie', 11), ('Abby', 9), ('Nate', 7), ('Uncle Dave', 4)):
        st['s:ff:' + nm] = e({'b': b, 'n': 1, 'l': b})
    st['s:pk:Charlie'] = e({'b': 7}); st['s:pk:Vivi'] = e({'b': 4}); st['s:pk:Nate'] = e({'b': 2})
    # snowballs
    st['sb:Vivi|Nate'] = e({'n': 2}); st['sbs:Nate'] = e({'Vivi': 2})
    st['sb:Charlie|Vivi'] = e({'n': 4}); st['sb:Nate|Charlie'] = e({'n': 1}); st['sb:Amy|Will'] = e({'n': 3})
    # scanner
    st['s:nn:Vivi'] = e({'b': 100, 'v': 2, 'r': 1}); st['s:nn:Will'] = e({'b': 58, 'v': 0, 'r': 2}); st['s:nn:Grandma'] = e({'b': 93, 'v': 1, 'r': 3}); st['s:nn:Amy'] = e({'b': 88, 'v': 1, 'r': 5})
    # tree
    pts = [(480, 300), (420, 420), (560, 450), (350, 560), (620, 600), (500, 650), (300, 700), (700, 720), (450, 760), (560, 330), (640, 500), (400, 640)]
    who = ['Vivi', 'Charlie', 'Courtenay', 'Amy', 'Will', 'Abby', 'Grandma', 'Uncle Dave', 'Vivi', 'Charlie', 'Amy', 'Courtenay']
    for i, (x, y) in enumerate(pts):
        st['tr:%s:202612%02d' % (who[i], 1 + i % 4)] = e({'k': (i * 5) % 16, 'x': x, 'y': y}, i)
    # rankings
    st['rk:m:Nate'] = e({'r': ['Elf', "National Lampoon's Christmas Vacation", 'Home Alone', 'A Christmas Story', 'Die Hard', "It's a Wonderful Life"]})
    st['rk:m:Amy'] = e({'r': ['Love Actually', 'Elf', 'The Holiday', 'Home Alone', 'Klaus']})
    st['rk:m:Charlie'] = e({'r': ['Elf', 'The Polar Express', 'Home Alone', 'Frosty the Snowman']})
    st['rk:s:Nate'] = e({'r': ['White Christmas', 'The Christmas Song', 'Linus and Lucy']})
    st['rk:s:Courtenay'] = e({'r': ['O Holy Night', 'White Christmas', 'Sleigh Ride', 'Carol of the Bells']})
    return st


ALBUM = []
PHOTO_FILES = ['img/deck/bg-white.jpg', 'img/fun/room.jpg', 'img/deck/bg-stone.jpg', 'img/hero-lit.jpg', 'img/fun/scanner.jpg', 'img/hero-off.jpg', 'img/fun/room-s.jpg']


def album_items(k=11):
    out = []
    people = ['Courtenay', 'Amy', 'Nate', 'Abby', 'Will', 'Courtenay', 'Vivi', 'Amy', 'Nate', 'Grandma', 'Courtenay', 'Will', 'Amy']
    for i in range(k):
        out.append({'id': 'ph%02d' % i, 'by': people[i % len(people)], 't': NOW - (i // 4) * 86400000 - i * 600000, 'w': 1600, 'h': 1062})
    return out


class Session:
    def __init__(self, pw, browser, url, vp='iphone'):
        self.pw, self.b, self.url, self.vpn = pw, browser, url, vp
        self.v = VPS[vp]
        self.errs = []
        self.server = {}
        self.album = []
        self.sync_status = 200
        self.peek = {'t': 'Klein Tools 93LCLG Self-Leveling Green Cross-Line Laser Level', 'i': 'img/deck/t/lantern.webp', 'p': 89.97}
        os.makedirs(os.path.join(OUT, vp), exist_ok=True)

    async def open(self):
        v = self.v
        self.ctx = await self.b.new_context(viewport={'width': v['w'], 'height': v['h']}, device_scale_factor=v['dsf'], is_mobile=v['mobile'],
                                            has_touch=True, service_workers='block', user_agent=v['ua'])
        async def handle_sync(route):
            if self.sync_status != 200:
                await route.fulfill(status=self.sync_status, content_type='application/json', body='{"error":"x"}'); return
            try: body = json.loads(route.request.post_data or '{}')
            except Exception: body = {}
            for k, val in (body.get('state') or {}).items():
                if k not in self.server or val[1] > self.server[k][1]: self.server[k] = val
            await route.fulfill(status=200, content_type='application/json', body=json.dumps({'state': self.server, 'now': int(time.time() * 1000)}))
        async def handle_album(route):
            u = route.request.url
            if u.endswith('/album/list'):
                await route.fulfill(status=200, content_type='application/json', body=json.dumps({'items': self.album, 'max': 600}))
            elif u.endswith('/album/get'):
                try: body = json.loads(route.request.post_data or '{}')
                except Exception: body = {}
                idx = int(''.join(ch for ch in body.get('id', '0') if ch.isdigit()) or 0)
                f = os.path.join(ROOT, PHOTO_FILES[idx % len(PHOTO_FILES)])
                await route.fulfill(status=200, content_type='image/jpeg', body=open(f, 'rb').read())
            else:
                await route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
        async def handle_peek(route):
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(self.peek))
        await self.ctx.route('**/sync', handle_sync)
        await self.ctx.route('**/album/**', handle_album)
        await self.ctx.route('**/peek', handle_peek)
        self.page = await self.ctx.new_page()
        self.page.on('pageerror', lambda er: self.errs.append('PAGEERROR ' + str(er)))
        self.page.on('console', lambda m: self.errs.append('CONSOLE ' + m.text) if m.type == 'error' else None)
        return self

    async def seed(self, connected=True, state=None, who='Nate', extra=None, album=None, install_card=False, cottage_on=True, wait=1500):
        p = self.page
        await p.goto(self.url)
        ls = {}
        self.server.clear()
        self.album = album or []
        if connected:
            self.server.update(state or {})
            ls['mh.cfg'] = json.dumps({'code': 'test code', 'who': who}); ls['mh.sync'] = json.dumps(self.server)
        if not install_card: ls['mh.instx'] = '1'
        ls['mh.pkon'] = '0'
        ls['mh.snd'] = '0'
        if cottage_on:
            ls['mh.cot'] = json.dumps({'win': 1, 'lamp': 1, 'tree': 1, 'chim': 1}); ls['mh.cotdone'] = '1'
        if extra: ls.update(extra)
        await p.evaluate('(ls) => { localStorage.clear(); for (const k in ls) localStorage.setItem(k, ls[k]); }', ls)
        await p.goto(self.url); await p.wait_for_timeout(wait)

    async def shot(self, name, full=False, clip=None):
        path = os.path.join(OUT, self.vpn, name + '.png')
        kw = {'path': path}
        if full: kw['full_page'] = True
        if clip: kw['clip'] = clip
        await self.page.screenshot(**kw)
        return path

    async def ev(self, js):
        return await self.page.evaluate(js)

    async def wait(self, ms):
        await self.page.wait_for_timeout(ms)

    async def close(self):
        await self.ctx.close()


async def run(fn, vps=('iphone',)):
    srv, url = start_server()
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch()
            for vp in vps:
                s = await Session(pw, b, url, vp).open()
                try:
                    await fn(s)
                finally:
                    if s.errs: print(vp, 'errors:', s.errs[:10])
                    await s.close()
            await b.close()
    finally:
        srv.terminate()
