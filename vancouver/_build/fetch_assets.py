# Gathers open map data and candidate photos for the kids' pages of the Vancouver trip app.
# Runs in GitHub Actions (workflow "Vancouver assets") and pushes its output to the branch
# van-assets-tmp, never to main. Map data: OpenStreetMap (ODbL). Photos: Wikimedia Commons.
import json, time, urllib.request, urllib.parse, os, io, math, re, sys
UA = 'family-trip-map/1.0 (https://popcornlove.net/vancouver/)'
OUT = 'vancouver/_assets_tmp'
W, S, E, N = -123.170, 49.262, -123.080, 49.346
os.makedirs(OUT + '/img', exist_ok=True)

def get(url, data=None, tries=3):
    err = None
    for a in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={'User-Agent': UA})
            return urllib.request.urlopen(req, timeout=90).read()
        except Exception as e:
            err = e; time.sleep(4 + a * 6)
    print('FAIL', url[:140], err); return None

def dp(pts, eps):
    if len(pts) < 3: return pts
    def d(p, a, b):
        if a == b: return math.hypot(p[0] - a[0], p[1] - a[1])
        t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)
        t = max(0, min(1, t)); return math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1]))
    st = [(0, len(pts) - 1)]; keep = {0, len(pts) - 1}
    while st:
        i, j = st.pop(); m = 0; k = -1
        for x in range(i + 1, j):
            dd = d(pts[x], pts[i], pts[j])
            if dd > m: m = dd; k = x
        if m > eps and k > 0: keep.add(k); st += [(i, k), (k, j)]
    return [pts[i] for i in sorted(keep)]

def clip(poly, n=N):
    def cl(pts, inside, inter):
        out = []
        for i in range(len(pts)):
            a = pts[i - 1]; b = pts[i]; ia = inside(a); ib = inside(b)
            if ia and ib: out.append(b)
            elif ia and not ib: out.append(inter(a, b))
            elif not ia and ib: out.append(inter(a, b)); out.append(b)
        return out
    ix = lambda x: (lambda a, b: [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])])
    iy = lambda y: (lambda a, b: [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y])
    p = cl(poly, lambda q: q[0] >= W, ix(W))
    if p: p = cl(p, lambda q: q[0] <= E, ix(E))
    if p: p = cl(p, lambda q: q[1] >= S, iy(S))
    if p: p = cl(p, lambda q: q[1] <= n, iy(n))
    return p

def enc(pts):
    o = []
    for x, y in pts: o += [round((x - W) * 1e4), round((y - S) * 1e4)]
    return o

res = {'bbox': [W, S, E, N], 'poly': {}, 'roads': [], 'ferry': [], 'pts': {}}

# ---- water and park outlines (Nominatim)
def nomi(q, poly=False):
    p = {'format': 'jsonv2', 'limit': 1, 'q': q}
    if poly: p.update({'polygon_geojson': 1, 'polygon_threshold': 0.00025})
    r = get('https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode(p)); time.sleep(1.2)
    try: r = json.loads(r)
    except Exception: return None
    return r[0] if r else None

for k, q in {'inlet': 'Burrard Inlet', 'fc': 'False Creek, Vancouver', 'lagoon': 'Lost Lagoon, Vancouver', 'stanley': 'Stanley Park, Vancouver', 'gi': 'Granville Island, Vancouver', 'deadman': "Deadman's Island, Vancouver", 'beaver': 'Beaver Lake, Vancouver'}.items():
    r = nomi(q, True)
    if not r: print('no poly', k); continue
    g = r.get('geojson', {}); rings = []
    if g.get('type') == 'Polygon': rings = g['coordinates']
    elif g.get('type') == 'MultiPolygon': rings = [x for pg in g['coordinates'] for x in pg]
    outr = []
    for ring in rings:
        c = clip([list(x) for x in ring], 49.330)
        if c and len(c) >= 4:
            c = dp(c + [c[0]], 0.00016 if k != 'inlet' else 0.00020)
            if len(c) >= 4: outr.append(enc(c))
    res['poly'][k] = outr
    print('poly', k, r.get('type'), [len(x) // 2 for x in outr])

for k, q in {'loft': '128 West Cordova Street, Vancouver, BC', 'steam': 'Gastown Steam Clock, Vancouver', 'lees': '199 Water Street, Vancouver, BC', 'osf': '53 Water Street, Vancouver, BC', 'nemesis': '302 West Hastings Street, Vancouver, BC', 'market': 'Jack Poole Plaza, Vancouver', 'robsonsq': 'Robson Square, Vancouver', 'dinesty': '1719 Robson Street, Vancouver, BC', 'medina': '780 Richards Street, Vancouver, BC', 'gimarket': '1689 Johnston Street, Vancouver', 'kidsmarket': 'Kids Market, Granville Island', 'totem': 'Totem Poles, Stanley Park, Vancouver', 'aquarium': 'Vancouver Aquarium', 'lionsgate': 'Lions Gate Bridge, Vancouver', 'capilano': 'Capilano Suspension Bridge Park', 'science': 'Science World, Vancouver', 'englishbay': 'English Bay Beach, Vancouver', 'prospect': 'Prospect Point, Stanley Park, Vancouver', 'bcplace': 'BC Place, Vancouver', 'lookout': 'Harbour Centre, Vancouver', 'library': 'Vancouver Public Library Central Library', 'seaplane': 'Vancouver Harbour Flight Centre', 'lighthouse': 'Brockton Point Lighthouse, Vancouver', 'gun': "Nine O'Clock Gun, Vancouver", 'lonsdale': 'Lonsdale Quay, North Vancouver', 'waterfront': 'Waterfront Station, Vancouver', 'canadaplace': 'Canada Place, 999 Canada Place, Vancouver', 'secondbeach': 'Second Beach, Vancouver', 'thirdbeach': 'Third Beach, Vancouver', 'siwash': 'Siwash Rock, Vancouver', 'artgallery': 'Vancouver Art Gallery', 'chinatown': 'Millennium Gate, Vancouver', 'tapbarrel': '1055 Canada Place, Vancouver', 'cleveland': 'Cleveland Dam, North Vancouver', 'grouse': 'Grouse Mountain Skyride'}.items():
    r = nomi(q)
    res['pts'][k] = [round(float(r['lat']), 5), round(float(r['lon']), 5), r.get('display_name', '')[:60]] if r else None

# ---- roads and ferries (Overpass)
OQ = '[out:json][timeout:60];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](%f,%f,%f,%f);way["route"="ferry"](%f,%f,%f,%f););out geom;' % (S, W, N, E, S, W, N, E)
raw = None
for ep in ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']:
    raw = get(ep, data=('data=' + urllib.parse.quote(OQ)).encode(), tries=2)
    if raw and raw[:1] == b'{': break
    raw = None
els = json.loads(raw).get('elements', []) if raw else []
print('overpass ways', len(els))
groups = {}
for e in els:
    t = e.get('tags', {}); geom = [(g['lon'], g['lat']) for g in e.get('geometry', [])]
    if len(geom) < 2: continue
    if t.get('route') == 'ferry': key = ('F', t.get('name', '') or t.get('operator', ''))
    else:
        cls = 0 if t['highway'] in ('motorway', 'trunk', 'primary') else 1
        key = (cls, t.get('name', ''))
    groups.setdefault(key, []).append(geom)
def chain(segs):
    segs = [list(s) for s in segs]; ch = True
    while ch:
        ch = False
        for i in range(len(segs)):
            for j in range(len(segs)):
                if i == j or segs[i] is None or segs[j] is None: continue
                a, b = segs[i], segs[j]
                if a[-1] == b[0]: segs[i] = a + b[1:]; segs[j] = None; ch = True
                elif a[-1] == b[-1]: segs[i] = a + b[::-1][1:]; segs[j] = None; ch = True
                elif a[0] == b[-1]: segs[i] = b + a[1:]; segs[j] = None; ch = True
                elif a[0] == b[0]: segs[i] = b[::-1] + a[1:]; segs[j] = None; ch = True
        segs = [s for s in segs if s is not None]
    return segs
def length(p): return sum(math.hypot((p[i][0] - p[i - 1][0]) * 0.652, p[i][1] - p[i - 1][1]) for i in range(1, len(p)))
for (cls, name), segs in sorted(groups.items(), key=lambda kv: str(kv[0])):
    lines = []
    for s in chain(segs):
        s = dp(s, 0.00012)
        if length(s) < 0.0007: continue
        lines.append(enc(s))
    if not lines: continue
    (res['ferry'] if cls == 'F' else res['roads']).append({'n': name, 'c': cls, 'l': lines})
print('roads', len(res['roads']), 'ferry', len(res['ferry']), 'bytes', len(json.dumps(res, separators=(',', ':'))))
json.dump(res, open(OUT + '/kidmap.json', 'w'), separators=(',', ':'))

# ---- candidate photos (Wikimedia Commons)
try:
    from PIL import Image
except Exception:
    Image = None
def commons(q, n=3):
    u = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'generator': 'search', 'gsrnamespace': 6, 'gsrsearch': q + ' filetype:bitmap', 'gsrlimit': 10, 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size|mime', 'iiurlwidth': 900})
    try: r = json.loads(get(u) or '{}')
    except Exception: r = {}
    pages = sorted(r.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 99)); out = []
    for p in pages:
        ii = (p.get('imageinfo') or [{}])[0]
        if ii.get('mime') not in ('image/jpeg', 'image/png') or ii.get('width', 0) < 700: continue
        md = ii.get('extmetadata', {})
        out.append({'title': p['title'], 'thumb': ii.get('thumburl'), 'page': ii.get('descriptionurl'), 'lic': md.get('LicenseShortName', {}).get('value', ''), 'artist': re.sub('<[^>]+>', '', md.get('Artist', {}).get('value', '')).strip()[:90], 'w': ii.get('width'), 'h': ii.get('height'), 'desc': re.sub('<[^>]+>', '', md.get('ImageDescription', {}).get('value', '')).strip()[:140]})
        if len(out) >= n: break
    return out
PICS = {'steam': 'Gastown steam clock', 'totem': 'Brockton Point totem poles Stanley Park', 'capilano': 'Capilano Suspension Bridge', 'lights': 'Capilano Suspension Bridge Canyon Lights', 'treetops': 'Capilano Treetops Adventure', 'cliffwalk': 'Capilano Cliffwalk', 'market': 'Vancouver Christmas Market', 'aquabus': 'Aquabus False Creek', 'gimarket': 'Granville Island Public Market', 'seaplane': 'Harbour Air seaplane Coal Harbour Vancouver', 'canadaplace': 'Canada Place Vancouver', 'lionsgate': 'Lions Gate Bridge Vancouver', 'robsonsq': 'Robson Square ice rink', 'gastown': 'Water Street Gastown Vancouver', 'seawall': 'Stanley Park seawall', 'dumplings': 'xiaolongbao soup dumplings', 'nanaimo': 'Nanaimo bar', 'bus': 'Vancouver sightseeing bus double decker', 'osf': 'Old Spaghetti Factory Gastown Vancouver', 'skyline': 'Vancouver skyline North Shore mountains', 'woodwards': 'Woodward\'s building Vancouver W', 'lighthouse': 'Brockton Point Lighthouse', 'loonie': 'Canadian one dollar coin loonie', 'yvr': 'Vancouver International Airport Spirit of Haida Gwaii', 'granvillebridge': 'Granville Island from above bridge', 'kinder': 'Kinderpunsch Christmas market mug', 'waffle': 'Belgian waffle Liege', 'steam2': 'Steam clock Gastown night', 'stanleyair': 'Stanley Park aerial'}
meta = {}
for slug, q in PICS.items():
    c = commons(q); time.sleep(0.6); meta[slug] = []
    for i, x in enumerate(c):
        raw = get(x['thumb']) if x.get('thumb') else None
        if not raw: continue
        fn = '%s-%d.jpg' % (slug, i + 1)
        try:
            if Image:
                im = Image.open(io.BytesIO(raw)).convert('RGB')
                if im.width > 800: im = im.resize((800, round(im.height * 800 / im.width)))
                im.save(OUT + '/img/' + fn, 'JPEG', quality=76, optimize=True)
            else:
                open(OUT + '/img/' + fn, 'wb').write(raw)
        except Exception as e:
            print('img fail', fn, e); continue
        x['file'] = fn; del x['thumb']; meta[slug].append(x)
    print('pics', slug, len(meta[slug]))
json.dump(meta, open(OUT + '/pics.json', 'w'), indent=1, ensure_ascii=False)
print('done')
