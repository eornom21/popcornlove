// Aggie Run Builder: the marbles. Each one is a ball rolling free on the tilted board: gravity pulls it down the slope,
// it bounces off blocks, pegs, rails and the other marbles, and nobody steers. Pure math, 360 steps a second.
import { R, HW, G, TILT, TURNR, secAt, moverAt } from './board.js';
export const STEP = 1 / 360;
const GD = 5 / 7 * G * Math.sin(TILT);      // a rolling ball gets 5/7 of the pull down a slope
const CRR = 5 / 7 * .003 * G;              // rolling resistance
const CORNER = .22;                         // rolling along a wall (floor and wall both touching) is a little slower than on open floor
const SKID = 300;                           // how hard a turntable drags on a marble that has just rolled onto it, cm/s each second
const RUB = .3;                            // how hard a marble pressed against the outside rail of a bend rubs on it
const FAST = 100;                           // above this (cm/s) a marble is held back more and more, so a row of ramps does not add up without end
export const JAM = 14;
const MV = [];
const SIN = Math.sin(TILT), COS = Math.cos(TILT);
const VREST = 2.6, MU = .1, E_MM = .86, XMAX = HW - R;
function rng(seed) { let a = seed >>> 0 || 1; const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.copy = () => rng(a); return f; }

export function makeSim(B, n, seed = 1) {
  const rnd = rng(seed), lanes = B.starts.slice(0, n); for (let i = lanes.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]; }
  const M = lanes.map((x, id) => ({ id, x: x + (rnd() - .5) * .04, y: B.startY - rnd() * .05, vx: 0, vy: 0, state: 0, fin: 0, still: 0, py: 0, pt: 0, by: 0, bt: 0, hole: 0, hx: 0, hy: 0, sec: 0, rest: 0, hit: 0, zone: 0, on: 0, kx: 0, ky: 0, z: 0, vz: 0, g: 1, lh: 0 }));
  return { B, M, n, t: 0, raceT: 0, open: false, finished: 0, events: [], hits: [], rnd, done: false, endT: 0, top: 0 };
}
export function openGate(sim) { sim.open = true; sim.raceT = 0; for (const m of sim.M) { m.vy += sim.rnd() * 1.5; m.py = m.y; m.pt = 0; m.by = m.y; m.bt = 0; } }

// every knock goes on a list for the sound: what was hit (0 wood, 1 peg, 2 bumper, 3 a moving arm, 4 clear plastic, 5 another marble, 6 down the hole, 7 back up, 8 a rail),
// how hard (the speed the two met at, cm/s) and where on the board. Whoever draws the race empties the list.
function hit(sim, k, v, x, y) { const H = sim.hits; if (H.length < 160) H.push(k, v, x, y); }
function contact(sim, m, nx, ny, pen, e, ax, ay, kind) {
  m.x += nx * pen; m.y += ny * pen; const vn = m.vx * nx + m.vy * ny; if (vn >= 0) return;
  if (-vn > VREST) { const j = -(1 + e) * vn; m.vx += nx * j; m.vy += ny * j; const tx = -ny, ty = nx, vt = m.vx * tx + m.vy * ty, f = Math.min(Math.abs(vt), MU * j) * Math.sign(vt); m.vx -= tx * f; m.vy -= ty * f; hit(sim, kind, -vn, m.x - nx * R, m.y - ny * R); m.hit = .12; }
  else { m.vx -= nx * vn; m.vy -= ny * vn; const tx = -ny, ty = nx, at = (ax * tx + ay * ty) * CORNER * STEP; m.vx -= tx * at; m.vy -= ty * at; m.rest = 2; }
}
export function step(sim) {
  const B = sim.B, M = sim.M, dt = STEP, segs = B.segs, circ = B.circ; sim.t += dt; if (sim.open) sim.raceT += dt;
  for (const m of M) {
    if (m.hole > 0) { m.hole -= dt; if (m.hole <= 0) { m.hole = 0; m.x = m.hx + (sim.rnd() - .5) * .5; m.y = m.hy; m.vx = (sim.rnd() - .5) * 8; m.vy = 24; m.py = m.by = m.y; m.pt = m.bt = 0; hit(sim, 7, 24, m.x, m.y); } else continue; } // under the board, on its way from the hole in the bowl to the hole it comes out of
    let ax = 0, ay = GD; m.zone = 0;
    if (B.shaped) { // on a bend, a ramp or a lift. m.g is how much longer a step along the board is here than on a plain stretch (the outside of a bend is longer than the inside)
      const s = B.secs[secAt(B, m.y)], u = m.y - s.y0; m.g = 1; m.lh = -(s.f.h - u * SIN - (s.prof ? s.prof.e(u) : 0));
      if (s.turn) { const r = Math.max(4, TURNR - s.turn.s * m.x); m.g = r / TURNR; ax = -s.turn.s * m.vy * m.vy / r; ay = GD / m.g + s.turn.s * m.vx * m.vy / r; if (-s.turn.s * m.x > XMAX - .06) ay -= RUB * m.vy * Math.abs(m.vy) / r; } // nothing pushes it sideways: it carries straight on while the board bends away under it
      else if (s.prof) { const sd = SIN + s.prof.d(u); m.g = Math.hypot(sd, COS); ay = 5 / 7 * G * sd / m.g; }
      if (m.z > 0 || m.vz > 0) { m.vz -= G * dt; m.z += m.vz * dt; if (m.z <= 0) { const v = -m.vz; m.z = 0; hit(sim, 0, v * .55, m.x, m.y); m.vz = v > 45 ? v * .36 : 0; if (m.vz) { m.vx += (sim.rnd() - .5) * 10; m.vy += (sim.rnd() - .5) * 6; } } else if (!s.turn) { ax = 0; ay = 0; } } }
    for (const z of B.zones) { const dx = m.x - z.x, dy = m.y - z.y, d2 = dx * dx + dy * dy; if (d2 >= z.r * z.r) continue;
      if (z.k === 'bowl') { const d = Math.sqrt(d2) || 1e-6; m.zone = 2; if (d < z.hole && z.drop) { hit(sim, 6, Math.hypot(m.vx, m.vy), z.x, z.y); const v = Math.hypot(m.vx, m.vy) || 1, k = Math.min(v, 4) / v; m.x = z.ex + dx * .3; m.y = z.ey + dy * .3; m.vx *= k; m.vy *= k; m.z = z.drop; m.vz = 0; m.zone = 0; m.py = m.by = m.y; m.pt = m.bt = 0; m.sec = secAt(B, m.y); ax = ay = 0; m.lh += z.drop; break; } // straight through the hole, to the board below
        if (d < z.hole) { m.hole = .7; m.hx = z.ex; m.hy = z.ey; m.x = z.x; m.y = z.y; hit(sim, 6, Math.hypot(m.vx, m.vy), z.x, z.y); m.vx = m.vy = 0; break; } ax -= dx / d * z.pull + m.vx * z.drag; ay -= dy / d * z.pull + m.vy * z.drag + GD * .6; } // a bowl pulls toward its middle, and a ball rolling round it slowly loses its speed
      else { // a turntable. Rolling onto it, a marble skids on the moving disc until it has caught up, which throws it sideways by 2/7 of the disc's speed at that spot (a skid of about a sixth of a second); after that a ball rolling on a turning disc curves
        if (!m.on) { m.on = 1; m.kx = -2 / 7 * z.w * dy; m.ky = 2 / 7 * z.w * dx; }
        const k = Math.hypot(m.kx, m.ky); if (k > .01) { const f = Math.min(1, SKID * dt / k), gx = m.kx * f, gy = m.ky * f; m.vx += gx; m.vy += gy; m.kx -= gx; m.ky -= gy; }
        ax += 2 / 7 * z.w * -m.vy; ay += 2 / 7 * z.w * m.vx; m.zone = 1; } }
    if (m.zone !== 1) m.on = 0;
    if (m.hole > 0) continue;
    const v = Math.hypot(m.vx, m.vy); if (v > 1e-4 && !(m.z > 0)) { const d = CRR * Math.min(1, v / 4) / v; ax -= m.vx * d; ay -= m.vy * d; } if (v > FAST) { const d = (v - FAST) * 2.5 / v; ax -= m.vx * d; ay -= m.vy * d; }
    if (m.rest > 0 && v < 2 && m.state === 0) { ax += (sim.rnd() - .5) * 90; ay += (sim.rnd() - .5) * 90; } // a board is never perfectly still: nothing balances on a point for long
    m.ax = ax; m.ay = ay; m.vx += ax * dt; m.vy += ay * dt; m.x += m.vx * dt; if (B.drops.length) { const y0 = m.y; m.y += m.vy * dt / m.g; for (const d of B.drops) if (y0 <= d.y && m.y > d.y) m.z += d.D; } else m.y += m.vy * dt / m.g; if (m.rest > 0) m.rest--; if (m.hit > 0) m.hit -= dt;
  }
  for (let it = 0; it < 2; it++) for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
    const a = M[i], b = M[j]; if (a.hole > 0 || b.hole > 0) continue; const gg = (a.g + b.g) / 2, dx = b.x - a.x, dy = (b.y - a.y) * gg, d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R || d2 < 1e-9 || ((B.drops.length || B.folds.length) && Math.abs(a.z - a.lh - b.z + b.lh) > 1.7 * R)) continue; // one of them is in the air above the other
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = (2 * R - d) / 2; a.x -= nx * pen; a.y -= ny * pen / gg; b.x += nx * pen; b.y += ny * pen / gg;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn < 0) { const j = -(1 + (-vn > VREST ? E_MM : 0)) * vn / 2; a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j; if (-vn > VREST) hit(sim, 5, -vn, a.x + nx * R, a.y + ny * R); }
  }
  // moving parts: swinging arms and turning paddles push a marble along with them
  for (const mv of B.movers) { const seg = moverAt(mv, sim.t, MV), om = seg.om, reach = mv.len + R + mv.th + .5;
    for (const m of M) { if (m.hole > 0 || Math.abs(m.y - mv.y) > reach || Math.abs(m.x - mv.x) > reach) continue;
      for (let k = 0; k < seg.length; k += 5) { const x1 = seg[k], y1 = seg[k + 1], ex = seg[k + 2] - x1, ey = seg[k + 3] - y1, px = m.x - x1, py = m.y - y1; let t = (px * ex + py * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t; const cx = x1 + ex * t, cy = y1 + ey * t, dx = m.x - cx, dy = m.y - cy, rr = R + mv.th, d2 = dx * dx + dy * dy; if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 1e-6, sx = -om * (cy - mv.y), sy = om * (cx - mv.x); m.vx -= sx; m.vy -= sy; contact(sim, m, dx / d, dy / d, rr - d, .4, m.ax, m.ay, 3); m.vx += sx; m.vy += sy; } } }
  // a lift's cleats: bars that ride up the belt, each carrying whatever lies in front of it. And the wall under an edge a marble has dropped off
  for (const b of B.belts) { const span = Math.ceil((b.y1 - b.y0) / b.p) * b.p; for (const m of M) { if (m.y < b.y0 - 2 || m.y > b.y0 + span + 2 || m.z > 0) continue; for (let c = b.y0 + (b.v * sim.t) % b.p; c < b.y1 + .2; c += b.p) { const d = m.y - c, w = R + .35; if (d >= w || d <= -w) continue;
        if (d > -.4) { m.y = c + w; if (m.vy < b.v) { if (b.v - m.vy > VREST * 3) hit(sim, 3, (b.v - m.vy) * .6, m.x, m.y); m.vy = b.v; m.vx *= .985; } } else { m.y = c - w; if (m.vy > b.v) m.vy = b.v; } break; } } }
  for (const d of B.drops) for (const m of M) if (m.y > d.y && m.y < d.y + R && m.z < d.D - .5) { if (m.vy < 24) m.vy = 24; }
  for (const m of M) {
    if (m.hole > 0) continue;
    for (let it = 0; it < 2; it++) {
      const cell = B.cells[Math.max(0, Math.min(B.cells.length - 1, Math.floor(m.y / B.CELL)))];
      for (let k = 0; k < cell.length; k++) { const id = cell[k];
        if (id >= 0) { const x1 = segs[id], y1 = segs[id + 1], ex = segs[id + 2] - x1, ey = segs[id + 3] - y1, px = m.x - x1, py = m.y - y1; let t = (px * ex + py * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t; let dx = px - ex * t, dy = py - ey * t; const d2 = dx * dx + dy * dy; if (d2 >= R * R) continue;
          const onx = segs[id + 4], ony = segs[id + 5], d = Math.sqrt(d2), inside = dx * onx + dy * ony < 0 && t > 0 && t < 1;
          const sk = segs[id + 6] === .5 ? 4 : 0; if (inside) contact(sim, m, onx, ony, R + d, segs[id + 6], m.ax, m.ay, sk); else if (d > 1e-6) contact(sim, m, dx / d, dy / d, R - d, segs[id + 6], m.ax, m.ay, sk); else contact(sim, m, onx, ony, R, segs[id + 6], m.ax, m.ay, sk); }
        else { const c = -1 - id, dx = m.x - circ[c], dy = m.y - circ[c + 1], rr = circ[c + 2] + R, d2 = dx * dx + dy * dy; if (d2 >= rr * rr) continue; const d = Math.sqrt(d2) || 1e-6, e = circ[c + 3]; contact(sim, m, dx / d, dy / d, rr - d, e, m.ax, m.ay, e > .7 ? 2 : e === .5 ? 4 : 1); if (e > .7 && m.hit > .11) { m.vx += dx / d * 5; m.vy += dy / d * 5; } }
      }
      if (m.x < -XMAX) contact(sim, m, 1, 0, -XMAX - m.x, .45, m.ax, m.ay, 8); else if (m.x > XMAX) contact(sim, m, -1, 0, m.x - XMAX, .45, m.ax, m.ay, 8);
      if (!sim.open && m.y > B.gateY - R - .25) contact(sim, m, 0, -1, m.y - (B.gateY - R - .25), .1, m.ax, m.ay, 4);
      if (m.y < R) contact(sim, m, 0, 1, R - m.y, .3, m.ax, m.ay, 0); if (m.y > B.len - R) contact(sim, m, 0, -1, m.y - (B.len - R), .2, m.ax, m.ay, 0);
    }
    const v = Math.hypot(m.vx, m.vy); if (v > 220) { m.vx *= 220 / v; m.vy *= 220 / v; } if (v > sim.top) sim.top = v;
    if (m.state === 0 && sim.open) {
      m.sec = secAt(B, m.y);
      if (m.y > B.finY) { m.state = 2; m.fin = sim.raceT; sim.finished++; sim.events.push({ t: sim.raceT, k: 'fin', m: m.id, sec: m.sec }); continue; }
      // a marble that sits still, or gets nowhere for a long while, gets a tap, the way you would tap the board
      if (m.zone === 2) { m.still = 0; m.pt = 0; m.bt = 0; } // going round a bowl is not being stuck
      m.still = v < 1.2 ? m.still + dt : 0; m.pt += dt; if (m.y > m.py + 1.5) { m.py = m.y; m.pt = 0; } if (m.y > m.by + 3) { m.by = m.y; m.bt = 0; } else m.bt += dt; // stuck for good is judged on real headway (3 cm), so marbles shuffling in a heap do not keep putting it off
      if (m.still > 1.5 || m.pt > 10) { const big = m.pt > 10; sim.events.push({ t: sim.raceT, k: big ? 'stall' : 'tap', m: m.id, sec: m.sec, x: m.x, y: m.y }); m.vx += (sim.rnd() - .5) * (big ? 40 : 16); m.vy += (big ? 12 : 5) + sim.rnd() * 5; m.still = 0; m.pt = big ? 5 : m.pt; }
    }
  }
  if (sim.finished >= M.length) { sim.endT += dt; if (sim.endT > 1.2) sim.done = true; }
  else if (sim.open) { let jam = 0; for (const m of M) if (m.state === 0 && m.bt > JAM) jam++; if (jam && jam + sim.finished >= M.length) { sim.jam = jam; sim.done = true; } } // the ones left have got nowhere for a long while: they are stuck for good
}
export function standing(sim) { return sim.M.slice().sort((a, b) => (a.state === 2 ? (b.state === 2 ? a.fin - b.fin : -1) : (b.state === 2 ? 1 : b.y - a.y))); }
// how the finish is going to come out, worked out ahead of time on a copy: how long until the first one is home, and how far behind it the second is (seconds). null if that is more than `far` away
export function ahead(sim, far = 1.2) {
  const c = { ...sim, M: sim.M.map(m => ({ ...m })), events: [], hits: [], rnd: sim.rnd.copy() }, t0 = c.raceT; let first = -1;
  while (c.raceT - t0 < far + 1) { step(c); c.hits.length = 0; const f = c.events.filter(e => e.k === 'fin'); if (f.length > 1) return { first: f[0].t - t0, gap: f[1].t - f[0].t }; if (f.length) first = f[0].t; else if (c.raceT - t0 > far) return null; }
  return first < 0 ? null : { first: first - t0, gap: 9 };
}
// a whole race with nothing drawn: how long it takes and whether anything got stuck, by section
export function check(B, n = 6, seed = 7, maxT = 400) {
  const sim = makeSim(B, n, seed); for (let k = 0; k < 120; k++) step(sim); openGate(sim);
  const lim = Math.round(maxT / STEP); let k = 0; while (!sim.done && k++ < lim) step(sim);
  const stalls = {}; let first = 0, last = 0, taps = 0; for (const e of sim.events) { if (e.k === 'tap') taps++; if (e.k === 'stall') stalls[e.sec] = (stalls[e.sec] || 0) + 1; if (e.k === 'fin') { if (!first) first = e.t; last = e.t; } }
  const spots = sim.events.filter(e => e.k === 'stall').map(e => [e.x, e.y]), stuck = sim.M.filter(m => m.state === 0).map(m => ({ x: m.x, y: m.y, sec: m.sec }));
  return { first: first || maxT, last: last || maxT, stalls, taps, top: sim.top, done: sim.finished >= n, fin: sim.finished, jam: sim.jam || 0, spots, stuck, sim };
}
