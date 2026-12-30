// Aggie Run Builder. Build a marble board section by section, test it, edit it, and race marbles down it. Nobody steers.
// The board and the marbles' motion come from board.js and sim.js; this file draws them, runs the builder and the races.
import * as THREE from './three.module.min.js';
import { R, HW, TILT, RAILW, RAILH, PIECES, ORDER, MAXP, buildBoard, pack, unpack, newPiece, TEMPLATES, randomRun, secAt } from './board.js';
import { makeSim, step, openGate, standing, check, STEP } from './sim.js';

export const BUILD = 'ar-v5';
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
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .6, 9000);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 0.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe6c4, 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5); scene.add(fill);
let viewShift = 0;
function resize() {
  const w = window.innerWidth, h = window.innerHeight; renderer.setPixelRatio(Q.high ? Q.dpr : Math.min(Q.dpr, 1.25)); renderer.setSize(w, h, false);
  camera.aspect = w / h; if (viewShift) camera.setViewOffset(w, h, 0, viewShift, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 300));
function shadowBox(cx, cy, cz, half) {
  const d = PLACE.sun; sun.position.set(cx + d[0] * 300, cy + d[1] * 300, cz + d[2] * 300); sun.target.position.set(cx, cy, cz);
  const c = sun.shadow.camera; if (c.right !== half) { c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 10; c.far = 800; c.updateProjectionMatrix(); }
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

// ---------------------------------------------------------------- the workshop the board stands in
const PLACE = { sun: [.36, .86, -.36] };
const BG_R = 2600, BG_H = PI * BG_R * 9 / 21;
const backdrop = new THREE.Mesh(new THREE.CylinderGeometry(BG_R, BG_R, BG_H, 72, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, toneMapped: false, color: 0xd8d8d8 })); scene.add(backdrop); backdrop.position.y = BG_H * .1;
const ground = new THREE.Mesh(new THREE.CircleGeometry(BG_R, 64), new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0, envMapIntensity: .25 })); ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);
{ const uv = ground.geometry.attributes.uv, p = ground.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 90, p.getY(i) / 90); }
let envRT = null;
function setPlace() {
  const pano = tex('bg-workshop', () => flatTex('#2a2420', '#3a3028'), { ws: THREE.MirroredRepeatWrapping, wt: THREE.ClampToEdgeWrapping, rep: [2, 1], onload: () => makeEnv(pano) });
  backdrop.material.map = pano; backdrop.material.needsUpdate = true;
  ground.material.map = tex('mat', () => flatTex('#232326', '#34343a'), { ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping }); ground.material.needsUpdate = true;
  scene.background = new THREE.Color(0x15110e); scene.fog = new THREE.Fog(0x1a1512, BG_R * .22, BG_R * 1.05);
  sun.color.set(0xffe6c4); sun.intensity = 3.1; hemi.intensity = .62; hemi.color.set(0xd9dee8); hemi.groundColor.set(0x4a3a2c); fill.intensity = .45; renderer.toneMappingExposure = 1.08;
  makeEnv(pano);
}
function makeEnv(pano) { // what the shiny things reflect: the dim room, wrapped round, with work lamps and a window or two
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#6a6058'); gr.addColorStop(.3, '#3a322c'); gr.addColorStop(.55, '#241e1a'); gr.addColorStop(1, '#0c0a09'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const im = pano.image; if (im && pano.userData.real) { try { g.globalAlpha = .9; g.drawImage(im, 0, 150, 512, 220); g.save(); g.translate(1024, 0); g.scale(-1, 1); g.drawImage(im, 0, 150, 512, 220); g.restore(); g.globalAlpha = 1; } catch (e) {} }
  const spot = (x, y, r, a) => { const sg = g.createRadialGradient(x, y, 2, x, y, r); sg.addColorStop(0, `rgba(255,255,255,${a})`); sg.addColorStop(.35, `rgba(255,244,220,${a * .8})`); sg.addColorStop(1, 'rgba(255,244,220,0)'); g.fillStyle = sg; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  spot(300, 70, 90, 1); spot(820, 110, 60, .9); g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(560, 40, 150, 70); g.fillStyle = 'rgba(235,242,255,.8)'; g.fillRect(60, 60, 90, 120); g.fillRect(900, 30, 70, 50);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t); if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; t.dispose(); pm.dispose();
}

// ---------------------------------------------------------------- marbles: ten solid colours, glossy as glass
const MARBLES = [
  { id: 'white', name: 'White', c: 0xf2f0e9 }, { id: 'orange', name: 'Orange', c: 0xf47a12 }, { id: 'purple', name: 'Purple', c: 0x7438c2 }, { id: 'green', name: 'Green', c: 0x25a838, a: 1 }, { id: 'yellow', name: 'Yellow', c: 0xf6cf10 },
  { id: 'red', name: 'Red', c: 0xd9221c }, { id: 'pink', name: 'Pink', c: 0xf597c2 }, { id: 'blue', name: 'Blue', c: 0x1b7ce0, a: 0 }, { id: 'black', name: 'Black', c: 0x121214 }, { id: 'magenta', name: 'Magenta', c: 0xd41c8c },
];
MARBLES.forEach(d => { d.ui = '#' + new THREE.Color(d.c).getHexString(); d.dk = '#' + new THREE.Color(d.c).multiplyScalar(.3).getHexString(); });
const sphereGeo = new THREE.SphereGeometry(R, 44, 30);
const boardG = new THREE.Group(); scene.add(boardG);
const meshes = MARBLES.map(def => { const m = new THREE.Mesh(sphereGeo, new THREE.MeshPhysicalMaterial({ color: def.c, roughness: .09, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.3, specularIntensity: 1 })); m.castShadow = true; m.visible = false; boardG.add(m); return m; });
function setQuality(high) { if (Q.high === high) return; Q.high = high; store.set('low', high ? 0 : 1); sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } resize(); }

// ---------------------------------------------------------------- the board, drawn
const BASE = 6, FW = HW + RAILW, SC = { lam: 110, pine: 26, burn: 22, carbon: 6.5, checker: 8, checkerDecal: 8, paint: 10, decal: 10, clear: 10, clearTop: 10 };
const MAT = {};
function checkerTex() { const t = canvasTex(64, 64, (g) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#141416'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.anisotropy = 8; return t; }
function discTex() { return canvasTex(512, 512, (g) => { g.fillStyle = '#d9c9a4'; g.fillRect(0, 0, 512, 512); g.translate(256, 256); const cols = ['#d42a22', '#2463d8', '#f4c513', '#2f9d3c', '#f28316', '#f2efe6', '#19191b'];
  for (let i = 0; i < 46; i++) { const r = 30 + (i * 37) % 215, a0 = (i * 2.399) % 6.283, len = .25 + ((i * 7) % 10) / 10 * 1.1; g.strokeStyle = cols[i % cols.length]; g.globalAlpha = .75; g.lineWidth = 3 + (i % 4) * 2.5; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r, a0, a0 + len); g.stroke(); }
  g.globalAlpha = .5; for (let r = 20; r < 250; r += 9) { g.strokeStyle = r % 2 ? '#bfae88' : '#e8dcbc'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } }); }
function mats() {
  if (MAT.lam) return MAT;
  const mr = { ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping }, lam = tex('lam', () => flatTex('#cdc5b6', '#a59c8a'), mr), pine = tex('pine', woodFallback, mr), burn = tex('burn', woodFallback, mr), carbon = tex('carbon', () => flatTex('#1b1b1d', '#39393d'), {}), ck = checkerTex();
  MAT.lam = new THREE.MeshPhysicalMaterial({ map: lam, roughness: .5, clearcoat: .3, clearcoatRoughness: .42, envMapIntensity: .6 });
  MAT.pine = new THREE.MeshStandardMaterial({ map: pine, bumpMap: pine, bumpScale: .25, roughness: .7, envMapIntensity: .4 });
  MAT.burn = new THREE.MeshStandardMaterial({ map: burn, bumpMap: burn, bumpScale: .45, roughness: .76, envMapIntensity: .35 });
  MAT.carbon = new THREE.MeshPhysicalMaterial({ map: carbon, roughness: .32, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1 });
  MAT.paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: .95 });
  MAT.decal = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .32, clearcoat: .9, clearcoatRoughness: .1, envMapIntensity: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.checker = new THREE.MeshPhysicalMaterial({ map: ck, roughness: .28, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .9 });
  MAT.checkerDecal = new THREE.MeshPhysicalMaterial({ map: ck, roughness: .3, clearcoat: .9, clearcoatRoughness: .1, envMapIntensity: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.clear = new THREE.MeshPhysicalMaterial({ color: 0xdff2f8, transparent: true, opacity: .26, roughness: .03, envMapIntensity: 1.7, side: THREE.DoubleSide, depthWrite: false });
  MAT.clearTop = new THREE.MeshPhysicalMaterial({ color: 0xf2fbff, transparent: true, opacity: .72, roughness: .1, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  MAT.gloss = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .2, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1 });
  MAT.rubber = new THREE.MeshStandardMaterial({ color: 0xc8261e, roughness: .55, envMapIntensity: .5 });
  MAT.steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: .3, metalness: 1, envMapIntensity: 1.1 });
  MAT.grass = new THREE.MeshStandardMaterial({ color: 0x3c8f36, roughness: .9, envMapIntensity: .3 });
  MAT.disc = new THREE.MeshStandardMaterial({ map: discTex(), roughness: .55, envMapIntensity: .5 });
  MAT.glow = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .92, depthTest: false });
  MAT.bad = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: .92, depthTest: false });
  return MAT;
}
function accs() { const all = {}; return { all, get: name => all[name] || (all[name] = { pos: [], nor: [], uv: [], col: [], idx: [] }) }; }
function accGeo(a) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2)); if (a.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(a.col, 3)); g.setIndex(a.idx); return g; }
// four corners and their normals (one, or one each); the picture is laid on by where the face is, so wood grain runs the right way
function quad(A, sc, p, n, col, uv) {
  const b = A.pos.length / 3, one = typeof n[0] === 'number';
  for (let k = 0; k < 4; k++) { const q = p[k], nn = one ? n : n[k]; A.pos.push(q[0], q[1], q[2]); A.nor.push(nn[0], nn[1], nn[2]);
    if (uv) A.uv.push(uv[k][0], uv[k][1]); else { const ax = Math.abs(nn[0]), ay = Math.abs(nn[1]), az = Math.abs(nn[2]); if (ay >= ax && ay >= az) A.uv.push(q[0] / sc, q[2] / sc); else if (ax >= az) A.uv.push(q[1] / sc, q[2] / sc); else A.uv.push(q[0] / sc, q[1] / sc); }
    if (col) A.col.push(col.r, col.g, col.b); }
  const n0 = one ? n : n[0], ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2], vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
  if ((uy * vz - uz * vy) * n0[0] + (uz * vx - ux * vz) * n0[1] + (ux * vy - uy * vx) * n0[2] >= 0) A.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); else A.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
}
function box(A, sc, x0, x1, y0, y1, z0, z1, col) {
  quad(A, sc, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], col); quad(A, sc, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], col);
  quad(A, sc, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0], col); quad(A, sc, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], col);
  quad(A, sc, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], col); quad(A, sc, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], col);
}
function flat(A, sc, pts, y, col) { // a flat shape lying at height y, facing up
  const b = A.pos.length / 3; for (const q of pts) { A.pos.push(q[0], y, q[1]); A.nor.push(0, 1, 0); A.uv.push(q[0] / sc, q[1] / sc); if (col) A.col.push(col.r, col.g, col.b); }
  for (const t of THREE.ShapeUtils.triangulateShape(pts.map(q => new THREE.Vector2(q[0], q[1])), [])) { const a = pts[t[0]], c = pts[t[1]], d = pts[t[2]]; if ((c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]) >= 0) A.idx.push(b + t[0], b + t[1], b + t[2]); else A.idx.push(b + t[0], b + t[2], b + t[1]); }
}
function addPoly(W, P) { // a block: its top, an eased edge round the top, and its sides
  const top = P.top, isC = top[0] === '#', tn = isC ? 'paint' : top === 'clear' ? 'clearTop' : top, sn = top === 'burn' ? 'burn' : top === 'clear' ? 'clear' : 'pine';
  const T = W.get(tn), S = W.get(sn), pts = P.pts, n = pts.length, y0 = P.base, y1 = P.base + P.h, bv = Math.min(P.bev, P.h * .5), c = isC ? new THREE.Color(top) : null, tsc = SC[tn], ssc = SC[sn];
  const en = [], mit = []; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; en.push([dz / l, -dx / l]); }
  for (let i = 0; i < n; i++) { const p = en[(i + n - 1) % n], q = en[i]; let mx = p[0] + q[0], mz = p[1] + q[1]; const l = Math.hypot(mx, mz); if (l < 1e-6) { mx = q[0]; mz = q[1]; } else { mx /= l; mz /= l; } mit.push([mx, mz, Math.max(.45, mx * q[0] + mz * q[1])]); }
  const inn = bv > 0 ? pts.map((p, i) => [p[0] - mit[i][0] * bv / mit[i][2], p[1] - mit[i][1] * bv / mit[i][2]]) : pts;
  flat(T, tsc, inn, y1, c);
  let per = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = pts[i], d = pts[j], len = Math.hypot(d[0] - a[0], d[1] - a[1]); if (Math.abs(a[0]) >= HW && Math.abs(d[0]) >= HW) { per += len; continue; }
    const e = en[i], si = mit[i][0] * e[0] + mit[i][1] * e[1] > .92 ? mit[i] : e, sj = mit[j][0] * e[0] + mit[j][1] * e[1] > .92 ? mit[j] : e;
    if (bv > 0) quad(T, tsc, [[inn[i][0], y1, inn[i][1]], [inn[j][0], y1, inn[j][1]], [d[0], y1 - bv, d[1]], [a[0], y1 - bv, a[1]]], [[si[0] * .7, .72, si[1] * .7], [sj[0] * .7, .72, sj[1] * .7], [sj[0] * .7, .72, sj[1] * .7], [si[0] * .7, .72, si[1] * .7]], c);
    quad(S, ssc, [[a[0], y1 - bv, a[1]], [d[0], y1 - bv, d[1]], [d[0], y0, d[1]], [a[0], y0, a[1]]], [[si[0], 0, si[1]], [sj[0], 0, sj[1]], [sj[0], 0, sj[1]], [si[0], 0, si[1]]], null, [[(y1 - bv) / ssc, per / ssc], [(y1 - bv) / ssc, (per + len) / ssc], [y0 / ssc, (per + len) / ssc], [y0 / ssc, per / ssc]]);
    per += len; }
}
function dome(A, sc, x, y, z, r, h) { // a low rounded hill that swells out of the wood it sits on, the grain running on across it
  const b = A.pos.length / 3, NR = 8, NS = 24;
  for (let i = 0; i <= NR; i++) { const q = i / NR, yy = h * Math.pow(Math.cos(q * PI / 2), 2), sl = h * PI / 2 * Math.sin(q * PI) / r; for (let j = 0; j <= NS; j++) { const t = j / NS * PI * 2, ct = Math.cos(t), st = Math.sin(t), px = x + r * q * ct, pz = z + r * q * st, l = Math.hypot(sl, 1); A.pos.push(px, y + yy, pz); A.nor.push(sl * ct / l, 1 / l, sl * st / l); A.uv.push(px / sc, pz / sc); } }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = b + i * (NS + 1) + j, c = a + NS + 1; A.idx.push(a, a + 1, c, a + 1, c + 1, c); }
}
function tuftGeo() { const pos = [], nor = [], idx = [], m = new THREE.Matrix4(), e = new THREE.Euler(), cone = new THREE.ConeGeometry(.085, 1, 4, 1, true);
  for (let k = 0; k < 9; k++) { const a = k * 2.4, tilt = k ? .25 + (k % 3) * .18 : 0, h = .7 + (k % 4) * .16; e.set(Math.cos(a) * tilt, 0, Math.sin(a) * tilt); m.makeRotationFromEuler(e); const g = cone.clone(); g.scale(1, h, 1); g.translate(0, h / 2, 0); g.applyMatrix4(m); g.translate(Math.sin(a) * tilt * .25, 0, -Math.cos(a) * tilt * .25);
    const b = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(b + i); g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out; }
const GEO = {};
function geos() { if (GEO.cyl) return GEO; GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 24); GEO.cap = new THREE.CylinderGeometry(1, 1, 1, 24); GEO.ring = new THREE.TorusGeometry(1, .14, 10, 30); GEO.ring.rotateX(PI / 2);
  GEO.dome = new THREE.SphereGeometry(1, 24, 10, 0, PI * 2, 0, PI / 2); { const uv = GEO.dome.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * .8); } GEO.tuft = tuftGeo(); GEO.tube = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true);
  for (const k in GEO) GEO[k].userData.keep = true; return GEO; }
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c1 = new THREE.Color();
const bw = (x, h, z, out) => out.set(x, h, z).applyMatrix4(boardG.matrixWorld); // a spot on the board, as a spot in the room
let world = null;
function buildWorld(B) {
  if (world) { boardG.remove(world.g); scene.remove(world.legs); for (const grp of [world.g, world.legs]) grp.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); }
  const M = mats(), GG = geos(), g = new THREE.Group(), W = accs(), L = B.len, d = new THREE.Object3D();
  // the board itself: laminate floor on a pine base, a rail down each side, a board across each end
  quad(W.get('lam'), SC.lam, [[-HW, 0, 0], [HW, 0, 0], [HW, 0, L], [-HW, 0, L]], [0, 1, 0]);
  const pine = W.get('pine'); box(pine, SC.pine, -FW, FW, -1.7, -.02, -RAILW, L + RAILW);
  box(pine, SC.pine, -FW, -HW, -.02, RAILH, -RAILW, L + RAILW); box(pine, SC.pine, HW, FW, -.02, RAILH, -RAILW, L + RAILW); box(pine, SC.pine, -HW, HW, -.02, RAILH, -RAILW, 0); box(pine, SC.pine, -HW, HW, -.02, RAILH, L, L + RAILW);
  const seam = new THREE.Color('#857c6c'); for (const s of B.secs) if (s.y0 > 0) quad(W.get('decal'), 10, [[-HW, .006, s.y0 - .07], [HW, .006, s.y0 - .07], [HW, .006, s.y0 + .07], [-HW, .006, s.y0 + .07]], [0, 1, 0], seam);
  for (const P of B.polys) addPoly(W, P);
  for (const o of B.mounds) dome(W.get('burn'), SC.burn, o.x, o.h + .005, o.y, o.r * 1.12, Math.min(2.1, o.r * .34));
  const dk = {}; for (const D of B.decals) { const k = dk[D.sec] = (dk[D.sec] || 0) + 1, ck = D.col === 'checker'; flat(W.get(ck ? 'checkerDecal' : 'decal'), ck ? SC.checker : 10, D.pts, .01 + k * .005, ck ? null : new THREE.Color(D.col)); }
  // trestles: a beam under the board every so often, and legs down to the bench
  const legs = new THREE.Group(), LA = { pos: [], nor: [], uv: [], col: [], idx: [] }, sin = Math.sin(TILT), cos = Math.cos(TILT), y00 = BASE + L * sin;
  const stations = [8]; for (let z = 120; z < L - 60; z += 120) stations.push(z); stations.push(L - 8);
  for (const z of stations) { box(pine, SC.pine, -FW - 1.5, FW + 1.5, -4.2, -1.7, z - 2, z + 2); for (const sx of [-1, 1]) { const wy = y00 - 4.2 * cos - z * sin, wz = -4.2 * sin + z * cos; if (wy > 1) box(LA, SC.pine, sx * (FW - 3) - 1.8, sx * (FW - 3) + 1.8, 0, wy + .3, wz - 1.8, wz + 1.8); } }
  const lm = new THREE.Mesh(accGeo(LA), M.pine); lm.castShadow = lm.receiveShadow = true; legs.add(lm);
  for (const name in W.all) { const a = W.all[name]; if (!a.idx.length) continue; const me = new THREE.Mesh(accGeo(a), M[name]); const cl = name === 'clear' || name === 'clearTop'; me.castShadow = !cl && name !== 'decal' && name !== 'checkerDecal' && name !== 'lam'; me.receiveShadow = !cl; if (cl) me.renderOrder = 3; g.add(me); }
  // round things, drawn many at once
  const inst = (geo, mat, list, place, colour) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, k) => { d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); place(o, k); d.updateMatrix(); im.setMatrixAt(k, d.matrix); if (colour) im.setColorAt(k, _c1.set(colour(o, k))); }); im.castShadow = mat !== M.clear; im.receiveShadow = true; if (mat === M.clear) im.renderOrder = 3; g.add(im); return im; };
  const pegs = B.pegs.filter(p => p.kind === 'peg'), bumps = B.pegs.filter(p => p.kind === 'bumper'), clears = B.pegs.filter(p => p.kind === 'clear');
  inst(GG.cyl, M.pine, pegs, o => { d.position.set(o.x, o.h / 2, o.y); d.scale.set(o.r, o.h, o.r); }); inst(GG.cap, M.gloss, pegs, o => { d.position.set(o.x, o.h + .06, o.y); d.scale.set(o.r * .74, .14, o.r * .74); }, o => o.cap);
  inst(GG.cyl, M.gloss, bumps, o => { d.position.set(o.x, o.h / 2, o.y); d.scale.set(o.r - .55, o.h, o.r - .55); }, o => o.cap); inst(GG.ring, M.rubber, bumps, o => { d.position.set(o.x, 1, o.y); d.scale.set(o.r - .24, 2.2, o.r - .24); }); inst(GG.cap, M.steel, bumps, o => { d.position.set(o.x, o.h + .05, o.y); d.scale.set(.5, .12, .5); });
  inst(GG.tube, M.clear, clears, o => { d.position.set(o.x, o.h / 2, o.y); d.scale.set(o.r, o.h, o.r); }); inst(GG.ring, M.clearTop, clears, o => { d.position.set(o.x, o.h, o.y); d.scale.set(o.r - .1, .7, o.r - .1); });
  inst(GG.cap, M.gloss, B.dots, o => { d.position.set(o.x, o.h + .03, o.y); d.scale.set(o.r, .06, o.r); }, o => o.col);

  inst(GG.tuft, M.grass, B.tufts, (o, k) => { d.position.set(o.x, o.h, o.y); d.scale.set(o.s * 1.9, o.s * 1.5, o.s * 1.9); d.rotation.y = k * 2.1; });
  // turntables: the disc that spins, a steel hub, and a clear lid over it
  const discs = B.zones.map(z => { const m = new THREE.Mesh(new THREE.CircleGeometry(z.r - .08, 72), M.disc); m.rotation.x = -PI / 2; m.position.set(z.x, .025, z.y); m.receiveShadow = true; g.add(m);
    const hub = new THREE.Mesh(GG.cap, M.steel); hub.scale.set(.7, .2, .7); hub.position.set(z.x, .1, z.y); g.add(hub);
    const lid = new THREE.Mesh(new THREE.CircleGeometry(z.r + .35, 72), M.clear); lid.rotation.x = -PI / 2; lid.position.set(z.x, 2.16, z.y); lid.renderOrder = 4; g.add(lid);
    const rim = new THREE.Mesh(new THREE.RingGeometry(z.r + .1, z.r + .4, 72), M.clearTop); rim.rotation.x = -PI / 2; rim.position.set(z.x, 2.18, z.y); rim.renderOrder = 4; g.add(rim); return { m, w: z.w }; });
  // the start gate: a clear bar across, held by a block on each rail
  const gate = new THREE.Group(), bar = new THREE.Mesh(new THREE.BoxGeometry(2 * HW - .1, 2.3, .5), M.clear), edge = new THREE.Mesh(new THREE.BoxGeometry(2 * HW - .1, .08, .5), M.clearTop); bar.position.y = 1.2; edge.position.y = 2.38; bar.renderOrder = edge.renderOrder = 4; gate.add(bar, edge); gate.position.set(0, 0, B.gateY); g.add(gate);
  for (const sx of [-1, 1]) { const blk = new THREE.Mesh(new THREE.BoxGeometry(RAILW + .6, 1.4, 2.4), M.pine); blk.position.set(sx * (HW + RAILW / 2), RAILH + .7, B.gateY); blk.castShadow = true; g.add(blk); }
  boardG.add(g); boardG.rotation.x = TILT; boardG.position.set(0, y00, 0); boardG.updateMatrixWorld(true); scene.add(legs);
  const c = []; for (const x of [-FW - 2, FW + 2]) for (const h of [-3, RAILH + 3]) for (const z of [-3, L + 3]) c.push(bw(x, h, z, new THREE.Vector3()));
  world = { g, legs, B, gate, discs, hi: null, corners: c, mid: bw(0, 0, L / 2, new THREE.Vector3()), plane: new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, Math.cos(TILT), Math.sin(TILT)), bw(0, 0, 0, new THREE.Vector3())) };
  return world;
}
function highlight(secs, bad) { // a bright frame round some sections
  if (!world) return; if (world.hi) { world.g.remove(world.hi); world.hi.traverse(o => o.geometry && o.geometry.dispose()); world.hi = null; }
  const grp = new THREE.Group(), mat = bad ? mats().bad : mats().glow, y = RAILH + .35;
  for (const idx of secs) { const s = world.B.secs[idx]; if (!s) continue; const len = s.y1 - s.y0;
    for (const [w, dd, x, z] of [[.45, len, -HW - RAILW / 2, s.y0 + len / 2], [.45, len, HW + RAILW / 2, s.y0 + len / 2], [2 * HW + RAILW, .45, 0, s.y0 + .25], [2 * HW + RAILW, .45, 0, s.y1 - .25]]) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, .3, dd), mat); me.position.set(x, y, z); me.renderOrder = 10; grp.add(me); } }
  world.hi = grp; world.g.add(grp);
}
function parkMarbles(B) { meshes.forEach((m, k) => { m.visible = k < B.starts.length; if (m.visible) m.position.set(B.starts[k], R, B.startY); }); }

// ---------------------------------------------------------------- sound
const SFX = { ctx: null, buf: {}, on: store.get('snd', true), loops: {} }, ANN = { on: store.get('ann', true), busy: 0, q: null, last: {} };
const SOUNDS = ['roll', 'clack', 'cheer', 'fanfare'], JIM = ['start2', 'start3', 'leadx1', 'leadx2', 'lead0b', 'lead1b', 'ahead0', 'ahead1', 'aheadx', 'still0', 'still1', 'second0', 'second1', 'back0', 'back1', 'backx', 'over1', 'over2', 'close', 'winx', 'photo'];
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
const G = { mode: 'load', pieces: [], sel: -1, name: 'My board', id: null, T: null, rep: null, race: null, players: store.get('players', null), comp: store.get('comp', 7), active: 0 };
const ed = { az: PI, el: .5, dist: 300, tgt: new THREE.Vector3(), az2: PI, el2: .5, dist2: 300, tgt2: new THREE.Vector3(), auto: 0 };
function show(id) { document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id)); }
function runs() { return store.get('boards', []); }
function saveRun() { if (G.mode !== 'ed' || !G.id) return; const all = runs(), i = all.findIndex(r => r.id === G.id), rec = { id: G.id, name: G.name, p: pack(G.pieces), t: Date.now(), best: (all[i] && all[i].p === pack(G.pieces)) ? all[i].best : 0 }; if (i >= 0) all[i] = rec; else all.unshift(rec); store.set('boards', all); }

// ---- the front screen
const ICON = { rv: 'M9 3 C2 9 20 12 12 17 S14 23 20 24', dm: 'M15 3 L24 13 L15 23 L6 13 Z', is: 'M15 3 C24 6 19 11 21 14 S22 23 15 23 S7 17 9 14 S6 6 15 3 Z', tr: 'M4 4 L20 11 L4 15 M26 13 L11 19 L26 23', pg: 'M7 6 h.01 M15 6 h.01 M23 6 h.01 M11 13 h.01 M19 13 h.01 M7 20 h.01 M15 20 h.01 M23 20 h.01', sl: 'M4 4 L12 9 M26 4 L18 9 M15 12 L7 17 M15 12 L23 17 M4 19 L12 24 M26 19 L18 24', br: 'M3 5 L21 9 M27 12 L9 16 M3 19 L21 23', tt: 'M15 3 a10 10 0 1 0 .01 0 M15 9 a4 4 0 1 0 .01 0 M21 7 l3 -1 l-1 3', ln: 'M9 3 L6 8 L9 13 L6 18 L9 23 M15 3 L12 8 L15 13 L12 18 L15 23 M21 3 L18 8 L21 13 L18 18 L21 23', sn: 'M13 3 V5 Q13 7 24 9 a3 3 0 0 1 0 5 L7 15 a3 3 0 0 0 0 5 L17 21 V24', wd: 'M4 4 Q5 15 13 16 M26 4 Q25 15 17 16', ac: 'M5 4 a7 7 0 0 1 0 12 M25 4 a7 7 0 0 0 0 12 M15 7 a3 3 0 1 0 .01 0 M5 19 L13 24 M25 19 L17 24', bp: 'M9 7 a3 3 0 1 0 .01 0 M21 7 a3 3 0 1 0 .01 0 M15 17 a3 3 0 1 0 .01 0', fn: 'M4 4 L13 14 V23 M26 4 L17 14 V23', op: 'M9 6 L15 11 L21 6 M9 14 L15 19 L21 14', start: 'M4 13 H26 M8 8 h.01 M13 8 h.01 M18 8 h.01 M23 8 h.01', fin: 'M4 4 L13 12 V23 M26 4 L17 12 V23 M4 23 H26' };
const icon = k => `<svg viewBox="0 0 30 26" fill="none" stroke="currentColor" stroke-width="${k === 'pg' ? 4 : 2.2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const secs = n => n === 1 ? '1 section' : n + ' sections';
function home() {
  G.mode = 'home'; G.race = null; show('home'); $('count').style.display = 'none'; viewShift = 0; resize();
  const mine = runs(); $('minehead').style.display = mine.length ? '' : 'none';
  $('mine').innerHTML = mine.map(r => `<div class="card"><b>${esc(r.name)}</b><p>${secs(unpack(r.p).length)}${r.best ? ' · best ' + r.best.toFixed(1) + ' s' : ''}</p><div class="row"><button class="btn sm" data-race="${r.id}">Race</button><button class="btn sm ghost" data-edit="${r.id}">Edit</button></div></div>`).join('');
  $('tpls').innerHTML = TEMPLATES.map((t, i) => `<div class="card"><b>${esc(t.name)}</b><p>${esc(t.blurb)}</p><div class="row"><button class="btn sm" data-tr="${i}">Race</button><button class="btn sm ghost" data-te="${i}">Change it</button></div></div>`).join('');
  if (!G.T || G.homeT !== G.T) { G.pieces = unpack(TEMPLATES[0].p); rebuild(false); G.homeT = G.T; }
  bw(0, 0, 34, ed.tgt2); ed.dist2 = camera.aspect < 1 ? 78 : 62; ed.el2 = .42; ed.az2 = PI; ed.tgt.copy(ed.tgt2); ed.dist = ed.dist2; ed.el = ed.el2; ed.az = ed.az2;
  parkMarbles(G.T); sndLabels(); loop('roll', 0);
}
function openRun(rec, copy) { G.pieces = unpack(rec.p); G.name = copy ? rec.name + ' (mine)' : rec.name; G.id = copy ? 'r' + Date.now().toString(36) : rec.id; G.sel = -1; editor(); }
function newRun(pieces, name) { G.pieces = pieces; G.name = name; G.id = 'r' + Date.now().toString(36); G.sel = -1; editor(); }

// ---- the builder
function rebuild(checkIt = true) {
  G.T = buildBoard(G.pieces, { n: 9 }); buildWorld(G.T); parkMarbles(G.T); shadowBox(world.mid.x, world.mid.y, world.mid.z, 200); G.rep = null;
  if (checkIt) { $('edmsg').className = ''; $('edmsg').textContent = 'Rolling test marbles down it…'; clearTimeout(G.chk); G.chk = setTimeout(runCheck, 60); }
}
const pname = pc => pc === 0 ? 'the start' : pc > G.pieces.length ? 'the finish' : `section ${pc} (${PIECES[G.pieces[pc - 1].t].name})`;
function runCheck() {
  const T = G.T, m = $('edmsg'); if (G.mode !== 'ed' || !T) return;
  const a = check(T, 9, 7, 420), b = check(T, 9, 23, 420), stalls = {}; for (const r of [a, b]) for (const k in r.stalls) stalls[k] = (stalls[k] || 0) + r.stalls[k];
  const worst = o => Object.keys(o).sort((x, y) => o[y] - o[x])[0], secsN = Math.round((a.first + b.first) / 2);
  G.rep = { stalls, secs: secsN, warn: Object.keys(stalls).map(Number) };
  if (!a.done || !b.done || Object.keys(stalls).length) { const k = +(worst(stalls) || 0); G.rep.go = k; m.className = 'warn'; m.textContent = `Marbles get held up at ${pname(k)}. They still get down: the board gets a tap.`; }
  else { m.className = 'good'; m.textContent = `Clean board: every marble made it down in two test races. The winner takes about ${secsN < 90 ? secsN + ' seconds' : Math.floor(secsN / 60) + ' min ' + (secsN % 60) + ' s'}.`; }
  strip(); if (G.sel < 0) highlight([], false);
}
function strip() {
  const rep = G.rep || {}, cls = pc => (rep.warn && rep.warn.includes(pc) ? ' warn' : '');
  $('strip').innerHTML = `<button class="pc fix${cls(0)}" data-fix="0">${icon('start')}Start</button>` + G.pieces.map((p, i) => `<button class="pc${i === G.sel ? ' on' : ''}${cls(i + 1)}" data-i="${i}">${icon(p.t)}${i + 1} ${PIECES[p.t].name}</button>`).join('') + `<button class="pc fix${cls(G.pieces.length + 1)}" data-fix="1">${icon('fin')}Finish</button>`;
  const p = G.pieces[G.sel]; $('edtools').style.display = p ? 'flex' : 'none';
  $('opts').innerHTML = p ? Object.keys(PIECES[p.t].opt).map(k => `<div class="grp">${PIECES[p.t].opt[k].map((lab, v) => `<button class="chip${p[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}">${lab}</button>`).join('')}</div>`).join('') : `<p class="small" style="padding:6px 4px">${G.pieces.length ? 'Tap a section to change it. New sections go after the one you picked, or at the end.' : 'An empty board: just the start gate and the finish. Add a section.'}</p>`;
  const on = $('strip').querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  setTimeout(() => { const h = $('edpanel').offsetHeight; if (G.mode === 'ed' && Math.abs(viewShift - h * .42) > 12) { viewShift = Math.round(h * .42); resize(); } }, 0);
}
function select(i, look = true) { G.sel = i; strip(); if (i >= 0) { highlight([i + 1], false); if (look) lookAt(i + 1); } else highlight([], false); }
function lookAt(pc) { const s = G.T.secs[pc]; if (!s) return; bw(0, 0, (s.y0 + s.y1) / 2, ed.tgt2); const len = s.y1 - s.y0, tall = camera.aspect < 1; ed.dist2 = clamp((tall ? 2.5 : 1.25) * Math.max(len, 36) + 30, 80, 900); ed.el2 = .95; ed.az2 = PI - .32; }
function fitCam(snap) { // stand at the top end, a little to one side, looking down the board
  const L = G.T.len, tall = camera.aspect < 1; bw(0, 0, Math.min(L * .45, tall ? 62 : 80), ed.tgt2); ed.dist2 = clamp(L * .9 + 40, 110, tall ? 215 : 190); ed.el2 = .6; ed.az2 = PI - .3;
  if (snap) { ed.tgt.copy(ed.tgt2); ed.dist = ed.dist2; ed.az = ed.az2; ed.el = ed.el2; }
}
function changed(keepSel) { rebuild(); if (!keepSel) G.sel = Math.min(G.sel, G.pieces.length - 1); strip(); if (G.sel >= 0) { highlight([G.sel + 1], false); lookAt(G.sel + 1); } else fitCam(); saveRun(); }
function editor() {
  G.mode = 'ed'; show('ed'); $('count').style.display = 'none'; $('edname').value = G.name; G.race = null; loop('roll', 0); rebuild(); strip(); fitCam(true); saveRun();
  if (!store.get('hinted', 0)) { store.set('hinted', 1); $('edhint').style.display = ''; } else $('edhint').style.display = 'none';
}
function addPiece(t) { const at = G.sel >= 0 ? G.sel + 1 : G.pieces.length; if (G.pieces.length >= MAXP) { toast(`That is the longest a board can be: ${MAXP} sections.`); return; } G.pieces.splice(at, 0, newPiece(t)); G.sel = at; changed(true); }

// ---- racing
const swatch = d => `background:radial-gradient(circle at 34% 30%, #fff 0 7%, ${d.ui} 40%, ${d.dk} 100%)`;
function setupSheet() {
  if (!G.players || !G.players.length) { let who = 'You'; try { who = JSON.parse(localStorage.getItem('mb.who') || '""') || localStorage.getItem('mb.who') || 'You'; } catch (e) { who = localStorage.getItem('mb.who') || 'You'; } G.players = [{ name: String(who).slice(0, 14), mi: 0 }]; }
  G.active = clamp(G.active, 0, G.players.length - 1); const used = G.players.map(p => p.mi), maxC = 10 - G.players.length; G.comp = clamp(G.comp, G.players.length > 1 ? 0 : 1, Math.min(8, maxC));
  $('players').innerHTML = G.players.map((p, i) => `<div class="prow${i === G.active ? ' on' : ''}" data-p="${i}"><i style="${swatch(MARBLES[p.mi])}"></i><input value="${esc(p.name)}" maxlength="14" data-pn="${i}" aria-label="Name" autocomplete="off">${G.players.length > 1 ? `<button data-px="${i}" aria-label="Take ${esc(p.name)} out">&#10005;</button>` : ''}</div>`).join('');
  $('padd').style.display = G.players.length < 6 ? '' : 'none'; $('mhead').textContent = G.players.length > 1 ? `Pick a marble for ${G.players[G.active].name || 'this player'}` : 'Pick your marble';
  $('mgrid').innerHTML = MARBLES.map((d, i) => `<button class="mb${G.players[G.active].mi === i ? ' on' : ''}${used.includes(i) && G.players[G.active].mi !== i ? ' used' : ''}" data-m="${i}"><i style="${swatch(d)}"></i>${esc(d.name)}</button>`).join('');
  $('cnum').textContent = G.comp; $('cnote').textContent = `${G.players.length + G.comp} marbles at the gate`;
  store.set('players', G.players); store.set('comp', G.comp);
}
function field() { const f = G.players.map(p => ({ mi: p.mi, name: p.name || 'Player', human: true })), free = MARBLES.map((d, i) => i).filter(i => !f.some(x => x.mi === i)); for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; } for (let k = 0; k < G.comp && free.length; k++) { const mi = free.shift(); f.push({ mi, name: MARBLES[mi].name, human: false }); } return f; }
const CAMS = ['Following the leader', 'Following my marble', 'From overhead', 'From the front'];
function startRace(f, test) {
  $('setup').classList.remove('on'); const B = buildBoard(G.pieces, { n: f.length }); buildWorld(B); highlight([], false);
  const sim = makeSim(B, f.length, (Math.random() * 1e9) | 0); for (let k = 0; k < 200; k++) step(sim);
  meshes.forEach(m => m.visible = false); f.forEach((p, k) => { const me = meshes[p.mi]; me.visible = true; me.quaternion.set(Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); p.mesh = me; });
  const me = f.findIndex(p => p.human);
  G.race = { B, sim, f, test, phase: 'count', t: 0, acc: 0, lead: -1, leadT: 0, cam: test ? 0 : store.get('cam', 0), me: test ? -1 : me, fz: 10, fx: 0, cp: new THREE.Vector3(), ct: new THREE.Vector3(), endT: 0, n: 0, hudT: 0, snap: true, gateT: 0, winT: 0 };
  if (G.race.me < 0 && G.race.cam === 1) G.race.cam = 0;
  G.mode = 'race'; show('hud'); viewShift = 0; resize(); $('hquit').textContent = test ? 'Back to building' : 'Leave'; $('hcam').textContent = 'Camera'; $('feed').classList.remove('on'); $('count').style.display = 'flex'; $('count').textContent = '3'; blip(520, .12, .3);
  sndInit(); hud(true);
}
function feed(t) { const e = $('feed'); e.textContent = t; e.classList.add('on'); clearTimeout(feed.t); feed.t = setTimeout(() => e.classList.remove('on'), 2600); }
function hud(force) {
  const r = G.race; if (!r) return; const st = standing(r.sim);
  $('hpos').innerHTML = st.map((m, k) => { const p = r.f[m.id]; return `<div class="${p.human ? 'me' : ''}"><span>${k + 1}</span><i style="${swatch(MARBLES[p.mi])}"></i>${esc(p.human ? p.name : MARBLES[p.mi].name)}${m.state === 2 ? ' &#10003;' : ''}</div>`; }).join('');
  $('htime').textContent = r.sim.raceT.toFixed(1);
}
function results() {
  const r = G.race, st = standing(r.sim), win = st[0], wp = r.f[win.id]; G.mode = 'res'; show('res');
  $('rhead').textContent = wp.human ? `${wp.name} wins!` : `${MARBLES[wp.mi].name} wins`;
  $('rlist').innerHTML = st.map((m, k) => { const p = r.f[m.id]; return `<div class="${p.human ? 'me' : ''}"><b>${k + 1}</b><i style="${swatch(MARBLES[p.mi])}"></i><span>${esc(p.human ? p.name + ' · ' + MARBLES[p.mi].name : MARBLES[p.mi].name)}</span><em>${m.state === 2 ? (k ? '+' + (m.fin - win.fin).toFixed(2) : m.fin.toFixed(2) + ' s') : 'still rolling'}</em></div>`; }).join('');
  const all = runs(), i = all.findIndex(x => x.id === G.id); let note = 'All results under protest. Uncle Dave';
  const wt = win.fin; if (i >= 0 && win.state === 2 && (!all[i].best || wt < all[i].best)) { if (all[i].best) note = `A new best time for this board: ${wt.toFixed(2)} s. ` + note; all[i].best = wt; store.set('boards', all); }
  $('rnote').textContent = note; const B = r.B; bw(0, 0, (B.slot[0] + B.slot[1]) / 2 - 4, ed.tgt2); ed.tgt.copy(ed.tgt2); ed.dist = ed.dist2 = 52; ed.el = ed.el2 = .95; ed.az = ed.az2 = PI; camera.up.set(0, 1, 0);
}
function leave() { const r = G.race; if (!r) return; $('count').style.display = 'none'; loop('roll', 0); camera.up.set(0, 1, 0); if (r.test || G.from === 'ed') editor(); else home(); }
function endTest() { const r = G.race, st = r.sim.events.filter(e => e.k === 'stall').length, w = standing(r.sim)[0]; camera.up.set(0, 1, 0); editor(); toast(st ? `Test done: marbles were held up ${st} time${st > 1 ? 's' : ''}. The line at the top says where.` : `Test done: every marble made it down. The winner took ${w.fin.toFixed(1)} seconds.`, 3600); }

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _dq = new THREE.Quaternion(), _up = new THREE.Vector3();
function raceFrame(dt) {
  const r = G.race, sim = r.sim, B = r.B, M = sim.M; r.t += dt;
  if (r.phase === 'count') { const n = 3 - Math.floor(r.t / .8); if (n <= 0) { r.phase = 'go'; openGate(sim); $('count').textContent = 'GO!'; setTimeout(() => { if (G.race === r) $('count').style.display = 'none'; }, 700); blip(1040, .35, .35); say(pick(['start2', 'start3']), 3); r.gateT = 0; } else if ($('count').textContent !== String(n)) { $('count').textContent = n; blip(520, .12, .3); } }
  r.acc = Math.min(r.acc + dt, .06); while (r.acc >= STEP) { step(sim); r.acc -= STEP; }
  if (r.phase !== 'count') { r.gateT += dt; const k = Math.min(1, r.gateT * 4); world.gate.position.y = k * 4.6; world.gate.rotation.x = -k * .5; }
  for (const D of world.discs) D.m.rotation.z = -D.w * sim.t;
  // marbles: where they are, and turning as they roll
  let vsum = 0, vn = 0;
  for (let k = 0; k < M.length; k++) { const m = M[k], me = r.f[k].mesh; me.position.set(m.x, R, m.y); const v = Math.hypot(m.vx, m.vy); if (v > .05) { _a.set(m.vy / v, 0, -m.vx / v); _dq.setFromAxisAngle(_a, v / R * dt); me.quaternion.premultiply(_dq); } if (m.state !== 2) { vsum += v; vn++; } }
  // sounds
  const fx = sim.fx; if (vn && r.phase === 'go') { const v = vsum / vn; loop('roll', clamp(v / 45, 0, 1) * .42 * Math.min(1, vn / 3 + .3)); loopRate('roll', clamp(.55 + v / 60, .5, 1.5)); } else loop('roll', 0);
  if (fx.clack > 5) play('clack', clamp(fx.clack / 50, .08, .9), .95 + Math.random() * .3); if (fx.knock > 9) play('clack', clamp(fx.knock / 110, .05, .5), .5 + Math.random() * .14);
  if (fx.peg > 6) blip(1500 + Math.random() * 700, .05, clamp(fx.peg / 200, .03, .13), 'sine'); if (fx.bump > 6) blip(230 + Math.random() * 60, .1, clamp(fx.bump / 110, .05, .25), 'triangle'); fx.clack = fx.knock = fx.peg = fx.bump = 0;
  // the story of the race
  const st = standing(sim), lead = st[0];
  while (r.n < sim.events.length) { const e = sim.events[r.n++], p = r.f[e.m], d = MARBLES[p.mi], nm = p.human ? p.name : d.name;
    if (e.k === 'fin') { if (sim.finished === 1) { feed(`${nm} wins!`); say('winx', 3); play('cheer', .6); r.winT = r.t; } else if (sim.finished === 2 && e.t - st[0].fin < .25) say('photo', 2); } }
  if (r.phase === 'go' && sim.raceT > 3 && lead.state !== 2) {
    if (lead.id !== r.lead) { r.leadT += dt; if (r.leadT > 1) { const p = r.f[lead.id], d = MARBLES[p.mi]; if (r.lead >= 0) { feed(`${p.human ? p.name : d.name} takes the lead`); say(d.a !== undefined && Math.random() < .6 ? 'lead' + d.a + 'b' : 'leadx' + pick([1, 2]), 2, 6); } r.lead = lead.id; r.leadT = 0; r.sinceLead = 0; } } else { r.leadT = 0; r.sinceLead = (r.sinceLead || 0) + dt; }
    if (st.length > 1 && st[1].state !== 2) { const gap = lead.y - st[1].y, d = MARBLES[r.f[lead.id].mi]; if (gap > 45 && lead.id === r.lead) say(d.a !== undefined ? 'ahead' + d.a : 'aheadx', 1, 22); else if (gap < 2 && lead.y > B.len * .75) say('close', 1, 25); else if (r.sinceLead > 14 && d.a !== undefined) say('still' + d.a, 1, 30); }
  }
  raceCam(dt, r, st);
  r.hudT += dt; if (r.hudT > .25) { r.hudT = 0; hud(); }
  if (sim.done || (r.winT && r.t - r.winT > 45)) { r.endT += dt; if (r.endT > (r.test ? .8 : 1.6)) { loop('roll', 0); if (r.test) endTest(); else { say(pick(['over1', 'over2']), 1); play('fanfare', .5); results(); } } }
}
// the camera is a phone held over the board: behind the marbles and looking down the run, or straight overhead
function raceCam(dt, r, st) {
  const B = r.B, sim = r.sim, snap = r.snap, tall = camera.aspect < 1; r.snap = false;
  const racing = st.filter(m => m.state !== 2); let f = racing[0] || st[st.length - 1], zf = f.y, xf = f.x;
  if (r.cam === 1 && r.me >= 0) { f = sim.M[r.me]; zf = f.y; xf = f.x; } else if (racing.length > 2) { const mid = racing[Math.min(racing.length - 1, 3)]; zf = Math.max(f.y - 16, lerp(f.y, mid.y, .4)); xf = lerp(f.x, mid.x, .4); }
  zf = clamp(zf, 2, B.len - 9); const k = snap ? 1 : 1 - Math.exp(-dt * 3.2); r.fz = lerp(r.fz, zf, k); r.fx = lerp(r.fx, xf, k);
  let fov = 46; _up.set(0, 1, 0);
  if (r.cam === 3) { bw(r.fx * .3, tall ? 34 : 24, Math.min(B.len + 30, r.fz + (tall ? 40 : 46)), _b); bw(r.fx * .45, 0, r.fz - (tall ? 4 : 8), _c); fov = tall ? 60 : 46; }
  else if (r.phase === 'count' || r.gateT < .7) { bw(0, tall ? 29 : 12, tall ? -15 : -17, _b); bw(0, 0, tall ? 17 : 26, _c); fov = tall ? 62 : 46; }
  else if (r.cam === 2) { const hf = Math.atan(Math.tan(23 * PI / 180) * camera.aspect), H = Math.min(150, Math.max(64, (FW + 1.5) / Math.tan(hf))), z = r.fz - H * .16; bw(0, H, z, _b); bw(0, 0, z, _c); _up.set(0, Math.sin(TILT), -Math.cos(TILT)); }
  else { const back = tall ? 30 : 38, up = tall ? 37 : 27; bw(r.fx * .3, up, r.fz - back, _b); bw(r.fx * .45, 0, r.fz + (tall ? 9 : 14), _c); fov = tall ? 60 : 46; }
  if (r.cam !== 2) { _b.x += Math.sin(r.t * 1.1) * .5; _b.y += Math.sin(r.t * 1.7 + 1) * .35; } // a hand is never quite still
  const kp = snap ? 1 : 1 - Math.exp(-dt * 4.5); r.cp.lerp(_b, kp); r.ct.lerp(_c, kp); camera.position.copy(r.cp); camera.up.lerp(_up, snap ? 1 : 1 - Math.exp(-dt * 6)).normalize();
  if (Math.abs(camera.fov - fov) > .05) { camera.fov = snap ? fov : lerp(camera.fov, fov, 1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix(); }
  camera.lookAt(r.ct); shadowBox(r.ct.x, r.ct.y, r.ct.z, 95);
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
    const now = performance.now();
    if (G.mode === 'home') ed.az2 = PI + Math.sin(now * .00022) * .55;
    if (G.mode === 'res' && G.race) { ed.az2 = PI + Math.sin(now * .0003) * .7; const sim = G.race.sim; G.race.acc = Math.min(G.race.acc + dt, .06); while (G.race.acc >= STEP) { step(sim); G.race.acc -= STEP; } sim.M.forEach((m, k) => G.race.f[k].mesh.position.set(m.x, R, m.y)); for (const D of world.discs) D.m.rotation.z = -D.w * sim.t; }
    else if (world) for (const D of world.discs) D.m.rotation.z = -D.w * now * .001;
    const k = 1 - Math.exp(-dt * 7); ed.az = lerp(ed.az, ed.az2, k); ed.el = lerp(ed.el, ed.el2, k); ed.dist = lerp(ed.dist, ed.dist2, k); ed.tgt.lerp(ed.tgt2, k);
    const ce = Math.cos(ed.el); camera.position.set(ed.tgt.x + Math.sin(ed.az) * ce * ed.dist, Math.max(3, ed.tgt.y + Math.sin(ed.el) * ed.dist), ed.tgt.z + Math.cos(ed.az) * ce * ed.dist);
    if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } camera.up.set(0, 1, 0); camera.lookAt(ed.tgt);
    if (G.mode !== 'load' && world) shadowBox(ed.tgt.x, ed.tgt.y, ed.tgt.z, clamp(ed.dist * .75, 90, 520));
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
  ndc.set(tap.x / window.innerWidth * 2 - 1, -(tap.y / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); const hit = ray.ray.intersectPlane(world.plane, _a);
  if (hit) { boardG.worldToLocal(_a); const pc = Math.abs(_a.x) <= FW + 2 && _a.z >= 0 && _a.z <= world.B.len ? secAt(world.B, _a.z) : -1; select(pc >= 1 && pc <= G.pieces.length ? pc - 1 : -1, false); } else if (G.sel >= 0) select(-1); } tap = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { if (G.mode !== 'ed') return; e.preventDefault(); ed.dist2 = clamp(ed.dist2 * Math.exp(e.deltaY * .0012), 40, 2600); }, { passive: false });

// ---------------------------------------------------------------- buttons
const on = (id, fn) => $(id).addEventListener('click', fn);
on('bnew', () => newRun([newPiece('rv'), newPiece('dm'), newPiece('pg')], 'My board ' + (runs().length + 1)));
on('brand', () => newRun(randomRun(), 'Surprise board ' + (runs().length + 1)));
$('home').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.race || d.edit) { const rec = runs().find(r => r.id === (d.race || d.edit)); if (!rec) return; if (d.edit) openRun(rec); else { G.pieces = unpack(rec.p); G.name = rec.name; G.id = rec.id; G.from = 'home'; rebuild(false); G.homeT = null; setupSheet(); $('setup').classList.add('on'); } }
  if (d.tr !== undefined) { const t = TEMPLATES[+d.tr]; G.pieces = unpack(t.p); G.name = t.name; G.id = null; G.from = 'home'; rebuild(false); G.homeT = null; setupSheet(); $('setup').classList.add('on'); }
  if (d.te !== undefined) openRun({ p: TEMPLATES[+d.te].p, name: TEMPLATES[+d.te].name }, true); });
on('edback', () => { saveRun(); home(); });
$('edname').addEventListener('input', e => { G.name = e.target.value.slice(0, 28) || 'My board'; saveRun(); });
$('strip').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i !== undefined) select(+b.dataset.i === G.sel ? -1 : +b.dataset.i); else { select(-1); lookAt(b.dataset.fix === '0' ? 0 : G.pieces.length + 1); } });
$('opts').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b || G.sel < 0) return; G.pieces[G.sel][b.dataset.k] = +b.dataset.v; changed(true); });
on('mvl', () => { const i = G.sel; if (i > 0) { [G.pieces[i - 1], G.pieces[i]] = [G.pieces[i], G.pieces[i - 1]]; G.sel = i - 1; changed(true); } });
on('mvr', () => { const i = G.sel; if (i >= 0 && i < G.pieces.length - 1) { [G.pieces[i + 1], G.pieces[i]] = [G.pieces[i], G.pieces[i + 1]]; G.sel = i + 1; changed(true); } });
on('dup', () => { const i = G.sel; if (i >= 0 && G.pieces.length < MAXP) { G.pieces.splice(i + 1, 0, { ...G.pieces[i] }); G.sel = i + 1; changed(true); } });
on('del', () => { const i = G.sel; if (i >= 0) { G.pieces.splice(i, 1); G.sel = -1; changed(); } });
on('edmsg', () => { if (G.rep && G.rep.go !== undefined) { const pc = G.rep.go; if (pc >= 1 && pc <= G.pieces.length) select(pc - 1); else lookAt(pc); } });
on('badd', () => { $('palgrid').innerHTML = ORDER.map(t => `<button data-t="${t}">${icon(t)}${PIECES[t].name}</button>`).join(''); $('pal').classList.add('on'); });
$('palgrid').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('pal').classList.remove('on'); addPiece(b.dataset.t); });
on('palx', () => $('pal').classList.remove('on'));
on('btest', () => { saveRun(); G.from = 'ed'; startRace([0, 1, 2, 3, 4, 5, 6, 7].map(mi => ({ mi, name: MARBLES[mi].name, human: false })), true); });
on('brace', () => { saveRun(); G.from = 'ed'; setupSheet(); $('setup').classList.add('on'); });
on('edmore', () => { setupSheet(); $('more').classList.add('on'); }); on('mx', () => $('more').classList.remove('on'));
on('mrand', () => { $('more').classList.remove('on'); ask('Swap this board for a surprise one?', 'Yes, surprise me', 'Keep mine', () => { G.pieces = randomRun(); G.sel = -1; changed(); }); });
on('mclear', () => { $('more').classList.remove('on'); ask('Take every section out and start over?', 'Start over', 'Keep it', () => { G.pieces = []; G.sel = -1; changed(); }); });
on('mdel', () => { $('more').classList.remove('on'); ask(`Delete "${G.name}" for good?`, 'Delete it', 'Keep it', () => { store.set('boards', runs().filter(r => r.id !== G.id)); G.id = null; G.mode = 'x'; home(); }); });
on('mshare', async () => { const url = location.origin + location.pathname + '?run=' + pack(G.pieces) + '&name=' + encodeURIComponent(G.name); $('more').classList.remove('on');
  try { if (navigator.share) await navigator.share({ title: 'Aggie Run Builder', text: `Race on my marble board, "${G.name}"`, url }); else { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in a text or an email.'); } } catch (e) { if (e && e.name !== 'AbortError') toast('Could not share from here.'); } });
$('players').addEventListener('click', e => { const x = e.target.closest('button[data-px]'); if (x) { G.players.splice(+x.dataset.px, 1); G.active = 0; setupSheet(); return; } const r = e.target.closest('.prow'); if (r && +r.dataset.p !== G.active && e.target.tagName !== 'INPUT') { G.active = +r.dataset.p; setupSheet(); } });
$('players').addEventListener('focusin', e => { const i = e.target.dataset.pn; if (i !== undefined && +i !== G.active) { G.active = +i; document.querySelectorAll('.prow').forEach((r, k) => r.classList.toggle('on', k === G.active)); } });
$('players').addEventListener('input', e => { const i = e.target.dataset.pn; if (i !== undefined) { G.players[+i].name = e.target.value.slice(0, 14); store.set('players', G.players); } });
on('padd', () => { const free = MARBLES.findIndex((d, i) => !G.players.some(p => p.mi === i)); G.players.push({ name: 'Friend ' + G.players.length, mi: Math.max(0, free) }); G.active = G.players.length - 1; setupSheet(); });
$('mgrid').addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; const mi = +b.dataset.m, other = G.players.findIndex((p, i) => p.mi === mi && i !== G.active); if (other >= 0) G.players[other].mi = G.players[G.active].mi; G.players[G.active].mi = mi; setupSheet(); });
on('cminus', () => { G.comp--; setupSheet(); }); on('cplus', () => { G.comp++; setupSheet(); });
on('sgo', () => { G.players.forEach((p, i) => { if (!p.name.trim()) p.name = 'Player ' + (i + 1); }); startRace(field(), false); });
on('sx', () => { $('setup').classList.remove('on'); if (G.mode !== 'res' && G.from === 'home') { G.homeT = null; home(); } });
on('hcam', () => { const r = G.race; if (!r) return; do { r.cam = (r.cam + 1) % 4; } while (r.cam === 1 && r.me < 0); if (!r.test) store.set('cam', r.cam); feed(CAMS[r.cam]); });
on('hquit', () => { const r = G.race; if (!r) return; if (r.test) leave(); else ask('Leave this race?', 'Leave', 'Keep watching', leave); });
on('ragain', () => { const f = G.race.f.map(p => ({ mi: p.mi, name: p.name, human: p.human })); startRace(f, false); });
on('rmarb', () => { setupSheet(); $('setup').classList.add('on'); });
on('redit', () => { if (!G.id) { G.id = 'r' + Date.now().toString(36); G.name += ' (mine)'; } camera.up.set(0, 1, 0); editor(); });
on('rhome', () => { G.race = null; G.homeT = null; camera.up.set(0, 1, 0); home(); });
on('bhow', () => $('how').classList.add('on')); on('howx', () => $('how').classList.remove('on'));
document.querySelectorAll('.bsnd').forEach(b => b.addEventListener('click', () => { SFX.on = !SFX.on; store.set('snd', SFX.on); if (SFX.master) SFX.master.gain.value = SFX.on ? 1 : 0; sndLabels(); }));
document.querySelectorAll('.bann').forEach(b => b.addEventListener('click', () => { ANN.on = !ANN.on; store.set('ann', ANN.on); sndLabels(); }));
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s && s.id !== 'ask' && s.id !== 'setup') s.classList.remove('on'); }));
window.addEventListener('keydown', e => { if (e.key === 'Escape') { const open = document.querySelector('.sheet.on'); if (open) { if (open.id === 'setup') $('sx').click(); else open.classList.remove('on'); } else if (G.mode === 'race') $('hquit').click(); else if (G.mode === 'ed') $('edback').click(); } });


// ---------------------------------------------------------------- start
setPlace(); resize();
const qs = new URLSearchParams(location.search), shared = qs.get('run') ? unpack(qs.get('run')) : null;
home();
if (shared && shared.length) { history.replaceState(null, '', location.pathname); newRun(shared, (qs.get('name') || 'A board someone sent').slice(0, 28)); toast('Here is the board you were sent. Test it or race on it.', 3600); }
$('load').style.display = 'none';
window.__ar = { open: (p, name) => newRun(unpack(p), name || 'Test board'), G, ed, tick, frame, renderer, scene, camera, startRace, editor, home, select, addPiece, meshes, MARBLES, get world() { return world; }, field, results, setQuality, boardG };
requestAnimationFrame(frame);
