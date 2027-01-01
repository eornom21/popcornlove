# Renders the sound of a whole simulated race the way game.js will play it, then measures it the same way the video's sound was measured.
import numpy as np, json, wave, sys, os
SR = 32000
def rd(p):
    w = wave.open(p); a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32768; return a, w.getframerate()
MAP = {0: ('wood', 1, .9), 1: ('peg', 1, .7), 2: ('bumper', 1, .7), 3: ('wood', 1.12, .9), 4: ('clear', 1, .8), 5: ('glass', 1, 1), 6: ('drop', 1, .8), 7: ('wood', .8, .5), 8: ('wood', .86, .8)}
PRM = dict(hit_ref=40, hit_pow=.8, hit_gain=1.3, roll_gain=.42, roll_ref=40, roll_pow=1.4, roll_r0=.82, roll_rk=190, att=55, floor=.25)
def render(race, adir, prm=PRM, seed=1):
    K, ksr = rd(os.path.join(adir, 'knocks.wav')); Rb, rsr = rd(os.path.join(adir, 'roll.wav')); T = json.load(open('table.json'))['table']; rng = np.random.default_rng(seed)
    fr = race['frames']; nf = len(fr); n = int((nf / 60 + .5) * SR); y = np.zeros(n); foc = np.zeros(nf); f = fr[0]['f']
    for i in range(nf): f += (fr[i]['f'] - f) * (1 - np.exp(-3.2 / 60)); foc[i] = f
    att = lambda yy, fo: np.maximum(prm['floor'], 1 / (1 + ((yy - fo) / prm['att']) ** 2))
    for t, k, v, hx, hy in race['hits']:
        if v < 3: continue
        nm, rate, kg = MAP[k]; o, d = T[nm][rng.integers(len(T[nm]))]; rate *= (1 + (rng.random() - .5) * .14) * (.94 + .12 * min(1, v / 50)); seg = K[int(o * ksr): int((o + d) * ksr)]
        m = int(len(seg) / rate * SR / ksr); s = np.interp(np.arange(m) * rate * ksr / SR, np.arange(len(seg)), seg); g = prm['hit_gain'] * kg * min(1.25, max(.02, (v / prm['hit_ref']) ** prm['hit_pow'])) * att(hy, foc[min(nf - 1, int(t * 60))])
        i0 = int(t * SR); y[i0:i0 + m] += s[:max(0, n - i0)] * g
    ts = np.arange(n) / SR * 60; fi = np.arange(nf); X = np.array([[q[0] for q in f['m']] for f in fr]); Y = np.array([[q[1] for q in f['m']] for f in fr]); VV = np.vstack([np.zeros((1, race['n'])), np.hypot(np.diff(X, axis=0), np.diff(Y, axis=0)) * 60]); VV[VV > 220] = 0  # real movement, as in game.js
    for i in range(1, nf): VV[i] = VV[i - 1] + (VV[i] - VV[i - 1]) * .5
    VV[VV < 1.5] = 0; Gq = prm['roll_gain'] * np.minimum(1.6, VV / prm['roll_ref']) ** prm['roll_pow'] * np.array([[att(Y[i, j], foc[i]) for j in range(race['n'])] for i in range(nf)]); rk = np.argsort(np.argsort(-Gq, axis=1), axis=1); Gq = Gq * np.array([1, .7, .45, .25, .1] + [0] * 20)[rk]  # the loudest few (ROLLW)
    for mi in range(race['n']):
        v = VV[:, mi]
        g = Gq[:, mi]; rate = np.clip(prm['roll_r0'] + v / prm['roll_rk'], prm['roll_r0'], 1.3)
        gs = np.interp(ts, fi, g); ph = (np.cumsum(np.interp(ts, fi, rate) * rsr / SR) + rng.random() * len(Rb)) % len(Rb); i0 = ph.astype(int); fr_ = ph - i0; y += gs * (Rb[i0] * (1 - fr_) + Rb[(i0 + 1) % len(Rb)] * fr_)
    return y
E = np.array([125 * 2 ** (i / 3) for i in range(22)])
def stats(a, sr=SR):
    N = int(round(sr * 1024 / 48000)); H = N // 2; win = np.hanning(N); nfr = (len(a) - N) // H; idx = np.arange(N)[None, :] + H * np.arange(nfr)[:, None]; Pw = np.abs(np.fft.rfft(a[idx] * win, axis=1)) ** 2; e = Pw.sum(1); f = np.fft.rfftfreq(N, 1 / sr)
    lo, hi = np.quantile(e, .3), np.quantile(e, .9)
    def prof(sel):
        S = Pw[sel].sum(0); tot = S.sum(); return dict(lvl=round(10 * np.log10(tot / sel.sum() + 1e-20), 1), cen=int((S * f).sum() / tot), b=[int(round(10 * np.log10(S[(f >= x) & (f < x * 2 ** (1 / 3))].sum() / tot + 1e-12))) for x in E])
    h = int(round(sr * .001)); m = len(a) // h; ev = 10 * np.log10((a[:m * h].reshape(m, h) ** 2).mean(1) + 1e-12); on = []; k = 12
    while k < m - 60:
        med = np.median(ev[k - 12:k])
        if ev[k] - med > 9 and (not on or k - on[-1] > 4): pk = k + int(np.argmax(ev[k:k + 4])); on.append(pk); k = pk + 3
        k += 1
    on = np.array(on); shape = [[d, round(float(np.median(ev[on + d] - ev[on])), 1)] for d in [1, 2, 3, 5, 8, 12, 20, 30, 50]]; ioi = np.diff(on); pkl = ev[on]
    return dict(all=prof(np.ones(nfr, bool)), bed=prof(e <= lo), hits=prof(e >= hi), perSec=round(len(on) / (len(a) / sr), 1), shape=shape, ioi=[int(np.quantile(ioi, q)) for q in (.1, .5, .9)], pk=[round(float(np.quantile(pkl, q)), 1) for q in (.1, .5, .9, .99)])
def show(s, name):
    print(f"{name:14s} cen all/bed/hits {s['all']['cen']:5d} {s['bed']['cen']:5d} {s['hits']['cen']:5d}  hits-bed {s['hits']['lvl'] - s['bed']['lvl']:5.1f} dB  onsets/s {s['perSec']:5.1f}  ioi {s['ioi']}  peaks {s['pk']}")
    print('   shape', ' '.join(f"{d}:{v}" for d, v in s['shape']))
    for c in ('all', 'bed', 'hits'): print(f"   {c:5s}", ' '.join(f"{v:4d}" for v in s[c]['b']))
if __name__ == '__main__':
    adir = sys.argv[1]; ref = json.load(open('ref.json')); print('bands        ', ' '.join(f"{int(x):4d}" for x in E))
    for sg in ref['seg']: show(dict(sg, ioi=sg['ioi'], pk=sg['pk']), 'video ' + sg['t'])
    for rf in sys.argv[2:]:
        race = json.load(open(rf)); y = render(race, adir); pk = np.abs(y).max(); L = len(y) // SR
        for a, b in [(2, 38), (42, 79), (max(0, L - 37), L)]:
            if b <= L + 1: show(stats(y[a * SR:b * SR]), f"{os.path.basename(rf)[:6]} {a}-{b}")
        print('   peak', round(pk, 2), 'rms dB', round(20 * np.log10(np.sqrt((y * y).mean())), 1)); w = wave.open(rf.replace('.json', '.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
