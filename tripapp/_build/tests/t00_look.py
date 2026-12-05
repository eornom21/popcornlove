"""Opens the sample at phone size, walks every tab and saves screenshots to look at. Prints script errors."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import App

who = sys.argv[1] if len(sys.argv) > 1 else 'Jo'
jump = sys.argv[2] if len(sys.argv) > 2 else '2027-06-14'
st = {'ta.sample-calloway.cfg': '{"who":"%s"}' % who, 'ta.sample-calloway.asked': '1'}
if jump != 'none': st['ta.sample-calloway.jump'] = '{"d":"%s","m":620}' % jump
with App(storage=st) as a:
    p = a.open('/tripapp/t/calloway/')
    p.wait_for_timeout(900)
    a.shot('look-%s-today' % who, full=True)
    for t in ['plan', 'eat', 'fun', 'info']:
        p.click('nav.tabs button[data-tab="%s"]' % t); p.wait_for_timeout(350)
        a.shot('look-%s-%s' % (who, t), full=True)
    print('errors:', a.errors)
    print('failed:', a.failed)
    print('ERRS:', p.evaluate('JSON.stringify(ERRS)'))
