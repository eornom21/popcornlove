# The board's own sounds, made from numbers: every knock is a short burst shaped to the spectrum and the die-away measured
# from the video Dave sent (ref.json), and rolling is thousands of tiny knocks a second on the same wood.
# Writes ../site/audio/knocks.wav (one file, every knock one after another) and ../site/audio/roll.wav, and prints the table for game.js.
import numpy as np, json, wave, sys, os
SR = 32000; RSR = 16000
ref = json.load(open(os.path.join(os.path.dirname(__file__) or '.', 'ref.json'))); E = np.array(ref['edges'], float)
P = lambda seg, cls: np.array(ref['seg'][seg][cls]['b'], float)
def shaped(n, prof_db, rng, sr=SR, tilt=None):
    """white noise given the measured third-octave shape (prof_db: band power in dB at edges E)"""
    X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / sr); dens = prof_db - 10 * np.log10(E * (2 ** (1 / 3) - 1))  # band power to power per Hz
    g = np.interp(np.log(np.maximum(f, 60)), np.log(E * 2 ** (1 / 6)), dens, left=dens[0] - 12, right=dens[-1] - 12)
    if tilt: g = g + tilt(np.maximum(f, 60))
    return np.fft.irfft(X * 10 ** (g / 20), n)
def env(n, tau_ms, sr=SR, att_ms=.25):
    t = np.arange(n) / sr; a = np.minimum(1, t / (att_ms / 1000)); return np.sin(a * np.pi / 2) ** 2 * np.exp(-t / (tau_ms / 1000))
def modes(n, ms, rng, sr=SR, det=.05):
    t = np.arange(n) / sr; y = np.zeros(n)
    for f, a, tau in ms: f = f * (1 + (rng.random() - .5) * 2 * det); y += a * np.sin(2 * np.pi * f * t + rng.random() * .6) * np.exp(-t / (tau / 1000))
    return y * np.minimum(1, t / .0002)
def split(n, prof, rng, tau_hi, tau_lo, fx=2000, tilt=None):
    x = shaped(n, prof, rng, tilt=tilt); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); w = 1 / (1 + (f / fx) ** 4)
    lo = np.fft.irfft(X * w, n); hi = x - lo; return hi * env(n, tau_hi) + lo * env(n, tau_lo)
def norm(x, pk=.9): return x * pk / (np.abs(x).max() + 1e-12)
def hp(x, fc=320):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * (f / fc) ** 2 / (1 + (f / fc) ** 2), len(x))
def fade(x, ms=6): n = int(SR * ms / 1000); x = x.copy(); x[-n:] *= np.linspace(1, 0, n) ** 2; return x
hits_glass = P(0, 'hits'); hits_wood = (P(0, 'hits') + P(1, 'hits') + P(2, 'hits')) / 3; hits_peg = P(1, 'hits'); bed = (P(0, 'bed') + P(1, 'bed') + P(2, 'bed')) / 3
def glass(rng): n = int(SR * .05); x = split(n, hits_glass, rng, 1.5, 2.6, tilt=lambda f: 4 * np.clip(np.log2(f / 2500), -1.2, 1.5)); x = norm(x) + .5 * norm(modes(n, [(2350, .6, 2.4), (4700, .45, 1.5), (7200, .2, 1)], rng)); return fade(norm(hp(x, 500)))
def wood(rng): n = int(SR * .08); x = split(n, hits_wood, rng, 2, 4.5, tilt=lambda f: 2.5 * np.clip(np.log2(f / 2000), -.5, 1.5)); x = norm(x) + .4 * norm(modes(n, [(650, .6, 6), (1150, .3, 4), (2350, .5, 3), (4200, .3, 2)], rng, det=.08)); return fade(norm(hp(x)))
def peg(rng): n = int(SR * .06); x = split(n, hits_peg, rng, 1.8, 3.4); x = norm(x) + .5 * norm(modes(n, [(930, .6, 5.5), (2600, .5, 3), (6300, .25, 1.4)], rng, det=.07)); return fade(norm(hp(x, 400)))
def bumper(rng): n = int(SR * .12); x = split(n, bed, rng, 3, 8, fx=1200, tilt=lambda f: -7 * np.clip(np.log2(f / 1200), 0, 4)); x = .6 * norm(x) + norm(modes(n, [(330, 1, 12), (700, .4, 6), (1500, .12, 3)], rng, det=.08)); return fade(norm(x), 12)
def clear(rng): n = int(SR * .05); x = split(n, hits_glass, rng, 1.4, 2.4, tilt=lambda f: 2 * np.clip(np.log2(f / 2500), -1, 1.5)); x = norm(x) + .5 * norm(modes(n, [(1800, .5, 2.6), (3600, .5, 2)], rng)); return fade(norm(hp(x, 500)))
def drop(rng):
    n = int(SR * .32); y = np.zeros(n)
    def knock(f0, tau, g): m = int(SR * .15); return g * norm(.35 * norm(split(m, bed, rng, 3, 7, fx=1200)) + norm(modes(m, [(f0, 1, tau), (f0 * 2.2, .35, tau * .5), (f0 * 3.9, .12, tau * .3)], rng, det=.06)))
    a = knock(420, 16, 1); y[:len(a)] += a; d = int(SR * (.1 + rng.random() * .03)); b = knock(300, 22, .5); y[d:d + len(b)] += b[:n - d]; return fade(norm(y), 20)
KINDS = [('glass', glass, 6), ('wood', wood, 6), ('peg', peg, 4), ('bumper', bumper, 3), ('clear', clear, 3), ('drop', drop, 2)]
def roll(rng, secs=6.0, rate=1100, big=9):
    n = int(RSR * secs); x = np.zeros(n + 800); k = rng.poisson(rate * secs); pos = rng.integers(0, n, k); np.add.at(x, pos, rng.lognormal(0, .8, k) * rng.choice([-1, 1], k))
    kb = rng.poisson(big * secs); np.add.at(x, rng.integers(0, n, kb), rng.lognormal(.9, .35, kb) * rng.choice([-1, 1], kb))
    m = int(RSR * .02); y = np.zeros(n); part = rng.integers(0, 16, n + 800)  # sixteen different tiny knocks, so no one colour of noise repeats
    for q in range(16): ir = shaped(m, bed, rng, sr=RSR) * env(m, 2.5, sr=RSR, att_ms=.2); y += np.convolve(np.where(part == q, x, 0), ir)[:n]
    lf = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / RSR); lf[f > 5] = 0; w = np.fft.irfft(lf, n); w /= w.std(); y = y * np.exp(.2 * w)
    c = int(RSR * .5); t = np.linspace(0, np.pi / 2, c); y[:c] = y[:c] * np.sin(t) + y[-c:] * np.cos(t); y = y[:-c]; y = y * 10 ** (-24 / 20) / np.sqrt((y * y).mean()); return np.tanh(y / .8) * .8
def wav(path, x, sr):
    w = wave.open(path, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '../site/audio'; rng = np.random.default_rng(20261230); gap = int(SR * .012); parts = [np.zeros(gap)]; table = {}; pos = gap
    for name, fn, k in KINDS:
        table[name] = []
        for i in range(k): x = fn(rng); table[name].append([round(pos / SR, 4), round(len(x) / SR, 4)]); parts += [x, np.zeros(gap)]; pos += len(x) + gap
    all_ = np.concatenate(parts); wav(os.path.join(out, 'knocks.wav'), all_, SR); r = roll(rng); wav(os.path.join(out, 'roll.wav'), r, RSR)
    json.dump({'sr': SR, 'table': table, 'roll': {'sr': RSR, 'secs': round(len(r) / RSR, 3)}}, open('table.json', 'w'))
    for name, _, k in KINDS:
        cs = []
        for o, d in table[name]: x = all_[int(o * SR): int((o + d) * SR)]; S = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); cs.append(int((S * f).sum() / S.sum()))
        print(name, 'centroids', cs)
    print('knocks %.2f s, %d KB; roll %.2f s, %d KB, peak %.2f' % (len(all_) / SR, len(all_) * 2 // 1024, len(r) / RSR, len(r) * 2 // 1024, np.abs(r).max())); print('const KN = ' + json.dumps(table).replace(' ', '') + ';')
