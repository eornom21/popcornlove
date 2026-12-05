import asyncio, json, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, filled_state, album_items
JS = """(() => {
  const out = [];
  const els = document.querySelectorAll('button, a[href], input:not([type=file]):not([hidden]), select, textarea, [data-act], [data-hold]');
  const seen = new Set();
  els.forEach(el => {
    if (seen.has(el)) return; seen.add(el);
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') return;
    if (r.bottom < 0 || r.top > innerHeight * 6) return;
    // is it covered by an overlay? check the element at its centre (only when on screen)
    let hit = true;
    if (r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth) { const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); hit = !!t && (t === el || el.contains(t) || t.contains(el)); }
    if (!hit) return;
    const label = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.className || '').trim().replace(/\\s+/g, ' ').slice(0, 34);
    out.push({ w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, label: label, cls: (el.className || '').toString().slice(0, 24), tag: el.tagName.toLowerCase(), fs: parseFloat(cs.fontSize) });
  });
  return out;
})()"""
RES = {}
async def collect(s, name):
    els = await s.ev(JS)
    small = [x for x in els if min(x['w'], x['h']) < 44]
    RES[name] = {'total': len(els), 'small': small}
async def go(s):
    p = s.page
    await s.seed(connected=True, state=filled_state(), album=album_items(11))
    await collect(s, 'home')
    await s.ev("showTab('lists')"); await s.wait(400); await collect(s, 'lists-mine')
    await p.click('[data-lv="Courtenay"]'); await s.wait(300); await collect(s, 'lists-other')
    await p.click('[data-act=additem]'); await s.wait(400); await collect(s, 'add-sheet'); await s.ev("closeSheet()")
    await s.ev("showTab('games')"); await s.wait(400); await collect(s, 'games')
    await s.ev("showTab('photos')"); await s.wait(900); await collect(s, 'photos')
    await p.click('[data-albv="1"]'); await s.wait(600); await collect(s, 'viewer'); await s.ev("document.querySelector('[data-act=viewclose]').click()")
    await s.ev("showTab('santa')"); await s.wait(400); await collect(s, 'santa')
    for g in ['bd', 'ff', 'triv', 'draw', 'char', 'rank', 'emoji', 'tree', 'nn']:
        await s.ev("openGame('%s')" % g); await s.wait(800); await collect(s, 'game-' + g); await s.ev("closeLayer()")
    await s.ev("openGame('draw'); drawOpen()"); await s.wait(400); await collect(s, 'draw-canvas'); await s.ev("drawClose(); closeLayer()")
    await s.ev("openGame('deck')"); await s.wait(1200); await s.ev("dkAdd('wreath')"); await s.wait(500); await collect(s, 'deck'); 
    RES['deck-item'] = await s.ev("Array.from(document.querySelectorAll('.dki')).map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width), Math.round(r.height)]})")
    await s.ev("DK.items=[];dkSave();deckClose()")
    await s.ev("showTab('home'); openGame('sb')"); await s.wait(500); await collect(s, 'sb-sheet'); await s.ev("closeSheet()")
    await s.ev("famSheet()"); await s.wait(400); await collect(s, 'family-sheet'); await s.ev("closeSheet()")
    # cottage hotspots
    RES['hotspots'] = await s.ev("Array.from(document.querySelectorAll('.hs')).map(e=>{const r=e.getBoundingClientRect();return [e.getAttribute('data-cot'), Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(r.top)]})")
    RES['header'] = await s.ev("['bnum','snowb','whobtn'].map(i=>{const r=document.getElementById(i).getBoundingClientRect();return [i, Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(r.top)]})")
    RES['tabs'] = await s.ev("Array.from(document.querySelectorAll('nav.tabs button')).map(e=>{const r=e.getBoundingClientRect();return [e.innerText.trim(), Math.round(r.width), Math.round(r.height)]})")
    RES['orn-on-tree'] = 'n/a'
asyncio.run(run(go, vps=sys.argv[1:] or ['iphone']))
json.dump(RES, open(os.environ.get('MH_OUT', '/tmp/mh-tests') + '/design/targets.json', 'w'), indent=1)
tot = 0; sm = 0
for k, v in RES.items():
    if isinstance(v, dict):
        tot += v['total']; sm += len(v['small'])
        print('\n== %s: %d of %d interactive elements are under 44pt in one dimension' % (k, len(v['small']), v['total']))
        seen = set()
        for x in v['small']:
            key = (x['cls'], round(x['h']))
            if key in seen: continue
            seen.add(key)
            print('   %5.1f x %5.1f  %-8s %-22s %s' % (x['w'], x['h'], x['tag'], x['cls'], x['label']))
    else:
        print('\n== %s: %s' % (k, v))
print('\nTOTAL', sm, 'of', tot)
