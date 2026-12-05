"""T21. v16: two devices of one person have each thrown at the same target. After the counts have merged, do the two
devices settle, or keep re-sending the same numbers to each other? (larger() builds its result in the LOCAL key order and
compares it with the other side as JSON text, so {"A":3,"B":2} and {"B":2,"A":3} count as different.)"""
import asyncio, json
from playwright.async_api import async_playwright
from harness import *
async def main():
    site = Site(); w = RealWorker()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            async with real_phone(b, site, w, who='Vivi', extra=LIT) as phone1, real_phone(b, site, w, who='Vivi', extra=LIT) as ipad:
                phone1.off['on'] = True; ipad.off['on'] = True
                for _ in range(3): await phone1.evaluate("sbThrow('Nate')")
                for _ in range(2): await ipad.evaluate("sbThrow('Nate')")
                phone1.off['on'] = False; ipad.off['on'] = False
                await phone1.evaluate("new Promise(r => syncNow(r))"); await ipad.evaluate("new Promise(r => syncNow(r))")
                print('build %s; nothing else is touched from here on. Both devices just sit open.' % await phone1.evaluate('BUILD'))
                last = w.stats()['ops']
                for i in range(6):
                    await phone1.wait_for_timeout(20000)
                    st = w.stats()['ops']; v = w.state()['sb:Vivi|Nate']
                    print('  +%3d s: sync requests so far %3d, KV writes so far %3d (in this 20 s: %d); stored value %s, time stamp ends …%s' % ((i + 1) * 20, st['get'] - 0, st['putState'], st['putState'] - last['putState'], json.dumps(v[0]), str(v[1])[-6:]))
                    last = st
                print('  phone holds %s ; iPad holds %s' % (await phone1.evaluate("JSON.stringify(val('sb:Vivi|Nate'))"), await ipad.evaluate("JSON.stringify(val('sb:Vivi|Nate'))")))
            await b.close()
    finally: site.stop(); w.stop()
asyncio.run(main())
