// Marble Derby. One player against five computer marbles.
// Watch a race or play one: six marbles line up behind a gate, it lifts, and they run a banked course.
import * as THREE from './three.module.min.js';
import { VW, VH, canRecord, recStart, recStop, recFrame } from './rec.js';

export const BUILD = 'mb-v37';
const R = 0.5, G = 9.8, DS = 0.5, W = 3.6, U0 = 1.2, KW = 0.35;
const $ = id => document.getElementById(id);
// Two faces of one game. The public one (catseyederby.com) is what this file says by itself. The family one is this file plus
// js/family.js, which only the family address loads: its names, signs and code screen live there, not here.
const PUB = !!window.__mbPub, FAM = (!PUB && window.__mbFam) || {}, GAME = FAM.name || "Cat's Eye Derby", SITE = PUB ? 'catseyederby.com' : '';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (a, b) => a + Math.random() * (b - a);
const Y = new THREE.Vector3(0, 1, 0);

export const MARBLES = [
  { id: 'blue', name: "Blue Cat's Eye", kind: 'cat', c: 0x1450e6, c2: 0xdfeaff, ui: '#2a6cf0' },
  { id: 'green', name: "Green Cat's Eye", kind: 'cat', c: 0x0c9a48, c2: 0xeaffc8, ui: '#18a558' },
  { id: 'amber', name: 'Amber Tiger', kind: 'cat', c: 0xf5a004, c2: 0xc93200, ui: '#f0a010' },
  { id: 'agate', name: 'Red Agate', kind: 'tex', t: 'm-agate', ui: '#c8321e', fb: ['#b3261a', '#f0a060', '#fff1e0'] },
  { id: 'swirl', name: 'Purple Swirl', kind: 'tex', t: 'm-swirl', ui: '#7a3fc4', fb: ['#6a2fc0', '#ffffff', '#35c0c8'] },
  { id: 'galaxy', name: 'Midnight Galaxy', kind: 'tex', t: 'm-galaxy', ui: '#27335f', fb: ['#0b1030', '#153a55', '#e8b040'] },
];

export const COURSES = [
  { id: 'gulch', name: 'Sandy Gulch', blurb: 'Big sweeping turns through the backyard. A good first run.', level: 'Easy',
    theme: 'yard', surf: 'sand', roll: 0.022, drag: 0.0042, grip: 2.6, ground: 0x6f8f3a, wall: 0xb98a4e, feat: ['tractor', 'jump', 'sprinkler', 'split'],
    segs: [['s', 46, .30], ['t', 80, 22, .13], ['s', 24, .10], ['t', -150, 18, .12], ['s', 30, .16], ['t', 200, 15, .11], ['s', 20, .09],
      ['t', -110, 20, .12], ['s', 36, .24], ['t', 95, 17, .10], ['t', -95, 17, .10], ['s', 26, .12], ['t', -170, 16, .11], ['s', 30, .14],
      ['t', 120, 21, .10], ['s', 44, .30], ['s', 26, .05]] },
  { id: 'timber', name: 'Timber Twister', blurb: 'A wooden run through the pines with a corkscrew drop.', level: 'Medium',
    theme: 'pines', surf: 'wood', roll: 0.018, drag: 0.0040, grip: 2.3, fly: 6.5, ground: 0x4a3a24, wall: 0x7a5230, feat: ['jump', 'husky', 'split', 'tractor'], tunnel: [.5, 30],
    segs: [['s', 40, .34], ['t', -70, 16, .12], ['t', 70, 16, .12], ['s', 22, .14], ['t', 560, 13, .125], ['s', 30, .20], ['t', -100, 14, .10],
      ['t', 100, 14, .10], ['t', -100, 14, .10], ['s', 34, .26], ['t', 185, 14, .11], ['s', 22, .10], ['t', -150, 17, .11], ['s', 28, .15],
      ['t', 90, 15, .10], ['s', 44, .34], ['s', 26, .05]] },
  { id: 'icicle', name: 'Icicle Run', blurb: 'Slick ice, long fast straights and sliding chicanes.', level: 'Fast',
    theme: 'snow', surf: 'ice', roll: 0.010, drag: 0.0036, grip: 1.25, fly: 11, ground: 0xdfeaf4, wall: 0x9fc4e0, feat: ['split', 'jump', 'husky', 'jump'],
    segs: [['s', 60, .32], ['t', 60, 30, .10], ['t', -60, 30, .10], ['s', 50, .18], ['t', -190, 20, .10], ['s', 40, .16], ['t', 45, 16, .10],
      ['t', -45, 16, .10], ['t', 45, 16, .10], ['t', -45, 16, .10], ['s', 44, .22], ['t', 215, 19, .10], ['s', 30, .12], ['t', -130, 24, .10],
      ['s', 46, .16], ['t', 100, 22, .09], ['s', 50, .32], ['s', 26, .05]] },
  { id: 'orchard', name: 'Cherry Lane', blurb: 'Down the rows of the orchard. Mind the tractor.', level: 'Easy',
    theme: 'orchard', surf: 'dirt', roll: 0.021, drag: 0.0041, grip: 2.5, ground: 0x8a7a3a, wall: 0x8a5a34, feat: ['tractor', 'jump', 'split', 'sprinkler', 'husky'],
    segs: [['s', 50, .30], ['t', 100, 24, .12], ['s', 34, .12], ['t', -100, 24, .12], ['s', 44, .18], ['t', -160, 18, .11], ['s', 36, .14],
      ['t', 140, 20, .11], ['s', 62, .16], ['t', 90, 18, .10], ['t', -180, 17, .11], ['s', 42, .14], ['t', 110, 22, .10], ['s', 46, .30], ['s', 26, .05]] },
  { id: 'lantern', name: 'Lantern Loop', blurb: 'A night race under the string lights, with a spiral and a tunnel.', level: 'Hard',
    theme: 'night', surf: 'night', roll: 0.017, drag: 0.0039, grip: 2.2, fly: 6.5, ground: 0x1c2a3a, wall: 0x2a3f6a, feat: ['jump', 'split', 'tractor', 'jump'], tunnel: [.4, 30],
    segs: [['s', 44, .32], ['t', -90, 18, .12], ['s', 28, .12], ['t', 400, 14, .12], ['s', 44, .18], ['t', -120, 15, .10], ['t', 120, 15, .10],
      ['s', 56, .20], ['t', 170, 16, .11], ['s', 32, .12], ['t', -200, 15, .11], ['s', 40, .14], ['t', 80, 20, .10], ['s', 46, .32], ['s', 26, .05]] },
  { id: 'kitchen', name: FAM.kitchen || 'The Kitchen Counter', blurb: 'Across the kitchen counter, past the pots and through the bread box.', level: 'Medium',
    theme: 'kitchen', surf: 'counter', roll: 0.016, drag: 0.0040, grip: 2.3, fly: 6.5, ground: 0x9a7a55, wall: 0xb8894e, feat: ['split', 'jump', 'husky', 'sprinkler', 'jump'], tunnel: [.35, 26],
    segs: [['s', 50, .30], ['t', 70, 26, .10], ['s', 48, .16], ['t', -200, 16, .11], ['s', 32, .14], ['t', 90, 14, .10], ['t', -90, 14, .10], ['t', 90, 14, .10],
      ['s', 58, .20], ['t', -150, 18, .11], ['s', 44, .14], ['t', 190, 17, .11], ['s', 32, .12], ['t', -80, 22, .10], ['s', 48, .30], ['s', 26, .05]] },
];

const THEMES = {
  yard: { pano: 'pano-yard', sky: 0x8ec4f0, hor: 0xcfe6f5, gnd: 0x6f8f3a, sun: [0.5, 0.8, 0.35], sunC: 0xfff0d0, amb: 0.95 },
  pines: { pano: 'pano-pines', sky: 0x86b8d8, hor: 0xbfd6c0, gnd: 0x4a3a24, sun: [-0.45, 0.75, 0.4], sunC: 0xffe4b0, amb: 0.85 },
  snow: { pano: 'pano-snow', sky: 0x9ccbf2, hor: 0xe4f0fa, gnd: 0xdfeaf4, sun: [0.35, 0.7, -0.5], sunC: 0xffffff, amb: 1.05 },
  orchard: { pano: 'pano-orchard', sky: 0x8cc2ee, hor: 0xe6e2c0, gnd: 0x8a7a3a, sun: [0.55, 0.7, 0.3], sunC: 0xffe9c0, amb: 0.95 },
  night: { pano: 'pano-night', sky: 0x0c1838, hor: 0x1a2c55, gnd: 0x16202e, sun: [-0.3, 0.8, 0.4], sunC: 0xe2e8ff, amb: 1.6, sunI: 2.6, dim: 0x9aa6d0 },
  kitchen: { pano: 'pano-kitchen', sky: 0xf0dfc0, hor: 0xe8d2a8, gnd: 0x9a7a55, sun: [0.4, 0.8, 0.35], sunC: 0xfff0d2, amb: 1.0 },
};

// ---------------------------------------------------------------- renderer
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const Q = { high: true, dpr: Math.min(window.devicePixelRatio || 1, 2) };
try { if (localStorage.getItem('mb.low') === '1') Q.high = false; } catch (e) {}
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 4000);
const VID = { on: false, out: null, url: '', end: 0, card: null };   // a video being made: the replay, drawn tall and recorded (rec.js)
function resize() {
  if (VID.on) { renderer.setPixelRatio(1); renderer.setSize(VW, VH, false); camera.aspect = VW / VH; camera.updateProjectionMatrix(); if (mode && mode.fit) mode.fit(); return; }
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Q.high ? Q.dpr : Math.min(Q.dpr, 1.25));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (mode && mode.fit) mode.fit();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));

// ---------------------------------------------------------------- textures
const loader = new THREE.TextureLoader();
const texCache = {};
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fallbackSwirl(cols) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = cols[0]; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = cols[1 + (i % (cols.length - 1))]; g.lineWidth = 3 + (i % 5) * 3; g.globalAlpha = .75; g.beginPath();
      const y0 = (i * 37) % h;
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / 40 + i) * 22 + Math.sin(x / 13 + i * 2) * 6);
      g.stroke();
    }
  });
}
function fallbackFlat(col, speck) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = speck; g.globalAlpha = Math.random() * .25; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
}
// loads img/<name>.webp; until it arrives (or if it never does) a painted stand-in is used
function tex(name, fb, opt = {}) {
  const key = name + JSON.stringify(opt);
  if (texCache[key]) return texCache[key];
  const t = fb(); texCache[key] = t;
  const apply = x => {
    x.wrapS = opt.ws || THREE.RepeatWrapping; x.wrapT = opt.wt || THREE.RepeatWrapping;
    if (opt.rep) x.repeat.set(opt.rep[0], opt.rep[1]);
    x.anisotropy = 4; x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true;
  };
  apply(t);
  loader.load('img/' + name + '.webp?v=' + BUILD, im => { t.dispose(); t.image = im.image; apply(t); t.userData.real = true; if (opt.onload) opt.onload(t); }, undefined, () => {});
  return t;
}

// ---------------------------------------------------------------- sound
const SFX = { ctx: null, buf: {}, on: true, loops: {} };
try { SFX.on = localStorage.getItem('mb.snd') !== '0'; } catch (e) {}
const SOUNDS = ['crowd', 'cheer', 'roll', 'clack', 'fanfare'];
function sndInit() {
  if (SFX.ctx) { sndWake(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  sndCtx(AC);
  SOUNDS.forEach(n => fetch('audio/' + n + '.mp3?v=' + BUILD).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => SFX.ctx.decodeAudioData(b))
    .then(d => { SFX.buf[n] = d; if (SFX.want && SFX.want[n]) loop(n, SFX.want[n]); }).catch(() => {}));
  annLoad();
}
// An iPhone mutes web sound with the ring switch unless the page says it is 'playback', and it stops the sound
// (state 'interrupted', or 'running' but silent) when the app leaves the screen. So: say playback, pause when hidden,
// wake on every touch, and if a wake has not worked by the next touch, start a fresh context with the clips already loaded.
function sndCtx(AC) {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  SFX.ctx = new AC(); SFX.master = SFX.ctx.createGain(); SFX.master.gain.value = SFX.on ? 1 : 0; SFX.master.connect(SFX.ctx.destination); SFX.loops = {}; SFX.dead = false; SFX.away = false;
}
function sndWake() {
  const c = SFX.ctx; if (!c) return;
  if (SFX.dead) {
    const AC = window.AudioContext || window.webkitAudioContext; try { c.close(); } catch (e) {}
    sndCtx(AC); ANN.until = 0; ANN.src = null; ANN.q = null; ANN.pend = null; ANN.last = {};
    for (const n in (SFX.want || {})) loop(n, SFX.want[n]); return;
  }
  if (c.state !== 'running' || SFX.away) {
    SFX.away = false; try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    clearTimeout(SFX.wk); SFX.wk = setTimeout(() => { if (SFX.ctx === c && c.state !== 'running' && !document.hidden) SFX.dead = true; }, 800);
  }
}
document.addEventListener('visibilitychange', () => {
  const c = SFX.ctx; if (!c) return;
  if (document.hidden) { SFX.away = true; try { const p = c.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  else sndWake();
});
['pointerdown', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, sndWake, true));
window.addEventListener('pageshow', sndWake);
function play(name, vol = 1, rate = 1) {
  if (!SFX.ctx) return;
  const b = SFX.buf[name];
  if (!b) { if (name === 'clack') blip(1800, .04, vol * .5); return; }
  const s = SFX.ctx.createBufferSource(), g = SFX.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g); g.connect(SFX.master); s.start();
}
function blip(f, dur, vol) {
  if (!SFX.ctx) return; const o = SFX.ctx.createOscillator(), g = SFX.ctx.createGain(), t = SFX.ctx.currentTime;
  o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(SFX.master); o.start(t); o.stop(t + dur + .02);
}
function loop(name, vol) {
  SFX.want = SFX.want || {}; SFX.want[name] = vol;
  if (!SFX.ctx || !SFX.buf[name]) return null;
  let L = SFX.loops[name];
  if (!L) {
    const s = SFX.ctx.createBufferSource(), g = SFX.ctx.createGain(); s.buffer = SFX.buf[name]; s.loop = true; s.loopStart = .06; s.loopEnd = s.buffer.duration - .06; g.gain.value = 0;
    s.connect(g); g.connect(SFX.master); s.start(); L = SFX.loops[name] = { s, g };
  }
  L.g.gain.setTargetAtTime(vol, SFX.ctx.currentTime, .15); return L;
}
function loopRate(name, r) { const L = SFX.loops[name]; if (L) L.s.playbackRate.setTargetAtTime(r, SFX.ctx.currentTime, .1); }
// the announcers: Jim calls the race in the third person, Rusty says the obvious now and then.
// Nobody is ever cut off: a line always finishes, Rusty waits for a gap after Jim, and Jim waits for Rusty.
const ANN = { on: true, until: 0, who: '', q: null, pend: null, last: {}, rot: {}, gapI: 14 };
try { ANN.on = localStorage.getItem('mb.ann') !== '0'; } catch (e) {}
const seq = (p, a) => a.map(x => p + x);
const AJ = { off: PUB ? ['j-start1', 'j-start2', 'j-start3p'] : seq('j-start', [1, 2, 3]), 'lead-x': seq('j-leadx', [1, 2]), 'back-x': ['j-backx'], 'win-x': ['j-winx'],
  fly: seq('j-fly', [1, 2, 3]), tractor: ['j-tractor'], husky: ['j-husky'], protest: ['j-protest'], jump: ['j-jump'], final: seq('j-final', [1, 2]), lap: ['j-lap'], photo: ['j-photo'], close: ['j-close'], over: seq('j-over', [1, 2]),
  almond: ['j-almond'], ghost: [PUB ? 'j-ghostp' : 'j-ghost'], treat: ['j-treat'], cup: ['j-cup'],
  'fly-x': seq('j-fly', [1, 2, 3]), 'ahead-x': ['j-aheadx'], 'still-x': ['j-stillx'], 'second-x': ['j-secondx'], tight: seq('j-tight', [1, 2]) };
for (let k = 0; k < 6; k++) { AJ['lead-' + k] = ['j-lead' + k + 'a', 'j-lead' + k + 'b']; AJ['back-' + k] = ['j-back' + k]; AJ['win-' + k] = ['j-win' + k]; AJ['fly-' + k] = ['j-fly' + k + 'a', 'j-fly' + k + 'b']; AJ['ahead-' + k] = ['j-ahead' + k]; AJ['still-' + k] = ['j-still' + k]; AJ['second-' + k] = ['j-second' + k]; }
const AR = { off: seq('r-start', [1, 2, 3]), lead: seq('r-lead', [1, 2, 3]), back: seq('r-back', [1, 2]), fly: seq('r-fly', [1, 2, 3]), tractor: ['r-tractor'], final: ['r-final'], lap: ['r-lap'], close: ['r-close'], protest: [PUB ? 'r-protestp' : 'r-protest'],
  win: ['r-win', 'r-lose2'], over: seq('r-lose', [1, 2]), photo: ['r-photo'], husky: ['r-husky'], puddle: ['r-puddle'], ghost: [PUB ? 'r-ghostp' : 'r-ghost'], jump: ['r-jump'], almond: ['r-almond'], treat: ['r-treat'], cup: ['r-cup'] };
const AIDLE = []; for (let k = 1; k <= 36; k++) { AIDLE.push('r-g' + (k < 10 ? '0' : '') + k); if (k % 4 === 2 && k / 4 < 8) AIDLE.push('x-' + Math.ceil(k / 4)); }
const ANN_ALL = () => [].concat(...Object.values(AJ), ...Object.values(AR), AIDLE).filter((n, k, a) => a.indexOf(n) === k);
// the lines about what is happening load first; Rusty's quiet-moment lines (a third of the bytes) follow 40 seconds later,
// so a first visit is not asked for everything at once
function annLoad() {
  if (ANN.loaded || !SFX.ctx) return; ANN.loaded = true; const idle = new Set(AIDLE), all = ANN_ALL().filter(n => !idle.has(n)); let k = 0, late = false;
  const one = () => { const n = all[k++]; if (!n) { if (!late) { late = true; setTimeout(() => { AIDLE.forEach(x => all.push(x)); for (let q = 0; q < 3; q++) one(); }, 40000); } return; } fetch('audio/' + n + '.mp3?v=' + BUILD).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => SFX.ctx.decodeAudioData(b)).then(d => { SFX.buf[n] = d; }).catch(() => {}).then(one); };
  for (let q = 0; q < 5; q++) one();
}
function annPick(list, key) { const n = list.length; ANN.rot[key] = ((ANN.rot[key] == null ? Math.floor(Math.random() * n) : ANN.rot[key]) + 1) % n; return list[ANN.rot[key]]; }
function annPlay(file) {
  const b = SFX.buf[file]; if (!b) return false; const now = SFX.ctx.currentTime;
  const s = SFX.ctx.createBufferSource(), g = SFX.ctx.createGain(); s.buffer = b; g.gain.value = 1.15; s.connect(g); g.connect(SFX.master); s.start(); ANN.src = s; ANN.until = now + b.duration; ANN.who = file[0] === 'j' ? 'j' : 'r';
  (ANN.log || (ANN.log = [])).push([file, +now.toFixed(2), +b.duration.toFixed(2)]); return true;
}
const annFree = now => now >= ANN.until + (ANN.who === 'r' ? .45 : .6);
function ann(id, pri = 1, gap = 0) {
  if (!id || !ANN.on || !SFX.ctx || !SFX.on) return; const now = SFX.ctx.currentTime;
  if (gap && ANN.last[id] && now - ANN.last[id] < gap) return;
  const js = AJ[id] || [], rk = id.replace(/-.*$/, ''), rs = AR[rk] || [];
  const rf = rs.length && Math.random() < (pri >= 4 ? .5 : pri >= 3 ? .4 : .3) ? annPick(rs, 'r' + rk) : null;
  ANN.nev = (ANN.nev || 0) + 1; if (rf) ANN.nrf = (ANN.nrf || 0) + 1;
  if (!js.length) { if (rf && annFree(now) && !ANN.pend && !ANN.q && annPlay(rf)) ANN.last[id] = now; return; }
  if (pri < 2 && ANN.who === 'j' && now < ANN.until + 1.6) return;   // small calls leave Jim room to breathe, and Rusty room to speak
  if (pri < 3 && ANN.q) return;                                      // Rusty is about to answer: only the big moments go first
  const jf = annPick(js, 'j' + id); if (!SFX.buf[jf]) return; ANN.last[id] = now; if (rk === 'fly') ANN.flyT = now;
  if (annFree(now) && !ANN.pend) { annPlay(jf); ANN.q = rf; return; }
  if (!ANN.pend || pri >= ANN.pend.pri) ANN.pend = { jf, rf, pri, exp: now + (pri >= 4 ? 30 : pri >= 3 ? 6 : 2.5) };
}
// every frame: what is waiting to be said, in turn; and something obvious from Rusty when it has been quiet a while
function annTick(st) {
  if (!ANN.on || !SFX.ctx || !SFX.on) return; const now = SFX.ctx.currentTime; if (now < ANN.until) return;
  if (ANN.pend) { if (now > ANN.pend.exp) ANN.pend = null; else { if (annFree(now)) { const p = ANN.pend; ANN.pend = null; annPlay(p.jf); ANN.q = p.rf; } return; } }
  if (ANN.q) { if (now >= ANN.until + .55) { const q = ANN.q; ANN.q = null; annPlay(q); } return; }
  if (!st || st.phase !== 'go' || st.t < 12 || now < ANN.until + ANN.gapI) return;
  let k = 0; try { k = +localStorage.getItem('mb.cq') || 0; } catch (e) {}
  for (let n = 0; n < AIDLE.length; n++) { const f = AIDLE[(k + n) % AIDLE.length]; if (annPlay(f)) { try { localStorage.setItem('mb.cq', String((k + n + 1) % AIDLE.length)); } catch (e) {} break; } }
  ANN.gapI = 12 + Math.random() * 9; if (now >= ANN.until) ANN.until = now;
}
const annWho = t => { const k = MARBLES.findIndex(m => t.indexOf(m.name) === 0); return k >= 0 && k < 6 ? k : 'x'; };
const annFor = t => /fl(ies|y) off/.test(t) ? (SFX.ctx && SFX.ctx.currentTime - (ANN.flyT == null ? -99 : ANN.flyT) < 5 ? null : ['fly-' + annWho(t), 2, 10]) : /tractor/.test(t) ? ['tractor', 2, 12] : /husky gives/.test(t) ? ['husky', 2, 12] : /UNDER PROTEST/.test(t) ? ['protest', 3, 0] : /almond/.test(t) ? ['almond', 1, 18] : /ghost/.test(t) ? ['ghost', 2, 18] : /Husky Treat/.test(t) ? ['treat', 1, 18] : null;
function annToggle() { ANN.on = !ANN.on; ANN.q = null; ANN.pend = null; try { localStorage.setItem('mb.ann', ANN.on ? '1' : '0'); } catch (e) {} if (!ANN.on && ANN.src) { try { ANN.src.stop(); } catch (e) {} } return ANN.on; }
function sndToggle() {
  SFX.on = !SFX.on; try { localStorage.setItem('mb.snd', SFX.on ? '1' : '0'); } catch (e) {}
  if (SFX.master) SFX.master.gain.value = SFX.on ? 1 : 0; return SFX.on;
}

// ---------------------------------------------------------------- scenery shared by every scene
const envCache = {};
function themeEnv(scene, key) {
  const th = THEMES[key];
  scene.fog = new THREE.Fog(th.hor, 220, 1300);
  scene.background = new THREE.Color(th.sky);
  const hemi = new THREE.HemisphereLight(th.sky, th.gnd, th.amb); scene.add(hemi);
  const sun = new THREE.DirectionalLight(th.sunC, th.sunI || 2.6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  const sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 160;
  scene.add(sun); scene.add(sun.target);
  const sunDir = new THREE.Vector3(...th.sun).normalize();
  // backdrop: the painted panorama on a wide drum that travels with the camera
  const r = 1500, h = Math.PI * r / 4;
  const pt = tex(th.pano, () => canvasTex(64, 64, (g, w, hh) => {
    const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#' + new THREE.Color(th.sky).getHexString());
    gr.addColorStop(.5, '#' + new THREE.Color(th.hor).getHexString()); gr.addColorStop(.52, '#' + new THREE.Color(th.gnd).getHexString()); gr.addColorStop(1, '#' + new THREE.Color(th.gnd).getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, w, hh);
  }), { ws: THREE.MirroredRepeatWrapping, wt: THREE.ClampToEdgeWrapping, rep: [2, 1], onload: t => makeEnvMap(scene, key, t) });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true),
    new THREE.MeshBasicMaterial({ map: pt, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  drum.renderOrder = -10; scene.add(drum);
  // sky above the drum, in the panorama's top colour
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: th.sky, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  cap.renderOrder = -11; scene.add(cap);
  makeEnvMap(scene, key, pt);
  return { th, sun, sunDir, drum, cap, hemi,
    yaw: 0,
    follow(cam, focus) {
      drum.position.set(cam.position.x, cam.position.y + h * 0.02, cam.position.z); cap.position.copy(drum.position); drum.rotation.y = this.yaw; if (scene.environmentRotation) scene.environmentRotation.y = this.yaw * ENV_SIGN;
      _sd.copy(sunDir).applyAxisAngle(Y, this.yaw); sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(_sd, 70);
    } };
}
const _sd = new THREE.Vector3(), ENV_SIGN = (typeof window !== 'undefined' && window.__envSign) || 1;
function makeEnvMap(scene, key, panoTex) {
  const th = THEMES[key];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const sky = '#' + new THREE.Color(th.sky).getHexString(), gnd = '#' + new THREE.Color(th.gnd).getHexString();
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.12, sky); gr.addColorStop(.5, '#' + new THREE.Color(th.hor).getHexString());
  gr.addColorStop(.56, gnd); gr.addColorStop(1, '#222018'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const im = panoTex.image;
  if (im && panoTex.userData.real) { try { g.drawImage(im, 0, 128, 512, 256); g.save(); g.translate(1024, 0); g.scale(-1, 1); g.drawImage(im, 0, 128, 512, 256); g.restore(); } catch (e) {} }
  // a bright sun spot so the glass gets a sharp highlight
  const sg = g.createRadialGradient(300, 90, 2, 300, 90, 70); sg.addColorStop(0, 'rgba(255,255,255,1)'); sg.addColorStop(.3, 'rgba(255,250,220,.9)'); sg.addColorStop(1, 'rgba(255,250,220,0)');
  g.fillStyle = sg; g.fillRect(200, 0, 200, 200);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromEquirectangular(t);
  if (envCache[key]) envCache[key].dispose();
  envCache[key] = rt; scene.environment = rt.texture; t.dispose(); pm.dispose();
}

// ---------------------------------------------------------------- marbles
function vaneGeo(blades, twist) {
  const pos = [], col = [], idx = [], ny = 26, nr = 5;
  for (let b = 0; b < blades; b++) {
    const base = b * Math.PI * 2 / blades, o = pos.length / 3;
    for (let j = 0; j <= ny; j++) {
      const t = -1 + 2 * j / ny, w = 0.74 * R * Math.pow(Math.max(0, 1 - t * t), 0.55), a = base + t * twist;
      for (let i = 0; i <= nr; i++) {
        const rr = i / nr * w, bulge = Math.sin(i / nr * Math.PI) * 0.05 * R;
        pos.push(rr * Math.cos(a) - bulge * Math.sin(a), t * 0.8 * R, rr * Math.sin(a) + bulge * Math.cos(a)); col.push(Math.pow(i / nr, 2.2));
      }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nr; i++) { const a = o + j * (nr + 1) + i, c = a + nr + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(col, 1));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const sphereGeo = new THREE.SphereGeometry(R, 40, 28);
function makeMarble(def, i) {
  const g = new THREE.Group(); g.userData.def = def;
  if (def.kind === 'cat') {
    const vg = vaneGeo(3, 2.1 + i * 0.35), c1 = new THREE.Color(def.c), c2 = new THREE.Color(def.c2), e = vg.getAttribute('edge'), cols = [];
    for (let k = 0; k < e.count; k++) { const c = c1.clone().lerp(c2, e.getX(k) * 0.5); cols.push(c.r, c.g, c.b); }
    vg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const vane = new THREE.Mesh(vg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .35, emissive: def.c, emissiveIntensity: .22 }));
    vane.castShadow = true; g.add(vane);
    const glass = new THREE.Mesh(sphereGeo, glassMat()); glass.castShadow = true; glass.renderOrder = 2; g.add(glass); g.userData.glass = glass;
  } else if (def.kind === 'cswirl' || def.kind === 'solid') {
    const t = def.kind === 'cswirl' ? fallbackSwirl(def.fb) : canvasTex(256, 256, (gx, w, h) => { gx.fillStyle = def.fb[0]; gx.fillRect(0, 0, w, h); for (let q = 0; q < 240; q++) { gx.fillStyle = q % 3 ? def.fb[1] : '#ffffff'; gx.globalAlpha = .35 + (q % 5) * .13; gx.beginPath(); gx.arc((q * 73.7) % w, (q * 151.3) % h, .8 + (q % 4) * .7, 0, 7); gx.fill(); } });
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(2, 1);
    const m = new THREE.Mesh(sphereGeo, new THREE.MeshPhysicalMaterial({ map: t, roughness: def.kind === 'solid' ? .16 : .1, metalness: def.kind === 'solid' ? .35 : 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.3 }));
    m.castShadow = true; g.add(m);
  } else {
    const t = tex(def.t, () => fallbackSwirl(def.fb), { ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping, rep: [2, 1] });
    const m = new THREE.Mesh(sphereGeo, new THREE.MeshPhysicalMaterial({ map: t, roughness: .1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.25,
      emissive: def.id === 'galaxy' ? 0x221a08 : 0x000000 }));
    m.castShadow = true; g.add(m);
  }
  return g;
}
function glassMat() {
  return Q.high
    ? new THREE.MeshPhysicalMaterial({ color: 0xf2fff7, transmission: 1, thickness: R * 0.45, ior: 1.22, roughness: .02, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5, specularIntensity: 1, attenuationColor: 0xcff5e0, attenuationDistance: 2.5 })
    : new THREE.MeshPhysicalMaterial({ color: 0xe4fff0, transparent: true, opacity: .46, roughness: .03, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false });
}
export const CU_COLS = ['#e02020', '#ff7a1a', '#f5c400', '#1fa84a', '#12b5b0', '#1f6cf0', '#7a3fc4', '#e03a9a', '#ffffff', '#20242c'];
export const CU_KINDS = [['cat', "Cat's eye"], ['cswirl', 'Swirl'], ['solid', 'Sparkle']];
const cuClean = d => { d = d || {}; const ok = c => CU_COLS.includes(c); return { k: CU_KINDS.some(x => x[0] === d.k) ? d.k : 'cat', a: ok(d.a) ? d.a : CU_COLS[5], b: ok(d.b) ? d.b : CU_COLS[8], n: String(d.n || '').replace(/[^A-Za-z0-9 '!.-]/g, '').trim().slice(0, 14) || 'My marble' }; };
const cuDef = d => { d = cuClean(d); return { id: 'custom', custom: true, name: d.n, kind: d.k, c: new THREE.Color(d.a).getHex(), c2: new THREE.Color(d.b).getHex(), ui: d.a, fb: [d.a, d.b, '#ffffff'] }; };
MARBLES[6] = cuDef(null); for (let q = 7; q < 12; q++) MARBLES[q] = cuDef({ k: 'cswirl', a: CU_COLS[(q - 7) % 8], b: CU_COLS[(q - 5) % 8], n: 'Their marble' });
const marbles = MARBLES.map(makeMarble);
function setCustom(slot, d) { const old = marbles[slot], par = old.parent; if (par) par.remove(old); old.traverse(o => { if (o.geometry && o.geometry !== sphereGeo) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  MARBLES[slot] = cuDef(d); const m = marbles[slot] = makeMarble(MARBLES[slot], slot); m.visible = false; if (par) par.add(m); return m; }
function setQuality(high) {
  if (Q.high === high) return; Q.high = high; try { localStorage.setItem('mb.low', high ? '0' : '1'); } catch (e) {}
  marbles.forEach(m => { if (m.userData.glass) { m.userData.glass.material.dispose(); m.userData.glass.material = glassMat(); } });
  renderer.shadowMap.enabled = high; resize();
}
const _ax = new THREE.Vector3(), _q = new THREE.Quaternion();
function rollBy(m, dx, dy, dz, up) {
  const d = Math.hypot(dx, dy, dz); if (d < 1e-5) return;
  _ax.set(dx, dy, dz).divideScalar(d); _ax.crossVectors(up || Y, _ax);
  const l = _ax.length(); if (l < 1e-4) return; _ax.divideScalar(l);
  _q.setFromAxisAngle(_ax, d / R); m.quaternion.premultiply(_q);
}

// ---------------------------------------------------------------- course maths
function smooth(a, win) {
  const n = a.length, out = new Float32Array(n); let s = 0; const h = win >> 1;
  for (let i = -h; i <= h; i++) s += a[clamp(i, 0, n - 1)];
  for (let i = 0; i < n; i++) { out[i] = s / (2 * h + 1); s += a[clamp(i + h + 1, 0, n - 1)] - a[clamp(i - h, 0, n - 1)]; }
  return out;
}
// Past the finish line the run carries on as an exact copy of its own first stretch (the same straights and turns), so the view ahead
// from the finish arch is the view ahead from the start arch and a new lap can begin with nothing changing on the screen.
export function buildPath(course) {
  if (course._path) return course._path;
  const S = course.segs, base = S.slice(0, -2), L1 = S[S.length - 2][1], s0 = S[0][2], len0 = S[0][1], lenOf = g => g[0] === 's' ? g[1] : Math.abs(g[1]) * Math.PI / 180 * g[2];
  let p = null;
  for (const want of [240, 190, 150, 110, 80, 50, 0]) {
    const segs = base.concat([['s', L1 - 18, s0]]), nFin = segs.reduce((a, g) => a + Math.round(lenOf(g) / DS), 0); let acc = len0 - 19; segs.push(['s', len0 - 19, s0]);
    for (let k = 1; k < base.length && acc < want; k++) { segs.push(S[k]); acc += lenOf(S[k]); }
    segs.push(['s', 30, .05]); p = pathOf(segs); p.sFinish = nFin * DS; p.ghost = acc;
    if (courseClash(p) >= 1e9) break;
  }
  return course._path = p;
}
function pathOf(segsIn) {
  let kap = [], slo = [];
  for (const g of segsIn) {
    if (g[0] === 's') { const n = Math.round(g[1] / DS); for (let i = 0; i < n; i++) { kap.push(0); slo.push(g[2]); } }
    else { const len = Math.abs(g[1]) * Math.PI / 180 * g[2], n = Math.round(len / DS), k = Math.sign(g[1]) / g[2]; for (let i = 0; i < n; i++) { kap.push(k); slo.push(g[3]); } }
  }
  kap = smooth(smooth(Float32Array.from(kap), 20), 20); slo = smooth(smooth(Float32Array.from(slo), 24), 24);
  const n = kap.length, P = [], T = [], Rt = [], Up = [], kr = new Float32Array(n), ku = new Float32Array(n), gr = new Float32Array(n), gu = new Float32Array(n), ga = new Float32Array(n);
  let psi = 0; const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const phi = Math.atan(slo[i]), t = new THREE.Vector3(Math.cos(phi) * Math.sin(psi), -Math.sin(phi), Math.cos(phi) * Math.cos(psi));
    P.push(p.clone()); T.push(t); p.addScaledVector(t, DS); psi += kap[i] * DS;
    const r0 = new THREE.Vector3().crossVectors(t, Y).normalize(), u0 = new THREE.Vector3().crossVectors(r0, t);
    const beta = clamp(Math.atan(kap[i] * 13 * 13 / G) * 0.8, -0.62, 0.62), cb = Math.cos(beta), sb = Math.sin(beta);
    Rt.push(r0.clone().multiplyScalar(cb).addScaledVector(u0, sb)); Up.push(u0.clone().multiplyScalar(cb).addScaledVector(r0, -sb));
  }
  const K = new THREE.Vector3(); let minY = 0;
  for (let i = 0; i < n; i++) {
    const a = T[Math.max(0, i - 1)], b = T[Math.min(n - 1, i + 1)]; K.subVectors(b, a).divideScalar(2 * DS);
    kr[i] = K.dot(Rt[i]); ku[i] = K.dot(Up[i]); gr[i] = -G * Rt[i].y; gu[i] = G * Up[i].y; ga[i] = -G * T[i].y; minY = Math.min(minY, P[i].y);
  }
  return { n, L: (n - 1) * DS, P, T, Rt, Up, kap, kr, ku, gr, gu, ga, minY, sStart: 10, sLap: 19, sFinish: (n - 1) * DS - 44 };
}
const hOf = u => { const a = Math.abs(u) - U0; return a > 0 ? KW * a * a : 0; };
const dhOf = u => { const a = Math.abs(u) - U0; return a > 0 ? 2 * KW * a * Math.sign(u) : 0; };
const _p = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _cq = new THREE.Vector3();
const TOUCH = matchMedia('(pointer: coarse)').matches;
function frameAt(path, s, out) {
  const f = clamp(s / DS, 0, path.n - 1.001), i = Math.floor(f), t = f - i;
  out.p.lerpVectors(path.P[i], path.P[i + 1], t); out.r.lerpVectors(path.Rt[i], path.Rt[i + 1], t); out.u.lerpVectors(path.Up[i], path.Up[i + 1], t); out.t.copy(path.T[i]); out.i = i; return out;
}
const mkFrame = () => ({ p: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), t: new THREE.Vector3(), i: 0 });
const F = mkFrame(), F2 = mkFrame();
function surfPos(path, s, u, lift, out) {
  frameAt(path, s, F); const d = dhOf(u);
  return out.copy(F.p).addScaledVector(F.r, u - lift * d / Math.sqrt(1 + d * d)).addScaledVector(F.u, hOf(u) + lift / Math.sqrt(1 + d * d));
}
// true when two different stretches of the course come too close to each other
export function courseClash(path) {
  let worst = 1e9;
  for (let i = 0; i < path.n; i += 4) for (let j = i + 120; j < path.n; j += 4) {
    const a = path.P[i], b = path.P[j], dx = a.x - b.x, dz = a.z - b.z, dy = Math.abs(a.y - b.y), d = Math.hypot(dx, dz);
    if (d < 2 * W + 2.5 && dy < 5.5) worst = Math.min(worst, dy);
  }
  return worst;
}

// ---------------------------------------------------------------- stand names and roadside signs
const TURNS = FAM.turns || ['The Hairpin', 'The Chicane', 'The Vortex', 'The Big Bend', 'The Drop', 'The Sweep', "Cat's Corner"];
const SIGNS = FAM.signs || [['ORCHARD FRESH', 'Cherries \u00b7 Almonds', '#fdf6e3', '#9b1b30'], ["CAT'S EYE DERBY", 'Six marbles. One hill.', '#fff8ea', '#1d5c3a'], ['UNDER PROTEST', 'Everything. Always.', '#fff', '#c8201a'],
  ['JIM & RUSTY', 'Live from the booth', '#10203f', '#ffd21c'], ['BEWARE OF HUSKY', 'He means well', '#141414', '#f2b81c'], ['SLOW', 'Tractor crossing', '#0f5132', '#fff'], ["THE CHEF'S KITCHEN", 'Something smells good', '#3a2a55', '#ffe9b0'], ['LOST MARBLES', 'Ask at the grandstand', '#fdf6e3', '#3a2a18']];
const ITEMS = { cherry: ['lug', '\u{1F352}', 'Cherries'], almond: ['almond', '\u{1F95C}', 'Almond'], walnut: ['walnut', '\u{1F330}', 'Walnut'], husky: ['husky', '\u{1F9B4}', 'Husky Treat'], protest: ['protest', '\u{1F6A9}', 'Protest'], ghost: ['ghost', '\u{1F47B}', FAM.ghost || 'Ghost'] };
function signTex(big, small, bg, fg) {
  return canvasTex(1024, 480, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 480); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(16, 16, 992, 448); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = 170; g.font = `400 ${px}px Bungee, Impact, sans-serif`; while (g.measureText(big).width > 920 && px > 40) { px -= 8; g.font = `400 ${px}px Bungee, Impact, sans-serif`; }
    g.fillText(big, 512, small ? 190 : 240); if (small) { let p2 = 62; g.font = `700 ${p2}px system-ui, sans-serif`; while (g.measureText(small).width > 920 && p2 > 26) { p2 -= 4; g.font = `700 ${p2}px system-ui, sans-serif`; } g.fillText(small, 512, 360); }
  });
}
// a picture from img/i-<name>.webp, with an emoji drawn in its place until it arrives
function icon(name, plain) {
  const em = { lug: '\u{1F352}', almond: '\u{1F95C}', walnut: '\u{1F330}', husky: '\u{1F43A}', protest: '\u{1F6A9}', ghost: '\u{1F47B}', stun: '\u{1F4AB}' }[name];
  if (plain) return tex(name, () => fallbackFlat('#8a5a2c', '#4a2c10'));
  return tex('i-' + name, () => canvasTex(128, 128, g => { g.clearRect(0, 0, 128, 128); g.font = '96px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(em || '?', 64, 70); }), { ws: THREE.ClampToEdgeWrapping, wt: THREE.ClampToEdgeWrapping });
}

// ---------------------------------------------------------------- race world
function stripeTex() { return canvasTex(64, 64, (g) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d0261c'; g.fillRect(0, 0, 64, 32); }); }
function checkerTex(label) {
  return canvasTex(1024, 256, (g) => {
    for (let x = 0; x < 32; x++) for (let y = 0; y < 8; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fafafa'; g.fillRect(x * 32, y * 32, 32, 32); }
    let px = 120; g.font = `900 ${px}px Bungee, Impact, sans-serif`; while (g.measureText(label).width > 880 && px > 50) { px -= 6; g.font = `900 ${px}px Bungee, Impact, sans-serif`; }
    const w = Math.max(560, g.measureText(label).width + 80); g.fillStyle = label === 'FINISH' || label === 'START' ? '#c8201a' : label === 'FINAL LAP' ? '#d98a00' : '#1f5fbf'; g.fillRect(512 - w / 2, 48, w, 160);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 512, 134);
  });
}
function pennantTex() {
  return canvasTex(512, 64, (g) => {
    g.clearRect(0, 0, 512, 64); const cols = ['#e2382c', '#f6c21c', '#2a6cf0', '#18a558', '#ffffff', '#f07a18'];
    g.strokeStyle = '#eee'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 3); g.lineTo(512, 3); g.stroke();
    for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 6]; g.beginPath(); g.moveTo(i * 64 + 6, 4); g.lineTo(i * 64 + 58, 4); g.lineTo(i * 64 + 32, 60); g.fill(); }
  });
}
function dotTex() { return canvasTex(32, 32, g => { g.clearRect(0, 0, 32, 32); const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, '#fff'); gr.addColorStop(.4, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }); }
function blobTex() { return canvasTex(64, 64, g => { g.clearRect(0, 0, 64, 64); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.6, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }); }
function chevTex() {
  return canvasTex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128); g.fillStyle = 'rgba(20,20,20,.55)'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#ffd21c'; g.lineWidth = 16; g.lineJoin = 'miter';
    for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(14, 118 - k * 40); g.lineTo(64, 84 - k * 40); g.lineTo(114, 118 - k * 40); g.stroke(); }
  });
}
function buildWorld(course, plain) {
  const scene = new THREE.Scene(), env = themeEnv(scene, course.theme), path = buildPath(course), n = path.n;
  const vOf = i => i * DS >= path.sFinish ? i * DS - (path.sFinish - path.sLap) : i * DS;   // the surface's pattern starts again at the finish line, as the lap does
  const groundY = path.minY - 130;   // far below even the lowest stretch, so the ground looks the same from the start arch as from the finish arch
  // the run itself
  const NX = 18, xs = []; for (let j = 0; j <= NX; j++) xs.push(-W + 2 * W * j / NX);
  const prof = [[-W - .55, hOf(W) - .7], [-W - .55, hOf(W) + .02], ...xs.map(x => [x, hOf(x)]), [W + .55, hOf(W) + .02], [W + .55, hOf(W) - .7]];
  const step = 2, rows = Math.floor((n - 1) / step) + 1, pc = prof.length, pos = new Float32Array(rows * pc * 3), uv = new Float32Array(rows * pc * 2), idx = [];
  for (let k = 0; k < rows; k++) {
    const i = Math.min(n - 1, k * step), P = path.P[i], Rr = path.Rt[i], Uu = path.Up[i];
    for (let j = 0; j < pc; j++) {
      const o = (k * pc + j) * 3, x = prof[j][0], y = prof[j][1];
      pos[o] = P.x + Rr.x * x + Uu.x * y; pos[o + 1] = P.y + Rr.y * x + Uu.y * y; pos[o + 2] = P.z + Rr.z * x + Uu.z * y;
      uv[(k * pc + j) * 2] = (x + W) / (2 * W) * 1.5; uv[(k * pc + j) * 2 + 1] = vOf(i) / 6;
    }
    if (k < rows - 1) for (let j = 0; j < pc - 1; j++) { const a = k * pc + j, b = a + pc; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
  const surfFb = { sand: ['#d6b278', '#b8935a'], wood: ['#c99a58', '#a87838'], ice: ['#cfe6f6', '#ffffff'], dirt: ['#a8683c', '#8a4e2a'], night: ['#1c2c66', '#3a4e9a'], counter: ['#d8a868', '#b88848'] }[course.surf];
  const tm = new THREE.MeshStandardMaterial({ map: tex('surf-' + course.surf, () => fallbackFlat(surfFb[0], surfFb[1])), side: THREE.DoubleSide,
    roughness: { ice: .12, wood: .5, night: .3, counter: .42 }[course.surf] || .95, color: course.surf === 'night' ? 0xc8d4ff : 0xffffff, emissive: course.surf === 'night' ? 0x16224e : 0x000000, metalness: 0, envMapIntensity: course.surf === 'ice' ? 1.2 : .5 });
  const track = new THREE.Mesh(tg, tm); track.receiveShadow = true; scene.add(track);
  // red and white kerbs along both lips
  const kp = new Float32Array(rows * 4 * 3), kuv = new Float32Array(rows * 4 * 2), kidx = [];
  for (let k = 0; k < rows; k++) {
    const i = Math.min(n - 1, k * step), P = path.P[i], Rr = path.Rt[i], Uu = path.Up[i], y = hOf(W) + .05;
    [[-W - .58, 0], [-W + .12, 1], [W - .12, 0], [W + .58, 1]].forEach((e, j) => {
      const o = (k * 4 + j) * 3; kp[o] = P.x + Rr.x * e[0] + Uu.x * y; kp[o + 1] = P.y + Rr.y * e[0] + Uu.y * y; kp[o + 2] = P.z + Rr.z * e[0] + Uu.z * y;
      kuv[(k * 4 + j) * 2] = e[1]; kuv[(k * 4 + j) * 2 + 1] = vOf(i) / 3;
    });
    if (k < rows - 1) { const a = k * 4, b = a + 4; kidx.push(a, a + 1, b, a + 1, b + 1, b, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); }
  }
  const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.BufferAttribute(kp, 3)); kg.setAttribute('uv', new THREE.BufferAttribute(kuv, 2)); kg.setIndex(kidx); kg.computeVertexNormals();
  const st = stripeTex(); st.wrapT = THREE.RepeatWrapping;
  scene.add(new THREE.Mesh(kg, new THREE.MeshStandardMaterial({ map: st, roughness: .6, side: THREE.DoubleSide })));
  // ground
  const gt = tex(course.theme === 'snow' ? 'surf-ice' : 'ground-dirt', () => fallbackFlat(course.theme === 'snow' ? '#ffffff' : '#b89a70', '#7a6040'), { rep: [140, 140] });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshStandardMaterial({ map: gt, color: course.ground, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = groundY; ground.receiveShadow = true; scene.add(ground);
  // posts that hold the run up, left out where a lower stretch passes underneath
  const spots = [];
  for (let i = 24; i < n - 10; i += 28) {
    let clear = true; const a = path.P[i];
    for (let j = 0; j < n; j += 6) { const b = path.P[j]; if (Math.abs(j - i) > 60 && b.y < a.y - 2 && Math.hypot(a.x - b.x, a.z - b.z) < W + 2) { clear = false; break; } }
    if (clear) spots.push(i);
  }
  const pg = new THREE.CylinderGeometry(.34, .42, 1, 8), posts = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: course.wall, roughness: .8 }), spots.length), mx = new THREE.Matrix4();
  spots.forEach((i, k) => { const a = path.P[i], top = a.y - .5, hgt = top - groundY; mx.makeScale(1, hgt, 1).setPosition(a.x, groundY + hgt / 2, a.z); posts.setMatrixAt(k, mx); });
  posts.castShadow = true; scene.add(posts);
  // start and finish arches
  const gantry = (s, label) => {
    frameAt(path, s, F); const grp = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: .5, metalness: .4 });
    [-1, 1].forEach(sd => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 7.5, 10), pm); p.position.set(sd * (W + 1), 3.6, 0); p.castShadow = true; grp.add(p); });
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 2.4, 2.1), new THREE.MeshStandardMaterial({ map: checkerTex(label), side: THREE.DoubleSide, roughness: .7 })); ban.position.y = 6.4; grp.add(ban); if (label === 'FINISH') finBan = ban; else startBan = ban;
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 2, 1), new THREE.MeshBasicMaterial({ map: pennantTex(), transparent: true, side: THREE.DoubleSide, alphaTest: .3 })); pen.position.y = 4.9; grp.add(pen);
    const m = new THREE.Matrix4().makeBasis(F.r.clone(), F.u.clone(), F.t.clone().negate()); grp.quaternion.setFromRotationMatrix(m); grp.position.copy(F.p); scene.add(grp);
    // the line painted across the run
    const lp = [], li = []; for (let j = 0; j <= NX; j++) { const x = xs[j]; for (const ds of [0, 1.4]) { surfPos(path, s + ds, x, .03, _p); lp.push(_p.x, _p.y, _p.z); } if (j < NX) { const a = j * 2; li.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); const luv = []; for (let j = 0; j <= NX; j++) luv.push(j / NX * 9, 0, j / NX * 9, 1);
    lg.setAttribute('uv', new THREE.Float32BufferAttribute(luv, 2)); lg.setIndex(li); lg.computeVertexNormals();
    const ct = canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#111'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); }); ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
    scene.add(new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: ct, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })));
  };
  let finBan = null, startBan = null; gantry(path.sStart + 9, 'START'); gantry(path.sFinish, 'FINISH');
  // the start gate: a striped board across the run that lifts on GO
  const gst = stripeTex(); gst.wrapS = gst.wrapT = THREE.RepeatWrapping; gst.rotation = Math.PI / 2; gst.repeat.set(1, 7);
  const gate = new THREE.Mesh(new THREE.BoxGeometry(2 * W + .6, 1.25, .16), new THREE.MeshStandardMaterial({ map: gst, roughness: .6 })); gate.castShadow = true;
  frameAt(path, path.sStart + R + .14, F); gate.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(F.r.clone(), F.u.clone(), F.t.clone().negate()));
  gate.position.copy(F.p).addScaledVector(F.u, .62); gate.userData = { home: gate.position.clone(), up: 0 }; scene.add(gate);
  // everything added from here on that stands beside or on the first stretch is copied onto the stretch past the finish (see the end of this function)
  const sadd = scene.add.bind(scene); scene.add = (...o) => { o.forEach(x => { x.userData.gh = 1; }); return sadd(...o); };
  // grandstands on the outside of the big turns
  const crowdT = tex('crowd', () => canvasTex(256, 64, (g) => { g.fillStyle = '#39405a'; g.fillRect(0, 0, 256, 64); const cols = ['#e2382c', '#f6c21c', '#2a6cf0', '#18a558', '#fff', '#f07a18'];
    for (let r2 = 0; r2 < 4; r2++) for (let x = 0; x < 32; x++) { g.fillStyle = cols[(x * 7 + r2 * 3) % 6]; g.fillRect(x * 8 + (r2 % 2) * 4, r2 * 16 + 6, 6, 9); g.fillStyle = '#e8b890'; g.beginPath(); g.arc(x * 8 + 3 + (r2 % 2) * 4, r2 * 16 + 4, 2.6, 0, 7); g.fill(); } }), { wt: THREE.ClampToEdgeWrapping });
  const stands = [], peaks = [];
  for (let i = 60; i < Math.round((path.sFinish - 26) / DS); i++) { const k = Math.abs(path.kap[i]); if (k > .035 && k >= Math.abs(path.kap[i - 6]) && k >= Math.abs(path.kap[i + 6])) { if (!peaks.length || i - peaks[peaks.length - 1] > 110) peaks.push(i); } }
  const bm = new THREE.MeshStandardMaterial({ color: course.wall, roughness: .85 }), roofM = new THREE.MeshStandardMaterial({ color: 0xc8201a, roughness: .6, side: THREE.DoubleSide });
  peaks.slice(0, 9).forEach(i => {
    const sd = Math.sign(path.kap[i]), P = path.P[i], out = path.Rt[i].clone().multiplyScalar(sd); out.y = 0; out.normalize();
    const c = P.clone().addScaledVector(out, W + 8.5), grp = new THREE.Group();
    for (let j = 0; j < path.n; j += 8) { const b = path.P[j]; if (Math.abs(j - i) > 50 && Math.hypot(b.x - c.x, b.z - c.z) < 12 && Math.abs(b.y - P.y) < 9) return; }
    const wdt = 20, crowd = new THREE.Mesh(new THREE.PlaneGeometry(wdt, 6.4), new THREE.MeshStandardMaterial({ map: crowdT, roughness: .9 })); crowd.rotation.x = -0.5; crowd.position.set(0, 4.3, 0); grp.add(crowd);
    const base = new THREE.Mesh(new THREE.BoxGeometry(wdt, 1.6, 5.5), bm); base.position.set(0, .8, -.4); base.castShadow = true; grp.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(wdt, 8.6, .4), bm); back.position.set(0, 4.3, -2.4); back.castShadow = true; grp.add(back);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(wdt + 1, 5), roofM); roof.rotation.x = -Math.PI / 2 + .12; roof.position.set(0, 9, -.2); roof.castShadow = true; grp.add(roof);
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(wdt, 1.1), new THREE.MeshBasicMaterial({ map: pennantTex(), transparent: true, alphaTest: .3, side: THREE.DoubleSide })); pen.position.set(0, 8.3, 2.2); grp.add(pen);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(wdt - 1, 1, 4.5), bm); const hgt = Math.max(1, P.y - 1 - groundY); leg.scale.y = hgt; leg.position.set(0, -hgt / 2, -.4); grp.add(leg);
    grp.position.set(c.x, P.y - 1, c.z); grp.lookAt(P.x, P.y - 1, P.z); scene.add(grp);
    const nm = TURNS[stands.length % TURNS.length], sign = new THREE.Mesh(new THREE.PlaneGeometry(wdt * .8, 1.9), new THREE.MeshBasicMaterial({ map: signTex(nm, stands.length === 0 ? (FAM.stand || 'THE GRAND STAND') : '', '#14213d', '#ffe066'), toneMapped: false })); sign.position.set(0, 10.3, 2.3); grp.add(sign);
    stands.push({ i, s: i * DS, grp, crowd, y0: crowd.position.y, hype: 0, cheered: false, name: nm });
  });
  // jumps, a split lane, a tunnel and the things that move: placed on the straight stretches, in the order the course lists them
  const zones = [], inZone = (sv, pad = 2) => zones.some(z => sv > z[0] - pad && sv < z[1] + pad), jumps = [], splits = [], tunnels = [], movers = [];
  { const str = []; let a = -1; for (let sv = 72; sv < path.sFinish - 46; sv += 1) { const flat = Math.abs(path.kap[Math.round(sv / DS)]) < .011; if (flat && a < 0) a = sv; if ((!flat || sv >= path.sFinish - 47) && a >= 0) { if (sv - a >= 14) str.push([a, sv]); a = -1; } }
    const need = { jump: 24, split: 42, tractor: 14, sprinkler: 16, husky: 26 }, todo = plain ? [] : (course.feat || []).slice();
    for (const [a0, b0] of str) { const k = todo.findIndex(f => b0 - a0 >= need[f]); if (k < 0) continue; const f = todo.splice(k, 1)[0], mid = (a0 + b0) / 2, ph = a0 * .37;
      if (f === 'jump') { jumps.push({ s: a0 + 9 }); zones.push([a0 + 2, a0 + 26]); }
      else if (f === 'split') { const s0 = mid - 19; splits.push({ s0, s1: s0 + 38 }); zones.push([s0 - 6, s0 + 40]); }
      else if (f === 'tractor') { movers.push({ kind: 'tractor', s: mid, ph, size: 2.2 }); zones.push([mid - 5, mid + 5]); }
      else if (f === 'sprinkler') { movers.push({ kind: 'sprinkler', s: mid - 4, len: 8, hw: 1.15, ph, size: 1.7 }); zones.push([mid - 6, mid + 6]); }
      else if (f === 'husky') { movers.push({ kind: 'husky', s0: a0 + 3, s1: b0 - 3, ph, size: 1.45 }); } }
    if (course.tunnel) { const len = course.tunnel[1]; let run = 0; for (let sv = path.sStart + (path.sFinish - path.sStart) * course.tunnel[0]; sv < path.sFinish - 60; sv += 1) { run = Math.abs(path.kap[Math.round(sv / DS)]) > .03 && !inZone(sv, 8) ? run + 1 : 0; if (run >= len) { tunnels.push({ s0: sv - len + 1, s1: sv + 1 }); break; } } }   // over a bend, clear of everything else
  }
  const inTunnel = sv => tunnels.some(t => sv > t.s0 - 6 && sv < t.s1 + 6);
  // the ramp: a striped wedge across the run
  const rampM = new THREE.MeshStandardMaterial({ map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#ffd21a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b'; for (let x = -h; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); } }), roughness: .6, side: THREE.DoubleSide });
  for (const j of jumps) { const v = [], uvs = [], ix = [], NXr = 12, NQ = 6;
    for (let q = 0; q <= NQ; q++) for (let x = 0; x <= NXr; x++) { const uu = -W + .2 + (2 * W - .4) * x / NXr, f = q / NQ; surfPos(path, j.s - 5 + 5 * f, uu, .04 + RAMP_H * f * f, _p); v.push(_p.x, _p.y, _p.z); uvs.push(x / NXr * 3, f); if (q < NQ && x < NXr) { const a = q * (NXr + 1) + x, b = a + NXr + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
    const base = v.length / 3; for (let x = 0; x <= NXr; x++) { const uu = -W + .2 + (2 * W - .4) * x / NXr; surfPos(path, j.s, uu, .04, _p); v.push(_p.x, _p.y, _p.z); uvs.push(x / NXr * 3, 0); if (x < NXr) { const a = NQ * (NXr + 1) + x, b = base + x; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g4 = new THREE.BufferGeometry(); g4.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g4.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g4.setIndex(ix); g4.computeVertexNormals(); const rm = new THREE.Mesh(g4, rampM); rm.castShadow = rm.receiveShadow = true; scene.add(rm); }
  // the split: a low wall down the middle, FAST on the left, SAFE on the right
  const wallM = new THREE.MeshStandardMaterial({ color: 0xd0261c, roughness: .5 }), wallW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }), mxS = new THREE.Matrix4();
  const board = (txt, bg) => new THREE.SpriteMaterial({ map: canvasTex(256, 96, (g, w, h) => { g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 18); g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '900 52px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3); }), transparent: true });
  for (const sp of splits) {
    for (let q = 0, sv = sp.s0; sv < sp.s1; sv += 1.5, q++) { frameAt(path, sv + .75, F2); const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .8, 1.52), q % 2 ? wallW : wallM); b.position.copy(F2.p).addScaledVector(F2.u, .4); b.quaternion.setFromRotationMatrix(mxS.makeBasis(F2.r, F2.u, F2.t.clone().negate())); b.castShadow = true; scene.add(b); }
    frameAt(path, sp.s0, F2); const nose = new THREE.Mesh(new THREE.SphereGeometry(.5, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffd21a, roughness: .4 })); nose.position.copy(F2.p).addScaledVector(F2.u, .45); nose.castShadow = true; scene.add(nose);
    [['FAST', '#d0261c', -2.25], ['SAFE', '#1f8a3c', 2.25]].forEach(([t, c, uu]) => { const b = new THREE.Sprite(board(t, c)); b.scale.set(2, .75, 1); surfPos(path, sp.s0 - 1, uu, 2.3, _p); b.position.copy(_p); scene.add(b); });
  }
  // the tunnel: an arch over the run with a row of lights along its crown
  for (const tn of tunnels) { const NA = 14, v = [], ix = [], lights = [], yb = hOf(W) - .15, rx = W + .9, ry = 3.9; let rowN = 0;
    for (let sv = tn.s0; sv <= tn.s1 + .01; sv += 1, rowN++) { frameAt(path, sv, F2); for (let a = 0; a <= NA; a++) { const th2 = Math.PI * a / NA; _p.copy(F2.p).addScaledVector(F2.r, Math.cos(th2) * rx).addScaledVector(F2.u, yb + Math.sin(th2) * ry); v.push(_p.x, _p.y, _p.z); }
      if (rowN % 3 === 1) { _p.copy(F2.p).addScaledVector(F2.u, yb + ry - .25); lights.push(_p.x, _p.y, _p.z); } }
    for (let k = 0; k < rowN - 1; k++) for (let a = 0; a < NA; a++) { const i0 = k * (NA + 1) + a, i1 = i0 + NA + 1; ix.push(i0, i1, i0 + 1, i0 + 1, i1, i1 + 1); }
    const g5 = new THREE.BufferGeometry(); g5.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g5.setIndex(ix); g5.computeVertexNormals();
    const tm2 = new THREE.Mesh(g5, new THREE.MeshStandardMaterial({ color: new THREE.Color(course.wall).multiplyScalar(.75), emissive: 0x3a2a12, roughness: .85, side: THREE.DoubleSide })); tm2.castShadow = true; scene.add(tm2);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3)); scene.add(new THREE.Points(lg, new THREE.PointsMaterial({ color: 0xffe08a, size: .42, sizeAttenuation: true, map: dotTex(), transparent: true, alphaTest: .05 })));
    for (const sv of [tn.s0, tn.s1]) { frameAt(path, sv, F2); const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .09, 8, 28, Math.PI), new THREE.MeshStandardMaterial({ color: 0xffd21a, roughness: .4 })); ring.scale.set(rx + .15, ry + .15, 1); ring.position.copy(F2.p).addScaledVector(F2.u, yb); ring.quaternion.setFromRotationMatrix(mxS.makeBasis(F2.r, F2.u, F2.t.clone().negate())); scene.add(ring); }
  }
  // the movers: a tractor that crosses, a sprinkler whose wet patch sweeps, a husky that wanders
  const blobM = new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), blobs = [0, 1, 2, 3, 4, 5].map(() => { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), blobM); b.visible = false; scene.add(b); return b; });
  const emo = e => canvasTex(128, 128, g => { g.clearRect(0, 0, 128, 128); g.font = '96px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70); });
  const wetM = new THREE.MeshPhysicalMaterial({ color: 0x5aa0e0, roughness: .05, transparent: true, opacity: .6, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide });
  for (const m of movers) { const e = { tractor: '\u{1F69C}', sprinkler: '\u26F2', husky: '\u{1F415}' }[m.kind];
    if (m.kind !== 'sprinkler') { m.sh = new THREE.Mesh(new THREE.PlaneGeometry(m.size * .95, m.size * .6), blobM); scene.add(m.sh); }
    m.sp = new THREE.Sprite(new THREE.SpriteMaterial({ color: THEMES[course.theme].dim || 0xffffff, map: tex('o-' + m.kind, () => emo(e), { ws: THREE.ClampToEdgeWrapping, wt: THREE.ClampToEdgeWrapping }), transparent: true, alphaTest: .05 })); m.sp.scale.set(m.size, m.size, 1); scene.add(m.sp);
    if (m.kind === 'sprinkler') { m.wet = new THREE.Mesh(new THREE.PlaneGeometry(m.hw * 2, m.len), wetM); scene.add(m.wet); surfPos(path, m.s + m.len / 2, W - .2, hOf(W) * 0 + m.size * .45, _p); m.sp.position.copy(_p); } }
  // boost strips on the straighter stretches
  const pads = [], ctx = chevTex(), pm2 = new THREE.MeshBasicMaterial({ map: ctx, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide });
  let last = 60;
  for (let s = 70; s < path.sFinish - 40; s += 6) {
    if (plain) break;
    const i = Math.round(s / DS); if (Math.abs(path.kap[i]) > .012 || s - last < 40 || inZone(s, 4)) continue; last = s;
    const u = [-.85, 0, .85][pads.length % 3] * (pads.length % 2 ? 1 : -1);
    const g2 = new THREE.BufferGeometry(), v = []; const uvs = [], ix = []; for (let q = 0; q <= 4; q++) { for (const sx of [-.6, .6]) { surfPos(path, s + q * .65, u + sx, .09, _p); v.push(_p.x, _p.y, _p.z); uvs.push(sx < 0 ? 0 : 1, q / 4); } if (q < 4) { const a = q * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g2.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g2.setIndex(ix);
    scene.add(new THREE.Mesh(g2, pm2)); pads.push({ s, u });
  }
  // roadside signs
  const clearOf = (c, i, y) => { for (let j = 0; j < path.n; j += 8) { const b = path.P[j]; if (Math.abs(j - i) > 40 && Math.hypot(b.x - c.x, b.z - c.z) < 11 && Math.abs(b.y - y) < 9) return false; } return true; };
  const signs = []; let sgn = 0, lastSign = 30; const postM = new THREE.MeshStandardMaterial({ color: 0x5a3d22, roughness: .9 });
  for (let sx = 46; sx < path.sFinish - 20 && sgn < SIGNS.length * 2; sx += 8) { if (inTunnel(sx)) continue;
    const i = Math.round(sx / DS); if (Math.abs(path.kap[i]) > .02 || sx - lastSign < 40) continue;
    const sd = sgn % 2 ? 1 : -1, P = path.P[i], out = path.Rt[i].clone().multiplyScalar(sd); out.y = 0; out.normalize(); const c = P.clone().addScaledVector(out, W + 5.5);
    if (!clearOf(c, i, P.y) || stands.some(t => Math.abs(t.s - sx) < 24)) continue; lastSign = sx;
    const S = SIGNS[(sgn + COURSES.indexOf(course) * 3) % SIGNS.length], g = new THREE.Group(), board = new THREE.Mesh(new THREE.BoxGeometry(9, 4.2, .25), [postM, postM, postM, postM, new THREE.MeshStandardMaterial({ map: signTex(S[0], S[1], S[2], S[3]), roughness: .8 }), postM]); board.position.y = 5.4; board.castShadow = true; g.add(board);
    const hgt = Math.max(2, P.y + 3.4 - groundY); [-3.6, 3.6].forEach(x => { const po = new THREE.Mesh(new THREE.BoxGeometry(.35, hgt, .35), postM); po.position.set(x, 3.4 - hgt / 2, -.2); g.add(po); });
    g.position.set(c.x, P.y, c.z); const back = path.P[Math.max(0, i - 44)]; g.lookAt(back.x, P.y, back.z); scene.add(g); signs.push(g); sgn++;
  }
  // cherry lugs to pick up, walnuts to dodge, irrigation puddles to stay out of
  ['husky', 'protest', 'ghost', 'stun'].forEach(n => icon(n));
  const boxes = [], nuts = [], puddles = [], lugT = icon('lug'), lugM = new THREE.SpriteMaterial({ map: lugT, transparent: true });
  const nutG = new THREE.SphereGeometry(.34, 12, 9), nutM = new THREE.MeshStandardMaterial({ color: 0x7a4e26, roughness: .95 });
  const addNut = (sn, un, temp) => { const m = new THREE.Mesh(nutG, nutM); m.scale.set(1, .86, 1.08); m.castShadow = true; surfPos(path, sn, un, .28, _p); m.position.copy(_p); m.rotation.set(sn, un * 3, sn * 2); scene.add(m); const n = { s: sn, u: un, temp: !!temp, dead: 0, mesh: m }; nuts.push(n); return n; };
  let row = 0;
  for (let sb = 62; sb < path.sFinish - 30; sb += 67) {
    if (plain) break;
    if (inZone(sb, 3)) continue; const us = row % 2 ? [-2.1, -.7, .7, 2.1] : [-1.6, 0, 1.6]; row++;
    us.forEach(ub => { const sp = new THREE.Sprite(lugM); sp.scale.set(1.9, 1.9, 1); surfPos(path, sb, ub, 1.05, _p); sp.position.copy(_p); scene.add(sp); boxes.push({ s: sb, u: ub, dead: 0, sp, y: _p.y }); });
  }
  const seeded = (k) => { const x = Math.sin(k * 127.1 + course.id.length * 31.7) * 43758.5453; return x - Math.floor(x); };
  for (let k = 0, sn = 48; NUTS_ON && sn < path.sFinish - 24; sn += 37 + seeded(k) * 30, k++) { if (plain) break; if (inZone(sn) || boxes.some(b => Math.abs(b.s - sn) < 7) || pads.some(pd => Math.abs(pd.s - sn) < 6)) continue; addNut(sn, (seeded(k + 50) * 2 - 1) * 1.9, false); if (seeded(k + 90) > 2) addNut(sn + 1.2, (seeded(k + 70) * 2 - 1) * 1.9, false); }
  const pudM = new THREE.MeshPhysicalMaterial({ color: 0x4a7fb5, roughness: .04, metalness: .2, transparent: true, opacity: .78, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  for (let k = 0, sp2 = 96; sp2 < path.sFinish - 40; sp2 += 101 + seeded(k + 7) * 46, k++) {
    if (plain) break;
    if (inZone(sp2, 6) || boxes.some(b => Math.abs(b.s - sp2) < 9)) continue; const up = (seeded(k + 20) > .5 ? 1 : -1) * (.5 + seeded(k + 33) * .9), hw = 1.05, len = 4.6, v = [], ix = [];
    for (let q = 0; q <= 6; q++) { const wq = hw * Math.sin((q + .35) / 6.7 * Math.PI) ** .6; for (const sx of [-1, 1]) { surfPos(path, sp2 + q * len / 6, up + sx * wq, .05, _p); v.push(_p.x, _p.y, _p.z); } if (q < 6) { const a = q * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g3.setIndex(ix); g3.computeVertexNormals(); scene.add(new THREE.Mesh(g3, pudM)); puddles.push({ s: sp2, u: up, len, hw });
  }
  const shotG = new THREE.SphereGeometry(.26, 10, 8), shotM = new THREE.MeshStandardMaterial({ color: 0xd9a868, roughness: .7 });
  const shotMeshes = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(shotG, shotM); m.scale.set(.75, .6, 1.3); m.visible = false; scene.add(m); return m; });
  // what sits in the features: walnuts under each jump, and the fast lane's strips and walnuts
  const addPad = (sv, u) => { const g2 = new THREE.BufferGeometry(), v = [], uvs = [], ix = []; for (let q = 0; q <= 4; q++) { for (const sx of [-.6, .6]) { surfPos(path, sv + q * .65, u + sx, .09, _p); v.push(_p.x, _p.y, _p.z); uvs.push(sx < 0 ? 0 : 1, q / 4); } if (q < 4) { const a = q * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g2.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g2.setIndex(ix); scene.add(new THREE.Mesh(g2, pm2)); pads.push({ s: sv, u }); };
  if (NUTS_ON) for (const j of jumps) for (const uu of [-2, -1, 0, 1, 2]) addNut(j.s + 6, uu, false);
  for (const sp of splits) { addPad(sp.s0 + 6, -1.7); addPad(sp.s0 + 24, -1.7); if (NUTS_ON) { addNut(sp.s0 + 15, -1.3, false); addNut(sp.s0 + 31, -2.2, false); } }
  scene.add = sadd; [...blobs, ...shotMeshes, ...movers.flatMap(m => [m.sh, m.sp, m.wet])].forEach(o => { if (o) delete o.userData.gh; });
  { frameAt(path, path.sLap, F); const ps = F.p.clone(), hs = Math.atan2(F.t.x, F.t.z); frameAt(path, path.sFinish, F); const M0 = new THREE.Matrix4().makeTranslation(F.p.x, F.p.y, F.p.z).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(F.t.x, F.t.z) - hs)).multiply(new THREE.Matrix4().makeTranslation(-ps.x, -ps.y, -ps.z));
    const i1 = Math.round(path.sFinish / DS), c = new THREE.Vector3();
    for (const o of scene.children.slice()) { if (!o.userData.gh) continue;
      if (o.position.lengthSq() > 1e-6) c.copy(o.position); else if (o.geometry) { o.geometry.computeBoundingSphere(); c.copy(o.geometry.boundingSphere.center); } else continue;
      let best = 1e9, bi = 0; for (let i = 0; i < i1; i += 2) { const b = path.P[i], d = (b.x - c.x) ** 2 + (b.z - c.z) ** 2 + (b.y - c.y) ** 2; if (d < best) { best = d; bi = i; } }
      const sv = bi * DS; if (sv < path.sLap + 4 || sv > path.sLap + path.ghost - 4 || best > 900) continue;
      const g = o.clone(); delete g.userData.gh; g.applyMatrix4(M0); sadd(g); } }
  return { scene, env, path, course, stands, pads, groundY, gate, boxes, nuts, puddles, addNut, shotMeshes, signs, jumps, splits, tunnels, movers, blobs, finBan, startBan, finTex: {} };
}

// ---------------------------------------------------------------- race
function makeRacers(order, me) { // order: marble numbers left to right at the gate
  return order.map((mi, k) => ({ mi, me: mi === me, grid: k, s: 0, u: 0, vs: 0, vu: 0, go: false, t0: 0, fin: 0, boost: 0, husky: 0, ghost: 0, stun: 0, inv: 0, flag: 0, off: 0, item: null, useAt: 0, offs: 0, push: 0, remote: false, who: '',
    skill: rnd(.5, .97), pace: rnd(-.05, .05), wob: rnd(0, 6), line: rnd(.3, .9), pos: new THREE.Vector3(), prev: new THREE.Vector3(), fp: new THREE.Vector3(), fv: new THREE.Vector3() }));
}
const NUTS_ON = false;   // 12/22: no walnuts anywhere
const LVL = { Easy: 0, Medium: 1, Fast: 1.5, Hard: 2 };   // how much a course asks of the person steering: the pull outward in a bend, how easily you fly off, and how much the inside line is worth
const LIM = W - R - .1, LIMH = W - .12, FLY = 5.0,   // LIMH: how far up the wall a person's marble can ride, almost on the rim
   LAP_VS = 21, CRUISE = 16, PUSH_TOP = 17, GAS_TOP = 23, COAST = 10, RAMP_H = .95, SPLIT_HW = .72;
// where a mover is at a given moment of the race (the same on both phones of a live race)
function moverAt(m, t, o) { if (m.kind === 'tractor') { o.s = m.s; o.u = 2.35 * Math.sin(t * .9 + m.ph); } else if (m.kind === 'sprinkler') { o.s = m.s; o.u = 1.7 * Math.sin(t * .8 + m.ph); } else { o.s = m.s0 + (m.s1 - m.s0) * (.5 + .5 * Math.sin(t * .28 + m.ph)); o.u = 1.6 * Math.sin(t * .62 + m.ph); } return o; }
const _mv = { s: 0, u: 0 }, _mx = new THREE.Matrix4(), NOIN = { steer: 0, brake: false };
function giveItem(st, r) {
  const k = standing(st).indexOf(r) + 1, T = k === 1 ? [['cherry', 72], ['ghost', 28]] : k <= 3 ? [['cherry', 40], ['almond', 38], ['ghost', 22]] : [['cherry', 34], ['almond', 20], ['husky', 27], ['protest', st.t - (st.protT || -99) > 25 ? 7 : 0], ['ghost', 12]];
  let x = Math.random() * T.reduce((a, t) => a + t[1], 0); for (const t of T) { if ((x -= t[1]) <= 0) { r.item = t[0]; break; } } if (r.item === 'protest') st.protT = st.t;
  r.useAt = st.t + rnd(.5, 2.6); if (r.me && !st.watch) { ui.item(r.item); play('clack', .5, 1.7); }
}
function useItem(st, r) {
  const it = r.item; if (!it || r.off > 0 || r.fin || !r.go) return; r.item = null; if (r.me && !st.watch) ui.item(null);
  const name = MARBLES[r.mi].name, res = standing(st);
  if (it === 'cherry') { r.boost = 1.4; if (r.me) play('cheer', .3, 1.4); }
  else if (it === 'husky') { r.husky = 2.8; st.say(name + ' gets a Husky Treat!'); }
  else if (it === 'ghost') { r.ghost = 3.6; st.say((FAM.ghostSay || "The chef's ghost carries ") + name); }
  else if (it === 'walnut') st.world.addNut(r.s - 1.3, r.u, true);
  else if (it === 'almond') st.shots.push({ s: r.s + 1, u: r.u, v: r.vs + 15, own: r, life: 4 });
  else if (it === 'protest') { r.usedProtest = true; const L = res[0]; if (L === r || L.fin) r.boost = 1.4; else { st.say('UNDER PROTEST! ' + MARBLES[L.mi].name + ' is held up'); if (!(L.husky > 0)) { L.stun = .8; L.flag = 1.1; } } }
}
function flyOff(st, r, i) {
  const path = st.world.path, sg = Math.sign(r.u); r.off = 1.5; r.offs++; r.fp.copy(r.pos); r.fv.copy(path.T[i]).multiplyScalar(r.vs * .3).addScaledVector(path.Rt[i], sg * 5.5).addScaledVector(Y, 6);
  let nm = ''; for (const sd of st.world.stands) if (Math.abs(sd.s - r.s) < 34) nm = ' at ' + sd.name; st.say(MARBLES[r.mi].name + ' flies off' + nm + '!'); st.flies++; if (r.me) play('cheer', .5, .8);
}
function stepRace(st, dt) {
  const Wd = st.world, { path, course } = Wd, rs = st.racers;
  st.t += dt;
  const meR = rs.find(r => r.me), LL = path.sFinish - path.sLap, D = r => (r.lap || 0) * LL + r.s; st.mean = rs.reduce((a, r) => a + D(r), 0) / rs.length; st.lead = Math.max(...rs.map(D));
  for (const r of rs) {
    if (!r.go) { if (st.t >= r.t0 && st.started) { r.go = true; r.vs = r.v0; } else continue; }
    if (r.off > 0) { r.off -= dt; if (r.off > .65) { r.fv.y -= 15 * dt; r.fp.addScaledVector(r.fv, dt); } if (r.off <= 0) { r.u = clamp(r.u * .3, -1, 1); r.vu = 0; r.vs = 8; r.inv = 1; r.placed = false; } continue; }
    for (const k of ['boost', 'husky', 'ghost', 'stun', 'inv', 'flag']) if (r[k] > 0) r[k] -= dt;
    const f = clamp(r.s / DS, 0, path.n - 1), i = Math.floor(f), auto = !(r.me || r.remote) || st.watch, safe = r.ghost > 0 || r.husky > 0;
    let steer = 0, brake = false;
    if (!auto) { const inp = r.remote ? (st.net.inps[r.mi] || NOIN) : st; r.ctl = inp.ctl || 'auto'; const lvH = LVL[st.world.course.level] || 0, tg = inp.tgt == null ? null : clamp(inp.tgt, -(lvH >= 1 ? 4.1 : LIMH + .1), lvH >= 1 ? 4.1 : LIMH + .1); r.ps = r.ctl === 'drag' ? (tg != null && Math.abs(tg) > LIMH + .2 ? Math.sign(tg) : 0) : Math.sign(inp.steer || 0); steer = r.ctl === 'drag' && tg != null ? clamp((tg - r.u) * 60 - r.vu * 13, -80, 80) : inp.steer ? clamp((inp.steer * 4.2 - r.vu) * 14, -45, 45) : 0; brake = inp.brake; r.gas = !!inp.gas; r.brk = r.ctl === 'drag' ? clamp(+inp.brk || 0, 0, 1) : 0; const nz = r.ctl === 'drag' && !!inp.neu; if (nz && !r.neu) r.hold = r.vs; r.neu = nz; }
    else if (!r.fin) {
      let tgt = Math.sin(st.t * .5 + r.wob) * .5; const lvA = LVL[st.world.course.level] || 0; if (st.plain) tgt = Math.sin(st.t * (.33 + r.line * .3) + r.wob) * 1.25 + Math.sin(st.t * .9 + r.wob * 2.3) * .5;
      const ka = path.kap[Math.min(path.n - 1, i + 30)]; if (Math.abs(ka) > .01) tgt = -Math.sign(ka) * U0 * r.line * (.4 + .25 * lvA) + tgt * .4;   // on harder courses the computer marbles cut the bends closer
      for (const p of Wd.pads) { const d = p.s - r.s; if (d > 2 && d < 26 && r.skill > .62) { tgt = p.u; break; } }
      if (!r.item) { let bd = 1e9; for (const b of Wd.boxes) { const d = b.s - r.s; if (!b.dead && d > 1 && d < 30 && Math.abs(b.u - r.u) < bd) { bd = Math.abs(b.u - r.u); tgt = b.u; } } }
      if (!safe) {
        for (const n of Wd.nuts) { const d = n.s - r.s; if (!n.dead && d > 0 && d < 9 && Math.abs(n.u - tgt) < .95 && r.skill > .58) tgt = n.u + (r.u >= n.u ? 1.35 : -1.35); }
        for (const p of Wd.puddles) { const d = p.s - r.s; if (d > -p.len && d < 10 && Math.abs(p.u - tgt) < p.hw + .5 && r.skill > .66) tgt = p.u + (r.u >= p.u ? 1 : -1) * (p.hw + .75); }
      }
      for (const sp of Wd.splits) { const d = sp.s0 - r.s; if (d < 26 && r.s < sp.s1) { const side = d > 0 ? (r.skill > .72 ? -1 : r.wob > 3 ? 1 : -1) : (r.u < 0 ? -1 : 1); tgt = side * (1.75 + Math.sin(st.t + r.wob) * .25); } }
      if (!safe) for (const m of Wd.movers) { if (m.kind === 'sprinkler') continue; moverAt(m, st.t + .5, _mv); const d = _mv.s - r.s; if (d > 0 && d < 12 && Math.abs(_mv.u - tgt) < 1.5 && r.skill > .6) tgt = clamp(_mv.u + (r.u >= _mv.u ? 1.9 : -1.9), -2.3, 2.3); }
      steer = clamp((clamp(tgt, -2.3, 2.3) - r.u) * 5 - r.vu * 2.5, -8 * r.skill, 8 * r.skill);
      const kAhead = Math.abs(path.kap[Math.min(path.n - 1, i + 22)]); if (r.skill > .68 && kAhead > .052 && r.vs > 20.5) brake = true;
      if (r.item && st.t >= r.useAt) {
        const it = r.item, straight = Math.abs(path.kap[i]) < .02 && kAhead < .03, ahead = rs.some(o => o !== r && !o.fin && o.s > r.s + 1 && o.s < r.s + 32), behind = rs.some(o => o !== r && o.s < r.s - .5 && o.s > r.s - 9);
        if (it === 'cherry' ? (straight || r.skill < .62) : it === 'almond' ? ahead || st.t > r.useAt + 5 : it === 'walnut' ? behind || st.t > r.useAt + 4 : true) useItem(st, r);
      }
    }
    if (r.air > 0) { r.air -= dt; steer *= .25; if (r.air <= 0) { r.air = 0; if (r.me) play('clack', .5, .8); } }
    if (r.mcool > 0) r.mcool -= dt;
    if (r.stun > 0) { steer = 0; brake = false; }
    const aN = Math.max(2, path.gu[i] + r.vs * r.vs * path.ku[i]);
    const lv = LVL[course.level] || 0; let au = path.gr[i] - r.vs * r.vs * path.kr[i] * (auto ? 1 : 1 + .16 * lv + .03 * lv * Math.max(0, r.vs - (20 - 2.5 * lv))) - aN * dhOf(r.u) - course.grip * r.vu + steer * (course.grip > 2 ? 1 : .7);
    let as = path.ga[i] - course.roll * G * (1 + r.pace) - course.drag * r.vs * r.vs - Math.abs(r.vu) * .05;
    if (r.boost > 0) as += 9; if (r.husky > 0) as += 11; if (r.ghost > 0) as += 2.5;
    if (brake && r.vs > 5) as -= 10;
    if (r.brk > 0 && !auto && r.vs > 2.5) as -= r.brk * (18 + r.vs * 1.6);   // Finger: the further the finger is pulled down, the harder it slows
    if (auto && !r.fin && !st.watch && st.t > 3) as += .3 * (LVL[st.world.course.level] || 0);
    if (st.plain && auto && !r.fin && st.t > 3) as += (r.wob / 6 - .5) * .7 + Math.sin(st.t * (.21 + r.line * .22) + r.wob * 3.1) * 1.3 + Math.sin(st.t * .57 + r.wob * 1.7) * .6;
    // swiping up gets a marble rolling again; it fades out as the marble nears its usual pace
    const ped = !auto && r.ctl && r.ctl !== 'auto';
    if (!r.fin) { if (ped) { if (r.gas) as += (r.ctl === 'drag' ? 9.5 : 6.5) * clamp((GAS_TOP - r.vs) / 7, 0, 1); else if (r.brk > 0) ; else if (!r.neu) as -= r.ctl === 'drag' ? clamp((r.vs - 7) * 1.2, 0, 9) : clamp((r.vs - COAST) * .7, 0, 5); else as += clamp((Math.min(r.hold || 0, GAS_TOP) - r.vs) * 3, 0, 7); as += 4 * clamp((8 - r.vs) / 5, 0, 1) * (1 - (r.brk || 0)); } else as += 5.5 * clamp((13 - r.vs) / 7, 0, 1); }
    if (!auto && !ped && r.push > 0) { as += r.push * 3.2 * clamp((PUSH_TOP - r.vs) / 4, 0, 1); r.push = Math.max(0, r.push - 1.8 * dt); }
    if (r.stun > 0) as -= 3 + r.vs * 1.6;
    if (!r.fin) for (const o of rs) { const d = o.s - r.s; if (o !== r && d > 1.1 && d < 5 && Math.abs(o.u - r.u) < .6 && !(o.off > 0)) { as += 1.7; break; } }
    if (st.watch) { if (!r.fin) as += clamp((st.mean - D(r)) * (st.plain ? .03 : .06), -1.6, 1.6); } else if (!r.me && !r.remote && meR && !r.fin) { const gap = D(meR) - D(r); as += clamp(gap * .025, -1, .6) * st.band; }
    if (!r.fin) { const back = st.lead - D(r) - (st.plain ? 14 : 0); if (back > 8) as += Math.min((r.me || r.remote) && !st.watch ? 3.5 : 2.2, (back - 8) * .12); }
    if (!safe && !(r.air > 0)) for (const p of Wd.puddles) if (r.s > p.s && r.s < p.s + p.len && Math.abs(r.u - p.u) < p.hw) { as -= r.vs * 1.15; if (r.me && !r.wet) { play('clack', .25, .4); ann('puddle', 1, 45); } r.wet = .3; }
    if (r.wet > 0) r.wet -= dt;
    if (r.fin) as -= 3 + r.vs * 1.2;
    r.vs = Math.max(r.fin ? 0 : 1.5, r.vs + as * dt); r.vu += au * dt;
    const sOld = r.s; r.s += r.vs * dt / clamp(1 - r.u * path.kr[i] * (1 + .45 * lv), .5, 1.7); r.u += r.vu * dt;
    const lim = auto ? LIM : LIMH;
    if (Math.abs(r.u) > lim) {
      const outv = r.vu * Math.sign(r.u);
      // on Medium and up, a person who keeps steering into the lip goes over it; Easy courses never let steering alone throw you off
      if (!auto && lv >= 1 && r.ps === Math.sign(r.u) && !(r.inv > 0) && !(r.husky > 0) && !(r.air > 0) && !r.fin && r.s > path.sStart + 20) { if (r.lip0 == null || st.t - r.lipL > .25) r.lip0 = st.t; r.lipL = st.t; if (st.t - r.lip0 > (lv >= 2 ? .15 : .35)) { r.lip0 = null; flyOff(st, r, i); continue; } }
      // on Medium and up, reaching the rim on the outside of a bend while going faster than the level allows is a fly-off
      if (!auto && lv >= 1 && Math.abs(path.kr[i]) > .02 && r.u * path.kr[i] < 0 && r.vs > 20 - 2.5 * lv && !(r.inv > 0) && !(r.husky > 0) && !(r.air > 0) && !r.fin && r.s > path.sStart + 20) { flyOff(st, r, i); continue; }
      if (outv > (course.fly || FLY) * (auto ? 1 : 1 - .09 * lv) && !(r.inv > 0) && !(r.husky > 0) && !(r.air > 0) && !r.fin && r.s > path.sStart + 20) { flyOff(st, r, i); continue; }
      r.u = Math.sign(r.u) * lim; if (Math.abs(r.vu) > 2) { if (r.me) play('clack', .3, .7); r.vs *= .985; } r.vu *= -.35;
    }
    if (r.s > path.L - 2) { r.s = path.L - 2; r.vs = 0; }
    // a ramp throws a marble that is moving; in the air it clears walnuts, puddles and the others
    for (const j of Wd.jumps) if (sOld < j.s && r.s >= j.s && r.vs > 7 && !(r.air > 0)) { r.airT = r.air = clamp(.55 + r.vs * .022, .6, 1.05); r.airH = 1.5 + r.vs * .06; if (r.me) { play('cheer', .35, 1.5); st.flash = .3; } }
    // the split: nobody rolls through the wall
    for (const sp of Wd.splits) if (r.s > sp.s0 - .4 && r.s < sp.s1 && Math.abs(r.u) < SPLIT_HW && !(r.air > 0)) {
      if (sOld <= sp.s0 + .6 && Math.abs(r.u) < .34 && !(r.ghost > 0)) { r.vs *= .35; r.stun = Math.max(r.stun, .45); st.hits++; if (r.me) play('clack', .9, .5); if (!r.mcool) st.say(MARBLES[r.mi].name + ' hits the divider'); r.mcool = 1; }
      r.u = (r.u < 0 ? -1 : 1) * SPLIT_HW; if (r.vu * r.u < 0) r.vu *= -.3; }
    // the tractor, the husky and the sprinkler's wet patch
    if (!(r.air > 0) && !r.fin) for (const m of Wd.movers) { moverAt(m, st.t, _mv);
      if (m.kind === 'sprinkler') { if (!safe && r.s > _mv.s && r.s < _mv.s + m.len && Math.abs(r.u - _mv.u) < m.hw) { r.vs = Math.max(2, r.vs * (1 - 2.4 * dt)); if (r.me && !r.wet) { play('clack', .25, .4); ann('puddle', 1, 45); } r.wet = .3; } continue; }
      if (safe || r.mcool > 0 || r.inv > 0) continue; const hs = m.kind === 'tractor' ? 1.15 : .9;
      if (Math.abs(r.s - _mv.s) < hs && Math.abs(r.u - _mv.u) < hs) { const sg = r.u >= _mv.u ? 1 : -1; r.mcool = 1.2; st.hits++; if (r.me) play('clack', .9, .5);
        if (m.kind === 'tractor') { r.vs *= .3; r.vu += sg * 5; r.stun = Math.max(r.stun, .6); st.say(MARBLES[r.mi].name + ' meets the tractor'); } else { r.vs *= .78; r.vu += sg * 6; st.say('The husky gives ' + MARBLES[r.mi].name + ' a nudge'); } } }
    for (const p of Wd.pads) if (!(r.air > 0) && sOld <= p.s + 2.6 && r.s >= p.s && Math.abs(r.u - p.u) < .95 && !(r.lastPad === p)) { r.lastPad = p; r.boost = Math.max(r.boost, .55); if (r.me) { play('cheer', .25, 1.3); st.flash = .5; } }
    for (const b of Wd.boxes) if (!(r.air > 0) && !b.dead && sOld <= b.s && r.s >= b.s && Math.abs(r.u - b.u) < .9) { b.dead = 1.4; if (!r.item && !r.fin) giveItem(st, r); }
    for (const n of Wd.nuts) if (!(r.air > 0) && !n.dead && Math.abs(r.s - n.s) < .78 && Math.abs(r.u - n.u) < .78 && !(r.ghost > 0)) {
      n.dead = n.temp ? 1e9 : 6; if (r.husky > 0) continue;
      r.nutHits = (r.nutHits || 0) + 1; r.vs *= .5; r.vu += (r.u >= n.u ? 1 : -1) * 3.6; r.stun = Math.max(r.stun, .35); st.hits++; if (r.me) { play('clack', .8, .55); ann('nut', 1, 14); }
    }
    if (!r.fin && r.s >= path.sFinish && (r.lap || 0) < (st.laps || 1) - 1) { // not the last lap: the lift takes it back to the top
      r.lap = (r.lap || 0) + 1; r.s = path.sLap + Math.min(3, r.s - path.sFinish); r.vs = Math.min(r.vs, LAP_VS); r.lastPad = null;
      const last = r.lap === st.laps - 1; if (r.me) { st.lapFx = 1; play('cheer', .5, 1.1); } if (!st.lapSaid || st.lapSaid < r.lap) { st.lapSaid = r.lap; st.say(MARBLES[r.mi].name + (last ? ' starts the final lap!' : ' leads into lap ' + (r.lap + 1))); }
      continue;
    }
    if (!r.fin && r.s >= path.sFinish) { r.fin = st.t - (r.s - path.sFinish) / Math.max(1, r.vs); st.order.push(r);
      if (st.order.length === 1 && rs.some(o => o !== r && !o.fin && (o.lap || 0) === (r.lap || 0) && r.s - o.s < 2.2)) st.photoWant = true;   // a close one: take the photo this frame
      if (r.item) { r.item = null; if (r.me) ui.item(null); } }
  }
  // thrown almonds chase the marble ahead
  for (const sh of st.shots) {
    sh.s += sh.v * dt; sh.life -= dt; let tg = null;
    for (const o of rs) if (o !== sh.own && !(o.off > 0) && !o.fin && o.s > sh.s - .5 && (!tg || o.s < tg.s)) tg = o;
    if (tg) { sh.u += clamp(tg.u - sh.u, -7 * dt, 7 * dt); if (Math.abs(tg.s - sh.s) < .8 && Math.abs(tg.u - sh.u) < .85) { sh.life = 0; if (!(tg.ghost > 0) && !(tg.husky > 0)) { tg.stun = 1.1; tg.vs *= .45; st.hits++; st.say(MARBLES[sh.own.mi].name + ' hits ' + MARBLES[tg.mi].name + ' with an almond'); if (0) st.say(MARBLES[tg.mi].name + ' takes an almond from ' + MARBLES[sh.own.mi].name); if (tg.me) play('clack', .9, .6); } } }
    if (sh.s > path.sFinish + 10) sh.life = 0;
  }
  st.shots = st.shots.filter(sh => sh.life > 0);
  // marbles bumping each other
  for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
    const A = rs[a], B = rs[b]; if (A.off > 0 || B.off > 0 || A.ghost > 0 || B.ghost > 0 || A.air > 0 || B.air > 0) continue;
    const ds = B.s - A.s, du = B.u - A.u, d2 = ds * ds + du * du;
    if (d2 < 4 * R * R && d2 > 1e-6) {
      const d = Math.sqrt(d2), nx = ds / d, ny = du / d, ov = (2 * R - d) / 2;
      A.s -= nx * ov; A.u -= ny * ov; B.s += nx * ov; B.u += ny * ov;
      const rv = (B.vs - A.vs) * nx + (B.vu - A.vu) * ny;
      if (rv < 0) { const j = -(1 + .9) * rv / 2, ka = A.husky > 0 ? .3 : 1, kb = B.husky > 0 ? .3 : 1; A.vs -= j * nx * ka; A.vu -= j * ny * ka * 1.5; B.vs += j * nx * kb; B.vu += j * ny * kb * 1.5; if ((A.me || B.me) && -rv > .6) play('clack', clamp(-rv / 6, .15, 1), rnd(.9, 1.15)); }
    }
  }
}
function placeRacers(st) {
  const path = st.world.path; const cw = st.camLead ? standing(st)[0] : st.racers.find(r => r.me), cl = cw ? (cw.lap || 0) : null;
  for (const r of st.racers) {
    const m = marbles[r.mi];
    if (r.off > 0) { // out over the lip, then (the last .65 s) an arc back to where it restarts
      if (r.off < .65) { let k = 1 - r.off / .65; k = k * k * (3 - 2 * k); surfPos(path, r.s, clamp(r.u * .3, -1, 1), R, _p); r.pos.lerpVectors(r.fp, _p, k); r.pos.y += Math.sin(Math.PI * k) * 2.2; } else r.pos.copy(r.fp);
      m.position.copy(r.pos); m.rotation.x += .3; m.rotation.z += .2; continue; }
    r.prev.copy(r.pos); let lift = 0; for (const j of st.world.jumps) if (r.s > j.s - 5 && r.s <= j.s) { const f = (r.s - (j.s - 5)) / 5; lift = RAMP_H * f * f; }
    if (r.air > 0) { const x = 1 - r.air / r.airT; lift = RAMP_H * (1 - x) + r.airH * 4 * x * (1 - x); }
    let sd = r.s, dm = 0; const rl = r.lap || 0;
    if (cl != null && !r.fin) { if (rl === cl + 1 && r.s - path.sLap < Math.max(20, path.ghost - 14)) { sd = path.sFinish + (r.s - path.sLap); dm = 1; } else if (rl === cl - 1 && path.sFinish - r.s < path.sLap - 1) { sd = path.sLap - (path.sFinish - r.s); dm = -1; } }
    if (dm !== (r.dm || 0)) { r.dm = dm; r.placed = false; } r.sd = sd;
    surfPos(path, sd, r.u, R + lift, r.pos); m.position.copy(r.pos);
    if (r.stun > 0) m.rotation.y += .5; else if (r.placed) rollBy(m, r.pos.x - r.prev.x, r.pos.y - r.prev.y, r.pos.z - r.prev.z, F.u);
    r.placed = true;
    m.visible = !(r.inv > 0) || Math.floor(st.t * 7) % 3 !== 0;
    const tg = st.tags[r.grid], kind = r.flag > 0 ? 'protest' : r.ghost > 0 ? 'ghost' : r.husky > 0 ? 'husky' : r.stun > 0 ? 'stun' : null;
    tg.visible = !!kind; if (kind) { if (tg.userData.k !== kind) { tg.material.map = icon(kind); tg.material.needsUpdate = true; tg.userData.k = kind; } tg.position.copy(r.pos); tg.position.y += kind === 'husky' ? .75 : 1.15; const sc = kind === 'stun' ? .8 : 1.5; tg.scale.set(sc, sc, 1); }
  }
  for (const m of st.world.movers) { moverAt(m, st.t, _mv);
    if (m.kind === 'sprinkler') { frameAt(path, _mv.s + m.len / 2, F2); m.wet.position.copy(F2.p).addScaledVector(F2.r, _mv.u).addScaledVector(F2.u, hOf(_mv.u) + .07); m.wet.quaternion.setFromRotationMatrix(_mx.makeBasis(F2.r, F2.t, F2.u)); }
    else { surfPos(path, _mv.s, _mv.u, m.size * .42, _p); m.sp.position.copy(_p); frameAt(path, _mv.s, F2); m.sh.position.copy(F2.p).addScaledVector(F2.r, _mv.u).addScaledVector(F2.u, hOf(_mv.u) + .06); m.sh.quaternion.setFromRotationMatrix(_mx.makeBasis(F2.r, F2.t, F2.u)); } }
  st.racers.forEach((r, k) => { const b = st.world.blobs[k]; if (!b) return; b.visible = !(r.off > 0); if (!b.visible) return; frameAt(path, r.sd != null ? r.sd : r.s, F2); b.position.copy(F2.p).addScaledVector(F2.r, r.u).addScaledVector(F2.u, hOf(r.u) + .05); b.quaternion.setFromRotationMatrix(_mx.makeBasis(F2.r, F2.t, F2.u)); const sc = r.air > 0 ? .7 : 1; b.scale.set(sc, sc, 1); });
  { const w = st.world, who = st.camLead ? standing(st)[0] : st.racers.find(r => r.me), L = st.laps || 1, lp = who ? (who.lap || 0) : 0, left = L - 1 - lp;
    const lab = left <= 0 ? 'FINISH' : left === 1 ? 'FINAL LAP' : left + ' LAPS TO GO';
    if (w.finBan && w.finLab !== lab) { w.finLab = lab; w.finBan.material.map = w.finTex[lab] = w.finTex[lab] || checkerTex(lab); w.finBan.material.needsUpdate = true; }
    const sl = L > 1 && st.t > 8 ? lab : 'START'; if (w.startBan && w.startLab !== sl) { w.startLab = sl; w.startBan.material.map = w.finTex[sl] = w.finTex[sl] || checkerTex(sl); w.startBan.material.needsUpdate = true; } }
  if (st.youTag) { const me = st.racers.find(r => r.me), show = !st.replay && (st.phase === 'grid' || st.t < 5 || (st.watch && !st.camLead ? false : false)); st.youTag.visible = show && !(me.off > 0); if (st.youTag.visible) { st.youTag.position.copy(me.pos); st.youTag.position.y += 1.25 + Math.sin(performance.now() / 220) * .08; } }
  const W2 = st.world; for (const b of W2.boxes) { b.sp.visible = !b.dead; b.sp.position.y = b.y + Math.sin(st.t * 3 + b.s) * .12; }
  for (const n of W2.nuts) n.mesh.visible = !n.dead;
  W2.shotMeshes.forEach((m, k) => { const sh = st.shots[k]; m.visible = !!sh; if (sh) { surfPos(path, sh.s, sh.u, .5, m.position); m.rotation.y += .6; } });
}
const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n > 10 && n < 14) ? 0 : n % 10]);
function standing(st) { return st.racers.slice().sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : ((b.lap || 0) - (a.lap || 0)) * 1e5 + b.s - a.s); }

const Race = {
  start(course, order, me, watch, net, laps, plain) {
    document.body.dataset.ctl = watch ? 'auto' : Game.ctl;
    const world = buildWorld(course, !!plain), st = this.st = { world, plain: !!plain, racers: makeRacers(order, me), watch: !!watch, camLead: false, shots: [], tags: [], flies: 0, hits: 0, brake: false, t: 0, steer: 0, started: false, order: [], band: 1, phase: 'grid', clock: 0, flash: 0, fps: [], camP: new THREE.Vector3() };
    marbles.forEach((m, k) => { m.visible = order.includes(k); world.scene.add(m); m.scale.setScalar(1); });
    st.racers.forEach((r, k) => { r.s = world.path.sStart; r.u = (k - 2.5) * 1.02; r.lap = 0; }); st.laps = [1, 2, 4].includes(laps) ? laps : 1;
    if (net) { st.net = net; net.inps = net.inps || {}; st.racers.forEach(r => { if (net.names[r.mi]) { r.remote = true; r.who = net.names[r.mi]; } }); net.who = Object.values(net.names).join(' and '); }
    const mine = t => { if (st.watch) return t; const mn = MARBLES[me].name, V = { is: 'are', gets: 'get', flies: 'fly', hits: 'hit', meets: 'meet', takes: 'take', starts: 'start', leads: 'lead' }; if (t.startsWith(mn + ' ')) { const rest = t.slice(mn.length + 1), w = rest.split(' ')[0]; t = 'You ' + (V[w] || w) + rest.slice(w.length); } return t.split(' ' + mn + ' is ').join(' you are ').split(' ' + mn).join(' you'); };
    st.mine = mine; st.say = t => { ui.feed(mine(t)); const a = annFor(t); if (a) ann(a[0], a[1], a[2]); if (st.net && st.net.host) Net.send({ t: 'say', x: t }); };
    st.tags = st.racers.map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon('stun'), transparent: true, depthTest: false })); sp.visible = false; sp.renderOrder = 5; world.scene.add(sp); return sp; });
    ui.item(null); ui.feed('');
    placeRacers(st); this.scene = world.scene; this.fit(); this.cam(1, true);
    ui.show('hud'); document.body.dataset.watch = watch ? '1' : '0'; ui.cam(false); ui.raceHud(st, true); ui.banner(watch ? 'Cheer for ' + MARBLES[me].name : net ? 'You against ' + net.who : 'Get ready', 1600); document.body.dataset.grid = '1'; ui.hint(''); st.ctl = watch ? 'auto' : Game.ctl; st.gas = false; st.tgt = null;
    { const ar = st.youTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(160, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffe066'; g.beginPath(); g.roundRect(8, 4, w - 16, 54, 16); g.fill(); g.beginPath(); g.moveTo(w / 2 - 16, 56); g.lineTo(w / 2 + 16, 56); g.lineTo(w / 2, 90); g.fill(); g.fillStyle = '#1b1300'; g.font = '900 34px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(watch ? 'YOURS' : 'YOU', w / 2, 32); }), transparent: true, depthTest: false })); ar.renderOrder = 6; ar.scale.set(1.5, .9, 1); world.scene.add(ar); }
    loop('crowd', .25); loop('roll', 0);
    st.count = 3.2; st.beeped = false;
  },
  fit() { camera.fov = camera.aspect < 1 ? 78 : 60; camera.updateProjectionMatrix(); },
  cam(dt, snap) {
    const st = this.st, path = st.world.path, me = st.camLead ? standing(st)[0] : st.racers.find(r => r.me);
    if (st.phase === 'grid') { // pulled back so the whole line of six is in view
      const far = camera.aspect < 1 ? 11 : 7.5; frameAt(path, me.s - far, F2); camera.position.copy(F2.p).addScaledVector(Y, far * .62);
      frameAt(path, me.s + 2, F2); camera.up.copy(Y); camera.lookAt(F2.p); st.world.env.follow(camera, F2.p); return;
    }
    if (!snap && st.camWho === me.mi && st.camLap != null && me.lap === st.camLap + 1) { // a new lap: the same view, moved from the finish arch to the start arch
      const ov = me.s - path.sLap; frameAt(path, path.sFinish + ov, F2); _p.copy(camera.position).sub(F2.p); const a = _p.dot(F2.r), b = _p.dot(F2.u), c = _p.dot(F2.t), ua = camera.up.dot(F2.r), ub = camera.up.dot(F2.u), uc = camera.up.dot(F2.t);
      frameAt(path, me.s, F2); camera.position.copy(F2.p).addScaledVector(F2.r, a).addScaledVector(F2.u, b).addScaledVector(F2.t, c); camera.up.set(0, 0, 0).addScaledVector(F2.r, ua).addScaledVector(F2.u, ub).addScaledVector(F2.t, uc).normalize();
    } else if (!snap && st.camWho === me.mi && st.camLap !== me.lap) snap = true;
    if (path.lapYaw == null) { frameAt(path, path.sFinish, F2); const hf = Math.atan2(F2.t.x, F2.t.z); frameAt(path, path.sLap, F2); path.lapYaw = Math.atan2(F2.t.x, F2.t.z) - hf; }
    st.world.env.yaw = (me.lap || 0) * path.lapYaw;
    if (snap || st.camWho == null) { st.camD = 0; st.camU = me.u; } else if (st.camWho !== me.mi) { st.camD += st.camS0 - me.s; if (Math.abs(st.camD) > 70) { st.camD = 0; snap = true; } }
    st.camLap = me.lap;   // a new marble to follow: carry the old spot over and glide to the new one
    st.camWho = me.mi; st.camS0 = me.s; st.camD *= Math.exp(-dt * 2.6); st.camU += (me.u - st.camU) * (1 - Math.exp(-dt * 6));
    const cs = me.s + st.camD, cu = st.camU;
    const near = camera.aspect < 1; frameAt(path, cs - (near ? 4.5 : 5.6), F2); _p.copy(F2.p).addScaledVector(F2.u, near ? 2.45 : 2.9).addScaledVector(F2.r, cu * .55);
    if (snap) camera.position.copy(_p); else camera.position.lerp(_p, 1 - Math.exp(-dt * 7));
    surfPos(path, cs, cu, R, _cq); if (me.off > 0) st.camF = 1; else st.camF = Math.max(0, (st.camF || 0) - dt * 2); if (!(me.off > 0) && Math.abs(st.camD) < .05) _cq.lerp(me.pos, 1 - st.camF);
    frameAt(path, cs + (near ? 9 : 7), F2); _u.copy(F2.p).addScaledVector(F2.r, cu * .4).addScaledVector(F2.u, .3).lerp(_cq, near ? .5 : .6);
    _r.copy(F2.u).lerp(Y, .55).normalize(); camera.up.lerp(_r, snap ? 1 : 1 - Math.exp(-dt * 4)); camera.lookAt(_u);
    st.world.env.follow(camera, me.pos);
  },
  // ---- the replay: the start, the big moment and the finish again, from a camera beside the track
  record(st) { st.recN = (st.recN || 0) + 1; if (st.recN % 3 || !st.started) return; const F = st.frames = st.frames || []; if (F.length > 7000) return; const a = new Float32Array(1 + st.racers.length * 11); a[0] = st.t;
    st.racers.forEach((r, k) => { const o = 1 + k * 11; a[o] = r.s; a[o + 1] = r.u; a[o + 2] = Math.max(0, r.off); a[o + 3] = r.fp.x; a[o + 4] = r.fp.y; a[o + 5] = r.fp.z; a[o + 6] = Math.max(0, r.air || 0); a[o + 7] = r.airT || 1; a[o + 8] = r.airH || 0; a[o + 9] = r.lap || 0; a[o + 10] = r.fin ? 1 : 0; }); F.push(a); },
  replay() {
    const st = this.st, F = st && st.frames; if (!F || F.length < 40) return; const n = st.racers.length, meK = st.racers.findIndex(r => r.me), res = standing(st), winK = st.racers.indexOf(res[0]), tEnd = F[F.length - 1][0];
    // the big moment: a marble leaving the track (yours first), else your own worst slow-down
    let ev = null; for (let i = 1; i < F.length && !ev; i++) if (F[i][1 + meK * 11 + 2] > 0 && !(F[i - 1][1 + meK * 11 + 2] > 0)) ev = { t: F[i][0], k: meK, label: 'Off the track!' };
    for (let i = 1; i < F.length && !ev; i++) for (let k = 0; k < n; k++) if (F[i][0] > 6 && F[i][1 + k * 11 + 2] > 0 && !(F[i - 1][1 + k * 11 + 2] > 0)) { ev = { t: F[i][0], k, label: 'Off the track!' }; break; }
    if (!ev) { let worst = 0; for (let i = 20; i < F.length - 5; i++) { const o = 1 + meK * 11; if (F[i][o + 9] !== F[i - 10][o + 9] || F[i][o + 9] !== F[i - 20][o + 9]) continue; const drop = (F[i - 10][o] - F[i - 20][o]) - (F[i][o] - F[i - 10][o]); if (drop > worst && F[i][0] > 6) { worst = drop; ev = { t: F[i - 8][0], k: meK, label: 'Trouble!' }; } } }
    const tf = res[0].fin || tEnd, segs = [{ a: F[0][0], b: Math.min(tEnd, F[0][0] + 4.5), rate: 1, k: meK, label: 'The start' }];
    if (ev && ev.t > 6 && ev.t < tf - 4) segs.push({ a: ev.t - 2, b: ev.t + 2.6, rate: .6, k: ev.k, label: ev.label });
    segs.push({ a: Math.max(F[0][0], tf - 1.7), b: Math.min(tEnd, tf + .45), rate: .3, k: winK, label: 'The finish' });
    st.replay = { segs, i: -1, t: 0, fi: 0, tf, win: res[0].mi }; this.replayNext(); ui.show('replay'); loop('crowd', .5);
  },
  frameAtT(t) { const st = this.st, F = st.frames, rp = st.replay; let i = rp.fi; if (i >= F.length - 1 || F[i][0] > t) i = 0; while (i < F.length - 2 && F[i + 1][0] <= t) i++; rp.fi = i; return i; },
  replayNext() {
    const st = this.st, rp = st.replay; rp.i++; if (rp.i >= rp.segs.length) return this.replayEnd(); const sg = rp.segs[rp.i], F = st.frames, path = st.world.path; rp.t = sg.a; rp.fi = 0;
    const o = 1 + sg.k * 11, fm = F[this.frameAtT(sg.a + (sg.b - sg.a) * (sg.label === 'The finish' ? .8 : .55))], sM = fm[o], i = Math.round(sM / DS), side = path.kap[Math.min(path.n - 1, Math.max(0, i))] > 0 ? 1 : -1;
    rp.cam = new THREE.Vector3(); rp.look = null;
    if (sg.label === 'The start') { frameAt(path, path.sStart + 26, F2); rp.cam.copy(F2.p).addScaledVector(F2.u, 4.4); }                    // behind the gate, looking down the run
    else if (sg.label === 'The finish') { frameAt(path, path.sFinish + 10, F2); rp.cam.copy(F2.p).addScaledVector(F2.u, 3.6); }             // past the line, looking back
    else { frameAt(path, sM + 2, F2); rp.cam.copy(F2.p).addScaledVector(F2.r, side * (W + 1.2)).addScaledVector(F2.u, 8.5); }               // high on the outside of the bend
    $('rplabel').textContent = sg.label; $('rpslow').style.display = sg.rate < 1 ? '' : 'none';
  },
  replayStep(dt) {
    const st = this.st, rp = st.replay, sg = rp.segs[rp.i], F = st.frames; rp.t += dt * sg.rate; if (rp.t >= sg.b) { this.replayNext(); return; }
    if (VID.on && sg.label === 'The finish' && !rp.said && rp.t >= rp.tf) { rp.said = true; play('cheer', .9); const f = rp.win < 6 ? 'j-win' + rp.win : 'j-winx'; if (ANN.on && SFX.buf[f]) annPlay(f); }
    const i = this.frameAtT(rp.t), A = F[i], B = F[Math.min(F.length - 1, i + 1)], f = clamp((rp.t - A[0]) / Math.max(1e-4, B[0] - A[0]), 0, 1);
    st.racers.forEach((r, k) => { const o = 1 + k * 11, same = A[o + 9] === B[o + 9]; r.s = same ? A[o] + (B[o] - A[o]) * f : A[o]; r.u = A[o + 1] + (B[o + 1] - A[o + 1]) * f; r.off = A[o + 2]; r.fp.set(A[o + 3] + (B[o + 3] - A[o + 3]) * f, A[o + 4] + (B[o + 4] - A[o + 4]) * f, A[o + 5] + (B[o + 5] - A[o + 5]) * f); r.air = A[o + 6]; r.airT = A[o + 7]; r.airH = A[o + 8]; r.lap = A[o + 9]; r.inv = 0; r.stun = 0; r.flag = 0; r.ghost = 0; r.husky = 0; if (!same) r.placed = false; });
    st.t = rp.t; placeRacers(st);
    const tgt = st.racers[sg.k].pos; if (!rp.look) rp.look = tgt.clone(); else rp.look.lerp(tgt, 1 - Math.exp(-dt * 6));
    camera.position.copy(rp.cam); camera.up.copy(Y); camera.lookAt(rp.look); const d = camera.position.distanceTo(rp.look); camera.fov = clamp(114.6 * Math.atan(5.2 / Math.max(3, d)), 24, 62) * (camera.aspect < 1 ? 1.25 : 1); camera.updateProjectionMatrix(); st.world.env.follow(camera, rp.look);
  },
  replayEnd() { const st = this.st; if (!st) return; st.replay = null; this.fit(); ui.show('results'); if (VID.on) VID.end = 2.6; else loop('crowd', 0); },
  update(dt) {
    const st = this.st, path = st.world.path; if (!st) return;
    if (st.replay) { this.replayStep(dt); return; }
    this.record(st);
    if (st.phase === 'grid') {
      st.count -= dt; const n = Math.ceil(st.count);
      if (st.net) { Net.tick(st); if (!st.net.host) st.count = st.hostGo ? 0 : Math.max(st.count, .05); }
      if (!st.beeped && st.count < 3) { st.beeped = true; [0, 1, 2].forEach(k => setTimeout(() => blip(660, .14, .45), k * 1000)); }
      ui.count(st.count > 0 ? (n > 3 ? '' : n) : '');
      if (st.count <= 0) {
        st.phase = 'go'; st.started = true; document.body.dataset.grid = '0'; if (!st.watch) { const n = store.get('tips', 0); if (n < 4) { store.set('tips', n + 1); setTimeout(() => { if (Race.st === st && !st.slowOn) { ui.hint(st.ctl === 'gas' ? (TOUCH ? 'Hold GO to go fast. Arrows steer.' : 'Hold the up arrow to go fast. Left and right steer.') : st.ctl === 'drag' ? (TOUCH ? 'Thumb on the circle at the bottom: slide to steer, top half goes, bottom half slows.' : 'Hold the mouse down: your marble follows it. Let go to slow down.') : TOUCH ? 'Hold \u25C0 \u25B6 to steer onto the yellow arrows for speed' : 'Arrow keys steer: hit the yellow arrows for speed'); setTimeout(() => { if (Race.st === st && !st.slowOn) ui.hint(''); }, 4500); } }, 1200); } } if (!(st.net && !st.net.host)) st.t = 0; ui.count('GO!'); setTimeout(() => ui.count(''), 700); blip(990, .45, .55); setTimeout(() => ann('off', 3), 450);
        
        st.racers.forEach(r => { r.t0 = rnd(0, .06); r.v0 = rnd(.3, .9); }); play('clack', .5, .6);
      }
    } else {
      const me = st.racers.find(r => r.me);
      const gt = st.world.gate; if (gt.userData.up < 4.5) { gt.userData.up += dt * 9; frameAt(path, path.sStart + R + .14, F2); gt.position.copy(gt.userData.home).addScaledVector(F2.u, gt.userData.up); }
      if (st.net && !st.net.host) Net.guestStep(st, dt);
      else {
        const sub = Math.max(1, Math.ceil(dt / 0.008)); for (let k = 0; k < sub; k++) stepRace(st, dt / sub);
        for (const b of st.world.boxes) if (b.dead > 0) b.dead = Math.max(0, b.dead - dt); for (const n of st.world.nuts) if (n.dead > 0 && n.dead < 1e8) n.dead = Math.max(0, n.dead - dt);
      }
      if (st.net) Net.tick(st);
      annTick(st);
      if (!me.fin) st.clock = st.t;
      if (st.lapFx) { st.lapFx = 0; ui.banner(me.lap === st.laps - 1 ? 'Final lap!' : 'Lap ' + (me.lap + 1) + ' of ' + st.laps, 1500); ann(me.lap === st.laps - 1 ? 'final' : 'lap', me.lap === st.laps - 1 ? 3 : 2); }
      if (!st.annWin) { const w = standing(st)[0]; if (w && w.fin) { st.annWin = true; ann(w.mi < 6 ? 'win-' + w.mi : 'win-x', 4); } }
      if (me.fin && st.phase !== 'done') { st.phase = 'done'; st.doneAt = st.t; play('cheer', 1); if (standing(st)[0] === me) play('fanfare', .8); ui.hint(''); if (st.photo) ann('photo', 4); else if (standing(st)[0] !== me) ann('over', 3); }
      // the announcer: a new leader, and a close finish
      if (st.phase === 'go' && st.t > 5) { const sd = standing(st), L = sd[0]; if (st.annLead == null) st.annLead = L.mi; else if (L.mi !== st.annLead && !L.fin) { st.annLead = L.mi; if (st.t - (st.annLeadT || 0) > 5) { st.annLeadT = st.t; ann(L.mi < 6 ? 'lead-' + L.mi : 'lead-x', 1); } st.annSince = st.t; st.annGap0 = null; }
        // more on the front of the race: who is pulling away, who still leads, who is now second, and when the top two are together
        { const S2 = sd[1], who = r => r.mi < 6 ? r.mi : 'x', LLn = st.world.path.sFinish - st.world.path.sLap, Dd = r => (r.lap || 0) * LLn + r.s, gap = S2 ? Dd(L) - Dd(S2) : 0, quiet = st.t - (st.annLeadT || 0);
          if (st.annSince == null) st.annSince = st.t;
          if (S2 && !L.fin && !(L.off > 0)) {
            if (st.annSec == null) st.annSec = S2.mi; else if (S2.mi !== st.annSec) { const up = S2.mi !== st.annLead0; st.annSec = S2.mi; if (up && !(S2.off > 0) && quiet > 3 && st.t - (st.annSecT || -99) > 9) { st.annSecT = st.t; ann('second-' + who(S2), 1); } }
            if (quiet > 9 && st.t - st.annSince > 5) {
              if (gap > 9 && st.t - (st.annAheadT || -99) > 18) { st.annAheadT = st.annLeadT = st.t; ann('ahead-' + who(L), 1); }
              else if (gap < 1.3 && st.t - (st.annTightT || -99) > 20) { st.annTightT = st.annLeadT = st.t; ann('tight', 1); }
              else if (quiet > 15 && st.t - st.annSince > 12) { st.annLeadT = st.t; ann('still-' + who(L), 1); }
            }
          }
          st.annLead0 = L.mi; }
        if (st.t - (st.annPlT || 0) > 4) { st.annPlT = st.t; const was = st.annPl; st.annPl = {}; let best = null; sd.forEach((r, k) => { st.annPl[r.mi] = k; if (was && k > 0 && !r.fin && was[r.mi] - k >= 2 && (!best || was[r.mi] - k > best.g)) best = { r, g: was[r.mi] - k }; }); if (best && st.t - (st.annBackT || -99) > 13) { st.annBackT = st.t; ann(best.r.mi < 6 ? 'back-' + best.r.mi : 'back-x', 1); } }
        if (!st.annClose && (L.lap || 0) === st.laps - 1 && L.s > path.sFinish - 70 && sd[1] && (sd[1].lap || 0) === (L.lap || 0) && L.s - sd[1].s < 1.6) { st.annClose = true; ann('close', 2); } }
      if (me.air > 0 && !st.annJump) { st.annJump = true; ann('jump', 1, 20); }
      if (st.phase === 'done' && st.t - st.doneAt > (st.watch ? 3.4 : 2.6) && !st.shown) { st.shown = true; Game.raceOver(st); }
      // crowd noise and bouncing stands
      let near = 0;
      for (const sd of st.world.stands) {
        const lead = Math.max(...st.racers.map(r => r.s)), d = Math.abs(me.s - sd.s);
        if (!sd.cheered && lead > sd.s - 25) { sd.cheered = true; sd.hype = 1; if (d < 90) play('cheer', clamp(1 - d / 100, .2, .9)); }
        sd.hype = Math.max(0, sd.hype - dt * .25); near = Math.max(near, clamp(1 - d / 70, 0, 1));
        sd.crowd.position.y = sd.y0 + Math.abs(Math.sin(st.t * 9 + sd.i)) * .22 * (.25 + sd.hype);
      }
      loop('crowd', .12 + near * .6); loop('roll', me.go ? clamp(me.vs / 22, 0, .8) : 0); if (st.watch && st.camLead) st.world.env.follow(camera, standing(st)[0].pos); loopRate('roll', .6 + me.vs / 26);
    }
    placeRacers(st); this.cam(dt); ui.raceHud(st);
    { const me2 = st.racers.find(r => r.me); if (st.net && !st.net.host && me2.push > 0) me2.push = Math.max(0, me2.push - 1.5 * dt); { const slow = st.ctl === 'auto' && !st.watch && st.started && !me2.fin && !(me2.off > 0) && st.t > 2.5 && me2.vs < (st.slowOn ? 10 : 6.5); if (slow !== !!st.slowOn) { st.slowOn = slow; ui.hint(slow ? (TOUCH ? 'Slow! Swipe up to get going' : 'Slow! Press the up arrow to get going') : ''); $('hint').classList.toggle('pulse', slow); } }
      $('pushm').style.height = (st.watch ? 0 : clamp(me2.vs / 22, 0, 1) * 100) + '%'; $('pushw').classList.toggle('hot', me2.push > .3 || me2.boost > 0 || (st.ctl !== 'auto' && st.gas)); }
    if (st.flash > 0) { st.flash -= dt; camera.fov += ((camera.aspect < 1 ? 86 : 68) - camera.fov) * .1; } else this.fit();
    camera.updateProjectionMatrix();
  },
  useItem() { const st = this.st; if (!st || st.phase === 'grid' || st.watch) return; if (st.net && !st.net.host) { Net.pend.use = true; return; } useItem(st, st.racers.find(r => r.me)); },
  push(a) { const st = this.st; if (!st || !st.started || st.watch) return; const me = st.racers.find(r => r.me); if (me.fin) return; me.push = Math.min(4, me.push + a); if (st.ctl === 'auto' && !(st.net && !st.net.host)) me.vs = Math.max(me.vs, Math.min(PUSH_TOP, me.vs + .8 * a)); if (st.net && !st.net.host) Net.pend.push += a; if (me.vs < PUSH_TOP - 1) blip(300 + me.push * 80, .06, .12); else if (!st.fullAt || st.t - st.fullAt > 6) { st.fullAt = st.t; ui.hint('Already at full speed'); setTimeout(() => { if (Race.st === st && !st.slowOn) ui.hint(''); }, 1700); } },
  end() { loop('roll', 0); loop('crowd', 0); const s = this.scene; if (s) s.traverse(o => { if (o.geometry && o.geometry !== sphereGeo && !marbles.some(m => m === o.parent)) o.geometry.dispose(); }); this.st = null; },
};

// ---------------------------------------------------------------- the patch of dirt the marble picker sits on
const Yard = {
  build() {
    if (this.scene) return;
    const scene = this.scene = new THREE.Scene(); this.env = themeEnv(scene, 'yard');
    const dt = tex('ground-dirt', () => fallbackFlat('#8a6a44', '#5a4024'), { rep: [18, 18] });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map: dt, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  },
};

// ---------------------------------------------------------------- choosing a marble
const Pick = {
  start(i) { Yard.build(); this.scene = Yard.scene; this.i = i; this.t = 0; marbles.forEach(m => this.scene.add(m)); this.fit(); this.set(i); },
  fit() { camera.fov = 34; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); const d = camera.aspect < 1 ? 9.5 : 5.2; camera.position.set(0, 2.4, d); camera.lookAt(0, camera.aspect < 1 ? (this.hi ? -1.15 : .35) : .6, 0); },
  set(i) { const n = Game.hasCu() ? 7 : 6; this.i = (i + n) % n; marbles.forEach((m, k) => { m.visible = k === this.i; m.position.set(0, R, 0); m.scale.setScalar(1.5); m.position.y = R * 1.5; }); ui.pick(this.i); },
  show(i) { this.i = i; marbles.forEach((m, k) => { m.visible = k === i; m.position.set(0, R * 1.5, 0); m.scale.setScalar(1.5); }); },
  update(dt) { this.t += dt; const m = marbles[this.i]; m.rotation.y += dt * .7; m.rotation.x = Math.sin(this.t * .6) * .5; Yard.env.follow(camera, m.position); },
  end() { marbles.forEach(m => { m.scale.setScalar(1); m.rotation.set(0, 0, 0); }); },
};

// ---------------------------------------------------------------- flow
let mode = null;
function setMode(m) { if (mode && mode.end) mode.end(); mode = m; }
const store = { get(k, d) { try { const v = localStorage.getItem('mb.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('mb.' + k, JSON.stringify(v)); } catch (e) {} } };
export const Game = {
  me: store.get('me', 0), ctl: ['auto', 'gas', 'drag'].includes(store.get('ctl', 'auto')) ? store.get('ctl', 'auto') : 'auto', cupSet: 0, ci: store.get('course', 0), laps: store.get('laps', 2), plain: !!store.get('plain', false), watch: false,
  hasCu() { return !!store.get('cu', null); },
  design() { sndInit(); const d = cuClean(store.get('cu', null)); this.cuDraft = d; setCustom(6, d); setMode(Pick); Pick.hi = true; Pick.start(6); Pick.show(6); ui.design(d); ui.show('design'); },
  designSave() { const d = cuClean(this.cuDraft); d.n = ($('dname').value || '').trim() || 'My marble'; store.set('cu', cuClean(d)); setCustom(6, store.get('cu')); this.me = 6; store.set('me', 6); lbSend(); this.pickMarble(); },
  title() { setCustom(6, store.get('cu', null)); if (this.me === 6 && !this.hasCu()) this.me = 0; this.cupWant = false; this.cup = null; document.body.dataset.cup = '0'; setMode(Pick); Pick.start(this.me); ui.show('title'); $('bwho').textContent = !PUB && Net.who ? 'Playing as ' + Net.who + ' (change)' : ''; },
  lobby() { sndInit(); setMode(Pick); Pick.start(this.me); ui.show('lobby'); Net.openLobby(); },
  begin(watch) { sndInit(); this.cupWant = false; this.cup = null; this.watch = watch; if (!watch && !store.get('tut6', false)) { store.set('tut6', true); ui.tutorial(() => this.pickMarble(), true); } else this.pickMarble(); },
  pickMarble() { Pick.hi = false; setMode(Pick); Pick.start(this.me); $('ptitle').textContent = this.watch ? 'Pick a marble to cheer for' : 'Pick your marble'; ui.show('pick'); },
  pickCourse() { this.me = Pick.i; store.set('me', this.me); ui.courses(this); ui.show('course'); },
  go(ci) {
    this.ci = ci; store.set('course', ci); sndInit();
    const order = this.cup ? this.cup.field.slice().sort(() => Math.random() - .5) : fieldFor(this.me);
    track('race_start', { course: COURSES[ci].id, mode: this.watch ? 'watch' : this.cup ? 'cup' : 'play', laps: this.laps }); ui.loading(true); setTimeout(() => { setMode(Race); Race.start(COURSES[ci], order, this.me, this.watch, null, this.laps, this.plain); ui.loading(false); }, 60);
  },
  raceOver(st) {
    const res = standing(st), me = st.racers.find(r => r.me), place = res.indexOf(me) + 1, t = me.fin; let best = null;
    if (!st.watch && !st.net) { const key = 'best.' + st.world.course.id + (st.laps > 1 ? '.' + st.laps : '') + (st.plain ? '.p' : ''); best = store.get(key, null); if (best == null || t < best) { store.set(key, t); best = null; } }
    const got = tally(st, res, me, place, t, best == null && !st.watch && !st.net);
    if (this.cup) { res.forEach((r, k) => { this.cup.pts[r.mi] += CUP_PTS[k]; }); this.cup.i++; }
    track('race_finish', { course: st.world.course.id, mode: st.watch ? 'watch' : 'play', place });
    ui.results(res, me, place, t, best, st, got, this.cup);
  },
  again() { this.go(this.ci); },
  // a Cup: every course in it once, points for each finish, then the podium
  cupPick() { sndInit(); this.watch = false; this.cupWant = true; if (!store.get('tut6', false)) { store.set('tut6', true); ui.tutorial(() => this.pickMarble()); } else this.pickMarble(); },
  cupStart() { const c = CUPS[this.cupSet] || CUPS[0]; this.cup = { i: 0, pts: [0, 0, 0, 0, 0, 0, 0, 0], field: fieldFor(this.me), laps: this.laps, list: c.c, name: c.n }; this.go(c.c[0]); },
  cupNext() { if (this.cup.i < this.cup.list.length) this.go(this.cup.list[this.cup.i]); else { setMode(Podium); Podium.start(this.cup, this.me); } },
  records() { sndInit(); setMode(Pick); Pick.start(this.me); ui.records(); ui.show('records'); Net.lastPoll = 0; },
};
export const CUP_PTS = [10, 7, 5, 3, 2, 1];
const CUPN = FAM.cups || ['The Backyard Cup', 'The Orchard Cup'];
export const CUPS = [{ n: CUPN[0], c: [0, 1, 2] }, { n: CUPN[1], c: [3, 5, 4] }];
const cupRank = cup => cup.field.slice().sort((a, b) => cup.pts[b] - cup.pts[a] || a - b);
// six marbles for a race: the six stock ones, with any custom ones (slots 6 and 7) taking the place of stock ones nobody picked
function fieldFor(...must) { const f = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - .5); for (const m of must) if (m > 5 && !f.includes(m)) { const k = f.findIndex(x => !must.includes(x)); f[k] = m; } return f; }
export const TROPHIES = [
  ['first', 'First win', 'Win a race you played', '\u{1F947}'], ['clean', 'Clean run', 'Top three without leaving the track', '\u2728'],
  ['comeback', 'Last to first', 'Win after running sixth', '\u{1F680}'], ['protest', 'Under protest', 'Use Protest and win', '\u{1F4E3}'],
  ['whisker', 'By a whisker', 'Win a photo finish', '\u{1F4F8}'], ['hat', 'Hat trick', 'Three wins in a row', '\u{1F3A9}'],
  ['sweep', 'Every course', 'A win on each course', '\u{1F5FA}\uFE0F'], ['four', 'Four-lapper', 'Finish a four-lap race', '\u{1F501}'],
  ['feud', 'Family feud', 'Beat a family member in a live race', '\u{1F91D}'], ['cup', FAM.cupTro || 'Cup winner', FAM.cupTroHow || 'Win a Cup', '\u{1F3C6}']].filter(g => !PUB || g[0] !== 'feud');
// what a finished race earns: trophies on this phone, and (family face only) the person's line in the shared records
function tally(st, res, me, place, t, newBest) {
  if (st.watch) return [];
  const tro = store.get('tro', {}), got = [], give = id => { if (!tro[id]) { tro[id] = 1; got.push(TROPHIES.find(x => x[0] === id)); } }, cid = st.world.course.id;
  const lb = store.get('lb', { b: {}, w: 0, c: 0, r: 0 }); lb.r++;
  if (place === 1) {
    lb.w++; give('first'); const streak = store.get('streak', 0) + 1; store.set('streak', streak); if (streak >= 3) give('hat');
    const won = store.get('won', {}); won[cid] = 1; store.set('won', won); if (COURSES.every(c => won[c.id])) give('sweep');
    if (st.wasLast) give('comeback'); if (me.usedProtest) give('protest'); if (st.photo) give('whisker');
  } else store.set('streak', 0);
  if (place <= 3 && !me.offs && !me.nutHits) give('clean');
  if (st.laps === 4) give('four');
  if (st.net) { if (st.racers.some(o => o.remote && place < res.indexOf(o) + 1)) give('feud'); }
  if (newBest && !st.net) lb.b[cid + '.' + st.laps + (st.plain ? 'p' : '')] = Math.round(t * 100) / 100;
  store.set('tro', tro); lb.t = Object.keys(tro).length; store.set('lb', lb); lbSend();
  return got;
}
function lbSend() { if (Net.who && Net.code) { Net.put('mr:lb:' + Net.who, store.get('lb', null)); Net.lastPoll = 0; } }
function giveCup() { const tro = store.get('tro', {}), lb = store.get('lb', { b: {}, w: 0, c: 0, r: 0 }); lb.c = (lb.c || 0) + 1; const fresh = !tro.cup; tro.cup = 1; lb.t = Object.keys(tro).length; store.set('tro', tro); store.set('lb', lb); lbSend(); return fresh; }
// the podium: the top three on their steps, a gold cup and confetti
const Podium = {
  start(cup, me) {
    Yard.build(); const sc = this.scene = Yard.scene, g = this.grp = new THREE.Group(); sc.add(g); this.t = 0;
    const rank = cupRank(cup), H = [1.7, 1.15, .75], X = [0, -1.75, 1.75], col = [0xe8b830, 0xb9c2cc, 0xb5763a];
    marbles.forEach(m => { m.visible = false; sc.add(m); });
    H.forEach((h, k) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, h, 1.6), new THREE.MeshStandardMaterial({ color: col[k], roughness: .35, metalness: .55 })); b.position.set(X[k], h / 2, 0); b.castShadow = b.receiveShadow = true; g.add(b);
      const m = marbles[rank[k]]; m.visible = true; m.scale.setScalar(1.25); m.position.set(X[k], h + R * 1.25, 0); });
    const pts = [[0, 0], [.34, 0], [.36, .06], [.1, .1], [.07, .42], [.2, .52], [.36, .78], [.4, 1.06], [.36, 1.08], [.3, .8], [0, .62]].map(a => new THREE.Vector2(a[0], a[1]));
    const tr = this.cupM = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: .22, metalness: .95, side: THREE.DoubleSide })); tr.scale.setScalar(.8); tr.position.set(0, 0, 1.5); tr.castShadow = true; tr.material.emissive = new THREE.Color(0x5a3c00); g.add(tr);
    const N = 220, pos = new Float32Array(N * 3), cl = new Float32Array(N * 3), c = new THREE.Color(); this.vel = [];
    for (let i = 0; i < N; i++) { pos[i * 3] = rnd(-4.5, 4.5); pos[i * 3 + 1] = rnd(1, 9); pos[i * 3 + 2] = rnd(-2.5, 3); c.setHSL(Math.random(), .85, .6); cl[i * 3] = c.r; cl[i * 3 + 1] = c.g; cl[i * 3 + 2] = c.b; this.vel.push(rnd(.8, 2.2)); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    this.conf = new THREE.Points(cg, new THREE.PointsMaterial({ size: .13, vertexColors: true })); g.add(this.conf);
    camera.fov = 34; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0);
    const won = rank[0] === me && !Game.watch, fresh = won ? giveCup() : false;
    ui.podium(cup, rank, me, won, fresh); ui.show('podium'); play('fanfare', .9); play('cheer', .8); setTimeout(() => ann('cup', 4), 900);
  },
  update(dt) {
    annTick(null); this.t += dt; const a = Math.sin(this.t * .35) * .5, tall = camera.aspect < 1, d = tall ? 23 : 8; camera.position.set(Math.sin(a) * d, tall ? 3 : 3.1, Math.cos(a) * d); camera.lookAt(0, tall ? -3.9 : 1.1, 0);
    marbles.forEach(m => { if (m.visible) m.rotation.y += dt * .8; }); this.cupM.rotation.y += dt * .9;
    const p = this.conf.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - this.vel[i] * dt; if (y < 0) y = 9; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(this.t * 2 + i) * dt * .4); } p.needsUpdate = true;
    Yard.env.follow(camera, this.grp.position);
  },
  end() { this.scene.remove(this.grp); this.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); marbles.forEach(m => { m.scale.setScalar(1); m.rotation.set(0, 0, 0); }); Game.cup = null; },
};

// ---------------------------------------------------------------- a video of the race just run
// The replay (start, big moment, finish in slow motion) drawn 720 by 1280 and recorded with the game's sounds, then an end card.
const track = (n, p) => { try { if (window.track) window.track(n, p); } catch (e) {} };
const toast = t => { const e = $('toast'); if (!e) return; e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', 3600); };
function vidStart() {
  const st = Race.st; if (!st || !st.frames || st.frames.length < 40 || VID.on) return; if (!canRecord()) { toast('This browser can\u2019t make a video. Use your phone\u2019s own screen recording.'); return; }
  sndInit(); const w = standing(st)[0], L = st.laps || 1;
  VID.card = { head: MARBLES[w.mi].name + ' wins!', line: st.world.course.name + '  \u00b7  ' + L + (L > 1 ? ' laps' : ' lap') + (w.fin ? '  \u00b7  ' + fmt(w.fin) : ''), small: PUB ? 'Race your own marble. Free, no download.' : '' };
  VID.on = true; VID.end = 0; VID.out = null; document.documentElement.classList.add('vid'); resize();
  try { recStart(renderer.domElement, SFX.ctx && SFX.master ? { ctx: SFX.ctx, node: SFX.master } : null, { name: GAME, site: SITE }); } catch (e) { VID.on = false; document.documentElement.classList.remove('vid'); resize(); toast('Couldn\u2019t start the video here. Use your phone\u2019s own screen recording.'); track('video_fail'); return; }
  Race.replay();
}
async function vidEnd(cancel) {
  if (!VID.on) return; VID.on = false; VID.end = 0; const out = await recStop(); document.documentElement.classList.remove('vid'); resize(); loop('crowd', 0);
  const st = Race.st; if (st && st.replay) Race.replayEnd();
  if (cancel) return; if (!out) { toast('The video didn\u2019t come out. Use your phone\u2019s own screen recording.'); track('video_fail'); return; }
  VID.out = out; track('video_made', { secs: Math.round(out.secs) }); if (VID.url) URL.revokeObjectURL(VID.url); VID.url = URL.createObjectURL(out.blob);
  const v = $('vplay'), f = vidFile(); v.src = VID.url; v.muted = !SFX.on; let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) {}
  $('vshare').style.display = can ? '' : 'none'; $('vnote').textContent = out.ext === 'webm' ? 'This browser made a .webm file. Facebook takes it. For Instagram, make the video on a phone.' : can ? 'Share it opens your phone\u2019s own share menu. Nothing is uploaded until you pick where it goes.' : 'Save it, then post it from your photos or files.';
  $('vsheet').classList.add('on'); try { v.play(); } catch (e) {}
}
const vidName = () => GAME.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function vidFile() { const o = VID.out; return o ? new File([o.blob], vidName() + '.' + o.ext, { type: o.type }) : null; }
async function vidShare() { const f = vidFile(); if (!f) return; try { $('vplay').pause(); } catch (e) {} try { await navigator.share(Object.assign({ files: [f], title: GAME }, SITE ? { text: 'Race your own marble: https://' + SITE + '/?from=video' } : {})); track('video_share'); } catch (e) { if (e && e.name !== 'AbortError') toast('Couldn\u2019t open the share menu. Use Save it.'); } }
function vidSave() { const o = VID.out; if (!o) return; const a = document.createElement('a'); a.href = VID.url; a.download = vidName() + '.' + o.ext; document.body.appendChild(a); a.click(); a.remove(); track('video_save'); }

// ---------------------------------------------------------------- screen words and buttons
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(2); };
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const dot = (i, cls = '') => `<span class="dot ${cls}" style="--c:${MARBLES[i].ui}"></span>`;
const ui = {
  show(id) { document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id)); document.body.dataset.scr = id; },
  loading(on) { $('load').classList.toggle('on', on); },
  banner(t, ms) { const b = $('banner'); b.textContent = t; b.classList.add('on'); clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.remove('on'), ms || 1200); },
  hint(t) { const h = $('hint'); h.textContent = t; h.classList.toggle('on', !!t); },
  count(t) { const c = $('count'); if (c.textContent !== String(t)) { c.textContent = t; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } },
  design(d) {
    $('dname').value = d.n === 'My marble' ? '' : d.n; $('dkind').innerHTML = CU_KINDS.map(k => `<button class="chipb ${k[0] === d.k ? 'on' : ''}" data-k="${k[0]}">${k[1]}</button>`).join('');
    const sw = (id, cur) => $(id).innerHTML = CU_COLS.map(c => `<button class="sw ${c === cur ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join(''); sw('dcola', d.a); sw('dcolb', d.b);
  },
  pick(i) { $('pname').textContent = MARBLES[i].name; $('pkind').textContent = MARBLES[i].custom ? 'Your own design' : MARBLES[i].kind === 'cat' ? "Clear glass cat's eye" : i === 3 ? 'Banded agate' : i === 4 ? 'Old-time glass swirl' : 'Goldstone sparkle'; $('bdesign').textContent = Game.hasCu() ? 'Change my design' : 'Design your own'; $('pdots').innerHTML = MARBLES.slice(0, Game.hasCu() ? 7 : 6).map((m, k) => dot(k, k === i ? 'sel' : '')).join(''); },
  ctl(el) { const C = [['auto', 'Easy', 'Your marble rolls by itself. You steer; swipe up after a stop.'], ['gas', 'Pedal', 'Hold the green GO button to go fast. Arrows steer.'], ['drag', 'Finger', 'Thumb on the circle at the bottom: slide left and right to steer. Top half goes, the middle line holds your speed, bottom half slows.']]; $(el).innerHTML = '<span>Controls</span>' + C.map(c => `<button class="chipb ${c[0] === Game.ctl ? 'on' : ''}" data-ctl="${c[0]}">${c[1]}</button>`).join('') + `<p>${C.find(c => c[0] === Game.ctl)[2]}</p>`; },
  style(el) { const p = Game.plain; $(el).innerHTML = '<span>Race</span>' + [[0, 'The works'], [1, 'Just racing']].map(c => `<button class="chipb ${!!c[0] === p ? 'on' : ''}" data-plain="${c[0]}">${c[1]}</button>`).join('') + `<p>${p ? 'A clean track. No items, puddles, jumps or tractors.' : 'Items, puddles, jumps, tractors and the rest.'}</p>`; },
  laps(el, n) { $(el).innerHTML = '<span>Laps</span>' + [1, 2, 4].map(k => `<button class="chipb ${k === n ? 'on' : ''}" data-laps="${k}">${k}</button>`).join(''); },
  courses(g) {
    const cupL = Game.cupWant ? (CUPS[Game.cupSet] || CUPS[0]).c : null; $('ctitle').textContent = Game.cupWant ? CUPS[Game.cupSet].n : 'Pick your course'; $('cupsel').style.display = Game.cupWant ? '' : 'none'; $('cupsel').innerHTML = CUPS.map((c, k) => `<button class="chipb ${k === Game.cupSet ? 'on' : ''}" data-cup="${k}">${c.n.replace('The ', '')}</button>`).join(''); $('cupnote').style.display = Game.cupWant ? '' : 'none'; document.body.dataset.cuppick = Game.cupWant ? '1' : '0';
    this.ctl('cctl'); this.style('cstyle'); this.laps('claps', Game.laps); const bk = c => 'best.' + c.id + (Game.laps > 1 ? '.' + Game.laps : '') + (Game.plain ? '.p' : '');
    $('clist').innerHTML = (cupL || COURSES.map((c, i) => i)).map(i => [COURSES[i], i]).map(([c, i]) => `<button class="ccard" data-c="${i}" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.78)),url(img/thumb-${c.id}.webp)"><b>${c.name}</b><i>${c.level}</i><span>${c.blurb}</span>${store.get(bk(c), null) != null ? `<em>Your best ${fmt(store.get(bk(c)))}</em>` : ''}</button>`).join('');
  },
  feed(t) { const f = $('feed'); f.textContent = t; f.classList.toggle('on', !!t); clearTimeout(this.ft); if (t) this.ft = setTimeout(() => f.classList.remove('on'), 2600); },
  item(it) { const b = $('bitem'); b.classList.toggle('has', !!it); b.style.backgroundImage = it ? `url(img/i-${ITEMS[it][0]}.webp)` : ''; $('bitemt').textContent = it ? ITEMS[it][2] : 'Item'; $('biteme').textContent = it ? ITEMS[it][1] : ''; },
  invite(who, course, yes) { const el = $('invite'); if (!who) { el.classList.remove('on'); return; } $('invt').textContent = who + ' wants to race you' + (course ? ' on ' + course : '') + '!'; el.classList.add('on'); $('invy').onclick = () => { el.classList.remove('on'); sndInit(); yes(); }; $('invn').onclick = () => el.classList.remove('on'); clearTimeout(this.it); this.it = setTimeout(() => el.classList.remove('on'), 170000); },
  podium(cup, rank, me, won, fresh) {
    $('pohead').textContent = (won ? 'You win ' : MARBLES[rank[0]].name + ' wins ') + cup.name.replace('The', 'the') + '!';
    $('polist').innerHTML = rank.map((mi, k) => `<li class="${mi === me ? 'me' : ''}">${dot(mi)}<b>${ord(k + 1)}</b> ${MARBLES[mi].name}${mi === me ? ' <u>you</u>' : ''}<span>${cup.pts[mi]} pts</span></li>`).join('');
    $('potro').innerHTML = fresh ? `<div class="newtro"><i>\u{1F3C6}</i><span><b>New trophy: ${TROPHIES[TROPHIES.length - 1][1]}</b>${TROPHIES[TROPHIES.length - 1][2]}</span></div>` : '';
  },
  records() {
    const all = {}; for (const k in Net.map) if (k.startsWith('mr:lb:') && Net.map[k][0]) all[k.slice(6)] = Net.map[k][0];
    const mine = store.get('lb', null), meN = PUB ? 'You' : Net.who; if (mine && meN) all[meN] = mine;
    const names = Object.keys(all), L = Game.laps; this.laps('reclaps', L);
    $('rectimes').innerHTML = COURSES.map(c => { const rows = names.map(n => [n, all[n].b && all[n].b[c.id + '.' + L]]).filter(x => x[1] > 0).sort((a, b) => a[1] - b[1]).slice(0, 3);
      return `<div class="recc"><b>${c.name}</b>${rows.length ? rows.map((x, k) => `<span class="${x[0] === meN ? 'me' : ''}">${k + 1}. ${esc(x[0])} <i>${fmt(x[1])}</i></span>`).join('') : '<span class="none">No time yet. Be the first.</span>'}</div>`; }).join('');
    const tab = names.map(n => [n, all[n].w | 0, all[n].c | 0, all[n].r | 0, all[n].t | 0]).sort((a, b) => b[2] - a[2] || b[1] - a[1] || b[3] - a[3]);
    $('recwins').innerHTML = tab.length ? '<div class="recrow hd"><span>Name</span><i>Cups</i><i>Wins</i><i>Races</i><i>Trophies</i></div>' + tab.map(x => `<div class="recrow ${x[0] === meN ? 'me' : ''}"><span>${esc(x[0])}</span><i>${x[2]}</i><i>${x[1]}</i><i>${x[3]}</i><i>${x[4]}</i></div>`).join('') : (Net.down ? '<p class="lnote">Can\u2019t reach the family list right now. These are this phone\u2019s own records.</p>' : '<p class="lnote">' + (PUB ? 'Play a race and your wins show up here.' : 'Nobody has raced yet. Play a race and your name goes up here.') + '</p>');
    const tro = store.get('tro', {}); $('rectro').innerHTML = TROPHIES.map(g => `<div class="tro ${tro[g[0]] ? 'got' : ''}"><i>${g[3]}</i><b>${g[1]}</b><span>${g[2]}</span></div>`).join('');
  },
  cam(lead) { $('bcam').textContent = lead ? 'Following the leader (tap for my marble)' : 'Following my marble (tap for the leader)'; },
  tutorial(done, short) {
    let T = [['The start', 'All six marbles line up side by side. The gate lifts and they roll.', 'gate', ''],
      ['Steering', 'Hold \u25C0 or \u25B6 to move across the track. On a computer: the left and right arrow keys.', 'steer', ''],
      ['Speed', 'Easy: your marble rolls by itself; swipe up (or the up arrow) for a kick after a stop. Pedal: hold GO. Finger: keep a thumb on the circle at the bottom of the screen. Slide left and right to steer; the top half goes, the middle line holds your speed, the bottom half slows. Pick one on the course screen. The Speed bar on the right shows how fast you are going.', '', 'SWIPE'],
      ['Brake', 'Too fast into a banked turn and you fly off the track. You restart where you left it, but slower. Hold BRAKE before the tight ones. On a computer: the down arrow.', '', 'BRAKE'],
      ['Cherry lugs', 'Roll through a lug to pick something up, then tap the gold button to use it (on a computer: the space bar). Cherries: speed. Almond: knocks the marble ahead. The further back you are, the better the pick.', '', 'lug almond'],
      ['The good stuff', "Husky Treat: a husky drags you up the field. Protest: the leader is held up" + (FAM.protestHow || '') + ". " + (FAM.ghostHow || "The chef's ghost") + ": glide through everything.", '', 'husky protest ghost'],
      ['Watch out for', 'Irrigation puddles slow you down. Yellow arrows and tucking in behind another marble speed you up.', 'boost', ''],
      ['Rather just watch?', 'Choose Watch a race on the front screen, pick a marble to cheer for, and sit back.', 'watch', '']];
    if (short) T = [T[1], T[3], T[4]];
    let k = 0; const el = $('tut'), draw = () => { $('tutn').textContent = (k + 1) + ' of ' + T.length; $('tuth').textContent = T[k][0]; $('tutp').textContent = T[k][1]; $('tutpic').className = T[k][2] ? 'tp-' + T[k][2] : 'tp-emoji'; $('tutpic').innerHTML = T[k][3] === 'BRAKE' ? '<b>BRAKE</b>' : T[k][3] === 'SWIPE' ? '<span>\u261D\uFE0F \u2B06\uFE0F</span>' : T[k][3] ? T[k][3].split(' ').map(n => `<img src="img/i-${n}.webp" alt="">`).join('') : ''; $('tutnext').textContent = k === T.length - 1 ? 'Got it' : 'Next'; };
    const close = () => { el.classList.remove('on'); $('tutnext').onclick = $('tutskip').onclick = null; if (done) done(); };
    $('tutnext').onclick = () => { if (++k >= T.length) close(); else draw(); }; $('tutskip').onclick = close; draw(); el.classList.add('on'); $('tutnext').focus();
  },
  raceHud(st, force) {
    this.hc = (this.hc || 0) + 1; if (!force && this.hc % 6) return;
    const res = standing(st), me = st.racers.find(r => r.me), place = res.indexOf(me) + 1, path = st.world.path;
    if (st.t > 8 && place === 6 && !me.fin) st.wasLast = true;
    $('hpos').innerHTML = `${place}<small>${ord(place).slice(-2)}</small>`; $('htime').textContent = fmt(st.clock); { const hl = $('hlap'); hl.style.display = st.laps > 1 ? '' : 'none'; if (st.laps > 1) hl.textContent = 'Lap ' + Math.min(st.laps, (me.lap || 0) + 1) + ' of ' + st.laps; }
    $('hbar').innerHTML = st.racers.map(r => `<span class="dot ${r.me ? 'sel' : ''}" style="--c:${MARBLES[r.mi].ui};left:${clamp(((r.lap || 0) * (path.sFinish - path.sLap) + r.s - path.sStart) / ((path.sFinish - path.sStart) * st.laps), 0, 1) * 100}%"></span>`).join('');
  },
  results(res, me, place, t, best, st, got, cup) {
    const nm = MARBLES[me.mi].name;
    $('rhead').textContent = st.watch ? (place === 1 ? nm + ' wins!' : `${nm} came ${ord(place)}`) : place === 1 ? 'You win!' : place <= 3 ? `${ord(place)} place!` : `${ord(place)} place`;
    $('rtime').textContent = st.watch ? `Time ${fmt(t)}` : `Your time ${fmt(t)}` + (best == null ? '  ·  New best!' : `  ·  Best ${fmt(best)}`);
    $('ragain').textContent = st.net ? 'Back to challenges' : st.watch ? 'Watch another' : 'Race again'; document.body.dataset.net = st.net ? '1' : '0';
    if (st.net) { const hum = res.filter(r => r.me || r.remote), hp = hum.indexOf(me) + 1; if (hum.length === 2) { const o = hum.find(r => !r.me); $('rhead').textContent = hp === 1 ? 'You beat ' + o.who + '!' : o.who + ' beat you'; } else if (hum.length > 2) $('rhead').textContent = hp === 1 ? 'You beat the family!' : ord(hp) + ' of the ' + hum.length + ' of you'; } $('rnote').textContent = (st.flies ? st.flies + (st.flies === 1 ? ' marble flew off. ' : ' marbles flew off. ') : '') + (FAM.under || 'All results under protest.');
    $('rlist').innerHTML = res.map((r, k) => `<li class="${r.me ? 'me' : ''}">${dot(r.mi)}<b>${ord(k + 1)}</b> ${MARBLES[r.mi].name}${r.me ? (st.watch ? ' <u>yours</u>' : ' <u>you</u>') : r.remote ? ` <u>${esc(r.who)}</u>` : ''}<span>${cup ? '<i class="cpts">+' + CUP_PTS[k] + '</i> ' : ''}${r.fin ? fmt(r.fin) : '<small>still rolling</small>'}</span></li>`).join('');
    document.body.dataset.cup = cup ? '1' : '0';
    if (cup) { const last = cup.i >= cup.list.length; $('ragain').textContent = last ? 'To the podium' : 'Next: ' + COURSES[cup.list[cup.i]].name; $('rcup').innerHTML = `<h3>${cup.name.replace('The ', '')} after race ${cup.i} of ${cup.list.length}</h3>` + cupRank(cup).map((mi, k) => `<span class="${mi === me.mi ? 'me' : ''}">${k + 1}. ${dot(mi)}${MARBLES[mi].name} <b>${cup.pts[mi]}</b></span>`).join(''); } else $('rcup').innerHTML = '';
    $('rphoto').innerHTML = st.photo ? `<img src="${st.photo}" alt="The finish line"><b>Photo finish!</b>` : '';
    $('rreplay').style.display = st.frames && st.frames.length > 40 ? '' : 'none'; $('rvideo').style.display = st.frames && st.frames.length > 40 && canRecord() ? '' : 'none';
    $('rtro').innerHTML = (got || []).map(g => `<div class="newtro"><i>${g[3]}</i><span><b>New trophy: ${g[1]}</b>${g[2]}</span></div>`).join('');
    this.show('results');
  },
};
const on = (id, fn) => $(id).addEventListener('click', e => { sndInit(); fn(e); });
on('bplay', () => Game.begin(false)); on('bwatch', () => Game.begin(true)); on('bhow', () => ui.tutorial()); on('bcam', () => { const st = Race.st; if (st) { st.camLead = !st.camLead; ui.cam(st.camLead); } }); on('pprev', () => Pick.set(Pick.i - 1)); on('pnext', () => Pick.set(Pick.i + 1)); on('pok', () => Game.pickCourse());
on('cback', () => Game.pickMarble()); on('ragain', () => { if (Net.link) { Net.hangup(); Game.lobby(); } else if (document.body.dataset.net === '1') Game.lobby(); else if (Game.cup) Game.cupNext(); else Game.again(); }); on('bchal', () => Game.lobby()); on('lback', () => { Net.hangup(); Game.title(); }); on('lstart', () => Net.start()); on('bwho', () => { try { localStorage.removeItem('mb.who'); } catch (e) {} location.reload(); }); on('rcourse', () => { setMode(Pick); Pick.start(Game.me); Game.pickCourse(); });
on('rmarble', () => Game.pickMarble());
$('clist').addEventListener('click', e => { const b = e.target.closest('.ccard'); if (b && !Game.cupWant) Game.go(+b.dataset.c); });
on('bdesign', () => Game.design()); on('dsave', () => Game.designSave()); on('dback', () => { setCustom(6, store.get('cu', null)); Game.pickMarble(); });
$('design').addEventListener('click', e => { const k = e.target.closest('button[data-k]'), c = e.target.closest('button[data-c]'); if (!k && !c) return; const d = Game.cuDraft; d.n = $('dname').value || d.n; if (k) d.k = k.dataset.k; else if (c.parentNode.id === 'dcola') d.a = c.dataset.c; else d.b = c.dataset.c; setCustom(6, d); Pick.show(6); ui.design(d); });
on('rreplay', () => Race.replay()); on('rvideo', () => vidStart()); on('vidstop', () => vidEnd(true)); on('vshare', () => vidShare()); on('vsave', () => vidSave()); on('rpskip', () => Race.replayEnd());
document.querySelectorAll('.bann').forEach(b => { const set = () => document.querySelectorAll('.bann').forEach(x => x.textContent = ANN.on ? 'Announcers on' : 'Announcers off'); set(); b.addEventListener('click', () => { sndInit(); annToggle(); set(); }); });
on('bcup', () => Game.cupPick()); $('cupsel').addEventListener('click', e => { const b = e.target.closest('button[data-cup]'); if (b) { Game.cupSet = +b.dataset.cup; ui.courses(); } }); on('cupgo', () => Game.cupStart()); on('brec', () => Game.records()); on('poagain', () => { Game.title(); Game.cupPick(); });
$('pdots').addEventListener('click', e => { const k = [...$('pdots').children].indexOf(e.target); if (k >= 0) Pick.set(k); });
document.querySelectorAll('.bsnd').forEach(b => { const set = () => b.textContent = SFX.on ? 'Sound on' : 'Sound off'; set(); b.addEventListener('click', () => { sndInit(); sndToggle(); document.querySelectorAll('.bsnd').forEach(x => x.textContent = SFX.on ? 'Sound on' : 'Sound off'); }); });
document.querySelectorAll('.bhome').forEach(b => b.addEventListener('click', () => { if (Game.cup && document.body.dataset.scr === 'results') ask('Leave the Cup? Your points are lost.', 'Leave', 'Stay', leave); else leave(); }));
const leave = () => { Net.hangup(); Game.title(); };
function ask(text, yes, no, fn) { $('askt').textContent = text; $('asky').textContent = yes; $('askn').textContent = no; $('ask').classList.add('on'); $('asky').onclick = () => { $('ask').classList.remove('on'); fn(); }; $('askn').onclick = () => $('ask').classList.remove('on'); $('askn').focus(); }
document.querySelectorAll('.bquit').forEach(b => b.addEventListener('click', () => { const st = Race.st; if (st && st.phase !== 'done' && !st.replay) ask(Game.cup ? 'Leave the Cup? Your points are lost.' : st.watch ? 'Stop watching this race?' : 'Quit this race?', 'Quit', Game.cup ? 'Keep going' : st.watch ? 'Keep watching' : 'Keep racing', leave); else leave(); }));
// Back on a phone or browser, and Escape on a keyboard, go to the front screen instead of leaving the game
try { history.replaceState({ mb: 0 }, ''); history.pushState({ mb: 1 }, ''); } catch (e) {}
function goBack() { if (VID.on) { vidEnd(true); return; } const sh = document.querySelector('.sheet.on'); if (sh) { sh.classList.remove('on'); return; } if ($('ask').classList.contains('on')) { $('ask').classList.remove('on'); return; } if ($('tut').classList.contains('on')) { $('tutskip').click(); return; } const sc = document.body.dataset.scr; if (sc === 'title' || document.documentElement.classList.contains('locked')) return; if (sc === 'replay') { Race.replayEnd(); return; } if (sc === 'hud') { document.querySelector('.bquit').click(); return; } if (sc === 'design') { $('dback').click(); return; } if (sc === 'results' && Game.cup) { ask('Leave the Cup? Your points are lost.', 'Leave', 'Stay', leave); return; } leave(); }
addEventListener('popstate', () => { try { history.pushState({ mb: 1 }, ''); } catch (e) {} goBack(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); goBack(); } });

// pointer and keys
let swipeX = null, dragId = null, dragY = 0, dragLow = 0; const xToU = x => { const st = Race.st; if (!st) return 0; const me = st.racers.find(r => r.me), pa = st.world.path; surfPos(pa, me.s, -2.6, R, _p); const a = _p.clone().project(camera).x; surfPos(pa, me.s, 2.6, R, _p); const b = _p.clone().project(camera).x, nx = x / innerWidth * 2 - 1; return Math.abs(b - a) < .02 ? 0 : clamp(-2.6 + (nx - a) / (b - a) * 5.2, -4.1, 4.1); }; const held = { l: false, r: false }, strokes = {};
const keys = {};
// Finger: a circle appears centred on the thumb. Thumb above its middle: go. Level with it: hold speed. Below: slow, harder the further down.
const JOY = document.getElementById('joy');
const JOY_R = 90, joyY = () => innerHeight - 128;        // the circle is fixed near the bottom of the screen, so the thumb stays out of the view of the marbles
let joyX = null;
const joyDraw = z => { if (!JOY) return; JOY.style.left = (joyX == null ? innerWidth / 2 : joyX) + 'px'; JOY.style.top = joyY() + 'px'; JOY.dataset.z = z; };
const dragSet = (st, x, y) => {
  const d = y - joyY();                                      // from the circle's middle, down is positive
  st.gas = d < -12; st.neu = d >= -12 && d <= 12; st.brk = d > 12 ? clamp((d - 12) / 50, .2, 1) : 0; st.brake = false;
  joyX = x; joyDraw(st.gas ? 'go' : st.neu ? 'hold' : 'slow');
};
const dragEnd = st => { if (st) { st.gas = false; st.brake = false; st.brk = 0; st.neu = false; st.tgt = null; } joyDraw('idle'); };
setInterval(() => { if (!JOY) return; const st = Race.st, on = mode === Race && st && !st.watch && st.ctl === 'drag' && st.phase !== 'done'; JOY.style.display = on ? 'block' : 'none'; if (on && dragId == null) joyDraw('idle'); if (!on) joyX = null; }, 300);
const setSteer = () => { const st = Race.st; if (st && !st.watch) st.steer = ((held.r || keys.ArrowRight || keys.d) ? 1 : 0) - ((held.l || keys.ArrowLeft || keys.a) ? 1 : 0); };
canvas.addEventListener('pointerdown', e => {
  sndInit(); Net.lastTouch = Date.now(); canvas.setPointerCapture(e.pointerId);
  if (mode === Race && Race.st && Race.st.ctl === 'drag' && !Race.st.watch) { dragId = e.pointerId; dragY = e.clientY; Race.st.tgt = xToU(e.clientX); dragSet(Race.st, e.clientX, e.clientY); }
  else if (mode === Race && Race.st) strokes[e.pointerId] = { y: e.clientY, t: performance.now() };
  else if (mode === Pick && document.body.dataset.scr === 'pick') swipeX = e.clientX;
});
// an upward stroke is a push: it counts as the finger moves, so a long fast swipe gives several
canvas.addEventListener('pointermove', e => {
  if (dragId === e.pointerId && mode === Race && Race.st) { const st = Race.st; st.tgt = xToU(e.clientX);   // pulling the finger back down the screen slows the marble; pushing it up again lets it go
    dragSet(st, e.clientX, e.clientY);
    return; }
  const k = strokes[e.pointerId]; if (!k || mode !== Race) return; const dy = k.y - e.clientY, ms = performance.now() - k.t;
  if (dy > 70) { Race.push(clamp(.45 + dy / Math.max(40, ms) * .45, .5, 1.7)); k.y = e.clientY; k.t = performance.now(); } else if (dy < -10) { k.y = e.clientY; k.t = performance.now(); }
});
const pup = e => {
  if (dragId === e.pointerId) { dragId = null; dragEnd(Race.st); }
  const k = strokes[e.pointerId]; if (k && mode === Race) { const dy = k.y - e.clientY, ms = performance.now() - k.t; if (dy > 24) Race.push(clamp(.3 + dy / Math.max(40, ms) * .45, .35, 1.7)); }
  delete strokes[e.pointerId];
  if (mode === Pick && swipeX != null) { const dx = e.clientX - swipeX; if (Math.abs(dx) > 40) Pick.set(Pick.i + (dx < 0 ? 1 : -1)); swipeX = null; }
};
canvas.addEventListener('pointerup', pup); canvas.addEventListener('pointercancel', pup);
const hold = (id, on, off) => { const el = $(id); el.addEventListener('pointerdown', e => { e.preventDefault(); sndInit(); try { el.setPointerCapture(e.pointerId); } catch (err) {} el.classList.add('dn'); on(); }); const up = () => { el.classList.remove('dn'); off(); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault()); };
hold('bl', () => { held.l = true; setSteer(); }, () => { held.l = false; setSteer(); }); hold('br', () => { held.r = true; setSteer(); }, () => { held.r = false; setSteer(); });
hold('bbrake', () => { if (Race.st) Race.st.brake = true; }, () => { if (Race.st) Race.st.brake = false; }); hold('bitem', () => Race.useItem(), () => {}); hold('bgo', () => { if (Race.st) Race.st.gas = true; }, () => { if (Race.st) Race.st.gas = false; });
window.addEventListener('keydown', e => {
  keys[e.key] = true; if (mode === Race && Race.st) { setSteer(); if (e.key === 'ArrowDown' || e.key === 's') Race.st.brake = true; if (e.key === ' ' && !e.repeat) Race.useItem(); if (e.key === 'ArrowUp' || e.key === 'w') { if (Race.st.ctl === 'auto') { if (!e.repeat) Race.push(1); } else Race.st.gas = true; } if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); }
  if (mode === Pick && document.body.dataset.scr === 'pick') { if (e.key === 'ArrowLeft') Pick.set(Pick.i - 1); if (e.key === 'ArrowRight') Pick.set(Pick.i + 1); }
});
window.addEventListener('keyup', e => { keys[e.key] = false; if (mode === Race && Race.st) { setSteer(); if (e.key === 'ArrowDown' || e.key === 's') Race.st.brake = false; if ((e.key === 'ArrowUp' || e.key === 'w') && Race.st.ctl !== 'auto') Race.st.gas = false; } });

// ---------------------------------------------------------------- finding each other and racing live, phone to phone
// Family face only: who is here and who is calling whom is kept in the family's store under names starting "mr:". The public face has no store at all.
// The race itself goes straight between the two phones; the caller's phone runs it and the other one follows.
const API = PUB ? '' : (window.__mbApi || FAM.api || '');
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const lsGet = k => { try { return localStorage.getItem('mb.' + k) || ''; } catch (e) { return ''; } };
const ITEM_IDS = [null, 'cherry', 'almond', 'walnut', 'husky', 'protest', 'ghost'];
const r2 = x => Math.round(x * 100) / 100;
const Net = {
  map: {}, since: 0, who: PUB ? '' : lsGet('who'), code: PUB ? '' : lsGet('code'), dev: lsGet('dev'), seen: {}, calls: {}, link: null, busy: false, q: [], ci: 0, lastTouch: Date.now(), lastPoll: 0, lastBeat: 0, pend: { push: 0, use: false }, lastSend: 0,
  val(k) { const e = this.map[k]; return e ? e[0] : null; },
  put(k, v) { this.map[k] = [v, Date.now(), 0]; this.q.push([k, v, 0]); },
  async sync() {
    if (PUB || !API || !this.code || !this.who || this.busy) return; this.busy = true; const ch = this.q; this.q = [];
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v: 2, code: this.code, dev: this.dev, who: '', since: this.since, ch }) });
      if (r.ok) { const o = await r.json(); for (const k in (o.ents || {})) if (k.startsWith('mr:')) this.map[k] = o.ents[k]; if (o.a) this.since = o.a; this.down = false; this.onData(); } else { this.q = ch.concat(this.q); this.down = true; this.draw(); }
    } catch (e) { this.q = ch.concat(this.q); this.down = true; this.draw(); }
    this.busy = false;
  },
  here(p) { const v = this.val('mr:on:' + p); return !!v && Math.abs(Date.now() / 60000 - v.t) < 2.6; },
  known() { return Object.keys(this.map).filter(k => k.startsWith('mr:in:') && this.map[k][0]).map(k => k.slice(6)).filter(p => p !== this.who).sort(); },
  publish(base, kind, sdp, extra) { const id = Math.random().toString(36).slice(2, 10), n = Math.ceil(sdp.length / 900); for (let i = 0; i < n; i++) this.put(base + ':' + kind + i, { s: sdp.slice(i * 900, i * 900 + 900), id }); this.put(base + ':' + kind, Object.assign({ n, id, c: Date.now() }, extra || {})); return id; },
  read(base, kind) {
    const h = this.val(base + ':' + kind); if (!h || typeof h !== 'object' || !(h.n > 0 && h.n < 12) || Math.abs(Date.now() - (+h.c || 0)) > 200000) return null;
    let sdp = ''; for (let i = 0; i < h.n; i++) { const pc = this.val(base + ':' + kind + i); if (!pc || pc.id !== h.id || typeof pc.s !== 'string') return null; sdp += pc.s; }
    return Object.assign({}, h, { sdp });
  },
  wipe(base, kind) { const h = this.val(base + ':' + kind); if (!h) return; for (let i = 0; i < (h.n || 0) && i < 12; i++) this.put(base + ':' + kind + i, null); this.put(base + ':' + kind, null); },
  iceDone(pc) { return new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); }); },
  openLobby() { this.lastTouch = Date.now(); this.beat(true); this.draw(); this.sync(); },
  beat(force) { if (!this.who) return; const now = Date.now(); if (!force && (now - this.lastBeat < 60000 || now - this.lastTouch > 600000)) return; this.lastBeat = now; this.put('mr:on:' + this.who, { t: Math.floor(now / 60000) }); if (!this.val('mr:in:' + this.who)) this.put('mr:in:' + this.who, { c: 1 }); },
  draw() {
    if (document.body.dataset.scr !== 'lobby') return;
    ui.laps('llaps', Game.laps); ui.ctl('lctl'); ui.style('lstyle');
    $('lcourse').innerHTML = COURSES.map((c, i) => `<button class="chipb ${i === this.ci ? 'on' : ''}" data-ci="${i}">${c.name}</button>`).join('');
    const ks = this.known().sort((a, b) => (this.here(b) ? 1 : 0) - (this.here(a) ? 1 : 0) || (a < b ? -1 : 1)), rtc = !!window.RTCPeerConnection, room = this.link && this.link.host ? this.link.links : [], inRoom = p => room.some(l => l.who === p && l.mi != null), waiting = this.link && !this.link.host;
    $('llist').innerHTML = !rtc ? '<p class="lnote">This device can\u2019t connect to another one for a live race.</p>' : waiting ? `<p class="lnote" style="padding:14px 0">Connected. Waiting for ${esc(this.link.who)} to start the race\u2026</p>` : ks.length ? ks.map(p => { const calling = !!this.calls[p], inn = inRoom(p); return `<div class="lrow"><span class="ldot ${this.here(p) ? 'on' : ''}"></span><b>${esc(p)}</b><small>${inn ? 'in the race' : this.here(p) ? 'here now' : 'not in the game right now'}</small>${inn ? '<span class="lin">\u2713 In</span>' : `<button class="btn ${calling || !this.here(p) ? 'ghost' : ''}" data-p="${esc(p)}">${calling ? 'Calling\u2026 cancel' : !this.here(p) ? 'Try anyway' : room.length ? 'Add' : 'Challenge'}</button>`}</div>`; }).join('') : (this.down ? '<p class="lnote">Can\u2019t reach the family list. Check your connection; it tries again by itself.</p>' : '<p class="lnote">Nobody else has opened the game and typed the code yet. Once they do, they show up here.</p>');
    const nIn = room.filter(l => l.mi != null).length; $('lstart').style.display = nIn ? '' : 'none'; $('lstart').textContent = 'Start the race (' + (nIn + 1) + ' of you)'; $('lnote2').textContent = nIn ? 'Add more people, or start. Up to six of you.' : 'Pick the course, then tap a name. You all race live, each on your own screen.';
  },
  onData() {
    this.draw(); if (mode === Race) return;
    // answers to my calls
    for (const w in this.calls) { const c = this.calls[w]; if (c.answered) continue; const a = this.read(c.base, 'a'); if (a && a.re === c.oid) { c.answered = true; c.pc.setRemoteDescription({ type: 'answer', sdp: a.sdp }).catch(() => this.cancel(w, 'Could not connect. Try again.')); } }
    // someone calling me
    if (this.link || Object.keys(this.calls).length || !window.RTCPeerConnection) return;
    for (const k in this.map) { const m = /^mr:(.+)\|(.+):o$/.exec(k); if (!m || m[2] !== this.who) continue; const o = this.read('mr:' + m[1] + '|' + m[2], 'o'); if (!o || this.seen[o.id]) continue; this.seen[o.id] = 1; ui.invite(m[1], COURSES[o.ci | 0] ? COURSES[o.ci | 0].name : '', () => this.join(m[1])); play('cheer', .4, 1.5); break; }
  },
  call(who) {
    if (this.calls[who]) return this.cancel(who); if (this.link && !this.link.host) return; if ((this.link ? this.link.links.length : 0) + Object.keys(this.calls).length >= 5) { ui.banner('Six is the most that can race.', 2200); return; }
    const base = 'mr:' + this.who + '|' + who, pc = new RTCPeerConnection(ICE), c = this.calls[who] = { who, base, pc, t: Date.now(), ci: this.ci };
    this.wire(pc.createDataChannel('mr'), pc, true, who, this.ci); this.draw();
    pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => this.iceDone(pc)).then(() => { if (this.calls[who] !== c) return; c.oid = this.publish(base, 'o', pc.localDescription.sdp, { ci: this.ci }); this.sync(); }).catch(() => this.cancel(who, 'Could not start the call.'));
  },
  cancel(who, msg) { const c = this.calls[who]; if (!c) return; delete this.calls[who]; try { c.pc.close(); } catch (e) {} this.wipe(c.base, 'o'); this.sync(); this.draw(); if (msg) ui.banner(msg, 2200); },
  join(who) {
    const base = 'mr:' + who + '|' + this.who, o = this.read(base, 'o'); if (!o) { ui.banner('That invitation has gone. Ask ' + who + ' to call again.', 2400); return; }
    const pc = new RTCPeerConnection(ICE); this.joining = { pc, who }; pc.ondatachannel = e => this.wire(e.channel, pc, false, who, o.ci | 0);
    ui.banner('Connecting to ' + who + '\u2026', 4000);
    pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }).then(() => pc.createAnswer()).then(a => pc.setLocalDescription(a)).then(() => this.iceDone(pc)).then(() => { this.publish(base, 'a', pc.localDescription.sdp, { re: o.id }); this.sync(); }).catch(() => ui.banner('Could not connect. Try again.', 2400));
  },
  // the caller's phone keeps one line to each person who joined (this.link.links); a joiner's phone keeps one line, to the caller
  wire(dc, pc, host, who, ci) {
    const ln = { dc, pc, who, mi: null, cu: null, rx: 0 };
    dc.onopen = () => {
      if (host) { const c = this.calls[who]; delete this.calls[who]; if (c) this.wipe(c.base, 'o'); if (!this.link || !this.link.host) this.link = { host: true, links: [], ci }; this.link.links.push(ln); }
      else { this.link = { host: false, dc, pc, who, ci }; this.joining = null; this.wipe('mr:' + who + '|' + this.who, 'a'); this.send({ t: 'hi', mi: Game.me, cu: Game.me === 6 ? store.get('cu', null) : null }); if (mode !== Race) { Game.lobby(); ui.banner('Connected to ' + who, 1800); } }
      this.sync(); this.draw();
    };
    dc.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } this.got(m, ln); };
    dc.onclose = () => { if (this.link && (this.link.dc === dc || (this.link.host && this.link.links.includes(ln)))) this.lost(ln); };
  },
  send(m, only) { const L = this.link; if (!L) return; const tx = JSON.stringify(m); for (const l of (L.host ? (only ? [only] : L.links) : [L])) if (l.dc.readyState === 'open') { try { l.dc.send(tx); } catch (e) {} } },
  hangup() { const L = this.link; this.link = null; if (L) for (const l of (L.host ? L.links : [L])) { try { l.dc.onclose = null; l.dc.close(); l.pc.close(); } catch (e) {} } for (const w of Object.keys(this.calls)) this.cancel(w); },
  lost(ln) {
    const L = this.link, st = Race.st; if (!L) return;
    if (L.host) { L.links = L.links.filter(l => l !== ln); if (mode === Race && st && st.net) { const r = st.racers.find(x => x.mi === ln.mi); if (r) r.remote = false; ui.feed(ln.who + ' dropped out'); } if (!L.links.length) { this.link = null; if (st && st.net) st.net = null; } this.draw(); }
    else { this.link = null; if (mode === Race && st && st.net) { if (!st.shown) { ui.banner('Lost the connection to ' + L.who, 2600); Game.title(); } } else { ui.banner(L.who + ' left.', 2200); this.draw(); } }
  },
  // the caller starts the race: everyone's marble, everyone's design, one starting order
  start() {
    const L = this.link; if (!L || !L.host) return; const ready = L.links.filter(l => l.mi != null).slice(0, 5); if (!ready.length) return;
    const mine = Game.me, taken = [mine], names = {}, cus = {}; if (mine === 6) cus[6] = store.get('cu', null);
    ready.forEach((l, k) => { let m = l.mi; if (m === 6 && l.cu) { m = 7 + k; cus[m] = l.cu; setCustom(m, l.cu); } else { m = ((m % 6) + 6) % 6; while (taken.includes(m)) m = (m + 1) % 6; } l.slot = m; taken.push(m); names[m] = l.who; });
    const order = fieldFor(...taken); L.laps = Game.laps; L.plain = !!Game.plain; L.racing = ready; const t0 = performance.now() + 15000; L.links.forEach(l => { l.rx = t0; });   // give every phone time to load the course before counting silence
    for (const l of ready) { const nm = Object.assign({}, names); delete nm[l.slot]; nm[mine] = this.who; this.send({ t: 'go', ci: this.ci, order, you: l.slot, laps: L.laps, plain: L.plain ? 1 : 0, cus, names: nm }, l); }
    this.begin(L, order, mine, names, this.ci);
  },
  got(m, ln) {
    const L = this.link; if (!L) return; const st = Race.st; ln.rx = performance.now();
    if (m.t === 'hi' && L.host) { ln.mi = (m.mi | 0); ln.cu = ln.mi === 6 && m.cu ? cuClean(m.cu) : null; if (mode !== Race) { play('cheer', .4, 1.4); this.draw(); } }
    else if (m.t === 'go' && !L.host) { L.laps = [1, 2, 4].includes(m.laps) ? m.laps : 1; L.plain = !!m.plain; const cus = m.cus && typeof m.cus === 'object' ? m.cus : {}; for (let q = 6; q < 12; q++) if (cus[q]) setCustom(q, cuClean(cus[q]));
      const ord2 = Array.isArray(m.order) ? m.order.map(x => x | 0).filter(x => x >= 0 && x < 12).slice(0, 6) : [], names = {}; if (m.names && typeof m.names === 'object') for (const k in m.names) if (ord2.includes(+k)) names[+k] = String(m.names[k]).slice(0, 20);
      if (ord2.length === 6 && ord2.includes(m.you | 0)) this.begin(L, ord2, m.you | 0, names, m.ci); }
    else if (m.t === 'in' && L.host && st && st.net && ln.slot != null) { const inp = st.net.inps[ln.slot] = st.net.inps[ln.slot] || { steer: 0, brake: false }; inp.steer = clamp(+m.s || 0, -1, 1); inp.brake = !!m.b; inp.brk = clamp(+m.k || 0, 0, 1); inp.neu = !!m.n; inp.ctl = ['gas', 'drag'].includes(m.c) ? m.c : 'auto'; inp.gas = !!m.g; inp.tgt = m.x == null ? null : clamp(+m.x || 0, -4.1, 4.1); const r = st.racers.find(x => x.mi === ln.slot); if (r && r.remote) { if (m.p > 0 && st.started && !r.fin) r.push = Math.min(4, r.push + Math.min(4, +m.p)); if (m.u) useItem(st, r); } }
    else if (m.t === 'st' && !L.host && st && st.net) this.snap(st, m);
    else if (m.t === 'say' && !L.host) { const tx = String(m.x).slice(0, 90); ui.feed(st && st.mine ? st.mine(tx) : tx); const an = annFor(tx); if (an) ann(an[0], an[1], an[2]); }
  },
  begin(L, order, myMi, names, ci) {
    if (ci != null) L.ci = ci; this.rxG = 0; Game.watch = false; ui.invite(); ui.loading(true);
    setTimeout(() => { setMode(Race); Race.start(COURSES[L.ci] || COURSES[0], order, myMi, false, { host: L.host, names, inps: {} }, L.laps, L.plain); ui.loading(false); }, 60);
  },
  // the caller's phone sends where everything is, about fifteen times a second
  tick(st) {
    const now = performance.now(), L = this.link; if (!L) return;
    for (const l of (L.host ? L.links.slice() : [L.ln || L])) { const rx = L.host ? l.rx : this.rxG; if (rx && now - rx > 5000) { try { l.dc.onclose = null; l.dc.close(); l.pc.close(); } catch (e) {} this.lost(l); } }   // nothing heard for five seconds: they have gone
    if (!this.link) return;
    if (L.host) {
      if (now - this.lastSend < 66) return; this.lastSend = now; const W2 = st.world;
      this.send({ t: 'st', T: r2(st.t), go: st.started ? 1 : 0, fl: st.flies,
        r: st.racers.map(r => [r2(r.s), r2(r.u), r2(r.vs), r2(r.vu), r2(Math.max(0, r.boost)), r2(Math.max(0, r.husky)), r2(Math.max(0, r.ghost)), r2(Math.max(0, r.stun)), r2(Math.max(0, r.inv)), r2(Math.max(0, r.flag)), r2(Math.max(0, r.off)), ITEM_IDS.indexOf(r.item), r2(r.fin), r.go ? 1 : 0, r2(r.fp.x), r2(r.fp.y), r2(r.fp.z), r2(r.push), r.lap || 0, r2(Math.max(0, r.air || 0)), r2(r.airT || 0), r2(r.airH || 0)]),
        bx: W2.boxes.map(b => b.dead ? 1 : 0).join(''), nd: W2.nuts.map(n => n.dead ? 1 : 0).join(''), nt: W2.nuts.filter(n => n.temp).map(n => [r2(n.s), r2(n.u)]), sh: st.shots.map(sh => [r2(sh.s), r2(sh.u)]) });
    } else {
      if (now - this.lastSend < 50) return; this.lastSend = now;
      this.send({ t: 'in', c: st.ctl, g: st.gas ? 1 : 0, x: st.tgt == null ? null : r2(st.tgt), s: st.steer, b: st.brake ? 1 : 0, k: r2(st.brk || 0), n: st.neu ? 1 : 0, p: r2(this.pend.push), u: this.pend.use ? 1 : 0 }); this.pend.push = 0; this.pend.use = false;
    }
  },
  snap(st, m) {
    const now = performance.now(); this.rxG = now; st.snapT = now; st.snapClock = +m.T || 0; st.flies = m.fl | 0; if (m.go) st.hostGo = true;
    const me = st.racers.find(r => r.me), had = me.item;
    (m.r || []).forEach((a, k) => { const r = st.racers[k]; if (!r) return; r.sn = a; r.snT = now; r.vs = a[2]; r.vu = a[3]; r.boost = a[4]; r.husky = a[5]; r.ghost = a[6]; r.stun = a[7]; r.inv = a[8]; r.flag = a[9]; const wasOff = r.off > 0; r.off = a[10]; r.item = ITEM_IDS[a[11]] || null; r.fin = a[12]; r.go = !!a[13]; r.fp.set(a[14], a[15], a[16]); if (!r.me) r.push = a[17]; r.air = a[19] || 0; r.airT = a[20] || 1; r.airH = a[21] || 0; const lp = a[18] | 0, newLap = lp !== (r.lap || 0); if (newLap) { r.lap = lp; if (r.me && lp > 0) st.lapFx = 1; } if (!r.seen || newLap || (wasOff && !(r.off > 0))) { r.s = a[0]; r.u = a[1]; r.seen = true; r.placed = false; } });
    if (me.item !== had) ui.item(me.item);
    const W2 = st.world; W2.boxes.forEach((b, i) => { b.dead = m.bx && m.bx[i] === '1' ? 1 : 0; });
    const temps = m.nt || [], base = W2.nuts.filter(n => !n.temp).length; while (W2.nuts.length < base + temps.length) { const t2 = temps[W2.nuts.length - base]; W2.addNut(t2[0], t2[1], true); }
    W2.nuts.forEach((n, i) => { n.dead = m.nd && m.nd[i] === '1' ? 1 : 0; });
    st.shots = (m.sh || []).map(a => ({ s: a[0], u: a[1] }));
  },
  // the other phone glides every marble toward where the caller's phone says it is
  guestStep(st, dt) {
    if (st.snapT) st.t = st.snapClock + (performance.now() - st.snapT) / 1000; const now = performance.now();
    for (const r of st.racers) { if (!r.sn || r.off > 0) continue; const age = Math.min(.4, (now - r.snT) / 1000), ts = r.sn[0] + r.vs * age, tu = r.sn[1] + r.vu * age, k = Math.min(1, dt * 9); r.s += r.vs * dt; r.u += r.vu * dt; r.s += (ts - r.s) * k; r.u = clamp(r.u + (tu - r.u) * k, -LIMH, LIMH); }
  },
  poll() {
    if (!this.code || !this.who || mode === Race || document.hidden) return; const now = Date.now(), fast = document.body.dataset.scr === 'lobby' || Object.keys(this.calls).length || this.joining;
    for (const w of Object.keys(this.calls)) if (now - this.calls[w].t > 180000) this.cancel(w, w + ' didn\u2019t answer.');
    this.beat(false); if (now - this.lastPoll < (fast ? 2500 : 8000) && !this.q.length) return; this.lastPoll = now; this.sync();
  },
};
$('llist').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) { sndInit(); Net.call(b.dataset.p); } });
document.addEventListener('click', e => { const b = e.target.closest('button[data-ctl]'); if (!b) return; Game.ctl = b.dataset.ctl; store.set('ctl', Game.ctl); ui.ctl(b.parentNode.id); });
document.addEventListener('click', e => { const b = e.target.closest('button[data-plain]'); if (!b) return; Game.plain = b.dataset.plain === '1'; store.set('plain', Game.plain); if (b.parentNode.id === 'cstyle') ui.courses(); else ui.style(b.parentNode.id); });
document.addEventListener('click', e => { const b = e.target.closest('button[data-laps]'); if (!b) return; Game.laps = +b.dataset.laps; store.set('laps', Game.laps); if (b.parentNode.id === 'llaps') Net.draw(); else if (b.parentNode.id === 'reclaps') ui.records(); else ui.courses(); });
$('lcourse').addEventListener('click', e => { const b = e.target.closest('button[data-ci]'); if (b) { Net.ci = +b.dataset.ci; Net.draw(); } });
setInterval(() => Net.poll(), 1000);

// ---------------------------------------------------------------- main loop
let lastT = 0, slow = 0, frames = 0;
export function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now;
  if (mode) { mode.update(dt);
    if (mode === Race && Race.st && Race.st.photoWant) { const st = Race.st; st.photoWant = false; try {
      const path = st.world.path; frameAt(path, path.sFinish - .6, F2); const pc = camera.clone(); pc.fov = 30; pc.aspect = 1.9; pc.updateProjectionMatrix(); pc.up.copy(F2.u);
      pc.fov = 34; pc.updateProjectionMatrix(); pc.position.copy(F2.p).addScaledVector(F2.t, 7.5).addScaledVector(F2.u, 3.3); _u.copy(F2.p).addScaledVector(F2.t, -1.2).addScaledVector(F2.u, .3); pc.lookAt(_u);   // just past the line, looking back up the run
      const sz = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(760, 400, false); renderer.render(mode.scene, pc); st.photo = renderer.domElement.toDataURL('image/jpeg', .82); renderer.setPixelRatio(pr); renderer.setSize(sz.x, sz.y, false);
    } catch (e) {} }
    renderer.render(mode.scene, camera);
    if (VID.on) { const rp = mode === Race && Race.st && Race.st.replay, sg = rp && rp.segs[rp.i]; recFrame({ tag: sg ? sg.label + (sg.rate < 1 ? '  \u00b7  slow motion' : '') : '', card: VID.end > 0 ? VID.card : null }); if (VID.end > 0 && (VID.end -= dt) <= 0) vidEnd(false); } }
  // a phone that can't keep up drops the costly glass and shadows by itself
  if (mode === Race && Race.st && Race.st.phase === 'go' && Q.high && !window.__mbNoAuto) { frames++; if (dt > .04) slow++; if (frames === 150) { if (slow > 70) setQuality(false); frames = slow = 0; } }
}
function tick(now) { if (!window.__mbStop) frame(now); requestAnimationFrame(tick); }
resize(); Game.title(); requestAnimationFrame(tick);
window.__mb = { SFX, annInfo: () => ({ all: ANN_ALL().length, loaded: ANN_ALL().filter(n => SFX.buf[n]).length, missing: ANN_ALL().filter(n => !SFX.buf[n]), said: Object.keys(ANN.last), log: ANN.log || [] }), ANN, ann, setCustom, fieldFor, Podium, tally, TROPHIES, store, Game, Race, Pick, useItem, Net, COURSES, MARBLES, buildPath, courseClash, frame, renderer, setQuality, stepRace, standing, camera, get mode() { return mode; } };
