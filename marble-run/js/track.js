// Aggie Run Builder: turns a list of pieces into a 3D marble run. Pure math, no three.js, so it also runs under Node for tests.
// Units are centimetres. A marble is 16 mm across. y is up.
export const R = 0.8;          // marble radius
export const DS = 0.5;         // spacing of samples along the run
export const SH = 0.15;        // half the wall thickness
export const GUT = 2.7;        // inside radius of the ordinary gutter
export const G = 981;
const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// cross sections: kap = 1 / floor radius, w = half width, h = straight wall above the floor's edge, cov = 0 open … 1 closed tube
const SIDES = [
  { kap: 1 / GUT, w: GUT * sin(50 * PI / 180), h: 0, cov: 0 },      // low
  { kap: 1 / GUT, w: GUT * sin(78 * PI / 180), h: 0.5, cov: 0 },    // high
  { kap: 1 / GUT, w: GUT * sin(78 * PI / 180), h: 0, cov: 1 },      // clear tube
];
const HIGH = SIDES[1];
const wide = (w, h) => ({ kap: 0.004, w, h, cov: 0 });

// what the builder offers. Every option is a small whole number so a run packs into a short link.
export const PIECES = {
  st: { name: 'Straight', icon: 'st', opt: { len: ['Short', 'Medium', 'Long'], slope: ['Gentle', 'Medium', 'Steep'], sides: ['Low sides', 'High sides', 'Clear tube'] }, def: { len: 1, slope: 1, sides: 1 } },
  cv: { name: 'Curve', icon: 'cv', opt: { dir: ['Left', 'Right'], ang: ['45°', '90°', '135°', 'U-turn'], rad: ['Tight', 'Medium', 'Wide'], bank: ['Flat', 'Banked'], slope: ['Gentle', 'Medium', 'Steep'], sides: ['Low sides', 'High sides', 'Clear tube'] }, def: { dir: 0, ang: 1, rad: 1, bank: 1, slope: 1, sides: 1 } },
  sb: { name: 'S-bend', icon: 'sb', opt: { dir: ['Left first', 'Right first'], sides: ['Low sides', 'High sides', 'Clear tube'] }, def: { dir: 0, sides: 1 } },
  zz: { name: 'Zigzag', icon: 'zz', opt: { dir: ['Left first', 'Right first'], sides: ['Low sides', 'High sides', 'Clear tube'] }, def: { dir: 0, sides: 1 } },
  sp: { name: 'Spiral', icon: 'sp', opt: { dir: ['Left', 'Right'], turns: ['1 turn', '2 turns', '3 turns'], sides: ['Low sides', 'High sides', 'Clear tube'] }, def: { dir: 0, turns: 1, sides: 1 } },
  dr: { name: 'Big drop', icon: 'dr', opt: { sides: ['Low sides', 'High sides', 'Clear tube'] }, def: { sides: 1 } },
  hl: { name: 'Hills', icon: 'hl', opt: { n: ['2 hills', '3 hills', '4 hills'] }, def: { n: 1 } },
  jp: { name: 'Jump', icon: 'jp', opt: { gap: ['Small gap', 'Medium gap', 'Big gap'] }, def: { gap: 1 } },
  lp: { name: 'Loop', icon: 'lp', opt: { dir: ['Lean left', 'Lean right'] }, def: { dir: 0 } },
  fn: { name: 'Funnel', icon: 'fn', opt: { dir: ['Swirl left', 'Swirl right'] }, def: { dir: 0 } },
  pg: { name: 'Peg board', icon: 'pg', opt: { rows: ['5 rows', '7 rows', '9 rows'] }, def: { rows: 1 } },
};
export const ORDER = ['st', 'cv', 'sb', 'zz', 'sp', 'dr', 'hl', 'jp', 'lp', 'fn', 'pg'];
export function cleanPiece(p) {
  const d = PIECES[p && p.t]; if (!d) return null; const o = { t: p.t };
  for (const k in d.opt) { const v = p[k] | 0; o[k] = (v >= 0 && v < d.opt[k].length) ? v : d.def[k]; } return o;
}
export const newPiece = t => Object.assign({ t }, PIECES[t].def);

// a run packed into text, for saving and for links: two letters a piece, then one digit an option
export function pack(pieces) { return pieces.map(p => p.t + Object.keys(PIECES[p.t].opt).map(k => p[k]).join('')).join('-'); }
export function unpack(str) {
  const out = []; for (const part of String(str || '').split('-')) { const t = part.slice(0, 2), d = PIECES[t]; if (!d) continue; const p = { t }; Object.keys(d.opt).forEach((k, i) => p[k] = +part[2 + i] || 0); const c = cleanPiece(p); if (c) out.push(c); if (out.length >= 60) break; } return out;
}

const SLOPE = [0.026, 0.038, 0.062], LEN = [60, 120, 200], RAD = [15, 25, 40], ANG = [45, 90, 135, 180];
const VD = 70, SP0 = 13, SPG = 6.9; let LOOPRUN = 42, JUMPRUN = 14;
export const tune = (a, b) => { LOOPRUN = a; JUMPRUN = b; }; // the speed curves are banked for
const lerp = (a, b, t) => a + (b - a) * t;
const val = (v, t) => Array.isArray(v) ? lerp(v[0], v[1], t) : v;

function smooth(a, rad, i0, i1) { // box filter twice, with each sample's own radius, kept inside [i0, i1)
  for (let pass = 0; pass < 2; pass++) {
    const n = i1 - i0, pre = new Float64Array(n + 1); for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + a[i0 + i];
    const o = new Float64Array(n);
    for (let i = 0; i < n; i++) { const r = rad[i0 + i]; const lo = i - r, hi = i + r; let s = pre[clamp(hi + 1, 0, n)] - pre[clamp(lo, 0, n)]; if (lo < 0) s += -lo * a[i0]; if (hi > n - 1) s += (hi - n + 1) * a[i1 - 1]; o[i] = s / (2 * r + 1); }
    for (let i = 0; i < n; i++) a[i0 + i] = o[i];
  }
}

export function buildTrack(pieces, opt = {}) {
  const nM = clamp(opt.n || 8, 2, 9), cols = Math.min(nM, 5), w0 = Math.max(3.2, cols * (R + 0.09) + 0.35);
  const S = []; // micro steps
  const runs = [], bowls = [], pegs = [], caps = [], ranges = [];
  let pc = -1, pitBase = 0, runStart = 0;
  const add = (len, o) => {
    const n = Math.max(1, Math.round(len / DS));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, sec = o.sec || HIGH;
      S.push({ ky: o.k || 0, pit: pitBase + (o.pit !== undefined ? val(o.pit, t) : -Math.atan(val(o.slope || 0, t))), bank: o.bank === undefined ? 0 : o.bank, yo: o.yo || 0,
        kap: val(o.kap !== undefined ? o.kap : sec.kap, t), w: val(o.w !== undefined ? o.w : sec.w, t), h: val(o.h !== undefined ? o.h : sec.h, t), cov: val(o.cov !== undefined ? o.cov : sec.cov, t),
        solid: o.solid === 0 ? 0 : 1, pc, sm: o.sm || 10, sticky: o.sticky || 0, guide: o.guide || 0, mat: o.mat || (sec.cov ? 1 : 0) });
    }
  };
  const types = [], dirs = [];
  const begin = (t = 'x', d = 1) => { pc++; ranges[pc] = [S.length, S.length]; types[pc] = t; dirs[pc] = d; };
  const end = () => { ranges[pc][1] = S.length; };
  const breaks = []; // where one run stops and the next starts below a funnel

  // ---- the start: marbles line up behind a gate on a wide ramp that narrows into the gutter
  begin('start');
  const gateAt = 8 + Math.ceil(nM / cols) * (2 * R + 0.12);
  add(gateAt + 3, { slope: 0.13, sec: wide(w0, 2.2) });
  add(34, { slope: 0.12, kap: [0.004, 1 / GUT], w: [w0, HIGH.w], h: [2.2, HIGH.h], cov: 0 });
  add(10, { slope: 0.06 });
  end();
  const gateI = Math.round(gateAt / DS);

  for (const p0 of pieces) {
    const p = cleanPiece(p0); if (!p) continue;
    const sec = SIDES[p.sides === undefined ? 1 : p.sides], d = p.dir ? -1 : 1; // d = +1 turns left
    begin(p.t, d);
    if (p.t === 'st') add(LEN[p.len], { slope: SLOPE[p.slope], sec });
    else if (p.t === 'cv') { const r = RAD[p.rad], a = ANG[p.ang] * PI / 180; add(r * a, { k: d / r, slope: SLOPE[p.slope], bank: p.bank ? 'auto' : 0, sec }); }
    else if (p.t === 'sb') { const r = 22, a = 58 * PI / 180; add(r * a, { k: d / r, slope: 0.038, bank: 'auto', sec }); add(4, { slope: 0.038, sec }); add(r * a, { k: -d / r, slope: 0.038, bank: 'auto', sec }); }
    else if (p.t === 'zz') { const r = 12, a = 62 * PI / 180; add(r * a / 2, { k: d / r, slope: 0.04, bank: 'auto', sec }); for (let i = 0; i < 4; i++) add(r * a, { k: (i % 2 ? d : -d) / r, slope: 0.04, bank: 'auto', sec }); add(r * a / 2, { k: d / r, slope: 0.04, bank: 'auto', sec }); }
    else if (p.t === 'sp') { const n = p.turns + 1; for (let q = 0; q < n * 24; q++) { const r = SP0 + SPG * (q + .5) / 24; add(2 * PI * r / 24, { k: d / r, slope: q < 24 ? 0.075 : 0.05, bank: 'auto', sec }); } } // widens as it goes down, so every turn can be seen from above
    else if (p.t === 'dr') { add(34, { slope: 0.85, sec }); add(16, { slope: 0.05, sec }); }
    else if (p.t === 'hl') { for (let i = 0; i < p.n + 2; i++) { add(10, { slope: 0.55, sm: 6 }); add(9, { slope: -0.2, sm: 6 }); } add(8, { slope: 0.1 }); }
    else if (p.t === 'jp') {
      const gap = [8, 13, 18][p.gap], land = wide(6, 3.2);
      add(JUMPRUN + gap, { slope: 1.0, sm: 6 }); add(14, { pit: [-0.7, 0], sm: 5, guide: 1 }); add(8, { pit: [0, 0.2], sm: 4, guide: 1 }); add(1.5, { pit: 0.2, sm: 1, guide: 1 });
      add(gap, { pit: [0.2, -0.75], solid: 0, sm: 2, kap: land.kap, w: land.w, h: land.h });
      add(46, { pit: -0.42, sec: land, sm: 4 }); add(16, { slope: 0.14, kap: [land.kap, 1 / GUT], w: [land.w, HIGH.w], h: [land.h, HIGH.h] }); add(8, { slope: 0.08 });
    } else if (p.t === 'lp') {
      const Rl = 7, dl = 0.23 * d, tube = SIDES[2];
      add(8, { slope: 0.3, sec: tube }); add(18, { pit: [-0.29, -0.98], sec: tube, sm: 4 }); add(LOOPRUN - 10, { pit: -0.98, sec: tube, sm: 4 }); add(16, { pit: [-0.98, 0], sec: tube, sm: 4, k: dl / 16 });
      const n = Math.round(2 * PI * Rl / DS);
      for (let i = 0; i < n; i++) { const th = 2 * PI * (i + 0.5) / n; S.push({ ky: 0, pit: pitBase + th, bank: 0, yo: cos(th) < 0 ? -2 * dl : 0, kap: tube.kap, w: tube.w, h: 0, cov: 1, solid: 1, pc, sm: 1, sticky: 0, mat: 1 }); }
      pitBase += 2 * PI;
      add(8, { pit: [0, -0.1], sec: tube, sm: 3, k: -dl / 8 }); add(14, { slope: 0.1, sec: tube });
    } else if (p.t === 'fn') {
      add(12, { slope: 0.1, sec: HIGH }); breaks.push({ at: S.length, dir: d, pc });
      add(16, { slope: 0.22, kap: 1 / GUT, w: HIGH.w, h: [3.2, 0.5], cov: 0 }); add(8, { slope: 0.1 });
    } else if (p.t === 'pg') {
      const rows = 5 + 2 * p.rows, wd = wide(7.6, 2.4), L = rows * 4.6 + 4, i0 = S.length;
      add(14, { slope: 0.3, kap: [1 / GUT, wd.kap], w: [HIGH.w, wd.w], h: [HIGH.h, wd.h] });
      const f0 = S.length; add(L, { slope: 0.4, sec: wd });
      for (let r = 0; r < rows; r++) for (const x of (r % 2 ? [-7.25, -3.4, 0, 3.4, 7.25] : [-5.1, -1.7, 1.7, 5.1])) pegs.push({ i: f0 + Math.round((3 + r * 4.6) / DS), x, pc });
      add(22, { slope: 0.26, kap: [wd.kap, 1 / GUT], w: [wd.w, HIGH.w], h: [wd.h, HIGH.h] }); add(6, { slope: 0.1 });
    }
    end();
  }
  // ---- the finish: a line across the gutter, then a tray where they pile up
  begin('fin');
  add(22, { slope: 0.08 }); const finI = S.length - Math.round(8 / DS);
  const tray = wide(6.2, 2.6);
  add(12, { slope: 0.05, kap: [1 / GUT, tray.kap], w: [HIGH.w, tray.w], h: [HIGH.h, tray.h] });
  add(26, { slope: 0.0, sec: tray, sticky: 1 }); add(8, { slope: -0.12, sec: tray, sticky: 1 });
  end();

  // ---- smooth and integrate each run
  const N = S.length;
  const A = k => { const a = new Float64Array(N); for (let i = 0; i < N; i++) a[i] = S[i][k] === 'auto' ? 0 : S[i][k]; return a; };
  const ky = A('ky'), pit = A('pit'), kap = A('kap'), w = A('w'), h = A('h'), cov = A('cov'), bank = new Float64Array(N);
  const sm = new Int32Array(N), r3 = new Int32Array(N).fill(3), r12 = new Int32Array(N); for (let i = 0; i < N; i++) { sm[i] = S[i].sm; r12[i] = Math.min(12, S[i].sm + 2); }
  const cuts = [0, ...breaks.map(b => b.at), N];
  const T = { n: N, px: new Float64Array(N), py: new Float64Array(N), pz: new Float64Array(N), tx: new Float64Array(N), ty: new Float64Array(N), tz: new Float64Array(N),
    nx: new Float64Array(N), ny: new Float64Array(N), nz: new Float64Array(N), bx: new Float64Array(N), by: new Float64Array(N), bz: new Float64Array(N),
    kap, w, h, cov, solid: new Uint8Array(N), sticky: new Uint8Array(N), guide: new Uint8Array(N), pc: new Int16Array(N), mat: new Uint8Array(N), s: new Float64Array(N), run: new Int16Array(N), bankA: bank };
  let pos = [0, 0, 0], yaw = 0, sAcc = 0;
  for (let c = 0; c < cuts.length - 1; c++) {
    const i0 = cuts[c], i1 = cuts[c + 1]; runs.push([i0, i1]);
    smooth(ky, r3, i0, i1); smooth(pit, sm, i0, i1); smooth(kap, r12, i0, i1); smooth(w, r12, i0, i1); smooth(h, r12, i0, i1); smooth(cov, r12, i0, i1);
    for (let i = i0; i < i1; i++) bank[i] = S[i].bank === 'auto' ? clamp(Math.atan(VD * VD * ky[i] / G), -0.62, 0.62) : 0;
    smooth(bank, r12, i0, i1);
    for (let i = i0; i < i1; i++) {
      yaw += ky[i] * DS; const ps = yaw + S[i].yo, th = pit[i];
      const fx = cos(ps), fz = -sin(ps), Tx = cos(th) * fx, Ty = sin(th), Tz = cos(th) * fz;
      const n0x = sin(ps), n0z = cos(ps); // right
      const b0x = -n0z * Ty, b0y = n0z * Tx - n0x * Tz, b0z = n0x * Ty; // N0 x T
      const cb = cos(bank[i]), sb = sin(bank[i]);
      T.px[i] = pos[0]; T.py[i] = pos[1]; T.pz[i] = pos[2]; T.tx[i] = Tx; T.ty[i] = Ty; T.tz[i] = Tz;
      T.nx[i] = n0x * cb + b0x * sb; T.ny[i] = b0y * sb; T.nz[i] = n0z * cb + b0z * sb;
      T.bx[i] = b0x * cb - n0x * sb; T.by[i] = b0y * cb; T.bz[i] = b0z * cb - n0z * sb;
      T.solid[i] = S[i].solid; T.sticky[i] = S[i].sticky; T.guide[i] = S[i].guide || 0; T.pc[i] = S[i].pc; T.mat[i] = S[i].mat; T.run[i] = c; T.s[i] = sAcc; sAcc += DS;
      pos = [pos[0] + Tx * DS, pos[1] + Ty * DS, pos[2] + Tz * DS];
    }
    if (c < breaks.length) { // a funnel: the run ends on its rim; the next one starts under its hole
      const b = breaks[c], e = i1 - 1, fx = cos(yaw), fz = -sin(yaw), side = -b.dir; // side +1: bowl centre to the right
      const B = bowlShape();
      const cx = T.px[e] + fx * 1 + sin(yaw) * side * B.re, cz = T.pz[e] + fz * 1 + cos(yaw) * side * B.re;
      const y0 = T.py[e] - B.yAt(B.re) - 0.35;
      const bowl = { x: cx, z: cz, y0, dir: b.dir, pc: b.pc, entA: Math.atan2(T.pz[e] - cz, T.px[e] - cx), s0: sAcc, sLen: 70, endI: e, ...B };
      bowls.push(bowl); sAcc += bowl.sLen;
      pos = [cx - fx * 2.2, y0 - 9.5, cz - fz * 2.2];
      caps.push({ i: i1, dir: 1 });
    }
  }
  caps.push({ i: N - 1, dir: -1 }); caps.push({ i: 0, dir: 1 });
  // pegs in the world
  for (const p of pegs) { const i = p.i; p.px = T.px[i] + T.nx[i] * p.x; p.py = T.py[i] + T.ny[i] * p.x; p.pz = T.pz[i] + T.nz[i] * p.x; p.ax = T.bx[i]; p.ay = T.by[i]; p.az = T.bz[i]; p.r = 0.42; p.h = 2.2; }
  // lift everything so the lowest point clears the table
  let lo = 1e9; for (let i = 0; i < N; i++) lo = Math.min(lo, T.py[i] - (T.by[i] < 0 ? 2 * GUT : 0)); for (const b of bowls) lo = Math.min(lo, b.y0 - 6);
  const lift = 9 - lo; for (let i = 0; i < N; i++) T.py[i] += lift; for (const b of bowls) b.y0 += lift; for (const p of pegs) p.py += lift;
  // good places to watch from: the middle of a spiral, the side of a loop
  T.types = types; T.views = {};
  types.forEach((t, k) => { const r = ranges[k]; if (t === 'sp') { const i = r[0] + 2, l = Math.hypot(T.nx[i], T.nz[i]) || 1, x = T.px[i] - dirs[k] * SP0 * T.nx[i] / l, z = T.pz[i] - dirs[k] * SP0 * T.nz[i] / l; let rm = 0; for (let j = r[0]; j < r[1]; j += 4) rm = Math.max(rm, Math.hypot(T.px[j] - x, T.pz[j] - z)); T.views[k] = { t, x, z, y: T.py[i], rm }; }
    if (t === 'lp') { let top = r[0]; for (let i = r[0]; i < r[1]; i++) if (T.by[i] < T.by[top]) top = i; const i0 = r[0] + 4, l = Math.hypot(T.nx[i0], T.nz[i0]) || 1, sd = -dirs[k]; T.views[k] = { t, x: T.px[top] + sd * 36 * T.nx[i0] / l, y: T.py[top] - 5, z: T.pz[top] + sd * 36 * T.nz[i0] / l, cx: T.px[top], cy: T.py[top] - 7, cz: T.pz[top] }; } });
  T.runs = runs; T.bowls = bowls; T.pegs = pegs; T.caps = caps; T.ranges = ranges; T.gateI = gateI; T.finI = finI; T.len = sAcc; T.finS = T.s[finI]; T.cols = cols; T.nM = nM;
  T.grid = makeGrid(T); T.clash = findClash(T); T.box = bounds(T);
  return T;
}

// the funnel: the top inside quarter of a doughnut, a flat rim round it, and a hole down the middle
export function bowlShape() {
  const rh = 2.5, Ra = 12, rc = rh + Ra, a1 = 1.33, r1 = rc - Ra * cos(a1), y1 = Ra * sin(a1), rR = 17, yR = y1 + (rR - r1) * 0.16, re = rR - GUT - 0.3;
  return { rh, Ra, rc, a1, r1, y1, rR, yR, re, wall: 3.4, yAt: r => r >= r1 ? y1 + (r - r1) * 0.16 : (r <= rh ? -4 : Math.sqrt(Math.max(0, Ra * Ra - (rc - r) * (rc - r)))) };
}

function makeGrid(T) {
  const C = 7, m = new Map(); const key = (x, y, z) => ((Math.floor(x / C) + 512) * 1024 + (Math.floor(y / C) + 512)) * 1024 + (Math.floor(z / C) + 512);
  for (let i = 0; i < T.n; i += 2) { const k = key(T.px[i], T.py[i], T.pz[i]); let a = m.get(k); if (!a) m.set(k, a = []); a.push(i); }
  return { C, m, key };
}
// the nearest sample to a point, or -1 when nothing is within reach
export function nearest(T, x, y, z, reach = 11) {
  const g = T.grid, C = g.C; let best = -1, bd = reach * reach;
  const cx = Math.floor(x / C), cy = Math.floor(y / C), cz = Math.floor(z / C), k = Math.ceil(reach / C);
  for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) for (let c = -k; c <= k; c++) {
    const arr = g.m.get(((cx + a + 512) * 1024 + (cy + b + 512)) * 1024 + (cz + c + 512)); if (!arr) continue;
    for (const i of arr) { const dx = T.px[i] - x, dy = T.py[i] - y, dz = T.pz[i] - z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = i; } }
  }
  return best;
}
// pieces that run into each other: pairs of piece numbers
function findClash(T) {
  const out = new Map();
  for (let i = 0; i < T.n; i += 3) {
    const g = T.grid, C = g.C, x = T.px[i], y = T.py[i], z = T.pz[i], cx = Math.floor(x / C), cy = Math.floor(y / C), cz = Math.floor(z / C);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const arr = g.m.get(((cx + a + 512) * 1024 + (cy + b + 512)) * 1024 + (cz + c + 512)); if (!arr) continue;
      for (const j of arr) {
        if (j <= i + 50 || T.pc[j] === T.pc[i]) continue;
        const dx = T.px[j] - x, dz = T.pz[j] - z, dy = Math.abs(T.py[j] - y), hd = Math.hypot(dx, dz);
        if (hd < T.w[i] + T.w[j] + 0.8 && dy < 4.6) { const a2 = T.pc[i], b2 = T.pc[j]; if (b2 - a2 > 1 || hd < 2) out.set(a2 + ':' + b2, [a2, b2]); }
      }
    }
  }
  for (const bw of T.bowls) for (let i = 0; i < T.n; i += 3) { // a bowl against the rest of the run
    if (Math.abs(T.pc[i] - bw.pc) <= 1) continue; const hd = Math.hypot(T.px[i] - bw.x, T.pz[i] - bw.z), dy = T.py[i] - bw.y0;
    if (hd < bw.rR + T.w[i] + 0.8 && dy > -8 && dy < bw.yR + bw.wall + 4) { const a2 = Math.min(bw.pc, T.pc[i]), b2 = Math.max(bw.pc, T.pc[i]); out.set(a2 + ':' + b2, [a2, b2]); }
  }
  return [...out.values()];
}
function bounds(T) {
  const b = { x0: 1e9, x1: -1e9, y0: 0, y1: -1e9, z0: 1e9, z1: -1e9 };
  for (let i = 0; i < T.n; i += 4) { b.x0 = Math.min(b.x0, T.px[i]); b.x1 = Math.max(b.x1, T.px[i]); b.y1 = Math.max(b.y1, T.py[i]); b.z0 = Math.min(b.z0, T.pz[i]); b.z1 = Math.max(b.z1, T.pz[i]); }
  for (const w of T.bowls) { b.x0 = Math.min(b.x0, w.x - w.rR); b.x1 = Math.max(b.x1, w.x + w.rR); b.z0 = Math.min(b.z0, w.z - w.rR); b.z1 = Math.max(b.z1, w.z + w.rR); }
  return b;
}

// the inside outline of a cross section, as points (x across, y up), left to right. Used to draw the run.
export function profile(kap, w, h, cov, n = 12) {
  const Rf = 1 / kap; let al = Math.asin(Math.min(1, w * kap)); if (cov > 0) al += cov * (PI - al);
  const pts = []; if (h > 0.04 && cov < 0.02) pts.push([-Rf * sin(al), Rf - Rf * cos(al) + h]);
  for (let i = 0; i <= n; i++) { const a = -al + 2 * al * i / n; pts.push([Rf * sin(a), Rf - Rf * cos(a)]); }
  if (h > 0.04 && cov < 0.02) pts.push([Rf * sin(al), Rf - Rf * cos(al) + h]);
  return pts;
}

// where a marble at (x, y) in the cross section touches the walls. Fills out[] with nx, ny, depth triples; returns how many.
export function touch(x, y, kap, w, h, cov, out) {
  const Rf = 1 / kap, Rm = Rf + SH, lim = R + SH; let al = Math.asin(Math.min(1, w * kap)); if (cov > 0) al += cov * (PI - al);
  let n = 0; const dx = x, dy = y - Rf, d = Math.hypot(dx, dy) || 1e-9, a = Math.atan2(dx, -dy);
  if (Math.abs(a) <= al) { const gap = d - Rm, dist = Math.abs(gap); if (dist < lim) { const sg = gap < 0 ? -1 : 1; out[0] = sg * dx / d; out[1] = sg * dy / d; out[2] = lim - dist; n = 1; } }
  if (cov < 0.999) {
    const hh = cov < 0.02 ? h : 0;
    for (let sd = -1; sd <= 1; sd += 2) {
      const ex = sd * Rm * sin(al), ey = Rf - Rm * cos(al), t = hh > 0.04 ? clamp(y - ey, 0, hh) : 0;
      if (t === 0 && Math.abs(a) <= al) continue; // the arc already answers for its own end
      const qx = x - ex, qy = y - (ey + t), q = Math.hypot(qx, qy) || 1e-9;
      if (q < lim) { out[n * 3] = qx / q; out[n * 3 + 1] = qy / q; out[n * 3 + 2] = lim - q; n++; }
    }
  }
  return n;
}

// ---- ready-made runs and a random one
export const TEMPLATES = [
  { name: 'First Run', blurb: 'Turns, a drop and some hills. A good place to start.', p: 'st111-cv011111-st101-cv111111-dr1-cv031111-st011-sb01-cv111111-hl1-cv011111-st111' },
  { name: 'The Corkscrew', blurb: 'Three spirals, a jump and a zigzag.', p: 'st011-sp011-st001-cv011111-jp1-st001-cv111111-sp111-st011-zz01-cv011111-sp001-st011-cv131111-hl1-st011' },
  { name: 'Plinko Alley', blurb: 'Four peg boards shuffle the order every time.', p: 'st011-pg1-cv011111-st001-pg2-cv131111-sb01-pg0-cv011111-hl1-st011-cv111111-pg1-sb11-st011' },
  { name: 'Whirlpool', blurb: 'Four funnels. Anybody can come out first.', p: 'st011-cv011111-fn0-st001-zz01-fn1-cv111111-st011-sp011-fn0-st011-cv031111-sb01-fn1-st011' },
  { name: 'Loop de Loop', blurb: 'Three loops, a jump and hills.', p: 'st011-cv001111-lp0-st001-cv111111-hl1-cv031111-st011-lp1-st001-sb11-jp1-st101-cv011111-lp0-st001-cv131111-st011' },
  { name: 'The Works', blurb: 'One of everything, and then some. The long one.', p: 'st011-cv011111-pg1-sb01-dr1-st101-cv121111-st001-fn0-zz01-jp1-st101-cv021111-sp011-st001-lp0-st001-cv111111-hl1-cv031111-pg0-sb11-fn1-st011-sp111-st011' },
];
export function randomRun(rnd = Math.random) {
  const pick = a => a[Math.floor(rnd() * a.length)], out = [newPiece('st')]; let turn = 0;
  const n = 7 + Math.floor(rnd() * 5), pool = ['cv', 'cv', 'cv', 'sb', 'zz', 'sp', 'dr', 'hl', 'jp', 'lp', 'fn', 'pg', 'st'];
  for (let i = 0; i < n; i++) {
    const t = pick(pool), p = newPiece(t);
    if ('dir' in p) { p.dir = turn > 0 ? 1 : turn < 0 ? 0 : (rnd() < 0.5 ? 0 : 1); if (t === 'cv') { p.ang = Math.floor(rnd() * 4); p.rad = Math.floor(rnd() * 3); turn += (p.dir ? -1 : 1) * (p.ang + 1); } else if (t === 'sp') { p.turns = Math.floor(rnd() * 2); } }
    if (t === 'st') { p.len = Math.floor(rnd() * 2); p.slope = Math.floor(rnd() * 3); }
    if ('sides' in p && rnd() < 0.2) p.sides = 2;
    out.push(p);
  }
  out.push(newPiece('st')); return out;
}
