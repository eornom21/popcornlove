"""Sheets, lists detail, photos viewer, Santa phases, error states. Phone-size by default."""
import asyncio, json, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, filled_state, album_items

async def go(s):
    p = s.page
    # ---------- family sheet, first run ----------
    await s.seed(connected=False, cottage_on=False)
    await p.click('#whobtn'); await s.wait(500); await s.shot('F01-family-sheet-new')
    await s.ev("document.getElementById('sheet-c').scrollTop = 9999"); await s.wait(200); await s.shot('F02-family-sheet-new-bottom')
    # validation: nothing typed
    await p.click('[data-act=connect]'); await s.wait(350); await s.shot('F03-family-sheet-validation')
    await s.wait(2500)
    await p.fill('#fam-code', 'snowy owl 12'); await p.click('[data-who="Amy"]'); await s.wait(200); await s.shot('F04-family-sheet-filled')
    # wrong code
    s.sync_status = 403
    await p.click('[data-act=connect]'); await s.wait(900); await s.shot('F05-family-wrong-code')
    await s.wait(2500)
    # no signal
    s.sync_status = 500
    await p.click('[data-act=connect]'); await s.wait(900); await s.shot('F06-family-no-signal')
    s.sync_status = 200
    await s.wait(2500)
    await p.click('[data-act=connect]'); await s.wait(1200); await s.shot('F07-family-connected-toast')

    # ---------- family sheet, connected + error ----------
    await s.seed(connected=True, state=filled_state(), album=album_items(11))
    await p.click('#whobtn'); await s.wait(500); await s.shot('F08-family-sheet-connected')
    await s.ev("closeSheet()")
    s.sync_status = 500
    await s.ev("syncNow()"); await s.wait(800); await s.shot('F09-header-sync-error')
    await p.click('#whobtn'); await s.wait(500); await s.shot('F10-family-sheet-net-error')
    await s.ev("closeSheet()")
    s.sync_status = 403
    await s.ev("syncNow()"); await s.wait(800)
    await p.click('#whobtn'); await s.wait(500); await s.shot('F11-family-sheet-code-error')
    await s.ev("closeSheet()")
    s.sync_status = 200
    await s.ev("syncNow()"); await s.wait(600)

    # ---------- lists ----------
    await s.ev("showTab('lists')"); await s.wait(500)
    await p.click('[data-lv="Courtenay"]'); await s.wait(400); await s.shot('L01-courtenay'); await s.shot('L01-courtenay-full', full=True)
    await s.ev("window.scrollTo(0, 420)"); await s.wait(300); await s.shot('L02-courtenay-scrolled')
    await p.click('[data-claim]'); await s.wait(500); await s.shot('L03-claim-toast')
    await s.wait(2500)
    await s.ev("window.scrollTo(0, 0)")
    await p.click('[data-lv="Vivi"]'); await s.wait(400); await s.ev("window.scrollTo(0, 380)"); await s.wait(300); await s.shot('L04-vivi-long-name')
    await s.ev("window.scrollTo(0, 0)")
    await p.click('[data-lv="Abby"]'); await s.wait(400); await s.shot('L05-abby-empty')
    await p.click('[data-lv="#shop"]'); await s.wait(400); await s.shot('L06-shop'); await s.shot('L06-shop-full', full=True)
    await p.click('[data-lv="Nate"]'); await s.wait(400)
    # sort select + filter
    await p.select_option('#lsort', 'hi'); await s.wait(300); await s.ev("window.scrollTo(0, 300)"); await s.wait(200); await s.shot('L07-sorted')
    await s.ev("window.scrollTo(0, 0)")
    # add item sheet
    await p.click('[data-act=additem]'); await s.wait(500); await s.shot('L08-add-sheet')
    await s.ev("document.getElementById('sheet-c').scrollTop = 9999"); await s.wait(200); await s.shot('L09-add-sheet-bottom')
    await s.ev("document.getElementById('sheet-c').scrollTop = 0")
    await p.click('[data-saveitem]'); await s.wait(350); await s.shot('L10-add-sheet-validation')
    await s.wait(2500)
    await p.fill('#it-u', 'https://www.amazon.com/Klein-Tools/dp/B07VVQ6TRG?ref=abc&tag=x'); await p.dispatch_event('#it-u', 'change'); await s.wait(900); await s.shot('L11-add-sheet-peeked')
    # peek failure
    s.peek = {}
    await p.fill('#it-u', 'https://www.walmart.com/ip/12345'); await p.dispatch_event('#it-u', 'change'); await s.wait(900); await s.shot('L12-add-sheet-peek-fail')
    await s.ev("closeSheet()")
    # edit sheet
    await p.click('[data-edititem]'); await s.wait(500); await s.shot('L13-edit-sheet')
    await s.ev("document.getElementById('sheet-c').scrollTop = 9999"); await s.wait(200); await s.shot('L14-edit-sheet-bottom')
    await s.ev("closeSheet()")

    # ---------- photos ----------
    await s.ev("showTab('photos')"); await s.wait(1200)
    await p.click('[data-albv="1"]'); await s.wait(900); await s.shot('P01-viewer')
    await p.click('[data-act=albdel]'); await s.wait(350); await s.shot('P02-viewer-remove-armed')
    await s.ev("document.querySelector('[data-act=viewclose]').click()")

    # ---------- santa phases ----------
    await s.ev("showTab('santa')"); await s.wait(400)
    await s.ev("window.scrollTo(0, 250)"); await s.wait(200); await s.shot('S01-santa-before-scrolled')
    await s.ev("window.scrollTo(0, 99999)"); await s.wait(200); await s.shot('S02-santa-bottom')
    await s.ev("window.scrollTo(0, 0); window.__fakeNow = Date.UTC(2026,11,25,1,30); renderSanta.key=''; renderSanta()"); await s.wait(300)
    await s.ev("window.scrollTo(0, 250)"); await s.wait(200); await s.shot('S03-santa-flying')
    await s.ev("window.__fakeNow = Date.UTC(2026,11,25,14,30); renderSanta.key=''; renderSanta()"); await s.wait(300); await s.shot('S04-santa-home')
    await s.ev("delete window.__fakeNow; window.scrollTo(0,0)")

    # ---------- Christmas Day header ----------
    await s.ev("showTab('home')")
    await s.ev("document.getElementById('bnum').innerHTML = '<b>🎄</b><span>Merry<br>Christmas!</span>'"); await s.wait(200); await s.shot('H01-header-merry')

asyncio.run(run(go, vps=sys.argv[1:] or ['iphone']))
