// Aggie Run Builder: the marbles. Real balls under gravity that roll on the run, hit each other, fly off and land. Pure math; runs under Node.
import { R, DS, SH, G, touch, nearest } from './track.js';
const MU = 0.010;      // rolling resistance: speed lost for each unit of push into a surface
const DRAG = 0.005;    // slows fast marbles more than slow ones
const REST = 0.32, REST_MM = 0.82, DT = 1 / 360;
export const STEP = DT;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function makeSim(T, n, seed = 1) {
  const rnd = rng(seed), M = [], cols = T.cols, g = T.gateI;
  const order = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (let q = 0; q < n; q++) {
    const slot = order[q], row = Math.floor(slot / cols), inRow = Math.min(cols, n - row * cols), c = slot % cols;
    const i = g - Math.round((R + 0.25 + row * (2 * R + 0.1)) / DS), x = (c - (inRow - 1) / 2) * (2 * R + 0.18) + (rnd() - 0.5) * 0.06;
    M.push({ id: q, x: T.px[i] + T.nx[i] * x + T.bx[i] * (R + 0.02), y: T.py[i] + T.ny[i] * x + T.by[i] * (R + 0.02), z: T.pz[i] + T.nz[i] * x + T.bz[i] * (R + 0.02), vx: 0, vy: 0, vz: 0,
      i, s: T.s[i], lastOn: i, state: 0, wait: 0, fin: 0, air: 0, gnd: 0, slow: 0, bowl: -1, bowlT: 0, offs: 0, stalls: 0, stallS: -99, mu: MU * (0.94 + rnd() * 0.12), dr: DRAG * (0.96 + rnd() * 0.08),
      nx: 0, ny: 1, nz: 0, n2x: 0, n2y: 0, n2z: 0, touch: 0, pS: 0, pT: 0 });
  }
  return { T, M, t: 0, gate: true, raceT: 0, done: false, events: [], fx: { clack: 0, knock: 0, peg: 0, land: 0 }, finished: 0, rnd };
}
export function openGate(sim) { sim.gate = false; sim.raceT = 0; }

const out = new Float64Array(12);
function hit(m, nx, ny, nz, pen, sim, e0, roll = 1) { // push a marble out of a surface and take away the speed going into it
  m.x += nx * pen; m.y += ny * pen; m.z += nz * pen;
  const vn = m.vx * nx + m.vy * ny + m.vz * nz;
  if (vn < 0) {
    const e = -vn > 28 ? e0 : 0, dv = -(1 + e) * vn; m.vx += nx * dv; m.vy += ny * dv; m.vz += nz * dv;
    const tx = m.vx - (m.vx * nx + m.vy * ny + m.vz * nz) * nx, ty = m.vy - (m.vx * nx + m.vy * ny + m.vz * nz) * ny, tz = m.vz - (m.vx * nx + m.vy * ny + m.vz * nz) * nz, tv = Math.hypot(tx, ty, tz);
    if (tv > 1e-6) { const k = Math.min(1, m.mu * -vn / tv); m.vx -= tx * k; m.vy -= ty * k; m.vz -= tz * k; }
    if (-vn > 40) { if (sim.fx.knock < -vn) sim.fx.knock = -vn; if (m.air > 0.12 && sim.fx.land < -vn) sim.fx.land = -vn; }
  }
  if (roll) { // remember up to two different surfaces it is resting on
    if (m.touch === 0) { m.nx = nx; m.ny = ny; m.nz = nz; m.touch = 1; }
    else if (m.touch === 1 && nx * m.nx + ny * m.ny + nz * m.nz < 0.96) { m.n2x = nx; m.n2y = ny; m.n2z = nz; m.touch = 2; }
    else if (m.touch === 2 && nx * m.nx + ny * m.ny + nz * m.nz < 0.96 && nx * m.n2x + ny * m.n2y + nz * m.n2z < 0.96) m.touch = 3;
  }
}

function onTrack(m, sim) {
  const T = sim.T; let i = m.i;
  if (i >= 0) { // look near where it was
    const r = T.runs[T.run[i]], lo = Math.max(r[0], i - 8), hi = Math.min(r[1] - 1, i + 8); let bd = 1e18, bi = i;
    for (let j = lo; j <= hi; j++) { const dx = T.px[j] - m.x, dy = T.py[j] - m.y, dz = T.pz[j] - m.z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bi = j; } }
    const reach = T.w[bi] + 4.2; i = bd > reach * reach ? -1 : bi;
  }
  if (i < 0) i = nearest(T, m.x, m.y, m.z, 10);
  m.i = i; if (i < 0) return;
  const r = T.runs[T.run[i]]; let dx = m.x - T.px[i], dy = m.y - T.py[i], dz = m.z - T.pz[i];
  const st = dx * T.tx[i] + dy * T.ty[i] + dz * T.tz[i];
  let j = st > 0 ? i + 1 : i - 1; if (j < r[0] || j >= r[1]) j = i;
  const f = j === i ? 0 : Math.min(1, Math.abs(st) / DS), g = 1 - f;
  const px = T.px[i] * g + T.px[j] * f, py = T.py[i] * g + T.py[j] * f, pz = T.pz[i] * g + T.pz[j] * f;
  let nx = T.nx[i] * g + T.nx[j] * f, ny = T.ny[i] * g + T.ny[j] * f, nz = T.nz[i] * g + T.nz[j] * f;
  let bx = T.bx[i] * g + T.bx[j] * f, by = T.by[i] * g + T.by[j] * f, bz = T.bz[i] * g + T.bz[j] * f;
  const nl = Math.hypot(nx, ny, nz), bl = Math.hypot(bx, by, bz); nx /= nl; ny /= nl; nz /= nl; bx /= bl; by /= bl; bz /= bl;
  dx = m.x - px; dy = m.y - py; dz = m.z - pz;
  const lx = dx * nx + dy * ny + dz * nz, ly = dx * bx + dy * by + dz * bz;
  if (j === i && ((i === r[0] && st < -0.3) || (i === r[1] - 1 && st > 0.3))) return; // past an open end
  m.sNow = T.s[i] + st;
  if (!T.solid[i]) return;
  const kap = T.kap[i] * g + T.kap[j] * f, w = T.w[i] * g + T.w[j] * f, h = T.h[i] * g + T.h[j] * f, cov = T.cov[i] * g + T.cov[j] * f;
  const n = touch(lx, ly, kap, w, h, cov, out);
  for (let k = 0; k < n; k++) { const a = out[k * 3], b = out[k * 3 + 1]; hit(m, a * nx + b * bx, a * ny + b * by, a * nz + b * bz, out[k * 3 + 2], sim, REST); }
  if (n) { m.lastOn = i; m.onI = i; if (T.sticky[i]) { m.vx *= 0.985; m.vy *= 0.985; m.vz *= 0.985; }
    if (T.guide[i]) { const vl = (m.vx * nx + m.vy * ny + m.vz * nz) * 9 * DT; m.vx -= nx * vl; m.vy -= ny * vl; m.vz -= nz * vl; } } // the run-up to a jump straightens them out
}

function seg2(qx, qy, ax, ay, bx, by, o, k) { // marble against a straight wall in a 2D slice; returns 1 if touching
  const ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((qx - ax) * ex + (qy - ay) * ey) / (ex * ex + ey * ey))), dx = qx - (ax + ex * t), dy = qy - (ay + ey * t), d = Math.hypot(dx, dy) || 1e-9;
  if (d >= R + SH) return 0; o[k * 3] = dx / d; o[k * 3 + 1] = dy / d; o[k * 3 + 2] = R + SH - d; return 1;
}
function inBowl(m, sim) {
  const T = sim.T; let inside = -1;
  for (let b = 0; b < T.bowls.length; b++) {
    const B = T.bowls[b], dx = m.x - B.x, dz = m.z - B.z, rho = Math.hypot(dx, dz), y = m.y - B.y0;
    if (rho > B.rR + 2 || y < -8 || y > B.yR + B.wall + 6) continue;
    let n = 0; const lim = R + SH;
    // the doughnut: centre (rc, 0), marble rides its outside
    const cx = B.rc - rho, cy = y, d = Math.hypot(cx, cy) || 1e-9, a = Math.atan2(cy, cx), Rm = B.Ra - SH;
    if (a >= -0.3 && a <= B.a1) { const gap = d - Rm, dist = Math.abs(gap); if (dist < lim) { const sg = gap < 0 ? -1 : 1; out[0] = sg * -cx / d; out[1] = sg * cy / d; out[2] = lim - dist; n = 1; } }
    n += seg2(rho, y, B.rh - SH, -1.5, B.rh - SH, -6, out, n);                       // the hole's wall
    n += seg2(rho, y, B.r1, B.y1 - SH, B.rR, B.yR - SH, out, n);                     // the flat rim
    let da = Math.atan2(dz, dx) - B.entA; da = Math.atan2(Math.sin(da), Math.cos(da));
    const qa = da * B.dir, gate = qa > -0.14 && qa < 0.8;                           // the gap in the wall where the gutter comes in
    if (!gate) n += seg2(rho, y, B.rR + SH, B.yR, B.rR + SH, B.yR + B.wall, out, n);
    const ux = rho > 1e-6 ? dx / rho : 1, uz = rho > 1e-6 ? dz / rho : 0;
    for (let k = 0; k < n; k++) hit(m, out[k * 3] * ux, out[k * 3 + 1], out[k * 3] * uz, out[k * 3 + 2], sim, REST);
    if (rho < B.rR + 0.5 && y > -6 && y < B.yR + B.wall + 2) { inside = b; if (n) { m.lastOn = B.endI; m.onI = -2; } m.sNow = B.s0 + B.sLen * Math.max(0, Math.min(1, (B.re - rho) / (B.re - B.rh))) * (y < -1 ? 1 : 0.95); }
  }
  if (inside >= 0) { if (m.bowl !== inside) { m.bowl = inside; m.bowlT = 0; } m.bowlT += DT; if (m.bowlT > 16) { const B = T.bowls[inside]; m.x = B.x; m.z = B.z; m.y = B.y0 - 2; m.vx = m.vz = 0; m.vy = -20; } } else m.bowl = -1;
}

function respawn(m, sim, ahead) {
  const T = sim.T; let j = Math.min(T.n - 30, m.lastOn + ahead);
  for (let guard = 0; guard < T.n; guard++) { let ok = true; for (let k = 0; k < 14 && ok; k++) if (!T.solid[j + k] || T.run[j + k] !== T.run[j]) ok = false; if (ok) break; j = Math.min(T.n - 30, j + 6); if (j >= T.n - 30) break; }
  if (j > T.finI - 6 && m.lastOn < T.finI - 30) j = T.finI - 12;
  const up = T.cov[j] > 0.5 ? R + 0.3 : R + 0.6;
  for (const o of sim.M) if (o !== m && Math.hypot(o.x - T.px[j], o.y - T.py[j] - up, o.z - T.pz[j]) < 2.2 * R) return false; // somebody is there; wait
  m.x = T.px[j] + T.bx[j] * up; m.y = T.py[j] + T.by[j] * up; m.z = T.pz[j] + T.bz[j] * up; m.vx = T.tx[j] * 28; m.vy = T.ty[j] * 28; m.vz = T.tz[j] * 28;
  m.i = j; m.lastOn = j; m.state = 0; m.air = 0; m.gnd = 0; m.slow = 0; m.bowl = -1; return true;
}

export function step(sim) {
  const T = sim.T, M = sim.M, dt = DT; sim.t += dt; if (!sim.gate) sim.raceT += dt;
  for (const m of M) {
    if (m.state === 1) { m.wait -= dt; if (m.wait <= 0 && !respawn(m, sim, 22)) m.wait = 0.15; continue; }
    m.vy -= G * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
    m.touch = 0; m.sNow = undefined; m.onI = -1;
    onTrack(m, sim); if (T.bowls.length) inBowl(m, sim);
    const i = m.i;
    if (i >= 0) {
      for (const p of T.pegs) { // pegs
        if (Math.abs(p.i - i) > 8) continue; const dx = m.x - p.px, dy = m.y - p.py, dz = m.z - p.pz, al = dx * p.ax + dy * p.ay + dz * p.az; if (al < -R || al > p.h + R) continue;
        const rx = dx - al * p.ax, ry = dy - al * p.ay, rz = dz - al * p.az, d = Math.hypot(rx, ry, rz) || 1e-9;
        if (d < R + p.r) { const v0 = Math.hypot(m.vx, m.vy, m.vz); hit(m, rx / d, ry / d, rz / d, R + p.r - d, sim, 0.45, 0); if (v0 > 12) sim.fx.peg = Math.max(sim.fx.peg, v0);
          const j = p.i, side = (rx * T.nx[j] + ry * T.ny[j] + rz * T.nz[j]) / d; // dead centre on a peg: no real marble balances there
          if (Math.abs(side) < 0.25 && v0 < 6) { const kick = (side > 0.02 ? 1 : side < -0.02 ? -1 : (sim.rnd() < 0.5 ? -1 : 1)) * 9; m.vx += T.nx[j] * kick; m.vy += T.ny[j] * kick; m.vz += T.nz[j] * kick; } }
      }
      for (const c of T.caps) { // closed ends
        if (Math.abs(c.i - i) > 30 || T.run[c.i] !== T.run[i]) continue; const d = ((m.x - T.px[c.i]) * T.tx[c.i] + (m.y - T.py[c.i]) * T.ty[c.i] + (m.z - T.pz[c.i]) * T.tz[c.i]) * c.dir;
        if (d < R) hit(m, T.tx[c.i] * c.dir, T.ty[c.i] * c.dir, T.tz[c.i] * c.dir, R - d, sim, 0.2, 0);
      }
      if (sim.gate && Math.abs(i - T.gateI) < 60) { const g = T.gateI, d = (m.x - T.px[g]) * T.tx[g] + (m.y - T.py[g]) * T.ty[g] + (m.z - T.pz[g]) * T.tz[g]; if (d > -R) { const k = d + R; m.x -= T.tx[g] * k; m.y -= T.ty[g] * k; m.z -= T.tz[g] * k; const vn = m.vx * T.tx[g] + m.vy * T.ty[g] + m.vz * T.tz[g]; if (vn > 0) { m.vx -= T.tx[g] * vn; m.vy -= T.ty[g] * vn; m.vz -= T.tz[g] * vn; } } }
    }
    if (m.y < R) { // the table
      m.y = R; if (m.vy < 0) m.vy = -m.vy > 30 ? -m.vy * 0.35 : 0; const k = Math.max(0, 1 - 2.2 * dt); m.vx *= k; m.vz *= k; m.gnd += dt;
      if (m.state === 0 && m.gnd > 0.05) { m.state = 1; m.wait = 1.25; m.offs++; sim.events.push({ t: sim.raceT, k: 'off', m: m.id, pc: T.pc[Math.max(0, m.lastOn)] }); }
      if (m.state === 2) m.gnd = 0;
    }
    if (m.touch > 0) { // rolling: part of gravity's pull along the surface goes into spinning the marble
      const k = 2 / 7 * dt; m.air = 0;
      if (m.touch === 1) { const gn = -G * m.ny; m.vx -= (-gn * m.nx) * k; m.vy -= (-G - gn * m.ny) * k; m.vz -= (-gn * m.nz) * k; }
      else if (m.touch === 2) { // in a corner it can only roll along the corner
        let cx = m.ny * m.n2z - m.nz * m.n2y, cy = m.nz * m.n2x - m.nx * m.n2z, cz = m.nx * m.n2y - m.ny * m.n2x; const l = Math.hypot(cx, cy, cz);
        if (l > 1e-6) { cx /= l; cy /= l; cz /= l; const ga = -G * cy; m.vx -= ga * cx * k; m.vy -= ga * cy * k; m.vz -= ga * cz * k; }
      }
    } else { m.air += dt; }
    const sp = Math.hypot(m.vx, m.vy, m.vz), dk = Math.max(0, 1 - m.dr * sp * dt); m.vx *= dk; m.vy *= dk; m.vz *= dk;
    if (m.sNow !== undefined && (m.touch > 0 || m.sNow < m.s + 30)) m.s = m.sNow;
    if (m.state === 0 && !sim.gate) {
      if (m.s >= T.finS) { m.state = 2; m.fin = sim.raceT; sim.finished++; sim.events.push({ t: sim.raceT, k: 'fin', m: m.id }); }
      else if (m.air > 3.2) { m.state = 1; m.wait = 0.6; m.offs++; sim.events.push({ t: sim.raceT, k: 'off', m: m.id, pc: T.pc[Math.max(0, m.lastOn)] }); }
      else if (sp < 4 && m.touch > 0) { m.slow += dt; if (m.slow > 1.8) { // stuck: a flick to get it going
        const far = Math.abs(m.s - m.stallS) < 14; m.stalls = far ? m.stalls + 1 : 1; m.stallS = m.s; m.slow = 0; sim.events.push({ t: sim.raceT, k: 'stall', m: m.id, pc: T.pc[Math.max(0, m.lastOn)] });
        if (m.stalls >= 3) { m.state = 1; m.wait = 0.1; m.lastOn += 50; m.stalls = 0; } else if (m.onI >= 0) { const j = m.onI; m.vx += T.tx[j] * 45; m.vy += T.ty[j] * 45 + 12; m.vz += T.tz[j] * 45; } else { m.vx += (sim.rnd() - 0.5) * 60; m.vz += (sim.rnd() - 0.5) * 60; }
      } } else m.slow = Math.max(0, m.slow - dt);
      if (m.state === 0) { if (m.s > m.pS + 3 || m.bowl >= 0) { m.pS = m.s; m.pT = 0; } else if ((m.pT += dt) > 4.5) { m.pT = 0; m.state = 1; m.wait = 0.1; m.lastOn += 30; sim.events.push({ t: sim.raceT, k: 'stall', m: m.id, pc: T.pc[Math.max(0, Math.min(T.n - 1, m.lastOn))] }); } }
    }
  }
  for (let a = 0; a < M.length; a++) { const p = M[a]; if (p.state === 1) continue; for (let b = a + 1; b < M.length; b++) { // marble against marble
    const q = M[b]; if (q.state === 1) continue; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= 4 * R * R || d2 < 1e-12) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, pen = (2 * R - d) / 2; p.x -= nx * pen; p.y -= ny * pen; p.z -= nz * pen; q.x += nx * pen; q.y += ny * pen; q.z += nz * pen;
    const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny + (q.vz - p.vz) * nz; if (rv < 0) { const e = -rv > 14 ? REST_MM : 0, jimp = -(1 + e) * rv / 2; p.vx -= nx * jimp; p.vy -= ny * jimp; p.vz -= nz * jimp; q.vx += nx * jimp; q.vy += ny * jimp; q.vz += nz * jimp; if (-rv > 10 && sim.fx.clack < -rv) sim.fx.clack = -rv; }
  } }
  if (!sim.gate && !sim.done && (sim.finished >= M.length || sim.raceT > 180)) sim.done = true;
}

export function standing(sim) { return [...sim.M].sort((a, b) => (a.state === 2 && b.state === 2) ? a.fin - b.fin : a.state === 2 ? -1 : b.state === 2 ? 1 : b.s - a.s); }

// run a whole race at once, with nothing drawn, and say what happened. Used to check a build.
export function check(T, n = 6, seed = 7, maxT = 150) {
  const sim = makeSim(T, n, seed); for (let k = 0; k < 220; k++) step(sim); openGate(sim);
  let top = 0; const steps = Math.round(maxT / DT);
  for (let k = 0; k < steps && !sim.done; k++) { step(sim); if ((k & 15) === 0) for (const m of sim.M) { const v = Math.hypot(m.vx, m.vy, m.vz); if (v > top) top = v; } }
  const offs = {}, stalls = {}; for (const e of sim.events) { if (e.k === 'off') offs[e.pc] = (offs[e.pc] || 0) + 1; if (e.k === 'stall') stalls[e.pc] = (stalls[e.pc] || 0) + 1; }
  const fins = sim.M.filter(m => m.state === 2).map(m => m.fin).sort((a, b) => a - b);
  return { n, finished: fins.length, first: fins[0] || 0, last: fins[fins.length - 1] || 0, offs, stalls, top, order: standing(sim).map(m => m.id), sim };
}
