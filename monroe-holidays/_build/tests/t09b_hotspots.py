"""T09b. The four hot spots are placed in percent of the WHOLE painting, but the header shows a cropped part of it
(object-fit: cover, position 62%). How much of each hot spot, the smoke and the sleigh's flight path is inside the header
at different screen shapes? Uses elementFromPoint, so it also catches hot spots covered by the name, the count or the buttons."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
JS = """(function(){
  var top = document.getElementById('top').getBoundingClientRect(), out = {};
  function vis(el){ var r = el.getBoundingClientRect(), n = 0, hit = 0, i, j, x, y;
    for (i = 0; i < 12; i++) for (j = 0; j < 12; j++) { x = r.left + r.width * (i + .5) / 12; y = r.top + r.height * (j + .5) / 12; n++;
      if (x < top.left || x > top.right || y < top.top || y > top.bottom) continue;
      var e = document.elementFromPoint(x, y); if (e && (e === el || el.contains(e))) hit++; }
    var ix = Math.max(0, Math.min(r.right, top.right) - Math.max(r.left, top.left)), iy = Math.max(0, Math.min(r.bottom, top.bottom) - Math.max(r.top, top.top));
    return { inHeader: Math.round(100 * ix * iy / (r.width * r.height)), tappable: Math.round(100 * hit / n), px: Math.round(ix) + 'x' + Math.round(iy) }; }
  [].forEach.call(document.querySelectorAll('.hs'), function (b) { out[b.getAttribute('data-cot')] = vis(b); });
  var sm = document.getElementById('sc-smoke').getBoundingClientRect(); out.smokeInHeader = Math.round(100 * Math.max(0, Math.min(sm.bottom, top.bottom) - Math.max(sm.top, top.top)) / sm.height);
  var sco = document.getElementById('sco').getBoundingClientRect(); out.header = Math.round(top.width) + 'x' + Math.round(top.height); out.painting = Math.round(sco.width) + 'x' + Math.round(sco.height) + ' at y=' + Math.round(sco.top);
  out.sleighStartY = Math.round(sco.top + sco.height * 0.09 + 0); return out; })()"""
async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for name, vp in (('iPhone portrait 390x844', (390, 844)), ('iPhone SE 375x667', (375, 667)), ('iPhone landscape 844x390', (844, 390)), ('iPad portrait 820x1180', (820, 1180)), ('iPad landscape 1180x820', (1180, 820)), ('iPad Pro portrait 1024x1366', (1024, 1366))):
                async with phone(p, site, connected=False, extra={'mh.cot': json.dumps({'win': 0, 'lamp': 0, 'tree': 0, 'chim': 1})}, viewport=vp, browser=b) as page:
                    r = await page.evaluate(JS)
                    print('%-28s header %s, painting %s | tappable part of each hot spot: chimney %3d%% (%s px in view), windows %3d%%, lamppost %3d%%, tree %3d%% | smoke in view %3d%%' % (name, r['header'], r['painting'], r['chim']['tappable'], r['chim']['px'], r['win']['tappable'], r['lamp']['tappable'], r['tree']['tappable'], r['smokeInHeader']))
                    if 'landscape 844' in name or 'Pro' in name: await page.screenshot(path=OUT + '/shots/09b-%s.png' % ('iphone-landscape' if 'landscape' in name else 'ipad-pro'), clip={'x': 0, 'y': 0, 'width': vp[0], 'height': min(vp[1], 460)})
            await b.close()
    finally: site.stop()
asyncio.run(main())
