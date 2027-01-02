// Aggie Run Builder: the board. A run is one long tilted board with a rail down each side, made of sections laid end to end
// (a river, diamond blocks, pegs, slanted bars, a turntable...). Marbles roll free across the whole width and bounce off
// whatever stands on it. This file turns a list of sections into shapes: what to draw and what a marble can hit.
// Pure math, no drawing: it also runs under Node for tests. Units are centimetres; x runs across the board, y down it.
export const R = 0.96, HW = 15, G = 981, TILT = 3.2 * Math.PI / 180, RAILW = 1.8, RAILH = 3.2;
const PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const EDGE = HW + .3; // shapes that touch a rail run a little way into it

export const PAINT = { blue: '#2463d8', yellow: '#f4c513', orange: '#f28316', red: '#d42a22', green: '#2f9d3c', purple: '#6b42b8', pink: '#f193ab', teal: '#17a5a0', white: '#f2efe6', black: '#19191b', river: '#4a93e6', lava: '#ee5a1c', moss: '#58b04a' };
const WARM = [PAINT.yellow, PAINT.orange, PAINT.red], COOL = [PAINT.blue, PAINT.teal, PAINT.purple], RAINBOW = [PAINT.blue, PAINT.yellow, PAINT.orange, PAINT.red, PAINT.green, PAINT.purple, PAINT.pink];

// ---------------------------------------------------------------- shapes a section is made of
function ctx() { return { polys: [], pegs: [], decals: [], zones: [], dots: [], mounds: [], tufts: [], own: [], movers: [] }; }
// a block standing on the board: its outline, how tall, what its top and sides are made of, and whether marbles hit it
function poly(S, pts, o = {}) { const p = { pts, h: o.h ?? 1.9, top: o.top ?? 'pine', side: o.side ?? 'pine', bev: o.bev ?? .16, col: o.col !== false, base: o.base || 0, e: o.e ?? .42 }; if (o.hide) p.hide = 1; if (o.mdl) p.mdl = o.mdl; if (o.wall) p.wall = 1; S.polys.push(p); return p; }
const peg = (S, x, y, r, o = {}) => S.pegs.push({ x, y, r, h: o.h ?? 2.3, cap: o.cap ?? PAINT.black, kind: o.kind || 'peg', e: o.e ?? .45, own: o.own, b: o.b || 0, sh: o.sh, off: o.off });
const decal = (S, pts, col, o = {}) => S.decals.push({ pts, col, ...o });
const dot = (S, x, y, r, col, h) => S.dots.push({ x, y, r, col, h });
function path(x, y, a) { // a line drawn by walking: straight for a while, then round a bend
  const P = { pts: [[x, y]], x, y, a, arcs: [] };
  P.line = len => { const n = Math.max(1, Math.round(len / .4)); for (let i = 0; i < n; i++) { P.x += Math.cos(P.a) * len / n; P.y += Math.sin(P.a) * len / n; P.pts.push([P.x, P.y]); } return P; };
  P.arc = (da, r) => { const sg = Math.sign(da), cx = P.x - Math.sin(P.a) * r * sg, cy = P.y + Math.cos(P.a) * r * sg; P.arcs.push({ cx, cy, r, a0: P.a, da }); const n = Math.max(2, Math.ceil(Math.abs(da) * r / .3)); for (let i = 0; i < n; i++) { const a0 = P.a; P.a += da / n; const am = (a0 + P.a) / 2, d = 2 * r * Math.sin(Math.abs(da / n) / 2); P.x += Math.cos(am) * d; P.y += Math.sin(am) * d; P.pts.push([P.x, P.y]); } return P; };
  P.toX = x1 => P.line(Math.abs((x1 - P.x) / Math.cos(P.a)));
  return P;
}
function offset(pts, d) { // the same line, moved sideways by d
  const o = [], n = pts.length;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; o.push([pts[i][0] - ty * d, pts[i][1] + tx * d]); }
  return o;
}
function strip(S, pts, w, o) { const a = offset(pts, w / 2), b = offset(pts, -w / 2).reverse(); return poly(S, a.concat(b), o); }
// a channel winding down the board: the wood either side of it, from each rail in to the channel's edge
function banks(S, C, cw, o) {
  const cv = (q, i, a) => o.carve ? [q[0], q[1], o.carve * Math.max(.34, .78 + .34 * Math.sin(i * .11 + q[0]) + .26 * Math.sin(i * .29) + .2 * Math.sin(i * .61 + 1.3)) * sstep(0, 9, i) * sstep(0, 9, a.length - 1 - i)] : q;
  const L = offset(C, cw).map(cv), Rr = offset(C, -cw).map(cv), yl = L[L.length - 1][1], yr = Rr[Rr.length - 1][1], y1 = Math.max(yl, yr);
  const a = poly(S, [[-EDGE, 1], ...L, [L[L.length - 1][0], y1], [-EDGE, y1]], o), b = poly(S, [[EDGE, 1], ...Rr, [Rr[Rr.length - 1][0], y1], [EDGE, y1]], o);
  return { L, R: Rr, y1, a, b };
}
function inPoly(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function edgeDist(pts, x, y) { let best = 1e9; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[j], b = pts[i]; if (Math.abs(a[0]) >= HW && Math.abs(b[0]) >= HW) continue; const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best) best = d; } return Math.min(best, HW + .6 - Math.abs(x)); }
// rounded hills carved on top of a wide piece of wood (drawn only; marbles never reach them)
function hills(S, P, max, minR) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  let cand = []; for (let x = Math.max(x0, -HW) + .6; x < Math.min(x1, HW); x += 1.2) for (let y = y0 + .6; y < y1; y += 1.2) if (inPoly(P.pts, x, y)) { const d = edgeDist(P.pts, x, y); if (d > minR) cand.push([x, y, d]); }
  cand.sort((a, b) => b[2] - a[2]); let n = 0;
  while (cand.length && n < max) { const c = cand[0], r = Math.min(c[2] - .35, 6.5); S.mounds.push({ x: c[0], y: c[1], r, h: P.h }); n++; cand = cand.filter(q => Math.hypot(q[0] - c[0], q[1] - c[1]) > r * .9 + Math.min(q[2], 6.5) * .35); }
}
function grass(S, P, n, seed) { let s = seed; const rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let k = 0, got = 0; k < n * 30 && got < n; k++) { const x = lerp(Math.max(x0, -HW + .5), Math.min(x1, HW - .5), rnd()), y = lerp(y0, y1, rnd()); if (inPoly(P.pts, x, y) && edgeDist(P.pts, x, y) > 1.1) { S.tufts.push({ x, y, h: P.h, s: .7 + rnd() * .6 }); got++; } } }


// ---------------------------------------------------------------- pieces you place yourself
// A "Build your own" section is an empty stretch of board with loose pieces put on it by hand. Each piece is seven characters
// of the section's text: what it is, its colour and which photo of it (one character), where (two characters across, two down,
// in twentieths of a centimetre), and how far it is turned (one character, steps of 15 degrees).
const arcP = (cx, cy, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(a + (b - a) * i / n), cy + r * Math.sin(a + (b - a) * i / n)]);
export const OWN = {
  b: { name: 'Block', pts: [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]], a: 3 },
  r: { name: 'Triangle', pts: [[0, -3.6], [3.6, 2.4], [-3.6, 2.4]], a: 0 },
  q: { name: 'Curve', pts: [[-2.6, -2.6], ...arcP(-2.6, -2.6, 6, 0, PI / 2, 18)], a: 12 },
  h: { name: 'Half-round', pts: arcP(0, 1.9, 4.2, PI, 2 * PI, 24), a: 0 },
  s: { name: 'Short bar', pts: [[-3.8, -1], [3.8, -1], [3.8, 1], [-3.8, 1]], a: 2 },
  l: { name: 'Long bar', pts: [[-7, -1], [7, -1], [7, 1], [-7, 1]], a: 1 },
  p: { name: 'Peg', r: 1.3, a: 0 },
  u: { name: 'Bumper', r: 2.3, a: 0 },
};
for (const k in OWN) { const d = OWN[k]; d.rad = d.r || Math.max(...d.pts.map(q => Math.hypot(q[0], q[1]))); }
export const OWN_ORDER = ['b', 'r', 'q', 'h', 's', 'l', 'p', 'u'];
export const OWN_COLS = [['Pine', 'pine'], ['Red', PAINT.red], ['Blue', PAINT.blue], ['Yellow', PAINT.yellow], ['Green', PAINT.green], ['Orange', PAINT.orange], ['Purple', PAINT.purple], ['Black', PAINT.black], ['White', PAINT.white]];
export const OWN_CAPS = [['Black', PAINT.black], ['White', PAINT.white], ['Red', PAINT.red], ['Yellow', PAINT.yellow], ['Blue', PAINT.blue], ['Green', PAINT.green]];
export const OWN_MAX = 30, OWN_LEN = [26, 40];
const B36 = '0123456789abcdefghijklmnopqrstuvwxyz', b2 = n => B36[Math.floor(n / 36)] + B36[n % 36];
export function ownClamp(it, len) { const d = OWN[it.k], pad = d.rad + .3; it.x = clamp(Math.round(it.x * 20) / 20, -HW, HW); it.y = clamp(Math.round(it.y * 20) / 20, Math.min(pad, len / 2), Math.max(len - pad, len / 2)); it.a = ((Math.round(it.a) % 24) + 24) % 24; const nc = (d.r ? OWN_CAPS : OWN_COLS).length; it.c = clamp(it.c | 0, 0, nc - 1); it.v = clamp(it.v | 0, 0, 2); return it; }
export function ownList(x, len = OWN_LEN[1]) { // the text of a section, as a list of pieces
  const out = [], s = String(x || '');
  for (let i = 0; i + 7 <= s.length && out.length < OWN_MAX; i += 7) { const k = s[i], n = z => B36.indexOf(s[i + z]); if (!OWN[k]) continue; const cv = n(1), xs = n(2) * 36 + n(3), ys = n(4) * 36 + n(5), a = n(6); if (cv < 0 || n(2) < 0 || n(3) < 0 || n(4) < 0 || n(5) < 0 || a < 0) continue; out.push(ownClamp({ k, c: Math.floor(cv / 3), v: cv % 3, x: xs / 20 - HW, y: ys / 20, a }, len)); }
  return out;
}
export function ownText(list) { return list.slice(0, OWN_MAX).map(it => it.k + B36[it.c * 3 + it.v] + b2(Math.round((it.x + HW) * 20)) + b2(Math.round(it.y * 20)) + B36[it.a]).join(''); }
export function ownHit(it, x, y, pad = .8) { // is this spot on the piece, or within a finger's width of it?
  const d = OWN[it.k]; if (d.r) return Math.hypot(x - it.x, y - it.y) <= d.r + pad; const P = ownPts(it); if (inPoly(P, x, y)) return true;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) <= pad) return true; } return false; }
export function ownPts(it) { const d = OWN[it.k], a = it.a * PI / 12, c = Math.cos(a), s = Math.sin(a); return d.pts.map(q => [it.x + q[0] * c - q[1] * s, it.y + q[0] * s + q[1] * c]); }

// ---------------------------------------------------------------- the sections
// Every sloping edge a marble can come to rest against leans at least 12 degrees, so nothing ever sits still on it.
export const PIECES = {
  ow: { name: 'Build your own', blurb: 'An empty stretch of board: put the blocks, bars, pegs and bumpers on it yourself', own: true, opt: { s: ['Short', 'Long'] }, def: { s: 1, x: '' },
    build(S, p) {
      const len = OWN_LEN[p.s ? 1 : 0];
      ownList(p.x, len).forEach((it, i) => { const d = OWN[it.k]; it.i = i; S.own.push(it);
        if (d.r) peg(S, it.x, it.y, d.r, it.k === 'u' ? { kind: 'bumper', e: .78, h: 2.4, cap: OWN_CAPS[it.c][1], own: 1 } : { cap: OWN_CAPS[it.c][1], own: 1 });
        else poly(S, ownPts(it), { h: it.k === 's' || it.k === 'l' ? 2.2 : 2, top: 'own', bev: .1 }).own = i; });
      return len;
    } },
  rv: { name: 'River', blurb: 'A painted river winding between carved hills', opt: { s: ['Short', 'Long'], c: ['Blue', 'Lava', 'Green'], m: ['Left first', 'Right first'] }, def: { s: 1, c: 0, m: 0 },
    build(S, p) {
      const P = 40, H = 1.12, per = p.s ? 2 : 1, cw = 2.8, pts = []; let x = 0, y = 8.5, xmin = 0, xmax = 0;
      for (let s = 0; s <= per * P + 1e-6; s += .3) { pts.push([x, y]); const a = PI / 2 + H * Math.sin(2 * PI * s / P); x += Math.cos(a) * .3; y += Math.sin(a) * .3; xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); }
      const sh = -(xmin + xmax) / 2, C = pts.map(q => [q[0] + sh, q[1]]); C.push([C[C.length - 1][0], C[C.length - 1][1] + 1.2]);
      const o = { h: 2.3, top: 'burn', bev: .1, carve: 2.25 }, B = banks(S, C, cw, o), col = [PAINT.river, PAINT.lava, PAINT.moss][p.c];
      decal(S, offset(C, cw + .4).concat(offset(C, -cw - .4).reverse()), col, { gloss: 1 });
      return B.y1 + 2;
    } },
  dm: { name: 'Diamonds', blurb: 'Rows of pine blocks, the middle ones painted', opt: { s: ['4 rows', '7 rows'], p: ['Painted', 'Plain pine'] }, def: { s: 1, p: 0 },
    build(S, p) {
      const rows = p.s ? 7 : 4, d = 3.4;
      const dia = (cx, cy, top) => { poly(S, [[cx, cy - d], [cx + d, cy], [cx, cy + d], [cx - d, cy]], { top, bev: .07, h: 2.1 }); };
      for (let i = 0; i < rows; i++) { const y = 5 + i * 6;
        if (i % 2 === 0) { dia(0, y, p.p ? 'pine' : RAINBOW[(i / 2) % RAINBOW.length]); dia(-9.2, y, 'pine'); dia(9.2, y, 'pine'); }
        else { dia(-4.6, y, 'pine'); dia(4.6, y, 'pine'); for (const s of [-1, 1]) poly(S, [[s * EDGE, y - 3.8], [s * 11.4, y], [s * EDGE, y + 3.8]], { bev: .07, h: 2.1 }); } }
      return 5 + (rows - 1) * 6 + 6;
    } },
  is: { name: 'Islands', blurb: 'Wavy channels round big painted islands', opt: { n: ['2 islands', '3 islands'], c: ['Warm', 'Cool'] }, def: { n: 1, c: 0 },
    build(S, p) {
      const n = p.n ? 3 : 2, len = 17, gap = 19, W = 9, cols = p.c ? COOL : WARM, yEnd = 4 + n * gap - 1;
      const w = t => t <= 0 || t >= 1 ? 0 : W * Math.pow(Math.sin(PI * t), .6) * (.78 - .22 * Math.cos(4 * PI * t)), wAt = y => { let m = 0; for (let k = 0; k < n; k++) m = Math.max(m, w((y - 4 - k * gap) / len)); return m; };
      for (let k = 0; k < n; k++) { const y0 = 4 + k * gap, a = [], b = []; for (let i = 0; i <= 44; i++) { const t = i / 44, ww = w(t); a.push([ww, y0 + t * len]); if (i > 0 && i < 44) b.push([-ww, y0 + t * len]); } poly(S, a.concat(b.reverse()), { top: cols[k % 3], h: 1.9, bev: .22 }); }
      const raw = []; for (let y = .5; y <= yEnd + 1e-6; y += .5) raw.push(lerp(EDGE, clamp(wAt(y) + 3.5, 6.5, EDGE), sstep(.5, 7, y)));
      const edge = raw.map((v, i) => { let s = 0, c = 0; for (let j = -3; j <= 3; j++) if (raw[i + j] !== undefined) { s += raw[i + j]; c++; } return s / c; });
      for (const sd of [-1, 1]) { const pts = [[sd * EDGE, .5]]; edge.forEach((v, i) => pts.push([sd * Math.min(v, EDGE), .5 + i * .5])); pts.push([sd * EDGE, yEnd]); poly(S, pts, { top: 'pine', bev: .22 }); }
      return yEnd + 2;
    } },
  tr: { name: 'Triangles', blurb: 'Big painted triangles that send them side to side', opt: { n: ['3 triangles', '5 triangles'], c: ['Bright', 'Red and black'], m: ['Left first', 'Right first'] }, def: { n: 0, c: 0, m: 0 },
    build(S, p) {
      const n = p.n ? 5 : 3, cols = p.c ? [PAINT.red, PAINT.black] : [PAINT.red, PAINT.orange, PAINT.green, PAINT.blue, PAINT.yellow], cols2 = p.c ? [PAINT.black, PAINT.red] : [PAINT.yellow, PAINT.white, PAINT.yellow, PAINT.orange, PAINT.red];
      for (let k = 0; k < n; k++) { const s = k % 2 ? 1 : -1, y = 3 + k * 12, A = [s * EDGE, y], Bp = [-s * 2.5, y + 9.5], Cc = [s * EDGE, y + 12.5];
        poly(S, [A, Bp, Cc], { top: cols[k % cols.length], bev: .2 });
        const gx = s * EDGE, gy = y + 7.5, sc = q => [gx + (q[0] - gx) * .52, gy + (q[1] - gy) * .52]; poly(S, [sc(A), sc(Bp), sc(Cc)], { top: cols2[k % cols2.length], base: 1.9, h: .03, bev: 0, col: false }); }
      return 3 + n * 12 + 4;
    } },
  pg: { name: 'Pegs', blurb: 'A field of round pegs to rattle through', opt: { s: ['5 rows', '9 rows'], c: ['Black and white', 'Colours'] }, def: { s: 0, c: 0 },
    build(S, p) {
      const rows = p.s ? 9 : 5;
      for (let i = 0; i < rows; i++) { const y = 5 + i * 4.6, cap = k => p.c ? RAINBOW[(i + k + 7) % RAINBOW.length] : ((i + k) % 2 ? PAINT.white : PAINT.black);
        if (i % 2 === 0) [-10, -5, 0, 5, 10].forEach((x, k) => peg(S, x, y, 1.3, { cap: cap(k) }));
        else { [-7.5, -2.5, 2.5, 7.5].forEach((x, k) => peg(S, x, y, 1.3, { cap: cap(k) })); peg(S, -HW - .2, y, 1.5, { cap: cap(1) }); peg(S, HW + .2, y, 1.5, { cap: cap(0) }); } }
      return 5 + (rows - 1) * 4.6 + 5;
    } },
  sl: { name: 'Slats', blurb: 'Slanted slats: into the middle, out to the sides', opt: { n: ['3 rows', '5 rows'] }, def: { n: 0 },
    build(S, p) {
      const n = p.n ? 5 : 3; let y = 3;
      const caps = (x0, y0, x1, y1, k) => { dot(S, lerp(x0, x1, .22), lerp(y0, y1, .22) + .85, .55, k ? PAINT.white : PAINT.black, 1.92); dot(S, lerp(x0, x1, .78), lerp(y0, y1, .78) + .85, .55, k ? PAINT.black : PAINT.white, 1.92); };
      for (let i = 0; i < n; i++) {
        if (i % 2 === 0) { poly(S, [[-EDGE, y], [-1.9, y + 6.8], [-1.9, y + 8.5], [-EDGE, y + 1.7]], { bev: .18 }); poly(S, [[EDGE, y], [EDGE, y + 1.7], [1.9, y + 8.5], [1.9, y + 6.8]], { bev: .18 }); caps(-14, y + .6, -1.9, y + 6.8, 0); caps(14, y + .6, 1.9, y + 6.8, 1); y += 11; }
        else { poly(S, [[0, y], [11.3, y + 5.8], [11.3, y + 7.5], [0, y + 1.7], [-11.3, y + 7.5], [-11.3, y + 5.8]], { bev: .18 }); caps(0, y, 11.3, y + 5.8, 1); caps(0, y, -11.3, y + 5.8, 0); y += 9.5; } }
      return y + 1;
    } },
  br: { name: 'Bars', blurb: 'Long red and black bars: all the way across, then back', opt: { n: ['3 bars', '5 bars'], a: ['Gentle', 'Steep'], m: ['Left first', 'Right first'] }, def: { n: 0, a: 0, m: 0 },
    build(S, p) {
      const n = p.n ? 5 : 3, ang = (p.a ? 22 : 14.5) * PI / 180, rise = (EDGE + 6.5) * Math.tan(ang), th = 2 / Math.cos(ang); let y = 3.5;
      for (let k = 0; k < n; k++) { const s = k % 2 ? 1 : -1; poly(S, [[s * EDGE, y], [-s * 6.5, y + rise], [-s * 6.5, y + rise + th], [s * EDGE, y + th]], { top: k % 2 ? 'carbon' : PAINT.red, h: 2.2, bev: .18 }); y += rise + 2.6; }
      return y + th + 1.5;
    } },
  tt: { name: 'Turntable', blurb: 'A spinning disc that throws them sideways', opt: { v: ['Slow', 'Fast'], d: ['Clockwise', 'Anticlockwise'] }, def: { v: 0, d: 0 },
    build(S, p) {
      const cy = 19, rr = 12.5, ga = 42 * PI / 180, gb = 13 * PI / 180;
      for (const sd of [-1, 1]) { const pts = [[sd * EDGE, 1]]; for (let i = 0; i <= 40; i++) { const f = lerp(ga, PI - gb, i / 40); pts.push([sd * rr * Math.sin(f), cy - rr * Math.cos(f)]); } const xe = rr * Math.sin(gb); pts.push([sd * xe, 35.5], [sd * EDGE, 35.5]); poly(S, pts, { top: 'pine', h: 2.1, bev: .18 }); }
      S.zones.push({ x: 0, y: cy, r: rr, w: (p.v ? 18 : 10) * (p.d ? -1 : 1) });
      return 37.5;
    } },
  ln: { name: 'Lanes', blurb: 'Three zigzag lanes between painted blocks', opt: { s: ['Short', 'Long'] }, def: { s: 0 },
    build(S, p) {
      const k = p.s ? 8 : 4, per = 4.5, y0 = 6, yEnd = y0 + k * per, xc = [-7.6, 0, 7.6], hw = 1.75, zig = i => (i % 2 ? 1.5 : -1.5);
      const edge = base => { const o = []; for (let i = 0; i <= k; i++) o.push([base + zig(i), y0 + i * per]); return o; };
      poly(S, [[-EDGE, 1], ...edge(xc[0] - hw), [-EDGE, yEnd]], { top: PAINT.blue, bev: .2 }); poly(S, [[EDGE, 1], ...edge(xc[2] + hw), [EDGE, yEnd]], { top: PAINT.green, bev: .2 });
      for (let j = 0; j < 2; j++) { const a = edge(xc[j] + hw), b = edge(xc[j + 1] - hw); poly(S, [[(a[0][0] + b[0][0]) / 2, 1.5], ...b, ...a.reverse()], { top: 'pine', bev: .2 }); }
      return yEnd + 2;
    } },
  ac: { name: 'Clear guides', blurb: 'See-through walls and a clear post', opt: { m: ['Left first', 'Right first'] }, def: { m: 0 },
    build(S) {
      const o = { top: 'clear', side: 'clear', h: 2.6, bev: 0, e: .5 };
      for (const sd of [-1, 1]) { const a = []; for (let i = 0; i <= 30; i++) { const f = lerp(-PI / 2 - .05, PI / 2 + .05, i / 30); a.push([sd * (HW + .1 - 6.5 * Math.cos(f)), 9 + 6.5 * Math.sin(f)]); } strip(S, a, .5, o); }
      peg(S, 0, 10, 2.6, { kind: 'clear', h: 2.6, e: .5 });
      strip(S, [[-EDGE, 20], [-2.3, 37]], .5, o); strip(S, [[EDGE, 22.5], [2.3, 37]], .5, o);
      return 40;
    } },
  sn: { name: 'Snake', blurb: 'A slow snaking channel with painted bends', opt: { n: ['3 bends', '5 bends'], c: ['Red', 'Green', 'Blue'], m: ['Left first', 'Right first'] }, def: { n: 0, c: 0, m: 0 },
    build(S, p) {
      const n = p.n ? 5 : 3, al = 14 * PI / 180, r = 3.2, cw = 2.2, xT = 7.6, col = [PAINT.red, PAINT.green, PAINT.blue][p.c];
      const P = path(0, 7, PI / 2).line(1).arc(-(PI / 2 - al), r);
      for (let k = 0; k < n; k++) { const s = k % 2 ? -1 : 1; P.toX(s * xT).arc(s * (PI - 2 * al), r); }
      const s = n % 2 ? -1 : 1; P.toX(-s * 2.4).arc(s * (PI / 2 - al), r).line(1.4);
      const B = banks(S, P.pts, cw, { top: 'pine', h: 2, bev: .22 });
      const big = P.arcs.filter(A => Math.abs(A.da) >= 2);
      for (const A of big) { const sg = Math.sign(A.da), a = [], b = [], N = 30, head = A === big[big.length - 1]; // a painted crescent on the outside of each bend: the snake's body, and on the last bend its head
        for (let i = 0; i <= N; i++) { const t = i / N, h = A.a0 + A.da * lerp(-.12, head ? 1.2 : 1.12, t), nx = Math.sin(h) * sg, ny = -Math.cos(h) * sg, ro = r + cw, body = 1.7 * Math.pow(Math.sin(PI * Math.min(t, .7) / (head ? 1.4 : 1)), .7), u = (t - .7) / .3, ex = !head ? 1.7 * Math.pow(Math.sin(PI * t), .7) : t < .7 ? body : body * (1 - u) * .8 + 2.5 * Math.pow(Math.sin(PI * Math.min(1, u * 1.04)), .75); a.push([A.cx + nx * ro, A.cy + ny * ro]); b.push([A.cx + nx * (ro + ex), A.cy + ny * (ro + ex)]);
          if (head && i === Math.round(N * .87)) { dot(S, A.cx + nx * (ro + ex * .56), A.cy + ny * (ro + ex * .56), .5, PAINT.yellow, 2.92); dot(S, A.cx + nx * (ro + ex * .56), A.cy + ny * (ro + ex * .56), .22, PAINT.black, 2.93); } }
        poly(S, a.concat(b.reverse().slice(1, -1)), { top: col, h: 2.9, bev: .25, col: false }); }
      grass(S, B.a, 5, 7 + n); grass(S, B.b, 5, 31 + n);
      return B.y1 + 2;
    } },
  wd: { name: 'Wedges', blurb: 'Two curved wedges that throw them at each other', opt: { c: ['Pink', 'Teal', 'Yellow'] }, def: { c: 0 },
    build(S, p) {
      const col = [PAINT.pink, PAINT.teal, PAINT.yellow][p.c], cx = 1.2, cy = .8, rad = 16.2;
      for (const mx of [1, -1]) { const pts = [[-EDGE * mx, cy]]; let tip; for (let i = 0; i <= 28; i++) { const f = lerp(PI, 104 * PI / 180, i / 28); tip = [cx + rad * Math.cos(f), cy + rad * Math.sin(f)]; pts.push([mx * tip[0], tip[1]]); } pts.push([mx * tip[0], tip[1] + 1.4], [-EDGE * mx, tip[1] + 2.4]); poly(S, pts, { top: col, h: 2, bev: .2 }); }
      return 21.5;
    } },
  gt: { name: 'Swinging gates', blurb: 'Two arms sweep back and forth and shuffle the pack', opt: { v: ['Slow', 'Quick'], m: ['Left first', 'Right first'] }, def: { v: 0, m: 0 },
    build(S, p) { // each arm hangs from a post by a rail and swings between nearly level and steeply downhill; the way past its tip is always open
      const w = p.v ? 2.5 : 1.5;
      S.movers.push({ k: 'arm', x: -HW + .2, y: 6, len: 17.5, a0: 36 * PI / 180, amp: 26 * PI / 180, w, ph: 0, th: 1 }, { k: 'arm', x: HW - .2, y: 23, len: 17.5, a0: PI - 36 * PI / 180, amp: 26 * PI / 180, w, ph: 2.1, th: 1 });
      peg(S, -HW + .2, 6, 1.5, { cap: PAINT.red, h: 2.6 }); peg(S, HW - .2, 23, 1.5, { cap: PAINT.red, h: 2.6 });
      return 40;
    } },
  pw: { name: 'Paddle wheel', blurb: 'A turning wheel that carries them round, or bats them aside', opt: { v: ['Slow', 'Quick'], d: ['Clockwise', 'Anticlockwise'] }, def: { v: 0, d: 0 },
    build(S, p) {
      const cy = 17, rad = 8.2, open = 11.2; // the wheel, and a shoulder of pine at each rail that leaves a marble's width beside the paddles
      for (const sd of [-1, 1]) poly(S, [[sd * EDGE, 3], [sd * open, cy - 3.2], [sd * open, cy + 3.2], [sd * EDGE, cy + 8]], { top: 'pine', h: 2.1, bev: .16 });
      S.movers.push({ k: 'wheel', x: 0, y: cy, len: rad, r0: 1.5, n: 4, w: (p.v ? 2.6 : 1.5) * (p.d ? -1 : 1), th: .85 }); peg(S, 0, cy, 1.5, { cap: PAINT.yellow, h: 2.7 });
      return 34;
    } },
  sp: { name: 'Two ways down', blurb: 'A wall down the middle: bumpers on one side, a slow zigzag on the other', opt: { m: ['Bumpers on the right', 'Bumpers on the left'] }, def: { m: 0 },
    build(S) {
      const y0 = 5, y1 = 47; poly(S, [[0, y0], [1.1, y0 + 3.4], [1.1, y1], [-1.1, y1], [-1.1, y0 + 3.4]], { top: PAINT.black, h: 2.3, bev: .12 }); // the wall, with a point at the top to split the pack
      // the slow, safe side: three gentle bars, across and back
      const ang = 15 * PI / 180, L = -EDGE, Rr = -1.1; let y = 9.5; for (let k = 0; k < 3; k++) { const a = k % 2 ? Rr : L, b = k % 2 ? L + 4.6 : Rr - 4.6, rise = Math.abs(b - a) * Math.tan(ang); poly(S, [[a, y], [b, y + rise], [b, y + rise + 1.9], [a, y + 1.9]], { top: PAINT.green, h: 2.1, bev: .16 }); y += rise + 6.4; }
      // the quick, chancy side: open floor and four bumpers
      for (const q of [[5.9, 13], [10.2, 21.5], [5.9, 30], [10.2, 38.5]]) peg(S, q[0], q[1], 2.3, { kind: 'bumper', e: .78, h: 2.4, cap: PAINT.red });
      decal(S, [[3.6, 4.2], [8.1, 7.2], [12.6, 4.2], [12.6, 5.6], [8.1, 8.6], [3.6, 5.6]], PAINT.red); decal(S, [[-12.6, 4.2], [-8.1, 7.2], [-3.6, 4.2], [-3.6, 5.6], [-8.1, 8.6], [-12.6, 5.6]], PAINT.green);
      return y1 + 3;
    } },
  sc: { name: 'Shortcut', blurb: 'A crowd on one side of the wall, a clear narrow lane on the other. Which way will yours go?', opt: { o: ['Steel posts', 'Bumpers', 'Chess men'], w: ['Narrow lane', 'Wider lane'], n: ['Short', 'Long'], m: ['Lane on the right', 'Lane on the left'] }, def: { o: 0, w: 0, n: 0, m: 0 },
    build(S, p) { const wr = HW - (p.w ? 6.6 : 4.2), wl = wr - 1.8, wm = wr - .9, K = [{ r: 1.95, n: 3, g: 5.8 }, { r: 2.3, n: 2, g: 6.2 }, { r: 1.25, n: 4, g: 5 }][p.o], rows = Math.round((p.n ? 42 : 25) / K.g), y0 = 4, x0 = -HW + 2.6 + K.r, x1 = wl - 2.6 - K.r, st = p.o === 1 ? (x1 - x0) / 1.5 : (x1 - x0) / (K.n - 1); let k = 0;
      for (let i = 0; i < rows; i++) for (let j = 0; j < (i % 2 && p.o !== 1 ? K.n - 1 : K.n); j++, k++) { const x = x0 + st * (j + (i % 2 ? .5 : 0)), y = y0 + 5.5 + i * K.g;
        if (p.o === 0) peg(S, x, y, K.r, { kind: 'steel', e: .5, h: 3.3 }); else if (p.o === 1) peg(S, x, y, K.r, { kind: 'bumper', e: .66, h: 2.4, cap: [PAINT.red, PAINT.yellow, PAINT.white][k % 3] });
        else { const who = i % 2 ? MEN[(i >> 1) % MEN.length][j] : 'p'; peg(S, x, y, K.r, { kind: 'man', e: .5, h: TALL[who], sh: (i + j) % 2 }); S.pegs[S.pegs.length - 1].who = who; } }
      const y1 = y0 + 5.5 + (rows - 1) * K.g + 3.5; poly(S, [[wm, y0], [wr, y0 + 3], [wr, y1 - 2], [wm, y1], [wl, y1 - 2], [wl, y0 + 3]], { mdl: 'mahog', h: 2.6 }); return y1 + 2.5; } },
  bw: { name: 'Spiral bowl', blurb: 'Round and round a carved bowl, then down the hole in the middle to the level below', opt: { m: ['In from the right', 'In from the left'], l: ['Out through a tunnel', 'Down to the next level'] }, def: { m: 0, l: 1 },
    build(S, p) {
      const cy = 25.5, r = 13, pt = d => [r * Math.cos(d * PI / 180), cy + r * Math.sin(d * PI / 180)], a = -38, b = -6, pts = [[-EDGE, 2.5], [10.4, 10.2], pt(a)];
      for (let d = a - 4; d > b - 360; d -= 4) pts.push(pt(d)); pts.push(pt(b), [EDGE, 15.5], [EDGE, 41.5], [-EDGE, 41.5]); // one plank wrapped round the bowl, open at the top right where the marbles come in along the rail
      poly(S, pts, { top: 'pine', h: 2.1, bev: .14 });
      decal(S, Array.from({ length: 60 }, (_, i) => pt(i * 6)), '#cdb891', { bowl: 1 }); decal(S, Array.from({ length: 24 }, (_, i) => [1.75 * Math.cos(i * PI / 12), cy + 1.75 * Math.sin(i * PI / 12)]), '#0c0a09');
      // a player, 12/30: "on the funnel one, ideally it would funnel down to another level". The upper board ends at `yj`; everything past that is the board below, which starts `back` further uphill, right under the bowl, FALL lower down.
      // The hole at cy lets a marble fall straight through to the spot under it
      if (p && p.l) { const yj = 41.6, back = 25.6, e = FALL - back * SIN; S.prof = { e: y => y > yj ? e : 0, d: () => 0, b: y => y > yj ? back : 0 }; S.folds = [{ y: yj, back, D: FALL, hole: cy }];
        poly(S, [[-EDGE, yj + .05], [EDGE, yj + .05], [EDGE, yj + 1.5], [-EDGE, yj + 1.5]], { top: 'pine', h: 2, hide: 1 });
        S.zones.push({ k: 'bowl', x: 0, y: cy, r: r - .2, pull: 175, drag: .55, hole: 1.25, ex: 0, ey: cy + back, drop: FALL }); return 76; }
      S.zones.push({ k: 'bowl', x: 0, y: cy, r: r - .2, pull: 175, drag: .55, hole: 1.25, ex: 0, ey: 41.5 + R + .08 }); // down the hole, along under the block, and out of a tunnel mouth cut in its downhill face
      return 50;
    } },
  zz: { name: 'Staircase', blurb: 'Down the steps one clack at a time, then back the other way', opt: { n: ['2 flights', '3 flights'], c: ['Pine', 'Painted'], m: ['Left first', 'Right first'] }, def: { n: 0, c: 0, m: 0 },
    build(S, p) {
      const n = p.n ? 3 : 2, run = 4.3, drop = run * Math.tan(21 * PI / 180), rise = 1.7, steps = 5; let y = 3.5;
      for (let k = 0; k < n; k++) { const s = k % 2 ? 1 : -1, top = [[s * EDGE, y]]; let x = s * EDGE, yy = y; for (let i = 0; i < steps; i++) { x -= s * (i ? run : run + .3); yy += drop; top.push([x, yy]); if (i < steps - 1) { yy += rise; top.push([x, yy]); } }
        const th = 3.4; poly(S, [...top, [x, yy + th], [s * EDGE, y + th - rise]], { top: p.c ? [PAINT.blue, PAINT.yellow, PAINT.red][k] : 'pine', h: 2.1, bev: .12 }); y = yy + 5.4; }
      return y + .5;
    } },
  ps: { name: 'Pegs and slats', blurb: 'Pegs down one side, slats down the other, as in the video', opt: { s: ['Short', 'Long'], m: ['Pegs on the left', 'Pegs on the right'] }, def: { s: 0, m: 0 },
    build(S, p) {
      const rows = p.s ? 10 : 6, len = 5 + (rows - 1) * 4.6 + 5;
      poly(S, [[0, 2.2], [.55, 4], [.55, len - 2.5], [-.55, len - 2.5], [-.55, 4]], { bev: .1, h: 2 }); // a thin strip of pine between the two halves
      for (let i = 0; i < rows; i++) { const y = 5 + i * 4.6, cap = k => (i + k) % 2 ? PAINT.white : PAINT.black; if (i % 2) { peg(S, -7.6, y, 1.3, { cap: cap(0) }); peg(S, -1.2, y, 1.3, { cap: cap(1) }); } else { peg(S, -HW - .3, y, 1.5, { cap: cap(0) }); peg(S, -10.1, y, 1.3, { cap: cap(1) }); peg(S, -5.1, y, 1.3, { cap: cap(0) }); } }
      const caps = (x0, y0, x1, y1, k) => { dot(S, lerp(x0, x1, .25), lerp(y0, y1, .25) + .85, .5, k ? PAINT.white : PAINT.black, 1.92); dot(S, lerp(x0, x1, .75), lerp(y0, y1, .75) + .85, .5, k ? PAINT.black : PAINT.white, 1.92); };
      for (let y = 4.5, i = 0; y + 7.5 < len; i++) {
        if (i % 2 === 0) { poly(S, [[EDGE, y], [EDGE, y + 1.7], [9.3, y + 6.1], [9.3, y + 4.4]], { bev: .18 }); poly(S, [[.3, y], [6.6, y + 4.4], [6.6, y + 6.1], [.3, y + 1.7]], { bev: .18 }); caps(14, y + .7, 9.3, y + 4.4, 0); caps(1.4, y + .7, 6.6, y + 4.4, 1); y += 9.4; }
        else { poly(S, [[7.9, y], [11.8, y + 3.6], [11.8, y + 5.3], [7.9, y + 1.7], [4, y + 5.3], [4, y + 3.6]], { bev: .18 }); caps(7.9, y, 11.8, y + 3.6, 1); caps(7.9, y, 4, y + 3.6, 0); y += 8.2; } }
      return len;
    } },
  fn: { name: 'Squeeze', blurb: 'Everyone into single file', opt: { c: ['Yellow stripes', 'Red'] }, def: { c: 0 },
    build(S, p) {
      const top = p.c ? PAINT.red : PAINT.yellow, sw = 1.38;
      poly(S, [[-EDGE, 1], [-sw, 14], [-sw, 21], [-EDGE, 21]], { top, bev: .1 }); poly(S, [[EDGE, 3], [EDGE, 21], [sw, 21], [sw, 14]], { top, bev: .1 });
      return 23;
    } },
  bp: { name: 'Bumpers', blurb: 'Bouncy rubber posts', opt: { n: ['5 posts', '8 posts'] }, def: { n: 0 },
    build(S, p) {
      const at = [[-7.5, 8], [7.5, 8], [0, 15], [-7.5, 22], [7.5, 22]]; if (p.n) at.push([0, 29], [-7.5, 36], [7.5, 36]);
      at.forEach((q, k) => peg(S, q[0], q[1], 2.3, { kind: 'bumper', e: .78, h: 2.4, cap: k % 2 ? PAINT.yellow : PAINT.white }));
      return p.n ? 43 : 29;
    } },
  // ---- sections made of things rather than painted wood (1/1, from a video a player sent): steel posts, chess men, hooked sticks, cones. They stand on the plain floor and are drawn as models, not from a photograph (MODEL below)
  st: { name: 'Steel posts', blurb: 'Big heavy steel posts: a clunk and a change of plan', opt: { n: ['6 posts', '12 posts'] }, def: { n: 0 },
    build(S, p) { for (let g = 0; g <= p.n; g++) [[0, 0], [-5, 5.6], [5, 5.6], [-10, 11.2], [0, 11.2], [10, 11.2]].forEach(q => peg(S, q[0], 7 + g * 18.4 + q[1], 1.95, { kind: 'steel', e: .5, h: 3.3 })); return p.n ? 43 : 24.5; } },
  cm: { name: 'Chess men', blurb: 'Kings, queens, knights, castles, bishops and a row of pawns in between', opt: { s: ['Short', 'Long'], c: ['Silver', 'Black and white'], m: ['Left first', 'Right first'] }, def: { s: 0, c: 0, m: 0 },
    build(S, p) { const rows = p.s ? 9 : 5, gap = 5.4; let w = -1;
      for (let i = 0; i < rows; i++) { const y = 5.5 + i * gap; (i % 2 ? [-6, 0, 6] : [-9, -3, 3, 9]).forEach((x, k) => { const who = i % 2 ? MEN[(i >> 1) % MEN.length][k] : 'p'; peg(S, x, y, 1.25, { kind: 'man', e: .5, h: TALL[who], sh: p.c ? (i + k) % 2 : 0 }); S.pegs[S.pegs.length - 1].who = who; });
        if (i % 2) { poly(S, [[w * EDGE, y - 4.4], [w * 10.1, y], [w * EDGE, y + 4.4]], { mdl: 'mahog', h: 2.4 }); w = -w; } }
      return 5.5 + (rows - 1) * gap + 5; } },
  hk: { name: 'Hooked sticks', blurb: 'Black hooked sticks pass them from side to side, all the way down', opt: { n: ['4 sticks', '6 sticks'], m: ['Left first', 'Right first'] }, def: { n: 1, m: 0 },
    build(S, p) { const n = p.n ? 6 : 4, a = 31 * PI / 180; let y = 3;
      for (let k = 0; k < n; k++) { const s = k % 2 ? 1 : -1, P = path(-EDGE, y, a); P.toX(-2.2).arc(118 * PI / 180, 1.5).line(1.6); const e = P.arcs[0]; strip(S, P.pts.map(q => [-s * q[0], q[1]]), 1.5, { mdl: 'black', h: 1.9 }); peg(S, -s * (e.cx + .1), e.cy - .25, 1.05, { kind: 'steel', h: 2, b: 1.5, off: 1 }); y += 8.2; }
      return y + 9; } },
  cn: { name: 'Cones and posts', blurb: 'Blue cones and steel posts, like a tiny slalom course', opt: { s: ['Short', 'Long'], c: ['Blue', 'Orange'] }, def: { s: 1, c: 0 },
    build(S, p) { const rows = p.s ? 9 : 5, gap = 5.7, cone = (x, y) => peg(S, x, y, 1.12, { kind: 'cone', e: .45, h: 3.3, cap: p.c ? '#f0701a' : '#2b4ed2' });
      for (let i = 0; i < rows; i++) { const y = 5 + i * gap; if (i % 2) { cone(-6.4, y); cone(6.4, y); peg(S, 0, y, 1.45, { kind: 'steel', e: .5, h: 2.8 }); } else { cone(0, y); if (i % 4) for (const d of [-1, 1]) poly(S, [[d * EDGE, y - 3.2], [d * 11.9, y], [d * EDGE, y + 3.2]], { mdl: 'tin', h: 1.9 }); else { cone(-11, y); cone(11, y); } } }
      return 5 + (rows - 1) * gap + 5; } },
  op: { name: 'Open floor', blurb: 'Nothing in the way: a stretch to pick up speed', opt: { s: ['Short', 'Long'], d: ['Plain', 'Arrows'] }, def: { s: 0, d: 1 },
    build(S, p) {
      const len = p.s ? 40 : 20;
      if (p.d) for (let y = 4; y < len - 5; y += 7) decal(S, [[-6, y], [0, y + 3], [6, y], [6, y + 1.6], [0, y + 4.6], [-6, y + 1.6]], PAINT.yellow);
      return len;
    } },
  // ---- sections that change where the board goes (12/30, a player: "add some turns, where it can go like left and right, and then some levels up and down").
  // They have nothing standing on them. A turn gives S.turn (which way, how far round), the others S.prof (how much further down the floor is than a plain board's at each spot), S.drops (edges to fall off) and S.belts (a lift)
  tn: { name: 'Turn', blurb: 'The board swings round a corner. The fast ones ride the outside', opt: { d: ['Turn left', 'Turn right'], a: ['A corner', 'All the way round'], k: ['Smooth way out', 'Kicker at the end'], l: ['One wide lane', 'Inner and outer lane'] }, def: { d: 0, a: 0, k: 0, l: 0 },
    build(S, p) { const a = p.a ? PI : PI / 2; const o = p.d ? 1 : -1, L = TURNR * a; S.turn = { s: -o, a };
      if (p.k) poly(S, [[o * EDGE, L - 8.4], [o * (HW - 2.9), L - 2], [o * (HW - 2.9), L - 1.3], [o * EDGE, L - .5]], { mdl: 'kick', h: 2.3, e: .55 });
      if (p.l) { // a wall that follows the bend: a narrow inner lane, which is the shorter way round, and a wide outer one (a player's photo of a cardboard run, 1/1: "the way it has the inner and outer lane"). Many short edges, so it bends smoothly; a point at each end, so nothing can rest on it
        const c = -o * 5.5, w = .62, y0 = 1.5, y1 = L - (p.k ? 9.5 : 1.5), n = Math.round((y1 - y0 - 6) / 1.6), ys = Array.from({ length: n + 1 }, (_, i) => y0 + 3 + (y1 - y0 - 6) * i / n); poly(S, [[c, y0], ...ys.map(y => [c + w, y]), [c, y1], ...ys.reverse().map(y => [c - w, y])], { mdl: 'mahog', h: 2.6, wall: 1 }); }
      return L; } },
  rm: { name: 'Ramp', blurb: 'A steep run down to a lower level, and a lot of speed', opt: { r: ['Low', 'High'], k: ['One slope', 'Two waves'] }, def: { r: 0, k: 0 },
    build(S, p) { const D = p.r ? 18 : 9, y0 = 4, run = (p.r ? 34 : 24) * (p.k ? 1.25 : 1), len = y0 + run + 5, n = p.k ? 2 : 1;
      S.prof = { e: y => { const t = clamp((y - y0) / run, 0, 1) * n, i = Math.min(n - 1, Math.floor(t)); return D / n * (i + sstep(0, 1, t - i)); }, d: y => { const t = (y - y0) / run * n; if (t <= 0 || t >= n) return 0; const f = t - Math.floor(t); return D / run * 6 * f * (1 - f); } }; return len; } },
  dp: { name: 'Drop off', blurb: 'They roll off the edge and land on the level below', opt: { n: ['One big drop', 'Three steps'] }, def: { n: 0 },
    build(S, p) { const at = p.n ? [8, 19, 30] : [12], D = p.n ? 3 : 7; S.drops = at.map(y => ({ y, D })); S.prof = { e: y => at.reduce((t, q) => t + (y > q ? D : 0), 0), d: () => 0 }; return p.n ? 42 : 34; } },
  lf: { name: 'Lift', blurb: 'A moving belt carries them up to a higher level', opt: { r: ['Low', 'High'] }, def: { r: 0 },
    build(S, p) { const H = p.r ? 20 : 10, y0 = 7, run = p.r ? 49.5 : 27.5, b = .14, y1 = y0 + run;
      S.prof = { e: y => { const t = clamp((y - y0) / run, 0, 1); return -H * (t < b ? t * t / (2 * b) : t < 1 - b ? t - b / 2 : 1 - b - (1 - t) * (1 - t) / (2 * b)) / (1 - b); }, d: y => { const t = (y - y0) / run; return t <= 0 || t >= 1 ? 0 : -H / run / (1 - b) * Math.min(1, t / b, (1 - t) / b); } };
      S.belts = [{ y0, y1, v: 16, p: 5.5 }]; return y1 + 7; } },
  ch: { name: 'Steel chute', blurb: 'Into single file, then down a long narrow steel slide with nothing either side', opt: { r: ['Low', 'High'] }, def: { r: 0 },
    build(S, p) { const ya = 17, run = p.r ? 52 : 34, yb = ya + run, D = p.r ? 17 : 8, sw = CHW, y0 = ya + 1, y1 = yb - 2;
      poly(S, [[-EDGE, 1], [-sw, 14.5], [-sw, ya], [-EDGE, ya]], { mdl: 'wood', h: 2.1 }); poly(S, [[EDGE, 3.2], [EDGE, ya], [sw, ya], [sw, 14.5]], { mdl: 'wood', h: 2.1 });
      for (const d of [-1, 1]) poly(S, [[d * EDGE, ya], [d * sw, ya], [d * sw, yb], [d * EDGE, yb]], { hide: 1, e: .5 });
      S.prof = { e: y => D * sstep(0, 1, (y - y0) / (y1 - y0)), d: y => { const f = (y - y0) / (y1 - y0); return f <= 0 || f >= 1 ? 0 : D / (y1 - y0) * 6 * f * (1 - f); } }; S.chute = [ya, yb]; return yb + 6; } },
};
export const TURNR = 22; // how tight a turn is, to the middle of the board
export const ORDER = ['ow', 'tn', 'rm', 'dp', 'lf', 'ch', 'rv', 'dm', 'is', 'tr', 'pg', 'st', 'cn', 'cm', 'sl', 'hk', 'ps', 'br', 'zz', 'tt', 'pw', 'gt', 'bw', 'sp', 'sc', 'ln', 'sn', 'wd', 'ac', 'bp', 'fn', 'op'];
const START = { build(S, p, n) { return 13; } };
const FINISH = { build(S, p, n) {
  const sw = 1.32, y0 = 21, sl = 10 * 2 * R + .8, y1 = y0 + sl;
  decal(S, [[-EDGE, 2], [EDGE, 2], [EDGE, 7.5], [-EDGE, 7.5]], 'checker');
  decal(S, [[-7, 2.4], [7, 2.4], [0, 7.1]], PAINT.yellow); decal(S, [[-4.6, 2.4], [4.6, 2.4], [0, 5.5]], '#d8d2c4'); decal(S, [[-3.3, 2.4], [3.3, 2.4], [0, 4.6]], PAINT.yellow);
  poly(S, [[-EDGE, 8], [-sw, y0], [-sw, y1], [-EDGE, y1]], { top: 'checker', bev: .08, h: 1.7 }); poly(S, [[EDGE, 10.5], [EDGE, y1], [sw, y1], [sw, y0]], { top: 'checker', bev: .08, h: 1.7 });
  poly(S, [[-EDGE, y1], [EDGE, y1], [EDGE, y1 + 2.6], [-EDGE, y1 + 2.6]], { top: 'pine', bev: .16, h: 2.4 });
  for (const sd of [-1, 1]) poly(S, [[sd * sw, y0 + .9], [sd * EDGE, y0 + .9], [sd * EDGE, y0 + 1.5], [sd * sw, y0 + 1.5]], { top: PAINT.red, base: 1.7, h: .04, bev: 0, col: false });
  decal(S, [[-sw, y0], [sw, y0], [sw, y1], [-sw, y1]], '#3a3836');
  S.fin = y0 + R; S.slot = [y0, y1];
  return y1 + 2.6;
} };

// ---------------------------------------------------------------- a run as a short text, for saving and for links
export function cleanPiece(p) { const d = PIECES[p.t]; if (!d) return null; const o = { t: p.t }; for (const k in d.opt) o[k] = clamp(Math.round(+p[k] || 0), 0, d.opt[k].length - 1); if (d.own) o.x = ownText(ownList(p.x, OWN_LEN[o.s ? 1 : 0])); if (p.h && FLIP_H[p.t]) o.h = 1; if (p.u && FLIP_V[p.t]) o.u = 1; return o; }
// Flipping a section (a player, 12/30: "flipping pieces horizontal and vertical"). Left to right: a section with an `m` option turns that over, a turntable or
// paddle wheel turns the other way, FLIP_H are mirrored by `h`, and the rest are the same either way round. Top to bottom (`u`): only FLIP_V, where every edge still
// leans downhill the other way up; anywhere else the slopes would lean uphill and hold the marbles. In a board's text the flips are the letters h and u after the options.
export const FLIP_H = { ln: 1, fn: 1 }, FLIP_V = { dm: 1, tr: 1, wd: 1, bp: 1, st: 1, cm: 1, cn: 1 };
export function flipPiece(p, up) { // flips it if it can be flipped; if not, says why: 'same' or 'trap'
  const o = PIECES[p.t].opt;
  if (PIECES[p.t].own) { const len = OWN_LEN[p.s ? 1 : 0]; p.x = ownText(ownList(p.x, len).map(it => { ownFlip(it, up); if (up) it.y = len - it.y; else it.x = -it.x; return ownClamp(it, len); })); return ''; }
  if (up) { if (p.t === 'pg' || p.t === 'op') return 'same'; if (!FLIP_V[p.t]) return 'trap'; if (p.u) delete p.u; else p.u = 1; return ''; }
  if (o.m) p.m = p.m ? 0 : 1; else if (p.t === 'tt' || p.t === 'pw' || p.t === 'tn') p.d = p.d ? 0 : 1; else if (FLIP_H[p.t]) { if (p.h) delete p.h; else p.h = 1; } else return 'same'; return '';
}
// a loose piece turned over in its place. Every one is the same either side of its own upright, except the curve, which is the same either side of its slant
export function ownFlip(it, up) { if (OWN[it.k].r) return it; it.a = (((up ? 12 : 0) - it.a + (it.k === 'q' ? 6 : 0)) % 24 + 24) % 24; return it; }
function upside(S, len) { // a section the other way up: its foot is its head
  for (const P of [...S.polys, ...S.decals]) P.pts = P.pts.map(q => q.length > 2 ? [q[0], len - q[1], q[2]] : [q[0], len - q[1]]);
  for (const k of ['pegs', 'dots', 'mounds', 'tufts', 'movers']) for (const o of S[k]) { o.y = len - o.y; if (o.k === 'wheel') o.w = -o.w; } }
export function newPiece(t) { return { t, ...PIECES[t].def }; }
export function pack(pieces) { return pieces.map(p => p.t + Object.keys(PIECES[p.t].opt).map(k => p[k]).join('') + (PIECES[p.t].own ? p.x || '' : (p.h ? 'h' : '') + (p.u ? 'u' : ''))).join('-'); }
export function unpack(s) { const out = []; for (const part of String(s || '').split('-')) { const t = part.slice(0, 2), d = PIECES[t]; if (!d) continue; const o = { t }; Object.keys(d.opt).forEach((k, i) => o[k] = +part[2 + i] || 0); const rest = part.slice(2 + Object.keys(d.opt).length); if (d.own) o.x = rest; else { o.h = rest.includes('h'); o.u = rest.includes('u'); } const c = cleanPiece(o); if (c) out.push(c); if (out.length >= MAXP) break; } return out; }
export const MAXP = 30;
export const CHW = 1.36; // half the width of the steel chute
const MEN = ['bkn', 'rqr', 'nkb', 'bqn'], TALL = { p: 3.3, r: 3.6, n: 4.1, b: 4.3, q: 4.8, k: 5.3 }; // the chess men, row by row between the pawns, and how tall each stands
export const MODEL = { sc: 1, st: 1, cm: 1, hk: 1, cn: 1 }; // the sections whose things are models standing on the plain floor
const FALL = 13; // how far below a spiral bowl the next level is

export const SHAPE = { tn: 1, rm: 1, dp: 1, lf: 1, ch: 1 }; // the sections that change where the board goes: plain floor, drawn bent
// which photograph of a real wooden section goes on this one (img/s/<name>.webp); left-first and right-first share one, turned over
export function photoKey(t, p) { if (t === 'start' || t === 'ac' || t === 'ow' || t === 'gt' || SHAPE[t] || MODEL[t]) return 'op10'; if (t === 'pw' || t === 'sp' || t === 'bw') return t; if (t === 'zz') return 'zz' + p.n + p.c; if (t === 'ps') return 'ps' + p.s; if (t === 'fin') return 'fin'; if (t === 'pg') return 'pg' + p.s; if (t === 'op' && !p.d) return 'op10'; return t + Object.keys(PIECES[t].opt).filter(k => k !== 'm' && !(t === 'tt')).map(k => p[k]).join(''); }

// ---------------------------------------------------------------- the whole board
export function buildBoard(pieces, opt = {}) {
  const n = clamp(opt.n || 8, 1, 10), B = { n, HW, secs: [], polys: [], pegs: [], decals: [], zones: [], dots: [], mounds: [], tufts: [], own: [], movers: [], drops: [], belts: [], folds: [] }; let y = 0;
  const add = (def, p, idx, t) => {
    const S = ctx(), len = def.build(S, p, n), mx = p && !p.m !== !p.h ? -1 : 1; if (p && p.u) upside(S, len); const fx = q => q[2] ? [q[0] * mx, q[1] + y, q[2]] : [q[0] * mx, q[1] + y];
    for (const P of S.polys) { P.pts = P.pts.map(fx); P.sec = idx; B.polys.push(P); }
    for (const P of S.decals) { P.pts = P.pts.map(fx); P.sec = idx; B.decals.push(P); }
    for (const k of ['pegs', 'dots', 'mounds', 'tufts', 'zones', 'own', 'movers']) for (const o of S[k]) { o.x *= mx; o.y += y; o.sec = idx; if (k === 'zones') { if (o.k === 'bowl') { o.ex *= mx; o.ey += y; o.spin = mx; } else o.w *= mx; } if (k === 'movers' && mx < 0) { o.w = o.k === 'wheel' ? -o.w : o.w; if (o.k === 'arm') { o.a0 = PI - o.a0; o.amp = -o.amp; } } B[k].push(o); }
    if (S.fin) { B.finY = S.fin + y; B.slot = [S.slot[0] + y, S.slot[1] + y]; }
    if (S.drops) for (const o of S.drops) B.drops.push({ ...o, y: o.y + y }); if (S.belts) for (const o of S.belts) B.belts.push({ ...o, y0: o.y0 + y, y1: o.y1 + y });
    if (S.folds) for (const o of S.folds) B.folds.push({ ...o, y: o.y + y, hole: o.hole + y, sec: idx });
    if (S.turn || S.prof) B.shaped = true;
    B.secs.push({ turn: S.turn, prof: S.prof, chute: S.chute ? S.chute.map(v => v + y) : null, t, idx, y0: y, y1: y + len, m: mx < 0, u: !!(p && p.u), key: photoKey(t, p) }); y += len;
  };
  add(START, null, 0, 'start'); pieces.forEach((p, i) => add(PIECES[p.t], p, i + 1, p.t)); add(FINISH, null, pieces.length + 1, 'fin');
  B.len = y; layOut(B); B.gateY = 6.3; B.startY = 6.3 - R - .3;
  const sp = Math.min(2.7, 27 / Math.max(1, n - 1)); B.starts = []; for (let k = 0; k < n; k++) B.starts.push((k - (n - 1) / 2) * sp);
  // every outline goes the same way round, so the outside of each edge is known
  for (const P of B.polys) { const q = []; for (const a of P.pts) { const l = q[q.length - 1]; if (!l || Math.hypot(a[0] - l[0], a[1] - l[1]) > 1e-4) q.push(a); } if (q.length > 2 && Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) < 1e-4) q.pop(); let A = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; A += a[0] * b[1] - b[0] * a[1]; } if (A < 0) q.reverse(); P.pts = q; }
  // what a marble can hit: edges (ax, ay, bx, by, outward nx, ny, bounce) and round posts, sorted into strips down the board
  const segs = [], circ = [];
  for (const P of B.polys) { if (!P.col) continue; const q = P.pts; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if (Math.abs(a[0]) >= HW && Math.abs(b[0]) >= HW && a[0] * b[0] > 0) continue; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-5) continue; segs.push(a[0], a[1], b[0], b[1], dy / l, -dx / l, P.e); } }
  for (const p of B.pegs) if (!p.off) circ.push(p.x, p.y, p.r, p.e);
  const CELL = 2, nc = Math.ceil(B.len / CELL) + 1, cells = Array.from({ length: nc }, () => []);
  for (let i = 0; i < segs.length; i += 7) { const lo = Math.floor((Math.min(segs[i + 1], segs[i + 3]) - R - .3) / CELL), hi = Math.floor((Math.max(segs[i + 1], segs[i + 3]) + R + .3) / CELL); for (let c = Math.max(0, lo); c <= Math.min(nc - 1, hi); c++) cells[c].push(i); }
  for (let i = 0; i < circ.length; i += 4) { const lo = Math.floor((circ[i + 1] - circ[i + 2] - R - .3) / CELL), hi = Math.floor((circ[i + 1] + circ[i + 2] + R + .3) / CELL); for (let c = Math.max(0, lo); c <= Math.min(nc - 1, hi); c++) cells[c].push(-1 - i); }
  B.segs = new Float32Array(segs); B.circ = new Float32Array(circ); B.cells = cells; B.CELL = CELL;
  return B;
}
// a moving part at time t: the bars it is made of (from x1,y1 to x2,y2), and how fast it turns about its pivot
export function moverAt(mv, t, out = []) {
  out.length = 0;
  if (mv.k === 'arm') { const a = mv.a0 + mv.amp * Math.sin(mv.w * t + mv.ph), c = Math.cos(a), s = Math.sin(a); out.push(mv.x + c * 1.2, mv.y + s * 1.2, mv.x + c * mv.len, mv.y + s * mv.len, a); out.om = mv.amp * mv.w * Math.cos(mv.w * t + mv.ph); }
  else { for (let k = 0; k < mv.n; k++) { const a = mv.w * t + k * 2 * PI / mv.n, c = Math.cos(a), s = Math.sin(a); out.push(mv.x + c * mv.r0, mv.y + s * mv.r0, mv.x + c * mv.len, mv.y + s * mv.len, a); } out.om = mv.w; }
  return out;
}
// ---- where the board goes. The marbles always run in the board's own directions: x across, y along it, however it bends. This is what turns such a spot into a
// place in the room, measured from the start: X across at the start gate, Y up, Z away down the first stretch.
function layOut(B) { let x = 0, h = 0, z = 0, a = 0; B.low = 0;
  for (const s of B.secs) { s.f = { x, h, z, a }; const len = s.y1 - s.y0; if (s.turn) { const T = s.turn, a1 = a + T.s * T.a; x += T.s * TURNR * (Math.cos(a) - Math.cos(a1)); z += T.s * TURNR * (Math.sin(a1) - Math.sin(a)); a = a1; } else { const l = len - (s.prof && s.prof.b ? s.prof.b(len) : 0); x += Math.sin(a) * l * COS; z += Math.cos(a) * l * COS; } h -= len * SIN + (s.prof ? s.prof.e(len) : 0); B.low = Math.min(B.low, h); } }
const SIN = Math.sin(TILT), COS = Math.cos(TILT);
// the middle of the board at y: where it is, which way it heads (a), and how steep it is there (its slope down, sd, and level part, cd, for a step of one along it)
export function frameAt(B, y, o = {}) { const s = B.secs[secAt(B, y)], f = s.f, u = y - s.y0, e = s.prof ? s.prof.e(u) : 0, d = s.prof ? s.prof.d(u) : 0; let sd = SIN + d, cd = COS; const g = Math.hypot(sd, cd); o.g = g; o.sd = sd / g; o.cd = cd / g; o.h = f.h - u * SIN - e;
  if (s.turn && u >= 0 && u <= s.y1 - s.y0) { const T = s.turn, a = f.a + T.s * u / TURNR; o.a = a; o.x = f.x + T.s * TURNR * (Math.cos(f.a) - Math.cos(a)); o.z = f.z + T.s * TURNR * (Math.sin(a) - Math.sin(f.a)); }
  else if (s.turn) { const len = s.y1 - s.y0, a = u < 0 ? f.a : f.a + s.turn.s * s.turn.a, v = u < 0 ? u : u - len; o.a = a; const w = u < 0 ? f.a : a; o.x = f.x + s.turn.s * TURNR * (Math.cos(f.a) - Math.cos(w)) + Math.sin(a) * v; o.z = f.z + s.turn.s * TURNR * (Math.sin(w) - Math.sin(f.a)) + Math.cos(a) * v; }
  else { const v = s.prof && s.prof.b ? u - s.prof.b(u) : u; o.a = f.a; o.x = f.x + Math.sin(f.a) * v * COS; o.z = f.z + Math.cos(f.a) * v * COS; } return o; }
const _f = {};
export function placeAt(B, x, h, y, o, q) { const f = q || frameAt(B, y, _f), sa = Math.sin(f.a), ca = Math.cos(f.a); o[0] = f.x + x * ca + h * f.sd * sa; o[1] = f.h + h * f.cd; o[2] = f.z - x * sa + h * f.sd * ca; return o; }
// does the board run into itself? Two stretches that cross need enough height between them for the blocks on the lower one and a marble
export function crossing(B) { if (!B.shaped) return null; const cell = new Map(), q = [0, 0, 0], fr = {};
  for (let y = 0; y <= B.len; y += 2.5) { const s = secAt(B, y); frameAt(B, y, fr); for (let x = -16.5; x <= 16.6; x += 3.3) { placeAt(B, x, 0, y, q, fr); const i = Math.floor(q[0] / 4), j = Math.floor(q[2] / 4);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = cell.get((i + a) * 9973 + j + b); if (L) for (const p of L) if (y - p[3] > 20 && Math.abs(p[1] - q[1]) < 7.5 && Math.hypot(p[0] - q[0], p[2] - q[2]) < 3.2) return [p[4], s]; }
      const k = i * 9973 + j; if (!cell.has(k)) cell.set(k, []); cell.get(k).push([q[0], q[1], q[2], y, s]); } } return null; }
export function secAt(B, y) { const s = B.secs; let lo = 0, hi = s.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (y >= s[m].y1) lo = m + 1; else hi = m; } return lo; }

// ---------------------------------------------------------------- ready-made runs
export const TEMPLATES = [
  { name: 'The Two-Minute Board', blurb: 'Twenty-four sections and about two minutes: the long one', p: 'rv100-dm10-is10-tr000-pg10-sl1-br100-tt00-ln0-fn0-ac0-sn100-wd0-br110-dm00-bp1-is01-tr101-pg11-tt11-ln1-sn021-sl0-br001' },
  { name: 'Over and Under', blurb: 'Turns, ramps and drops: the board goes all the way round and passes underneath itself', p: 'rv000-tn00-pg00-tn00-rm10-tn00-dm00-tn00-dp0-tt00-tn10-ln0' },
  { name: 'The Hardware Store', blurb: 'Steel posts, chess men, hooked sticks, cones, the bowl and the long steel chute', p: 'st0-tn10-cm000-tn10-bw01-hk10-ch0-rv100-dp0-cn10' },
  { name: 'Switchback', blurb: 'Back and forth down the hill, then up the lift and round again', p: 'dm00-tn01-rm00-bp0-tn11-dp1-ln0-tn01-lf1-pg00-tn11-br000' },
  { name: 'The One-Minute Board', blurb: 'River, diamonds, islands, pegs, bars, the turntable, the snake', p: 'rv100-dm10-is10-tr000-pg10-br100-tt00-ln0-wd0-sn000-fn0-sl0-bp0' },
  { name: 'First Board', blurb: 'Short and quick: a good one to change', p: 'rv000-dm00-pg00-br000' },
  { name: 'The Works', blurb: 'The moving parts: swinging gates, a paddle wheel, the spiral bowl, two ways down and the staircase', p: 'rv000-ps00-zz010-pw00-bw01-gt00-sp0-zz100-ps10' },
  { name: 'Hand-Built', blurb: 'One stretch put together piece by piece at the workbench. Open it and move things about', p: 'rv000-ow1l03o3m2l4d03mmr98c8m0b63mb43b1d2b43p028fk0p45af00p28cfk0p6bef00p4egfk0h000jg0hdgojg0u98cjq0-pw00-zz000-br000' },
  { name: 'Plinko Alley', blurb: 'Pegs, bumpers and slats all the way down', p: 'pg10-sl0-bp1-pg11-sl1-fn0-pg00' },
  { name: 'The Long Way Round', blurb: 'Bars and snakes: slow, close racing', p: 'br100-sn100-wd1-br111-sn021-ln1' },
  { name: 'Spin Cycle', blurb: 'Two turntables and a lot of colour', p: 'op01-tt00-ln0-tr100-tt11-is11-ac0-bp0' },
];
export function randomRun(rnd = Math.random) {
  const n = 7 + Math.floor(rnd() * 5), out = []; let last = '';
  while (out.length < n) { const t = ORDER[Math.floor(rnd() * ORDER.length)]; if (PIECES[t].own || t === last || (t === 'op' && rnd() < .7)) continue; const p = newPiece(t); for (const k in PIECES[t].opt) p[k] = Math.floor(rnd() * PIECES[t].opt[k].length); if (SHAPE[t]) { out.push(p); if (crossing(buildBoard(out, { n: 2 }))) { out.pop(); continue; } } else out.push(p); last = t; }
  return out;
}
