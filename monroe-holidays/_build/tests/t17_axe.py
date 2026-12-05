"""T17. axe-core (4.x, WCAG 2.x A/AA rules + best practices) run on the main screens. Lists rule id, impact, how many
elements, and one example. Automated checks find only part of the problems; the dialog/focus findings are in T09c."""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
AXE = open(OUT + '/node_modules/axe-core/axe.min.js', encoding='utf-8').read()
T = now_ms()
seed = {'w:aaaaaaaaaaa1': [{'o': 'Amy', 'n': 'Mittens', 'u': 'https://www.amazon.com/dp/B000000000', 'i': '', 'x': 'red', 'p': 12, 'a': 'Amy'}, T - 3000],
        'tr:Vivi:20261203': [{'k': 3, 'x': 480, 'y': 400}, T - 9000], 's:nn:Vivi': [{'b': 100, 'v': 2, 'r': 1}, T], 's:triv:Amy': [{'b': 8, 'n': 1, 'l': 8}, T], 'rk:m:Nate': [{'r': ['Elf', 'Home Alone']}, T]}
SCREENS = [('Home', "showTab('home')"), ('Lists', "LV='Amy'; showTab('lists')"), ('Add-item sheet', "itemSheet('')"), ('Games', "closeSheet(); showTab('games')"),
           ('Family tree layer', "openGame('tree')"), ('Scanner layer', "closeLayer(); openGame('nn')"), ('Trivia question', "closeLayer(); openGame('triv'); tvStart('all'); tvAnswer(1)"),
           ('Family Favorites', "closeLayer(); openGame('rank')"), ('Deck the Wall', "closeLayer(); openGame('deck'); dkAdd('wreath')"), ('Snowball splat', "deckClose(); sbSplat({from:'Vivi', n:1, all:1})"), ('Santa', "document.getElementById('splat').remove(); showTab('santa')"), ('Photos (locked/empty)', "showTab('photos')")]
async def main():
    site = Site()
    try:
        async with async_playwright() as p:
            async with phone(p, site, who='Nate', extra=LIT, seed=seed) as page:
                await page.evaluate(AXE)
                tot = {}
                for name, js in SCREENS:
                    await page.evaluate("(function(){ %s })()" % js); await page.wait_for_timeout(900)
                    res = await page.evaluate("axe.run(document, { resultTypes: ['violations'] }).then(function (r) { return r.violations.map(function (v) { return { id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes[0].html.slice(0, 110), help: v.help }; }); })")
                    print('%s:' % name)
                    for v in sorted(res, key=lambda v: {'critical': 0, 'serious': 1, 'moderate': 2, 'minor': 3}.get(v['impact'], 4)):
                        print('    %-9s %-34s x%-3d %s' % (v['impact'], v['id'], v['n'], v['ex'].replace('\n', ' ')))
                        tot[v['id']] = tot.get(v['id'], 0) + 1
                print('rules that failed on at least one screen:', json.dumps(tot))
    finally: site.stop()
asyncio.run(main())
