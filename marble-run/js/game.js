// Aggie Run Builder. Build a marble run piece by piece, test it, edit it, and race marbles down it. Nobody steers.
// The run and the marbles' motion come from track.js and sim.js; this file draws them, runs the builder and the races.
import * as THREE from './three.module.min.js';
import { R, DS, PIECES, ORDER, buildTrack, pack, unpack, newPiece, cleanPiece, TEMPLATES, randomRun } from './track.js';
import { makeSim, step, openGate, standing, check, STEP } from './sim.js';
const TS = 0.75; // races play a little slower than life, so there is time to watch

export const BUILD = 'ar-v4';
const $ = id => document.getElementById(id);
const PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem('ar.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ar.' + k, JSON.stringify(v)); } catch (e) {} } };
const toast = (t, ms = 2600) => { const e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', ms); };
function ask(text, yes, no, fn) { $('askt').textContent = text; $('asky').textContent = yes; $('askn').textContent = no; $('ask').classList.add('on'); $('asky').onclick = () => { $('ask').classList.remove('on'); fn(); }; $('askn').onclick = () => $('ask').classList.remove('on'); }

// ---------------------------------------------------------------- renderer
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const Q = { high: store.get('low', 0) ? false : true, dpr: Math.min(window.devicePixelRatio || 1, 2), slow: 0 };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, 1, 9000);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 0.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dd, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5); scene.add(fill);
let viewShift = 0;
function resize() {
  const w = window.innerWidth, h = window.innerHeight; renderer.setPixelRatio(Q.high ? Q.dpr : Math.min(Q.dpr, 1.25)); renderer.setSize(w, h, false);
  camera.aspect = w / h; if (viewShift) camera.setViewOffset(w, h, 0, viewShift, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 300));
function shadowBox(cx, cy, cz, half) {
  const d = PLACE.sun; sun.position.set(cx + d[0] * 300, cy + d[1] * 300, cz + d[2] * 300); sun.target.position.set(cx, cy, cz);
  const c = sun.shadow.camera; if (c.right !== half) { c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 20; c.far = 700; c.updateProjectionMatrix(); }
  fill.position.set(cx - d[0] * 200, cy + 120, cz - d[2] * 200);
}

// ---------------------------------------------------------------- pictures
const loader = new THREE.TextureLoader(), texCache = {};
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function swirlTex(cols) { return canvasTex(256, 256, (g, w, h) => { g.fillStyle = cols[0]; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.strokeStyle = cols[1 + (i % (cols.length - 1))]; g.lineWidth = 3 + (i % 5) * 3; g.globalAlpha = .75; g.beginPath(); const y0 = (i * 37) % h; for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / 40 + i) * 22 + Math.sin(x / 13 + i * 2) * 6); g.stroke(); } }); }
function flatTex(col, speck) { return canvasTex(128, 128, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = speck; g.globalAlpha = Math.random() * .25; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }); }
function woodFallback() { return canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d9a866'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.strokeStyle = i % 3 ? '#c48d4a' : '#e8c080'; g.globalAlpha = .5; g.lineWidth = 1 + (i % 3); g.beginPath(); const x0 = (i * 53) % w; for (let y = 0; y <= h; y += 8) g.lineTo(x0 + Math.sin(y / 30 + i) * 5, y); g.stroke(); } }); }
// loads img/<name>.webp; until it arrives (or if it never does) a painted stand-in is used
function tex(name, fb, opt = {}) {
  const key = name + JSON.stringify(opt); if (texCache[key]) return texCache[key];
  const t = fb(); texCache[key] = t;
  const apply = x => { x.wrapS = opt.ws || THREE.RepeatWrapping; x.wrapT = opt.wt || THREE.RepeatWrapping; if (opt.rep) x.repeat.set(opt.rep[0], opt.rep[1]); x.anisotropy = 8; x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; };
  apply(t);
  loader.load('img/' + name + '.webp?v=' + BUILD, im => { t.dispose(); t.image = im.image; apply(t); t.userData.real = true; if (opt.onload) opt.onload(t); }, undefined, () => {});
  return t;
}

// ---------------------------------------------------------------- where the run stands
const PLACES = {
  kitchen: { name: 'Kitchen counter', pano: 'bg-kitchen', floor: 'surf-counter', rep: 64, hor: .33, sky: 0xeadfc8, haze: 0xb98a5c, sun: [.42, .82, .38], sunC: 0xfff0d8, sunI: 2.7, amb: .8 },
  yard: { name: 'Backyard', pano: 'bg-yard', floor: 'surf-sand', rep: 90, hor: .47, sky: 0x8ec4f0, haze: 0xa9b878, sun: [.5, .8, .3], sunC: 0xfff3d6, sunI: 3.1, amb: .85 },
  orchard: { name: 'Orchard', pano: 'bg-orchard', floor: 'surf-dirt', rep: 90, hor: .38, sky: 0x8cc2ee, haze: 0xc9b47c, sun: [.55, .72, .3], sunC: 0xffe9c0, sunI: 3.0, amb: .85 },
  night: { name: 'Lantern night', pano: 'bg-night', floor: 'surf-night', rep: 90, hor: .3, sky: 0x0c1838, haze: 0x1c2a44, sun: [-.3, .8, .4], sunC: 0xc8d6ff, sunI: 1.5, amb: .5 },
};
let PLACE = PLACES.kitchen, placeKey = 'kitchen';
const BG_R = 2600, BG_H = 2 * PI * BG_R / 4;
const backdrop = new THREE.Mesh(new THREE.CylinderGeometry(BG_R, BG_R, BG_H, 72, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, toneMapped: false })); scene.add(backdrop);
const ground = new THREE.Mesh(new THREE.CircleGeometry(BG_R, 64), new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0, envMapIntensity: .35 })); ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);
{ const uv = ground.geometry.attributes.uv, p = ground.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getY(i)); }
const envCache = {};
function setPlace(key) {
  if (!PLACES[key]) key = 'kitchen'; placeKey = key; PLACE = PLACES[key]; const P = PLACE;
  const pano = tex(P.pano, () => flatTex('#' + new THREE.Color(P.sky).getHexString(), '#ffffff'), { ws: THREE.RepeatWrapping, wt: THREE.ClampToEdgeWrapping, rep: [-1, 1], onload: () => { if (placeKey === key) makeEnv(key, pano); } });
  backdrop.material.map = pano; backdrop.material.needsUpdate = true; backdrop.position.y = BG_H / 2 - P.hor * BG_H;
  const fl = tex(P.floor, () => flatTex('#b98a55', '#7a5a30'), { rep: [1 / P.rep, 1 / P.rep] }); ground.material.map = fl; ground.material.needsUpdate = true;
  scene.background = new THREE.Color(P.sky); scene.fog = new THREE.Fog(P.haze, BG_R * .16, BG_R * .98);
  sun.color.set(P.sunC); sun.intensity = P.sunI; hemi.intensity = P.amb; hemi.color.set(P.sky).lerp(new THREE.Color(0xffffff), .6); hemi.groundColor.set(P.haze);
  renderer.toneMappingExposure = key === 'night' ? 1.25 : 1.0;
  makeEnv(key, pano);
}
function makeEnv(key, pano) { // what the glass and the varnish reflect: the room, wrapped round, with a bright light or two
  const P = PLACES[key], c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), hex = v => '#' + new THREE.Color(v).getHexString();
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, key === 'night' ? '#1a2a55' : '#ffffff'); gr.addColorStop(.14, hex(P.sky)); gr.addColorStop(.5, hex(P.haze)); gr.addColorStop(.58, '#6a5238'); gr.addColorStop(1, '#2a2018'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const im = pano.image; if (im && pano.userData.real) { try { g.drawImage(im, 0, 110, 1024, 256); } catch (e) {} }
  const spot = (x, y, r, a) => { const sg = g.createRadialGradient(x, y, 2, x, y, r); sg.addColorStop(0, `rgba(255,255,255,${a})`); sg.addColorStop(.35, `rgba(255,248,225,${a * .8})`); sg.addColorStop(1, 'rgba(255,248,225,0)'); g.fillStyle = sg; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  if (key === 'night') { for (let i = 0; i < 9; i++) spot(60 + i * 115, 150 + (i % 3) * 22, 26, .95); } else { spot(310, 80, 80, 1); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(640, 70, 120, 90); g.fillRect(790, 70, 60, 90); }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t); if (envCache[key]) envCache[key].dispose(); envCache[key] = rt; scene.environment = rt.texture; t.dispose(); pm.dispose();
}

// ---------------------------------------------------------------- marbles
const MARBLES = [
  { id: 'blue', name: "Blue Cat's Eye", short: 'the Blue', kind: 'cat', c: 0x1450e6, c2: 0xdfeaff, ui: '#2a6cf0', a: 0 },
  { id: 'green', name: "Green Cat's Eye", short: 'the Green', kind: 'cat', c: 0x0c9a48, c2: 0xeaffc8, ui: '#18a558', a: 1 },
  { id: 'amber', name: 'Amber Tiger', short: 'the Tiger', kind: 'cat', c: 0xf5a004, c2: 0xc93200, ui: '#f0a010', a: 2 },
  { id: 'agate', name: 'Red Agate', short: 'the Agate', kind: 'tex', t: 'm-agate', ui: '#c8321e', fb: ['#b3261a', '#f0a060', '#fff1e0'], a: 3 },
  { id: 'swirl', name: 'Purple Swirl', short: 'the Swirl', kind: 'tex', t: 'm-swirl', ui: '#7a3fc4', fb: ['#6a2fc0', '#ffffff', '#35c0c8'], a: 4 },
  { id: 'galaxy', name: 'Midnight Galaxy', short: 'the Galaxy', kind: 'tex', t: 'm-galaxy', ui: '#27335f', fb: ['#0b1030', '#153a55', '#e8b040'], a: 5 },
  { id: 'ruby', name: "Ruby Cat's Eye", short: 'the Ruby', kind: 'cat', c: 0xd81e2c, c2: 0xffe6da, ui: '#d8283a' },
  { id: 'sun', name: 'Orange Sparkle', short: 'the Sparkle', kind: 'solid', fb: ['#ff7a1a', '#ffd27a', '#ffffff'], ui: '#ff7a1a' },
  { id: 'snow', name: 'Snow Swirl', short: 'the Snow', kind: 'cswirl', fb: ['#f4f7fb', '#3a8ee6', '#12b5b0'], ui: '#dfe8f2' },
  { id: 'pink', name: 'Pink Lemonade', short: 'the Pink', kind: 'cswirl', fb: ['#f05aa8', '#ffe46b', '#ffffff'], ui: '#f05aa8' },
];
function vaneGeo(blades, twist) {
  const pos = [], col = [], idx = [], ny = 26, nr = 5;
  for (let b = 0; b < blades; b++) {
    const base = b * PI * 2 / blades, o = pos.length / 3;
    for (let j = 0; j <= ny; j++) { const t = -1 + 2 * j / ny, w = 0.74 * R * Math.pow(Math.max(0, 1 - t * t), 0.55), a = base + t * twist;
      for (let i = 0; i <= nr; i++) { const rr = i / nr * w, bulge = Math.sin(i / nr * PI) * 0.05 * R; pos.push(rr * Math.cos(a) - bulge * Math.sin(a), t * 0.8 * R, rr * Math.sin(a) + bulge * Math.cos(a)); col.push(Math.pow(i / nr, 2.2)); } }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nr; i++) { const a = o + j * (nr + 1) + i, c = a + nr + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(col, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const sphereGeo = new THREE.SphereGeometry(R, 48, 32);
function glassMat() {
  return Q.high ? new THREE.MeshPhysicalMaterial({ color: 0xf4fff9, transmission: 1, thickness: R * 0.5, ior: 1.3, roughness: .015, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.7, specularIntensity: 1, attenuationColor: 0xd6f7e4, attenuationDistance: 3.5 })
    : new THREE.MeshPhysicalMaterial({ color: 0xe4fff0, transparent: true, opacity: .42, roughness: .03, clearcoat: 1, envMapIntensity: 1.9, depthWrite: false });
}
function makeMarble(def, i) {
  const g = new THREE.Group(); g.userData.def = def;
  if (def.kind === 'cat') {
    const vg = vaneGeo(3, 2.1 + (i % 4) * 0.35), c1 = new THREE.Color(def.c), c2 = new THREE.Color(def.c2), e = vg.getAttribute('edge'), cols = [];
    for (let k = 0; k < e.count; k++) { const c = c1.clone().lerp(c2, e.getX(k) * 0.5); cols.push(c.r, c.g, c.b); }
    vg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const vane = new THREE.Mesh(vg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .35, emissive: def.c, emissiveIntensity: .18 })); vane.castShadow = true; g.add(vane);
    const glass = new THREE.Mesh(sphereGeo, glassMat()); glass.castShadow = true; glass.renderOrder = 2; g.add(glass); g.userData.glass = glass;
  } else {
    const t = def.kind === 'tex' ? tex(def.t, () => swirlTex(def.fb), { ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping, rep: [2, 1] })
      : def.kind === 'cswirl' ? swirlTex(def.fb) : canvasTex(256, 256, (gx, w, h) => { gx.fillStyle = def.fb[0]; gx.fillRect(0, 0, w, h); for (let q = 0; q < 260; q++) { gx.fillStyle = q % 3 ? def.fb[1] : '#ffffff'; gx.globalAlpha = .35 + (q % 5) * .13; gx.beginPath(); gx.arc((q * 73.7) % w, (q * 151.3) % h, .8 + (q % 4) * .7, 0, 7); gx.fill(); } });
    if (def.kind !== 'tex') { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(2, 1); }
    const m = new THREE.Mesh(sphereGeo, new THREE.MeshPhysicalMaterial({ map: t, roughness: def.kind === 'solid' ? .14 : .08, metalness: def.kind === 'solid' ? .3 : 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.4, emissive: def.id === 'galaxy' ? 0x221a08 : 0x000000 }));
    m.castShadow = true; g.add(m);
  }
  g.visible = false; scene.add(g); return g;
}
const meshes = MARBLES.map(makeMarble);
function setQuality(high) {
  if (Q.high === high) return; Q.high = high; store.set('low', high ? 0 : 1);
  meshes.forEach(m => { if (m.userData.glass) { m.userData.glass.material.dispose(); m.userData.glass.material = glassMat(); } });
  sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } resize();
}

// ---------------------------------------------------------------- the run, drawn
const woodTex = () => tex('surf-wood', woodFallback, { rep: [1, 1], ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping });
const MAT = {};
function mats() {
  if (MAT.wood) return MAT; const w = woodTex();
  MAT.wood = new THREE.MeshPhysicalMaterial({ map: w, bumpMap: w, bumpScale: .35, roughness: .48, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: .7 });
  MAT.wood2 = new THREE.MeshPhysicalMaterial({ map: w, bumpMap: w, bumpScale: .35, roughness: .5, clearcoat: .3, clearcoatRoughness: .3, envMapIntensity: .7, side: THREE.DoubleSide });
  MAT.post = new THREE.MeshStandardMaterial({ map: w, color: 0xd9b78a, roughness: .7, envMapIntensity: .4 });
  MAT.tube = new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: .11, roughness: .03, metalness: 0, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false });
  MAT.brass = new THREE.MeshStandardMaterial({ color: 0xd8a94a, roughness: .28, metalness: .95, envMapIntensity: 1.2 });
  MAT.glow = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .9, depthTest: false });
  MAT.bad = new THREE.MeshBasicMaterial({ color: 0xff4a38, transparent: true, opacity: .9, depthTest: false });
  return MAT;
}
function acc() { return { pos: [], nor: [], uv: [], pc: [], idx: [] }; }
function accGeo(a) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2)); g.setAttribute('pc', new THREE.Float32BufferAttribute(a.pc, 1)); g.setIndex(a.idx); return g; }
const K = 15, TH = 0.34;
function section(T, i) { // the cross section at sample i as points with normals, in the section's own x (across) and y (up)
  const kap = T.kap[i], Rf = 1 / kap, cov = T.cov[i]; let al = Math.asin(Math.min(1, T.w[i] * kap)); if (cov > 0) al += cov * (PI - al); const hh = cov < .02 ? T.h[i] : 0, o = [];
  for (let k = 0; k < K; k++) {
    if (k === 0 || k === K - 1) { const sd = k ? 1 : -1, x = sd * Rf * Math.sin(al), y = Rf - Rf * Math.cos(al) + hh, flat = hh > .05; o.push([x, y, flat ? -sd : -sd * Math.sin(al), flat ? 0 : Math.cos(al), x + sd * TH * (flat ? 1 : Math.sin(al)), y - (flat ? 0 : TH * Math.cos(al))]); }
    else { const a = -al + 2 * al * (k - 1) / (K - 3), s = Math.sin(a), c = Math.cos(a); o.push([Rf * s, Rf - Rf * c, -s, c, (Rf + TH) * s, Rf - (Rf + TH) * c]); }
  }
  return o;
}
function ring(T, i, A) {
  const base = A.pos.length / 3, S = section(T, i), px = T.px[i], py = T.py[i], pz = T.pz[i], nx = T.nx[i], ny = T.ny[i], nz = T.nz[i], bx = T.bx[i], by = T.by[i], bz = T.bz[i], v = T.s[i] / 16, pc = T.pc[i];
  const put = (x, y, ax, ay, u) => { A.pos.push(px + nx * x + bx * y, py + ny * x + by * y, pz + nz * x + bz * y); A.nor.push(nx * ax + bx * ay, ny * ax + by * ay, nz * ax + bz * ay); A.uv.push(u, v); A.pc.push(pc); };
  let u = 0; for (let k = 0; k < K; k++) { if (k) u += Math.hypot(S[k][0] - S[k - 1][0], S[k][1] - S[k - 1][1]) / 16; put(S[k][0], S[k][1], S[k][2], S[k][3], u); }
  u = .37; for (let k = 0; k < K; k++) { if (k) u += Math.hypot(S[k][4] - S[k - 1][4], S[k][5] - S[k - 1][5]) / 16; put(S[k][4], S[k][5], -S[k][2], -S[k][3], u); }
  put(S[0][0], S[0][1], 0, 1, 0); put(S[0][4], S[0][5], 0, 1, .04); put(S[K - 1][0], S[K - 1][1], 0, 1, 0); put(S[K - 1][4], S[K - 1][5], 0, 1, .04);
  return base;
}
function join(A, a, b) {
  for (let k = 0; k < K - 1; k++) { A.idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k); const oa = a + K, ob = b + K; A.idx.push(oa + k, ob + k, oa + k + 1, oa + k + 1, ob + k, ob + k + 1); }
  const la = a + 2 * K, lb = b + 2 * K; A.idx.push(la, lb, la + 1, la + 1, lb, lb + 1); A.idx.push(la + 2, la + 3, lb + 2, la + 3, lb + 3, lb + 2);
}
function endFace(T, i, C, dir, plate) { // the cut end of the wood at sample i; with plate, a board closing the channel
  const S = section(T, i), px = T.px[i], py = T.py[i], pz = T.pz[i], nx = T.nx[i], ny = T.ny[i], nz = T.nz[i], bx = T.bx[i], by = T.by[i], bz = T.bz[i], tx = T.tx[i] * dir, ty = T.ty[i] * dir, tz = T.tz[i] * dir, base = C.pos.length / 3, pc = T.pc[i];
  const put = (x, y) => { C.pos.push(px + nx * x + bx * y, py + ny * x + by * y, pz + nz * x + bz * y); C.nor.push(tx, ty, tz); C.uv.push(x / 16, y / 16); C.pc.push(pc); };
  for (let k = 0; k < K; k++) put(S[k][0], S[k][1]); for (let k = 0; k < K; k++) put(S[k][4], S[k][5]);
  for (let k = 0; k < K - 1; k++) C.idx.push(base + k, base + k + 1, base + K + k, base + k + 1, base + K + k + 1, base + K + k);
  if (plate) for (let k = 1; k < K - 1; k++) C.idx.push(base, base + k, base + k + 1);
}
function bannerTex(text, a, b) { return canvasTex(256, 64, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) if ((x / 16 + y / 16) % 2 === 0 && (y < 16 || y >= 48)) { g.fillStyle = b; g.fillRect(x, y, 16, 16); } g.fillStyle = b; g.font = 'bold 30px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 1); }); }
const _m4 = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
function frameAt(T, i, obj, up = 0, across = 0) { // put an object on the run at sample i, facing along it
  _m4.makeBasis(_v.set(T.nx[i], T.ny[i], T.nz[i]), _v2.set(T.bx[i], T.by[i], T.bz[i]), new THREE.Vector3(-T.tx[i], -T.ty[i], -T.tz[i])); obj.quaternion.setFromRotationMatrix(_m4);
  obj.position.set(T.px[i] + T.bx[i] * up + T.nx[i] * across, T.py[i] + T.by[i] * up + T.ny[i] * across, T.pz[i] + T.bz[i] * up + T.nz[i] * across);
}
let world = null;
function buildWorld(T) {
  if (world) { scene.remove(world.g); world.g.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); }
  const M = mats(), g = new THREE.Group(), wood = acc(), tube = acc(), caps = acc(), pickable = [];
  for (const r of T.runs) {
    let prev = -1, prevMat = -1, prevI = -1;
    for (let i = r[0]; i < r[1]; i += (i + 2 < r[1] ? 2 : 1)) {
      if (!T.solid[i]) { if (prev >= 0 && prevMat === 0) endFace(T, prevI, caps, 1); prev = -1; continue; }
      const m = T.mat[i], A = m ? tube : wood; let b = ring(T, i, A);
      if (prev >= 0 && prevMat === m) join(A, prev, b); else { if (prev >= 0) { const b2 = ring(T, i, prevMat ? tube : wood); join(prevMat ? tube : wood, prev, b2); } else if (m === 0) endFace(T, i, caps, -1); }
      prev = b; prevMat = m; prevI = i;
    }
    if (prev >= 0 && prevMat === 0) endFace(T, prevI, caps, 1);
  }
  for (const c of T.caps) endFace(T, c.i, caps, -c.dir, true);
  const add = (a, mat, shadow = true) => { if (!a.idx.length) return; const me = new THREE.Mesh(accGeo(a), mat); me.castShadow = shadow; me.receiveShadow = true; g.add(me); pickable.push(me); return me; };
  add(wood, M.wood); add(caps, M.wood2); const tb = add(tube, M.tube, false); if (tb) tb.renderOrder = 3;
  // hoops round the clear tube, so it reads as a real pipe
  { const at = []; for (const r of T.runs) for (let i = r[0] + 4; i < r[1]; i += 14) if (T.solid[i] && T.cov[i] > .97) at.push(i);
    if (at.length) { const im = new THREE.InstancedMesh(new THREE.TorusGeometry(1 / T.kap[at[0]] + TH + .1, .16, 6, 28), M.post, at.length), d = new THREE.Object3D(); at.forEach((i, k) => { frameAt(T, i, d, 1 / T.kap[i]); d.updateMatrix(); im.setMatrixAt(k, d.matrix); }); im.castShadow = true; g.add(im); } }
  // funnels
  for (const B of T.bowls) {
    const top = [new THREE.Vector2(B.rh, -6), new THREE.Vector2(B.rh, -.3)], under = [new THREE.Vector2(B.rh + .5, -6), new THREE.Vector2(B.rh + .5, -1.2)];
    for (let k = 0; k <= 20; k++) { const a = B.a1 * k / 20; top.push(new THREE.Vector2(B.rc - B.Ra * Math.cos(a), B.Ra * Math.sin(a))); if (k > 1) under.push(new THREE.Vector2(B.rc - (B.Ra - .7) * Math.cos(a), (B.Ra - .7) * Math.sin(a) - .2)); }
    top.push(new THREE.Vector2(B.rR, B.yR)); under.push(new THREE.Vector2(B.rR + .5, B.yR - .8));
    const wall = [new THREE.Vector2(B.rR + .5, B.yR - .8), new THREE.Vector2(B.rR + .5, B.yR + B.wall), new THREE.Vector2(B.rR, B.yR + B.wall), new THREE.Vector2(B.rR, B.yR)];
    const ph = B.dir > 0 ? PI / 2 - B.entA - 2 * PI + .14 : PI / 2 - B.entA + .8;
    for (const [pts, a0, len] of [[top, 0, 2 * PI], [under, 0, 2 * PI], [wall, ph, 2 * PI - .94]]) {
      const lg = new THREE.LatheGeometry(pts, 80, a0, len); lg.setAttribute('pc', new THREE.Float32BufferAttribute(new Float32Array(lg.attributes.position.count).fill(B.pc), 1));
      const uv = lg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 6, uv.getY(k) * 1.2);
      const me = new THREE.Mesh(lg, M.wood2); me.position.set(B.x, B.y0, B.z); me.castShadow = me.receiveShadow = true; g.add(me); pickable.push(me);
    }
  }
  // pegs
  if (T.pegs.length) {
    const pg = new THREE.CylinderGeometry(.42, .42, 2.2, 14), im = new THREE.InstancedMesh(pg, M.brass, T.pegs.length), d = new THREE.Object3D();
    T.pegs.forEach((p, k) => { _v.set(p.ax, p.ay, p.az); d.quaternion.setFromUnitVectors(Y, _v); d.position.set(p.px + p.ax * 1.1, p.py + p.ay * 1.1, p.pz + p.az * 1.1); d.updateMatrix(); im.setMatrixAt(k, d.matrix); });
    im.castShadow = im.receiveShadow = true; g.add(im);
  }
  // posts holding it up
  const posts = [], blocked = (x, z, top, self) => {
    for (let j = 0; j < T.n; j += 4) { if (Math.abs(j - self) < 36) continue; const dx = T.px[j] - x, dz = T.pz[j] - z; if (dx * dx + dz * dz < 16 && T.py[j] < top - 1.5) return true; }
    for (const B of T.bowls) if (Math.hypot(B.x - x, B.z - z) < B.rR + 1.2 && B.y0 - 6 < top - 2) return true; return false;
  };
  for (const r of T.runs) for (let i = r[0] + 16; i < r[1] - 6; i += 56) { if (!T.solid[i] || T.by[i] < .8) continue; const top = T.py[i] - TH; if (top > 3 && !blocked(T.px[i], T.pz[i], top, i)) posts.push([T.px[i], top, T.pz[i]]); }
  for (const B of T.bowls) for (let k = 0; k < 3; k++) { const a = B.entA + 1.3 + k * 2.1, x = B.x + Math.cos(a) * (B.rR - 1.5), z = B.z + Math.sin(a) * (B.rR - 1.5), top = B.y0 + B.yR - 1.2; if (!blocked(x, z, top - 12, -999)) posts.push([x, top, z]); }
  if (posts.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.post, posts.length), d = new THREE.Object3D(); posts.forEach((p, k) => { const w = clamp(1.3 + p[1] / 70, 1.3, 3.4); d.position.set(p[0], p[1] / 2, p[2]); d.scale.set(w, p[1], w); d.rotation.y = (k * 1.3) % 1.57; d.updateMatrix(); im.setMatrixAt(k, d.matrix); }); im.castShadow = im.receiveShadow = true; g.add(im); }
  // the gate, and the two banners
  const gi = T.gateI, gw = T.w[gi] * 2 + .4;
  if (!M.gate) { M.gate = new THREE.MeshStandardMaterial({ map: canvasTex(128, 32, (c, w, h) => { for (let x = 0; x < w; x += 16) { c.fillStyle = (x / 16) % 2 ? '#fff' : '#d0261c'; c.fillRect(x, 0, 16, h); } }), roughness: .5 });
    M.start = new THREE.MeshStandardMaterial({ map: bannerTex('START', '#14213d', '#ffd23f'), roughness: .6, side: THREE.DoubleSide }); M.fin = new THREE.MeshStandardMaterial({ map: bannerTex('FINISH', '#ffffff', '#111111'), roughness: .6, side: THREE.DoubleSide });
    M.line = new THREE.MeshStandardMaterial({ map: canvasTex(128, 16, (c) => { for (let x = 0; x < 128; x += 8) for (let y = 0; y < 16; y += 8) { c.fillStyle = (x / 8 + y / 8) % 2 ? '#111' : '#fff'; c.fillRect(x, y, 8, 8); } }), roughness: .45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); }
  const gate = new THREE.Mesh(new THREE.BoxGeometry(gw, 1.2, .3), M.gate);
  gate.castShadow = true; frameAt(T, gi, gate, .62); g.add(gate); const gateBase = gate.position.clone(), gateUp = new THREE.Vector3(T.bx[gi], T.by[gi], T.bz[gi]);
  const arch = (i, mat) => { const w = T.w[i] * 2 + 2.4, grp = new THREE.Group();
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), mat); ban.position.y = 7.2; ban.castShadow = true; grp.add(ban);
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 8.6, 8), M.post); p.position.set(sd * (w / 2 - .1), 4.1, 0); p.castShadow = true; grp.add(p); }
    frameAt(T, i, grp, 0); grp.quaternion.identity(); grp.rotation.y = Math.atan2(T.tx[i], T.tz[i]) + (mat === M.fin ? PI : 0); grp.position.y = T.py[i]; g.add(grp); };
  arch(gi + 8, M.start); arch(T.finI, M.fin);
  { const L = acc(), f = T.finI; for (const [i, v] of [[f - 2, 0], [f + 2, 1]]) { const S = section(T, i); for (let k = 1; k < K - 1; k++) { const x = S[k][0] + S[k][2] * .03, y = S[k][1] + S[k][3] * .03; L.pos.push(T.px[i] + T.nx[i] * x + T.bx[i] * y, T.py[i] + T.ny[i] * x + T.by[i] * y, T.pz[i] + T.nz[i] * x + T.bz[i] * y); L.nor.push(T.nx[i] * S[k][2] + T.bx[i] * S[k][3], T.ny[i] * S[k][2] + T.by[i] * S[k][3], T.nz[i] * S[k][2] + T.bz[i] * S[k][3]); L.uv.push((k - 1) / (K - 3), v); L.pc.push(T.pc[i]); } }
    const n = K - 2; for (let k = 0; k < n - 1; k++) L.idx.push(k, k + 1, n + k, k + 1, n + k + 1, n + k); const me = new THREE.Mesh(accGeo(L), M.line); me.receiveShadow = true; g.add(me); }
  scene.add(g); world = { g, T, gate, gateBase, gateUp, pickable, hi: null }; return world;
}
function highlight(pcs, bad) { // a bright line over some pieces
  if (!world) return; if (world.hi) { world.g.remove(world.hi); world.hi.traverse(o => o.geometry && o.geometry.dispose()); world.hi = null; }
  const T = world.T, grp = new THREE.Group(); grp.renderOrder = 10;
  for (const pc of pcs) { const r = T.ranges[pc]; if (!r) continue; let pts = [];
    const flush = () => { if (pts.length > 2) { const me = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.min(400, pts.length * 3), .22, 6), bad ? mats().bad : mats().glow); me.renderOrder = 10; grp.add(me); } pts = []; };
    let pr = -1; for (let i = r[0]; i < r[1]; i += 3) { if (T.run[i] !== pr) { flush(); pr = T.run[i]; } const up = T.cov[i] > .5 ? 6.4 : (1 / T.kap[i] < 20 ? 3.6 : T.h[i] + 1.2); pts.push(new THREE.Vector3(T.px[i] + T.bx[i] * up, T.py[i] + T.by[i] * up, T.pz[i] + T.bz[i] * up)); }
    flush(); }
  world.hi = grp; world.g.add(grp);
}

// ---------------------------------------------------------------- sound
const SFX = { ctx: null, buf: {}, on: store.get('snd', true), loops: {} }, ANN = { on: store.get('ann', true), busy: 0, q: null, last: {} };
const SOUNDS = ['roll', 'clack', 'cheer', 'fanfare'], JIM = ['start2', 'start3', 'leadx1', 'leadx2', 'fly1', 'fly2', 'fly3', 'jump', 'over1', 'over2', 'close', 'tight1', 'tight2', 'winx', 'aheadx', 'photo'];
for (let k = 0; k < 6; k++) JIM.push('lead' + k + 'a', 'lead' + k + 'b', 'fly' + k + 'a', 'fly' + k + 'b', 'win' + k, 'ahead' + k);
function sndCtx(AC) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} SFX.ctx = new AC(); SFX.master = SFX.ctx.createGain(); SFX.master.gain.value = SFX.on ? 1 : 0; SFX.master.connect(SFX.ctx.destination); SFX.loops = {}; SFX.dead = false; SFX.away = false; }
function sndInit() {
  if (SFX.ctx) { sndWake(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; sndCtx(AC);
  const get = (n, key) => fetch('audio/' + n + '.mp3?v=' + BUILD).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => SFX.ctx.decodeAudioData(b)).then(d => { SFX.buf[key] = d; if (SFX.want && SFX.want[key]) loop(key, SFX.want[key]); }).catch(() => {});
  SOUNDS.forEach(n => get(n, n)); JIM.forEach(n => get('j-' + n, 'j-' + n));
}
function sndWake() {
  const c = SFX.ctx; if (!c) return;
  if (SFX.dead) { const AC = window.AudioContext || window.webkitAudioContext; try { c.close(); } catch (e) {} sndCtx(AC); ANN.busy = 0; for (const n in (SFX.want || {})) loop(n, SFX.want[n]); return; }
  if (c.state !== 'running' || SFX.away) { SFX.away = false; try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} clearTimeout(SFX.wk); SFX.wk = setTimeout(() => { if (SFX.ctx === c && c.state !== 'running' && !document.hidden) SFX.dead = true; }, 800); }
}
document.addEventListener('visibilitychange', () => { const c = SFX.ctx; if (!c) return; if (document.hidden) { SFX.away = true; try { const p = c.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } else sndWake(); });
['pointerdown', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, () => { sndInit(); }, true)); window.addEventListener('pageshow', sndWake);
function play(name, vol = 1, rate = 1) { if (!SFX.ctx) return; const b = SFX.buf[name]; if (!b) { if (name === 'clack') blip(1800, .04, vol * .4); return; } const s = SFX.ctx.createBufferSource(), g = SFX.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(SFX.master); s.start(); return b.duration / rate; }
function blip(f, dur, vol, type = 'triangle') { if (!SFX.ctx) return; const o = SFX.ctx.createOscillator(), g = SFX.ctx.createGain(), t = SFX.ctx.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(SFX.master); o.start(t); o.stop(t + dur + .02); }
function loop(name, vol) { SFX.want = SFX.want || {}; SFX.want[name] = vol; if (!SFX.ctx || !SFX.buf[name]) return null; let L = SFX.loops[name]; if (!L) { const s = SFX.ctx.createBufferSource(), g = SFX.ctx.createGain(); s.buffer = SFX.buf[name]; s.loop = true; s.loopStart = .06; s.loopEnd = s.buffer.duration - .06; g.gain.value = 0; s.connect(g); g.connect(SFX.master); s.start(); L = SFX.loops[name] = { s, g }; } L.g.gain.setTargetAtTime(vol, SFX.ctx.currentTime, .12); return L; }
function loopRate(name, r) { const L = SFX.loops[name]; if (L) L.s.playbackRate.setTargetAtTime(r, SFX.ctx.currentTime, .1); }
// Jim, the announcer. One line at a time; a big moment waits its turn instead of cutting in.
function say(id, pri = 1, gap = 0) {
  if (!ANN.on || !SFX.ctx || !SFX.on) return; const key = id.replace(/[0-9ab]+$/, ''), now = SFX.ctx.currentTime; if (gap && ANN.last[key] && now - ANN.last[key] < gap) return;
  if (!SFX.buf['j-' + id]) return; if (now < ANN.busy) { if (pri >= 2 && (!ANN.q || pri >= ANN.q.pri)) ANN.q = { id, pri, t: now }; return; }
  ANN.last[key] = now; ANN.busy = now + play('j-' + id, 1) + .4;
}
function annTick() { if (ANN.q && SFX.ctx && SFX.ctx.currentTime >= ANN.busy) { const q = ANN.q; ANN.q = null; if (SFX.ctx.currentTime - q.t < 3 || q.pri >= 3) say(q.id, q.pri); } }
function sndLabels() { document.querySelectorAll('.bsnd').forEach(b => b.textContent = SFX.on ? 'Sound on' : 'Sound off'); document.querySelectorAll('.bann').forEach(b => b.textContent = ANN.on ? 'Announcer on' : 'Announcer off'); }

// ---------------------------------------------------------------- the game
const G = { mode: 'load', pieces: [], sel: -1, name: 'My run', id: null, T: null, rep: null, race: null, players: store.get('players', null), comp: store.get('comp', 5), active: 0 };
const ed = { az: .7, el: .5, dist: 300, tgt: new THREE.Vector3(), az2: .7, el2: .5, dist2: 300, tgt2: new THREE.Vector3(), auto: 0 };
function show(id) { document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id)); }
function runs() { return store.get('runs', []); }
function saveRun() { if (G.mode !== 'ed' || !G.id) return; const all = runs(), i = all.findIndex(r => r.id === G.id), rec = { id: G.id, name: G.name, p: pack(G.pieces), t: Date.now(), best: (all[i] && all[i].p === pack(G.pieces)) ? all[i].best : 0 }; if (i >= 0) all[i] = rec; else all.unshift(rec); store.set('runs', all); }

// ---- the front screen
const ICON = { st: 'M4 8 L26 18', cv: 'M5 22 Q5 6 25 6', sb: 'M4 21 C14 21 14 5 26 5', zz: 'M4 20 L10 7 L16 20 L22 7 L27 18', sp: 'M6 7 C6 2 24 2 24 7 S6 12 6 13 C6 18 24 18 24 13 M24 14 C24 20 10 23 6 21', dr: 'M4 5 L10 5 L18 21 L26 21', hl: 'M3 16 Q8 2 13 16 T23 16 T28 20', jp: 'M3 14 L11 12 L14 8 M20 15 L27 21', lp: 'M3 21 H15 a6.5 6.5 0 1 0 -1 0 H27', fn: 'M4 6 H26 M6 6 Q8 16 13 18 V23 M24 6 Q22 16 17 18 V23', pg: 'M7 6 h.01 M15 6 h.01 M23 6 h.01 M11 13 h.01 M19 13 h.01 M7 20 h.01 M15 20 h.01 M23 20 h.01', start: 'M8 4 V23 M8 5 H22 L18 10 L22 15 H8', fin: 'M7 4 V23 M7 5 H23 V15 H7 M12 5 V15 M18 5 V15 M7 10 H23' };
const icon = k => `<svg viewBox="0 0 30 26" fill="none" stroke="currentColor" stroke-width="${k === 'pg' ? 4 : 2.4}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
function home() {
  G.mode = 'home'; G.race = null; show('home'); $('count').style.display = 'none'; viewShift = 0; resize();
  const mine = runs(); $('minehead').style.display = mine.length ? '' : 'none';
  $('mine').innerHTML = mine.map(r => `<div class="card"><b>${esc(r.name)}</b><p>${unpack(r.p).length} pieces${r.best ? ' · best ' + r.best.toFixed(1) + ' s' : ''}</p><div class="row"><button class="btn sm" data-race="${r.id}">Race</button><button class="btn sm ghost" data-edit="${r.id}">Edit</button></div></div>`).join('');
  $('tpls').innerHTML = TEMPLATES.map((t, i) => `<div class="card"><b>${esc(t.name)}</b><p>${esc(t.blurb)}</p><div class="row"><button class="btn sm" data-tr="${i}">Race</button><button class="btn sm ghost" data-te="${i}">Change it</button></div></div>`).join('');
  if (!G.T || G.homeT !== G.T) { G.pieces = unpack(TEMPLATES[5].p); rebuild(false); G.homeT = G.T; }
  fitCam(true); hideMarbles(); sndLabels(); loop('roll', 0);
}
function openRun(rec, copy) { G.pieces = unpack(rec.p); G.name = copy ? rec.name + ' (mine)' : rec.name; G.id = copy ? 'r' + Date.now().toString(36) : rec.id; G.sel = -1; editor(); }
function newRun(pieces, name) { G.pieces = pieces; G.name = name; G.id = 'r' + Date.now().toString(36); G.sel = -1; editor(); }

// ---- the builder
function rebuild(checkIt = true) {
  G.T = buildTrack(G.pieces, { n: 8 }); buildWorld(G.T); const b = G.T.box, half = Math.max(b.x1 - b.x0, b.z1 - b.z0, b.y1) * .62 + 40;
  shadowBox((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2, half); G.rep = null;
  if (checkIt) { $('edmsg').className = ''; $('edmsg').textContent = 'Checking the run…'; clearTimeout(G.chk); G.chk = setTimeout(runCheck, 60); }
}
const pname = pc => pc === 0 ? 'the start' : pc > G.pieces.length ? 'the finish' : `piece ${pc} (${PIECES[G.pieces[pc - 1].t].name})`;
function runCheck() {
  const T = G.T, m = $('edmsg'); if (G.mode !== 'ed' || !T) return;
  if (T.clash.length) { const c = T.clash[0]; G.rep = { bad: [...new Set(T.clash.flat())], go: c[1] }; m.className = 'bad'; m.textContent = `${pname(c[0])[0].toUpperCase() + pname(c[0]).slice(1)} runs into ${pname(c[1])}. Turn one, or put a drop between them.`; strip(); highlight(G.rep.bad, true); return; }
  const a = check(T, 6, 7, 120), b = check(T, 6, 23, 120), offs = {}, stalls = {}; for (const r of [a, b]) { for (const k in r.offs) offs[k] = (offs[k] || 0) + r.offs[k]; for (const k in r.stalls) stalls[k] = (stalls[k] || 0) + r.stalls[k]; }
  const worst = o => Object.keys(o).sort((x, y) => o[y] - o[x])[0], secs = Math.round((a.first + b.first) / 2 / TS), top = Math.round(Math.max(a.top, b.top));
  G.rep = { offs, stalls, secs, warn: [...new Set([...Object.keys(offs), ...Object.keys(stalls)].map(Number))] };
  if (Object.keys(stalls).length) { const k = +worst(stalls); G.rep.go = k; m.className = 'warn'; m.textContent = `Marbles get stuck at ${pname(k)}. They need more speed going in.`; }
  else if (Object.keys(offs).length) { const k = +worst(offs), n = offs[k]; G.rep.go = k; m.className = 'warn'; m.textContent = `${n > 6 ? 'Most marbles fly' : n === 1 ? 'One marble flew' : n + ' marbles flew'} off at ${pname(k)} in two test races. Still races: they get put back on.`; }
  else { m.className = 'good'; m.textContent = `Clean run: every marble made it in two test races. About ${secs} seconds.`; }
  strip(); if (G.sel < 0) highlight([], false);
}
function strip() {
  const rep = G.rep || {}, cls = pc => (rep.bad && rep.bad.includes(pc) ? ' bad' : '') + (rep.warn && rep.warn.includes(pc) ? ' warn' : '');
  $('strip').innerHTML = `<button class="pc fix${cls(0)}" data-fix="0">${icon('start')}Start</button>` + G.pieces.map((p, i) => `<button class="pc${i === G.sel ? ' on' : ''}${cls(i + 1)}" data-i="${i}">${icon(p.t)}${i + 1} ${PIECES[p.t].name}</button>`).join('') + `<button class="pc fix${cls(G.pieces.length + 1)}" data-fix="1">${icon('fin')}Finish</button>`;
  const p = G.pieces[G.sel]; $('edtools').style.display = p ? 'flex' : 'none';
  $('opts').innerHTML = p ? Object.keys(PIECES[p.t].opt).map(k => `<div class="grp">${PIECES[p.t].opt[k].map((lab, v) => `<button class="chip${p[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}">${lab}</button>`).join('')}</div>`).join('') : `<p class="small" style="padding:6px 4px">${G.pieces.length ? 'Tap a piece to change it. New pieces go after the one you picked, or at the end.' : 'An empty run: just the start and the finish. Add a piece.'}</p>`;
  const on = $('strip').querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  setTimeout(() => { const h = $('edpanel').offsetHeight; if (G.mode === 'ed' && Math.abs(viewShift - h * .42) > 12) { viewShift = Math.round(h * .42); resize(); } }, 0);
}
function select(i, look = true) {
  G.sel = i; strip(); if (i >= 0) { highlight([i + 1], false); if (look) lookAt(i + 1); } else if (G.rep && G.rep.bad) highlight(G.rep.bad, true); else highlight([], false);
}
function lookAt(pc) { const T = G.T, r = T.ranges[pc]; if (!r) return; let x = 0, y = 0, z = 0, n = 0, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = r[0]; i < r[1]; i += 4) { x += T.px[i]; y += T.py[i]; z += T.pz[i]; n++; lo = [Math.min(lo[0], T.px[i]), Math.min(lo[1], T.py[i]), Math.min(lo[2], T.pz[i])]; hi = [Math.max(hi[0], T.px[i]), Math.max(hi[1], T.py[i]), Math.max(hi[2], T.pz[i])]; }
  ed.tgt2.set(x / n, y / n, z / n); ed.dist2 = clamp(Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 1.5 + 70, 90, 900); }
function fitCam(snap) { // stand back just far enough to see the whole run; on arriving, pick the side it looks best from
  const b = G.T.box, vf = Math.tan(camera.fov * PI / 360), hf = vf * camera.aspect, cx = (b.x0 + b.x1) / 2, cy = b.y1 * .45, cz = (b.z0 + b.z1) / 2, vis = 1 - 2 * viewShift / window.innerHeight;
  const need = (az, el) => { let d = 0; const ce = Math.cos(el), se = Math.sin(el), fx = -Math.sin(az) * ce, fy = -se, fz = -Math.cos(az) * ce, rx = Math.cos(az), rz = -Math.sin(az), ux = -Math.sin(az) * se, uy = ce, uz = -Math.cos(az) * se;
    for (const x of [b.x0 - 4, b.x1 + 4]) for (const y of [0, b.y1 + 6]) for (const z of [b.z0 - 4, b.z1 + 4]) { const dx = x - cx, dy = y - cy, dz = z - cz, dep = dx * fx + dy * fy + dz * fz; d = Math.max(d, Math.abs(dx * rx + dz * rz) / (hf * .94) - dep, Math.abs(dx * ux + dy * uy + dz * uz) / (vf * .9 * Math.max(.5, vis)) - dep); } return d; };
  if (snap) { let best = 1e9; ed.el2 = .36; for (let k = 0; k < 12; k++) { const az = k * PI / 6 + .3, d = need(az, ed.el2); if (d < best) { best = d; ed.az2 = az; } } }
  ed.tgt2.set(cx, cy, cz); ed.dist2 = clamp(need(ed.az2, ed.el2), 60, 2400);
  if (snap) { ed.tgt.copy(ed.tgt2); ed.dist = ed.dist2; ed.az = ed.az2; ed.el = ed.el2; }
}
function changed(keepSel) { rebuild(); if (!keepSel) G.sel = Math.min(G.sel, G.pieces.length - 1); strip(); if (G.sel >= 0) { highlight([G.sel + 1], false); lookAt(G.sel + 1); } else fitCam(); saveRun(); }
function editor() {
  G.mode = 'ed'; show('ed'); $('count').style.display = 'none'; $('edname').value = G.name; hideMarbles(); G.race = null; loop('roll', 0); rebuild(); strip(); fitCam(true); saveRun();
  if (!store.get('hinted', 0)) { store.set('hinted', 1); $('edhint').style.display = ''; } else $('edhint').style.display = 'none';
}
function addPiece(t) { const at = G.sel >= 0 ? G.sel + 1 : G.pieces.length; if (G.pieces.length >= 60) { toast('That is the longest a run can be: 60 pieces.'); return; } const p = newPiece(t), prev = G.pieces[at - 1];
  if (prev && 'dir' in p && 'dir' in prev && t === 'cv' && prev.t === 'cv') p.dir = prev.dir; G.pieces.splice(at, 0, p); G.sel = at; changed(true); }

// ---- racing
function hideMarbles() { meshes.forEach(m => m.visible = false); }
const swatch = d => `background:radial-gradient(circle at 34% 30%, #fff 0 8%, ${d.ui} 42%, ${d.kind === 'cat' ? '#' + new THREE.Color(d.c).multiplyScalar(.45).getHexString() : (d.fb ? d.fb[1] : d.ui)} 100%)`;
function setupSheet() {
  if (!G.players || !G.players.length) { let who = 'You'; try { who = JSON.parse(localStorage.getItem('mb.who') || '""') || localStorage.getItem('mb.who') || 'You'; } catch (e) { who = localStorage.getItem('mb.who') || 'You'; } G.players = [{ name: String(who).slice(0, 14), mi: 0 }]; }
  G.active = clamp(G.active, 0, G.players.length - 1); const used = G.players.map(p => p.mi), maxC = 9 - G.players.length; G.comp = clamp(G.comp, G.players.length > 1 ? 0 : 1, Math.min(8, maxC));
  $('players').innerHTML = G.players.map((p, i) => `<div class="prow${i === G.active ? ' on' : ''}" data-p="${i}"><i style="${swatch(MARBLES[p.mi])}"></i><input value="${esc(p.name)}" maxlength="14" data-pn="${i}" aria-label="Name" autocomplete="off">${G.players.length > 1 ? `<button data-px="${i}" aria-label="Take ${esc(p.name)} out">&#10005;</button>` : ''}</div>`).join('');
  $('padd').style.display = G.players.length < 6 ? '' : 'none'; $('mhead').textContent = G.players.length > 1 ? `Pick a marble for ${G.players[G.active].name || 'this player'}` : 'Pick your marble';
  $('mgrid').innerHTML = MARBLES.map((d, i) => `<button class="mb${G.players[G.active].mi === i ? ' on' : ''}${used.includes(i) && G.players[G.active].mi !== i ? ' used' : ''}" data-m="${i}"><i style="${swatch(d)}"></i>${esc(d.name)}</button>`).join('');
  $('cnum').textContent = G.comp; $('cnote').textContent = `${G.players.length + G.comp} marbles at the gate`;
  const pl = Object.keys(PLACES).map(k => `<button class="chip${k === placeKey ? ' on' : ''}" data-place="${k}">${PLACES[k].name}</button>`).join(''); $('places').innerHTML = pl; $('places2').innerHTML = pl;
  store.set('players', G.players); store.set('comp', G.comp);
}
function field() { const f = G.players.map(p => ({ mi: p.mi, name: p.name || 'Player', human: true })), free = MARBLES.map((d, i) => i).filter(i => !f.some(x => x.mi === i)); for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; } for (let k = 0; k < G.comp && free.length; k++) { const mi = free.shift(); f.push({ mi, name: MARBLES[mi].name, human: false }); } return f; }
const CAMS = ['Following the leader', 'Following my marble', 'Trackside', 'The whole run'];
function startRace(f, test) {
  if (G.T.clash.length) { toast('Two pieces run into each other. Fix that first.'); return; }
  $('setup').classList.remove('on'); const T = buildTrack(G.pieces, { n: f.length }); buildWorld(T); highlight([], false);
  const sim = makeSim(T, f.length, (Math.random() * 1e9) | 0); for (let k = 0; k < 260; k++) step(sim);
  hideMarbles(); f.forEach((p, k) => { const me = meshes[p.mi]; me.visible = true; me.quaternion.set(Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); p.mesh = me; p.w = new THREE.Vector3(); });
  const me = f.findIndex(p => p.human);
  G.race = { T, sim, f, test, phase: 'count', t: 0, acc: 0, lead: -1, leadT: 0, said: {}, cam: test ? 0 : store.get('cam', 0), me: test ? -1 : me, focus: 0, cp: new THREE.Vector3(), ct: new THREE.Vector3(), cd: new THREE.Vector3(T.tx[0], 0, T.tz[0]).normalize(), camI: -1, endT: 0, n: 0, hudT: 0, tcams: null, snap: true };
  if (G.race.me < 0 && G.race.cam === 1) G.race.cam = 0;
  G.mode = 'race'; show('hud'); viewShift = 0; resize(); $('hquit').textContent = test ? 'Back to building' : 'Leave'; $('hcam').textContent = 'Camera'; $('feed').classList.remove('on'); $('count').style.display = 'flex'; $('count').textContent = '3'; blip(520, .12, .3);
  sndInit(); hud(true);
}
function feed(t) { const e = $('feed'); e.textContent = t; e.classList.add('on'); clearTimeout(feed.t); feed.t = setTimeout(() => e.classList.remove('on'), 2600); }
function hud(force) {
  const r = G.race; if (!r) return; const st = standing(r.sim);
  $('hpos').innerHTML = st.map((m, k) => { const p = r.f[m.id]; return `<div class="${p.human ? 'me' : ''}${m.state === 1 ? ' out' : ''}"><span>${k + 1}</span><i style="${swatch(MARBLES[p.mi])}"></i>${esc(p.human ? p.name : MARBLES[p.mi].name)}${m.state === 2 ? ' &#10003;' : ''}</div>`; }).join('');
  $('htime').textContent = (r.sim.raceT / TS).toFixed(1);
}
function results() {
  const r = G.race, st = standing(r.sim), win = st[0], wp = r.f[win.id]; G.mode = 'res'; show('res');
  $('rhead').textContent = wp.human ? `${wp.name} wins!` : `${MARBLES[wp.mi].name} wins`;
  $('rlist').innerHTML = st.map((m, k) => { const p = r.f[m.id]; return `<div class="${p.human ? 'me' : ''}"><b>${k + 1}</b><i style="${swatch(MARBLES[p.mi])}"></i><span>${esc(p.human ? p.name + ' · ' + MARBLES[p.mi].name : MARBLES[p.mi].name)}</span><em>${m.state === 2 ? (k ? '+' + ((m.fin - win.fin) / TS).toFixed(2) : (m.fin / TS).toFixed(2) + ' s') : 'still rolling'}</em></div>`; }).join('');
  const all = runs(), i = all.findIndex(x => x.id === G.id); let note = 'All results under protest. Uncle Dave';
  const wt = win.fin / TS; if (i >= 0 && win.state === 2 && (!all[i].best || wt < all[i].best)) { if (all[i].best) note = `A new best time for this run: ${wt.toFixed(2)} s. ` + note; all[i].best = wt; store.set('runs', all); }
  $('rnote').textContent = note;
}
function leave() { const r = G.race; if (!r) return; $('count').style.display = 'none'; loop('roll', 0); if (r.test || G.from === 'ed') editor(); else home(); }
function endTest() { const r = G.race, offs = r.sim.events.filter(e => e.k === 'off').length, st = r.sim.events.filter(e => e.k === 'stall').length; editor(); toast(offs || st ? `Test done: ${offs} flew off, ${st} got stuck. The line at the top says where.` : 'Test done: every marble made it down.', 3600); }

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _dq = new THREE.Quaternion();
function raceFrame(dt) {
  const r = G.race, sim = r.sim, T = r.T, M = sim.M; r.t += dt;
  if (r.phase === 'count') { const n = 3 - Math.floor(r.t / .8); if (n <= 0) { r.phase = 'go'; openGate(sim); $('count').textContent = 'GO!'; setTimeout(() => { if (G.race === r) $('count').style.display = 'none'; }, 700); blip(1040, .35, .35); say(pick(['start2', 'start3']), 3); r.gateT = 0; } else if ($('count').textContent !== String(n)) { $('count').textContent = n; blip(520, .12, .3); } }
  r.acc = Math.min(r.acc + dt * TS, .06); while (r.acc >= STEP) { step(sim); r.acc -= STEP; }
  if (r.phase !== 'count') { r.gateT += dt; world.gate.position.copy(world.gateBase).addScaledVector(world.gateUp, Math.min(1, r.gateT * 5) * 5.2); }
  // marbles
  let vsum = 0, vn = 0;
  for (let k = 0; k < M.length; k++) { const m = M[k], p = r.f[k], me = p.mesh; me.position.set(m.x, m.y, m.z);
    if (m.touch > 0) { p.w.set(m.ny * m.vz - m.nz * m.vy, m.nz * m.vx - m.nx * m.vz, m.nx * m.vy - m.ny * m.vx).divideScalar(R); }
    const w = p.w.length(); if (w > 1e-3) { _a.copy(p.w).divideScalar(w); _dq.setFromAxisAngle(_a, w * dt * TS); me.quaternion.premultiply(_dq); }
    if (m.state !== 1) { const v = Math.hypot(m.vx, m.vy, m.vz); if (m.touch > 0) { vsum += v; vn++; } } }
  // sounds
  const fx = sim.fx; if (vn) { const v = vsum / vn; loop('roll', clamp(v / 140, 0, 1) * .5 * Math.min(1, vn / 3 + .3)); loopRate('roll', clamp(.6 + v / 160, .5, 1.6)); } else loop('roll', 0);
  if (fx.clack > 12) play('clack', clamp(fx.clack / 120, .08, .9), .9 + Math.random() * .3); if (fx.land > 60) play('clack', clamp(fx.land / 200, .2, .8), .45 + Math.random() * .1); else if (fx.knock > 70 && Math.random() < .5) play('clack', clamp(fx.knock / 500, .04, .3), .55);
  if (fx.peg > 20) blip(2300 + Math.random() * 900, .05, clamp(fx.peg / 400, .03, .16), 'sine'); fx.clack = fx.knock = fx.peg = fx.land = 0;
  // the story of the race
  const st = standing(sim), lead = st[0];
  while (r.n < sim.events.length) { const e = sim.events[r.n++], p = r.f[e.m], d = MARBLES[p.mi], nm = p.human ? p.name : d.name;
    if (e.k === 'off') { feed(`${nm} is off the track!`); if (r.phase === 'go') say(d.a !== undefined ? 'fly' + d.a + pick(['a', 'b']) : 'fly' + pick([1, 2, 3]), 2, 5); }
    if (e.k === 'fin') { if (sim.finished === 1) { feed(`${nm} wins!`); say(d.a !== undefined ? 'win' + d.a : 'winx', 3); play('cheer', .6); r.winT = r.t; } else if (sim.finished === 2 && e.t - st[0].fin < .12) say('photo', 2); } }
  if (r.phase === 'go' && sim.raceT > 2.5 && lead.state !== 2) {
    if (lead.id !== r.lead) { r.leadT += dt; if (r.leadT > .7) { const p = r.f[lead.id], d = MARBLES[p.mi]; if (r.lead >= 0) { feed(`${p.human ? p.name : d.name} takes the lead`); say(d.a !== undefined ? 'lead' + d.a + pick(['a', 'b']) : 'leadx' + pick([1, 2]), 2, 5); } r.lead = lead.id; r.leadT = 0; } } else r.leadT = 0;
    if (st.length > 1 && st[1].state !== 2) { const gap = lead.s - st[1].s, d = MARBLES[r.f[lead.id].mi]; if (gap > 70 && lead.id === r.lead) say(d.a !== undefined ? 'ahead' + d.a : 'aheadx', 1, 20); else if (gap < 2.5 && lead.s > T.len * .7) say(pick(['tight1', 'tight2']), 1, 22); }
    if (lead.air > .22 && lead.i >= 0 && !T.solid[lead.i]) say('jump', 1, 12);
  }
  // camera
  const fm = r.cam === 1 && r.me >= 0 ? M[r.me] : (lead.state === 2 ? (st.find(m => m.state !== 2) || lead) : lead); raceCam(dt, fm);
  shadowBox(r.ct.x, 0, r.ct.z, r.cam === 3 ? Math.max(T.box.x1 - T.box.x0, T.box.z1 - T.box.z0) * .6 + 40 : 90);
  r.hudT += dt; if (r.hudT > .25) { r.hudT = 0; hud(); }
  if (sim.finished >= M.length || (r.winT && r.t - r.winT > 28) || sim.done) { r.endT += dt; if (r.endT > (r.test ? 1.2 : 2.4)) { loop('roll', 0); if (r.test) endTest(); else { say(pick(['over1', 'over2']), 1); play('fanfare', .5); results(); } } }
}
function trackCams(T) { const out = []; for (let i = 60; i < T.n - 40; i += 230) { if (T.by[i] < .5) continue; const sd = (out.length % 2 ? 1 : -1), hx = T.nx[i], hz = T.nz[i], l = Math.hypot(hx, hz) || 1; let top = T.py[i]; for (let j = Math.max(0, i - 130); j < Math.min(T.n, i + 130); j += 10) top = Math.max(top, T.py[j]); out.push({ i, s: T.s[i], p: new THREE.Vector3(T.px[i] + hx / l * sd * 40, top + 16, T.pz[i] + hz / l * sd * 40) }); } return out; }
function raceCam(dt, m) {
  const r = G.race, T = r.T; _a.set(m.x, m.y, m.z); const snap = r.snap; r.snap = false;
  if (r.cam === 3) { const b = T.box, ext = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) * .5 + 30, vf = camera.fov * PI / 360, hf = Math.atan(Math.tan(vf) * camera.aspect), d = ext / Math.tan(Math.min(vf, hf));
    r.ct.set((b.x0 + b.x1) / 2, b.y1 * .3, (b.z0 + b.z1) / 2); _b.set(r.ct.x + d * .35, r.ct.y + d * .82, r.ct.z + d * .45); camera.fov = 46; camera.position.lerp(_b, snap ? 1 : 1 - Math.exp(-dt * 3)); camera.lookAt(r.ct); camera.updateProjectionMatrix(); return; }
  if (r.cam === 2 && m.bowl < 0 && !(m.i >= 0 && T.views[T.pc[m.i]])) { if (!r.tcams) r.tcams = trackCams(T); let best = 0, bd = 1e9; r.tcams.forEach((c, k) => { const d = Math.abs(c.s - (m.s + 20)); if (d < bd) { bd = d; best = k; } });
    const c = r.tcams[best]; if (c) { const cut = best !== r.camI; r.camI = best; if (cut || snap) { camera.position.copy(c.p); r.ct.copy(_a); } else r.ct.lerp(_a, 1 - Math.exp(-dt * 7));
      const d = camera.position.distanceTo(r.ct), f = clamp(2 * Math.atan(22 / d) * 180 / PI, 18, 55); camera.fov = cut || snap ? f : lerp(camera.fov, f, 1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix(); camera.lookAt(r.ct); return; } }
  if (r.phase === 'count' || r.gateT < .9) { const gi = T.gateI, k = r.phase === 'count' ? 0 : r.gateT / .9; _a.set(T.px[gi] - T.tx[gi] * 3, T.py[gi] + 1, T.pz[gi] - T.tz[gi] * 3); _b.set(T.px[gi] + T.tx[gi] * 16, T.py[gi] + 11 + T.ty[gi] * 16, T.pz[gi] + T.tz[gi] * 16);
    if (k === 0) { camera.position.lerp(_b, snap ? 1 : 1 - Math.exp(-dt * 3)); r.ct.lerp(_a, snap ? 1 : 1 - Math.exp(-dt * 6)); if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } camera.lookAt(r.ct); r.cd.set(T.tx[gi], 0, T.tz[gi]).normalize(); return; } }
  // some pieces are best watched from one spot: the middle of a spiral, the side of a loop, above a funnel
  const pc = m.bowl >= 0 ? T.bowls[m.bowl].pc : (m.i >= 0 ? T.pc[m.i] : -1), sv = T.views[pc], fast = snap ? 1 : 1 - Math.exp(-dt * 3.2);
  if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); }
  if (m.bowl >= 0) { const B = T.bowls[m.bowl]; _c.set(B.x, B.y0 + 7, B.z).lerp(_a, .3); r.ct.lerp(_c, snap ? 1 : 1 - Math.exp(-dt * 5)); _b.set(B.x - r.cd.x * 27, B.y0 + B.yR + 30, B.z - r.cd.z * 27); camera.position.lerp(_b, fast); camera.lookAt(r.ct); return; }
  if (sv && sv.t === 'sp') { _c.set(sv.x, m.y, sv.z).lerp(_a, .35); r.ct.lerp(_c, snap ? 1 : 1 - Math.exp(-dt * 5)); _b.set(sv.x - r.cd.x * sv.rm * .75, sv.y + sv.rm * 1.25 + 14, sv.z - r.cd.z * sv.rm * .75); camera.position.lerp(_b, fast); camera.lookAt(r.ct); return; }
  if (sv && sv.t === 'lp' && m.i >= 0 && (T.by[m.i] < .93 || Math.hypot(m.x - sv.cx, m.z - sv.cz) < 26)) { _c.set(sv.cx, sv.cy, sv.cz).lerp(_a, .55); r.ct.lerp(_c, snap ? 1 : 1 - Math.exp(-dt * 6)); _b.set(sv.x, sv.y, sv.z); camera.position.lerp(_b, fast); camera.lookAt(r.ct); return; }
  // otherwise follow: behind and above, turning with the run, and never down among the posts of the run behind
  const i = m.i >= 0 ? Math.min(T.n - 1, m.i + 14) : -1; if (i >= 0) { _b.set(T.tx[i], 0, T.tz[i]); if (T.by[i] < .5) _b.set(0, 0, 0); if (_b.lengthSq() > .05) { _b.normalize(); r.cd.lerp(_b, snap ? 1 : 1 - Math.exp(-dt * 1.7)).normalize(); } }
  const tall = camera.aspect < 1, back = tall ? 23 : 26, up = tall ? 14 : 12;
  _c.copy(_a).addScaledVector(r.cd, 5); _c.y += 1; r.ct.lerp(_c, snap ? 1 : 1 - Math.exp(-dt * 9));
  _b.copy(r.ct).addScaledVector(r.cd, -back); _b.y += up; if (_b.y < 4) _b.y = 4;
  if (m.i >= 0) { const r0 = T.runs[T.run[m.i]][0]; for (let j = Math.max(r0, m.i - Math.round((back + 8) / DS)); j < m.i; j += 6) if (T.py[j] + 7 > _b.y) _b.y = T.py[j] + 7; }
  camera.position.lerp(_b, snap ? 1 : 1 - Math.exp(-dt * (r.gateT < 2.5 ? 2.2 : 4.5))); camera.lookAt(r.ct);
}

// ---------------------------------------------------------------- every frame
let last = performance.now(), fpsT = 0, fpsN = 0;
function frame(now) {
  if (!window.__arStop) requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; tick(window.__arDt || dt);
  fpsT += dt; fpsN++; if (fpsT > 3) { const fps = fpsN / fpsT; fpsT = fpsN = 0; if (!window.__arStop && Q.high && fps < 26 && ++Q.slow >= 2) setQuality(false); }
}
function tick(dt) {
  annTick();
  if (G.mode === 'race') raceFrame(dt);
  else {
    if (G.mode === 'home' || G.mode === 'res') ed.az2 += dt * .12;
    if (G.mode === 'res' && G.race) { const T = G.race.T, i = T.n - 40; ed.tgt2.set(T.px[i], T.py[i] + 1, T.pz[i]); ed.dist2 = 46; ed.el2 = .55; const sim = G.race.sim; G.race.acc = Math.min(G.race.acc + dt, .06); while (G.race.acc >= STEP) { step(sim); G.race.acc -= STEP; } sim.M.forEach((m, k) => G.race.f[k].mesh.position.set(m.x, m.y, m.z)); shadowBox(T.px[i], 0, T.pz[i], 90); }
    const k = 1 - Math.exp(-dt * 7); ed.az = lerp(ed.az, ed.az2, k); ed.el = lerp(ed.el, ed.el2, k); ed.dist = lerp(ed.dist, ed.dist2, k); ed.tgt.lerp(ed.tgt2, k);
    const ce = Math.cos(ed.el); camera.position.set(ed.tgt.x + Math.sin(ed.az) * ce * ed.dist, Math.max(3, ed.tgt.y + Math.sin(ed.el) * ed.dist), ed.tgt.z + Math.cos(ed.az) * ce * ed.dist);
    if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } camera.lookAt(ed.tgt);
  }
  if (!window.__arSkip) renderer.render(scene, camera);
}

// ---------------------------------------------------------------- fingers on the builder
const ptr = new Map(); let tap = null, pinch = 0, mid = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
canvas.addEventListener('pointerdown', e => { if (G.mode !== 'ed' && G.mode !== 'home') return; canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); tap = ptr.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; pinch = 0; $('edhint').style.display = 'none'; });
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptr.size === 1) { ed.az2 -= dx * .0065; ed.el2 = clamp(ed.el2 + dy * .005, .06, 1.5); if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 9) tap = null; }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    if (pinch) { ed.dist2 = clamp(ed.dist2 * pinch / d, 40, 2600); const k = ed.dist2 / window.innerHeight * .9; _a.setFromMatrixColumn(camera.matrix, 0); _b.setFromMatrixColumn(camera.matrix, 1); ed.tgt2.addScaledVector(_a, -(mx - mid.x) * k).addScaledVector(_b, (my - mid.y) * k); ed.tgt2.y = clamp(ed.tgt2.y, 0, 400); }
    pinch = d; mid = { x: mx, y: my }; tap = null; }
});
const up = e => { ptr.delete(e.pointerId); pinch = 0; if (tap && G.mode === 'ed' && performance.now() - tap.t < 400 && world) {
  ndc.set(tap.x / window.innerWidth * 2 - 1, -(tap.y / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(world.pickable, false)[0];
  if (hit && hit.face) { const pc = Math.round(hit.object.geometry.attributes.pc.getX(hit.face.a)); select(pc >= 1 && pc <= G.pieces.length ? pc - 1 : -1, false); } else if (G.sel >= 0) select(-1); } tap = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { if (G.mode !== 'ed') return; e.preventDefault(); ed.dist2 = clamp(ed.dist2 * Math.exp(e.deltaY * .0012), 40, 2600); }, { passive: false });

// ---------------------------------------------------------------- buttons
const on = (id, fn) => $(id).addEventListener('click', fn);
on('bnew', () => newRun([newPiece('st'), newPiece('cv'), newPiece('st')], 'My run ' + (runs().length + 1)));
on('brand', () => newRun(goodRandom(), 'Surprise run ' + (runs().length + 1)));
function goodRandom() { let best = null; for (let k = 0; k < 12; k++) { const p = randomRun(), T = buildTrack(p, { n: 8 }); if (!T.clash.length) { best = p; const c = check(T, 6, 7, 90); if (!Object.keys(c.stalls).length && Object.keys(c.offs).length < 2) break; } } return best || unpack(TEMPLATES[0].p); }
$('home').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.race || d.edit) { const rec = runs().find(r => r.id === (d.race || d.edit)); if (!rec) return; if (d.edit) openRun(rec); else { G.pieces = unpack(rec.p); G.name = rec.name; G.id = rec.id; G.from = 'home'; rebuild(false); setupSheet(); $('setup').classList.add('on'); } }
  if (d.tr !== undefined) { const t = TEMPLATES[+d.tr]; G.pieces = unpack(t.p); G.name = t.name; G.id = null; G.from = 'home'; rebuild(false); G.homeT = null; fitCam(); setupSheet(); $('setup').classList.add('on'); }
  if (d.te !== undefined) openRun({ p: TEMPLATES[+d.te].p, name: TEMPLATES[+d.te].name }, true); });
on('edback', () => { saveRun(); home(); });
$('edname').addEventListener('input', e => { G.name = e.target.value.slice(0, 28) || 'My run'; saveRun(); });
$('strip').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i !== undefined) select(+b.dataset.i === G.sel ? -1 : +b.dataset.i); else { select(-1); lookAt(b.dataset.fix === '0' ? 0 : G.pieces.length + 1); } });
$('opts').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b || G.sel < 0) return; G.pieces[G.sel][b.dataset.k] = +b.dataset.v; changed(true); });
on('mvl', () => { const i = G.sel; if (i > 0) { [G.pieces[i - 1], G.pieces[i]] = [G.pieces[i], G.pieces[i - 1]]; G.sel = i - 1; changed(true); } });
on('mvr', () => { const i = G.sel; if (i >= 0 && i < G.pieces.length - 1) { [G.pieces[i + 1], G.pieces[i]] = [G.pieces[i], G.pieces[i + 1]]; G.sel = i + 1; changed(true); } });
on('dup', () => { const i = G.sel; if (i >= 0 && G.pieces.length < 60) { G.pieces.splice(i + 1, 0, { ...G.pieces[i] }); G.sel = i + 1; changed(true); } });
on('del', () => { const i = G.sel; if (i >= 0) { G.pieces.splice(i, 1); G.sel = -1; changed(); } });
on('edmsg', () => { if (G.rep && G.rep.go !== undefined) { const pc = G.rep.go; if (pc >= 1 && pc <= G.pieces.length) select(pc - 1); else lookAt(pc); } });
on('badd', () => { $('palgrid').innerHTML = ORDER.map(t => `<button data-t="${t}">${icon(t)}${PIECES[t].name}</button>`).join(''); $('pal').classList.add('on'); });
$('palgrid').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('pal').classList.remove('on'); addPiece(b.dataset.t); });
on('palx', () => $('pal').classList.remove('on'));
on('btest', () => { saveRun(); G.from = 'ed'; startRace([0, 1, 2, 3, 4, 5].map(mi => ({ mi, name: MARBLES[mi].name, human: false })), true); });
on('brace', () => { saveRun(); if (G.T.clash.length) { toast('Two pieces run into each other. Fix that first.'); return; } G.from = 'ed'; setupSheet(); $('setup').classList.add('on'); });
on('edmore', () => { setupSheet(); $('more').classList.add('on'); }); on('mx', () => $('more').classList.remove('on'));
on('mrand', () => { $('more').classList.remove('on'); ask('Swap this run for a surprise one?', 'Yes, surprise me', 'Keep mine', () => { G.pieces = goodRandom(); G.sel = -1; changed(); }); });
on('mclear', () => { $('more').classList.remove('on'); ask('Take every piece out and start over?', 'Start over', 'Keep it', () => { G.pieces = []; G.sel = -1; changed(); }); });
on('mdel', () => { $('more').classList.remove('on'); ask(`Delete "${G.name}" for good?`, 'Delete it', 'Keep it', () => { store.set('runs', runs().filter(r => r.id !== G.id)); G.id = null; G.mode = 'x'; home(); }); });
on('mshare', async () => { const url = location.origin + location.pathname + '?run=' + pack(G.pieces) + '&name=' + encodeURIComponent(G.name); $('more').classList.remove('on');
  try { if (navigator.share) await navigator.share({ title: 'Aggie Run Builder', text: `Race on my marble run, "${G.name}"`, url }); else { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in a text or an email.'); } } catch (e) { if (e && e.name !== 'AbortError') toast('Could not share from here.'); } });
const placeTap = e => { const b = e.target.closest('button[data-place]'); if (!b) return; setPlace(b.dataset.place); store.set('place', placeKey); setupSheet(); };
$('places').addEventListener('click', placeTap); $('places2').addEventListener('click', placeTap);
$('players').addEventListener('click', e => { const x = e.target.closest('button[data-px]'); if (x) { G.players.splice(+x.dataset.px, 1); G.active = 0; setupSheet(); return; } const r = e.target.closest('.prow'); if (r && +r.dataset.p !== G.active && e.target.tagName !== 'INPUT') { G.active = +r.dataset.p; setupSheet(); } });
$('players').addEventListener('focusin', e => { const i = e.target.dataset.pn; if (i !== undefined && +i !== G.active) { G.active = +i; document.querySelectorAll('.prow').forEach((r, k) => r.classList.toggle('on', k === G.active)); } });
$('players').addEventListener('input', e => { const i = e.target.dataset.pn; if (i !== undefined) { G.players[+i].name = e.target.value.slice(0, 14); store.set('players', G.players); } });
on('padd', () => { const free = MARBLES.findIndex((d, i) => !G.players.some(p => p.mi === i)); G.players.push({ name: 'Friend ' + G.players.length, mi: Math.max(0, free) }); G.active = G.players.length - 1; setupSheet(); });
$('mgrid').addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; const mi = +b.dataset.m, other = G.players.findIndex((p, i) => p.mi === mi && i !== G.active); if (other >= 0) G.players[other].mi = G.players[G.active].mi; G.players[G.active].mi = mi; setupSheet(); });
on('cminus', () => { G.comp--; setupSheet(); }); on('cplus', () => { G.comp++; setupSheet(); });
on('sgo', () => { G.players.forEach((p, i) => { if (!p.name.trim()) p.name = 'Player ' + (i + 1); }); startRace(field(), false); });
on('sx', () => { $('setup').classList.remove('on'); if (G.mode !== 'res' && G.from === 'home') { G.homeT = null; home(); } });
on('hcam', () => { const r = G.race; if (!r) return; do { r.cam = (r.cam + 1) % 4; } while (r.cam === 1 && r.me < 0); r.snap = true; r.camI = -1; if (!r.test) store.set('cam', r.cam); feed(CAMS[r.cam]); });
on('hquit', () => { const r = G.race; if (!r) return; if (r.test) leave(); else ask('Leave this race?', 'Leave', 'Keep watching', leave); });
on('ragain', () => { const f = G.race.f.map(p => ({ mi: p.mi, name: p.name, human: p.human })); startRace(f, false); });
on('rmarb', () => { setupSheet(); $('setup').classList.add('on'); });
on('redit', () => { if (!G.id) { G.id = 'r' + Date.now().toString(36); G.name += ' (mine)'; } editor(); });
on('rhome', () => { G.race = null; G.homeT = null; home(); });
on('bhow', () => $('how').classList.add('on')); on('howx', () => $('how').classList.remove('on'));
document.querySelectorAll('.bsnd').forEach(b => b.addEventListener('click', () => { SFX.on = !SFX.on; store.set('snd', SFX.on); if (SFX.master) SFX.master.gain.value = SFX.on ? 1 : 0; sndLabels(); }));
document.querySelectorAll('.bann').forEach(b => b.addEventListener('click', () => { ANN.on = !ANN.on; store.set('ann', ANN.on); sndLabels(); }));
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s && s.id !== 'ask' && s.id !== 'setup') s.classList.remove('on'); }));
window.addEventListener('keydown', e => { if (e.key === 'Escape') { const open = document.querySelector('.sheet.on'); if (open) { if (open.id === 'setup') $('sx').click(); else open.classList.remove('on'); } else if (G.mode === 'race') $('hquit').click(); else if (G.mode === 'ed') $('edback').click(); } });

// ---------------------------------------------------------------- start
setPlace(store.get('place', 'kitchen')); resize();
const qs = new URLSearchParams(location.search), shared = qs.get('run') ? unpack(qs.get('run')) : null;
home();
if (shared && shared.length) { history.replaceState(null, '', location.pathname); newRun(shared, (qs.get('name') || 'A run someone sent').slice(0, 28)); toast('Here is the run you were sent. Test it or race on it.', 3600); }
$('load').style.display = 'none';
window.__ar = { G, ed, tick, frame, renderer, scene, camera, startRace, editor, home, select, addPiece, setPlace, meshes, MARBLES, get world() { return world; }, field, results, setQuality };
requestAnimationFrame(frame);
