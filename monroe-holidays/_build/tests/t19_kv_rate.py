"""T19. Cloudflare documents a limit of ONE write per second to the same KV key, and this Worker keeps everything in one
key ('state'). With the stand-in KV enforcing that limit, what happens when eight people vote in Balderdash within about
a second, and does the family see the votes? Real worker.js; phones are simulated at the protocol level (each phone sends
its whole copy, as the app does)."""
import asyncio, json, time
from harness import *
def main():
    w = RealWorker()
    try:
        w.ctl(rate1s=True)
        T = now_ms()
        people = ['Courtenay', 'Will', 'Abby', 'Charlie', 'Vivi', 'Amy', 'Grandma', 'Uncle Dave']
        base = {'bd:game': [{'id': 'g1'}, T - 60000], 'bd:r1:x': [{'i': 3, 'h': 'Nate', 'g': 'g1'}, T - 50000], 'bd:cur': [{'r': 'r1', 'i': 3, 'h': 'Nate', 'st': 'vote', 'g': 'g1'}, T - 5000]}
        w.sync(base); time.sleep(1.1)
        local = {p: dict(base) for p in people}
        saved_flags = []
        # everyone taps a vote within ~1.2 s
        for i, p in enumerate(people):
            local[p]['bd:r1:v:' + p] = ['real', now_ms()]
            s, j = w.sync(local[p]); saved_flags.append(j.get('saved', True)); local[p].update(j['state'])
            time.sleep(0.15)
        on_server = sorted(k.split(':')[-1] for k in w.state() if k.startswith('bd:r1:v:'))
        print('8 votes sent within %.1f s: the Worker answered 200 to all; "saved" came back false for %d of them; votes actually stored: %d (%s)' % (0.15 * 8, saved_flags.count(False), len(on_server), ', '.join(on_server)))
        # the reader's phone polls right away (2.5 s poll while Balderdash is open)
        s, j = w.sync(dict(base))
        print('the reader’s phone, polling now, is shown %d of 8 votes' % len([k for k in j['state'] if k.startswith('bd:r1:v:')]))
        # the phones poll again (each re-sends its whole copy)
        rounds = 0
        while len([k for k in w.state() if k.startswith('bd:r1:v:')]) < 8 and rounds < 10:
            time.sleep(2.5); rounds += 1
            for p in people:
                s, j = w.sync(local[p]); local[p].update(j['state']); time.sleep(0.15)
        st = w.stats()['ops']
        print('all 8 votes are on the server after %d more poll round(s) of 2.5 s; KV puts that succeeded: %d, refused: %d' % (rounds, st['putState'], st['putFail']))
    finally: w.stop()
main()
