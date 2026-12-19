// Marble Derby. One player against five computer marbles.
// Ring shootout sets the start order, then a downhill race on a banked course.
import * as THREE from './three.module.min.js';

export const BUILD = 'mb-v1';
const R = 0.5, G = 9.8, DS = 0.5, W = 3.6, U0 = 1.2, KW = 0.35;
const $ = id => document.getElementById(id);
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
    theme: 'yard', surf: 'sand', roll: 0.022, drag: 0.0042, grip: 2.6, ground: 0x6f8f3a, wall: 0xb98a4e,
    segs: [['s', 46, .30], ['t', 80, 22, .13], ['s', 24, .10], ['t', -150, 18, .12], ['s', 30, .16], ['t', 200, 15, .11], ['s', 20, .09],
      ['t', -110, 20, .12], ['s', 36, .24], ['t', 95, 17, .10], ['t', -95, 17, .10], ['s', 26, .12], ['t', -170, 16, .11], ['s', 30, .14],
      ['t', 120, 21, .10], ['s', 70, .05]] },
  { id: 'timber', name: 'Timber Twister', blurb: 'A wooden run through the pines with a corkscrew drop.', level: 'Medium',
    theme: 'pines', surf: 'wood', roll: 0.018, drag: 0.0040, grip: 2.3, ground: 0x4a3a24, wall: 0x7a5230,
    segs: [['s', 40, .34], ['t', -70, 16, .12], ['t', 70, 16, .12], ['s', 22, .14], ['t', 560, 13, .125], ['s', 30, .20], ['t', -100, 14, .10],
      ['t', 100, 14, .10], ['t', -100, 14, .10], ['s', 34, .26], ['t', 185, 14, .11], ['s', 22, .10], ['t', -150, 17, .11], ['s', 28, .15],
      ['t', 90, 15, .10], ['s', 70, .05]] },
  { id: 'icicle', name: 'Icicle Run', blurb: 'Slick ice, long fast straights and sliding chicanes.', level: 'Fast',
    theme: 'snow', surf: 'ice', roll: 0.010, drag: 0.0036, grip: 1.25, ground: 0xdfeaf4, wall: 0x9fc4e0,
    segs: [['s', 60, .32], ['t', 60, 30, .10], ['t', -60, 30, .10], ['s', 50, .18], ['t', -190, 20, .10], ['s', 40, .16], ['t', 45, 16, .10],
      ['t', -45, 16, .10], ['t', 45, 16, .10], ['t', -45, 16, .10], ['s', 44, .22], ['t', 215, 19, .10], ['s', 30, .12], ['t', -130, 24, .10],
      ['s', 46, .16], ['t', 100, 22, .09], ['s', 76, .05]] },
];

const THEMES = {
  yard: { pano: 'pano-yard', sky: 0x8ec4f0, hor: 0xcfe6f5, gnd: 0x6f8f3a, sun: [0.5, 0.8, 0.35], sunC: 0xfff0d0, amb: 0.95 },
  pines: { pano: 'pano-pines', sky: 0x86b8d8, hor: 0xbfd6c0, gnd: 0x4a3a24, sun: [-0.45, 0.75, 0.4], sunC: 0xffe4b0, amb: 0.85 },
  snow: { pano: 'pano-snow', sky: 0x9ccbf2, hor: 0xe4f0fa, gnd: 0xdfeaf4, sun: [0.35, 0.7, -0.5], sunC: 0xffffff, amb: 1.05 },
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
function resize() {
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
  loader.load('img/' + name + '.webp?v=' + BUILD, im => { t.image = im.image; apply(t); t.userData.real = true; if (opt.onload) opt.onload(t); }, undefined, () => {});
  return t;
}

// ---------------------------------------------------------------- sound
const SFX = { ctx: null, buf: {}, on: true, loops: {} };
try { SFX.on = localStorage.getItem('mb.snd') !== '0'; } catch (e) {}
const SOUNDS = ['crowd', 'cheer', 'roll', 'clack', 'beeps', 'fanfare'];
function sndInit() {
  if (SFX.ctx) { if (SFX.ctx.state === 'suspended') SFX.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  SFX.ctx = new AC(); SFX.master = SFX.ctx.createGain(); SFX.master.gain.value = SFX.on ? 1 : 0; SFX.master.connect(SFX.ctx.destination);
  SOUNDS.forEach(n => fetch('audio/' + n + '.mp3?v=' + BUILD).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => SFX.ctx.decodeAudioData(b))
    .then(d => { SFX.buf[n] = d; if (SFX.want && SFX.want[n]) loop(n, SFX.want[n]); }).catch(() => {}));
}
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
    const s = SFX.ctx.createBufferSource(), g = SFX.ctx.createGain(); s.buffer = SFX.buf[name]; s.loop = true; g.gain.value = 0;
    s.connect(g); g.connect(SFX.master); s.start(); L = SFX.loops[name] = { s, g };
  }
  L.g.gain.setTargetAtTime(vol, SFX.ctx.currentTime, .15); return L;
}
function loopRate(name, r) { const L = SFX.loops[name]; if (L) L.s.playbackRate.setTargetAtTime(r, SFX.ctx.currentTime, .1); }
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
  const sun = new THREE.DirectionalLight(th.sunC, 2.6); sun.castShadow = true;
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
    follow(cam, focus) {
      drum.position.set(cam.position.x, cam.position.y + h * 0.02, cam.position.z); cap.position.copy(drum.position);
      sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, 70);
    } };
}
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
    : new THREE.MeshPhysicalMaterial({ color: 0xe4fff0, transparent: true, opacity: .3, roughness: .03, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false });
}
const marbles = MARBLES.map(makeMarble);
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
export function buildPath(course) {
  let kap = [], slo = [];
  for (const g of course.segs) {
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
    const beta = clamp(Math.atan(kap[i] * 15 * 15 / G) * 0.8, -0.72, 0.72), cb = Math.cos(beta), sb = Math.sin(beta);
    Rt.push(r0.clone().multiplyScalar(cb).addScaledVector(u0, sb)); Up.push(u0.clone().multiplyScalar(cb).addScaledVector(r0, -sb));
  }
  const K = new THREE.Vector3(); let minY = 0;
  for (let i = 0; i < n; i++) {
    const a = T[Math.max(0, i - 1)], b = T[Math.min(n - 1, i + 1)]; K.subVectors(b, a).divideScalar(2 * DS);
    kr[i] = K.dot(Rt[i]); ku[i] = K.dot(Up[i]); gr[i] = -G * Rt[i].y; gu[i] = G * Up[i].y; ga[i] = -G * T[i].y; minY = Math.min(minY, P[i].y);
  }
  return { n, L: (n - 1) * DS, P, T, Rt, Up, kap, kr, ku, gr, gu, ga, minY, sStart: 10, sFinish: (n - 1) * DS - 44 };
}
const hOf = u => { const a = Math.abs(u) - U0; return a > 0 ? KW * a * a : 0; };
const dhOf = u => { const a = Math.abs(u) - U0; return a > 0 ? 2 * KW * a * Math.sign(u) : 0; };
const _p = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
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

// ---------------------------------------------------------------- race world
function stripeTex() { return canvasTex(64, 64, (g) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d0261c'; g.fillRect(0, 0, 64, 32); }); }
function checkerTex(label) {
  return canvasTex(1024, 256, (g) => {
    for (let x = 0; x < 32; x++) for (let y = 0; y < 8; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fafafa'; g.fillRect(x * 32, y * 32, 32, 32); }
    g.fillStyle = '#c8201a'; g.fillRect(232, 48, 560, 160); g.fillStyle = '#fff'; g.font = '900 120px Bungee, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 512, 134);
  });
}
function pennantTex() {
  return canvasTex(512, 64, (g) => {
    g.clearRect(0, 0, 512, 64); const cols = ['#e2382c', '#f6c21c', '#2a6cf0', '#18a558', '#ffffff', '#f07a18'];
    g.strokeStyle = '#eee'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 3); g.lineTo(512, 3); g.stroke();
    for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 6]; g.beginPath(); g.moveTo(i * 64 + 6, 4); g.lineTo(i * 64 + 58, 4); g.lineTo(i * 64 + 32, 60); g.fill(); }
  });
}
function chevTex() {
  return canvasTex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128); g.fillStyle = 'rgba(20,20,20,.55)'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#ffd21c'; g.lineWidth = 16; g.lineJoin = 'miter';
    for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(14, 118 - k * 40); g.lineTo(64, 84 - k * 40); g.lineTo(114, 118 - k * 40); g.stroke(); }
  });
}
function buildWorld(course) {
  const scene = new THREE.Scene(), env = themeEnv(scene, course.theme), path = buildPath(course), n = path.n;
  const groundY = path.minY - 9;
  // the run itself
  const NX = 18, xs = []; for (let j = 0; j <= NX; j++) xs.push(-W + 2 * W * j / NX);
  const prof = [[-W - .55, hOf(W) - .7], [-W - .55, hOf(W) + .02], ...xs.map(x => [x, hOf(x)]), [W + .55, hOf(W) + .02], [W + .55, hOf(W) - .7]];
  const step = 2, rows = Math.floor((n - 1) / step) + 1, pc = prof.length, pos = new Float32Array(rows * pc * 3), uv = new Float32Array(rows * pc * 2), idx = [];
  for (let k = 0; k < rows; k++) {
    const i = Math.min(n - 1, k * step), P = path.P[i], Rr = path.Rt[i], Uu = path.Up[i];
    for (let j = 0; j < pc; j++) {
      const o = (k * pc + j) * 3, x = prof[j][0], y = prof[j][1];
      pos[o] = P.x + Rr.x * x + Uu.x * y; pos[o + 1] = P.y + Rr.y * x + Uu.y * y; pos[o + 2] = P.z + Rr.z * x + Uu.z * y;
      uv[(k * pc + j) * 2] = (x + W) / (2 * W) * 1.5; uv[(k * pc + j) * 2 + 1] = i * DS / 6;
    }
    if (k < rows - 1) for (let j = 0; j < pc - 1; j++) { const a = k * pc + j, b = a + pc; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
  const surfFb = { sand: ['#d6b278', '#b8935a'], wood: ['#c99a58', '#a87838'], ice: ['#cfe6f6', '#ffffff'] }[course.surf];
  const tm = new THREE.MeshStandardMaterial({ map: tex('surf-' + course.surf, () => fallbackFlat(surfFb[0], surfFb[1])), side: THREE.DoubleSide,
    roughness: course.surf === 'ice' ? .12 : course.surf === 'wood' ? .5 : .95, metalness: 0, envMapIntensity: course.surf === 'ice' ? 1.2 : .5 });
  const track = new THREE.Mesh(tg, tm); track.receiveShadow = true; scene.add(track);
  // red and white kerbs along both lips
  const kp = new Float32Array(rows * 4 * 3), kuv = new Float32Array(rows * 4 * 2), kidx = [];
  for (let k = 0; k < rows; k++) {
    const i = Math.min(n - 1, k * step), P = path.P[i], Rr = path.Rt[i], Uu = path.Up[i], y = hOf(W) + .05;
    [[-W - .58, 0], [-W + .12, 1], [W - .12, 0], [W + .58, 1]].forEach((e, j) => {
      const o = (k * 4 + j) * 3; kp[o] = P.x + Rr.x * e[0] + Uu.x * y; kp[o + 1] = P.y + Rr.y * e[0] + Uu.y * y; kp[o + 2] = P.z + Rr.z * e[0] + Uu.z * y;
      kuv[(k * 4 + j) * 2] = e[1]; kuv[(k * 4 + j) * 2 + 1] = i * DS / 3;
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
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 2.4, 2.1), new THREE.MeshStandardMaterial({ map: checkerTex(label), side: THREE.DoubleSide, roughness: .7 })); ban.position.y = 6.4; grp.add(ban);
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 2, 1), new THREE.MeshBasicMaterial({ map: pennantTex(), transparent: true, side: THREE.DoubleSide, alphaTest: .3 })); pen.position.y = 4.9; grp.add(pen);
    const m = new THREE.Matrix4().makeBasis(F.r.clone(), F.u.clone(), F.t.clone().negate()); grp.quaternion.setFromRotationMatrix(m); grp.position.copy(F.p); scene.add(grp);
    // the line painted across the run
    const lp = [], li = []; for (let j = 0; j <= NX; j++) { const x = xs[j]; for (const ds of [0, 1.4]) { surfPos(path, s + ds, x, .03, _p); lp.push(_p.x, _p.y, _p.z); } if (j < NX) { const a = j * 2; li.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); const luv = []; for (let j = 0; j <= NX; j++) luv.push(j / NX * 9, 0, j / NX * 9, 1);
    lg.setAttribute('uv', new THREE.Float32BufferAttribute(luv, 2)); lg.setIndex(li); lg.computeVertexNormals();
    const ct = canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#111'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); }); ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
    scene.add(new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: ct, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })));
  };
  gantry(path.sStart + 9, 'START'); gantry(path.sFinish, 'FINISH');
  // grandstands on the outside of the big turns
  const crowdT = tex('crowd', () => canvasTex(256, 64, (g) => { g.fillStyle = '#39405a'; g.fillRect(0, 0, 256, 64); const cols = ['#e2382c', '#f6c21c', '#2a6cf0', '#18a558', '#fff', '#f07a18'];
    for (let r2 = 0; r2 < 4; r2++) for (let x = 0; x < 32; x++) { g.fillStyle = cols[(x * 7 + r2 * 3) % 6]; g.fillRect(x * 8 + (r2 % 2) * 4, r2 * 16 + 6, 6, 9); g.fillStyle = '#e8b890'; g.beginPath(); g.arc(x * 8 + 3 + (r2 % 2) * 4, r2 * 16 + 4, 2.6, 0, 7); g.fill(); } }), { wt: THREE.ClampToEdgeWrapping });
  const stands = [], peaks = [];
  for (let i = 60; i < n - 140; i++) { const k = Math.abs(path.kap[i]); if (k > .035 && k >= Math.abs(path.kap[i - 6]) && k >= Math.abs(path.kap[i + 6])) { if (!peaks.length || i - peaks[peaks.length - 1] > 110) peaks.push(i); } }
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
    stands.push({ i, s: i * DS, grp, crowd, y0: crowd.position.y, hype: 0, cheered: false });
  });
  // boost strips on the straighter stretches
  const pads = [], ctx = chevTex(), pm2 = new THREE.MeshBasicMaterial({ map: ctx, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide });
  let last = 60;
  for (let s = 70; s < path.sFinish - 40; s += 6) {
    const i = Math.round(s / DS); if (Math.abs(path.kap[i]) > .012 || s - last < 46) continue; last = s;
    const u = [-.85, 0, .85][pads.length % 3] * (pads.length % 2 ? 1 : -1);
    const g2 = new THREE.BufferGeometry(), v = []; const uvs = [], ix = []; for (let q = 0; q <= 4; q++) { for (const sx of [-.6, .6]) { surfPos(path, s + q * .65, u + sx, .09, _p); v.push(_p.x, _p.y, _p.z); uvs.push(sx < 0 ? 0 : 1, q / 4); } if (q < 4) { const a = q * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g2.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g2.setIndex(ix);
    scene.add(new THREE.Mesh(g2, pm2)); pads.push({ s, u });
  }
  return { scene, env, path, course, stands, pads, groundY };
}

// ---------------------------------------------------------------- race
function makeRacers(order, me) {
  return order.map((mi, k) => ({ mi, me: mi === me, grid: k, s: 0, u: 0, vs: 0, vu: 0, go: false, t0: 0, fin: 0, boost: 0,
    skill: rnd(.55, .95), pace: rnd(-.035, .035), wob: rnd(0, 6), line: rnd(.3, .9), pos: new THREE.Vector3(), prev: new THREE.Vector3() }));
}
function stepRace(st, dt) {
  const { path, course } = st.world, rs = st.racers;
  st.t += dt;
  const meR = rs.find(r => r.me);
  for (const r of rs) {
    if (!r.go) { if (st.t >= r.t0 && st.started) { r.go = true; r.vs = r.v0; } else continue; }
    const f = clamp(r.s / DS, 0, path.n - 1), i = Math.floor(f);
    let steer = 0;
    if (r.me) steer = st.steer * 11;
    else if (!r.fin) {
      let tgt = Math.sin(st.t * .5 + r.wob) * .5;
      const ka = path.kap[Math.min(path.n - 1, i + 30)]; if (Math.abs(ka) > .01) tgt = -Math.sign(ka) * U0 * r.line * .4 + tgt * .4;
      for (const p of st.world.pads) { const d = p.s - r.s; if (d > 2 && d < 26 && r.skill > .62) { tgt = p.u; break; } }
      steer = clamp((tgt - r.u) * 5 - r.vu * 2.5, -8 * r.skill, 8 * r.skill);
    }
    const aN = Math.max(2, path.gu[i] + r.vs * r.vs * path.ku[i]);
    let au = path.gr[i] - r.vs * r.vs * path.kr[i] - aN * dhOf(r.u) - course.grip * r.vu + steer * (course.grip > 2 ? 1 : .7);
    let as = path.ga[i] - course.roll * G * (1 + r.pace) - course.drag * r.vs * r.vs - Math.abs(r.vu) * .05;
    if (r.boost > 0) { as += 7; r.boost -= dt; }
    if (!r.me && meR && !r.fin) { const gap = meR.s - r.s; as += clamp(gap * .012, -.45, .55) * st.band; }
    if (r.fin) as -= 3 + r.vs * 1.2;
    r.vs = Math.max(r.fin ? 0 : 1.5, r.vs + as * dt); r.vu += au * dt;
    const sOld = r.s; r.s += r.vs * dt / clamp(1 - r.u * path.kr[i], .6, 1.6); r.u += r.vu * dt;
    const lim = W - R - .1; if (Math.abs(r.u) > lim) { r.u = Math.sign(r.u) * lim; if (Math.abs(r.vu) > 2 && r.me) play('clack', .3, .7); r.vu *= -.35; r.vs *= .985; }
    if (r.s > path.L - 2) { r.s = path.L - 2; r.vs = 0; }
    for (const p of st.world.pads) if (sOld <= p.s + 2.6 && r.s >= p.s && Math.abs(r.u - p.u) < .95 && !(r.lastPad === p)) { r.lastPad = p; r.boost = .55; if (r.me) { play('cheer', .25, 1.3); st.flash = .5; } }
    if (!r.fin && r.s >= path.sFinish) { r.fin = st.t - (r.s - path.sFinish) / Math.max(1, r.vs); st.order.push(r); }
  }
  // marbles bumping each other
  for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
    const A = rs[a], B = rs[b], ds = B.s - A.s, du = B.u - A.u, d2 = ds * ds + du * du;
    if (d2 < 4 * R * R && d2 > 1e-6) {
      const d = Math.sqrt(d2), nx = ds / d, ny = du / d, ov = (2 * R - d) / 2;
      A.s -= nx * ov; A.u -= ny * ov; B.s += nx * ov; B.u += ny * ov;
      const rv = (B.vs - A.vs) * nx + (B.vu - A.vu) * ny;
      if (rv < 0) { const j = -(1 + .8) * rv / 2; A.vs -= j * nx; A.vu -= j * ny; B.vs += j * nx; B.vu += j * ny; if ((A.me || B.me) && -rv > .6) play('clack', clamp(-rv / 6, .15, 1), rnd(.9, 1.15)); }
    }
  }
}
function placeRacers(st) {
  const path = st.world.path;
  for (const r of st.racers) {
    const m = marbles[r.mi]; r.prev.copy(r.pos); surfPos(path, r.s, r.u, R, r.pos); m.position.copy(r.pos);
    if (st.placed) rollBy(m, r.pos.x - r.prev.x, r.pos.y - r.prev.y, r.pos.z - r.prev.z, F.u);
  }
  st.placed = true;
}
const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n > 10 && n < 14) ? 0 : n % 10]);
function standing(st) { return st.racers.slice().sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.s - a.s); }

const Race = {
  start(course, order, me) {
    const world = buildWorld(course), st = this.st = { world, racers: makeRacers(order, me), t: 0, steer: 0, started: false, order: [], band: 1, phase: 'grid', clock: 0, flash: 0, fps: [], camP: new THREE.Vector3() };
    marbles.forEach(m => { m.visible = true; world.scene.add(m); m.scale.setScalar(1); });
    st.racers.forEach((r, k) => { r.s = world.path.sStart - 1.5 * Math.floor(k / 2) - .5 * (k % 2); r.u = (k % 2 ? .85 : -.85); });
    placeRacers(st); this.scene = world.scene; this.fit(); this.cam(1, true);
    ui.show('hud'); ui.raceHud(st, true); ui.banner('Get ready', 1200);
    loop('crowd', .25); loop('roll', 0);
    st.count = 3.2; st.beeped = false;
  },
  fit() { camera.fov = camera.aspect < 1 ? 74 : 58; camera.updateProjectionMatrix(); },
  launch(power) {
    const st = this.st; if (!st || st.phase !== 'go') return; const me = st.racers.find(r => r.me); if (me.go || me.armed) return;
    me.armed = true; me.t0 = st.t; me.v0 = 4 + 11 * clamp(power, .15, 1); ui.hint(''); ui.banner(power > .8 ? 'Great launch!' : power > .5 ? 'Good launch' : 'Slow start', 900);
  },
  cam(dt, snap) {
    const st = this.st, path = st.world.path, me = st.racers.find(r => r.me);
    frameAt(path, me.s - 5.6, F2); _p.copy(F2.p).addScaledVector(F2.u, 2.9).addScaledVector(F2.r, me.u * .55);
    if (snap) camera.position.copy(_p); else camera.position.lerp(_p, 1 - Math.exp(-dt * 7));
    frameAt(path, me.s + 7, F2); _u.copy(F2.p).addScaledVector(F2.r, me.u * .4).addScaledVector(F2.u, .3).lerp(me.pos, .6);
    _r.copy(F2.u).lerp(Y, .55).normalize(); camera.up.lerp(_r, snap ? 1 : 1 - Math.exp(-dt * 4)); camera.lookAt(_u);
    st.world.env.follow(camera, me.pos);
  },
  update(dt) {
    const st = this.st, path = st.world.path; if (!st) return;
    if (st.phase === 'grid') {
      st.count -= dt; const n = Math.ceil(st.count);
      if (!st.beeped && st.count < 3) { st.beeped = true; play('beeps', .7); if (!SFX.buf.beeps) [0, 1, 2].forEach(k => setTimeout(() => blip(660, .12, .4), k * 1000)); }
      ui.count(st.count > 0 ? (n > 3 ? '' : n) : '');
      if (st.count <= 0) {
        st.phase = 'go'; st.started = true; st.t = 0; ui.count('GO!'); setTimeout(() => ui.count(''), 700); if (!SFX.buf.beeps) blip(990, .4, .5);
        ui.hint('Flick up to launch!');
        st.racers.forEach(r => { if (!r.me) { r.t0 = rnd(.05, .4); r.v0 = 4 + 11 * rnd(.45, .95) * (.75 + .25 * r.skill); } else { r.t0 = 1e9; r.v0 = 5; } });
        st.auto = 1.6;
      }
    } else {
      const me = st.racers.find(r => r.me);
      if (!me.go && !me.armed) { st.auto -= dt; if (st.auto <= 0) this.launch(.2); }
      const sub = Math.max(1, Math.ceil(dt / 0.008)); for (let k = 0; k < sub; k++) stepRace(st, dt / sub);
      if (!me.fin) st.clock = st.t;
      if (me.fin && st.phase !== 'done') { st.phase = 'done'; st.doneAt = st.t; play('cheer', 1); if (standing(st)[0] === me) play('fanfare', .8); ui.hint(''); }
      if (st.phase === 'done' && st.t - st.doneAt > 2.6 && !st.shown) { st.shown = true; Game.raceOver(st); }
      // crowd noise and bouncing stands
      let near = 0;
      for (const sd of st.world.stands) {
        const lead = Math.max(...st.racers.map(r => r.s)), d = Math.abs(me.s - sd.s);
        if (!sd.cheered && lead > sd.s - 25) { sd.cheered = true; sd.hype = 1; if (d < 90) play('cheer', clamp(1 - d / 100, .2, .9)); }
        sd.hype = Math.max(0, sd.hype - dt * .25); near = Math.max(near, clamp(1 - d / 70, 0, 1));
        sd.crowd.position.y = sd.y0 + Math.abs(Math.sin(st.t * 9 + sd.i)) * .22 * (.25 + sd.hype);
      }
      loop('crowd', .12 + near * .6); loop('roll', me.go ? clamp(me.vs / 22, 0, .8) : 0); loopRate('roll', .6 + me.vs / 26);
    }
    placeRacers(st); this.cam(dt); ui.raceHud(st);
    if (st.flash > 0) { st.flash -= dt; camera.fov += (camera.aspect < 1 ? 82 : 66 - camera.fov) * .1; } else this.fit();
    camera.updateProjectionMatrix();
  },
  end() { loop('roll', 0); loop('crowd', 0); const s = this.scene; if (s) s.traverse(o => { if (o.geometry && o.geometry !== sphereGeo && !marbles.some(m => m === o.parent)) o.geometry.dispose(); }); this.st = null; },
};

// ---------------------------------------------------------------- the dirt ring
const RING = 7;
const Ring = {
  build() {
    if (this.scene) return;
    const scene = this.scene = new THREE.Scene(); this.env = themeEnv(scene, 'yard');
    const dt = tex('ground-dirt', () => fallbackFlat('#8a6a44', '#5a4024'), { rep: [18, 18] });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map: dt, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    // the circle scratched in the dirt
    const rt = canvasTex(1024, 1024, (g) => {
      g.clearRect(0, 0, 1024, 1024); g.translate(512, 512);
      for (let k = 0; k < 5; k++) { g.strokeStyle = `rgba(250,238,210,${.22 + k * .08})`; g.lineWidth = 16 - k * 3; g.beginPath();
        for (let a = 0; a <= 6.3; a += .02) { const rr = 470 + Math.sin(a * 7 + k) * 3 + Math.sin(a * 23 + k * 2) * 2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
    });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(RING * 2 * 512 / 470, RING * 2 * 512 / 470), new THREE.MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .01; scene.add(ring);
    const ag = new THREE.Group(), sh = new THREE.Mesh(new THREE.BoxGeometry(.16, .05, 1), new THREE.MeshBasicMaterial({ color: 0xffe14a })); sh.position.z = .5; ag.add(sh);
    const hd = new THREE.Mesh(new THREE.ConeGeometry(.34, .7, 12), new THREE.MeshBasicMaterial({ color: 0xffe14a })); hd.rotation.x = Math.PI / 2; ag.add(hd); ag.visible = false; scene.add(ag); this.arrow = { g: ag, sh, hd };
    const halo = new THREE.Mesh(new THREE.RingGeometry(.62, .78, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = .02; scene.add(halo); this.halo = halo;
  },
  start(me) {
    this.build(); const b = this.b = MARBLES.map((d, i) => ({ i, x: 0, z: 0, vx: 0, vz: 0, in: true, me: i === me }));
    const off = rnd(0, 6); b.forEach((m, k) => { const a = off + k * Math.PI / 3; m.x = Math.cos(a) * 1.25; m.z = Math.sin(a) * 1.25; });
    marbles.forEach((m, i) => { this.scene.add(m); m.visible = true; m.scale.setScalar(1); m.position.set(b[i].x, R, b[i].z); });
    this.turns = b.map(m => m.i).sort(() => Math.random() - .5); const k = this.turns.indexOf(me); this.turns.splice(k, 1); this.turns.splice(Math.random() < .5 ? 0 : 1, 0, me);
    this.ti = -1; this.out = []; this.round = 0; this.me = me; this.phase = 'wait'; this.wait = .8; this.fit(); ui.show('ringhud'); ui.ringHud(this); loop('crowd', .18);
  },
  fit() {
    camera.fov = 50; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0);
    const need = RING + 1.6, vf = camera.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * camera.aspect), d = Math.max(need / Math.tan(hf), need / Math.tan(vf) * .8);
    const el = camera.aspect < 1 ? 1.0 : .78; camera.position.set(0, Math.sin(el) * d, Math.cos(el) * d + (camera.aspect < 1 ? 1.5 : 0)); camera.lookAt(0, 0, camera.aspect < 1 ? 1.2 : .4);
  },
  alive() { return this.b.filter(m => m.in); },
  next() {
    const al = this.alive();
    if (al.length <= 1) return this.finish();
    for (let k = 0; k < 7; k++) { this.ti = (this.ti + 1) % this.turns.length; if (this.ti === 0) this.round++; if (this.b[this.turns[this.ti]].in) break; }
    if (this.round > 5) return this.finish(true);
    const m = this.b[this.turns[this.ti]]; this.cur = m; this.halo.visible = true;
    if (m.me) { this.phase = 'aim'; ui.banner('Your shot', 1100); ui.hint('Pull back, aim, and let go'); }
    else { this.phase = 'think'; this.wait = 1.0; ui.banner(MARBLES[m.i].name + ' shoots', 1000); ui.hint(''); }
    ui.ringHud(this);
  },
  shoot(m, dx, dz, power) { const v = 3 + 14 * clamp(power, 0, 1); m.vx = dx * v; m.vz = dz * v; this.phase = 'roll'; this.settle = 0; this.arrow.g.visible = false; this.halo.visible = false; ui.hint(''); play('clack', .35, 1.5); },
  aiShot(m) {
    const ts = this.alive().filter(o => o !== m); let best = null, bs = -1e9;
    for (const t of ts) { const d = Math.hypot(t.x - m.x, t.z - m.z), edge = RING - Math.hypot(t.x, t.z); const dirx = (t.x - m.x) / d, dirz = (t.z - m.z) / d;
      const outward = (t.x * dirx + t.z * dirz) / (Math.hypot(t.x, t.z) + .01); const sc = -d * .5 - edge + outward * 3 + rnd(0, 2) + (t.me ? .6 : 0); if (sc > bs) { bs = sc; best = { t, d, dirx, dirz, edge }; } }
    const a = Math.atan2(best.dirz, best.dirx) + rnd(-.09, .09) * (1 + best.d / 6); this.shoot(m, Math.cos(a), Math.sin(a), clamp(.42 + best.d * .03 + best.edge * .04 + rnd(-.1, .12), .35, .95));
  },
  finish(timeUp) {
    const al = this.alive().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    const order = al.map(m => m.i).concat(this.out.slice().reverse()); this.phase = 'over'; this.halo.visible = false;
    ui.banner(timeUp ? 'Time! Closest to the middle wins' : MARBLES[order[0]].name + ' takes the ring', 2200); play('cheer', .9);
    setTimeout(() => Game.ringOver(order), 2300);
  },
  // pointer work: pull back from anywhere, the shot goes the other way
  ray: new THREE.Raycaster(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
  ground(e, out) { const v = new THREE.Vector2(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); this.ray.setFromCamera(v, camera); return this.ray.ray.intersectPlane(this.plane, out); },
  down(e) { if (this.phase !== 'aim') return; this.d0 = this.ground(e, new THREE.Vector3()); this.pull = null; },
  move(e) {
    if (this.phase !== 'aim' || !this.d0) return; const p = this.ground(e, new THREE.Vector3()); if (!p) return;
    const dx = this.d0.x - p.x, dz = this.d0.z - p.z, l = Math.hypot(dx, dz); if (l < .25) { this.pull = null; this.arrow.g.visible = false; return; }
    const pw = clamp(l / 5.5, 0, 1); this.pull = { dx: dx / l, dz: dz / l, pw }; const m = this.cur, A = this.arrow, len = 1 + pw * 4.5;
    A.g.visible = true; A.g.position.set(m.x, .12, m.z); A.g.rotation.y = Math.atan2(dx, dz); A.sh.scale.z = len; A.sh.position.z = .7 + len / 2; A.hd.position.z = .9 + len;
    const c = new THREE.Color().setHSL(.15 - pw * .15, 1, .55); A.sh.material.color.copy(c); A.hd.material.color.copy(c);
  },
  up() { if (this.phase !== 'aim') return; const p = this.pull; this.d0 = null; this.pull = null; if (p && p.pw > .06) this.shoot(this.cur, p.dx, p.dz, p.pw); else this.arrow.g.visible = false; },
  update(dt) {
    const b = this.b; if (!b) return;
    if (this.phase === 'wait') { this.wait -= dt; if (this.wait <= 0) this.next(); }
    if (this.phase === 'think') { this.wait -= dt; if (this.wait <= 0) this.aiShot(this.cur); }
    if (this.phase === 'roll') {
      const sub = 4, h = dt / sub; let moving = false;
      for (let k = 0; k < sub; k++) {
        for (const m of b) { const v = Math.hypot(m.vx, m.vz); if (v > 0) { const nv = Math.max(0, v - (3.4 + v * .35) * h) ; m.vx *= nv / v; m.vz *= nv / v; m.x += m.vx * h; m.z += m.vz * h; if (nv > .05) moving = true; else { m.vx = m.vz = 0; } } }
        for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
          const A = b[i], B = b[j]; if (!A.in && !B.in) continue; const dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz;
          if (d2 < 4 * R * R && d2 > 1e-8) { const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, ov = (2 * R - d) / 2; A.x -= nx * ov; A.z -= nz * ov; B.x += nx * ov; B.z += nz * ov;
            const rv = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz; if (rv < 0) { const jj = -(1 + .93) * rv / 2; A.vx -= jj * nx; A.vz -= jj * nz; B.vx += jj * nx; B.vz += jj * nz; if (-rv > .4) play('clack', clamp(-rv / 9, .12, 1), rnd(.9, 1.15)); } }
        }
      }
      for (const m of b) if (m.in && Math.hypot(m.x, m.z) > RING) { m.in = false; this.out.push(m.i); play('cheer', .5, 1.1); ui.banner(MARBLES[m.i].name + ' is out!', 1100); ui.ringHud(this); }
      if (!moving) { this.settle += dt; if (this.settle > .35) { this.phase = 'wait'; this.wait = .35; } } else this.settle = 0;
    }
    b.forEach((m, i) => { const g = marbles[i], px = g.position.x, pz = g.position.z; g.position.set(m.x, R, m.z); rollBy(g, m.x - px, 0, m.z - pz); });
    if (this.cur && this.halo.visible) { this.halo.position.set(this.cur.x, .02, this.cur.z); this.halo.scale.setScalar(1 + Math.sin(performance.now() / 180) * .08); }
    this.env.follow(camera, new THREE.Vector3(0, 0, 0));
  },
  end() { loop('crowd', 0); this.b = null; ui.hint(''); },
};

// ---------------------------------------------------------------- choosing a marble
const Pick = {
  start(i) { Ring.build(); this.scene = Ring.scene; Ring.halo.visible = false; Ring.arrow.g.visible = false; this.i = i; this.t = 0; marbles.forEach(m => this.scene.add(m)); this.fit(); this.set(i); },
  fit() { camera.fov = 34; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); const d = camera.aspect < 1 ? 9.5 : 5.2; camera.position.set(0, 2.4, d); camera.lookAt(0, camera.aspect < 1 ? .35 : .6, 0); },
  set(i) { this.i = (i + 6) % 6; marbles.forEach((m, k) => { m.visible = k === this.i; m.position.set(0, R, 0); m.scale.setScalar(1.5); m.position.y = R * 1.5; }); ui.pick(this.i); },
  update(dt) { this.t += dt; const m = marbles[this.i]; m.rotation.y += dt * .7; m.rotation.x = Math.sin(this.t * .6) * .5; Ring.env.follow(camera, m.position); },
  end() { marbles.forEach(m => { m.scale.setScalar(1); m.rotation.set(0, 0, 0); }); },
};

// ---------------------------------------------------------------- flow
let mode = null;
function setMode(m) { if (mode && mode.end) mode.end(); mode = m; }
const store = { get(k, d) { try { const v = localStorage.getItem('mb.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('mb.' + k, JSON.stringify(v)); } catch (e) {} } };
export const Game = {
  me: store.get('me', 0), ci: store.get('course', 0), shoot: store.get('shoot', true),
  title() { setMode(Pick); Pick.start(this.me); ui.show('title'); },
  pickMarble() { sndInit(); setMode(Pick); Pick.start(this.me); ui.show('pick'); },
  pickCourse() { this.me = Pick.i; store.set('me', this.me); ui.courses(this); ui.show('course'); },
  go(ci) {
    this.ci = ci; store.set('course', ci); store.set('shoot', this.shoot); sndInit();
    if (this.shoot) { setMode(Ring); Ring.start(this.me); }
    else { const o = [0, 1, 2, 3, 4, 5].filter(i => i !== this.me).sort(() => Math.random() - .5); o.splice(3, 0, this.me); this.grid(o, false); }
  },
  ringOver(order) { this.grid(order, true); },
  grid(order, fromRing) { this.order = order; ui.grid(order, this.me, fromRing); ui.show('grid'); },
  race() { ui.loading(true); setTimeout(() => { setMode(Race); Race.start(COURSES[this.ci], this.order, this.me); ui.loading(false); }, 60); },
  raceOver(st) {
    const res = standing(st), me = st.racers.find(r => r.me), place = res.indexOf(me) + 1, key = 'best.' + st.world.course.id, best = store.get(key, null), t = me.fin;
    const isBest = best == null || t < best; if (isBest) store.set(key, t);
    const wins = store.get('wins', 0) + (place === 1 ? 1 : 0); store.set('wins', wins);
    ui.results(res, me, place, t, isBest ? null : best, st);
  },
  again() { this.go(this.ci); },
};

// ---------------------------------------------------------------- screen words and buttons
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(2); };
const dot = (i, cls = '') => `<span class="dot ${cls}" style="--c:${MARBLES[i].ui}"></span>`;
const ui = {
  show(id) { document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id)); document.body.dataset.scr = id; },
  loading(on) { $('load').classList.toggle('on', on); },
  banner(t, ms) { const b = $('banner'); b.textContent = t; b.classList.add('on'); clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.remove('on'), ms || 1200); },
  hint(t) { const h = $('hint'); h.textContent = t; h.classList.toggle('on', !!t); },
  count(t) { const c = $('count'); if (c.textContent !== String(t)) { c.textContent = t; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } },
  pick(i) { $('pname').textContent = MARBLES[i].name; $('pkind').textContent = MARBLES[i].kind === 'cat' ? "Clear glass cat's eye" : i === 3 ? 'Banded agate' : i === 4 ? 'Old-time glass swirl' : 'Goldstone sparkle'; $('pdots').innerHTML = MARBLES.map((m, k) => dot(k, k === i ? 'sel' : '')).join(''); },
  courses(g) {
    $('clist').innerHTML = COURSES.map((c, i) => `<button class="ccard" data-c="${i}" style="background-image:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.78)),url(img/thumb-${c.id}.webp)"><b>${c.name}</b><i>${c.level}</i><span>${c.blurb}</span>${store.get('best.' + c.id, null) != null ? `<em>Your best ${fmt(store.get('best.' + c.id))}</em>` : ''}</button>`).join('');
    $('shoot').checked = g.shoot;
  },
  grid(order, me, fromRing) {
    $('gtitle').textContent = fromRing ? 'Starting order' : 'Starting order (luck of the draw)';
    $('glist').innerHTML = order.map((i, k) => `<li class="${i === me ? 'me' : ''}">${dot(i)}<b>${ord(k + 1)}</b> ${MARBLES[i].name}${i === me ? ' <u>you</u>' : ''}</li>`).join('');
    const p = order.indexOf(me) + 1; $('gnote').textContent = fromRing ? (p === 1 ? 'You held the ring. You start up front.' : `You start ${ord(p)}.`) : `You start ${ord(p)}.`;
  },
  ringHud(rg) { $('rchips').innerHTML = rg.b.map(m => `<span class="chip ${m.in ? '' : 'out'} ${rg.cur === m && m.in ? 'cur' : ''} ${m.me ? 'me' : ''}">${dot(m.i)}${m.me ? 'You' : MARBLES[m.i].name.split(' ')[0]}</span>`).join(''); $('rround').textContent = 'Round ' + Math.max(1, Math.min(5, rg.round)) + ' of 5'; },
  raceHud(st, force) {
    this.hc = (this.hc || 0) + 1; if (!force && this.hc % 6) return;
    const res = standing(st), me = st.racers.find(r => r.me), place = res.indexOf(me) + 1, path = st.world.path;
    $('hpos').innerHTML = `${place}<small>${ord(place).slice(-2)}</small>`; $('htime').textContent = fmt(st.clock);
    $('hbar').innerHTML = st.racers.map(r => `<span class="dot ${r.me ? 'sel' : ''}" style="--c:${MARBLES[r.mi].ui};left:${clamp((r.s - path.sStart) / (path.sFinish - path.sStart), 0, 1) * 100}%"></span>`).join('');
  },
  results(res, me, place, t, best, st) {
    $('rhead').textContent = place === 1 ? 'You win!' : place <= 3 ? `${ord(place)} place!` : `${ord(place)} place`;
    $('rtime').textContent = `Your time ${fmt(t)}` + (best == null ? '  ·  New best!' : `  ·  Best ${fmt(best)}`);
    $('rlist').innerHTML = res.map((r, k) => `<li class="${r.me ? 'me' : ''}">${dot(r.mi)}<b>${ord(k + 1)}</b> ${MARBLES[r.mi].name}${r.me ? ' <u>you</u>' : ''}<span>${r.fin ? fmt(r.fin) : ''}</span></li>`).join('');
    this.show('results');
  },
};
const on = (id, fn) => $(id).addEventListener('click', e => { sndInit(); fn(e); });
on('bplay', () => Game.pickMarble()); on('pprev', () => Pick.set(Pick.i - 1)); on('pnext', () => Pick.set(Pick.i + 1)); on('pok', () => Game.pickCourse());
on('cback', () => Game.pickMarble()); on('gok', () => Game.race()); on('ragain', () => Game.again()); on('rcourse', () => { setMode(Pick); Pick.start(Game.me); Game.pickCourse(); });
on('rmarble', () => Game.pickMarble());
$('clist').addEventListener('click', e => { const b = e.target.closest('.ccard'); if (b) { Game.shoot = $('shoot').checked; Game.go(+b.dataset.c); } });
$('pdots').addEventListener('click', e => { const k = [...$('pdots').children].indexOf(e.target); if (k >= 0) Pick.set(k); });
document.querySelectorAll('.bsnd').forEach(b => { const set = () => b.textContent = SFX.on ? 'Sound on' : 'Sound off'; set(); b.addEventListener('click', () => { sndInit(); sndToggle(); document.querySelectorAll('.bsnd').forEach(x => x.textContent = SFX.on ? 'Sound on' : 'Sound off'); }); });
document.querySelectorAll('.bquit').forEach(b => b.addEventListener('click', () => Game.title()));

// pointer and keys
let pd = null, swipeX = null;
canvas.addEventListener('pointerdown', e => {
  sndInit(); canvas.setPointerCapture(e.pointerId);
  if (mode === Ring) Ring.down(e);
  else if (mode === Race) { pd = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; const st = Race.st; if (st && st.racers.find(r => r.me).go) st.steer = e.clientX < window.innerWidth / 2 ? -1 : 1; }
  else if (mode === Pick && document.body.dataset.scr === 'pick') swipeX = e.clientX;
});
canvas.addEventListener('pointermove', e => { if (mode === Ring) Ring.move(e); else if (mode === Race && pd && Race.st && Race.st.racers.find(r => r.me).go) Race.st.steer = e.clientX < window.innerWidth / 2 ? -1 : 1; });
const pup = e => {
  if (mode === Ring) Ring.up(e);
  else if (mode === Race && Race.st) {
    const st = Race.st; st.steer = 0;
    if (pd && st.phase === 'go' && !st.racers.find(r => r.me).go) { const dy = pd.y - e.clientY, ms = Math.max(30, performance.now() - pd.t), sp = dy / ms; Race.launch(dy > 20 ? clamp(sp / 1.6, .2, 1) : .25); }
    pd = null;
  } else if (mode === Pick && swipeX != null) { const dx = e.clientX - swipeX; if (Math.abs(dx) > 40) Pick.set(Pick.i + (dx < 0 ? 1 : -1)); swipeX = null; }
};
canvas.addEventListener('pointerup', pup); canvas.addEventListener('pointercancel', pup);
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.key] = true; if (mode === Race && Race.st) { if (e.key === ' ' || e.key === 'ArrowUp') Race.launch(clamp(1.1 - Math.max(0, Race.st.t) * .8, .3, 1)); Race.st.steer = (keys.ArrowLeft || keys.a ? -1 : 0) + (keys.ArrowRight || keys.d ? 1 : 0); }
  if (mode === Pick && document.body.dataset.scr === 'pick') { if (e.key === 'ArrowLeft') Pick.set(Pick.i - 1); if (e.key === 'ArrowRight') Pick.set(Pick.i + 1); }
});
window.addEventListener('keyup', e => { keys[e.key] = false; if (mode === Race && Race.st) Race.st.steer = (keys.ArrowLeft || keys.a ? -1 : 0) + (keys.ArrowRight || keys.d ? 1 : 0); });

// ---------------------------------------------------------------- main loop
let lastT = 0, slow = 0, frames = 0;
export function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now;
  if (mode) { mode.update(dt); renderer.render(mode.scene, camera); }
  // a phone that can't keep up drops the costly glass and shadows by itself
  if (mode === Race && Race.st && Race.st.phase === 'go' && Q.high && !window.__mbNoAuto) { frames++; if (dt > .04) slow++; if (frames === 150) { if (slow > 70) setQuality(false); frames = slow = 0; } }
}
function tick(now) { if (!window.__mbStop) frame(now); requestAnimationFrame(tick); }
resize(); Game.title(); requestAnimationFrame(tick);
window.__mb = { Game, Race, Ring, Pick, COURSES, MARBLES, buildPath, courseClash, frame, renderer, setQuality, stepRace, standing, camera, get mode() { return mode; } };
