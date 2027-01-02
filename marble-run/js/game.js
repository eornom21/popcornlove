// Aggie Run Builder. Build a marble board section by section, test it, edit it, and race marbles down it. Nobody steers.
// The board and the marbles' motion come from board.js and sim.js; this file draws them, runs the builder and the races.
import * as cloud from './cloud.js';
import * as THREE from './three.module.min.js';
import { R, HW, TILT, RAILW, RAILH, PIECES, ORDER, MAXP, buildBoard, pack, unpack, newPiece, TEMPLATES, randomRun, secAt, photoKey, ownHit, moverAt, OWN, OWN_ORDER, OWN_COLS, OWN_CAPS, OWN_MAX, OWN_LEN, ownList, ownText, ownClamp, ownPts, flipPiece, ownFlip, SHAPE, MODEL, CHW, TURNR, frameAt, placeAt, crossing } from './board.js';
import { makeSim, step, openGate, standing, check, ahead, STEP } from './sim.js';
import { VW, VH, canRecord, recStart, recStop, recFrame, recWarm } from './rec.js';
const track = (n, p) => { try { if (window.track) window.track(n, p); } catch (e) {} }; // counts only (js/track.js): never a name, a board's name or anything typed
// making a video (js/rec.js): while VID.on the game is drawn tall, 720 by 1280, whatever the window's shape, and each picture is recorded
const VID = { on: false, s: {}, prev: null, out: null, kind: '' };
const PHOTO_GAP = .25; // seconds between the first two home that count as a photo finish


export const BUILD = 'ar-v42';
const $ = id => document.getElementById(id);
const PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[Math.floor(Math.random() * a.length)];
const does = (name, verb) => name + ' ' + (name === 'You' ? verb.replace(/^(\w+?)s\b/, '$1') : verb); // You win, Pink wins; You take the lead, Pink takes the lead
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem('ar.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ar.' + k, JSON.stringify(v)); } catch (e) {} } };
const toast = (t, ms = 2600) => { const e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', ms); };
const TAGW = { good: ['M4.500 12.500l5 5L19.500 7', 'No jams'], warn: ['M12 5v8.500M12 18.500v.1', 'Slow spot'], bad: ['M6 6l12 12M18 6L6 18', 'Jam'] };
const setTag = (el, kind, text, word) => { const w = TAGW[kind]; el.className = 'tag paper ' + kind; el.textContent = text; if (!w) return; const b = document.createElement('b'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${w[0]}"/></svg>`; b.append(word || w[1]); const t = document.createElement('span'); t.textContent = text; el.replaceChildren(b, t); };
function ask(text, yes, no, fn, also, fn2) { $('askz').style.display = also ? '' : 'none'; $('askz').textContent = also || ''; $('ask').classList.toggle('three', !!also); $('askz').onclick = () => { $('ask').classList.remove('on'); fn2(); }; $('askt').textContent = text; $('asky').textContent = yes; $('askn').textContent = no; $('askn').style.display = no ? '' : 'none'; $('ask').classList.add('on'); $('asky').onclick = () => { $('ask').classList.remove('on'); fn(); }; $('askn').onclick = () => $('ask').classList.remove('on'); }

// ---------------------------------------------------------------- renderer
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const Q = { high: store.get('low', 0) ? false : true, dpr: Math.min(window.devicePixelRatio || 1, 2), slow: 0 };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .6, 9000);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 0.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe6c4, 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 7; scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5); scene.add(fill);
let viewShift = 0, viewShiftX = 0, wallFit = null; const ENV = { map: null, users: [] };
function resize() {
  const w = VID.on ? VW : window.innerWidth, h = VID.on ? VH : window.innerHeight; renderer.setPixelRatio(VID.on ? 1 : Math.min(Q.high ? Q.dpr : Math.min(Q.dpr, 1.25), Math.max(1, Math.sqrt(3.2e6 / (w * h)))));  /* a big window on a sharp screen is drawn a little coarser: past about three million dots the eye gains nothing and the fans do the work */ renderer.setSize(w, h, false); if (POST.rt) POST.size();
  camera.aspect = w / h; if (viewShift || viewShiftX) camera.setViewOffset(w, h, viewShiftX, viewShift, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); if (wallFit) wallFit();
}
window.addEventListener('resize', () => { resize(); if (G.mode === 'own') ownCam(); if (G.mode === 'paint') paintCam(); if (G.mode === 'home') { homeShift(); drawPlans(); } if (G.mode === 'ed') edShift(); if (G.mode === 'res') resShift(); }); window.addEventListener('orientationchange', () => setTimeout(resize, 300));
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
  const apply = x => { x.wrapS = opt.ws || THREE.RepeatWrapping; x.wrapT = opt.wt || THREE.RepeatWrapping; if (opt.rep) x.repeat.set(opt.rep[0], opt.rep[1]); if (opt.rot) { x.center.set(.5, .5); x.rotation = Math.PI / 2; } x.anisotropy = 8; x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; };
  apply(t);
  loader.load('img/' + name + '.webp?v=' + BUILD, im => { t.dispose(); t.image = im.image; apply(t); t.userData.real = true; if (opt.onload) opt.onload(t); }, undefined, () => { t.userData.failed = true; });
  return t;
}

// ---------------------------------------------------------------- the garage the board stands in
const PLACE = { sun: [.5, .8, -.33] }; // a ceiling light a little behind the start: shadows fall short and soft, toward the finish
const BG_R = 2600, BG_H = PI * BG_R * 9 / 21;
const backdrop = new THREE.Mesh(new THREE.CylinderGeometry(BG_R, BG_R, BG_H, 72, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, color: 0xffffff })); scene.add(backdrop); backdrop.position.y = BG_H * .1;
const ground = new THREE.Mesh(new THREE.CircleGeometry(BG_R, 64), new THREE.MeshLambertMaterial({ color: 0x777777 })); ground.rotation.x = -PI / 2; scene.add(ground);
{ const uv = ground.geometry.attributes.uv, p = ground.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 150, p.getY(i) / 150); }
let envRT = null;
// the front screen's wall: the workshop photo drawn straight onto the glass behind the board, as tall as the sign's part of the page
const wall = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, depthTest: false, depthWrite: false })); wall.material.color.setScalar(1.3); wall.frustumCulled = false; wall.visible = false; wall.renderOrder = -5; scene.add(wall);
wall.material.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4(transformed, 1.); gl_Position = vec4(transformed.xy, .9995, 1.);'); };
const WALL_AR = 1792 / 768, WALL_AT = [.4, .6]; // the photo's shape, and the spot in it (across, down) that stays in the middle: the lamp end of the bench
wallFit = () => {
  const m = wall.material.map; if (!m) return; const w = window.innerWidth, h = window.innerHeight, hero = document.querySelector('#home .hero'), hh = Math.min(h, (hero ? hero.offsetHeight : h * .47) + 6), ar = w / hh;
  const p = wall.geometry.attributes.position, yb = 1 - 2 * hh / h; p.setXY(0, -1, 1); p.setXY(1, 1, 1); p.setXY(2, -1, yb); p.setXY(3, 1, yb); p.needsUpdate = true;
  const fx = Math.min(1, ar / WALL_AR), fy = Math.min(1, WALL_AR / ar), u0 = clamp(WALL_AT[0] - fx / 2, 0, 1 - fx), t0 = clamp(WALL_AT[1] - fy / 2, 0, 1 - fy); m.repeat.set(fx, fy); m.offset.set(u0, 1 - t0 - fy);
};
function setPlace() {
  const pano = tex('bg-workshop', () => flatTex('#15130f', '#1d1a16'), { ws: THREE.MirroredRepeatWrapping, wt: THREE.ClampToEdgeWrapping, rep: [2, 1], onload: () => makeEnv(pano) });
  backdrop.material.map = pano; backdrop.material.needsUpdate = true;
  ground.material.map = tex('m/floor', () => flatTex('#5a5148', '#6a6055'), { rep: [5, 5], ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping }); ground.material.needsUpdate = true;
  scene.background = new THREE.Color(0x0b0a09); scene.fog = new THREE.Fog(0x0b0a09, 260, BG_R * .5);
  sun.color.set(0xfffaf2); sun.intensity = 1.5; hemi.intensity = 1.5; hemi.color.set(0xffffff); hemi.groundColor.set(0x5a5048); fill.intensity = 0;
  wall.material.map = tex('ui/workshop', () => flatTex('#2a1c12', '#3a2718'), { ws: THREE.ClampToEdgeWrapping, wt: THREE.ClampToEdgeWrapping }); wall.material.needsUpdate = true; wallFit();
  makeEnv(pano);
}
function makeEnv(pano) { // what shiny things reflect: a pale ceiling with a tube light and a window's glow, a dark room round the sides, the oak floor and pine rails below
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#8d8a86'); gr.addColorStop(.28, '#5d5a57'); gr.addColorStop(.42, '#2a2724'); gr.addColorStop(.5, '#1d1a18'); gr.addColorStop(.53, '#8a6c49'); gr.addColorStop(.6, '#a58a68'); gr.addColorStop(.66, '#8f857a'); gr.addColorStop(1, '#a89d91'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const im = pano.image; if (im && pano.userData.real) { try { g.globalAlpha = .8; g.drawImage(im, 0, 150, 512, 112); g.save(); g.translate(1024, 0); g.scale(-1, 1); g.drawImage(im, 0, 150, 512, 112); g.restore(); g.globalAlpha = 1; } catch (e) {} }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const S = new THREE.Scene(); S.background = t; // the lamps are far brighter than the room, so they are lit panels, not paint: that is what gives glass its hard little highlights
  const lamp = (az, el, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * .98, k * .94), side: THREE.DoubleSide })); m.position.setFromSphericalCoords(10, PI / 2 - el, az); m.lookAt(0, 0, 0); S.add(m); };
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(.75, 19.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(15, 14.8, 14.2), side: THREE.DoubleSide })); m.position.set(4.6, 7.4, -1.5); m.up.set(0, 0, 1); m.lookAt(0, 0, -1.5); S.add(m); } // a tube light along the ceiling, off to one side
  lamp(-1.7, .62, 2.6, 2.2, 2.6); lamp(2.9, .5, 1.2, 1.6, 2.2); lamp(0, 1.5, 10, 10, .5);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(S, 0, .1, 100); if (envRT) envRT.dispose(); envRT = rt; ENV.map = rt.texture; for (const m of ENV.users) { m.envMap = rt.texture; m.needsUpdate = true; } t.dispose(); pm.dispose(); MI.ver++;
}

// ---------------------------------------------------------------- the phone's camera: a soft far end, a soft shoulder on the highlights, a little grain
const POST = { rt: null, on: true, focus: 60, blur: 1, t: 0, mat: null, scene: null, cam: null,
  init() {
    const o = { type: THREE.HalfFloatType, samples: 4, depthBuffer: true }; this.rt = new THREE.WebGLRenderTarget(4, 4, o); this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType;
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { c: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 1 }, far: { value: 1 }, focus: { value: 60 }, blur: { value: 1 }, t: { value: 0 }, asp: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D c; uniform highp sampler2D d; uniform vec2 px; uniform float near, far, focus, blur, t, asp;
        float dist(vec2 u){ float z = texture2D(d, u).x; return near * far / (far - z * (far - near)); }
        float coc(float z){ float k = z > focus ? (z - focus * 1.18) / z : (focus * .72 - z) / z * .6; return clamp(k * blur, 0., 1.); }
        float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
        void main(){
          float r = coc(dist(v)); vec3 a = texture2D(c, v).rgb; float w = 1.; float R = r * (asp > 1. ? .0055 : .0115), sp = rnd(gl_FragCoord.xy) * .6;
          if (r > .03) for (int i = 1; i < 19; i++) { float f = float(i), q = sqrt(f / 18.), an = f * 2.39996 + sp; vec2 u = v + vec2(cos(an), sin(an) * asp) * q * R; float s = coc(dist(u)); float k = clamp(s / max(r, .001) * 1.4, .06, 1.); a += texture2D(c, u).rgb * k; w += k; }
          a /= w; vec2 e = v - .5; a *= 1. - dot(e, e) * .22;
          a = mix(a, 1. - exp(-(a - .72) / .28) * .28 , step(.72, a)); // highlights roll off instead of clipping
          a = mix(a * 12.92, 1.055 * pow(max(a, 0.), vec3(1. / 2.4)) - .055, step(.0031308, a));
          float l = dot(a, vec3(.3, .6, .1)), n = rnd(gl_FragCoord.xy * .5) + rnd(gl_FragCoord.yx * .37 + 3.1) - 1.; a += n * (.013 + .015 * (1. - l));
          gl_FragColor = vec4(a, 1.); }` });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.scene.add(q); this.size();
  },
  size() { const v = renderer.getDrawingBufferSize(new THREE.Vector2()); this.rt.setSize(v.x, v.y); this.mat.uniforms.px.value.set(1 / v.x, 1 / v.y); this.mat.uniforms.asp.value = v.x / v.y; },
  draw() {
    if (!this.on || !Q.high) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    if (!this.rt) { const x = renderer.extensions; if (!x.has('EXT_color_buffer_half_float') && !x.has('EXT_color_buffer_float')) { this.on = false; this.draw(); return; } this.init(); } const u = this.mat.uniforms; renderer.setRenderTarget(this.rt); renderer.render(scene, camera); renderer.setRenderTarget(null);
    u.c.value = this.rt.texture; u.d.value = this.rt.depthTexture; u.near.value = camera.near; u.far.value = camera.far; u.focus.value = this.focus; u.blur.value = this.blur; this.t = (this.t + 1.7) % 61; u.t.value = this.t; renderer.render(this.scene, this.cam);
  } };

// ---------------------------------------------------------------- marbles: ten solid colours, glossy as glass
const MARBLES = [
  { id: 'white', name: 'White', c: 0xf2f0e9 }, { id: 'orange', name: 'Orange', c: 0xf47a12 }, { id: 'purple', name: 'Purple', c: 0x7438c2 }, { id: 'green', name: 'Green', c: 0x25a838, a: 1 }, { id: 'yellow', name: 'Yellow', c: 0xf6cf10 },
  { id: 'red', name: 'Red', c: 0xd9221c }, { id: 'pink', name: 'Pink', c: 0xf597c2 }, { id: 'blue', name: 'Blue', c: 0x1b7ce0, a: 0 }, { id: 'black', name: 'Black', c: 0x121214 }, { id: 'magenta', name: 'Magenta', c: 0xd41c8c },
];
MARBLES.forEach(d => { d.ui = '#' + new THREE.Color(d.c).getHexString(); d.dk = '#' + new THREE.Color(d.c).multiplyScalar(.3).getHexString(); });
const shiny = m => { m.envMap = ENV.map; ENV.users.push(m); return m; };
const sphereGeo = new THREE.SphereGeometry(R, 44, 30);
const boardG = new THREE.Group(); scene.add(boardG);
const meshes = MARBLES.map(def => { const m = new THREE.Mesh(sphereGeo, shiny(new THREE.MeshPhysicalMaterial({ color: def.c, roughness: .45, metalness: 0, clearcoat: 1, clearcoatRoughness: .035, envMapIntensity: 1 }))); m.castShadow = true; m.visible = false; boardG.add(m); return m; });
// a small picture of a marble, taken with the game's own camera and light, for lists and buttons
const MI = { ver: 0, cache: {}, sc: null, cam: null, ball: null, cv: null, q: 0 };
function micon(key, mat) {
  const k = key + ':' + MI.ver; if (MI.cache[k]) return MI.cache[k];
  if (!MI.sc) { MI.sc = new THREE.Scene(); MI.sc.background = new THREE.Color(0x24150d); MI.cam = new THREE.PerspectiveCamera(20, 1, .1, 60); MI.cam.position.set(0, R * 1.2, R * 5.62); MI.cam.lookAt(0, 0, 0); MI.ball = new THREE.Mesh(sphereGeo, mat); MI.ball.rotation.set(.5, -.6, .2); const d = new THREE.DirectionalLight(0xfffaf2, 1.5); d.position.set(.5, .8, .6); MI.sc.add(MI.ball, d, new THREE.HemisphereLight(0xffffff, 0x5a5048, 1.5)); MI.cv = document.createElement('canvas'); MI.cv.width = MI.cv.height = 112; }
  const pr = renderer.getPixelRatio(), S = 224, el = renderer.domElement; if (el.width < S || el.height < S) return '';
  MI.ball.material = mat; renderer.setRenderTarget(null); renderer.setViewport(0, 0, S / pr, S / pr); renderer.setScissor(0, 0, S / pr, S / pr); renderer.setScissorTest(true); renderer.render(MI.sc, MI.cam); renderer.setScissorTest(false); renderer.setViewport(0, 0, el.width / pr, el.height / pr);
  const g = MI.cv.getContext('2d'); g.clearRect(0, 0, 112, 112); g.save(); g.beginPath(); g.arc(56, 56, 55.5, 0, 7); g.clip(); g.drawImage(el, 0, el.height - S, S, S, 0, 0, 112, 112); g.restore();
  if (!MI.q) { MI.q = 1; queueMicrotask(() => { MI.q = 0; if (!window.__arSkip) { placeBlobs(); POST.draw(); } }); } // put the real picture back before anyone sees the small one
  return MI.cache[k] = MI.cv.toDataURL('image/png');
}
// marbles painted by hand at the paint bench, kept on this phone or computer
let MINE = store.get('mine', []); const CUM = {};
const mineRec = id => MINE.find(r => r.id === id);
function cuMat(id) { // its paint is kept as a picture; here it goes back on a ball
  const rec = mineRec(id); if (!rec) return meshes[0].material; let c = CUM[id];
  if (!c) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const mat = shiny(new THREE.MeshPhysicalMaterial({ map, color: 0xffffff, roughness: .45, metalness: 0, clearcoat: 1, clearcoatRoughness: .035, envMapIntensity: 1 })), m = new THREE.Mesh(sphereGeo, mat); m.castShadow = true; m.visible = false; boardG.add(m); c = CUM[id] = { cv, map, mat, mesh: m, t: null, ok: false }; }
  if (c.t !== rec.t) { c.t = rec.t; c.ok = false; const g = c.cv.getContext('2d'); const avg = () => { try { const d = g.getImageData(0, 96, 512, 64).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 64) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } const n = d.length / 64; c.avg = (Math.round(r / n) << 16) | (Math.round(gg / n) << 8) | Math.round(b / n); } catch (e) {} };
    if (PB.cv && PB.kept === rec.t) { g.drawImage(PB.cv, 0, 0); c.ok = true; avg(); } else { g.fillStyle = '#d8d4c8'; g.fillRect(0, 0, 512, 256); const im = new Image(); im.onload = () => { if (c.t !== rec.t) return; g.drawImage(im, 0, 0, 512, 256); c.map.needsUpdate = true; c.ok = true; avg(); paintIn(); }; im.src = rec.d; } c.map.needsUpdate = true; }
  return c.mat; }
// a painted marble's picture takes a moment to open, and the front screen was drawn before it had, so every one showed as plain white until something redrew the list (a player, 12/31). Now each picture on the screen is made again as its paint arrives
let paintT = 0; function paintIn() { clearTimeout(paintT); paintT = setTimeout(() => document.querySelectorAll('.mi[data-cu]').forEach(e => { if (!mineRec(e.dataset.cu)) return; const u = pdef({ cu: e.dataset.cu }).icon; if (u) e.style.backgroundImage = `url(${u})`; }), 30); }
const cuMesh = id => { cuMat(id); return CUM[id] ? CUM[id].mesh : meshes[0]; };
const everyMesh = () => meshes.concat(Object.values(CUM).map(c => c.mesh));
// what a racer's marble is called and looks like, whether it is one of the ten or one painted by hand
function pdef(p) { const rec = p.cu ? mineRec(p.cu) : null; if (rec) { const mat = cuMat(rec.id); return { name: rec.name, icon: micon('c' + rec.id + rec.t + (CUM[rec.id].ok ? 1 : 0), mat), a: undefined }; } const d = MARBLES[p.mi] || MARBLES[0]; return { name: d.name, icon: micon('s' + d.id, meshes[MARBLES.indexOf(d)].material), a: d.a }; }
const mi = p => `<i class="mi"${p.cu ? ` data-cu="${esc(p.cu)}"` : ''} style="background-image:url(${pdef(p).icon})"></i>`;
// the dark patch where each marble touches the board, and the wider soft one round it
const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x120d09, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  alphaMap: canvasTex(128, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, '#f0f0f0'); a.addColorStop(.3, '#d8d8d8'); a.addColorStop(.46, '#8c8c8c'); a.addColorStop(.66, '#383838'); a.addColorStop(.84, '#101010'); a.addColorStop(1, '#000'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); }) }), 10);
blobs.frustumCulled = false; blobs.renderOrder = 1; boardG.add(blobs); { const cs = blobs.material.alphaMap; cs.colorSpace = THREE.NoColorSpace; }
const _bm = new THREE.Matrix4(), _bs = new THREE.Matrix4(), _bp = new THREE.Vector3();
const GHN = 5, ghosts = new THREE.InstancedMesh(sphereGeo, new THREE.MeshLambertMaterial({ transparent: true, opacity: .2, depthWrite: false }), 10 * GHN); ghosts.frustumCulled = false; ghosts.count = 0; ghosts.renderOrder = 2; boardG.add(ghosts);
const _gc = new THREE.Color();
function smear(r) { // called each frame of a race with the marbles' speeds
  let n = 0; if (r && Q.high) for (let k = 0; k < r.sim.M.length; k++) { const m = r.sim.M[k], v = Math.hypot(m.vx, m.vy); if (v < 42 || m.hole > 0 || m.state === 2) continue; const p = r.f[k], L = Math.min(2.6, (v - 30) * .02), col = p.cu ? (CUM[p.cu] && CUM[p.cu].avg) || 0x999999 : MARBLES[p.mi].c;
    for (let i = 1; i <= GHN; i++) { const f = i / GHN * L / v; _bm.makeScale(1 - i * .035, 1 - i * .035, 1 - i * .035).setPosition(at(m.x - m.vx * f, R + (m.z || 0), m.y - m.vy * f / (m.g || 1), _bp)); ghosts.setMatrixAt(n, _bm); ghosts.setColorAt(n, _gc.set(col)); n++; } }
  ghosts.count = n; if (n) { ghosts.instanceMatrix.needsUpdate = true; if (ghosts.instanceColor) ghosts.instanceColor.needsUpdate = true; }
}
function placeBlobs() { let n = 0; for (const m of everyMesh()) if (m.visible && n < 10 && m.userData.run) { const q = m.userData.run; if (q[1] < .5) continue; const k = 1 + (q[1] - R) * .12; frameM(BB, clamp(q[0] - .34, -HW, HW), .02, q[2] + .2, _bm).multiply(_bs.makeScale(R * 4.5 * k, 1, R * 4.5 * k)); blobs.setMatrixAt(n++, _bm); } else if (m.visible && n < 10 && m.position.y > .5) { _bm.makeScale(R * 4.5, 1, R * 4.5).setPosition(m.position.x - .34, .02, m.position.z + .2); blobs.setMatrixAt(n++, _bm); } blobs.count = n; blobs.instanceMatrix.needsUpdate = true; }
function setQuality(high) { if (Q.high === high) return; Q.high = high; store.set('low', high ? 0 : 1); sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } resize(); }

// ---------------------------------------------------------------- the board, drawn
// Every section's floor and tops are one photograph of a real-looking wooden section, taken straight down and laid on the shapes
// from above, so grain, paint, saw marks and the shade round each block all belong to that spot. Sides get a photo of a sawn pine edge.
const BASE = 6, FW = HW + RAILW, SC = { pine: 26, clear: 10, clearTop: 10 };
const MAT = {}, PHOTO = {};
function glareTex() { const t = canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(205,228,230,.2)'; g.fillRect(0, 0, w, h); let a = 7; const q = () => (a = (a * 16807 + 11) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) { const x = q() * w, ww = 6 + q() * 34, k = .15 + q() * .45, gr = g.createLinearGradient(x - ww, 0, x + ww, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${k})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; for (const d of [-w, 0, w]) { g.save(); g.translate(d, 0); g.fillRect(x - ww, 0, ww * 2, h); g.restore(); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.6, .6); return t; }
function mats() {
  if (MAT.pine) return MAT;
  const mr = { ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping }, pine = tex('pine', woodFallback, mr), side = tex('side', woodFallback, { ws: THREE.MirroredRepeatWrapping, wt: THREE.ClampToEdgeWrapping });
  // photographs of real surfaces for everything that is a model and not a flat section: how many times each is repeated depends on how its shape is measured (boards and blocks in centimetres, turned things once round)
  const mt = (n, col, rep, o = {}) => tex('m/' + n, () => flatTex(col, '#ffffff'), { ...mr, rep, ...o });
  MAT.pine = new THREE.MeshLambertMaterial({ map: pine, vertexColors: true });
  MAT.side = new THREE.MeshLambertMaterial({ map: side, vertexColors: true });
  MAT.dark = new THREE.MeshBasicMaterial({ color: 0x17120e });
  MAT.clear = shiny(new THREE.MeshPhysicalMaterial({ map: glareTex(), color: 0xe6f2f3, transparent: true, opacity: .5, roughness: .04, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false }));
  MAT.clearTop = shiny(new THREE.MeshPhysicalMaterial({ color: 0xd3ecec, transparent: true, opacity: .68, roughness: .16, envMapIntensity: .9, side: THREE.DoubleSide, depthWrite: false }));
  MAT.drum = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, map: canvasTex(512, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(214,228,232,.11)'; g.fillRect(0, 0, w, h); for (const [x, ww, a] of [[40, 26, .5], [84, 7, .34], [196, 40, .26], [300, 9, .4], [322, 22, .2], [430, 30, .36], [476, 6, .3]]) { const gr = g.createLinearGradient(x - ww, 0, x + ww, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - ww, 0, ww * 2, h); } g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, w, 3); g.fillStyle = 'rgba(190,205,210,.34)'; g.fillRect(0, h - 4, w, 4); }) }); // a clear acrylic drum: nearly nothing, but for the light it catches
  MAT.gloss = shiny(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .35, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1 }));
  MAT.rubber = shiny(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .46, clearcoat: .25, clearcoatRoughness: .5, envMapIntensity: .55 }));
  MAT.spout = shiny(new THREE.MeshStandardMaterial({ color: 0xb87a4b, roughness: .3, metalness: 1, envMapIntensity: 1.1, side: THREE.DoubleSide }));
  MAT.steel = shiny(new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: .28, metalness: 1, envMapIntensity: 1.2 }));
  MAT.paint = shiny(new THREE.MeshStandardMaterial({ map: mt('white', '#e8e6e0', [1 / 11, 1 / 11]), vertexColors: true, roughness: .5, envMapIntensity: .3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); MAT.cleat = new THREE.MeshLambertMaterial({ map: mt('slat', '#d9b57c', [1, .05]), color: 0xfff2dc });
  MAT.belt = shiny(new THREE.MeshStandardMaterial({ map: mt('belt', '#333234', [1 / 15, 1 / 15]), roughness: .82, envMapIntensity: .25, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  MAT.chrome = shiny(new THREE.MeshStandardMaterial({ map: mt('steelside', '#b9bdc2', [3, 1.6]), color: 0xf4f5f7, roughness: .3, metalness: .96, envMapIntensity: 1.3 })); MAT.steelTop = shiny(new THREE.MeshStandardMaterial({ map: mt('steeltop', '#b9bdc2', [1, 1]), color: 0xffffff, roughness: .34, metalness: .8, envMapIntensity: 1.15 }));
  MAT.tin = shiny(new THREE.MeshStandardMaterial({ map: mt('zinc', '#c9ced3', [1.5, 1.5]), color: 0xffffff, roughness: .4, metalness: .72, envMapIntensity: 1.05, side: THREE.DoubleSide })); MAT.pawn = shiny(new THREE.MeshStandardMaterial({ map: mt('steel', '#d8dade', [2, 2]), color: 0xffffff, roughness: .24, metalness: .92, envMapIntensity: 1.3 }));
  MAT.black = shiny(new THREE.MeshStandardMaterial({ map: mt('black', '#2c2c2f', [1.4, 1.4]), color: 0xf0f0f4, roughness: .42, metalness: .55, envMapIntensity: .95 })); MAT.mahog = shiny(new THREE.MeshPhysicalMaterial({ map: mt('mahog', '#6a3321', [1.7, 1.7]), roughness: .46, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .5 })); MAT.wood = new THREE.MeshLambertMaterial({ map: mt('pine', '#e4d0ab', [1, 1]), color: 0xfffaf0 });
  MAT.kick = shiny(new THREE.MeshPhysicalMaterial({ map: mt('red', '#c8261e', [1.6, 1.6]), roughness: .36, clearcoat: .9, clearcoatRoughness: .12, envMapIntensity: .55 })); MAT.cone = shiny(new THREE.MeshPhysicalMaterial({ map: mt('turned', '#eeeeea', [2, 1]), color: 0xffffff, roughness: .34, clearcoat: .8, clearcoatRoughness: .16, envMapIntensity: .85 }));
  MAT.cap = shiny(new THREE.MeshPhysicalMaterial({ map: mt('cap', '#eeeeea', [1, 1]), color: 0xffffff, roughness: .32, clearcoat: .9, clearcoatRoughness: .1, envMapIntensity: .6 })); MAT.capSide = shiny(new THREE.MeshPhysicalMaterial({ map: mt('white', '#eeeeea', [2, .2]), color: 0xffffff, roughness: .34, clearcoat: .9, clearcoatRoughness: .1, envMapIntensity: .65 }));
  MAT.turf = new THREE.MeshLambertMaterial({ map: mt('turf', '#4a7a34', [1, 1]), alphaTest: .45, side: THREE.DoubleSide, color: 0xb8c0a8 });
  MAT.grass = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  MAT.disc = shiny(new THREE.MeshStandardMaterial({ map: tex('disc', () => flatTex('#d8c49a', '#b9a070')), color: 0xe9e6ee, roughness: .5, envMapIntensity: .5 }));
  MAT.glow = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .92, depthTest: false });
  MAT.bad = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: .92, depthTest: false });
  return MAT;
}
const ALT = { op10: 2, pg0: 1, pg1: 1, dm00: 1, dm10: 1, bp0: 1 }; // how many extra photographs a section has (img/s/<name>b.webp, c...)
const SYM = { dm: 1, pg: 1, sl: 1, is: 1, wd: 1, bp: 1, op: 1, tt: 1, start: 1, ow: 1, ac: 1, st: 1, cn: 1 }; // sections that are the same either way round: their photo can be turned over
function photoMat(B, s) { // the picture for one section; a plain painted stand-in shows until it arrives
  const k = s.pk || s.key; if (PHOTO[k]) return PHOTO[k];
  const len = k.startsWith('op10') ? 40 : k === 'bw' ? 50 : s.y1 - s.y0; /* the bowl's photo is of the upper board alone */
  const t = tex('s/' + k, () => canvasTex(168, Math.round(168 * len / (2 * FW)), (g, w) => { const q = w / (2 * FW), mx = s.m ? -1 : 1; g.fillStyle = '#b5aa9e'; g.fillRect(0, 0, 999, 999); g.fillStyle = '#dcc39a'; g.fillRect(0, 0, RAILW * q, 999); g.fillRect(w - RAILW * q, 0, 99, 999); const path = pts => { g.beginPath(); for (const p of pts) g.lineTo((p[0] * mx + FW) * q, (s.u ? s.y1 - p[1] : p[1] - s.y0) * q); g.closePath(); g.fill(); };
    const paint = c => c[0] === '#' ? c : c === 'carbon' ? '#26282e' : c === 'checker' ? '#8a8a88' : c === 'clear' ? 'rgba(255,255,255,.2)' : '#e4d0ab';
    for (const D of B.decals) if (D.sec === s.idx) { g.fillStyle = paint(D.col); path(D.pts); } for (const P of B.polys) if (P.sec === s.idx) { g.fillStyle = paint(P.top); path(P.pts); } }), { ws: THREE.ClampToEdgeWrapping, wt: THREE.ClampToEdgeWrapping });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: .46, metalness: 0, envMapIntensity: .3 }); PHOTO[k] = shiny(m); m.userData.len = len; return m;
}
// ---- the workbench the board lies on while it is being built (12/30, Nate: "it's not sitting on a workbench for me to work on").
// It is as long as the board needs. The tools are photographs lying flat on it, each with its own shade (img/ui/tools.webp, made by _build/photos/bench.py)
const BENCH = { y: 3.4, hw: 62, tools: [ // name, cell on the sheet, size of the cell in cm, where it lies (across, along), how far it is turned
  ['marbles', 10, 14.4, -27, 20, .12], ['pencil', 0, 20.4, 25.5, 6, -.5], ['paint', 5, 18, 28, 44, .5], ['shave', 8, 15.6, -26, 62, 0], ['plane', 4, 27.6, -43, 38, 1.35], ['square', 1, 32.4, 46, 22, .25], ['chisel', 2, 28.8, 27, 92, .55],
  ['dowel', 9, 15.6, -27, 104, .6], ['tape', 3, 18, 45, 72, -.4], ['mallet', 7, 32.4, -45, 84, .9], ['glue', 11, 21.6, 28, 134, 1.2], ['sand', 6, 15.6, -26, 146, .3]] };
function benchFor(L, y00) {
  const g = new THREE.Group(), z0 = -58, z1 = L + 46, H = BENCH.hw, Y = BENCH.y, wood = MAT.bench || (MAT.bench = new THREE.MeshLambertMaterial({ map: tex('ui/benchtop', () => flatTex('#7d5532', '#6b4526'), { ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping }) })), edge = MAT.benchE || (MAT.benchE = new THREE.MeshLambertMaterial({ map: wood.map, color: 0x8d8078 }));
  const slab = (x0, x1, a, b, c, d, m) => { const o = new THREE.BoxGeometry(x1 - x0, b - a, d - c), uv = o.attributes.uv, q = o.attributes.position, n = o.attributes.normal; o.translate((x0 + x1) / 2, (a + b) / 2, (c + d) / 2); // the planks run the length of the bench
    for (let i = 0; i < uv.count; i++) { const X = q.getX(i), Yy = q.getY(i), Z = q.getZ(i); uv.setXY(i, (Math.abs(n.getZ(i)) > .5 ? X : Z) / 132, (Math.abs(n.getY(i)) > .5 ? X : Yy) / 88); } const me = new THREE.Mesh(o, m); g.add(me); return me; };
  slab(-H, H, Y - 8, Y, z0, z1, wood).receiveShadow = true; slab(-H + 3, H - 3, Y - 20, Y - 8, z0 + 4, z1 - 4, edge); const legs = [z0 + 10]; for (let z = z0 + 170; z < z1 - 60; z += 170) legs.push(z); legs.push(z1 - 10); for (const z of legs) for (const sx of [-1, 1]) slab(sx * (H - 10) - 5, sx * (H - 10) + 5, -84, Y - 8, z - 5, z + 5, edge);
  // the soft shade under the board, wider toward the high end
  const sh = MAT.benchS || (MAT.benchS = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x0d0603, alphaMap: canvasTex(64, 64, c => { const im = c.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const e = Math.min(1, Math.min(x, 63 - x) / 15) , f = Math.min(1, Math.min(y, 63 - y) / 3), k = e * e * (3 - 2 * e) * f * .72; im.data.set([k * 255, k * 255, k * 255, 255], (y * 64 + x) * 4); } c.putImageData(im, 0, 0); }) })); sh.alphaMap.colorSpace = THREE.NoColorSpace;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(2 * FW + 15, L + 40).rotateX(-PI / 2), sh); s.position.set(1.2, Y + .05, (L - 27) / 2 + 1); g.add(s);
  const tm = MAT.tools || (MAT.tools = new THREE.MeshBasicMaterial({ map: tex('ui/tools', () => canvasTex(4, 4, c => c.clearRect(0, 0, 4, 4)), { ws: THREE.ClampToEdgeWrapping, wt: THREE.ClampToEdgeWrapping }), transparent: true, depthWrite: false })), A = { pos: [], nor: [], uv: [], col: [], idx: [] };
  for (let k = 0; k * 176 < L + 30; k++) for (const [, c, S, x0, z, a0] of BENCH.tools) { const x = k % 2 ? -x0 : x0, zz = z - 24 + k * 176, a = a0 + k * 2.2, h = S / 2, cs = Math.cos(a), sn = Math.sin(a), u = (c % 4) / 4, v = 1 - Math.floor(c / 4) / 3, i = A.pos.length / 3; if (zz + h > z1 || zz - h < z0) continue;
    for (const [px, pz] of [[-h, -h], [h, -h], [h, h], [-h, h]]) { A.pos.push(x + px * cs - pz * sn, Y + .09, zz + px * sn + pz * cs); A.nor.push(0, 1, 0); A.uv.push(u + (px / S + .5) / 4, v - (pz / S + .5) / 3); } A.idx.push(i, i + 2, i + 1, i, i + 3, i + 2); }
  const t = new THREE.Mesh(accGeo(A), tm); t.renderOrder = 1; g.add(t); return g;
}
// the same bench, as wide as a board that turns needs, with the tools lying wherever the board leaves room
function tableFor(B, fp, fb) {
  const g = new THREE.Group(), Y = BENCH.y, x0 = fb[0] - 52, x1 = fb[1] + 52, z0 = fb[2] - 32, z1 = fb[3] + 46; benchFor(10, 0); const wood = MAT.bench, edge = MAT.benchE;
  const slab = (a, b, c, d, e, f, m) => { const o = new THREE.BoxGeometry(b - a, d - c, f - e), uv = o.attributes.uv, q = o.attributes.position, n = o.attributes.normal; o.translate((a + b) / 2, (c + d) / 2, (e + f) / 2); for (let i = 0; i < uv.count; i++) { const X = q.getX(i), Yy = q.getY(i), Z = q.getZ(i); uv.setXY(i, (Math.abs(n.getZ(i)) > .5 ? X : Z) / 132, (Math.abs(n.getY(i)) > .5 ? X : Yy) / 88); } const me = new THREE.Mesh(o, m); g.add(me); return me; };
  slab(x0, x1, Y - 8, Y, z0, z1, wood).receiveShadow = true; slab(x0 + 3, x1 - 3, Y - 20, Y - 8, z0 + 4, z1 - 4, edge); for (const x of [x0 + 10, x1 - 10]) for (const z of [z0 + 10, (z0 + z1) / 2, z1 - 10]) slab(x - 5, x + 5, -84, Y - 8, z - 5, z + 5, edge);
  const w = x1 - x0, d = z1 - z0, N = 256, c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'); q.fillStyle = '#000'; q.fillRect(0, 0, N, N); q.setTransform(N / w, 0, 0, N / d, 0, 0); q.lineJoin = 'round'; q.strokeStyle = '#fff'; for (const [ww, a] of [[2 * FW + 16, .1], [2 * FW + 11, .14], [2 * FW + 6, .2], [2 * FW, .3], [2 * FW - 8, .4]]) { q.globalAlpha = a; q.lineWidth = ww; q.beginPath(); for (const p of fp) q.lineTo(p[0] - x0 + 1.5, p[1] - z0 + 1); q.stroke(); } // the soft shade under the board
  const am = new THREE.CanvasTexture(c); am.colorSpace = THREE.NoColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x0d0603, alphaMap: am })); s.position.set((x0 + x1) / 2, Y + .05, (z0 + z1) / 2); g.add(s);
  const A = { pos: [], nor: [], uv: [], col: [], idx: [] }, put = []; let sd = 11; const rnd = () => (sd = (sd * 16807 + 11) % 2147483647) / 2147483647, most = Math.min(24, 8 + Math.round(w * d / 9000));
  for (let k = 0, i = 0; k < 900 && put.length < most; k++) { const [, cell, S] = BENCH.tools[i % 12], h = S / 2, x = lerp(x0 + h, x1 - h, rnd()), z = lerp(z0 + h, z1 - h, rnd()); if (fp.some(p => Math.hypot(p[0] - x, p[1] - z) < FW + h * .8 + 2) || put.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + h) * .95)) { if (k % 40 === 39) i++; continue; } put.push([x, z, h]); i++;
    const a = rnd() * 6.28, cs = Math.cos(a), sn = Math.sin(a), u = (cell % 4) / 4, v = 1 - Math.floor(cell / 4) / 3, b = A.pos.length / 3; for (const [px, pz] of [[-h, -h], [h, -h], [h, h], [-h, h]]) { A.pos.push(x + px * cs - pz * sn, Y + .09, z + px * sn + pz * cs); A.nor.push(0, 1, 0); A.uv.push(u + (px / S + .5) / 4, v - (pz / S + .5) / 3); } A.idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  const t = new THREE.Mesh(accGeo(A), MAT.tools); t.renderOrder = 1; g.add(t); return g;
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
const shade = (v, w = 1) => ({ r: v * w, g: v * w * .985, b: v * w * .96 });
const SLOPE = [[0, 0], [.07, .4], [.2, .66], [.42, .85], [.7, .96], [1, 1]]; // a hand-carved bank: how far in, how high
// a flat patch, or a strip, of a section's photograph: the picture is laid straight down on whatever is there
function pv(F, x, y, z, nx = 0, ny = 1, nz = 0) { const A = F.a; A.pos.push(x, y, z); A.nor.push(nx, ny, nz); let v = (z - F.y0) / F.len; if (F.fold) { v = ((v % 2) + 2) % 2; if (v > 1) v = 2 - v; } A.uv.push((x * F.mx + FW) / (2 * FW), F.u ? v : 1 - v); return A.pos.length / 3 - 1; }
function pflat(F, pts, y) { const b = pts.map(q => pv(F, q[0], y, q[1])); for (const t of THREE.ShapeUtils.triangulateShape(pts.map(q => new THREE.Vector2(q[0], q[1])), [])) { const a = pts[t[0]], c = pts[t[1]], d = pts[t[2]]; if ((c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]) >= 0) F.a.idx.push(b[t[0]], b[t[1]], b[t[2]]); else F.a.idx.push(b[t[0]], b[t[2]], b[t[1]]); } }
function pquad(F, p) { const b = p.map(q => pv(F, q[0], q[1], q[2])), up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]); if (up >= 0) F.a.idx.push(b[0], b[1], b[2], b[0], b[2], b[3]); else F.a.idx.push(b[0], b[2], b[1], b[0], b[3], b[2]); }
// a strip of sawn edge: shaded by hand (light at the top, dark at the floor), so it is lit as if it faced the ceiling
function sawn(S, p, n, c0, c1, uv) { const b = S.pos.length / 3; quad(S, 1, p, n, c0, uv); for (let k = 0; k < 4; k++) { S.nor[(b + k) * 3] = 0; S.nor[(b + k) * 3 + 1] = 1; S.nor[(b + k) * 3 + 2] = 0; } for (const k of [2, 3]) { S.col[(b + k) * 3] = c1.r; S.col[(b + k) * 3 + 1] = c1.g; S.col[(b + k) * 3 + 2] = c1.b; } }
function addPoly(W, F, P) { // a block: its top and carved slopes from the photo, its sawn sides darker toward the floor
  const pts = P.pts, n = pts.length, y0 = P.base, y1 = P.base + P.h, clear = P.top === 'clear'; if (P.base > 0) return; // painted-on shapes are in the photo
  const en = [], mit = []; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; en.push([dz / l, -dx / l]); }
  for (let i = 0; i < n; i++) { const p = en[(i + n - 1) % n], q = en[i]; let mx = p[0] + q[0], mz = p[1] + q[1]; const l = Math.hypot(mx, mz); if (l < 1e-6) { mx = q[0]; mz = q[1]; } else { mx /= l; mz /= l; } mit.push([mx, mz, Math.max(.45, mx * q[0] + mz * q[1])]); }
  if (clear) { flat(W.get('clearTop'), 10, pts, y1, null); for (let i = 0; i < n; i++) { const a = pts[i], d = pts[(i + 1) % n], e = en[i]; if (Math.abs(a[0]) >= HW && Math.abs(d[0]) >= HW && a[0] * d[0] > 0) continue; quad(W.get('clear'), 10, [[a[0], y1, a[1]], [d[0], y1, d[1]], [d[0], y0, d[1]], [a[0], y0, a[1]]], [e[0], 0, e[1]], null); } return; }
  const bv = .07, w = pts.map(p => p[2] || bv), at = (i, f) => [pts[i][0] - mit[i][0] * w[i] * f / (pts[i][2] ? 1 : mit[i][2]), pts[i][1] - mit[i][1] * w[i] * f / (pts[i][2] ? 1 : mit[i][2])];
  pflat(F, pts.map((p, i) => at(i, 1)), y1); const S = W.get('side'); let per = (pts[0][0] * 7 + pts[0][1] * 3) % 40;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = pts[i], d = pts[j], len = Math.hypot(d[0] - a[0], d[1] - a[1]); if (Math.abs(a[0]) >= HW && Math.abs(d[0]) >= HW && a[0] * d[0] > 0) { per += len; continue; }
    if (a[2] || d[2]) for (let k = 0; k < SLOPE.length - 1; k++) { const p = SLOPE[k], q = SLOPE[k + 1], a0 = at(i, p[0]), a1 = at(i, q[0]), d0 = at(j, p[0]), d1 = at(j, q[0]), h0 = y0 + P.h * p[1], h1 = y0 + P.h * q[1]; pquad(F, [[a1[0], h1, a1[1]], [d1[0], h1, d1[1]], [d0[0], h0, d0[1]], [a0[0], h0, a0[1]]]); }
    else { const ia = at(i, 1), id = at(j, 1), e = en[i], yb = y1 - bv; pquad(F, [[ia[0], y1, ia[1]], [id[0], y1, id[1]], [d[0], yb, d[1]], [a[0], yb, a[1]]]);
      const f = .8 + .1 * e[1], hi = shade(1.02, f), mi = shade(.86, f), lo = shade(.36, f), ym = y0 + (yb - y0) * .4, U = 15; // three tones up the side: a dark line at the floor
      for (const [ya, yc, ca, cc, va, vc] of [[yb, ym, hi, mi, 1, .4], [ym, y0, mi, lo, .4, 0]]) sawn(S, [[a[0], ya, a[1]], [d[0], ya, d[1]], [d[0], yc, d[1]], [a[0], yc, a[1]]], [e[0], 0, e[1]], ca, cc, [[per / U, va], [(per + len) / U, va], [(per + len) / U, vc], [per / U, vc]]); }
    per += len; }
}

// ---------------------------------------------------------------- pieces placed by hand
// Each loose piece is its own little model: its top is cut from a photograph of real loose pieces (three of each, so two blocks
// side by side are never the same bit of wood), its sides are the sawn edge, and the shade it throws on the floor is worked out
// from where the pieces stand, the same way the ready-made sections' photographs were shaded.
const OWN_AT = {"pine":{"len":49.0,"at":{"b":[[-13.2,4.6],[-6.5,4.6],[0.2,4.6]],"r":[[8.1,5.8],[-12.0,13.8],[-2.9,13.8]],"q":[[5.2,12.8],[-13.0,20.8],[-5.1,20.8]],"h":[[4.4,20.5],[-11.4,28.5],[-1.1,28.5]],"s":[[8.8,27.2],[-11.8,33.4],[-2.3,33.4]],"l":[[-8.6,37.4],[7.3,37.4],[-8.6,41.4],[7.3,41.4]],"p":[[-14.3,45.7],[-9.9,45.7],[-5.5,45.7],[-1.1,45.7],[3.3,45.7],[7.7,45.7],[12.1,45.7]]}},"paint":{"len":44.4,"at":{"b":[[-13.2,4.6],[-6.5,4.6],[0.2,4.6]],"r":[[8.1,5.8],[-12.0,13.8],[-2.9,13.8]],"q":[[5.2,12.8],[-13.0,20.8],[-5.1,20.8]],"h":[[4.4,20.5],[-11.4,28.5],[-1.1,28.5]],"s":[[8.8,27.2],[-11.8,33.4],[-2.3,33.4]],"l":[[-8.6,37.4],[7.3,37.4],[-8.6,41.4]]}}};
const OWNM = {}, OWNG = {}, OWN_IN = .955; // tops are cut a hair inside the photographed piece, so no floor shows at an edge
function ownMat(c) { if (OWNM[c]) return OWNM[c]; const col = OWN_COLS[c][1], t = tex('o/own-' + c, () => flatTex(col === 'pine' ? '#e4d0ab' : col, '#ffffff'), { ws: THREE.ClampToEdgeWrapping, wt: THREE.ClampToEdgeWrapping }); return OWNM[c] = shiny(new THREE.MeshStandardMaterial({ map: t, roughness: c ? .34 : .5, metalness: 0, envMapIntensity: c ? .42 : .3 })); }
function ownGeo(k, c, v) { // a piece's top and sides, drawn round its own middle
  const key = k + (c ? 1 : 0) + v; if (OWNG[key]) return OWNG[key];
  const d = OWN[k], A = OWN_AT[c ? 'paint' : 'pine'], at = A.at[k][v % A.at[k].length], h = k === 's' || k === 'l' ? 2.2 : 2, bv = .08, n = d.pts.length, pts = d.pts;
  const T = { pos: [], nor: [], uv: [], idx: [] }, S = { pos: [], nor: [], uv: [], col: [], idx: [] }, uv = (x, y) => [(at[0] + x * OWN_IN + FW) / (2 * FW), 1 - (at[1] + y * OWN_IN) / A.len];
  const tv = (x, y, yy) => { T.pos.push(x, yy, y); T.nor.push(0, 1, 0); const u = uv(x, y); T.uv.push(u[0], u[1]); return T.pos.length / 3 - 1; };
  let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const P = area < 0 ? pts.slice().reverse() : pts; // every outline the same way round
  const en = [], mit = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; en.push([dz / l, -dx / l]); }
  for (let i = 0; i < n; i++) { const p = en[(i + n - 1) % n], q = en[i]; let mx = p[0] + q[0], mz = p[1] + q[1]; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; const kk = Math.max(.45, mx * q[0] + mz * q[1]); mit.push([mx / kk, mz / kk]); }
  const inn = P.map((p, i) => [p[0] - mit[i][0] * bv, p[1] - mit[i][1] * bv]), ti = inn.map(q => tv(q[0], q[1], h));
  for (const t of THREE.ShapeUtils.triangulateShape(inn.map(q => new THREE.Vector2(q[0], q[1])), [])) { const a = inn[t[0]], cc = inn[t[1]], e = inn[t[2]]; if ((cc[1] - a[1]) * (e[0] - a[0]) - (cc[0] - a[0]) * (e[1] - a[1]) >= 0) T.idx.push(ti[t[0]], ti[t[1]], ti[t[2]]); else T.idx.push(ti[t[0]], ti[t[2]], ti[t[1]]); }
  let per = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[i], b = P[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]), e = en[i], yb = h - bv;
    const q0 = tv(inn[i][0], inn[i][1], h), q1 = tv(inn[j][0], inn[j][1], h), q2 = tv(b[0], b[1], yb), q3 = tv(a[0], a[1], yb); T.idx.push(q0, q2, q1, q0, q3, q2); // the eased top edge
    const hi = shade(1.02, .85), mi = shade(.86, .85), lo = shade(.36, .85), ym = yb * .4, U = 15;
    for (const [ya, yc, ca, cc, va, vc] of [[yb, ym, hi, mi, 1, .4], [ym, 0, mi, lo, .4, 0]]) sawn(S, [[a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yc, b[1]], [a[0], yc, a[1]]], [e[0], 0, e[1]], ca, cc, [[per / U, va], [(per + len) / U, va], [(per + len) / U, vc], [per / U, vc]]); per += len; }
  const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3)); top.setAttribute('normal', new THREE.Float32BufferAttribute(T.nor, 3)); top.setAttribute('uv', new THREE.Float32BufferAttribute(T.uv, 2)); top.setIndex(T.idx); top.userData.keep = true;
  const side = accGeo(S); side.userData.keep = true; return OWNG[key] = { top, side, h };
}
function ownDisc(v) { const key = 'pd' + v; if (OWNG[key]) return OWNG[key]; const at = OWN_AT.pine.at.p[v % 7], g = new THREE.CircleGeometry(1.3, 28).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (at[0] + p.getX(i) * .93 + FW) / (2 * FW), 1 - (at[1] + p.getZ(i) * .93) / OWN_AT.pine.len); g.userData.keep = true; return OWNG[key] = g; }
const capMats = {}; const capMat = col => capMats[col] || (capMats[col] = shiny(new THREE.MeshPhysicalMaterial({ color: col, roughness: .35, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1 })));
const tintMats = {}, tintOf = (k, base, col) => tintMats[k + col] || (tintMats[k + col] = (() => { const m = base.clone(); m.color.set(col); return shiny(m); })()), capTint = c => c, rubberOf = c => { const h = _c1.set(c).getHSL({}); return h.s > .5 && (h.h < .05 || h.h > .95) ? '#232325' : '#b5261d'; }, // red rubber, but black on a red bumper so the two can be told apart
   capSide = c => tintOf('s', mats().capSide, c), capTop = c => tintOf('t', mats().cap, c);
function ownModel(it) { // one loose piece, standing at its spot on the board
  const g = new THREE.Group(), M = mats(), GG = geos(), d = OWN[it.k];
  if (it.k === 'p') { const post = new THREE.Mesh(GG.post, M.side); post.scale.set(d.r, 2.3, d.r); post.rotation.y = it.v * 1.3; const top = new THREE.Mesh(ownDisc(it.v + it.c * 3), ownMat(0)); top.position.y = 2.3; top.rotation.y = it.v * 2.1; const cap = new THREE.Mesh(GG.dome, capMat(OWN_CAPS[it.c][1])); cap.position.y = 2.28; cap.scale.set(d.r * .56, .26, d.r * .56); g.add(post, top, cap); }
  else if (it.k === 'u') { for (const [geo, mat] of [[GG.bbase, M.steel], [GG.bpost, capSide(OWN_CAPS[it.c][1])], [GG.brub, tintOf('r', M.rubber, rubberOf(OWN_CAPS[it.c][1]))], [GG.bcap, capSide(OWN_CAPS[it.c][1])]]) { const m = new THREE.Mesh(geo, mat); m.scale.set(d.r, 2.4, d.r); g.add(m); } const top = new THREE.Mesh(GG.disc, capTop(OWN_CAPS[it.c][1])); top.position.y = 2.342; top.scale.set(d.r * .86, 1, d.r * .86); top.rotation.y = it.v * 1.9 + it.x; g.add(top); }
  else { const G0 = ownGeo(it.k, it.c, it.v), top = new THREE.Mesh(G0.top, ownMat(it.c)), side = new THREE.Mesh(G0.side, M.side); g.add(top, side); g.rotation.y = -it.a * PI / 12; }
  g.position.set(it.x, 0, it.y); g.userData.it = it; return g;
}
// the shade the loose pieces throw on the floor of their section: how much of the ceiling they hide from each spot
const SHQ = 5; // dots to the centimetre
function ownShade(sec, items, old) {
  const len = sec.y1 - sec.y0, w = Math.round(2 * HW * SHQ), h = Math.round(len * SHQ), cv = old ? old.image : document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff';
  for (const it of items) { const d = it.pts ? it : OWN[it.k] || it; g.beginPath(); if (d.r) g.arc((it.x + HW) * SHQ, (it.y - sec.y0) * SHQ, d.r * SHQ, 0, 7); else (it.pts || ownPts(it)).forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] + HW) * SHQ, (q[1] - sec.y0) * SHQ)); g.fill(); }
  const src = g.getImageData(0, 0, w, h), up = new Float32Array(w * h); for (let i = 0; i < w * h; i++) up[i] = src.data[i * 4] / 255;
  const blur = (a, r) => { const o = new Float32Array(a.length), t = new Float32Array(a.length); for (let pass = 0; pass < 2; pass++) { const s = pass ? t : a, dst = pass ? o : t; // twice over with a box is close to a soft round blur
      for (let y = 0; y < h; y++) { let acc = 0; for (let x = -r; x <= r; x++) acc += s[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { dst[y * w + x] = acc / (2 * r + 1); acc += s[y * w + clamp(x + r + 1, 0, w - 1)] - s[y * w + clamp(x - r, 0, w - 1)]; } }
      const s2 = dst.slice(); for (let x = 0; x < w; x++) { let acc = 0; for (let y = -r; y <= r; y++) acc += s2[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { dst[y * w + x] = acc / (2 * r + 1); acc += s2[clamp(y + r + 1, 0, h - 1) * w + x] - s2[clamp(y - r, 0, h - 1) * w + x]; } } }
    return o; };
  const b1 = blur(up, 1), b2 = blur(up, 3), b3 = blur(up, 7), out = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const a = Math.min(.86, .72 * b1[i] + .46 * b2[i] + .34 * b3[i]), dark = 1 - Math.pow(1 - a, 1.15); out.data[i * 4] = 14; out.data[i * 4 + 1] = 10; out.data[i * 4 + 2] = 7; out.data[i * 4 + 3] = Math.round(dark * 255 * (1 - up[i] * .0)); }
  g.putImageData(out, 0, 0); if (old) { old.needsUpdate = true; return old; } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function drawOwn(B, GA) { // every hand-built section: its pieces, and the shade under them
  const out = {};
  for (const s of B.secs) if (s.t === 'ow') { const items = B.own.filter(o => o.sec === s.idx), grp = new THREE.Group(), tx = ownShade(s, items), len = s.y1 - s.y0;
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(2 * HW, len).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); sh.position.set(0, .012, s.y0 + len / 2); sh.renderOrder = 0; grp.add(sh);
      const models = items.map(it => { const m = ownModel(it); grp.add(m); return m; }); GA(s.y0 + 1).add(grp); out[s.idx] = { grp, sh, tx, models, sec: s, items }; }
  return out;
}
function tuftGeo() { // fine fibres of model-maker's turf, each its own shade of green or straw, dark where they are packed together at the foot and leaning outward round the edge
  const pos = [], nor = [], col = [], idx = []; let s = 5; const rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647, lin = v => Math.pow(v / 255, 2.2);
  for (let k = 0; k < 760; k++) { const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * .62, lean = .15 + d * 1.05 + rnd() * .35, len = (.5 + rnd() * .34) * (1 - d * .45), az = a + (rnd() - .5) * 1.3, bx = Math.cos(a) * d, bz = Math.sin(a) * d, tx = bx + Math.cos(az) * Math.sin(lean) * len, tz = bz + Math.sin(az) * Math.sin(lean) * len, ty = Math.cos(lean) * len, wa = rnd() * PI, wx = Math.cos(wa) * .017, wz = Math.sin(wa) * .017, b = pos.length / 3, straw = rnd() < .16, g = .75 + rnd() * .5, c = straw ? [196, 178, 104] : [92 + rnd() * 34, 128 + rnd() * 26, 44 + rnd() * 20], f = .1 + .16 * rnd();
    pos.push(bx - wx, 0, bz - wz, bx + wx, 0, bz + wz, tx, ty, tz); for (let i = 0; i < 3; i++) nor.push(0, 1, 0); const C = c.map(v => lin(v) * g); col.push(...C.map(v => v * f), ...C.map(v => v * f), ...C); idx.push(b, b + 1, b + 2, b, b + 2, b + 1); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setIndex(idx); return out; }
const GEO = {}, BOX1 = new THREE.BoxGeometry(1, 1, 1); BOX1.userData.keep = true;
function tinted(g, v, lo) { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = lo === undefined ? v : lerp(lo, v, clamp(p.getY(i), 0, 1)); c.push(k, k * .985, k * .96); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; }
function geos() { if (GEO.cyl) return GEO; GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 24); GEO.cap = new THREE.CylinderGeometry(1, 1, 1, 24); GEO.post = tinted(new THREE.CylinderGeometry(1, 1, 1, 24, 3, true).translate(0, .5, 0), .8, .28); { const n = GEO.post.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); } GEO.ring = new THREE.TorusGeometry(1, .14, 10, 30); GEO.ring.rotateX(PI / 2);
  GEO.dome = new THREE.SphereGeometry(1, 24, 10, 0, PI * 2, 0, PI / 2); { const uv = GEO.dome.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * .8); } GEO.tuft = tuftGeo(); GEO.tube = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true);
  const lathe = (a, n = 36) => new THREE.LatheGeometry(a.map(q => new THREE.Vector2(q[0], q[1])), n); GEO.slug = lathe([[1, 0], [1, 0], [1, .95], [1, .95], [.985, .975], [.95, .99]]); GEO.disc = new THREE.CircleGeometry(1, 40).rotateX(-PI / 2); GEO.bbase = lathe([[1, 0], [1, 0], [1, .05], [1, .05], [.94, .08], [.74, .09]]); GEO.bpost = lathe([[.74, .05], [.74, .7]]); GEO.brub = lathe([[.74, .17], [.86, .17], [.95, .195], [.995, .26], [1, .36], [.995, .46], [.95, .525], [.86, .55], [.74, .55]]); GEO.bcap = lathe([[.74, .66], [.84, .66], [.84, .66], [.915, .69], [.94, .76], [.94, .84], [.915, .92], [.85, .965], [.8, .975]]); GEO.turf = turfGeo(); // a turned steel post with its edge eased
  Object.assign(GEO, chessmen(lathe)); GEO.cone = lathe([[1, 0], [1, 0], [.14, .955], [.09, .985], [0, 1]], 30);
  for (const k in GEO) GEO[k].userData.keep = true; return GEO; }
// several shapes as one; and a shape whose faces shade into one another unless they meet at a sharp corner
function join(list) { const pos = [], nor = [], uv = []; for (let g of list) { if (g.index) g = g.toNonIndexed(); const a = g.attributes; pos.push(...a.position.array); nor.push(...a.normal.array); uv.push(...a.uv.array); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return o; }
function soften(g, lim = .55) { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, at = new Map(), key = i => [0, 1, 2].map(k => Math.round(p.array[i * 3 + k] * 2e3)).join(), N = n.array.slice(); for (let i = 0; i < p.count; i++) { const k = key(i); if (!at.has(k)) at.set(k, []); at.get(k).push(i); } for (const L of at.values()) for (const i of L) { let x = 0, y = 0, z = 0; for (const j of L) if (N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] > lim) { x += N[j * 3]; y += N[j * 3 + 1]; z += N[j * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); } return g; }
// a turned chess set, each man one unit wide at the foot and one tall (a player, 1/1: "I like the chess men, but they're all pawns")
function chessmen(lathe) {
  const foot = [[1, 0], [1, 0], [1, .05], [.95, .075], [.95, .075], [.95, .13], [.88, .16]], L = (...a) => lathe(foot.concat(a), 30), box = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), ball = (rx, ry, y) => new THREE.SphereGeometry(1, 20, 12).scale(rx, ry, rx).translate(0, y, 0), G = {};
  G.man_p = L([.52, .24], [.37, .33], [.31, .48], [.35, .58], [.56, .63], [.56, .63], [.58, .655], [.52, .685], [.34, .7], [.44, .75], [.52, .82], [.51, .885], [.41, .945], [.23, .985], [0, 1]);
  { const a = [L([.58, .22], [.48, .32], [.43, .48], [.44, .62], [.62, .68], [.62, .68], [.68, .71], [.68, .71], [.68, .86], [.68, .86], [.47, .86], [.47, .86], [.47, .78], [0, .78])]; for (let k = 0; k < 6; k++) { const t = k / 6 * PI * 2; a.push(box(.22, .14, .36, .575 * Math.cos(t), .93, .575 * Math.sin(t), -t)); } G.man_r = join(a); }
  G.man_b = join([L([.52, .21], [.38, .3], [.3, .44], [.31, .55], [.52, .6], [.52, .6], [.54, .625], [.46, .65], [.3, .67], [.43, .73], [.47, .79], [.42, .86], [.28, .92], [.12, .945]), ball(.11, .032, .965), box(.5, .012, .05, .2, .845, 0).rotateZ(.35).translate(.26, .02, 0)]);
  { const a = [L([.56, .19], [.42, .27], [.31, .42], [.3, .56], [.52, .62], [.52, .62], [.54, .64], [.44, .66], [.33, .68], [.4, .76], [.58, .88], [.58, .88], [.5, .875], [.4, .9], [.2, .93], [.1, .94]), ball(.12, .032, .965)]; for (let k = 0; k < 9; k++) { const t = k / 9 * PI * 2; a.push(new THREE.SphereGeometry(1, 10, 8).scale(.11, .03, .11).translate(.53 * Math.cos(t), .885, .53 * Math.sin(t))); } G.man_q = join(a); }
  G.man_k = join([L([.58, .17], [.44, .25], [.33, .4], [.32, .54], [.54, .6], [.54, .6], [.56, .62], [.46, .64], [.35, .655], [.42, .73], [.56, .825], [.56, .825], [.46, .85], [.22, .875], [.12, .88]), box(.13, .12, .12, 0, .94, 0), box(.36, .035, .12, 0, .952, 0)]);
  { const C = [[.54, .2], [.6, .3], [.5, .4], [.36, .47], [.3, .53], [.42, .55], [.58, .53], [.74, .5], [.86, .515], [.93, .57], [.9, .64], [.78, .69], [.62, .76], [.5, .83], [.4, .89], [.33, .98], [.24, .99], [.17, .915], [.02, .915], [-.2, .86], [-.4, .76], [-.54, .62], [-.62, .46], [-.63, .32], [-.58, .2]].map(q => new THREE.Vector2(q[0], q[1])), sh = new THREE.Shape(); sh.moveTo(C[0].x, C[0].y); sh.splineThru(C.slice(1)); const k = 3.28; sh.closePath();
    const e = new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: true, bevelThickness: .26, bevelSize: .1, bevelOffset: -.1, bevelSegments: 5, curveSegments: 3, steps: 1 }).translate(0, 0, -.1), eye = z => new THREE.SphereGeometry(1, 10, 8).scale(.055, .017, .05).translate(.5, .7, z * .33), man = [L([.72, .185], [.72, .2], [0, .21]), soften(e, .35), eye(1), eye(-1)]; for (let q = 0; q < 6; q++) man.push(box(.05, .035, .5 - q * .03, -.16 - q * .088, .9 - q * .088, 0)); G.man_n = join(man); } // the knight: a carved head on the same turned foot, with a cut mane
  return G; }
function turfGeo() { const g = new THREE.PlaneGeometry(1.9, 1.9).rotateX(-PI / 2).translate(0, .025, 0); return g; } // the foot of a clump of turf: the photograph, lying flat; the fibres stand on it
// a block that is a model of its own, not cut from a section's photograph: a hooked stick, a steel bracket, a wooden wedge
function solid(P, y0) { const sh = new THREE.Shape(P.pts.map(q => new THREE.Vector2(clamp(q[0], -HW, HW), q[1] - y0))), b = .12, g = new THREE.ExtrudeGeometry(sh, { depth: P.h - b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -(P.h - b)); g.rotateX(PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / SC.pine, uv.getY(i) / SC.pine); return g; }
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c1 = new THREE.Color();
// ---- boards that turn, climb and drop (12/30). Everything is still worked out in the board's own directions (x across, h up off the floor, y along it), as on a straight board;
// at() bends such a spot to where it really is, in the space of the first stretch. On a straight board (B.shaped not set) that changes nothing.
let BB = null; const _p3 = [0, 0, 0], _fr = {}, ST = Math.sin(TILT), CT = Math.cos(TILT);
const unTilt = (out, x, y, z) => out.set(x, y * CT + z * ST, z * CT - y * ST);
function at(x, h, y, out, B = BB) { if (!B || !B.shaped) return out.set(x, h, y); placeAt(B, x, h, y, _p3); return unTilt(out, _p3[0], _p3[1], _p3[2]); }
const bw = (x, h, y, out) => at(x, h, y, out).applyMatrix4(boardG.matrixWorld); // a spot on the board, as a spot in the room
function cw(x, h, y, out) { if (!BB || !BB.shaped) return bw(x, h, y, out); placeAt(BB, x, 0, y, _p3); const a = frameAt(BB, y, _fr).a; return unTilt(out, _p3[0] + Math.sin(a) * ST * h, _p3[1] + CT * h, _p3[2] + Math.cos(a) * ST * h).applyMatrix4(boardG.matrixWorld); } // the same for a camera: it stands straight up off a ramp, not square to it
const headAt = y => BB && BB.shaped ? frameAt(BB, y, _fr).a : 0; // which way the board heads there
const _ex = new THREE.Vector3(), _ey = new THREE.Vector3(), _ez = new THREE.Vector3(), _ep = new THREE.Vector3();
function frameM(B, x, h, y, M) { const f = frameAt(B, y, _fr), sa = Math.sin(f.a), ca = Math.cos(f.a); unTilt(_ex, ca, 0, -sa); unTilt(_ey, f.sd * sa, f.cd, f.sd * ca); unTilt(_ez, f.cd * sa, -f.sd, f.cd * ca); at(x, h, y, _ep, B); return M.makeBasis(_ex, _ey, _ez).setPosition(_ep); }
function wallGeo(P) { // a long low wall that will be bent: its cross-section (eased top edges) carried along it in the same short lengths as its outline, since an extruded outline throws away points that lie on a straight line
  const n = P.pts.length, k = (n - 2) / 2, st = [[P.pts[0], P.pts[0]]]; for (let i = 0; i < k; i++) st.push([P.pts[n - 1 - i], P.pts[1 + i]]); st.push([P.pts[k + 1], P.pts[k + 1]]);
  const b = .12, h = P.h, row = ([l, r]) => { const c = (l[0] + r[0]) / 2, w = Math.max(.02, Math.abs(r[0] - l[0]) / 2), v = Math.max(.01, w - b); return [[c - w, 0], [c - w, h - b], [c - v, h], [c + v, h], [c + w, h - b], [c + w, 0]].map(q => [q[0], q[1], l[1]]); }, N = [[-1, 0], [-.7, .7], [0, 1], [.7, .7], [1, 0]], A = { pos: [], nor: [], uv: [], col: [], idx: [] };
  for (let i = 0; i < st.length - 1; i++) { const p = row(st[i]), q = row(st[i + 1]); let u = 0; for (let j = 0; j < 5; j++) { const d = Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]) || .01, o = A.pos.length / 3; for (const [v, uu] of [[p[j], u], [p[j + 1], u + d], [q[j + 1], u + d], [q[j], u]]) { A.pos.push(v[0], v[1], v[2]); A.nor.push(N[j][0], N[j][1], 0); A.uv.push(uu / SC.pine, v[2] / SC.pine); } A.idx.push(o, o + 2, o + 1, o, o + 3, o + 2); u += d; } }
  return accGeo(A); }
function bend(geo, B) { // a shape made in the board's own directions, bent to where the board goes
  if (!B.shaped) return geo; const p = geo.attributes.position, n = geo.attributes.normal, M = new THREE.Matrix4(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), h = p.getY(i), y = p.getZ(i); if (n) { frameM(B, 0, 0, y, M); _ep.set(n.getX(i), n.getY(i), n.getZ(i)).transformDirection(M); n.setXYZ(i, _ep.x, _ep.y, _ep.z); } at(x, h, y, _ep, B); p.setXYZ(i, _ep.x, _ep.y, _ep.z); } geo.computeBoundingSphere(); return geo; }
function ribbon(B, xa, xb, ya, yb, h) { const A = { pos: [], nor: [], uv: [], col: [], idx: [] }, n = Math.max(1, Math.ceil((yb - ya) / 1.5)); for (let i = 0; i < n; i++) { const a = lerp(ya, yb, i / n), b = lerp(ya, yb, (i + 1) / n); if (B.folds.some(f => a <= f.y && b > f.y)) continue; quad(A, 10, [[xa, h, a], [xb, h, a], [xb, h, b], [xa, h, b]], [0, 1, 0], null); } return bend(accGeo(A), B); }
// a bumper lights up when a marble hits it, and dings (a player, 1/1: "it would be cool if the bumpers lit up when something hit them and they could even make a dinging sound if it's not too much")
const LAMPG = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2); LAMPG.userData.keep = true; let GLOW = null;
function glowTex() { if (GLOW) return GLOW; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 8, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.62)'); q.addColorStop(.7, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return GLOW = new THREE.CanvasTexture(c); }
function lamp(b) { // made the first time a bumper is hit: a glowing skin over its body, and its light on the floor round it
  const GG = geos(), col = new THREE.Color(b.cap); const hs = col.getHSL({}); if (hs.s < .25 || hs.l > .85) col.set(hs.l > .5 ? '#ffd27a' : '#8fb4ff'); const hot = col.clone().lerp(new THREE.Color('#fff3c8'), .45), o = new THREE.Group(), add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const skin = new THREE.Mesh(GG.cyl, new THREE.MeshBasicMaterial({ color: hot, ...add })); skin.position.y = b.h / 2 + .02; skin.scale.set(b.r * .955, b.h + .02, b.r * .955); const floor = new THREE.Mesh(LAMPG, new THREE.MeshBasicMaterial({ map: glowTex(), color: col, ...add })); floor.position.y = .07; floor.scale.setScalar(b.r * 6);
  const air = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: hot, ...add })); air.position.y = b.h + .25; air.scale.setScalar(b.r * 3.4); skin.renderOrder = floor.renderOrder = 2; air.renderOrder = 4; o.add(skin, floor, air); o.position.set(b.x, 0, b.y); o.visible = false; (world.sg ? world.sg[secAt(world.B, b.y)] : world.g).add(o); return { b, o, air, m: [skin.material, floor.material, air.material], k: 0 }; }
// the first light used to hold up the picture for a moment while the device got ready to draw a kind of thing it had not drawn before (a player, 1/1: "it hangs for just a second when you hit a bumper"). So each race's lamps are made when its board is, and drawn, too faint to see, while the marbles wait at the line; one set is kept for good, so what the device worked out is never thrown away
let WARM = null;
function lampsReady() { const W = world; W.bumps = W.B.pegs.filter(p => p.kind === 'bumper'); for (const b of W.bumps) W.lamps.set(b, lamp(b)); if (!W.bumps.length) return; if (!WARM) { const L = lamp(W.bumps[0]); WARM = L.o; WARM.removeFromParent(); WARM.visible = true; WARM.scale.setScalar(.01); for (const m of L.m) m.opacity = .004; boardG.add(WARM); WARM.traverse(o => { o.frustumCulled = false; }); } }
function lightHits(r, dt) { if (WARM) WARM.visible = r.phase !== 'go' || r.gateT < .3; const W = world, H = r.sim.hits; if (!W.bumps) W.bumps = W.B.pegs.filter(p => p.kind === 'bumper'); if (!W.bumps.length) return;
  for (let i = 0; i < H.length; i += 4) if (H[i] === 2 && H[i + 1] >= 3) { const b = bumperAt(H[i + 2], H[i + 3]); if (!b) continue; const L = W.lamps.get(b) || lamp(b); W.lamps.set(b, L); L.k = Math.max(L.k, clamp(.45 + H[i + 1] / 50, .45, 1)); }
  for (const L of W.lamps.values()) { L.o.visible = L.k > .01; L.m[0].opacity = L.k * .8; L.m[1].opacity = L.k * .75; L.m[2].opacity = L.k * .55; if (L.o.visible) { L.o.worldToLocal(_b.copy(camera.position)); _b.y -= L.b.h; _b.normalize().multiplyScalar(2.4); L.air.position.set(_b.x, L.b.h + _b.y, _b.z); } /* in front of the bumper's top, not cut in half by it */ L.k *= Math.exp(-dt * 5); if (L.k < .01) L.k = 0; } }
function bumperAt(x, y) { let b = null, d = 9; for (const p of world.bumps || []) { const q = Math.abs(Math.hypot(p.x - x, p.y - y) - p.r); if (q < d) { d = q; b = p; } } return d < 1.5 ? b : null; }
const secG = (idx, w = world) => w.sg ? w.sg[idx] : w.g; // what a thing standing on a section is hung on
const railTop = (B, y) => { let h = RAILH; for (const d of B.drops) if (y > d.y) h = Math.max(h, RAILH + d.D * (1 - (y - d.y) / (d.D * 1.8))); return h; }; // below an edge the side boards start as high as the level above and slope down to the usual height
const RED = new THREE.Color('#c8261e'), WHT = new THREE.Color('#ece6d8'), YEL = new THREE.Color('#e9b812'), BLT = new THREE.Color('#1b1a1c');
// one section's floor, rails and base, in short lengths so it can bend
function bendy(B, s, F, W, sd, dm, F2) {
  const P = W.get('pine'), up = [0, 1, 0], ys = []; const fold = s.idx >= 0 && B.folds.find(f => f.sec === s.idx), F1 = F, curved = !!SHAPE[s.t], a0 = s.idx <= 0 ? s.y0 - (s.idx === 0 ? 0 : 0) : s.y0;
  if (curved) { const n = Math.ceil((s.y1 - s.y0) / 1.1); for (let i = 0; i <= n; i++) ys.push(lerp(s.y0, s.y1, i / n)); for (const d of B.drops) if (d.y > s.y0 && d.y < s.y1) { ys.push(d.y - 1e-3, d.y + 1e-3); for (let k = 1; k < 5; k++) ys.push(d.y + d.D * 1.8 * k / 4); } if (s.chute) ys.push(...s.chute); ys.sort((a, b) => a - b); } else if (fold) ys.push(a0, fold.y - 1e-3, fold.y + 1e-3, s.y1); else ys.push(a0, s.y1);
  for (let i = 0; i < ys.length - 1; i++) { const a = ys[i], b = ys[i + 1]; if (b - a < 1e-6) continue; const cliff = b - a < .003 && b - a > .001; if (cliff) continue; F = fold && a > fold.y ? F2 : F1; if (s.chute && a > s.chute[0] - 1e-6 && b < s.chute[1] + 1e-6) { chute(W, a, b); continue; } const ha = railTop(B, a), hb = railTop(B, b);
    pquad(F, [[-HW, 0, a], [HW, 0, a], [HW, 0, b], [-HW, 0, b]].reverse());
    for (const sx of [-1, 1]) { const x0 = sx < 0 ? -FW : HW, x1 = sx < 0 ? -HW : FW; pquad(F, [[x0, ha, a], [x1, ha, a], [x1, hb, b], [x0, hb, b]].reverse());
      sawn(sd, [[sx * HW, ha, a], [sx * HW, hb, b], [sx * HW, 0, b], [sx * HW, 0, a]], [-sx, 0, 0], shade(.8), shade(.3), [[a / 22, 1], [b / 22, 1], [b / 22, 0], [a / 22, 0]]);
      quad(P, SC.pine, [[sx * FW, ha, a], [sx * FW, hb, b], [sx * FW, -1.7, b], [sx * FW, -1.7, a]], [sx, 0, 0], dm); }
    quad(P, SC.pine, [[-FW, -1.7, a], [FW, -1.7, a], [FW, -1.7, b], [-FW, -1.7, b]], [0, -1, 0], shade(.4)); }
  if (fold) underBowl(B, fold, W, dm);
  if (!curved) return; const C = W.get('paint'), strip = (xa, xb, a, b, h, c) => { const n = Math.max(1, Math.ceil((b - a) / 1.1)); for (let i = 0; i < n; i++) { const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n), hp = h === null ? railTop(B, p) + .03 : h, hq = h === null ? railTop(B, q) + .03 : h; quad(C, 1, [[xa, hp, p], [xb, hp, p], [xb, hq, q], [xa, hq, q]], up, c); } };
  const cx = s.turn && B.polys.some(P => P.sec === s.idx && P.wall) ? -s.turn.s * 5.2 : 0, chev = y => { const f = x => y + 2.6 * (1 - Math.abs(x) / 5); for (let x = -5; x < 4.9; x += 1) quad(C, 1, [[cx + x, .035, f(x)], [cx + x + 1, .035, f(x + 1)], [cx + x + 1, .035, f(x + 1) + 1.5], [cx + x, .035, f(x) + 1.5]], up, YEL); }; // in short lengths, so it lies flat on a floor that bends
  if (s.turn) { const o = -s.turn.s, n = Math.round((s.y1 - s.y0) / 4.9), l = (s.y1 - s.y0) / n; for (let k = 0; k < n; k++) strip(Math.min(o * HW, o * FW), Math.max(o * HW, o * FW), s.y0 + k * l, s.y0 + (k + 1) * l, null, k % 2 ? WHT : RED); // the outside rail is painted like a race track's kerb
    for (let y = s.y0 + 5; y < s.y1 - 6; y += 9.5) chev(y); }
  for (const d of B.drops) if (d.y > s.y0 && d.y < s.y1) { const y = d.y - 2e-3; strip(-HW, HW, y - 1.1, y, .03, YEL); // the edge has a painted nosing, like a stair, and a sawn face below it
    sawn(sd, [[-HW, 0, y], [HW, 0, y], [HW, -d.D, y], [-HW, -d.D, y]], [0, 0, 1], shade(.92), shade(.4), [[0, 1], [1.4, 1], [1.4, 0], [0, 0]]); }
  if (s.t === 'rm') { const Lr = s.y1 - s.y0; for (let y = 5; y < Lr - 8; y += 9) chev(s.y0 + y); }
  if (s.chute) for (const [y, n] of [[s.chute[0], 1], [s.chute[1], -1]]) for (const [x0, x1, h] of [[-FW, -HW, RAILH], [-HW, HW, 0], [HW, FW, RAILH]]) quad(P, SC.pine, [[x0, h, y], [x1, h, y], [x1, -1.7, y], [x0, -1.7, y]], [0, 0, n], shade(n > 0 ? .8 : .95)); // the cut ends of the board either side of the steel chute
  for (const b of B.belts) if (b.y0 >= s.y0 && b.y1 <= s.y1) { const A = W.get('belt'), n = Math.ceil((b.y1 - b.y0 + .6) / 1.1), y0 = b.y0 - .3, l = (b.y1 - b.y0 + .6) / n; for (let i = 0; i < n; i++) quad(A, 1, [[-HW + .15, .025, y0 + i * l], [HW - .15, .025, y0 + i * l], [HW - .15, .025, y0 + (i + 1) * l], [-HW + .15, .025, y0 + (i + 1) * l]], up, null); }
}
// a short length of the steel chute: a folded channel, with a lip along the top of each side
function chute(W, a, b) { const T = W.get('tin'), w = CHW, o = w + .16, h = 1.75, q = (p, n) => quad(T, 10, p, n, null); q([[-o, .01, a], [o, .01, a], [o, .01, b], [-o, .01, b]], [0, 1, 0]); q([[-o, -.16, a], [o, -.16, a], [o, -.16, b], [-o, -.16, b]], [0, -1, 0]);
  for (const sx of [-1, 1]) { q([[sx * w, 0, a], [sx * w, h, a], [sx * w, h, b], [sx * w, 0, b]], [-sx, 0, 0]); q([[sx * o, -.16, a], [sx * o, h, a], [sx * o, h, b], [sx * o, -.16, b]], [sx, 0, 0]); q([[sx * w, h, a], [sx * (o + .5), h, a], [sx * (o + .5), h, b], [sx * w, h, b]], [0, 1, 0]); q([[sx * (o + .5), h, a], [sx * (o + .5), h - .25, a], [sx * (o + .5), h - .25, b], [sx * (o + .5), h, b]], [sx, 0, 0]); } }
// the level under a spiral bowl: the cut ends of the two boards, the posts that hold the upper one up, the funnel's spout, and a painted ring where the marbles land
function underBowl(B, f, W, dm) {
  const P = W.get('pine'), C = W.get('paint'), up = [0, 1, 0], a = f.y - 1e-3, b = f.y + 1e-3, face = (y, n) => { for (const [x0, x1, h] of [[-FW, -HW, RAILH], [-HW, HW, 0], [HW, FW, RAILH]]) quad(P, SC.pine, [[x0, h, y], [x1, h, y], [x1, -1.7, y], [x0, -1.7, y]], [0, 0, n], n > 0 ? shade(.85) : dm); };
  face(a, 1); face(b, -1); box(P, SC.pine, -HW, HW, 0, 2, f.y + .05, f.y + 1.5, shade(.9));
  for (const sx of [-1, 1]) for (const y of [f.y + 5, f.y + f.back - 3.2]) { const x = sx * (HW + RAILW / 2), w = RAILW / 2 - .1; box(P, SC.pine, x - w, x + w, RAILH - .02, f.D - 1.7, y - 1.2, y + 1.2, shade(.72)); }
  const y0 = f.hole + f.back, ring = (r0, r1, c) => { for (let k = 0; k < 40; k++) { const p = k / 40 * PI * 2, q = (k + 1) / 40 * PI * 2, v = (r, t) => [r * Math.cos(t), .035, y0 + r * Math.sin(t)]; quad(C, 1, [v(r0, p), v(r1, p), v(r1, q), v(r0, q)], up, c); } };
  ring(5.2, 6.6, RED); ring(3.4, 5.2, WHT); ring(1.7, 3.4, RED); ring(0, 1.7, WHT);
}
function footprint(B) { const L = [], o = [0, 0, 0]; for (let y = -27; y <= B.len; y += 3) { placeAt(B, 0, 0, y, o); L.push([o[0], o[2], o[1], y]); } return L; } // the middle of the board from overhead, every few centimetres
function floorBox(B) { const b = [1e9, -1e9, 1e9, -1e9]; for (const q of footprint(B)) { b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[0]); b[2] = Math.min(b[2], q[1]); b[3] = Math.max(b[3], q[1]); } return b; }
let world = null;
function buildWorld(B) {
  BB = B; if (world) { boardG.remove(world.g); scene.remove(world.legs); for (const grp of [world.g, world.legs]) grp.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); for (const k in world.own) { world.own[k].tx.dispose(); world.own[k].sh.material.dispose(); } for (const L of world.lamps.values()) for (const m of L.m) m.dispose(); for (const t of world.shades) t.dispose(); }
  { const need = new Set(B.secs.flatMap(s => [s.key, s.key + 'b', s.key + 'c'])), ks = Object.keys(PHOTO); if (ks.length > 14 && !VID.on) for (const k of ks) if (!need.has(k)) { const m = PHOTO[k], i = ENV.users.indexOf(m); if (i >= 0) ENV.users.splice(i, 1); for (const c in texCache) if (texCache[c] === m.map) delete texCache[c]; m.map.dispose(); m.dispose(); delete PHOTO[k]; } } // a phone's memory: keep only the photos this board uses
  const shades = [], M = mats(), GG = geos(), g = new THREE.Group(), W = accs(), L = B.len, d = new THREE.Object3D();
  // the board itself, one section at a time: floor, tops and rail tops from that section's photo; then the rails, the base, a board across each end
  const pine = W.get('pine'), S = W.get('side'), lt = shade(.9), dm = shade(.62), PH = [], low = [], up = [0, 1, 0];
  const SHP = !!B.shaped, sgs = SHP ? B.secs.map(s => { const o = new THREE.Group(); o.matrixAutoUpdate = false; frameM(B, 0, 0, s.y0 + 1e-4, o.matrix).multiply(new THREE.Matrix4().makeTranslation(0, 0, -s.y0)); g.add(o); return o; }) : null, GA = y => SHP ? sgs[secAt(B, y)] : g;
  const RUN = 27; // bare board behind the marbles, as in the video: nothing rolls there
  { const seen = {}; for (const s of B.secs) { const n = seen[s.key] = (seen[s.key] || 0) + 1, alts = (ALT[s.key] || 0) + 1, v = (n - 1) % alts, turn = SYM[s.t] ? Math.floor((n - 1) / alts) % 2 : 0; s.pk = v ? s.key + 'bcd'[v - 1] : s.key; s.flip = s.t === 'start' ? 0 : turn; } }
  for (const s of [{ ...B.secs[0], idx: -1, y0: -RUN, y1: 0 }, ...B.secs]) {
    const mat = photoMat(B, s), F = { a: { pos: [], nor: [], uv: [], col: [], idx: [] }, mat, mx: (s.m ? -1 : 1) * (s.flip ? -1 : 1), y0: s.y0 - (s.idx === 0 ? RUN : 0), len: mat.userData.len, u: s.u }; if (s.idx < 0) F.y0 = -RUN; PH[s.idx < 0 ? B.secs.length : s.idx] = F; if (SHAPE[s.t] || MODEL[s.t]) { F.fold = 1; F.len = 40; } F.sec = s.idx;
    const F2 = s.idx >= 0 && B.folds.some(f => f.sec === s.idx) ? { a: { pos: [], nor: [], uv: [], col: [], idx: [] }, mat: photoMat(B, { ...s, key: 'op10', pk: 'op10' }), mx: 1, y0: s.y0, len: 40, fold: 1, sec: s.idx } : null; if (F2) low.push(F2);
    if (SHP) bendy(B, s, F, W, S, dm, F2); else {
    pquad(F, [[-HW, 0, s.y0], [HW, 0, s.y0], [HW, 0, s.y1], [-HW, 0, s.y1]].reverse()); for (const sx of [-1, 1]) { const a = sx < 0 ? -FW : HW, b = sx < 0 ? -HW : FW; pquad(F, [[a, RAILH, s.y0], [b, RAILH, s.y0], [b, RAILH, s.y1], [a, RAILH, s.y1]].reverse()); 
      sawn(S, [[sx * HW, RAILH, s.y0], [sx * HW, RAILH, s.y1], [sx * HW, 0, s.y1], [sx * HW, 0, s.y0]], [-sx, 0, 0], shade(.8), shade(.3), [[s.y0 / 22, 1], [s.y1 / 22, 1], [s.y1 / 22, 0], [s.y0 / 22, 0]]); } }
    if (s.y0 > 0) { quad(W.get('dark'), 10, [[-HW, .008, s.y0 - .035], [HW, .008, s.y0 - .035], [HW, .008, s.y0 + .035], [-HW, .008, s.y0 + .035]], up); for (const sx of [-1, 1]) quad(W.get('dark'), 10, [[sx * HW, RAILH + .008, s.y0 - .03], [sx * FW, RAILH + .008, s.y0 - .03], [sx * FW, RAILH + .008, s.y0 + .03], [sx * HW, RAILH + .008, s.y0 + .03]], up); }
  }
  if (SHP) { box(pine, SC.pine, -FW, FW, -1.7, 0, -RUN - RAILW, -RUN, dm); box(pine, SC.pine, -FW, FW, -1.7, 0, L, L + RAILW, dm); } else { box(pine, SC.pine, -FW, FW, -1.7, -.02, -RUN - RAILW, L + RAILW, dm); box(pine, SC.pine, -FW - .02, -HW - .02, -.02, RAILH - .02, -RUN - RAILW, L + RAILW, dm); box(pine, SC.pine, HW + .02, FW + .02, -.02, RAILH - .02, -RUN - RAILW, L + RAILW, dm); }
  box(pine, SC.pine, -FW, FW, -.02, RAILH, -RUN - RAILW, -RUN, lt); box(pine, SC.pine, -FW, FW, -.02, RAILH, L, L + RAILW, lt);
  for (const P of B.polys) if (P.own === undefined && !P.hide && !P.mdl) addPoly(W, PH[P.sec], P);
  for (const p of B.pegs) if (p.kind === 'peg' && !p.own && !['gt'].includes(B.secs[p.sec].t)) pflat(PH[p.sec], Array.from({ length: 22 }, (_, k) => [clamp(p.x + p.r * Math.cos(k / 22 * PI * 2), -HW - .02, HW + .02), p.y + p.r * Math.sin(k / 22 * PI * 2)]), p.h);
  for (const F of [...PH, ...low]) { const me = new THREE.Mesh(bend(accGeo(F.a), B), F.mat); me.receiveShadow = true; me.userData.sec = F.sec; g.add(me); }
  // trestles: a beam under the board every so often, and legs down to the bench
  const legs = new THREE.Group(), LA = { pos: [], nor: [], uv: [], col: [], idx: [] }, sin = Math.sin(TILT), cos = Math.cos(TILT), y00 = SHP ? BASE - B.low : BASE + L * sin, fp = SHP ? footprint(B) : null, fb = SHP ? floorBox(B) : null;
  const stations = [-18]; for (let z = 120; z < L - 60; z += 120) stations.push(z); stations.push(L - 8);
  if (SHP) { const o = [0, 0, 0], f = {}; for (let z = -20; z < L + 10; z += 46) { if (B.folds.some(q => Math.abs(q.y - z) < 3)) continue; const cr = q3 => B.folds.some(q => (z <= q.y) !== (q3 <= q.y)); box(pine, SC.pine, -FW - 1.5, FW + 1.5, -4.2, -1.7, z - 2, z + 2, dm);
      for (const sx of [-1, 1]) { placeAt(B, sx * (FW - 3), -4.2, z, o); const wy = y00 + o[1]; if (wy < 1 || fp.some(q => (Math.abs(q[3] - z) > 26 || cr(q[3])) && q[2] < o[1] - 5 && Math.hypot(q[0] - o[0], q[1] - o[2]) < FW + 5)) continue; // no leg where it would come down on a lower stretch of the board
        const k = LA.pos.length / 3; box(LA, SC.pine, -1.8, 1.8, 0, wy + .3, -1.8, 1.8, dm); const a = frameAt(B, z, f).a, ca = Math.cos(a), sa = Math.sin(a); for (let i = k * 3; i < LA.pos.length; i += 3) for (const A of [LA.pos, LA.nor]) { const x = A[i], y = A[i + 2]; A[i] = x * ca + y * sa + (A === LA.pos ? o[0] : 0); A[i + 2] = -x * sa + y * ca + (A === LA.pos ? o[2] : 0); } } } }
  else for (const z of stations) { box(pine, SC.pine, -FW - 1.5, FW + 1.5, -4.2, -1.7, z - 2, z + 2, dm); for (const sx of [-1, 1]) { const wy = y00 - 4.2 * cos - z * sin, wz = -4.2 * sin + z * cos; if (wy > 1) box(LA, SC.pine, sx * (FW - 3) - 1.8, sx * (FW - 3) + 1.8, 0, wy + .3, wz - 1.8, wz + 1.8, dm); } }
  const lm = new THREE.Mesh(accGeo(LA), M.pine); legs.add(lm);
  for (const name in W.all) { const a = W.all[name]; if (!a.idx.length) continue; const me = new THREE.Mesh(bend(accGeo(a), B), M[name]);  const cl = name === 'clear' || name === 'clearTop'; me.receiveShadow = name === 'paint' || name === 'belt' || name === 'tin'; if (cl) me.renderOrder = 3; g.add(me); }
  // round things, drawn many at once
  const inst = (geo, mat, list, place, colour) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, k) => { d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); place(o, k); d.updateMatrix(); if (SHP) d.matrix.premultiply(sgs[secAt(B, o.y)].matrix); im.setMatrixAt(k, d.matrix); if (colour) im.setColorAt(k, _c1.set(colour(o, k))); });  if (mat === M.clear) im.renderOrder = 3; g.add(im); return im; };
  const pegs = B.pegs.filter(p => p.kind === 'peg' && !p.own), bumps = B.pegs.filter(p => p.kind === 'bumper' && !p.own), clears = B.pegs.filter(p => p.kind === 'clear');
  inst(GG.post, M.side, pegs, o => { d.position.set(o.x, 0, o.y); d.scale.set(o.r, o.h, o.r); d.rotation.y = o.x + o.y; }); inst(GG.dome, M.gloss, pegs, o => { d.position.set(o.x, o.h - .02, o.y); d.scale.set(o.r * .56, .26, o.r * .56); }, o => o.cap);
  { const at = o => { d.position.set(o.x, .01, o.y); d.scale.set(o.r, o.h, o.r); }; inst(GG.bbase, M.steel, bumps, at); inst(GG.bpost, M.capSide, bumps, at, o => o.cap); inst(GG.brub, M.rubber, bumps, at, o => rubberOf(o.cap)); inst(GG.bcap, M.capSide, bumps, at, o => o.cap); inst(GG.disc, M.cap, bumps, o => { d.position.set(o.x, .012 + o.h * .975, o.y); d.scale.set(o.r * .86, 1, o.r * .86); d.rotation.y = o.x * 1.7 + o.y; }, o => capTint(o.cap)); }
  inst(GG.tube, M.clear, clears, o => { d.position.set(o.x, o.h / 2, o.y); d.scale.set(o.r, o.h, o.r); }); inst(GG.ring, M.clearTop, clears, o => { d.position.set(o.x, o.h, o.y); d.scale.set(o.r - .1, .7, o.r - .1); });
  for (const [geo, mat] of [[GG.turf, M.turf], [GG.tuft, M.grass]]) inst(geo, mat, B.tufts, (o, k) => { d.position.set(o.x, o.h, o.y); d.scale.set(o.s * 1.5, o.s * 1.35, o.s * 1.5); d.rotation.y = k * 2.1; });
  // steel posts, chess men and cones, and the blocks that go with them
  const of = k => B.pegs.filter(p => p.kind === k), stand = o => { d.position.set(o.x, o.b + .01, o.y); d.scale.set(o.r, o.h, o.r); };
  inst(GG.slug, M.chrome, of('steel'), stand); inst(GG.disc, M.steelTop, of('steel'), o => { d.position.set(o.x, o.b + .01 + o.h * .991, o.y); d.scale.set(o.r * .955, 1, o.r * .955); d.rotation.y = o.x * 2.1 + o.y; });
  { const men = of('man'), two = new Set(men.filter(q => q.sh === 1).map(q => q.sec)); for (const w of 'prnbqk') inst(GG['man_' + w], M.pawn, men.filter(q => q.who === w), o => { stand(o); d.rotation.y = w === 'n' ? (o.x < 0 ? -.5 : o.x > 0 ? PI + .5 : -1.2) : o.x + o.y; }, o => o.sh === 1 ? '#35353b' : two.has(o.sec) ? '#fff3dc' : '#e6e8ec'); } inst(GG.cone, M.cone, of('cone'), o => { d.position.set(o.x, .01, o.y); d.scale.set(1.5, o.h, 1.5); }, o => o.cap);
  for (const P of B.polys) if (P.mdl) { const s = B.secs[P.sec]; if (s.turn) { const m = new THREE.Mesh(bend((P.wall ? wallGeo(P) : solid(P, 0)).translate(0, .01, 0), B), M[P.mdl]); m.receiveShadow = true; g.add(m); continue; } const m = new THREE.Mesh(solid(P, s.y0), M[P.mdl]); m.position.set(0, .01, s.y0); m.receiveShadow = true; GA(s.y0 + 1).add(m); }
  for (const s of B.secs) if (MODEL[s.t] || s.chute) { const len = s.chute ? s.chute[0] - s.y0 : s.y1 - s.y0, it = [...B.pegs.filter(p => p.sec === s.idx && !p.off).map(p => p.kind === 'cone' ? { x: p.x, y: p.y, r: 1.4 } : p), ...B.polys.filter(P => P.sec === s.idx && !P.hide)], tx = ownShade({ y0: s.y0, y1: s.y0 + len }, it), sh = new THREE.Mesh(new THREE.PlaneGeometry(2 * HW, len).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); sh.position.set(0, .012, s.y0 + len / 2); GA(s.y0 + 1).add(sh); shades.push(tx, sh.material); } // the shade they throw on the floor
  // turntables: the disc that spins, a steel hub, and a clear lid over it
  const discs = B.zones.map(z => { const m = new THREE.Mesh(new THREE.CircleGeometry(z.r - .08, 72), M.disc); m.rotation.x = -PI / 2; m.position.set(z.x, .025, z.y); m.receiveShadow = true; if (z.k !== 'bowl') GA(z.y).add(m); // a bowl has a clear ring round it; a turntable has only its painted disc and hub, because a drum or ring over it looks like glass the marbles roll through
    const hub = new THREE.Mesh(GG.cap, M.steel); hub.scale.set(.7, .2, .7); hub.position.set(z.x, .1, z.y); if (z.k !== 'bowl') GA(z.y).add(hub);
    const rim = new THREE.Mesh(new THREE.RingGeometry(z.r + .06, z.r + .34, 72), M.clearTop); rim.rotation.x = -PI / 2; rim.position.set(z.x, 4.72, z.y); rim.renderOrder = 4; if (z.k === 'bowl' && !z.drop) GA(z.y).add(rim); return { m, w: z.w }; });
  // the bowl's way out: a dark tunnel mouth in the downhill face of its block
  for (const z of B.zones) if (z.k === 'bowl' && z.drop) { const pts = [[5.2, -1.7], [4.6, -2.6], [2.6, -4], [1.75, -5.2], [1.7, -6.4], [1.4, -6.4], [1.45, -5], [2.2, -3.8]].map(q => new THREE.Vector2(q[0], q[1])), sp = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), M.spout); sp.position.set(z.x, 0, z.y); GA(z.y).add(sp); }
  for (const z of B.zones) if (z.k === 'bowl' && !z.drop) { const sh = new THREE.Shape(); sh.moveTo(-1.55, 0); sh.lineTo(-1.55, 1.05); sh.absarc(0, 1.05, 1.55, PI, 0, true); sh.lineTo(1.55, 0); sh.lineTo(-1.55, 0); const a = new THREE.Mesh(new THREE.ShapeGeometry(sh, 16), new THREE.MeshBasicMaterial({ color: 0x0c0a09 })); a.position.set(z.ex, .01, z.ey - R - .08 + .03); GA(z.y).add(a); }
  // the start gate: a clear bar across, held by a block on each rail
  const gate = new THREE.Group(), bar = new THREE.Mesh(new THREE.BoxGeometry(2 * HW - .1, 2.3, .5), M.clear), edge = new THREE.Mesh(new THREE.BoxGeometry(2 * HW - .1, .08, .5), M.clearTop); bar.position.y = 1.2; edge.position.y = 2.38; bar.renderOrder = edge.renderOrder = 4; gate.add(bar, edge); gate.position.set(0, 0, B.gateY); g.add(gate);
  for (const sx of [-1, 1]) { const blk = new THREE.Mesh(tinted(new THREE.BoxGeometry(RAILW + .6, 1.4, 2.4), .85), M.pine); blk.position.set(sx * (HW + RAILW / 2), RAILH + .7, B.gateY); g.add(blk); }
  // the garage beside the board: a few metal posts, a plank and a shelf edge going by out of focus
  const props = new THREE.Group(), pm = (m, c) => new THREE.MeshLambertMaterial({ map: m.map, color: c }), steel = [pm(M.tin, 0x8f979f), pm(M.tin, 0xb4bac0), pm(M.black, 0xffffff)], wood = pm(M.mahog, 0xffffff), put = (m, w, h, dd, x, y, z, ry = 0) => { if (SHP && fp.some(q => Math.hypot(q[0] - x, q[1] - z) < 46 + w / 2)) return;  const o = new THREE.Mesh(BOX1, m); o.scale.set(w, h, dd); o.position.set(x, y, z); o.rotation.y = ry; props.add(o); };
  for (let z = SHP ? fb[2] - 60 : -40, k = 0; z < (SHP ? fb[3] : L) + 260; z += 88 + (k * 37) % 40, k++) { const sd = k % 2 ? 1 : -1, x = SHP ? (sd > 0 ? fb[1] : fb[0]) + sd * (62 + (k * 23) % 30) : sd * (62 + (k * 23) % 30); put(steel[k % 3], 5, 420, 5, x, 150, z, .3); put(steel[(k + 2) % 3], 3, 420, 8, x + sd * 11, 150, z + 9); if (k % 3 === 0) put(wood, 90, 6, 9, sd * 98, 46 + (k * 13) % 30, z + 30, .12 * sd); if (k % 3 === 1) put(steel[2], 60, 120, 50, sd * 118, 40, z + 40); if (k % 4 === 2) put(pm(M.black, 0xffffff), 11, 34, 11, sd * 76, 20, z + 20, .6); }
  scene.add(props); legs.add(props); const bench = SHP ? tableFor(B, fp, fb) : benchFor(L, y00); legs.add(bench);
  boardG.add(g); boardG.rotation.x = TILT; boardG.position.set(0, y00, 0); boardG.updateMatrixWorld(true); scene.add(legs);
  const c = []; for (const x of [-FW - 2, FW + 2]) for (const h of [-3, RAILH + 3]) for (const z of [-20, L + 3]) c.push(bw(x, h, z, new THREE.Vector3()));
  // moving parts: swinging arms and paddle wheels, made from the same painted bars as the loose pieces
  const movers = B.movers.map(mv => { const hold = new THREE.Group(), bars = mv.k === 'arm' ? [[1.2, mv.len, 'l', 14]] : Array.from({ length: mv.n }, (_, k) => [mv.r0, mv.len, 's', 7.6, k * 2 * PI / mv.n]);
    for (const [r0, r1, kind, L, a] of bars) { const G0 = ownGeo(kind, 1, bars.length > 1 ? (a ? Math.round(a) % 3 : 0) : 0), bar = new THREE.Group(), top = new THREE.Mesh(G0.top, ownMat(1)), side = new THREE.Mesh(G0.side, M.side); bar.add(top, side); bar.position.x = (r0 + r1) / 2; bar.scale.set((r1 - r0) / L, 1, mv.th); if (a) { const sp = new THREE.Group(); sp.rotation.y = -a; sp.add(bar); hold.add(sp); } else hold.add(bar); }
    hold.position.set(mv.x, .06, mv.y); GA(mv.y).add(hold); if (mv.k === 'arm') { const disc = new THREE.Mesh(ownDisc(1), ownMat(0)); disc.scale.setScalar(1.5 / 1.3); disc.position.set(mv.x, 2.6, mv.y); GA(mv.y).add(disc); } return { mv, hold }; });
  // a lift's cleats
  const belts = B.belts.map(b => { const n = Math.ceil((b.y1 - b.y0) / b.p) + 1, m = new THREE.InstancedMesh(BOX1, M.cleat, n); m.frustumCulled = false; m.receiveShadow = true; g.add(m); return { b, m, n }; });
  const own = drawOwn(B, GA);
  const over = SHP && fp.some(a => fp.some(b => b[3] - a[3] > 60 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 2 * FW + 12)); if (!over) lidOff();
  world = { shades, lamps: new Map(), fp: over ? fp : null, belts, sg: sgs, floors: SHP ? g.children.filter(o => o.userData.sec !== undefined) : null, fb, y00, g, legs, props, bench, B, gate, discs, movers, own, hi: null, corners: c, mid: SHP ? new THREE.Vector3((fb[0] + fb[1]) / 2, y00 / 2, (fb[2] + fb[3]) / 2) : bw(0, 0, L / 2, new THREE.Vector3()), plane: new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, Math.cos(TILT), Math.sin(TILT)), bw(0, 0, 0, new THREE.Vector3())) };
  return world;
}
function highlight(secs, bad) { // a bright frame round some sections
  if (!world) return; if (world.hi) { world.g.remove(world.hi); world.hi.traverse(o => o.geometry && o.geometry.dispose()); world.hi = null; }
  const grp = new THREE.Group(), mat = bad ? mats().bad : mats().glow, y = RAILH + .35;
  for (const idx of secs) { const s = world.B.secs[idx]; if (!s) continue; const len = s.y1 - s.y0;
    if (world.sg) { const B = world.B, e = 1e-3, a = s.y0 + e, b = s.y1 - e, x = HW + RAILW / 2, w = .3; for (const q of [[-x - w, -x + w, a, b], [x - w, x + w, a, b], [-x, x, a, a + .55], [-x, x, b - .55, b]]) { const me = new THREE.Mesh(ribbon(B, q[0], q[1], q[2], q[3], y + .15), mat); me.renderOrder = 10; grp.add(me); } continue; }
    for (const [w, dd, x, z] of [[.45, len, -HW - RAILW / 2, s.y0 + len / 2], [.45, len, HW + RAILW / 2, s.y0 + len / 2], [2 * HW + RAILW, .45, 0, s.y0 + .25], [2 * HW + RAILW, .45, 0, s.y1 - .25]]) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, .3, dd), mat); me.position.set(x, y, z); me.renderOrder = 10; grp.add(me); } }
  world.hi = grp; world.g.add(grp);
}
const _mv = [];
const _cm = new THREE.Matrix4(), _cs = new THREE.Matrix4();
function spinParts(t) { if (!world) return; if (world.belts.length && MAT.belt) MAT.belt.map.offset.y = -((world.belts[0].b.v * t / 15) % 2); for (const { b, m, n } of world.belts) { let k = 0; for (let c = b.y0 + (b.v * t) % b.p; c < b.y1 + .2 && k < n; c += b.p) { const u = Math.min(1, (c - b.y0) / 2, (b.y1 + .4 - c) / 1.2), h = 1.15 * Math.max(.05, u); frameM(world.B, 0, h / 2, c, _cm).multiply(_cs.makeScale(2 * HW - .5, h, .7)); m.setMatrixAt(k++, _cm); } m.count = k; m.instanceMatrix.needsUpdate = true; } for (const D of world.discs) D.m.rotation.z = -D.w * t; for (const m of world.movers) m.hold.rotation.y = -(m.mv.k === 'arm' ? moverAt(m.mv, t, _mv)[4] : m.mv.w * t); } // turntables turn, arms swing, wheels go round
function placeMarble(me, m) { if (BB.shaped) { let x = m.x, h = R + m.z, y = m.y; if (m.hole > 0) { const f = 1 - m.hole / .7; if (f < .3) h = R - f / .3 * 3.4; else if (f > .8) { x = m.hx; y = m.hy - (1 - f) / .2 * 2.6; } else h = -8; } at(x, h, y, me.position); me.userData.run = [x, h, y]; return; } me.userData.run = null;
  // where a marble's model goes: on the board, or sinking into the bowl's hole and climbing out of the other one
  if (!(m.hole > 0)) { me.position.set(m.x, R, m.y); return; } const f = 1 - m.hole / .7; if (f < .3) me.position.set(m.x, R - f / .3 * 3.4, m.y); else if (f > .8) me.position.set(m.hx, R, m.hy - (1 - f) / .2 * 2.6); else me.position.set(m.x, -8, m.y); } // the last stretch it rolls out from under the block, through the tunnel mouth
function parkMarbles(B) { for (const k in CUM) CUM[k].mesh.visible = false; meshes.forEach((m, k) => { m.visible = k < B.starts.length; m.userData.run = null; if (m.visible) m.position.set(B.starts[k], R, B.startY); }); }

// ---------------------------------------------------------------- sound
// Sound: only what the board itself would make. Every knock is played when and where it happens (sim.hits), and each marble has its own
// rolling noise that fades in as it gets going, then stays level and only goes a little higher in pitch with speed. No voice, no music, and no beeps but the countdown's and the bumpers' ding. The files are audio/knocks.wav (every kind of
// knock, end to end; KN says where each one starts and how long it is), made by _build/sound/synth.py from measurements of a real board, and
// audio/roll.wav, a real recording of marbles rolling on a wood floor (freesound.org sound 629002, Creative Commons 0; cut by _build/sound/roll_recording.py). _build/sound/render.py plays a whole race with the same numbers as below and checks the result
// against those measurements, so change HITK, the loudness or the speeds here and there together.
const SFX = { ctx: null, buf: {}, on: store.get('snd', true), gen: 0 };
const KN = {glass: [[0.012,0.05],  [0.074,0.05],  [0.136,0.05],  [0.198,0.05],  [0.26,0.05],  [0.322,0.05]], wood: [[0.384,0.08],  [0.476,0.08],  [0.568,0.08],  [0.66,0.08],  [0.752,0.08],  [0.844,0.08]], peg: [[0.936,0.06],  [1.008,0.06],  [1.08,0.06],  [1.152,0.06]], bumper: [[1.224,0.12],  [1.356,0.12],  [1.488,0.12]], clear: [[1.62,0.05],  [1.682,0.05],  [1.744,0.05]], drop: [[1.806,0.32],  [2.138,0.32]]};
const HITK = [['wood', 1, .9], ['peg', 1, .7], ['bumper', 1, .7], ['wood', 1.12, .9], ['clear', 1, .8], ['glass', 1, 1], ['drop', 1, .8], ['wood', .8, .5], ['wood', .86, .8]]; // what was hit (the numbers sim.js gives): which knock, how high, how loud
function sndCtx(AC) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} const c = SFX.ctx = new AC(); SFX.master = c.createGain(); SFX.master.gain.value = SFX.on ? 1 : 0; SFX.bus = c.createDynamicsCompressor(); const q = SFX.bus; q.threshold.value = -9; q.knee.value = 6; q.ratio.value = 6; q.attack.value = .002; q.release.value = .09; q.connect(SFX.master); SFX.master.connect(c.destination); SFX.gen++; SFX.dead = false; SFX.away = false; }
function sndInit() {
  if (SFX.ctx) { sndWake(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; sndCtx(AC);
  ['knocks', 'roll'].forEach(n => fetch('audio/' + n + '.wav?v=' + BUILD).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => SFX.ctx.decodeAudioData(b, ok, no))).then(d => { SFX.buf[n] = d; }).catch(() => {}));
  setTimeout(bell, 400); // made ahead of time, so the first ding does not hold up the picture
}
function sndWake() {
  const c = SFX.ctx; if (!c) return;
  if (SFX.dead) { const AC = window.AudioContext || window.webkitAudioContext; try { c.close(); } catch (e) {} sndCtx(AC); return; }
  if (c.state !== 'running' || SFX.away) { SFX.away = false; try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} clearTimeout(SFX.wk); SFX.wk = setTimeout(() => { if (SFX.ctx === c && c.state !== 'running' && !document.hidden) SFX.dead = true; }, 800); }
}
document.addEventListener('visibilitychange', () => { const c = SFX.ctx; if (!c) return; if (document.hidden) { SFX.away = true; try { const p = c.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } else sndWake(); });
['pointerdown', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, () => { sndInit(); }, true)); window.addEventListener('pageshow', sndWake);
const sndOk = () => SFX.ctx && (SFX.on || SFX.rec) && SFX.ctx.state === 'running'; // a video has the board's sounds even when this device's sound is switched off (the speakers stay quiet: master is at 0)
function sndOut(node, pan) { const c = SFX.ctx; if (!c.createStereoPanner) { node.connect(SFX.bus); return null; } const s = c.createStereoPanner(); s.pan.value = pan; node.connect(s); s.connect(SFX.bus); return s; }
const _sp = new THREE.Vector3();
function sndPan(x, y) { bw(x, R, y, _sp); _sp.project(camera); return clamp(_sp.x, -1, 1) * .6; } // left and right as they are on the screen
const sndNear = (y, f) => Math.max(.25, 1 / (1 + ((y - f) / 55) ** 2)); // quieter the further up or down the board from where the camera is looking
function knock(name, vol, rate, pan, delay) { const c = SFX.ctx, b = SFX.buf.knocks; if (!b || !sndOk()) return; const q = pick(KN[name]), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); sndOut(g, pan); s.start(c.currentTime + (delay || 0), q[0], q[1]); }
// the knocks since the last picture: the seven hardest are played, each a touch apart so two at once do not land as one
// three beeps and a longer, higher one for go (a player, 12/30: "it needs beeping noises on the countdown for the start, beep, beep, beep, go"). Made on the spot; nothing else in a race is anything but marbles and wood
function beep(go) { const c = SFX.ctx; if (!c || !sndOk()) return; const t = c.currentTime + .01, d = go ? .5 : .15, g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = o2.frequency.value = go ? 1320 : 660; g2.gain.value = .25; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .008); g.gain.setValueAtTime(.2, t + d * .6); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); o2.connect(g2); g2.connect(g); sndOut(g, 0); o.start(t); o2.start(t); o.stop(t + d + .02); o2.stop(t + d + .02); SFX.beeps = (SFX.beeps || '') + (go ? 'G' : 'b'); }
// a computer puts its sound to sleep after about half a minute of silence (and some headphones sooner), and waking it swallows the first short sound: that was the beep on the 3, heard after a quick rerun and missed after a spell of building (a player, 12/31). So a hum far too soft and low to hear runs from the moment the marbles are at the line, and the device is awake by the 3
function sndAwake(on) { const c = SFX.ctx, h = SFX.hum; if (h && (!on || h.c !== c)) { SFX.hum = null; try { h.g.gain.setTargetAtTime(0, h.c.currentTime, .03); h.o.stop(h.c.currentTime + .3); } catch (e) {} } if (!on || SFX.hum || !c || c.state !== 'running') return; const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 38; g.gain.value = 0; g.gain.setTargetAtTime(.0012, c.currentTime, .05); o.connect(g); g.connect(c.destination); o.start(); SFX.hum = { c, o, g, t: performance.now() }; }
const DING = [1, 1.122, 1.26, 1.498, 1.682]; // five notes that sound right together in any order, one to a bumper
function bell() { const c = SFX.ctx; if (!SFX.bell && c) { const sr = c.sampleRate, n = Math.floor(sr * .9), q = SFX.bell = c.createBuffer(1, n, sr), a = q.getChannelData(0); for (const [f, g, d] of [[1, 1, .3], [2, .3, .17], [2.76, .22, .11], [5.4, .1, .04]]) for (let i = 0; i < n; i++) { const t = i / sr; a[i] += .6 * g * Math.sin(2 * PI * 988 * f * t) * Math.exp(-t / d) * Math.min(1, t / .0015); } } }
function ding(b, vol, pan, sm) { const c = SFX.ctx; bell(); const t = c.currentTime; if (t - (b.dt || -1) < .12) return; b.dt = t; const s = c.createBufferSource(), g = c.createGain(); s.buffer = SFX.bell; s.playbackRate.value = DING[world.bumps.indexOf(b) % 5] * sm; g.gain.value = vol; s.connect(g); sndOut(g, pan); s.start(); SFX.dings = (SFX.dings || 0) + 1; }
function sndHits(r, sm) {
  const H = r.sim.hits, n = H.length; if (!n) return;
  if (SFX.buf.knocks && sndOk()) { const L = []; for (let i = 0; i < n; i += 4) { const v = H[i + 1]; if (v >= 3) L.push([1.3 * HITK[H[i]][2] * clamp(Math.pow(v / 40, .8), .02, 1.25) * sndNear(H[i + 3], r.fz), i]); } L.sort((p, q) => q[0] - p[0]);
    for (let j = 0; j < L.length && j < 7; j++) { const i = L[j][1], K = HITK[H[i]]; knock(K[0], L[j][0], K[1] * (.93 + Math.random() * .14) * (.94 + .12 * Math.min(1, H[i + 1] / 50)) * sm, sndPan(H[i + 2], H[i + 3]), j ? Math.random() * .012 : 0); } }
  if (sndOk() && world.bumps) for (let i = 0; i < n; i += 4) if (H[i] === 2 && H[i + 1] >= 6) { const b = bumperAt(H[i + 2], H[i + 3]); if (b) ding(b, .15 * clamp(Math.pow(H[i + 1] / 40, .6), .35, 1) * sndNear(H[i + 3], r.fz), sndPan(b.x, b.y), sm); }
  H.length = 0;
}
// rolling: one quiet loop for each marble, its loudness and pitch following that marble's own speed
// only where there is nothing to hit: ramps, turns and the plain flat board (a player, 1/1: "I don't think it's needed on any other pieces"; not the drop off, not the lift)
const ROLLS = { rm: 1, tn: 1, op: 1, ch: 1 }, ROLLV = window.matchMedia && matchMedia('(pointer: coarse)').matches ? .085 : .2; // much softer on a phone or tablet, whose small speaker makes the most of it (a player, 1/1: "still too loud on the phone")
const ROLLW = [1, .7, .45, .25, .1];
function rollSet(r, sm) {
  const c = SFX.ctx, b = SFX.buf.roll, M = r.sim.M; if (!b || !sndOk()) return;
  if (!r.rv || r.rvGen !== SFX.gen) { rollStop(r); r.rv = M.map(() => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); const p = sndOut(g, 0); s.start(0, Math.random() * b.duration); return { s, g, p, v: 0, t: -1, x: 0, y: 0 }; }); r.rvGen = SFX.gen; }
  // how fast each marble really moved since the last picture. (A marble at rest keeps a little speed in its sums, about 2.5, so by that the whole stack went on hissing after the race: a player, 12/30, "it continues after the last marble stops rolling")
  const t = c.currentTime, st = r.sim.t; for (let k = 0; k < M.length; k++) { const m = M[k], V = r.rv[k], dt = st - V.t; if (dt > 0) { const d = Math.hypot(m.x - V.x, m.y - V.y), w = d / dt; V.v = !(V.t >= 0) || w > 220 ? 0 : lerp(V.v || 0, w, .5); V.x = m.x; V.y = m.y; V.t = st; }
    V.q = r.phase !== 'go' || m.hole > 0 || m.z > .05 || !(V.v > 1.5) || !ROLLS[world.B.secs[secAt(world.B, m.y)].t] ? 0 : ROLLV * Math.pow(Math.min(1, V.v / 30), 1.2) * sndNear(m.y, r.fz); }
  const L = r.rv.slice().sort((p, q) => q.q - p.q); L.forEach((V, i) => { V.w = lerp(V.w || 0, ROLLW[i] || 0, .15); }); // ten marbles rolling at full loudness run together into a hiss: the nearest and fastest few are heard, the rest hardly
  for (let k = 0; k < M.length; k++) { const m = M[k], V = r.rv[k]; V.g.gain.setTargetAtTime(V.q * V.w, t, V.q ? .07 : .03); if (V.q) { V.s.playbackRate.setTargetAtTime(clamp(.82 + V.v / 190, .82, 1.3) * sm, t, .08); if (V.p) V.p.pan.setTargetAtTime(sndPan(m.x, m.y), t, .08); } }
}
function rollStop(r) { if (!r || !r.rv) return; for (const V of r.rv) { try { const t = V.g.context.currentTime; V.g.gain.setTargetAtTime(0, t, .05); V.s.stop(t + .4); } catch (e) {} } r.rv = null; }
function sndLabels() { document.querySelectorAll('.bsnd').forEach(b => b.textContent = SFX.on ? 'Sound on' : 'Sound off'); }

// ---------------------------------------------------------------- the game
const G = { mode: 'load', pieces: [], sel: -1, name: 'My board', id: null, T: null, rep: null, race: null, players: store.get('players', null), comp: store.get('comp', 7), active: 0 };
const ed = { az: PI, el: .5, dist: 300, tgt: new THREE.Vector3(), az2: PI, el2: .5, dist2: 300, tgt2: new THREE.Vector3(), auto: 0 };
function show(id) { document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id)); }
function runs() { return store.get('boards', []); }
// a board is kept only once something is done with it, and goes up to the person's own list (cloud.js) whenever it has really changed
function saveRun(touched) { if (G.mode !== 'ed' || !G.id) return; if (touched) G.fresh = false; if (G.fresh) return; const all = runs(), i = all.findIndex(r => r.id === G.id), o = all[i], p = pack(G.pieces); if (o && o.name === G.name && o.p === p) return;
  const same = o && o.p === p, rec = { ...(o || {}), id: G.id, name: G.name, p, best: same ? o.best : 0, by: same ? o.by : '' }; if (i >= 0) all[i] = rec; else { all.unshift(rec); track('board_kept', { sections: G.pieces.length }); } store.set('boards', all); cloud.touch(G.id); savedLine(); }
// the line under the tag that says whether this board is kept (a player, 12/30: "how do I make sure that a racing board design has been saved?")
function savedLine() { const e = $('edsave'); if (!e) return; const w = G.fresh || !runs().some(r => r.id === G.id); e.className = w ? 'no' : ''; e.textContent = w ? 'Not saved yet. It saves by itself once you edit it.' : !cloud.signedIn() ? 'Saved on this device, in Your boards' : cloud.C.off ? 'Saved on this device. It goes to your others when you\u2019re back online.' : 'Saved in Your boards'; }
function dropRun(id) { const rec = runs().find(r => r.id === id); if (!rec) return; store.set('boards', runs().filter(r => r.id !== id)); cloud.gone(rec); if (rec.s) store.set('shelf', shelf().filter(q => q.id !== id)); }
// a second one of a board, kept at once beside the first (a player, 1/1: "you need to have an option to duplicate one of your own boards")
function dupRun(id) { const all = runs(), i = all.findIndex(r => r.id === id); if (i < 0) return; const o = all[i], names = new Set(all.map(r => r.name)), base = o.name.replace(/ copy( \d+)?$/, '').slice(0, 20); let n = base + ' copy'; for (let k = 2; names.has(n); k++) n = `${base} copy ${k}`; const rec = { id: cloud.newId('r'), name: n, p: o.p, best: 0, by: '' }; all.splice(i + 1, 0, rec); store.set('boards', all); cloud.touch(rec.id); homeLists(); drawPlans(); toast(`"${n}" is in Your boards.`, 3200); }
const shelf = () => store.get('shelf', []);
// Delete, from Your boards or the builder. A board that is also on everyone's shelf asks which it is to go from
function askDel(id, then) { const rec = runs().find(r => r.id === id); if (!rec) return; const end = () => { dropRun(id); then(); };
  if (!rec.s || !cloud.who()) { ask(`Delete "${rec.name}" for good?`, 'Delete it', 'Keep it', end); return; }
  ask(`Delete "${rec.name}"? It is on everyone\u2019s shelf too.`, 'Delete it just for me', 'Keep it', () => { store.set('boards', runs().filter(r => r.id !== id)); cloud.goneKeep(rec); then(); toast(`"${rec.name}" is gone from your boards. It is still on everyone\u2019s shelf.`, 3600); }, 'Delete it for everyone', end); }
function offShelf(id) { const q = shelf().find(r => r.id === id); if (!q) return; if (runs().some(r => r.id === id)) { shelve(id, false); homeLists(); drawPlans(); return; } // the only copy left is the one on the shelf
  ask(`Take "${q.n}" off everyone\u2019s shelf? It is not in your boards any more, so this deletes it for good.`, 'Delete it', 'Keep it', () => { store.set('shelf', shelf().filter(r => r.id !== id)); cloud.gone({ id, u: 1 }); homeLists(); drawPlans(); }); }
function shelve(id, on) { const all = runs(), r = all.find(q => q.id === id); if (!r) return; r.s = on ? 1 : 0; store.set('boards', all); store.set('shelf', shelf().filter(q => q.id !== id)); if (on) store.set('shelf', [{ id, n: r.name, p: r.p, b: r.by ? r.best : 0, w: r.by || '', o: cloud.who() }, ...shelf()]); cloud.touch(id); cloud.sync();
  toast(on ? `"${r.name}" is on everyone's shelf, so anyone who plays can race on it.` : `"${r.name}" is off everyone's shelf. It is still saved in your boards.`, 3600); }

// ---- the front screen
const THUMBS = {"bp0":[0,83],"bp1":[83,123],"br00":[206,91],"br01":[297,118],"br10":[415,138],"br11":[553,183],"bw":[736,143],"dm00":[879,83],"dm01":[962,83],"dm10":[1045,134],"dm11":[1179,134],"fin":[1313,125],"fn0":[1438,66],"fn1":[1504,66],"is00":[1570,123],"is01":[1693,123],"is10":[1816,177],"is11":[1993,177],"ln0":[2170,74],"ln1":[2244,126],"op01":[2370,57],"op10":[2427,114],"op11":[2541,114],"pg0":[2655,81],"pg1":[2736,134],"ps0":[2870,94],"ps1":[2964,147],"pw":[3111,97],"rv00":[3208,114],"rv01":[3322,114],"rv02":[3436,114],"rv10":[3550,195],"rv11":[3745,195],"rv12":[3940,195],"sl0":[4135,101],"sl1":[4236,160],"sn00":[4396,133],"sn01":[4529,133],"sn02":[4662,133],"sn10":[4795,190],"sn11":[4985,190],"sn12":[5175,190],"sp":[5365,143],"tr00":[5508,123],"tr01":[5631,123],"tr10":[5754,191],"tr11":[5945,191],"tt":[6136,107],"wd0":[6243,61],"wd1":[6304,61],"wd2":[6365,61],"zz00":[6426,128],"zz01":[6554,128],"zz10":[6682,187],"zz11":[6869,187],"ow":[7056,113],"gt":[7169,114]};
const THIMG = new Image(); THIMG.onload = () => { THIMG.ok = true; drawPlans(); }; THIMG.src = 'img/ui/thumbs.webp?v=' + BUILD;
// a section's photograph, small, as the background of a little box: w and h are the box's size
const SHKEYS = ['tn', 'rm', 'dp', 'lf', 'ch', 'st', 'cn', 'cm', 'hk', 'sc', 'ac'], PICS = Object.fromEntries(SHKEYS.map(k => [k, 1])); // turns, ramps, drops, lifts, the chute and the sections made of models have pictures of their own, taken from an angle with the game's own renderer: img/ui/shapes5.webp, 384 by 288 each, one under the other, in this order
function thumb(key, w, h, flip, up) { if (PICS[key]) return `background-image:url(img/ui/shapes5.webp?v=${BUILD});background-size:${w}px auto;background-position:0 ${-(SHKEYS.indexOf(key) * w * .75 + (w * .75 - h) / 2).toFixed(1)}px;${flip ? 'transform:scaleX(-1);' : ''}`; const t = THUMBS[key] || THUMBS.op10, k = w / 96, th = t[1] * k, off = th > h ? (th - h) / 2 : 0; return `background-size:${w}px auto;background-position:0 ${-(t[0] * k + off).toFixed(1)}px;${flip || up ? `transform:scale(${flip ? -1 : 1},${up ? -1 : 1});` : ''}`; }
const pieceKey = p => p.t === 'ow' || p.t === 'gt' || PICS[p.t] ? p.t : photoKey(p.t, p);
// a board's plan: the whole board from overhead, drawn from the sections' photographs, start at the left, wrapped onto as many rows as it needs
function drawPlan(cv) {
  if (!THIMG.ok) return; const W = Math.max(200, Math.round(cv.parentElement.clientWidth - 28)), B = buildBoard(unpack(cv.dataset.p), { n: 10 }), RH = 30, GAP = 5, sc = RH / (2 * FW), tot = B.len * sc, rows = Math.max(1, Math.ceil(tot / W)), per = tot / rows, dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (B.shaped) { planBent(cv, B, W, dpr); return; }
  const H = rows * (RH + GAP) - GAP; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.aspectRatio = W + ' / ' + H; const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = 'high';
  for (let r = 0; r < rows; r++) { g.save(); g.beginPath(); g.rect(0, r * (RH + GAP), per, RH); g.clip(); g.translate(-r * per, r * (RH + GAP)); g.transform(0, 1, 1, 0, 0, 0); // across the board runs down the strip, along it runs to the right
    for (const s of B.secs) { const a = s.y0 * sc, b = s.y1 * sc; if (b < r * per - 1 || a > (r + 1) * per + 1) continue; const t = THUMBS[s.t === 'gt' ? 'gt' : s.key] || THUMBS.op10, len = s.y1 - s.y0, full = s.key === 'op10' && s.t !== 'gt' ? 40 : len, sh = t[1] * Math.min(1, len / full);
      g.save(); if (s.m) { g.translate(RH, 0); g.scale(-1, 1); } if (s.u) { g.translate(0, a + b); g.scale(1, -1); } g.drawImage(THIMG, 0, t[0], 96, sh, 0, a, RH, b - a); g.restore();
      if (MODEL[s.t]) planThings(g, B, s, pts => pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] + FW) * sc, q[1] * sc)), p => g.arc((p.x + FW) * sc, p.y * sc, p.r * sc, 0, 7));
      for (const o of B.own) if (o.sec === s.idx) { const d = OWN[o.k]; g.fillStyle = d.r ? (o.k === 'u' ? '#c8261e' : '#e4d0ab') : OWN_COLS[o.c][1] === 'pine' ? '#e4d0ab' : OWN_COLS[o.c][1]; g.beginPath(); if (d.r) g.arc((o.x + FW) * sc, o.y * sc, d.r * sc, 0, 7); else ownPts(o).forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] + FW) * sc, q[1] * sc)); g.fill(); } }
    g.restore(); }
}
const PLANC = { black: '#161618', mahog: '#6a2a18', tin: '#aeb4ba', wood: '#e4d0ab' };
function planThings(g, B, s, path, disc) { for (const P of B.polys) if (P.sec === s.idx && P.mdl) { g.fillStyle = PLANC[P.mdl]; g.beginPath(); path(P.pts); g.fill(); } for (const p of B.pegs) if (p.sec === s.idx) { g.fillStyle = p.kind === 'cone' ? p.cap : p.sh === 1 ? '#3a3a40' : '#8d949b'; g.beginPath(); disc(p); g.fill(); } }
// a board that turns, drawn from overhead: the start at the left (or the top), lower stretches first so the higher ones lie over them
function planBent(cv, B, W, dpr) {
  const f = floorBox(B), pad = FW + 4, w0 = f[3] - f[2] + 2 * pad, h0 = f[1] - f[0] + 2 * pad, tip = h0 > w0 * 1.15, w = tip ? h0 : w0, h = tip ? w0 : h0, sc = Math.min(W / w, 190 / h, .95), H = Math.round(h * sc); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.aspectRatio = W + ' / ' + H;
  const g = cv.getContext('2d'), k = dpr * sc, mg = dpr * (W - w * sc) / 2; if (tip) g.setTransform(0, k, k, 0, mg + k * (pad - f[0]), k * (pad - f[2])); else g.setTransform(k, 0, 0, -k, mg + k * (pad - f[2]), k * (h - pad + f[0])); /* the way it looks from above; a long thin one lies along the card */ g.imageSmoothingQuality = 'high'; const o = [0, 0, 0], T0 = THUMBS.op10;
  const line = (x, y, a) => { placeAt(B, x, 0, y, o); g[a ? 'moveTo' : 'lineTo'](o[2], o[0]); }, band = (xa, xb, ya, yb, c) => { g.beginPath(); const n = Math.max(1, Math.ceil((yb - ya) / 3)); for (let i = 0; i <= n; i++) line(xa, lerp(ya, yb, i / n), !i); for (let i = n; i >= 0; i--) line(xb, lerp(ya, yb, i / n)); g.closePath(); g.fillStyle = c; g.fill(); };
  const chev = (y, cx = 0) => { g.beginPath(); [[-6, 0], [0, 3], [6, 0], [6, 2], [0, 5], [-6, 2]].forEach((q, i) => line(cx + q[0], y + q[1], !i)); g.fillStyle = '#e2ab10'; g.fill(); };
  for (const s of B.secs.slice().sort((a, b) => a.f.h - b.f.h)) { const len = s.y1 - s.y0, e = .01, a = s.y0 + e, b = s.y1 - e;
    const fo = B.folds.find(f => f.sec === s.idx); if (fo) { band(-FW, FW, fo.y + e, b, '#dcc39a'); band(-HW, HW, fo.y + e, b, '#b9a78f'); }
    g.save(); g.shadowColor = 'rgba(40,20,5,.5)'; g.shadowBlur = 5 * dpr; if (s.chute) { band(-FW, FW, a, s.chute[0], '#dcc39a'); band(-FW, FW, s.chute[1], b, '#dcc39a'); band(-2, 2, s.chute[0], s.chute[1], '#aeb4ba'); } else band(-FW, FW, a, fo ? fo.y - e : b, '#dcc39a'); g.restore();
    if (s.turn) { band(-HW, HW, a, b, '#b9a78f'); const q = -s.turn.s, n = Math.round(len / 4.9); for (let k = 0; k < n; k++) band(q * HW, q * FW, a + len * k / n, Math.min(b, a + len * (k + 1) / n), k % 2 ? '#ece6d8' : '#c8261e'); const own = B.polys.filter(P => P.sec === s.idx && P.mdl); for (let y = s.y0 + 6; y < s.y1 - 6; y += 11) chev(y, own.some(P => P.wall) ? q * 5.2 : 0); for (const P of own) { g.beginPath(); P.pts.forEach((v, i) => line(clamp(v[0], -HW, HW), v[1], !i)); g.closePath(); g.fillStyle = P.wall ? PLANC.mahog : '#c8261e'; g.fill(); if (P.wall) { g.strokeStyle = PLANC.mahog; g.lineWidth = 1.2; g.stroke(); } } continue; }
    if (s.chute) { const [p, q] = s.chute; band(-HW, HW, a, p, '#b9a78f'); band(-HW, HW, q, b, '#b9a78f'); for (const P of B.polys) if (P.sec === s.idx && P.mdl) { g.beginPath(); P.pts.forEach((v, i) => line(clamp(v[0], -HW, HW), v[1], !i)); g.fillStyle = '#e4d0ab'; g.fill(); } band(-1.1, 1.1, p, q, '#7d848b'); continue; }
    if (SHAPE[s.t]) { band(-HW, HW, a, b, '#b9a78f'); if (s.t === 'rm') for (let y = s.y0 + 5; y < s.y1 - 6; y += 9) chev(y); for (const d of B.drops) if (d.y > s.y0 && d.y < s.y1) { band(-HW, HW, d.y - 1.6, d.y, '#e2ab10'); band(-HW, HW, d.y, d.y + 2.6, 'rgba(30,15,5,.55)'); } for (const t of B.belts) if (t.y0 >= s.y0 && t.y1 <= s.y1) { band(-HW, HW, t.y0, t.y1, '#232124'); for (let y = t.y0 + 2; y < t.y1; y += t.p) band(-HW + 1, HW - 1, y, y + 1.4, '#d9b57c'); } continue; }
    const t = THUMBS[s.t === 'gt' ? 'gt' : s.key] || T0, len1 = fo ? fo.y - s.y0 : len, full = fo ? 50 : s.key === 'op10' && s.t !== 'gt' ? 40 : len, sa = Math.sin(s.f.a), ca = Math.cos(s.f.a); g.save(); g.transform(-sa, ca, ca, sa, s.f.z, s.f.x); if (s.m) g.scale(-1, 1); if (s.u) { g.translate(0, len1); g.scale(1, -1); } g.drawImage(THIMG, 0, t[0], 96, t[1] * Math.min(1, len1 / full), -FW, 0, 2 * FW, len1 + .15); g.restore();
    if (MODEL[s.t]) planThings(g, B, s, pts => pts.forEach((v, i) => line(v[0], v[1], !i)), p => { placeAt(B, p.x, 0, p.y, o); g.arc(o[2], o[0], p.r, 0, 7); });
    for (const q of B.own) if (q.sec === s.idx) { const d = OWN[q.k]; g.fillStyle = d.r ? (q.k === 'u' ? '#c8261e' : '#e4d0ab') : OWN_COLS[q.c][1] === 'pine' ? '#e4d0ab' : OWN_COLS[q.c][1]; g.beginPath(); if (d.r) { placeAt(B, q.x, 0, q.y, o); g.arc(o[2], o[0], d.r, 0, 7); } else ownPts(q).forEach((v, i) => line(v[0], v[1], !i)); g.fill(); } }
}
function drawPlans() { if (G.mode === 'home') document.querySelectorAll('#home canvas[data-p]').forEach(drawPlan); }
const secs = n => n === 1 ? '1 section' : n + ' sections';
const bestLine = (b, w) => b && w ? `best time ${b.toFixed(1)} seconds, by ${esc(w)}` : '';
function homeLists() {
  const mine = runs(), sh = shelf(), me = cloud.who(), low = me.toLowerCase(), lim = G.shelfAll ? sh.length : 9; $('minehead').style.display = $('minenote').style.display = mine.length ? '' : 'none';
  $('mine').innerHTML = mine.map(r => { const id = esc(r.id), b = bestLine(r.best, r.by); return `<article class="plan paper"><canvas data-p="${esc(r.p)}"></canvas><h3>${esc(r.name)}</h3><p>${secs(unpack(r.p).length)}${b ? ', ' + b : ''}</p><div class="row"><button class="btn sm" data-race="${id}">Race</button><button class="btn sm line" data-edit="${id}">Edit it</button><button class="btn sm line" data-dup="${id}" aria-label="Make a copy of ${esc(r.name)}">Copy</button><span class="sp"></span><button class="del" data-del="${id}" aria-label="Delete ${esc(r.name)}">Delete</button></div>${me ? `<button class="onsh" data-sh="${id}" aria-pressed="${!!r.s}">${r.s ? '<b>On everyone\u2019s shelf.</b> Take it off' : 'Let everyone race it'}</button>` : `<button class="onsh" data-send="${id}">Send it to someone</button>`}</article>`; }).join('');
  $('shelf').innerHTML = sh.slice(0, lim).map(r => { const id = esc(r.id), b = bestLine(r.b, r.w), own = String(r.o).toLowerCase() === low; return `<article class="plan paper"><canvas data-p="${esc(r.p)}"></canvas><h3>${esc(r.n)}</h3><p>Built by ${own ? 'you' : esc(r.o)}${b ? '<br>' + b[0].toUpperCase() + b.slice(1) : '<br>Nobody has raced on it yet'}</p><div class="row"><button class="btn sm" data-sr="${id}">Race</button><button class="btn sm line" data-sc="${id}">Make a copy</button></div>${own ? `<button class="onsh" data-off="${id}">Take it off everyone\u2019s shelf</button>` : ''}</article>`; }).join('');
  { const B0 = $('tpls').parentElement, S = ['shhead', 'shnote', 'shelf', 'shmore'].map($), at = sh.length ? $('marbhead') : $('tpls').nextElementSibling; for (const e of S) B0.insertBefore(e, at); } // an empty shelf goes below the ready-made boards, so it doesn't hide them
  { const n = mine.length + sh.length + TEMPLATES.length; $('toboards').firstElementChild.textContent = n + ' boards below'; moreBelow(); }
  $('shnote').textContent = cloud.C.off ? "Can't reach the shelf just now. Your boards are safe on this device and go up by themselves when you're back online." : sh.length ? 'Boards people have put out for everyone to race on. The best times are for the marbles people picked, not the computer\u2019s.' : 'Nothing here yet. Tap Let everyone race it under one of your boards and it shows up here for everyone who plays.';
  $('shmore').style.display = sh.length > lim ? '' : 'none'; $('shmore').textContent = `Show all ${sh.length} boards`; $('whoami').textContent = me ? `Playing as ${me}` : ''; $('bwho').textContent = me ? 'Not you?' : 'I have a code';
  $('marbhead').style.display = MINE.length ? '' : 'none'; $('marbs').innerHTML = MINE.map(m => `<div class="mrow paper">${mi({ cu: m.id })}<b>${esc(m.name)}</b><button class="btn sm line" data-repaint="${esc(m.id)}">Repaint</button><button class="del" data-bin="${esc(m.id)}" aria-label="Throw ${esc(m.name)} away">Throw away</button></div>`).join('');
  $('tpls').innerHTML = TEMPLATES.map((t, i) => `<article class="plan paper"><canvas data-p="${t.p}"></canvas><h3>${esc(t.name)}</h3><p>${esc(t.blurb)}</p><div class="row"><button class="btn sm" data-tr="${i}">Race</button><button class="btn sm line" data-te="${i}">Make a copy</button></div></article>`).join('');
}
function homeShift() { viewShift = Math.round(window.innerHeight * (camera.aspect < 1 ? .1 : .16)); viewShiftX = 0; resize(); }
function home() {
  if (window.__arFresh) { window.__arFresh = false; saveRun(); location.reload(); return; }
  rollStop(G.race); G.mode = 'home'; G.race = null; ghosts.count = 0; show('home'); $('count').style.display = 'none';
  homeLists();
  if (!G.T || G.homeT !== G.T) { G.pieces = unpack(TEMPLATES[0].p); rebuild(false); G.homeT = G.T; }
  homeShift(); drawPlans();
  bw(0, 0, camera.aspect < 1 ? 16 : 30, ed.tgt2); ed.dist2 = camera.aspect < 1 ? 84 : 70; ed.el2 = camera.aspect < 1 ? .18 : .15; ed.az2 = PI; ed.tgt.copy(ed.tgt2); ed.dist = ed.dist2; ed.el = ed.el2; ed.az = ed.az2;
  parkMarbles(G.T); sndLabels(); rollStop(G.race);
}
function openRun(rec, copy) { G.pieces = unpack(rec.p); G.name = copy ? rec.name.slice(0, 21) + ' (mine)' : rec.name; G.id = copy ? cloud.newId('r') : rec.id; G.sel = -1; G.fresh = !!copy; editor(); }
function newRun(pieces, name) { G.pieces = pieces; G.name = name; G.id = cloud.newId('r'); G.sel = -1; G.fresh = true; editor(); } // not kept until something is done with it

// ---- the builder
function rebuild(checkIt = true) {
  G.T = buildBoard(G.pieces, { n: 9 }); buildWorld(G.T); parkMarbles(G.T); shadowBox(world.mid.x, world.mid.y, world.mid.z, 200); G.rep = null;
  if (checkIt) { setTag($('edmsg'), '', 'Rolling test marbles down it…'); clearTimeout(G.chk); G.chk = setTimeout(runCheck, 60); }
}
const pname = pc => pc === 0 ? 'the start' : pc > G.pieces.length ? 'the finish' : `section ${pc} (${PIECES[G.pieces[pc - 1].t].name})`;
function runCheck() {
  const T = G.T; if (G.mode !== 'ed' || !T) return;
  const c = G.chk = { T, R: [check(T, 9, 7, 420), check(T, 9, 23, 420)] }; checkTag();
  // four more test races in the quiet moments after, so a one-in-a-while trap is found here and not in the middle of a race. Always nine marbles: the board is built with nine start places
  [41, 59, 77, 101].forEach((sd, i) => setTimeout(() => { if (G.chk !== c || c.T !== G.T || G.mode !== 'ed') return; c.R.push(check(c.T, 9, sd, 420)); checkTag(); }, 900 + i * 700));
}
function checkTag() {
  if (!G.pieces.length) { G.rep = {}; setTag($('edmsg'), '', 'An empty board, ready to build on. Tap Add a section to put the first one down.'); strip(); return; }
  const c = G.chk, m = $('edmsg'), R2 = c.R, stalls = {}; for (const r of R2) for (const k in r.stalls) stalls[k] = (stalls[k] || 0) + r.stalls[k];
  const xs = crossing(c.T); if (xs) { G.rep = { warn: xs, go: xs[1], bad: 1 }; setTag(m, 'bad', `The board runs into itself: ${pname(xs[1])} hits ${pname(xs[0])}. Flip a turn the other way, or put a Ramp or a Drop off somewhere between those two, so the second one passes underneath.`, 'Board hits itself'); strip(); return; }
  const worst = o => Object.keys(o).sort((x, y) => o[y] - o[x])[0], secsN = Math.round(R2.reduce((t, r) => t + r.first, 0) / R2.length), jams = R2.filter(r => r.jam), was = m.textContent;
  G.rep = { stalls, secs: secsN, warn: Object.keys(stalls).map(Number) }; const rj = G.raceJam && G.raceJam.p === pack(G.pieces) ? G.raceJam : null;
  if (jams.length) { const at = {}; for (const r of jams) for (const q of r.stuck) at[q.sec] = (at[q.sec] || 0) + 1; const k = +worst(at), share = R2.reduce((t, r) => t + r.jam, 0) / (9 * R2.length); G.rep.go = k; G.rep.bad = 1; if (!G.rep.warn.includes(k)) G.rep.warn.push(k);
    setTag(m, 'bad', share > .97 ? `No test marble gets past ${pname(k)}. Open a way through.` : share > .5 ? `Most test marbles never get past ${pname(k)}. Open a wider way through.` : jams.length * 2 > R2.length ? `Some test marbles never get past ${pname(k)}. Open a wider way through.` : `Now and then a marble gets stuck for good at ${pname(k)}. Open that spot up a little.`, share > .5 || jams.length * 2 > R2.length ? 'Jam' : 'Rare jam'); }
  else if (rj) { G.rep.go = rj.sec; G.rep.bad = 1; if (!G.rep.warn.includes(rj.sec)) G.rep.warn.push(rj.sec); setTag(m, 'bad', `In the last race a marble got stuck for good at ${pname(rj.sec)}. It is a rare one, so open that spot up a little.`, 'Rare jam'); }
  else if (Object.keys(stalls).length) { const k = +worst(stalls); G.rep.go = k; setTag(m, 'warn', `Marbles get held up at ${pname(k)}. They still get down: the board gets a tap.`); }
  else setTag(m, 'good', `Every marble made it down in the test races. The winner takes about ${secsN < 90 ? (secsN === 1 ? '1 second' : secsN + ' seconds') : Math.floor(secsN / 60) + ' min ' + (secsN % 60) + ' s'}.`);
  if (R2.length === 2 || m.textContent !== was) { strip(); if (G.sel < 0) highlight(G.sel === START_SEL ? [0] : [], false); }
}
// flip a section left to right, or top to bottom. A flip that would change nothing, or trap the marbles, is greyed and says why when it is tapped
const FLIP_ICO = ['<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M8.500 7.500L4 12l4.500 4.500M15.500 7.500L20 12l-4.500 4.500"/></svg>', '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18M7.500 8.500L12 4l4.500 4.500M7.500 15.500L12 20l4.500-4.500"/></svg>'];
function flipBtns(p) { return '<div class="grp">' + ['Flip left to right', 'Flip top to bottom'].map((t, k) => `<button class="chip dim${flipPiece({ ...p }, k) ? ' no' : ''}" data-flip="${k}">${FLIP_ICO[k]}${t}</button>`).join('') + '</div>'; }
const START_SEL = -2;
function strip() {
  const rep = G.rep || {}, cls = pc => (rep.bad && rep.go === pc ? ' bad' : rep.warn && rep.warn.includes(pc) ? ' warn' : '');
  $('strip').innerHTML = `<button class="pc fix${G.sel === START_SEL ? ' on' : ''}${cls(0)}" data-fix="0"><i style="${thumb('op10', 60, 44)}"></i>Start</button>` + G.pieces.map((p, i) => `<button class="pc${i === G.sel ? ' on' : ''}${cls(i + 1)}" data-i="${i}"><i style="${thumb(pieceKey(p), 60, 44, p.t === 'tn' ? p.d : !p.m !== !p.h, p.u)}"></i>${i + 1} ${PIECES[p.t].own ? 'Your own' : PIECES[p.t].name}</button>`).join('') + `<button class="pc fix${cls(G.pieces.length + 1)}" data-fix="1"><i style="${thumb('fin', 60, 44)}"></i>Finish</button>`;
  const none = !G.pieces.length; $('badd').classList.toggle('pine', !none); $('brace').classList.toggle('pine', none); $('btest').disabled = $('brace').disabled = none; // on an empty board the one thing to do is add a section
  const p = G.pieces[G.sel]; $('edtools').style.display = p ? 'flex' : 'none';
  $('opts').innerHTML = p ? Object.keys(PIECES[p.t].opt).filter(k => k !== 'm').map(k => `<div class="grp">${PIECES[p.t].opt[k].map((lab, v) => `<button class="chip${p[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}">${lab}</button>`).join('')}</div>`).join('') + (PIECES[p.t].own ? `<div class="grp"><button class="btn sm" id="owopen">Open the workbench</button><span class="small">${(n => n ? (n === 1 ? '1 piece' : n + ' pieces') + ' on it' : 'Nothing on it yet')(ownList(p.x).length)}</span></div>` : '') + flipBtns(p)
    : `<p class="small">${G.sel === START_SEL && G.pieces.length ? 'The start is picked. The next section you add goes right after it, ahead of the first one.' : G.pieces.length ? 'Tap a section to edit it. New sections go after the one you picked (the start counts too), or at the end.' : 'Just the start gate and the finish so far. Put anything you like in between.'}</p>`;
  const on = $('strip').querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  setTimeout(edShift, 0);
}
function edShift() { // keep the board in the part of the screen the builder's tray leaves free: above it, or beside it on a phone held sideways
  if (G.mode !== 'ed') return; const p = $('edpanel').getBoundingClientRect(), w = window.innerWidth, side = p.left > w * .4 && p.width < w * .55, sx = side ? Math.round(p.width * .5) : 0, sy = side ? 0 : Math.round(p.height * .42);
  if (Math.abs(viewShift - sy) > 12 || Math.abs(viewShiftX - sx) > 12) { viewShift = sy; viewShiftX = sx; resize(); } }
function select(i, look = true) { G.sel = i; strip(); const pc = i === START_SEL ? 0 : i + 1; if (i !== -1) { highlight([pc], false); if (look) lookAt(pc); } else highlight([], false); } // -1: nothing picked. START_SEL: the start, so a section can go in ahead of the first one (a player, 12/30)
function lookAt(pc) { const s = G.T.secs[pc]; if (!s) return; bw(0, 0, (s.y0 + s.y1) / 2, ed.tgt2); const len = s.y1 - s.y0, tall = camera.aspect < 1; ed.dist2 = clamp((tall ? 2.5 : 1.25) * Math.max(len, 36) + 30, 80, 900); ed.el2 = .95; ed.az2 = turnTo(headAt((s.y0 + s.y1) / 2) + PI - .32, ed.az); }
const turnTo = (a, from) => a + Math.round((from - a) / (2 * PI)) * 2 * PI; // the shorter way round
function fitCam(snap) { // stand at the top end, a little to one side, looking down the board
  const L = G.T.len, tall = camera.aspect < 1; bw(0, 0, Math.min(L * .45, tall ? 62 : 80), ed.tgt2); ed.dist2 = clamp(L * .9 + 40, tall ? 190 : 125, tall ? 215 : 190); ed.el2 = tall ? .56 : .5; ed.az2 = turnTo(PI - .3, ed.az);
  if (G.T.shaped) { const f = world.fb, w = f[1] - f[0] + 50, d = f[3] - f[2] + 50; ed.tgt2.set((f[0] + f[1]) / 2, world.y00 * .4, (f[2] + f[3]) / 2); ed.dist2 = clamp((tall ? Math.max(w * 2.75, d * 1.5) : Math.max(w * .85, d * 1.1)) * .86 + 20, 115, 900); ed.el2 = .85; }
  if (snap) { ed.tgt.copy(ed.tgt2); ed.dist = ed.dist2; ed.az = ed.az2; ed.el = ed.el2; }
}
function changed(keepSel) { rebuild(); if (!keepSel) G.sel = Math.min(G.sel, G.pieces.length - 1); strip(); if (G.sel >= 0) { highlight([G.sel + 1], false); lookAt(G.sel + 1); } else fitCam(); saveRun(true); }
function editor() {
  G.sid = null;
  ghosts.count = 0; G.mode = 'ed'; show('ed'); viewShiftX = 0; $('count').style.display = 'none'; $('edname').value = G.name; rollStop(G.race); G.race = null; rebuild(); strip(); fitCam(true); saveRun(); savedLine();
  if (!store.get('hinted', 0)) { store.set('hinted', 1); $('edhint').style.display = ''; } else $('edhint').style.display = 'none';
}
function addPiece(t) { const at = G.sel === START_SEL ? 0 : G.sel >= 0 ? G.sel + 1 : G.pieces.length; if (G.pieces.length >= MAXP) { toast(`That is the longest a board can be: ${MAXP} sections.`); return; } G.pieces.splice(at, 0, newPiece(t)); G.sel = at; changed(true); if (PIECES[t].own) ownOpen(at); }

// ---- racing
function setupSheet() {
  const me = cloud.who(); if (!G.players || !G.players.length) G.players = [{ name: me || 'You', mi: 0 }]; else if (me && G.players[0].name === 'You') G.players[0].name = me;
  for (const p of G.players) if (p.cu && !mineRec(p.cu)) { delete p.cu; p.mi = MARBLES.findIndex((d, i) => !G.players.some(q => q !== p && q.mi === i)); }
  G.active = clamp(G.active, 0, G.players.length - 1); const act = G.players[G.active], maxC = 10 - G.players.length; G.comp = clamp(G.comp, G.players.length > 1 ? 0 : 1, Math.min(9, maxC));
  const taken = (k, v) => G.players.some((p, i) => i !== G.active && p[k] === v);
  $('players').innerHTML = G.players.map((p, i) => `<div class="prow${i === G.active ? ' on' : ''}" data-p="${i}">${mi(p)}<input value="${esc(p.name)}" maxlength="14" data-pn="${i}" aria-label="Name" autocomplete="off">${G.players.length > 1 ? `<button data-px="${i}" aria-label="Take ${esc(p.name)} out">&#10005;</button>` : ''}</div>`).join('');
  $('padd').style.display = G.players.length < 6 ? '' : 'none'; $('mhead').textContent = G.players.length > 1 ? `Pick a marble for ${act.name || 'this player'}` : 'Pick your marble';
  $('mgrid').innerHTML = MARBLES.map((d, i) => `<button class="mb${!act.cu && act.mi === i ? ' on' : ''}${taken('mi', i) ? ' used' : ''}" data-m="${i}">${mi({ mi: i })}${esc(d.name)}</button>`).join('')
    + MINE.map(r => `<button class="mb${act.cu === r.id ? ' on' : ''}${taken('cu', r.id) ? ' used' : ''}" data-cu="${r.id}">${mi({ cu: r.id })}${esc(r.name)}</button>`).join('') + `<button class="mb new" data-paint="1"><i class="mi">+</i>Paint one</button>`;
  // the number is every marble in the race, the players' own included (a player, 12/30: "it shows eight, but they're actually nine selected")
  const pn = G.players.length; $('cnum').textContent = pn + G.comp; $('cnote').textContent = (pn > 1 ? `Your ${pn} marbles` : 'Your marble') + (G.comp ? ` and ${G.comp} from the computer` : ' and none from the computer');
  $('cminus').disabled = G.comp <= (pn > 1 ? 0 : 1); $('cplus').disabled = G.comp >= Math.min(9, maxC);
  store.set('players', G.players); store.set('comp', G.comp);
}
function field() { const f = G.players.map(p => p.cu && mineRec(p.cu) ? { cu: p.cu, name: p.name || 'Player', human: true } : { mi: p.mi || 0, name: p.name || 'Player', human: true }), free = MARBLES.map((d, i) => i).filter(i => !f.some(x => x.mi === i)); for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; } for (let k = 0; k < G.comp && free.length; k++) { const mi = free.shift(); f.push({ mi, name: MARBLES[mi].name, human: false }); } return f; }
const CAMS = ['Following the leader', 'Following my marble', 'From overhead', 'From the front'], CAMB = ['Camera: leader', 'Camera: mine', 'Camera: overhead', 'Camera: front'];
function startRace(f, test, opt = {}) {
  $('setup').classList.remove('on'); const B = buildBoard(opt.pieces || G.pieces, { n: f.length }); buildWorld(B); lampsReady(); highlight([], false);
  rollStop(G.race); const seed = opt.seed !== undefined ? opt.seed : (Math.random() * 1e9) | 0, sim = makeSim(B, f.length, seed); for (let k = 0; k < 200; k++) step(sim); sim.hits.length = 0; // the same seed and the same number of steps before the bar lifts (gs) give the same race again, which is how a video of a race is made after it has been run
  everyMesh().forEach(m => m.visible = false); f.forEach((p, k) => { const me = p.cu ? cuMesh(p.cu) : meshes[p.mi]; me.visible = true; me.quaternion.set(Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); p.mesh = me; });
  const me = f.findIndex(p => p.human);
  G.race = { B, sim, f, test, back: opt.back, phase: 'count', t: 0, acc: 0, ts: 1, slow: 0, slowT: 0, lead: -1, leadT: 0, cam: opt.cam !== undefined ? opt.cam : test ? 0 : store.get('cam', 0), me: test ? -1 : me, fz: 10, fx: 0, cp: new THREE.Vector3(), ct: new THREE.Vector3(), endT: 0, n: 0, hudT: 0, snap: true, gateT: 0, winT: 0, seed, ns: 0, gs: opt.gs || 0, vid: opt.vid || null, go: !!(test || opt.vid) }; $('hgo').style.display = G.race.go ? 'none' : 'flex'; // a race waits at the line until someone presses Go (a player, 1/1: "all of a sudden, one of them's gotta get up to pee, and the race starts"); a test run and a video go by themselves
  if (G.race.vid) { G.race.cam = 0; G.race.me = -1; }
  if (G.race.me < 0 && G.race.cam === 1) G.race.cam = 0;
  G.mode = 'race'; show(G.race.vid ? 'vid' : 'hud'); viewShift = viewShiftX = 0; resize(); if (!test && !G.race.vid) track('race_start', { marbles: f.length, people: f.filter(p => p.human).length, sections: (opt.pieces || G.pieces).length }); $('hquit').textContent = test ? 'Back to building' : 'Leave'; $('hcam').textContent = CAMB[G.race.cam]; $('feed').classList.remove('on'); $('count').style.display = 'none'; $('count').textContent = '';
  sndInit(); hud(true);
}
function feed(t) { const e = $('feed'); e.textContent = t; e.classList.add('on'); clearTimeout(feed.t); feed.t = setTimeout(() => e.classList.remove('on'), 2600); }
function hud(force) {
  const r = G.race; if (!r) return; const st = standing(r.sim);
  $('hpos').innerHTML = st.map((m, k) => { const p = r.f[m.id]; return `<div class="${p.human ? 'me' : ''}"><span>${k + 1}</span>${mi(p)}${esc(p.human ? p.name : pdef(p).name)}${m.state === 2 ? ' &#10003;' : ''}</div>`; }).join('');
  clock(r);
}
// the race clock: it stops on the last marble's own time, though the race runs on for a second so that marble can settle in the slot (a player, 12/30)
function clock(r) { const s = r.sim, all = s.finished >= s.M.length, t = all ? Math.max(...s.M.map(m => m.fin)).toFixed(2) : s.raceT.toFixed(1); if (r.clk !== t) $('htime').textContent = r.clk = t; }
function results(again) {
  const r = G.race, st = standing(r.sim), win = st[0], wp = r.f[win.id]; G.mode = 'res'; show('res'); $('rvid').style.display = canRecord() ? '' : 'none'; if (!again) { recWarm(); track('race_finish', { secs: Math.round(r.sim.raceT), stuck: r.sim.jam || 0 }); }
  $('rhead').textContent = win.state !== 2 ? 'Nobody reached the finish' : wp.human ? does(wp.name, 'wins') + '!' : `${pdef(wp).name} wins`;
  $('rlist').innerHTML = st.map((m, k) => { const p = r.f[m.id], d = pdef(p); return `<div class="${p.human ? 'me' : ''}"><b>${k + 1}</b>${mi(p)}<span>${esc(p.human ? p.name + ', ' + d.name : d.name)}</span><em>${m.state === 2 ? (k ? '+' + (m.fin - win.fin).toFixed(2) : m.fin.toFixed(2) + ' s') : r.sim.jam ? 'stuck on the board' : 'still rolling'}</em></div>`; }).join('');
  const all = runs(), i = all.findIndex(x => x.id === G.id); let note = 'All results under protest.'; if (r.sim.jam) { const sm = r.sim.M.find(q => q.state === 0), sec = sm ? sm.sec : 0; G.raceJam = { p: pack(G.pieces), sec }; note = `${r.sim.jam === 1 ? 'One marble' : r.sim.jam + ' marbles'} got stuck for good at ${pname(sec)}. Change that spot and test it again.`; }
  const hm = st.find(m => m.state === 2 && r.f[m.id].human), sh = shelf(), q = sh.find(x => x.id === (G.sid || G.id)), own = i >= 0 ? all[i] : null, bid = G.sid || (own && own.id), had = own ? (own.by ? own.best : 0) : q ? q.b : 0; // a board's best time is the fastest marble a person picked, whoever's phone it was on
  if (hm && bid && (own || q) && (!had || hm.fin < had)) { const by = r.f[hm.id].name, t = Math.round(hm.fin * 1000) / 1000, pk = pack(G.pieces); if (had) note = `${by === 'You' ? 'You have' : by + ' has'} the best time on this board now: ${t.toFixed(2)} seconds. ` + note; if (own) { own.best = t; own.by = by; store.set('boards', all); } if (q) { q.b = t; q.w = by; store.set('shelf', sh); } cloud.addTime(bid, pk, by, t); }
  $('rnote').textContent = note; const B = r.B; bw(0, 0, (B.slot[0] + B.slot[1]) / 2 - 4, ed.tgt2); ed.tgt.copy(ed.tgt2); ed.dist = ed.dist2 = camera.aspect < 1 ? 64 : 52; ed.el = ed.el2 = .95; G.resA = headAt(B.slot[0]) + PI; ed.az = ed.az2 = G.resA; camera.up.set(0, 1, 0); setTimeout(() => { resShift(); const L = $('rlist'); L.scrollTop = 0; L.classList.toggle('more', L.scrollHeight > L.clientHeight + 6); }, 0);
}
function resShift() { if (G.mode !== 'res') return; const p = $('res').querySelector('.paper').getBoundingClientRect(), w = window.innerWidth, h = window.innerHeight, side = p.left > w * .3, sat = $('satp').offsetHeight, B = G.race && G.race.B;
  viewShiftX = side ? Math.round((w - p.left) / 2) : 0; viewShift = side ? 0 : Math.round(h / 2 - (sat + p.top) / 2);
  if (B && !side) { const free = Math.max(120, p.top - sat - 16), L = B.slot[1] - B.finY + 5; bw(0, 0, (B.slot[1] + B.finY) / 2, ed.tgt2); ed.tgt.copy(ed.tgt2); ed.dist = ed.dist2 = clamp(L * .86 * h / (2 * Math.tan(camera.fov * PI / 360) * free), 52, 170); }
  resize(); }
// ---------------------------------------------------------------- a video of a race (12/30). The race just run is run again, exactly (same seed, same steps before the bar lifts), drawn tall and recorded:
// the start, a cut to the last stretch if the race is long, the finish, then a card with the winner and the address. js/rec.js does the recording and paints the words.
function foresee(B, n, seed, gs) { const s = makeSim(B, n, seed); for (let k = 0; k < 200 + gs; k++) step(s); openGate(s); let k = 0; while (!s.done && s.raceT < 200 && k++ < 80000) { step(s); s.hits.length = 0; } const st = standing(s)[0]; return st && st.state === 2 ? st.fin : 0; }
function vidBegin(kind) { VID.on = true; VID.kind = kind; VID.s = {}; VID.out = null; SFX.rec = true; document.documentElement.classList.add('vid'); $('count').style.display = 'none'; resize();
  try { recStart(canvas, SFX.ctx ? { ctx: SFX.ctx, node: SFX.bus } : null); } catch (e) { VID.on = false; SFX.rec = false; document.documentElement.classList.remove('vid'); resize(); toast('This device can\u2019t make the video. Your phone\u2019s own screen recording will work instead.', 5200); track('video_fail'); return false; }
  show('vid'); return true; }
function vidPlan(B, n, seed, gs, a = 9) { const tw = foresee(B, n, seed, gs), v = { tw, limit: (tw || 26) + 9, fade: 0, tagT: 0 }; if (tw > a + 25) { v.cut = [a, tw - 9.5]; v.tag = Math.round(v.cut[1] - v.cut[0]) + ' seconds later'; } return v; }
function vidOfRace() {
  const o = G.race; if (!o || VID.on || G.mode !== 'res') return; if (!canRecord()) { toast('This browser can\u2019t make videos. Try it on a phone, or in Chrome.', 4000); return; } sndInit();
  const f = o.f.map(p => p.cu && mineRec(p.cu) ? { cu: p.cu, name: p.name, human: p.human } : { mi: p.mi || 0, name: p.name, human: p.human });
  VID.prev = o; if (!vidBegin('race')) { VID.prev = null; return; } startRace(f, false, { seed: o.seed, gs: o.gs, vid: vidPlan(o.B, f.length, o.seed, o.gs) });
}
function vidRace(r, dt) {
  const v = r.vid, sim = r.sim, s = VID.s; if (v.over) return;
  s.count = r.phase === 'count' ? r.c0 === undefined ? '' : String(clamp(3 - Math.floor((r.t - r.c0) / .8 + 1e-6), 1, 3)) : r.gateT < .75 ? 'GO!' : ''; s.clock = r.phase === 'count' ? '' : (sim.finished >= sim.M.length ? Math.max(...sim.M.map(m => m.fin)).toFixed(2) : sim.raceT.toFixed(1));
  if (v.cut && !v.cutDone && sim.raceT >= v.cut[0]) { v.fade = Math.min(1, v.fade + dt / .28); if (v.fade >= 1) { let k = 0; while (sim.raceT < v.cut[1] && k++ < 90000) { step(sim); r.ns++; sim.hits.length = 0; } r.n = sim.events.length; r.lead = standing(sim)[0].id; r.snap = true; v.cutDone = true; v.tagT = 2.4; } }
  else if (v.cutDone && v.fade > 0) v.fade = Math.max(0, v.fade - dt / .28);
  s.fade = v.fade; v.tagT -= dt; s.tag = v.tagT > 0 ? v.tag : '';
  if (!v.endAt) { if (sim.done || sim.finished >= Math.min(3, sim.M.length) || (r.winT && r.t - r.winT > 5) || sim.raceT > v.limit) v.endAt = r.t + (sim.done ? 1 : 1.4); }
  else if (r.t >= v.endAt) { if (!v.card) { const w = standing(sim)[0], p = r.f[w.id], nm = p.human && p.name !== 'You' && !/^Player \d$/.test(p.name) ? p.name : pdef(p).name; v.card = w.state === 2 ? { head: nm + ' wins!', line: w.fin.toFixed(2) + ' seconds, ' + sim.M.length + ' marbles' } : { head: 'Nobody made it down', line: 'This board needs work' }; v.cardT = 0; }
    v.cardT += dt; s.card = { ...v.card, a: v.cardT / .3 }; if (v.cardT > 3.2) vidEnd(false); }
}
async function vidEnd(cancel) {
  if (!VID.on) return; const r = G.race, kind = VID.kind; if (r && r.vid) r.vid.over = true; VID.on = false; SFX.rec = false; document.documentElement.classList.remove('vid'); rollStop(r); $('count').style.display = 'none'; camera.up.set(0, 1, 0);
  if (kind === 'race' && VID.prev) { G.race = VID.prev; VID.prev = null; G.race.f.forEach(p => { if (p.mesh) p.mesh.visible = true; }); results(true); } else { G.race = null; editor(); }
  const out = await recStop(); if (cancel) return; if (!out) { toast('The video didn\u2019t come out on this device. Your phone\u2019s own screen recording will work instead.', 5200); track('video_fail'); return; }
  VID.out = out; track('video_made', { secs: Math.round(out.secs), kind }); vidSheet();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && VID.on) vidEnd(true); });
function vidFile() { const o = VID.out; return o ? new File([o.blob], 'marble-maze.' + o.ext, { type: o.type }) : null; }
function vidSheet() { const o = VID.out, v = $('vplay'); if (VID.url) URL.revokeObjectURL(VID.url); VID.url = URL.createObjectURL(o.blob); v.src = VID.url; v.muted = !SFX.on; const f = vidFile(); let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) {}
  $('vshare').style.display = can ? '' : 'none'; $('vsave').className = can ? 'btn pine' : 'btn'; $('vnote').textContent = o.ext === 'webm' ? 'This browser made a .webm file. Facebook takes it. For Instagram, make the video on a phone.' : can ? 'Share it opens your own share menu: pick Instagram, Facebook, Messages, or Save Video.' : 'Save it, then add it to a post.'; $('vsheet').classList.add('on'); const p = v.play(); if (p && p.catch) p.catch(() => {}); }
function vidClose() { const v = $('vplay'); try { v.pause(); } catch (e) {} $('vsheet').classList.remove('on'); }
async function vidShare() { const f = vidFile(); if (!f) return; try { $('vplay').pause(); } catch (e) {} try { await navigator.share({ files: [f], title: "The Marble Maze", text: 'Build your own marble board and race it: https://themarblemaze.com/?from=video' }); track('video_share'); } catch (e) { if (e && e.name !== 'AbortError') { toast('Couldn\u2019t open the share menu. Use Save it.', 3600); } } }
function vidSave() { const o = VID.out; if (!o) return; const a = document.createElement('a'); a.href = VID.url; a.download = 'marble-maze.' + o.ext; document.body.appendChild(a); a.click(); a.remove(); track('video_save'); }
// a video of a board: it goes together on the bench one section at a time, then marbles race down it
function vidOfBoard() {
  if (VID.on || G.mode !== 'ed') return; if (!canRecord()) { toast('This browser can\u2019t make videos. Try it on a phone, or in Chrome.', 4000); return; } if (!G.pieces.length) { toast('Add a section first.'); return; } sndInit(); saveRun();
  const P = G.pieces.slice(); clearTimeout(G.chk); G.sel = -1; highlight([], false); VID.b = { P, k: 0, t: 0, per: clamp(9 / P.length, .3, .8), hold: 0 }; VID.prev = null; if (!vidBegin('build')) return; G.mode = 'vidb'; viewShift = viewShiftX = 0; resize(); vidBuildStep(true); VID.s.tag = 'Start with an empty board';
}
function vidBuildStep(snap) { const b = VID.b; G.T = buildBoard(b.P.slice(0, b.k), { n: 9 }); buildWorld(G.T); parkMarbles(G.T); shadowBox(world.mid.x, world.mid.y, world.mid.z, 200); if (b.k) lookAt(b.k); else fitCam(snap); if (b.k) { knock('wood', .75, .78 + Math.random() * .2, 0); knock('wood', .4, 1.05, 0, .045); VID.s.tag = PIECES[b.P[b.k - 1].t].name; } }
function vidBuild(dt) {
  const b = VID.b, n = b.P.length; b.t += dt; VID.s.clock = ''; VID.s.count = '';
  if (b.k < n) { if (b.t >= (b.k ? b.per : 1.1)) { b.t = 0; b.k++; vidBuildStep(); } return; }
  if (!b.hold) { if (b.t < b.per + .15) return; b.hold = 1; b.t = 0; fitCam(); VID.s.tag = n === 1 ? 'One section. Now race it.' : n + ' sections. Now race it.'; return; }
  if (b.t < 2.3) return;
  const f = G.players && G.players.length ? field() : [0, 1, 2, 3, 4, 5, 6, 7].map(mi => ({ mi, name: MARBLES[mi].name, human: false })), seed = (Math.random() * 1e9) | 0, B = buildBoard(G.pieces, { n: f.length });
  VID.s.tag = ''; startRace(f, false, { seed, gs: 864, vid: vidPlan(B, f.length, seed, 864, 6) });
}
function leave() { const r = G.race; if (!r) return; sndAwake(false); $('count').style.display = 'none'; rollStop(r); camera.up.set(0, 1, 0); if (r.back === 'own') ownOpen(OW.i); else if (r.test || G.from === 'ed') editor(); else home(); }
function endTest() { const r = G.race, st = r.sim.events.filter(e => e.k === 'stall').length, w = standing(r.sim)[0]; camera.up.set(0, 1, 0); if (r.back === 'own') { ownOpen(OW.i); return; } editor(); toast(r.sim.jam ? `Test done: ${r.sim.jam} marble${r.sim.jam > 1 ? 's' : ''} never got through. The tag at the top says where.` : st ? `Test done: marbles were held up ${st} time${st > 1 ? 's' : ''}. The line at the top says where.` : `Test done: every marble made it down. The winner took ${w.fin.toFixed(1)} seconds.`, 3600); }

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const Y1 = new THREE.Vector3(0, 1, 0), _pk = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _dq = new THREE.Quaternion(), _up = new THREE.Vector3();
// the countdown waits until everyone is at the line (12/31, a player: "sometimes the beep for the countdown happens when you select To the start line"). A new board takes a moment to be drawn the first time, and the 3 and its beep used to run during that moment.
// Now: the marbles are shown at the line first, for a second and a quarter at least, and until the board's photos are in, the pictures come smoothly and the sound is awake (four seconds at the most)
function lineReady(r, dt) {
  const now = performance.now(); if (SFX.on || SFX.rec) sndAwake(true); r.held = (r.held || 0) + dt; r.heldAt = r.heldAt || now; r.even = dt < .049 ? (r.even || 0) + 1 : 0; if (r.held > 4 || now - r.heldAt > 4000) return true; if (r.held < (r.vid ? .5 : 1.25) || r.even < 10) return false;
  if (SFX.on && SFX.ctx && !(SFX.hum && SFX.hum.c === SFX.ctx && now - SFX.hum.t > 1000) && r.held < 3) return false; // the sound has been awake for a second
  return Object.values(PHOTO).every(m => m.map.userData.real || m.map.userData.failed);
}
function raceFrame(dt) {
  const r = G.race, sim = r.sim, B = r.B, M = sim.M; r.t += dt; if (SFX.hum && r.phase === 'go' && r.gateT > 1) sndAwake(false);
  if (r.phase === 'count' && r.c0 === undefined && lineReady(r, dt) && r.go) { r.c0 = r.t; $('hgo').style.display = 'none'; if (!r.vid) $('count').style.display = 'flex'; }
  if (r.phase === 'count' && r.c0 !== undefined) { const n = 3 - Math.floor((r.t - r.c0) / .8 + 1e-6); if (n <= 0) { if (r.vid) while (r.ns < r.gs) { step(sim); r.ns++; } else r.gs = r.ns; r.phase = 'go'; openGate(sim); $('count').textContent = 'GO!'; setTimeout(() => { if (G.race === r || VID.on) $('count').style.display = 'none'; }, 700); knock('clear', .5, .7, 0); beep(true); r.gateT = 0; } else { if (r.bn !== n) { r.bn = n; beep(false); } if ($('count').textContent !== String(n)) $('count').textContent = n; } } // beep, beep, beep, go, and the bar lifting
  // a photo finish is slowed down, and nothing else is (a player, 12/30: "it appears to slow down at the end, no matter what"; the old rule, two marbles close together in the funnel, went off in 55 races of 100
  // for about nine seconds). When the leader is on its way into the slot the finish is worked out ahead on a copy: only if the second will be home within a quarter of a second does it slow, from just before the line to just after the second one crosses
  if (r.phase === 'go' && !r.test && r.slow === 0 && sim.finished === 0 && M.length > 1) { let y = 0; for (const m of M) if (m.y > y) y = m.y; if (y > B.slot[0] - 16 && (r.look = (r.look || 0) + 1) % 4 === 1) { const a = ahead(sim, .5); if (a && a.first < .42) { r.slow = a.gap < PHOTO_GAP ? 1 : 2; if (r.slow === 1) { r.slowT = 0; feed('Photo finish'); } } } }
  if (!r.test && r.phase === 'go') { const nx = standing(sim).find(m => m.state !== 2), top = Math.min(3, M.length), was = r.finCam; // the finish is filmed looking down into the funnel as the first ones come home, then the camera goes back to the rest
    r.finCam = (sim.finished < top && nx && nx.y > B.finY - 22 && (r.cam !== 1 || sim.finished === 0)) || (r.cam === 1 && r.me >= 0 && (M[r.me].state === 2 ? r.meT === undefined || r.t - r.meT < 1.5 : M[r.me].y > B.finY - 22)) || (r.winT > 0 && r.t - r.winT < 1.6) || !!(r.vid && r.vid.endAt); if (was && !r.finCam) r.snap = true; }
  if (r.slow === 1) { r.slowT += dt; if (sim.finished > 1 && !r.slowE) r.slowE = r.slowT; if ((r.slowE && r.slowT - r.slowE > .35) || r.slowT > 5) { r.slow = 2; if (!r.finCam) r.snap = true; } }
  r.ts = lerp(r.ts, r.slow === 1 ? .3 : 1, 1 - Math.exp(-dt * 6));
  r.acc = Math.min(r.acc + dt * r.ts, .06); while (r.acc >= STEP) { if (r.phase === 'count' && (r.vid ? r.ns >= r.gs : !r.go && r.ns > 720)) { r.acc = 0; break; } step(sim); r.ns++; r.acc -= STEP; }
  if (r.vid) vidRace(r, dt);
  if (r.phase !== 'count') { r.gateT += dt; const k = Math.min(1, r.gateT * 4); world.gate.position.y = k * 4.6; world.gate.rotation.x = -k * .5; }
  spinParts(sim.t);
  // marbles: where they are, and turning as they roll
  let vsum = 0, vn = 0;
  for (let k = 0; k < M.length; k++) { const m = M[k], me = r.f[k].mesh; placeMarble(me, m); const v = Math.hypot(m.vx, m.vy), Z = me.userData; if (Z.rr !== r) { Z.rr = r; Z.rx = m.x; Z.ry = m.y; } /* it turns by how far it has really gone, never by its stored speed: a marble at rest keeps a little of that, so the ones home in the slot went on spinning (a player, 12/31) */ const ex = m.x - Z.rx, ey = (m.y - Z.ry) * (m.g || 1), e = Math.hypot(ex, ey); if (e > 8 || m.hole > 0) { Z.rx = m.x; Z.ry = m.y; } else if (e > .03) { Z.rx = m.x; Z.ry = m.y; _a.set(ey / e, 0, -ex / e); if (B.shaped) _a.applyAxisAngle(Y1, frameAt(B, m.y, _fr).a); _dq.setFromAxisAngle(_a, e / R); me.quaternion.premultiply(_dq); } if (m.state !== 2) { vsum += v; vn++; } }
  // sounds: slowed down, everything drops in pitch the way slowed film does
  const sm = .55 + .45 * r.ts; lightHits(r, dt); sndHits(r, sm); rollSet(r, sm);
  // the story of the race
  const st = standing(sim), lead = st[0];
  while (r.n < sim.events.length) { const e = sim.events[r.n++], p = r.f[e.m], d = pdef(p), nm = p.human ? p.name : d.name;
    if (e.k === 'fin') { r.hudT = 1; if (sim.finished === 1) { feed(does(nm, 'wins') + '!'); r.winT = r.t; } }
    else if (e.k === 'stall' && !(r.tapT > r.t - 2)) { r.tapT = r.t; feed('A marble is held up: the board gets a tap'); knock('wood', .8, .55, 0); knock('bumper', .5, .9, 0, .01); } } // a knuckle on the board, as you would
  if (r.phase === 'go' && sim.raceT > 3 && lead.state !== 2) {
    if (lead.id !== r.lead) { r.leadT += dt; if (r.leadT > 1) { const p = r.f[lead.id], d = pdef(p); if (r.lead >= 0) { feed(does(p.human ? p.name : d.name, 'takes the lead')); } r.lead = lead.id; r.leadT = 0; r.sinceLead = 0; } } else { r.leadT = 0; r.sinceLead = (r.sinceLead || 0) + dt; }
  }
  smear(r); raceCam(dt, r, st);
  r.hudT += dt; if (r.hudT > .25) { r.hudT = 0; hud(); } else clock(r);
  if (!r.vid && (sim.done || (r.winT && r.t - r.winT > 45))) { r.endT += dt; if (r.endT > (r.test ? .8 : 1.6)) { rollStop(r); if (r.test) endTest(); else results(); } }
}
// where the board passes over itself the upper stretch would hide the race below it. Whatever stands between the camera and the marbles is cut away from above (CUT, a level lid on what is drawn) and comes back once it is out of the way
const CUT = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4);
function liftLid(r, dt, eye, look, y) {
  const fp = world && world.fp; if (!fp) { if (renderer.clippingPlanes.length) renderer.clippingPlanes = []; return; } if (!renderer.clippingPlanes.length) { renderer.clippingPlanes = [CUT]; CUT.constant = 1e4; } const y00 = world.y00; let lid = 1e9;
  for (const q of fp) { const h = q[2] + y00; if (Math.abs(q[3] - y) < 40 || world.B.folds.some(f => q[3] <= f.y && q[3] > f.y - 60 && y > f.y && y < f.y + 75) || h < look.y + 6 || h > eye.y + 6) continue; const t = clamp((eye.y - h) / Math.max(1, eye.y - look.y), 0, 1); if (Math.hypot(lerp(eye.x, look.x, t) - q[0], lerp(eye.z, look.z, t) - q[1]) < FW + 13) lid = Math.min(lid, h - 5.5); }
  const top = y00 + 14; if (lid < 1e8) { r.lid = lerp(Math.min(r.lid || top, top), Math.max(lid, look.y + 4.5), 1 - Math.exp(-dt * 7)); } else if (r.lid) { r.lid = lerp(r.lid, top + 6, 1 - Math.exp(-dt * 4)); if (r.lid > top + 4) r.lid = 0; } CUT.constant = r.lid || 1e4; }
const lidOff = () => { if (renderer.clippingPlanes.length) renderer.clippingPlanes = []; };
// the camera is a phone held over the board: behind the marbles and looking down the run, or straight overhead
// which camera is really on. Following your own marble ends when it is home: the rest are still out there, so it goes to the front one of those (a player, 1/1: "you're sitting there looking at all the marbles that are finished and listening to the sounds of the ones that haven't")
function camNow(r) { if (r.cam !== 1 || r.me < 0) return r.cam; const m = r.sim.M[r.me]; if (m.state !== 2) return 1; if (r.meT === undefined) r.meT = r.t; const go = r.t - r.meT > 1.5 && r.sim.finished < r.sim.M.length; if (go && !r.rest) { r.rest = true; r.snap = true; $('hcam').textContent = 'Camera: the rest'; feed('Now the ones still rolling'); } return go ? 0 : 1; }
function raceCam(dt, r, st) {
  const cam = camNow(r);
  const B = r.B, sim = r.sim, shot = r.snap, tall = camera.aspect < 1; r.snap = false; let snap = shot;
  const racing = st.filter(m => m.state !== 2); let f = racing[0] || st[st.length - 1], zf = f.y, xf = f.x;
  if (cam === 1 && r.me >= 0) { f = sim.M[r.me]; zf = f.y; xf = f.x; } else if (racing.length > 2) { const mid = racing[Math.min(racing.length - 1, 3)]; zf = Math.max(f.y - 16, lerp(f.y, mid.y, .4)); xf = lerp(f.x, mid.x, .4); }
  const v1 = Math.hypot(f.vx, f.vy) * (f.state === 2 ? 0 : 1); r.vf = r.vf === undefined ? 0 : lerp(r.vf, v1, 1 - Math.exp(-dt * 3)); const fast = Math.max(0, r.vf - 50) / 12; // how much quicker the camera has to be: a marble off a high ramp does 150 cm a second
  if (r.fid !== undefined && r.fid !== f.id && Math.abs(f.y - r.fz) > 70) snap = true; r.fid = f.id;
  zf = clamp(zf, 2, B.len - 9); for (const f of B.folds) { if (zf > f.y && r.fz <= f.y && r.fz > f.y - 45) r.fz = Math.max(f.y + .1, r.fz + f.back); else if (zf <= f.y && r.fz > f.y && r.fz < f.y + 40) r.fz = Math.min(f.y - .1, r.fz - f.back); } /* the spot under the bowl is the same place, so the camera does not travel to it */ const k = snap ? 1 : 1 - Math.exp(-dt * (3.2 + fast)); r.fz = lerp(r.fz, zf, k); r.fx = lerp(r.fx, xf, k);
  let fov = 46; _up.set(0, 1, 0);
  if (r.slow === 1 || r.finCam) { cw(tall ? 2 : 5, tall ? 44 : 31, B.finY - (tall ? 17 : 20), _b); cw(0, 0, B.finY + (tall ? 5 : 3), _c); fov = tall ? 58 : 42; } // looking down into the funnel, so no wall is between you and the first one home
  else if (cam === 3) { cw(r.fx * .3, tall ? 34 : 24, Math.min(B.len + 30, r.fz + (tall ? 40 : 46)), _b); cw(r.fx * .45, 0, r.fz - (tall ? 4 : 8), _c); fov = tall ? 60 : 46; }
  else if (r.phase === 'count' || r.gateT < .7) { if (tall) { const d = (FW + .8) / Math.tan(Math.atan(Math.tan(32 * PI / 180) * camera.aspect)); cw(0, d * .88, 11 - d * .47, _b); cw(0, 0, 11, _c); fov = 64; } else { cw(0, 12, -17, _b); cw(0, 0, 26, _c); } }
  else if (cam === 2) { const hf = Math.atan(Math.tan(23 * PI / 180) * camera.aspect), H = Math.min(150, Math.max(64, (FW + 1.5) / Math.tan(hf))), z = r.fz - H * .16; cw(0, H, z, _b); cw(0, 0, z, _c); if (B.shaped) { const a = headAt(z); _b.set(_c.x, _c.y + H, _c.z); _up.set(-Math.sin(a), 0, -Math.cos(a)); } else _up.set(0, Math.sin(TILT), -Math.cos(TILT)); }
  else if (B.shaped) { // on a board that bends, stand back far enough to hold the leader and the ones just behind it, wherever the corner puts them
    const L = cam === 1 && r.me >= 0 ? [f] : racing.filter((m, i) => i < 4 && f.y - m.y < 42); if (!L.length) L.push(f); const C = _pk.set(0, 0, 0); let S = 0, wt = 0; L.forEach((m, i) => { const q = i ? 1 : 1.6; C.addScaledVector(bw(m.x, R, m.y, _a), q); wt += q; }); C.multiplyScalar(1 / wt); for (const m of L) S = Math.max(S, bw(m.x, R, m.y, _a).distanceTo(C));
    r.sp = r.sp === undefined || snap ? S : lerp(r.sp, S, 1 - Math.exp(-dt * (S > r.sp ? 2 + fast : 2))); const half = Math.tan((tall ? 30 : 23) * PI / 180) * Math.min(1, camera.aspect), D = clamp((r.sp + 5) / half, tall ? 50 : 42, tall ? 88 : 70) + Math.min(34, fast * 4), a = headAt(clamp(r.fz - 4, 0, B.len)), e1 = (tall ? .92 : .66) + .42 * B.folds.reduce((t, q) => Math.max(t, clamp((f.y - q.y) / 3, 0, 1) * clamp((q.y + 62 - f.y) / 16, 0, 1)), 0), e = r.el = r.el === undefined || snap ? e1 : lerp(r.el, e1, 1 - Math.exp(-dt * 3)); /* just past a bowl, look down more steeply, over the edge of the level above */
    _b.set(C.x - Math.sin(a) * Math.cos(e) * D, C.y + Math.sin(e) * D, C.z - Math.cos(a) * Math.cos(e) * D); const ah = tall ? 4 : 7; _c.set(C.x + Math.sin(a) * ah, C.y - 1, C.z + Math.cos(a) * ah); fov = tall ? 60 : 46; }
  else { const back = tall ? 27 : 34, up = tall ? 34 : 24; cw(r.fx * .3, up, r.fz - back, _b); cw(r.fx * .5, 0, r.fz + (tall ? 8 : 13), _c); fov = tall ? 60 : 46; }
  { const t = r.t, w = (a, b) => Math.sin(t * a + b) * .6 + Math.sin(t * a * 2.31 + b * 1.7) * .3 + Math.sin(t * a * 5.7 + b * 3.1) * .08, k = cam === 2 ? .7 : 1; // a hand is never quite still: it drifts, dips, and tilts a little
    _b.x += w(1.03, 0) * .9 * k; _b.y += w(1.37, 1) * .7 * k; _b.z += w(.83, 2) * .9 * k; _c.x += w(1.21, 4) * .6 * k; _c.z += w(.97, 5) * .7 * k; r.roll = w(.71, 3) * .028; }
  if (B.shaped) liftLid(r, dt, r.cp, r.ct, r.slow === 1 || r.finCam ? B.finY : f.y);
  const kp = snap ? 1 : 1 - Math.exp(-dt * (4.5 + fast)); r.cp.lerp(_b, kp); r.ct.lerp(_c, kp); camera.position.copy(r.cp); camera.up.lerp(_up, snap ? 1 : 1 - Math.exp(-dt * 6)).normalize();
  if (Math.abs(camera.fov - fov) > .05) { camera.fov = snap ? fov : lerp(camera.fov, fov, 1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix(); }
  camera.lookAt(r.ct); camera.rotateZ(r.roll); shadowBox(r.ct.x, r.ct.y, r.ct.z, 70); { const m = f; if (r.slow === 1 || r.finCam) cw(0, R, B.finY, _a); else cw(m.x, R, m.y, _a); const fd = camera.position.distanceTo(_a); r.focus = snap || !r.focus ? fd : lerp(r.focus, fd, 1 - Math.exp(-dt * 4)); }
}

// ---------------------------------------------------------------- the workbench: one stretch of board, seen from straight overhead, to put pieces on by hand
const _pn = new THREE.Plane();
const OW = { i: -1, sel: -1, list: [], drag: null, ring: null, marks: null, cam: { H: 80, z: 20 }, len: 40 };
const owW = () => world && world.own[OW.i + 1];
function boardPt(cx, cy) { if (!world) return null; ndc.set(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); if (world.sg) { const o = world.sg[OW.i + 1], y0 = world.B.secs[OW.i + 1].y0; _b.set(0, 1, 0).transformDirection(o.matrixWorld); _pn.setFromNormalAndCoplanarPoint(_b, bw(0, 0, y0 + 1, _c)); if (!ray.ray.intersectPlane(_pn, _a)) return null; o.worldToLocal(_a); return { x: _a.x, y: _a.z }; } if (!ray.ray.intersectPlane(world.plane, _a)) return null; boardG.worldToLocal(_a); return { x: _a.x, y: _a.z }; }
function freeBox(top, panel) { const w = window.innerWidth, h = window.innerHeight, t = top.getBoundingClientRect().bottom + 10, p = panel.getBoundingClientRect(); return p.left > w * .5 && p.width < w * .5 ? [10, t, p.left - 10, h - 10] : [10, t, w - 10, p.top - 10]; }
function ownCam() { // fit the stretch into whatever room the bars and the tray leave
  const W = owW(); if (!W) return; const w = window.innerWidth, h = window.innerHeight, f = freeBox($('owmsg'), $('owpanel')), ppc = Math.max(3, Math.min((f[2] - f[0]) / (2 * FW + 1), (f[3] - f[1]) / (OW.len + 1.5)));
  OW.cam.H = (h / 2) / (ppc * Math.tan(23 * PI / 180)); OW.cam.z = (W.sec.y0 + W.sec.y1) / 2; viewShiftX = Math.round(w / 2 - (f[0] + f[2]) / 2); viewShift = Math.round(h / 2 - (f[1] + f[3]) / 2); resize();
}
function ownFrame() { spinParts(performance.now() * .001); const c = OW.cam; bw(0, c.H, c.z, _b); bw(0, 0, c.z, _c); camera.position.copy(_b); if (BB.shaped) { const a = headAt(c.z); camera.up.set(-Math.sin(a), 0, -Math.cos(a)); } else camera.up.set(0, Math.sin(TILT), -Math.cos(TILT)); if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } camera.lookAt(_c); shadowBox(_c.x, _c.y, _c.z, 90); }
function ownOpen(i) {
  const p = G.pieces[i]; if (!p || !PIECES[p.t].own) return; ghosts.count = 0; rollStop(G.race); G.mode = 'own'; G.race = null; OW.i = i; OW.sel = -1; OW.drag = null; OW.len = OWN_LEN[p.s ? 1 : 0]; OW.list = ownList(p.x, OW.len);
  show('own'); $('count').style.display = 'none'; rollStop(G.race); highlight([], false); rebuild(false); ownTray(); ownSel(); ownCam(); setTimeout(() => { if (G.mode === 'own') ownCam(); }, 0); ownCheck();
}
function ownCommit() { G.pieces[OW.i].x = ownText(OW.list); G.fresh = false; rebuild(false); saveRun(); ownRing(); ownCheck(); }
// a photograph of a loose piece, for the tray: cut from the same sheet the board's pieces are cut from
function ownThumb(k, box) {
  const d = OWN[k]; if (k === 'u') return `<i style="width:${box * .62}px;height:${box * .62}px;border-radius:50%;background:radial-gradient(circle,#b9bdc2 0 16%,#f4c513 17% 52%,#b8231c 53% 100%)"></i>`;
  const A = OWN_AT.pine, at = A.at[k][0], P = d.r ? [[-d.r, -d.r], [d.r, d.r]] : d.pts, x0 = Math.min(...P.map(q => q[0])), x1 = Math.max(...P.map(q => q[0])), y0 = Math.min(...P.map(q => q[1])), y1 = Math.max(...P.map(q => q[1])), s = Math.min(box / (x1 - x0 + .6), box * .62 / (y1 - y0 + .6), 9);
  return `<i style="width:${((x1 - x0 + .5) * s).toFixed(1)}px;height:${((y1 - y0 + .5) * s).toFixed(1)}px;background-image:url(img/o/own-0.webp?v=${BUILD});background-size:${(2 * FW * s).toFixed(1)}px auto;background-position:${(-(at[0] + x0 - .25 + FW) * s).toFixed(1)}px ${(-(at[1] + y0 - .25) * s).toFixed(1)}px"></i>`;
}
function ownTray() { $('owtray').innerHTML = OWN_ORDER.map(k => `<button class="tile" data-k="${k}"><span class="ph">${ownThumb(k, 64)}</span>${OWN[k].name}</button>`).join(''); }
function ownSel() { // the tools for the piece that is picked
  const it = OW.list[OW.sel]; $('owsel').classList.toggle('on', !!it); $('owhint').style.display = it ? 'none' : ''; $('owhint').textContent = OW.list.length ? 'Tap a piece on the board to turn it, paint it, copy it or take it off. Drag it to move it.' : 'Tap a piece below to put it on the board, or drag it there. The marbles come in at the top and roll down.';
  if (!it && !$('owcols').firstChild) $('owcols').innerHTML = OWN_COLS.map(() => '<button class="sw"></button>').join('');
  if (it) { const d = OWN[it.k], cols = d.r ? OWN_CAPS : OWN_COLS; for (const b of ['owl', 'owr', 'owfh', 'owfv']) $(b).style.visibility = d.r ? 'hidden' : '';
    $('owcols').innerHTML = cols.map((c, i) => `<button class="sw${it.c === i ? ' on' : ''}" data-c="${i}" aria-label="${d.r ? c[0] + ' top' : c[0]}" style="background:${c[1] === 'pine' ? '#e4d0ab url(img/ui/pine.webp) center/cover' : c[1]}"></button>`).join(''); }
  ownRing(); setTimeout(() => { if (G.mode === 'own') ownCam(); }, 0);
}
function ownRing() { // a gold line round the piece that is picked; and the rest of the board is dimmed, so the stretch being worked on stands out
  { const W = owW(); if (W && G.mode === 'own' && (!OW.mask || OW.mask.parent !== world.g)) { const grp = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x0a0604, transparent: true, opacity: .62, depthTest: false }), L = world.B.len; for (const [a, b] of [[-60, W.sec.y0], [W.sec.y1, L + 30]]) { if (world.sg) { const m = new THREE.Mesh(ribbon(world.B, -FW - 4, FW + 4, a, b, RAILH + .4), mat); m.renderOrder = 8; grp.add(m); continue; } const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * FW + 8, b - a).rotateX(-PI / 2), mat); m.position.set(0, RAILH + .4, (a + b) / 2); m.renderOrder = 8; grp.add(m); } OW.mask = grp; world.g.add(grp); } }
  if (OW.ring) { OW.ring.parent && OW.ring.parent.remove(OW.ring); OW.ring.geometry.dispose(); OW.ring = null; } const it = OW.list[OW.sel], W = owW(); if (!it || !W || G.mode !== 'own') return;
  const d = OWN[it.k], sh = new THREE.Shape(), g = .5; if (d.r) sh.absarc(0, 0, d.r + g, 0, PI * 2); else { const P = d.pts, n = P.length; let cx = 0, cy = 0; for (const q of P) { cx += q[0] / n; cy += q[1] / n; } P.forEach((q, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; let nx = (q[1] - a[1]) + (b[1] - q[1]), ny = -(q[0] - a[0]) - (b[0] - q[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * (q[0] - cx) + ny * (q[1] - cy) < 0) { nx = -nx; ny = -ny; } sh[i ? 'lineTo' : 'moveTo'](q[0] + nx * g * 1.25, q[1] + ny * g * 1.25); }); }
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc21a, side: THREE.DoubleSide })); m.position.set(it.x, .05, it.y + W.sec.y0); m.rotation.y = d.r ? 0 : -it.a * PI / 12; OW.ring = m; secG(OW.i + 1).add(m);
}
function ownPoly(it) { const d = OWN[it.k]; if (!d.r) return ownPts(it); const P = []; for (let i = 0; i < 12; i++) P.push([it.x + d.r * Math.cos(i * PI / 6), it.y + d.r * Math.sin(i * PI / 6)]); return P; }
function polyHit(A, B) { // do two outlines overlap? (every piece is convex, so: is there a line that separates them)
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], nx = b[1] - a[1], ny = a[0] - b[0]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const q of A) { const t = q[0] * nx + q[1] * ny; if (t < a0) a0 = t; if (t > a1) a1 = t; } for (const q of B) { const t = q[0] * nx + q[1] * ny; if (t < b0) b0 = t; if (t > b1) b1 = t; } if (a1 <= b0 + 1e-4 || b1 <= a0 + 1e-4) return false; } return true; }
function ownKeepIn(it) { const P = ownPoly(it); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of P) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; } if (x0 < -HW) it.x += -HW - x0; else if (x1 > HW) it.x -= x1 - HW; if (y0 < .2) it.y += .2 - y0; else if (y1 > OW.len - .2) it.y -= y1 - (OW.len - .2); it.x = Math.round(it.x * 20) / 20; it.y = Math.round(it.y * 20) / 20; }
function ownClash(it, skip) { const A = ownPoly(it); for (let j = 0; j < OW.list.length; j++) { const o = OW.list[j]; if (j === skip || Math.hypot(o.x - it.x, o.y - it.y) > OWN[o.k].rad + OWN[it.k].rad + .1) continue; if (polyHit(A, ownPoly(o))) return true; } return false; }
function ownSettle(i, prev) { // put down where it was let go if there is room; else the nearest clear spot; else back where it came from
  const it = OW.list[i]; if (!it) return; ownKeepIn(it); if (!ownClash(it, i)) return; const x0 = it.x, y0 = it.y;
  for (let r = .5; r <= 16; r += .5) for (let k = 0; k < 16; k++) { it.x = x0 + r * Math.cos(k * PI / 8); it.y = y0 + r * Math.sin(k * PI / 8); ownKeepIn(it); if (!ownClash(it, i)) return; }
  if (prev) { it.x = prev.x; it.y = prev.y; it.a = prev.a; } else { it.x = x0; it.y = y0; ownKeepIn(it); } }
function ownMove(i) { // a piece moved or turned under the finger: move its model and redo the shade, without rebuilding the board
  const W = owW(), it = OW.list[i]; if (!W || !W.models[i]) return; const b = W.items[i]; b.x = it.x; b.y = it.y + W.sec.y0; b.a = it.a; W.models[i].position.set(b.x, 0, b.y); if (!OWN[it.k].r) W.models[i].rotation.y = -it.a * PI / 12; ownShade(W.sec, W.items, W.tx); if (OW.ring) { OW.ring.position.set(b.x, .05, b.y); if (!OWN[it.k].r) OW.ring.rotation.y = -it.a * PI / 12; }
}
function ownAdd(k, at) {
  if (OW.list.length >= OWN_MAX) { toast(`${OWN_MAX} pieces is all one stretch will hold. Add another Build your own section for more.`, 3600); return -1; }
  const d = OWN[k], same = OW.list.filter(o => o.k === k).length, it = { k, c: k === 'u' ? 3 : k === 'p' ? same % 2 : 0, v: same % 3, x: 0, y: OW.len * .3, a: d.a };
  if (at) { it.x = at.x; it.y = at.y; } else { let best = null; for (let y = d.rad + 1.5; y < OW.len - d.rad - 1 && !best; y += 2.5) for (const x of [0, -5, 5, -10, 10, -2.5, 2.5, -7.5, 7.5]) if (OW.list.every(o => Math.hypot(o.x - x, o.y - y) > OWN[o.k].rad + d.rad + .6)) { best = [x, y]; break; } if (best) { it.x = best[0]; it.y = best[1]; } }
  ownClamp(it, OW.len); OW.list.push(it); OW.sel = OW.list.length - 1; if (!at) ownSettle(OW.sel); return OW.sel;
}
function ownCheck() { // roll test marbles through this stretch, alone and then as part of the whole board, and say what happened
  const m = $('owmsg'); if (OW.marks && OW.marks.parent) OW.marks.parent.remove(OW.marks); OW.marks = null; OW.chk = null; if (G.mode !== 'own') return;
  if (!OW.list.length) { setTag(m, '', 'An empty stretch of board. Tap a piece below to put it on.'); return; }
  const W = owW(), c = OW.chk = { T: G.T, n: 0, stuck: 0, spots: [], want: G.pieces.length > 1 ? 54 : 18 }, B = buildBoard([G.pieces[OW.i]], { n: 9 }), dy = W ? W.sec.y0 - B.secs[1].y0 : 0, lo = W ? W.sec.y0 - 1 : -1e9, hi = W ? W.sec.y1 + 1 : 1e9;
  const take = (r, off, sec) => { c.n += 9; for (const q of r.stuck) if (sec < 0 || q.sec === sec) { c.stuck++; c.spots.push([q.x, q.y + off]); } for (const q of r.spots) c.spots.push([q[0], q[1] + off]); };
  for (const sd of [7, 23]) take(check(B, 9, sd, 150), dy, -1); ownVerdict();
  // then four rolls down the whole board, in the quiet moments after: marbles coming off the section above arrive differently, and the builder's tag goes by these
  if (G.pieces.length > 1) [7, 23, 41, 59].forEach((sd, i) => setTimeout(() => { if (OW.chk !== c || c.T !== G.T || G.mode !== 'own') return; take(check(c.T, 9, sd, 420), 0, OW.i + 1); ownVerdict(); }, 700 + i * 600));
  function ownVerdict() { const here = c.spots.filter(q => q[1] >= lo && q[1] <= hi), uniq = []; for (const q of here) if (!uniq.some(u => Math.hypot(u[0] - q[0], u[1] - q[1]) < 1.6)) uniq.push(q);
    const share = c.stuck / c.n, fix = ' They stop at the orange rings: open a wider way past, or turn the piece so it slopes.';
    if (share > .97) setTag(m, 'bad', 'No test marble gets through.' + fix); else if (share > .5) setTag(m, 'bad', 'Most test marbles never get through.' + fix); else if (share > .08) setTag(m, 'bad', 'Some test marbles never get through.' + fix);
    else if (c.stuck) setTag(m, 'bad', 'Now and then a marble stops for good at an orange ring. Open that spot up a little, or turn the piece so it slopes.', 'Rare jam');
    else if (uniq.length) setTag(m, 'warn', 'Marbles get held up at the orange rings, then roll on when the board gets a tap. Turn that piece so it slopes more.');
    else if (c.n < c.want) setTag(m, '', 'Nothing stops on this stretch by itself. Now rolling marbles down the whole board to make sure…');
    else setTag(m, 'good', 'Every test marble rolls through. Tap Roll marbles through it to watch.');
    if (OW.marks && OW.marks.parent) OW.marks.parent.remove(OW.marks); OW.marks = null;
    if (uniq.length && W && world) { const grp = new THREE.Group(), geo = new THREE.RingGeometry(1.15, 1.55, 28).rotateX(-PI / 2); for (const q of uniq.slice(0, 12)) { const r = new THREE.Mesh(geo, mats().bad); r.position.set(q[0], 2.6, q[1]); r.renderOrder = 10; grp.add(r); } OW.marks = grp; secG(OW.i + 1).add(grp); } }
}
function ownRoll() { G.pieces[OW.i].x = ownText(OW.list); saveRun(); startRace([0, 1, 2, 3, 4, 5, 6, 7].map(mi => ({ mi, name: MARBLES[mi].name, human: false })), true, { pieces: [G.pieces[OW.i]], back: 'own', cam: 2 }); $('hquit').textContent = 'Back to the workbench'; }
function ownDone() { G.pieces[OW.i].x = ownText(OW.list); OW.sel = -1; ownRing(); if (OW.marks && OW.marks.parent) OW.marks.parent.remove(OW.marks); OW.marks = null; G.sel = OW.i; camera.up.set(0, 1, 0); editor(); select(OW.i); }
function ownFlipSel(up) { const it = OW.list[OW.sel]; if (!it || OWN[it.k].r) return; const prev = { x: it.x, y: it.y, a: it.a }; ownFlip(it, up); ownSettle(OW.sel, prev); ownMove(OW.sel); clearTimeout(OW.tt); OW.tt = setTimeout(() => { if (G.mode === 'own') ownCommit(); }, 350); }
function ownTurn(d) { const it = OW.list[OW.sel]; if (!it || OWN[it.k].r) return; const prev = { x: it.x, y: it.y, a: it.a }; it.a = (it.a + d + 24) % 24; ownSettle(OW.sel, prev); ownMove(OW.sel); clearTimeout(OW.tt); OW.tt = setTimeout(() => { if (G.mode === 'own') ownCommit(); }, 350); }

// ---------------------------------------------------------------- the paint bench: a marble on a stand, pots of enamel, and your finger for a brush
const POTS = [['Red', '#cf2019'], ['Blue', '#1a6fd0'], ['Yellow', '#f2c80f'], ['Green', '#22993a'], ['Orange', '#ee7410'], ['Purple', '#6c34b6'], ['Pink', '#f08db8'], ['Black', '#141416'], ['White', '#f1eee4']];
// any other colour: a card of paint chips (eight families, light to dark, and a row of plain ones), or one mixed with the device's own colour picker. The last few used stand beside the pots as tins of their own (PB.mix, kept as ar.mix)
const CHIPS = [['#f9c6c1', '#fbd6ae', '#fbeeb0', '#cdebc0', '#bfe9e4', '#c3dcf7', '#d9c9f1', '#f9cfe0'], ['#f08a80', '#f7b069', '#f8dd66', '#93d17d', '#74cfc6', '#83b6ee', '#ac8fdf', '#f29ac0'], ['#e8473a', '#f58a1f', '#f6c90e', '#4db848', '#17a99f', '#2f83dd', '#7f4fc9', '#e75a99'], ['#c21f17', '#d96a0b', '#d9a406', '#238c33', '#0d827b', '#1a5cb5', '#5e2fa3', '#c22c74'], ['#8f1410', '#a84c06', '#a37a05', '#17652a', '#095d59', '#123f86', '#431f7c', '#8d1b53'], ['#5a0d0b', '#6b3106', '#6b5104', '#0e421c', '#053d3b', '#0b2857', '#2a134f', '#590f34'], ['#ffffff', '#efe3c8', '#cbb48c', '#8d6238', '#54341c', '#c4c4c2', '#77787a', '#2b2b2e']];
const paintNow = () => PB.hex || POTS[PB.col][1];
function mixUse(hex) { hex = hex.toLowerCase(); const i = POTS.findIndex(c => c[1] === hex); if (i >= 0) { PB.col = i; PB.hex = null; } else { PB.hex = hex; if (!PB.mix.includes(hex)) PB.mix = [hex, ...PB.mix].slice(0, 2); store.set('mix', PB.mix); } paintUI(); }
const PTOOLS = [['brush', 'Brush'], ['stripe', 'Stripe'], ['dot', 'Dot']], PSIZES = ['Fine', 'Medium', 'Broad'], PW = 512, PH_ = 256;
const PB = { hex: null, mix: store.get('mix', []).filter(h => /^#[0-9a-f]{6}$/.test(h)).slice(0, 2), mesh: null, grp: null, cv: null, g: null, img: null, tex: null, mat: null, dir: null, col: 1, tool: 'brush', size: 1, undo: [], id: null, from: 'home', drag: null, dirty: false, D: 60 };
function paintInit() {
  if (PB.mesh) return; PB.cv = document.createElement('canvas'); PB.cv.width = PW; PB.cv.height = PH_; PB.g = PB.cv.getContext('2d', { willReadFrequently: true });
  PB.tex = new THREE.CanvasTexture(PB.cv); PB.tex.colorSpace = THREE.SRGBColorSpace; PB.tex.anisotropy = 8; PB.mat = shiny(new THREE.MeshPhysicalMaterial({ map: PB.tex, color: 0xffffff, roughness: .45, metalness: 0, clearcoat: 1, clearcoatRoughness: .035, envMapIntensity: 1 }));
  PB.dir = new Float32Array(PW * PH_ * 3); for (let j = 0; j < PH_; j++) for (let i = 0; i < PW; i++) { const ph = (i + .5) / PW * PI * 2, th = (j + .5) / PH_ * PI, o = (j * PW + i) * 3; PB.dir[o] = -Math.cos(ph) * Math.sin(th); PB.dir[o + 1] = Math.cos(th); PB.dir[o + 2] = Math.sin(ph) * Math.sin(th); }
  const M = mats(), g = new THREE.Group(), S = 6; PB.mesh = new THREE.Mesh(sphereGeo, PB.mat); PB.mesh.scale.setScalar(S); PB.mesh.castShadow = true; PB.mesh.position.y = R * S + 13.2;
  const post = new THREE.Mesh(geos().post, M.side); post.scale.set(2.3, 12.6, 2.3); post.position.y = 1.4; const cup = new THREE.Mesh(tinted(new THREE.CylinderGeometry(3.3, 2.5, 1.6, 28), .8), M.pine); cup.position.y = 13.4;
  const slab = new THREE.Mesh(tinted(new THREE.BoxGeometry(46, 2.8, 30), .82), M.pine); slab.receiveShadow = true; g.add(PB.mesh, post, cup, slab); g.position.set(0, 96, -520); g.visible = false; scene.add(g); PB.grp = g;
}
const pRGB = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
function pFlush() { PB.g.putImageData(PB.img, 0, 0); PB.tex.needsUpdate = true; PB.dirty = false; }
function pSnap() { PB.undo.push(new Uint8ClampedArray(PB.img.data)); if (PB.undo.length > 8) PB.undo.shift(); $('pbundo').disabled = false; }
function pCoat(hex) { const c = pRGB(hex), d = PB.img.data; let s = 9; for (let i = 0; i < d.length; i += 4) { s = (s * 16807 + 11) % 2147483647; const k = .985 + (s % 1000) / 1000 * .03; d[i] = c[0] * k; d[i + 1] = c[1] * k; d[i + 2] = c[2] * k; d[i + 3] = 255; } pFlush(); }
// lay paint wherever the test says, soft at the edge like enamel off a brush. w(dx, dy, dz) gives how deep inside the mark a spot is (above 0 is inside).
function pLay(test, feather, j0 = 0, j1 = PH_ - 1) {
  const c = pRGB(paintNow()), d = PB.img.data, D = PB.dir, k = .97 + Math.random() * .06;
  for (let j = Math.max(0, j0); j <= Math.min(PH_ - 1, j1); j++) for (let i = 0; i < PW; i++) { const o = (j * PW + i) * 3, t = test(D[o], D[o + 1], D[o + 2]); if (t <= 0) continue; const a = Math.min(1, t / feather), q = (j * PW + i) * 4; d[q] += (c[0] * k - d[q]) * a; d[q + 1] += (c[1] * k - d[q + 1]) * a; d[q + 2] += (c[2] * k - d[q + 2]) * a; }
  PB.dirty = true;
}
function pDab(v, rho) { const cr = Math.cos(rho), th = Math.acos(clamp(v.y, -1, 1)), j0 = Math.floor((th - rho) / PI * PH_) - 1, j1 = Math.ceil((th + rho) / PI * PH_) + 1; pLay((x, y, z) => x * v.x + y * v.y + z * v.z - cr, Math.max(.0006, (1 - cr) * .22), j0, j1); }
const _pv = new THREE.Vector3(), _pq = new THREE.Quaternion(), _pl = new THREE.Vector3();
function pHit(e) { ndc.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); const h = ray.intersectObject(PB.mesh, false)[0]; return h ? PB.mesh.worldToLocal(h.point.clone()).normalize() : null; }
function pDown(e) {
  const v = pHit(e); if (!v) { PB.drag = { turn: true, x: e.clientX, y: e.clientY }; return; } const sz = PB.size; pSnap();
  if (PB.tool === 'dot') { pDab(v, [.1, .19, .32][sz]); PB.drag = { none: true }; }
  else if (PB.tool === 'stripe') { _pv.set(0, 1, 0).applyQuaternion(camera.quaternion).applyQuaternion(_pq.copy(PB.mesh.getWorldQuaternion(_pq)).invert()); const ax = _pv.clone(), h0 = v.dot(ax), w = [.045, .1, .2][sz]; pLay((x, y, z) => w - Math.abs(x * ax.x + y * ax.y + z * ax.z - h0), .012); PB.drag = { none: true }; }
  else { pDab(v, [.055, .12, .24][sz]); PB.drag = { last: v }; }
  $('pbhint').style.visibility = 'hidden';
}
function pMoveTo(e) {
  const dr = PB.drag; if (!dr || dr.none) return;
  if (dr.turn) { const dx = e.clientX - dr.x, dy = e.clientY - dr.y; dr.x = e.clientX; dr.y = e.clientY; _pv.set(0, 1, 0).applyQuaternion(camera.quaternion); _pq.setFromAxisAngle(_pv, dx * .011); PB.mesh.quaternion.premultiply(_pq); _pv.set(1, 0, 0).applyQuaternion(camera.quaternion); _pq.setFromAxisAngle(_pv, dy * .011); PB.mesh.quaternion.premultiply(_pq); return; }
  const v = pHit(e); if (!v) return; const rho = [.055, .12, .24][PB.size], ang = dr.last.angleTo(v), n = Math.max(1, Math.ceil(ang / (rho * .45))); for (let k = 1; k <= n; k++) pDab(_pl.copy(dr.last).lerp(v, k / n).normalize().clone(), rho); dr.last = v;
}
function paintCam() { const f = freeBox($('paint').querySelector('.topbar'), $('pbpanel')), w = window.innerWidth, h = window.innerHeight, fw = f[2] - f[0], fh = f[3] - f[1], want = Math.min(fw * .7, fh * .5) / 2; // how many dots across the marble's half-width should be
  PB.D = (h / 2) * (R * 6) / (want * Math.tan(15 * PI / 180)); viewShiftX = Math.round(w / 2 - (f[0] + f[2]) / 2); viewShift = Math.round(h / 2 - (f[1] + f[3]) / 2 + fh * .04); resize(); }
function paintFrame() { const g = PB.grp.position, cy = g.y + PB.mesh.position.y; camera.position.set(g.x, cy + PB.D * .12, g.z + PB.D); camera.up.set(0, 1, 0); if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); } camera.lookAt(g.x, cy, g.z); shadowBox(g.x, cy, g.z, 40); if (PB.dirty) pFlush(); }
function paintUI() {
  $('pots').innerHTML = POTS.map((c, i) => `<button class="pot${!PB.hex && PB.col === i ? ' on' : ''}" data-c="${i}" aria-label="${c[0]} paint" style="background-position:${(i * 12.5).toFixed(1)}% 0"></button>`).join('') + PB.mix.map(h => `<button class="pot mixed${PB.hex === h ? ' on' : ''}" data-h="${h}" aria-label="A color you picked" style="--c:${h}"></button>`).join('') + `<button class="pot any" data-any="1" aria-label="More colors">More</button>`;
  $('pbtools').innerHTML = PTOOLS.map(t => `<button class="chip${PB.tool === t[0] ? ' on' : ' dim'}" data-t="${t[0]}">${t[1]}</button>`).join('') + PSIZES.map((n, i) => `<button class="chip${PB.size === i ? ' on' : ' dim'}" data-s="${i}">${n}</button>`).join('') + `<button class="chip wide" data-coat="1">Cover it all in ${PB.hex ? 'this color' : POTS[PB.col][0].toLowerCase()}</button>` + (PB.id ? `<button class="chip dim wide" data-bin="1">Throw this marble away</button>` : '');
}
function paintOpen(id, from) {
  paintInit(); const rec = id ? mineRec(id) : null; PB.id = rec ? rec.id : null; PB.from = from || 'home'; PB.undo = []; PB.drag = null; G.mode = 'paint'; show('paint'); $('setup').classList.remove('on'); $('count').style.display = 'none'; rollStop(G.race);
  PB.grp.visible = true; PB.mesh.quaternion.set(0, 0, 0, 1); PB.mesh.rotation.set(.25, -.5, 0); PB.img = PB.g.createImageData(PW, PH_); $('pbundo').disabled = true; $('pbname').value = rec ? rec.name : ''; $('pbtitle').textContent = rec ? 'Repaint ' + rec.name : 'Paint a marble'; $('pbhint').style.visibility = '';
  if (rec) { pCoat('#f1eee4'); const im = new Image(); im.onload = () => { if (G.mode !== 'paint' || PB.id !== rec.id) return; PB.g.drawImage(im, 0, 0, PW, PH_); PB.img = PB.g.getImageData(0, 0, PW, PH_); PB.tex.needsUpdate = true; }; im.src = rec.d; } else { PB.col = PB.col === 8 ? 1 : PB.col; pCoat('#f1eee4'); }
  paintUI(); paintCam(); setTimeout(() => { if (G.mode === 'paint') paintCam(); }, 0);
}
function paintClose(keptId) { PB.grp.visible = false; camera.up.set(0, 1, 0); if (PB.from !== 'setup') { home(); return; }
  if (keptId) { const p = G.players[G.active]; if (p) { p.cu = keptId; delete p.mi; } }
  if (PB.back === 'home') { G.mode = 'home'; show('home'); homeShift(); } else if (PB.back === 'res' && G.race) { G.mode = 'res'; show('res'); resShift(); } else editor();
  setupSheet(); $('setup').classList.add('on'); }
function paintKeep() {
  if (!PB.id && MINE.length >= 8) { toast('Eight painted marbles is all the tin holds. Repaint one, or throw one away first.', 3600); return; } if (PB.dirty) pFlush();
  const name = ($('pbname').value.trim() || 'My marble').slice(0, 14), d = PB.cv.toDataURL('image/jpeg', .9), t = Date.now().toString(36); let rec = PB.id && mineRec(PB.id);
  if (rec) { rec.name = name; rec.d = d; rec.t = t; } else { rec = { id: cloud.newId('m'), name, d, t }; MINE.push(rec); } store.set('mine', MINE); cloud.touchMarble(rec.id); PB.kept = t; cuMat(rec.id); const from = PB.from; paintClose(rec.id); toast(from === 'setup' ? `${name} is ready to race.` : `${name} is in the tin. Pick it when you line up for a race.`, 3200);
}

// ---------------------------------------------------------------- every frame
let last = performance.now(), fpsT = 0, fpsN = 0;
// how many pictures a second are worth drawing (12/30, a player: "My laptop fans are humming"). Full speed only for a race, the workbench, painting, and while someone is moving the view; a still board barely needs any
let lastHand = 0; for (const t of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'click', 'resize']) window.addEventListener(t, () => { lastHand = performance.now(); }, { passive: true, capture: true });
function pace(now) {
  if (VID.on) return 30; if (G.mode === 'race') return G.race && !G.race.go && G.race.t > 3 ? 30 : 60; const busy = now - lastHand < 1500; if (G.mode === 'home') return $('home').scrollTop > $('home').querySelector('.hero').offsetHeight ? 5 : 30; if (G.mode === 'res') return busy ? 60 : 30;
  if (busy || (G.mode === 'ed' && (Math.abs(ed.az - ed.az2) > .002 || Math.abs(ed.el - ed.el2) > .002 || Math.abs(ed.dist - ed.dist2) > .3 || ed.tgt.distanceToSquared(ed.tgt2) > .05))) return 60;
  if (G.mode === 'ed' && world) return world.belts.length || world.B.movers.length || world.B.zones.length ? 30 : 8; return 15;
}
function frame(now) {
  if (!window.__arStop) requestAnimationFrame(frame); const want = pace(now); if (!window.__arStop && now - last < 1000 / want - 3) return; const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; tick(window.__arDt || dt);
  if (want < 60) { fpsT = fpsN = 0; return; } fpsT += dt; fpsN++; if (fpsT > 3) { const fps = fpsN / fpsT; fpsT = fpsN = 0; if (!window.__arStop && Q.high && fps < 26 && ++Q.slow >= 2) setQuality(false); }
}
function tick(dt) {
  if (G.mode === 'race') raceFrame(dt);
  else if (G.mode === 'own') { lidOff(); ownFrame(); }
  else if (G.mode === 'paint') { lidOff(); paintFrame(); }
  else { lidOff();
    const now = performance.now(); if (G.mode === 'vidb') vidBuild(dt); if (G.mode === 'race') return;
    if (G.mode === 'home') ed.az2 = PI + Math.sin(now * .00022) * .3;
    if (G.mode === 'res' && G.race) { ed.az2 = G.resA + Math.sin(now * .0003) * .7; const sim = G.race.sim; G.race.acc = Math.min(G.race.acc + dt, .06); while (G.race.acc >= STEP) { step(sim); G.race.acc -= STEP; } sim.M.forEach((m, k) => placeMarble(G.race.f[k].mesh, m)); spinParts(sim.t); }
    else spinParts(now * .001);
    const k = 1 - Math.exp(-dt * 7); ed.az = lerp(ed.az, ed.az2, k); ed.el = lerp(ed.el, ed.el2, k); ed.dist = lerp(ed.dist, ed.dist2, k); ed.tgt.lerp(ed.tgt2, k);
    const ce = Math.cos(ed.el); camera.position.set(ed.tgt.x + Math.sin(ed.az) * ce * ed.dist, Math.max(G.mode === 'ed' ? 9 : 3, ed.tgt.y + Math.sin(ed.el) * ed.dist), ed.tgt.z + Math.cos(ed.az) * ce * ed.dist);
    if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } camera.up.set(0, 1, 0); camera.lookAt(ed.tgt);
    if (G.mode !== 'load' && world) shadowBox(ed.tgt.x, ed.tgt.y, ed.tgt.z, clamp(ed.dist * .75, 90, 520));
  }
  wall.visible = G.mode === 'home'; backdrop.visible = ground.visible = !wall.visible; const bn = G.mode === 'ed' || G.mode === 'vidb' || G.mode === 'own' || (G.mode === 'race' && G.race && G.race.test); ground.position.y = bn ? -84 : 0; if (bn !== ground.userData.bn) { ground.userData.bn = bn; ground.userData.dark = ground.userData.dark || ground.material; ground.material = bn ? MAT.floor || (MAT.floor = new THREE.MeshLambertMaterial({ map: tex('ui/benchtop', () => flatTex('#4a3524', '#3d2b1c'), { ws: THREE.MirroredRepeatWrapping, wt: THREE.MirroredRepeatWrapping, rep: [.95, 1.45] }), color: 0x6f625a })) : ground.userData.dark; scene.fog.far = bn ? 2400 : BG_R * .5; scene.fog.color.set(bn ? 0x1a100a : 0x0b0a09); } if (world) { world.props.visible = !wall.visible && !bn; world.bench.visible = bn; }
  placeBlobs(); POST.focus = G.mode === 'race' && G.race ? G.race.focus || 60 : G.mode === 'paint' ? PB.D : ed.dist; POST.blur = G.mode === 'race' || G.mode === 'paint' ? 1 : G.mode === 'own' ? 0 : G.mode === 'home' ? .1 : .5; if (!window.__arSkip) POST.draw(); if (VID.on) recFrame(VID.s);
}

// ---------------------------------------------------------------- fingers on the builder
const ptr = new Map(); let tap = null, pinch = 0, mid = null;
canvas.addEventListener('pointerdown', e => {
  if (G.mode === 'paint') { canvas.setPointerCapture(e.pointerId); if (!PB.drag) { pDown(e); if (PB.drag) PB.drag.id = e.pointerId; } return; }
  if (G.mode === 'own') { canvas.setPointerCapture(e.pointerId); if (OW.drag) return; const q = boardPt(e.clientX, e.clientY), W = owW(); if (!q || !W) return; const y = q.y - W.sec.y0; let hit = -1; if (OW.sel >= 0 && ownHit(OW.list[OW.sel], q.x, y, 1.1)) hit = OW.sel; else for (let i = OW.list.length - 1; i >= 0 && hit < 0; i--) if (ownHit(OW.list[i], q.x, y, 1.1)) hit = i;
    if (hit < 0) { if (OW.sel >= 0) { OW.sel = -1; ownSel(); } return; } if (hit !== OW.sel) { OW.sel = hit; ownSel(); } OW.drag = { id: e.pointerId, i: hit, dx: OW.list[hit].x - q.x, dy: OW.list[hit].y - y, moved: false, from: { x: OW.list[hit].x, y: OW.list[hit].y, a: OW.list[hit].a } }; return; }
  if (G.mode !== 'ed' && G.mode !== 'home') return; canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); tap = ptr.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; pinch = 0; $('edhint').style.display = 'none'; });
canvas.addEventListener('pointermove', e => {
  if (G.mode === 'paint') { if (PB.drag && PB.drag.id === e.pointerId) pMoveTo(e); return; }
  if (G.mode === 'own') { const d = OW.drag; if (!d || d.id !== e.pointerId) return; const q = boardPt(e.clientX, e.clientY), W = owW(), it = OW.list[d.i]; if (!q || !W || !it) return; const ox = it.x, oy = it.y; it.x = q.x + d.dx; it.y = q.y - W.sec.y0 + d.dy; ownClamp(it, OW.len); ownKeepIn(it); if (it.x !== ox || it.y !== oy) { d.moved = true; ownMove(d.i); } return; }
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptr.size === 1) { ed.az2 -= dx * .0065; ed.el2 = clamp(ed.el2 + dy * .005, .06, 1.5); if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 9) tap = null; }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    if (pinch) { ed.dist2 = clamp(ed.dist2 * pinch / d, 40, 2600); const k = ed.dist2 / window.innerHeight * .9; _a.setFromMatrixColumn(camera.matrix, 0); _b.setFromMatrixColumn(camera.matrix, 1); ed.tgt2.addScaledVector(_a, -(mx - mid.x) * k).addScaledVector(_b, (my - mid.y) * k); ed.tgt2.y = clamp(ed.tgt2.y, 0, 400); }
    pinch = d; mid = { x: mx, y: my }; tap = null; }
});
const up = e => {
  if (G.mode === 'paint') { if (PB.drag && PB.drag.id === e.pointerId) { PB.drag = null; if (PB.dirty) pFlush(); } return; }
  if (G.mode === 'own') { const d = OW.drag; if (d && d.id === e.pointerId) { OW.drag = null; if (d.moved) { ownSettle(d.i, d.from); ownCommit(); } } return; }
  ptr.delete(e.pointerId); pinch = 0; if (tap && G.mode === 'ed' && performance.now() - tap.t < 400 && world) {
  ndc.set(tap.x / window.innerWidth * 2 - 1, -(tap.y / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); if (world.floors) { const h = ray.intersectObjects(world.floors, false)[0], pc = h ? Math.max(0, h.object.userData.sec) : -1; tap = null; select(pc === 0 ? START_SEL : pc >= 1 && pc <= G.pieces.length ? pc - 1 : -1, false); return; } const hit = ray.ray.intersectPlane(world.plane, _a);
  if (hit) { boardG.worldToLocal(_a); const pc = Math.abs(_a.x) <= FW + 2 && _a.z >= -27 && _a.z <= world.B.len ? secAt(world.B, Math.max(0, _a.z)) : -1; select(pc === 0 ? START_SEL : pc >= 1 && pc <= G.pieces.length ? pc - 1 : -1, false); } else if (G.sel !== -1) select(-1); } tap = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { if (G.mode !== 'ed') return; e.preventDefault(); ed.dist2 = clamp(ed.dist2 * Math.exp(e.deltaY * .0012), 40, Math.max(240, (G.T ? G.T.len : 200) * 1.25 + 80)); }, { passive: false });

// ---------------------------------------------------------------- buttons
const on = (id, fn) => $(id).addEventListener('click', fn);
on('bnew', () => newRun([], 'My board ' + (runs().length + 1)));
on('bpaint', () => paintOpen(null, 'home'));
on('brand', () => newRun(randomRun(), 'Surprise board ' + (runs().length + 1)));
$('home').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.del) { const rec = runs().find(r => r.id === d.del); if (rec) askDel(d.del, home); return; }
  if (d.off) { offShelf(d.off); return; }
  if (d.dup) { dupRun(d.dup); return; }
  if (d.repaint) { paintOpen(d.repaint, 'home'); return; }
  if (d.bin) { const rec = mineRec(d.bin); if (rec) ask(`Throw ${rec.name} away for good?`, 'Throw it away', 'Keep it', () => { MINE = MINE.filter(r => r.id !== d.bin); store.set('mine', MINE); cloud.goneMarble(d.bin); home(); }); return; }
  if (d.race || d.edit) { const rec = runs().find(r => r.id === (d.race || d.edit)); if (!rec) return; if (d.edit) openRun(rec); else { G.pieces = unpack(rec.p); G.name = rec.name; G.id = rec.id; G.sid = null; G.from = 'home'; rebuild(false); G.homeT = null; setupSheet(); $('setup').classList.add('on'); } }
  if (d.send) { const r = runs().find(q => q.id === d.send); if (r) sendRun(r.name, r.p); return; }
  if (d.sh) { const r = runs().find(q => q.id === d.sh); if (r) { shelve(r.id, !r.s); homeLists(); drawPlans(); } return; }
  if (b.id === 'shmore') { G.shelfAll = true; homeLists(); drawPlans(); return; }
  if (d.sr || d.sc) { const r = shelf().find(q => q.id === (d.sr || d.sc)); if (!r) return; const own = runs().find(q => q.id === r.id); if (d.sc) openRun({ p: r.p, name: r.n }, true); else { G.pieces = unpack(r.p); G.name = r.n; G.id = own ? r.id : null; G.sid = own ? null : r.id; G.from = 'home'; rebuild(false); G.homeT = null; setupSheet(); $('setup').classList.add('on'); } return; }
  if (d.tr !== undefined) { const t = TEMPLATES[+d.tr]; G.pieces = unpack(t.p); G.name = t.name; G.id = null; G.sid = null; G.from = 'home'; rebuild(false); G.homeT = null; setupSheet(); $('setup').classList.add('on'); }
  if (d.te !== undefined) openRun({ p: TEMPLATES[+d.te].p, name: TEMPLATES[+d.te].name }, true); });
// the front screen says there is more further down until the first scroll (a player, 12/30: "unclear to me at first that you had to scroll")
function moreBelow() { const h = $('home'); $('toboards').classList.toggle('gone', h.scrollTop > 40); }
$('home').addEventListener('scroll', moreBelow, { passive: true });
on('toboards', () => { const h = $('home'), t = [$('minehead'), $('shhead'), $('tplhead')].filter(e => e.offsetParent).sort((a, b) => a.offsetTop - b.offsetTop)[0], top = t.getBoundingClientRect().top - h.getBoundingClientRect().top + h.scrollTop - 18 - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0); h.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
on('edback', () => { saveRun(); home(); });
$('edname').addEventListener('input', e => { G.name = e.target.value.slice(0, 28) || 'My board'; saveRun(true); });
$('strip').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i !== undefined) select(+b.dataset.i === G.sel ? -1 : +b.dataset.i); else if (b.dataset.fix === '0') select(G.sel === START_SEL ? -1 : START_SEL); else { select(-1); lookAt(G.pieces.length + 1); } });
$('opts').addEventListener('click', e => { const f = e.target.closest('button[data-flip]'); if (f && G.sel >= 0) { const p = G.pieces[G.sel], up = +f.dataset.flip, why = flipPiece(p, up); if (why) toast(why === 'same' ? `${PIECES[p.t].name}: it is the same ${up ? 'either way up' : 'on both sides'}, so flipping it changes nothing.` : `${PIECES[p.t].name}: the other way up, its slopes would lean uphill and trap the marbles.`, 4200); else changed(true); return; }
  if (e.target.closest('#owopen')) { if (G.sel >= 0) ownOpen(G.sel); return; } const b = e.target.closest('button[data-k]'); if (!b || G.sel < 0) return; const pc = G.pieces[G.sel], set = () => { pc[b.dataset.k] = +b.dataset.v; changed(true); };
  if (PIECES[pc.t].own && b.dataset.k === 's' && +b.dataset.v < pc.s && ownList(pc.x).some(o => o.y > OWN_LEN[+b.dataset.v] - 1.5)) ask('Make it shorter? The pieces at the far end will be moved up to fit.', 'Make it shorter', 'Keep it long', set); else set(); });
on('mvl', () => { const i = G.sel; if (i > 0) { [G.pieces[i - 1], G.pieces[i]] = [G.pieces[i], G.pieces[i - 1]]; G.sel = i - 1; changed(true); } });
on('mvr', () => { const i = G.sel; if (i >= 0 && i < G.pieces.length - 1) { [G.pieces[i + 1], G.pieces[i]] = [G.pieces[i], G.pieces[i + 1]]; G.sel = i + 1; changed(true); } });
on('dup', () => { const i = G.sel; if (i >= 0 && G.pieces.length < MAXP) { G.pieces.splice(i + 1, 0, { ...G.pieces[i] }); G.sel = i + 1; changed(true); } });
on('del', () => { const i = G.sel; if (i < 0) return; const go = () => { G.pieces.splice(i, 1); G.sel = -1; changed(); }, n = PIECES[G.pieces[i].t].own ? ownList(G.pieces[i].x).length : 0; if (n) ask(`Take out this stretch and the ${n === 1 ? 'piece' : n + ' pieces'} you put on it?`, 'Take it out', 'Keep it', go); else go(); });
on('edmsg', () => { if (G.rep && G.rep.go !== undefined) { const pc = G.rep.go; if (pc >= 1 && pc <= G.pieces.length) select(pc - 1); else lookAt(pc); } });
// the same card of sections adds one, or puts a different kind where the picked one is (a player, 12/30: "be able to replace a piece rather than have to delete it and then put a new one in that position")
function openPal(swap) { G.swap = swap; const now = swap >= 0 ? G.pieces[swap].t : ''; $('palt').textContent = now ? `Replace ${PIECES[now].own ? 'your own stretch' : PIECES[now].name} with` : 'Add a section'; $('palgrid').innerHTML = ORDER.map(t => PIECES[t].own ? `<button class="sec paper wide" data-t="${t}"><i class="th" data-key="ow"></i><div><b>${PIECES[t].name}</b><br><span style="padding:0">${PIECES[t].blurb}</span></div></button>` : `<button class="sec paper" data-t="${t}"><i class="th" data-key="${pieceKey(newPiece(t))}"></i><b>${PIECES[t].name}</b><span>${PIECES[t].blurb}</span></button>`).join(''); if (now) { const b = document.querySelector(`#palgrid [data-t="${now}"]`); if (b) b.classList.add('now'); } $('pal').classList.add('on'); $('pal').firstElementChild.scrollTop = $('palgrid').scrollTop = 0;
  document.querySelectorAll('#palgrid .th[data-key]').forEach(el => { const w = el.clientWidth, h = el.clientHeight, t = THUMBS[el.dataset.key] || THUMBS.op10, k = w / 96, th = t[1] * k; if (PICS[el.dataset.key]) { el.style.cssText += thumb(el.dataset.key, w, h); return; } el.style.backgroundSize = w + 'px auto'; el.style.backgroundPosition = `0 ${-(t[0] * k + Math.max(0, (th - h) / 2)).toFixed(1)}px`; }); }
$('palgrid').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('pal').classList.remove('on'); if (G.swap >= 0) swapPiece(G.swap, b.dataset.t); else addPiece(b.dataset.t); });
function swapPiece(i, t) { const was = G.pieces[i]; G.swap = -1; if (!was || was.t === t) return; const go = () => { G.pieces[i] = newPiece(t); G.sel = i; changed(true); if (PIECES[t].own) ownOpen(i); }, n = PIECES[was.t].own ? ownList(was.x).length : 0; if (n) ask(`Replace this stretch and the ${n === 1 ? 'piece' : n + ' pieces'} you put on it?`, 'Replace it', 'Keep it', go); else go(); }
on('badd', () => openPal(-1)); on('swap', () => { if (G.sel >= 0) openPal(G.sel); });
on('palx', () => $('pal').classList.remove('on'));
on('btest', () => { saveRun(); G.from = 'ed'; startRace([0, 1, 2, 3, 4, 5, 6, 7].map(mi => ({ mi, name: MARBLES[mi].name, human: false })), true); });
on('brace', () => { saveRun(true); G.from = 'ed'; setupSheet(); $('setup').classList.add('on'); });
on('edmore', () => { $('mvid').style.display = canRecord() ? '' : 'none'; recWarm(); const r = runs().find(q => q.id === G.id); $('mshelf').textContent = r && r.s ? 'Take it off everyone\u2019s shelf' : 'Let everyone race it'; $('more').classList.add('on'); });
on('mshelf', () => { saveRun(true); $('more').classList.remove('on'); const r = runs().find(q => q.id === G.id); if (r) shelve(r.id, !r.s); });
on('bwho', () => cloud.signedIn() ? switchWho() : window.__arGate && window.__arGate('')); on('mx', () => $('more').classList.remove('on'));
on('mrand', () => { $('more').classList.remove('on'); ask('Swap this board for a surprise one?', 'Yes, surprise me', 'Keep mine', () => { G.pieces = randomRun(); G.sel = -1; changed(); }); });
on('mclear', () => { $('more').classList.remove('on'); ask('Take every section out and start over?', 'Start over', 'Keep it', () => { G.pieces = []; G.sel = -1; changed(); }); });
on('mdel', () => { $('more').classList.remove('on'); saveRun(); const end = () => { G.id = null; G.mode = 'x'; home(); }; if (runs().some(r => r.id === G.id)) askDel(G.id, end); else ask(`Delete "${G.name}" for good?`, 'Delete it', 'Keep it', end); });
on('mshare', () => { $('more').classList.remove('on'); sendRun(G.name, pack(G.pieces)); });
async function sendRun(name, p) { const url = location.origin + location.pathname + '?run=' + p + '&name=' + encodeURIComponent(name); track('board_send');
  try { if (navigator.share) await navigator.share({ title: "The Marble Maze", text: `Race on my marble board, "${name}"`, url }); else { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in a text or an email.'); } } catch (e) { if (e && e.name !== 'AbortError') { ask('', 'Done', '', () => {}); $('askt').innerHTML = 'Copy this link and send it:<input class="name paper" id="asklink" readonly style="width:100%;margin-top:12px">'; $('asklink').value = url; $('asklink').focus(); $('asklink').select(); } } }
$('players').addEventListener('click', e => { const x = e.target.closest('button[data-px]'); if (x) { G.players.splice(+x.dataset.px, 1); G.active = 0; setupSheet(); return; } const r = e.target.closest('.prow'); if (r && +r.dataset.p !== G.active && e.target.tagName !== 'INPUT') { G.active = +r.dataset.p; setupSheet(); } });
$('players').addEventListener('focusin', e => { const i = e.target.dataset.pn; if (i !== undefined && +i !== G.active) { G.active = +i; document.querySelectorAll('.prow').forEach((r, k) => r.classList.toggle('on', k === G.active)); } });
$('players').addEventListener('input', e => { const i = e.target.dataset.pn; if (i !== undefined) { G.players[+i].name = e.target.value.slice(0, 14); store.set('players', G.players); } });
on('padd', () => { const free = MARBLES.findIndex((d, i) => !G.players.some(p => p.mi === i)); G.players.push({ name: 'Friend ' + G.players.length, mi: Math.max(0, free) }); G.active = G.players.length - 1; setupSheet(); });
on('cminus', () => { G.comp--; setupSheet(); }); on('cplus', () => { G.comp++; setupSheet(); });
on('sgo', () => { G.players.forEach((p, i) => { if (!p.name.trim()) p.name = 'Player ' + (i + 1); }); startRace(field(), false); });
on('sx', () => { $('setup').classList.remove('on'); if (G.mode !== 'res' && G.from === 'home') { G.homeT = null; home(); } });
const raceGo = () => { const r = G.race; if (!r || r.go) return; r.go = true; $('hgo').style.display = 'none'; }; on('hgo', raceGo);
on('hcam', () => { const r = G.race; if (!r) return; do { r.cam = (r.cam + 1) % 4; } while (r.cam === 1 && r.me < 0); if (!r.test) store.set('cam', r.cam); $('hcam').textContent = CAMB[r.cam]; feed(CAMS[r.cam]); });
on('hquit', () => { const r = G.race; if (!r) return; if (r.test) leave(); else ask('Leave this race?', 'Leave', 'Keep watching', leave); });
// ---------------------------------------------------------------- the idea box and the "make it an app" card (12/30, Nate: "several places throughout that say we're looking for feedback and suggestions…
// type it up here and the game maker will consider your request"; "somewhere obvious… how to make this web page an app on your phone. No download or login necessary")
// An idea goes to the Google Form "Marble Maze Ideas" in Nate's Drive (one paragraph question); its answers are read there. Anything with data-idea opens the box, anything with data-app the card.
const IDEA_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSeJ0KN-cOE5ebacAjlYVW8Cw64ybBXOJCZCn6Pxs7RV1uF8xA/formResponse', IDEA_FIELD = 'entry.1699316236';
const closeSheets = () => document.querySelectorAll('.sheet.on').forEach(s => { if (s.id === 'setup') return; s.classList.remove('on'); });
function ideaOpen(where) { closeSheets(); G.ideaFrom = where || 'front'; $('ideamsg').textContent = ''; $('ideago').disabled = false; $('ideasheet').classList.add('on'); if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => $('ideatext').focus(), 80); }
async function ideaSend() {
  const text = $('ideatext').value.trim(), who = $('ideawho').value.trim().replace(/\s+/g, ' ').slice(0, 20), msg = $('ideamsg'); if (text.length < 4) { msg.textContent = 'Type your idea first.'; return; }
  const day = new Date().toISOString().slice(0, 10), n = store.get('ideas', {}); if (n.d === day && n.n >= 8) { msg.textContent = 'That\u2019s a lot of ideas for one day! Send more tomorrow.'; return; }
  $('ideago').disabled = true; msg.textContent = 'Sending\u2026';
  const note = `[${who || 'no name'} | ${G.ideaFrom} | version ${BUILD.replace('ar-v', '')} | ${cloud.signedIn() ? 'has a code' : 'guest'} | ${matchMedia('(pointer: coarse)').matches ? 'phone or tablet' : 'computer'}]`;
  try { await fetch(IDEA_URL, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [IDEA_FIELD]: text.slice(0, 800) + '\n\n' + note }) }); store.set('ideas', { d: day, n: (n.d === day ? n.n : 0) + 1 }); track('idea_sent', { where: G.ideaFrom }); $('ideatext').value = ''; msg.textContent = 'Got it, thank you! The game maker reads every one. Send another any time.'; }
  catch (e) { msg.textContent = 'Couldn\u2019t send it. Are you online? Your words are still here.'; } $('ideago').disabled = false;
}
const APPS = { ios: ['On an iPhone or iPad', ['Open this page in Safari.', 'Tap the Share button, the square with an arrow pointing up. On newer iPhones it is inside the three-dot menu.', 'Scroll down and tap Add to Home Screen.', 'Tap Add. Then look for the Marble Maze icon and open the game from there.']],
  android: ['On an Android phone', ['Open this page in Chrome.', 'Tap the three dots at the top right.', 'Tap Add to Home screen, or Install app.', 'Tap Install. Then open Marble Maze from its own icon.']],
  pc: ['On a computer', ['Open this page in Chrome or Edge.', 'Click the install icon at the right end of the address bar, or open the browser\u2019s menu and look for Install.', 'Click Install. Marble Maze opens in its own window.'], 'In Safari on a Mac, it is File, then Add to Dock.'] };
let installEv = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; });
function appOpen(where) { closeSheets(); const ua = navigator.userAgent, ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), me = ios ? 'ios' : /Android/.test(ua) ? 'android' : 'pc', inapp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|TikTok|Messenger/i.test(ua);
  const list = k => `<h3>${APPS[k][0]}</h3><ol>${APPS[k][1].map(s => `<li>${s}</li>`).join('')}</ol>${APPS[k][2] ? `<p class="small">${APPS[k][2]}</p>` : ''}`; $('appin').hidden = !inapp; $('appgo').hidden = !installEv;
  $('appsteps').innerHTML = list(me) + '<details><summary>Steps for other phones and computers</summary>' + ['ios', 'android', 'pc'].filter(k => k !== me).map(list).join('') + '</details>'; $('appsheet').classList.add('on'); track('app_how', { where: where || 'front', device: me }); }
try { if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) document.documentElement.classList.add('asapp'); } catch (e) {}
window.addEventListener('appinstalled', () => { track('app_installed'); document.documentElement.classList.add('asapp'); });
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-idea],[data-app]'); if (!t) return; if (t.dataset.idea !== undefined) ideaOpen(t.dataset.idea); else appOpen(t.dataset.app); });
on('bapp', () => appOpen('front')); on('appx', () => $('appsheet').classList.remove('on')); on('ideax', () => $('ideasheet').classList.remove('on')); on('ideago', () => ideaSend());
on('appgo', async () => { if (!installEv) return; try { installEv.prompt(); await installEv.userChoice; } catch (e) {} installEv = null; $('appgo').hidden = true; });
on('rvid', () => vidOfRace()); on('vidx', () => vidEnd(true)); on('vclose', () => vidClose()); on('vshare', () => vidShare()); on('vsave', () => vidSave()); on('mvid', () => { $('more').classList.remove('on'); vidOfBoard(); });
on('ragain', () => { const f = G.race.f.map(p => p.cu && mineRec(p.cu) ? { cu: p.cu, name: p.name, human: p.human } : { mi: p.mi || 0, name: p.name, human: p.human }); startRace(f, false); });
$('rlist').addEventListener('scroll', e => { const L = e.currentTarget; L.classList.toggle('more', L.scrollTop + L.clientHeight < L.scrollHeight - 6); }, { passive: true });
on('rmarb', () => { setupSheet(); $('setup').classList.add('on'); });
on('redit', () => { if (!G.id) { G.id = cloud.newId('r'); G.name = G.name.slice(0, 21) + ' (mine)'; G.sid = null; G.fresh = true; } camera.up.set(0, 1, 0); editor(); });
$('mgrid').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const act = G.players[G.active], d = b.dataset;
  if (d.paint) { PB.back = G.mode; paintOpen(null, 'setup'); return; }
  if (d.cu) { if (act.cu === d.cu) return; const other = G.players.find(p => p !== act && p.cu === d.cu); if (other) { delete other.cu; other.mi = act.cu ? MARBLES.findIndex((x, i) => !G.players.some(p => p.mi === i)) : act.mi; } act.cu = d.cu; delete act.mi; setupSheet(); return; }
  const mi_ = +d.m, other = G.players.find(p => p !== act && !p.cu && p.mi === mi_); if (other) { if (act.cu) { other.mi = MARBLES.findIndex((x, i) => i !== mi_ && !G.players.some(p => !p.cu && p.mi === i)); } else other.mi = act.mi; } delete act.cu; act.mi = mi_; setupSheet(); });
// the workbench
$('owtray').addEventListener('pointerdown', e => { const b = e.target.closest('.tile'); if (!b || OW.tray) return; try { b.setPointerCapture(e.pointerId); } catch (err) {} OW.tray = { el: b, id: e.pointerId, k: b.dataset.k, x: e.clientX, y: e.clientY, i: -1 }; });
$('owtray').addEventListener('pointermove', e => { const t = OW.tray; if (!t || t.id !== e.pointerId) return; const q = boardPt(e.clientX, e.clientY), W = owW(), r = $('owpanel').getBoundingClientRect(), off = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  if (t.i < 0) { if (!off || Math.hypot(e.clientX - t.x, e.clientY - t.y) < 14 || !q || !W) return; t.i = ownAdd(t.k, { x: q.x, y: q.y - W.sec.y0 }); if (t.i < 0) { OW.tray = null; return; } G.pieces[OW.i].x = ownText(OW.list); rebuild(false); ownSel(); return; } // carried off the tray and onto the board
  if (!q || !W) return; const it = OW.list[t.i]; it.x = q.x; it.y = q.y - W.sec.y0; ownClamp(it, OW.len); ownMove(t.i); });
const trayUp = e => { const t = OW.tray; if (!t || t.id !== e.pointerId) return; OW.tray = null; if (t.i < 0) { if (e.type === 'pointercancel') return; if (ownAdd(t.k) < 0) return; } else ownSettle(t.i); ownCommit(); ownSel(); };
$('owtray').addEventListener('pointerup', trayUp); $('owtray').addEventListener('pointercancel', trayUp);
on('owback', ownDone); on('owroll', ownRoll); on('owl', () => ownTurn(-1)); on('owr', () => ownTurn(1)); on('owfh', () => ownFlipSel(0)); on('owfv', () => ownFlipSel(1));
on('owmsg', () => {});
on('owdel', () => { if (OW.sel < 0) return; OW.list.splice(OW.sel, 1); OW.sel = -1; ownCommit(); ownSel(); });
on('owdup', () => { const it = OW.list[OW.sel]; if (!it) return; if (OW.list.length >= OWN_MAX) { toast(`${OWN_MAX} pieces is all one stretch will hold.`); return; } const n = ownClamp({ ...it, x: it.x + (it.x > 8 ? -3 : 3), y: it.y + 3, v: (it.v + 1) % 3 }, OW.len); OW.list.push(n); OW.sel = OW.list.length - 1; ownSettle(OW.sel); ownCommit(); ownSel(); });
$('owcols').addEventListener('click', e => { const b = e.target.closest('button[data-c]'), it = OW.list[OW.sel]; if (!b || !it) return; it.c = +b.dataset.c; ownCommit(); ownSel(); });
on('owclear', () => { if (!OW.list.length) return; ask('Take every piece off this stretch?', 'Clear it', 'Keep them', () => { OW.list = []; OW.sel = -1; ownCommit(); ownSel(); }); });
// the paint bench
$('pots').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.any) { $('mixgrid').innerHTML = CHIPS.flat().map(h => `<button data-h="${h}" class="${h === paintNow() ? 'on' : ''}" style="background:${h}" aria-label="${h}"></button>`).join(''); $('mixin').value = paintNow(); $('mix').classList.add('on'); return; } if (d.h) PB.hex = d.h; else { PB.col = +d.c; PB.hex = null; } paintUI(); });
$('mixgrid').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mixUse(b.dataset.h); $('mix').classList.remove('on'); }); on('mixx', () => $('mix').classList.remove('on'));
$('mixin').addEventListener('change', e => { mixUse(e.target.value); $('mix').classList.remove('on'); });
$('pbtools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.t) PB.tool = d.t; else if (d.s) PB.size = +d.s; else if (d.coat) { pSnap(); pCoat(paintNow()); } else if (d.bin) { const rec = mineRec(PB.id); ask(`Throw ${rec ? rec.name : 'this marble'} away for good?`, 'Throw it away', 'Keep it', () => { MINE = MINE.filter(r => r.id !== PB.id); store.set('mine', MINE); cloud.goneMarble(PB.id); paintClose(null); }); return; } paintUI(); });
on('pbundo', () => { const u = PB.undo.pop(); if (u) { PB.img.data.set(u); pFlush(); } $('pbundo').disabled = !PB.undo.length; });
on('pbkeep', paintKeep); on('pbback', () => { if (PB.undo.length) ask('Leave without keeping this marble?', 'Leave', 'Stay', () => paintClose(null)); else paintClose(null); });
on('rhome', () => { G.race = null; G.homeT = null; camera.up.set(0, 1, 0); home(); });
on('bhow', () => $('how').classList.add('on')); on('howx', () => $('how').classList.remove('on'));
document.querySelectorAll('.bsnd').forEach(b => b.addEventListener('click', () => { SFX.on = !SFX.on; store.set('snd', SFX.on); if (SFX.master) SFX.master.gain.value = SFX.on ? 1 : 0; sndLabels(); }));
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s && s.id !== 'ask' && s.id !== 'setup') s.classList.remove('on'); }));
function goBack() { if (VID.on) { vidEnd(true); return true; } const open = document.querySelector('.sheet.on'); if (open) { if (open.id === 'setup') $('sx').click(); else open.classList.remove('on'); return true; } if (G.mode === 'race') $('hquit').click(); else if (G.mode === 'ed') $('edback').click(); else if (G.mode === 'own') ownDone(); else if (G.mode === 'paint') $('pbback').click(); else if (G.mode === 'res') $('rhome').click(); else return false; return true; }
window.addEventListener('popstate', () => { if (goBack()) { try { history.pushState({ ar: 1 }, '', location.pathname); } catch (e) {} } else { try { history.back(); } catch (e) {} } }); // on the front screen with nothing open, Back leaves as it should
window.addEventListener('keydown', e => { if (e.key === 'Escape') { goBack(); return; } if (G.mode === 'race' && (e.key === ' ' || e.key === 'Enter') && !document.querySelector('.sheet.on') && !$('ask').classList.contains('on') && G.race && !G.race.go) { e.preventDefault(); raceGo(); return; }
  if (G.mode === 'own' && OW.sel >= 0 && !document.querySelector('.sheet.on') && !(e.target && e.target.tagName === 'INPUT')) { const it = OW.list[OW.sel], st = e.shiftKey ? 1 : .25, mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key]; // a keyboard works the workbench too
    if (mv) { e.preventDefault(); const ox = it.x, oy = it.y; it.x += mv[0]; it.y += mv[1]; ownClamp(it, OW.len); ownKeepIn(it); if (ownClash(it, OW.sel)) { it.x = ox; it.y = oy; } ownMove(OW.sel); clearTimeout(OW.tt); OW.tt = setTimeout(() => { if (G.mode === 'own') ownCommit(); }, 350); }
    else if (e.key === 'q' || e.key === 'Q' || e.key === ',') ownTurn(-1); else if (e.key === 'e' || e.key === 'E' || e.key === '.') ownTurn(1); else if (e.key === 'f' || e.key === 'F') ownFlipSel(0); else if (e.key === 'v' || e.key === 'V') ownFlipSel(1); else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); $('owdel').click(); } } });


// ---------------------------------------------------------------- start
setPlace(); resize();
const qs = new URLSearchParams(location.search), shared = qs.get('run') ? unpack(qs.get('run')) : null;
home();
if (shared && shared.length) { history.replaceState(null, '', location.pathname); newRun(shared, (qs.get('name') || 'A board someone sent').slice(0, 28)); toast('Here is the board you were sent. Test it or race on it.', 3600); }
$('load').style.display = 'none';
try { history.replaceState({ ar: 0 }, '', location.pathname); history.pushState({ ar: 1 }, '', location.pathname); } catch (e) {} // one step of history of our own, so Back goes back a screen; the address never keeps a sent board's text
MINE.forEach(r => cuMat(r.id));

// ---------------------------------------------------------------- who is playing (the code and name screen is in index.html)
let homeT = 0;
cloud.C.changed = () => { MINE = store.get('mine', []); MINE.forEach(r => cuMat(r.id)); if (G.mode === 'ed') savedLine(); clearTimeout(homeT); homeT = setTimeout(() => {
  if (G.mode === 'home' && !document.querySelector('.sheet.on')) { homeLists(); drawPlans(); }
  if (G.mode === 'ed' && G.id && !G.fresh && !document.querySelector('.sheet.on')) { const r = runs().find(q => q.id === G.id); if (r && !store.get('dirty', {})[r.id] && (r.p !== pack(G.pieces) || r.name !== G.name)) { G.pieces = unpack(r.p); G.name = r.name; G.sel = -1; editor(); toast('This board was changed on your other device. Here is the newest one.', 3600); } } }, 0); };
cloud.C.swapped = (a, b) => { if (G.id === a) { G.id = b; const r = G.name.slice(0, 24) + ' (2)'; G.name = r; if (G.mode === 'ed') $('edname').value = r; } toast('That board was changed on another device too, so both are kept. Yours has a (2) after its name.', 5000); };
cloud.C.full = () => toast('That is all the boards one person can keep. Delete one to make room.', 4000);
cloud.C.locked = () => { document.documentElement.classList.add('guest'); if (G.mode === 'home') homeLists(); window.__arGate && window.__arGate('The code has changed. Type the new one.'); };
async function switchWho() { const go = () => { cloud.signOut(); location.reload(); }; await cloud.sync(); const n = cloud.waiting();
  ask(n ? `${n === 1 ? 'Something' : 'Some things'} you made here ${n === 1 ? 'has' : 'have'} not been saved online yet, and will be lost. Switch anyway?` : `Stop playing as ${cloud.who()} on this device? Your boards are kept. Type the same name to get them back.`, n ? 'Switch and lose them' : 'Switch', 'Stay', go); }
export function seated() { G.players = store.get('players', null); if (G.players && G.players[0]) { G.players[0].name = cloud.who(); store.set('players', G.players); } if (G.mode === 'home') { homeLists(); drawPlans(); } } // called when the name has been typed; a board that was sent is already open behind the screen
if (cloud.signedIn()) cloud.sync();
setInterval(() => { if (G.mode === 'home' && document.visibilityState === 'visible' && cloud.signedIn()) cloud.sync(); }, 45000);
window.__ar = { VID, vidOfRace, vidOfBoard, vidEnd, frame, cloud, runs, shelf, get MINE() { return MINE; }, SFX, ownOpen, paintOpen, OW, PB, micon, boardPt, pDab, pLay, open: (p, name) => newRun(unpack(p), name || 'Test board'), G, ed, tick, frame, renderer, scene, camera, startRace, editor, home, select, addPiece, meshes, MARBLES, get world() { return world; }, field, results, setQuality, boardG, POST, shot(l) { shadowBox(l.x, l.y, l.z, 70); placeBlobs(); POST.focus = camera.position.distanceTo(l) * .95; POST.blur = 1; POST.draw(); } };
requestAnimationFrame(frame);
