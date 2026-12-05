"""T10. Accessibility numbers: text contrast for the colour pairs the stylesheet uses for real text, and the size of
tap targets on each main screen (CSS pixels; 44x44 is Apple's guideline, 24x24 the WCAG 2.2 AA minimum)."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
def lum(h):
    h = h.lstrip('#'); r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
def cr(a, b): la, lb = lum(a), lum(b); return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
PAIRS = [
  ('.note / .small secondary text (#557064) on the page (#EEF3F0), 13.5-14.5px', '#557064', '#EEF3F0'),
  ('same on a white card', '#557064', '#FFFFFF'),
  ('tab bar labels, 12px bold (#557064 on white)', '#557064', '#FFFFFF'),
  ('schedule "time to come" (#8a6a1c) on white', '#8a6a1c', '#FFFFFF'),
  ('same on today’s row (#FFF7E3)', '#8a6a1c', '#FFF7E3'),
  ('scanner ticket header / signature, 11.5-12.5px (#8a7a62 on #fffdf5)', '#8a7a62', '#fffdf5'),
  ('"is getting this" tag (#4d5d55 on #E4E9E6), 13px', '#4d5d55', '#E4E9E6'),
  ('claimed item name (#55665e on #F3F6F4)', '#55665e', '#F3F6F4'),
  ('primary button, white on berry #C4243A', '#FFFFFF', '#C4243A'),
  ('gold button, #0B2820 on #E2B24A', '#0B2820', '#E2B24A'),
  ('Balderdash/Charades hidden card text (#cfe0d8 on #123B2E)', '#cfe0d8', '#123B2E'),
  ('Forehead Frenzy "pass" screen, white on #C27C0E', '#FFFFFF', '#C27C0E'),
  ('Forehead Frenzy "got it" screen, white on #1F8A4C', '#FFFFFF', '#1F8A4C'),
  ('Spotify "Open" pill (#062b14 on #1DB954)', '#062b14', '#1DB954'),
  ('scanner note text (#d9c3b0 on #1c0509)', '#d9c3b0', '#1c0509'),
  ('trivia right vs wrong answer backgrounds (#E2F4E8 vs #FBE6E9), the only cue besides the border colour', '#E2F4E8', '#FBE6E9'),
]
for name, a, b in PAIRS: print('  %5.2f:1  %s  %s' % (cr(a, b), 'ok  ' if cr(a, b) >= 4.5 else 'LOW ' if 'vs' not in name else '    ', name))
SIZES = """(function(){ var out = [], seen = {}; [].forEach.call(document.querySelectorAll('button, a, select, input:not([type=hidden]):not([hidden]), [data-act], [data-hold]'), function (e) {
  var r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return; var cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return;
  if (r.bottom < 0 || r.top > innerHeight * 6) return;
  if (r.width < 44 || r.height < 44) { var k = (e.className || e.tagName) + '|' + Math.round(r.width) + 'x' + Math.round(r.height); if (!seen[k]) { seen[k] = 1; out.push([(e.getAttribute('aria-label') || e.textContent || e.id || e.tagName).trim().slice(0, 26), Math.round(r.width) + 'x' + Math.round(r.height), (r.width < 24 || r.height < 24) ? 'UNDER 24' : '']); } } });
  return out; })()"""
async def main():
    site = Site()
    T = now_ms()
    seed = {'w:aaaaaaaaaaa1': [{'o': 'Amy', 'n': 'Mittens', 'u': 'https://www.amazon.com/dp/B000000000', 'i': '', 'x': 'red', 'p': 12, 'a': 'Amy'}, T - 3000], 'rk:m:Nate': [{'r': ['Elf', 'Home Alone']}, T], 's:nn:Vivi': [{'b': 100, 'v': 2, 'r': 1}, T]}
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with phone(p, site, who='Nate', extra=LIT, seed=seed, browser=b) as page:
                for name, js in (('Home', "showTab('home')"), ('Lists (Amy’s list)', "LV='Amy'; showTab('lists')"), ('Games', "showTab('games')"), ('Family Favorites', "openGame('rank')"), ('Deck the Wall', "closeLayer(); openGame('deck'); dkAdd('wreath')"), ('Sketch-Off drawing screen', "deckClose(); openGame('draw'); drawOpen()"), ('Photo viewer', "drawClose(); closeLayer(); ALB.items=[{id:'abcdefgh',by:'Amy',t:Date.now()}]; albView(0)")):
                    await page.evaluate(js); await page.wait_for_timeout(500)
                    r = await page.evaluate(SIZES)
                    print('%s: tap targets under 44 px: %s' % (name, ', '.join('%s %s%s' % (x[0], x[1], ' ' + x[2] if x[2] else '') for x in r[:14]) or 'none'))
            await b.close()
    finally: site.stop()
asyncio.run(main())
