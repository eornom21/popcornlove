/* ====================================================================
   The playful layer (v14): snow over the whole app, the cottage in the
   header that wakes up when you tap it, a joke on the countdown, the two
   peekers, snowball fights, the family tree and the naughty-or-nice scanner.
   Words and lists are in data.js; pictures are in img/fun/ (see CLAUDE.md).
   ==================================================================== */
var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function buzz(p) { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) {} }   /* a phone nobody has touched yet cannot buzz, and asking only fills the log */
function isOn(id) { var e = $(id); return !!e && /(^| )on( |$)/.test(e.className); }
function overlayUp() { return !!GAME || sheetOpen() || isOn('deck') || isOn('draw') || isOn('fh') || isOn('viewer') || !!$('splat') || welOpen(); }
/* a shared entry that is play, not lists: it waits for the next regular sync instead of asking for one now */
function putSlow(k, v) { putLocal(k, v); }

/* ---------- sounds, made on the spot (no files) ---------- */
var SND = { on: get('snd', 1), ctx: null, out: null, hum: null };
function ac() {
  if (!SND.on) return null;
  try {
    if (!SND.ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; SND.ctx = new C(); SND.out = SND.ctx.createGain(); SND.out.gain.value = 0.55; SND.out.connect(SND.ctx.destination); }
    if (SND.ctx.state !== 'running') {
      var act = navigator.userActivation ? navigator.userActivation.isActive : true;
      if (!act) return null;            /* not inside a tap: stay quiet rather than queue it up */
      SND.ctx.resume();
    }
    return SND.ctx;
  } catch (e) { return null; }
}
function tone(f, d, o) {
  var c = ac(); if (!c) return; o = o || {};
  try {
    var t = c.currentTime + (o.t || 0), os = c.createOscillator(), g = c.createGain();
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.2, t + (o.a || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    os.connect(g); g.connect(SND.out); os.start(t); os.stop(t + d + 0.05);
  } catch (e) {}
}
function hiss(d, o) {
  var c = ac(); if (!c) return; o = o || {};
  try {
    var t = c.currentTime + (o.t || 0), n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), ch = b.getChannelData(0), i;
    for (i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b;
    f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + d); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.2, t + (o.a || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(SND.out); s.start(t); s.stop(t + d + 0.05);
  } catch (e) {}
}
var SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
var sfx = {
  bell: function (f, t, v) { v = v || 0.16; tone(f, 1.1, { t: t, v: v }); tone(f * 2.76, 0.5, { t: t, v: v * 0.35 }); tone(f * 5.4, 0.25, { t: t, v: v * 0.15 }); },
  chime: function (i) { sfx.bell(SCALE[(i || 0) % SCALE.length], 0); },
  jingle: function () { for (var i = 0; i < 4; i++) { hiss(0.09, { t: i * 0.11, f: 7200 + i * 300, q: 6, v: 0.16 }); tone(2637 + (i % 2) * 180, 0.12, { t: i * 0.11, v: 0.05 }); tone(3951, 0.1, { t: i * 0.11, v: 0.035 }); } },
  boing: function () { tone(180, 0.38, { f2: 620, v: 0.22, type: 'triangle' }); tone(620, 0.25, { t: 0.2, f2: 260, v: 0.12, type: 'triangle' }); },
  pop: function () { tone(420, 0.09, { f2: 980, v: 0.2 }); },
  click: function () { hiss(0.03, { f: 2200, q: 2, v: 0.18 }); tone(140, 0.05, { v: 0.12 }); },
  whoosh: function () { hiss(0.42, { f: 500, f2: 2600, q: 1.2, v: 0.28, a: 0.12 }); },
  splat: function () { hiss(0.28, { type: 'lowpass', f: 1800, f2: 300, v: 0.5 }); tone(130, 0.2, { f2: 48, v: 0.4 }); hiss(0.5, { t: 0.05, f: 5200, q: 0.7, v: 0.06 }); },
  puff: function () { hiss(0.34, { type: 'lowpass', f: 700, f2: 240, v: 0.26, a: 0.05 }); },
  twinkle: function () { [1568, 1976, 2349, 3136].forEach(function (f, i) { tone(f, 0.32, { t: i * 0.07, v: 0.07 }); }); },
  tink: function () { tone(1760, 0.08, { v: 0.1 }); tone(2640, 0.3, { t: 0.09, v: 0.1 }); },
  down: function () { tone(660, 0.16, { f2: 330, v: 0.12 }); },
  rim: function () { tone(190, 0.09, { v: 0.3, type: 'triangle' }); tone(150, 0.1, { t: 0.14, v: 0.3, type: 'triangle' }); hiss(0.3, { t: 0.3, f: 6500, q: 0.8, v: 0.14 }); },
  ding: function () { sfx.bell(1318.5, 0, 0.2); sfx.bell(1760, 0.12, 0.16); },
  yay: function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 0.3, { t: i * 0.1, v: 0.13, type: 'triangle' }); }); },
  wah: function () { tone(311, 0.34, { f2: 277, v: 0.13, type: 'sawtooth' }); tone(262, 0.5, { t: 0.36, f2: 196, v: 0.13, type: 'sawtooth' }); },
  wind: function () { hiss(3.4, { f: 320, f2: 900, q: 0.6, v: 0.3, a: 1.1 }); hiss(2.8, { t: 0.5, f: 1400, f2: 500, q: 1.5, v: 0.1, a: 0.9 }); },
  print: function () { for (var i = 0; i < 9; i++) hiss(0.03, { t: i * 0.085, f: 3000, q: 3, v: 0.12 }); },
  thud: function () { tone(110, 0.16, { f2: 55, v: 0.4 }); hiss(0.06, { type: 'lowpass', f: 900, v: 0.2 }); },
  sleigh: function () { for (var i = 0; i < 14; i++) { hiss(0.08, { t: i * 0.24, f: 7600, q: 7, v: 0.1 }); tone(3136 + (i % 3) * 210, 0.1, { t: i * 0.24, v: 0.03 }); } }
};
function humStart() {
  var c = ac(); if (!c) return; humStop();
  try {
    var o = c.createOscillator(), o2 = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(210, t + 3);
    o2.frequency.setValueAtTime(140, t); o2.frequency.exponentialRampToValueAtTime(560, t + 3);
    l.frequency.value = 9; lg.gain.value = 0.03; l.connect(lg); lg.connect(g.gain);
    f.type = 'lowpass'; f.frequency.value = 1400; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.15);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(SND.out); o.start(); o2.start(); l.start();
    SND.hum = { n: [o, o2, l], g: g };
  } catch (e) {}
}
function humStop() {
  var h = SND.hum, c = SND.ctx; SND.hum = null; if (!h || !c) return;
  try { h.g.gain.cancelScheduledValues(c.currentTime); h.g.gain.setValueAtTime(0.05, c.currentTime); h.g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.12); h.n.forEach(function (n) { n.stop(c.currentTime + 0.16); }); } catch (e) {}
}

/* ====================================================================
   One see-through canvas over everything: the snow, the drift on the
   tab bar, and every sparkle, puff and flake the other toys throw.
   ==================================================================== */
var FX = { cv: null, x: null, w: 0, h: 0, r: 1, raf: 0, last: 0, on: get('snow', 0) ? 1 : 0, flakes: [], parts: [], pile: null, bw: 6, navY: 0, bliz: 0, wind: 0, gust: 0, spr: null, n: 0, fill: true };
var PILE_MAX = 20;
function fxInit() {
  var c = document.createElement('canvas'); c.id = 'fx'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
  FX.cv = c; FX.x = c.getContext('2d');
  var s = document.createElement('canvas'); s.width = s.height = 32;
  /* white in the middle, paling to a soft blue at the edge with no rim: a ring reads as a bubble, a grey shadow as a speck */
  var g = s.getContext('2d'), gr = g.createRadialGradient(15, 14.5, 0, 16, 16, 13.5);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(246,250,255,1)'); gr.addColorStop(0.68, 'rgba(188,212,244,.96)'); gr.addColorStop(0.86, 'rgba(160,192,236,.5)'); gr.addColorStop(1, 'rgba(160,192,236,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); FX.spr = s;
  /* smoke and soft glows use a plain white one */
  var s2 = document.createElement('canvas'); s2.width = s2.height = 32; var g2 = s2.getContext('2d'), gr2 = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr2.addColorStop(0, 'rgba(255,255,255,1)'); gr2.addColorStop(0.45, 'rgba(255,255,255,.8)'); gr2.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr2; g2.fillRect(0, 0, 32, 32); FX.soft = s2;
  fxSize(); window.addEventListener('resize', fxSize);
  [300, 1200, 3000].forEach(function (ms) { setTimeout(fxWhere, ms); });
  window.addEventListener('pageshow', fxWhere); document.addEventListener('visibilitychange', function () { if (!document.hidden) fxWhere(); });
  try { new ResizeObserver(function () { fxWhere(); }).observe(document.querySelector('nav.tabs'), { box: 'border-box' }); } catch (e) {}   /* border-box: the home bar's space is padding */
}
function fxSize() {
  var c = FX.cv; if (!c) return;
  FX.r = Math.min(1.5, window.devicePixelRatio || 1); FX.w = window.innerWidth; FX.h = window.innerHeight;   /* soft dots do not need a full-resolution canvas: 1.5 is 44% fewer pixels to fill each frame than 2 */
  c.width = Math.round(FX.w * FX.r); c.height = Math.round(FX.h * FX.r);
  fxWhere();
  var bins = Math.ceil(FX.w / FX.bw) + 2, old = FX.pile; FX.pile = new Float32Array(bins);
  if (old) for (var i = 0; i < Math.min(bins, old.length); i++) FX.pile[i] = old[i];
  if (typeof scFit === 'function') scFit();
}
/* Where the top of the tab bar is. Measured again and again, never once: an iPhone can report no space for its home
   bar when the app opens and add it a moment later with no resize, which left the snow settling in a line across
   the middle of the tab bar (v31, Nate's phone). Also right if the snow canvas is ever shown at another size than
   it is drawn at. */
function fxWhere() {
  var n = document.querySelector('nav.tabs'), c = FX.cv; if (!n || !c) return;
  if (FX.w && (Math.abs(window.innerWidth - FX.w) > 1 || Math.abs(window.innerHeight - FX.h) > 1)) { fxSize(); return; }
  var nr = n.getBoundingClientRect(), cr = c.getBoundingClientRect(), nh = Math.round(nr.height) || 64;
  FX.navY = cr.height > 1 ? (nr.top - cr.top) * FX.h / cr.height : FX.h - nh;
  if (FX.navh !== nh) { FX.navh = nh; document.documentElement.style.setProperty('--navh', nh + 'px'); }
}
function flake(fresh) {
  var z = Math.random(), big = z > 0.92;   /* z: 0 far away, 1 close */
  return { x: rnd(-20, FX.w + 20), y: fresh ? rnd(-FX.h * 0.2, -8) : rnd(-10, FX.navY), z: z, s: big ? rnd(8, 13) : 1.8 + z * 3.6, vy: big ? rnd(1.5, 2.2) : 0.45 + z * 1.1, a: big ? rnd(0.22, 0.42) : 0.4 + z * 0.55, ph: rnd(0, 6.28), sw: rnd(0.2, 0.85), fq: rnd(0.6, 1.5) };
}
function snowWant() { var n = Math.max(55, Math.min(170, Math.round(FX.w * FX.h / 5200))); return Date.now() < FX.bliz ? n * 3 : n; }
function pileAt(px) { var p = FX.pile, i = px / FX.bw; if (i < 0 || i >= p.length - 1) return 0; var a = Math.floor(i); return p[a] + (p[a + 1] - p[a]) * (i - a); }
function pileAdd(px, amt) {
  var p = FX.pile, i = Math.round(px / FX.bw), k, j;
  for (k = -2; k <= 2; k++) { j = i + k; if (j >= 0 && j < p.length) p[j] = Math.min(PILE_MAX, p[j] + amt * (k === 0 ? 1 : Math.abs(k) === 1 ? 0.6 : 0.25)); }
}
function pileDraw(x) {
  var p = FX.pile, n = p.length, i, any = false; for (i = 0; i < n; i++) if (p[i] > 0.35) { any = true; break; }
  if (!any) return false;
  var y0 = FX.navY + 1.5, bw = FX.bw;
  x.globalAlpha = 1; x.beginPath(); x.moveTo(-6, y0); x.lineTo(-6, y0 - p[0]);
  for (i = 1; i < n; i++) x.quadraticCurveTo((i - 1) * bw, y0 - p[i - 1], (i - 0.5) * bw, y0 - (p[i - 1] + p[i]) / 2);
  x.lineTo(FX.w + 6, y0 - p[n - 1]); x.lineTo(FX.w + 6, y0); x.closePath();
  var g = x.createLinearGradient(0, y0 - PILE_MAX, 0, y0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dfeaf6');
  x.fillStyle = g; x.shadowColor = 'rgba(24,52,92,.3)'; x.shadowBlur = 6; x.shadowOffsetY = -1; x.fill();
  x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
  x.strokeStyle = 'rgba(150,182,220,.55)'; x.lineWidth = 1; x.stroke();
  return true;
}
function fxKick() { if (FX.raf || document.hidden || !FX.cv) return; FX.cv.style.display = 'block'; FX.last = 0; FX.raf = requestAnimationFrame(fxFrame); }
function part(o) { o.max = o.life; FX.parts.push(o); fxKick(); }
/* kinds of particle: 0 a glint, 1 a snowflake, 2 a puff of smoke, 3 a lump of snow */
function fxFrame(t) {
  FX.raf = 0;
  if (!FX.parts.length && FX.last && t - FX.last < 30) { FX.raf = requestAnimationFrame(fxFrame); return; }   /* snow alone: about 30 frames a second is plenty */
  var dt = FX.last ? Math.min(3, (t - FX.last) / 16.67) : 1; FX.last = t; FX.n++;
  if (FX.n % 20 === 0) fxWhere();
  var gone = FX.on ? 1 : Math.max(0, 1 - (t - (FX.off || 0)) / 1400);   /* switched off: what is in the air fades away */
  if (!FX.on && gone <= 0 && FX.flakes.length) FX.flakes.length = 0;
  var x = FX.x, quiet = overlayUp(), bl = Date.now() < FX.bliz, i, f, p, busy = false;
  x.setTransform(FX.r, 0, 0, FX.r, 0, 0); x.clearRect(0, 0, FX.w, FX.h);
  FX.wind += ((bl ? FX.gust : 0) - FX.wind) * 0.03 * dt;
  if (!quiet) {
    var want = FX.on ? snowWant() : 0;
    if (FX.on) { var add = 0, lim = FX.fill ? 999 : bl ? 8 : 2; while (FX.flakes.length < want && add++ < lim) FX.flakes.push(flake(!FX.fill)); FX.fill = false; }
    for (i = FX.flakes.length - 1; i >= 0; i--) {
      f = FX.flakes[i]; f.ph += 0.02 * f.fq * dt; f.y += f.vy * (bl ? 1.9 : 1) * dt; f.x += (Math.sin(f.ph) * f.sw + FX.wind * (0.35 + f.z)) * dt;
      if (f.x < -30) f.x += FX.w + 60; else if (f.x > FX.w + 30) f.x -= FX.w + 60;
      var top = FX.navY - pileAt(f.x), fade = 1;
      if (f.z < 0.55) fade = Math.max(0, Math.min(1, (top - f.y) / 26));   /* far flakes melt away just above the bar */
      if (f.y >= top - (f.z < 0.55 ? 0 : f.s * 0.3)) {
        if (f.z >= 0.55 && FX.on) pileAdd(f.x, bl ? 0.5 : 0.3);
        if (FX.flakes.length > want) { FX.flakes.splice(i, 1); continue; }
        FX.flakes[i] = flake(true); continue;
      }
      x.globalAlpha = f.a * fade * gone; x.drawImage(FX.spr, f.x - f.s, f.y - f.s, f.s * 2, f.s * 2);
    }
    if (FX.flakes.length) busy = true;
    if (!FX.on) for (i = 0; i < FX.pile.length; i++) FX.pile[i] *= Math.pow(0.93, dt);
    else if (FX.n % 8 === 0) { var pl = FX.pile, prev = pl[0]; for (i = 1; i < pl.length - 1; i++) { var cur = pl[i]; pl[i] = cur * 0.9 + (prev + pl[i + 1]) * 0.05; prev = cur; } }
    if (pileDraw(x)) {
      busy = true;
      if (FX.on && Math.random() < 0.03 * dt) { var sx = rnd(0, FX.w), sh = pileAt(sx); if (sh > 4) part({ k: 0, x: sx, y: FX.navY - sh * rnd(0.3, 0.9), vx: 0, vy: 0, life: 34, s: rnd(2.5, 4.5), c: '#8fc4f5' }); }
    }
    if (bl) { var vg = x.createRadialGradient(FX.w / 2, FX.h / 2, FX.h * 0.25, FX.w / 2, FX.h / 2, FX.h * 0.75); vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(255,255,255,' + (0.3 * Math.min(1, (FX.bliz - Date.now()) / 2500)).toFixed(3) + ')'); x.globalAlpha = 1; x.fillStyle = vg; x.fillRect(0, 0, FX.w, FX.h); busy = true; }
  }
  for (i = FX.parts.length - 1; i >= 0; i--) {
    p = FX.parts[i]; p.life -= dt; if (p.life <= 0) { FX.parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; if (p.vr) p.rot = (p.rot || 0) + p.vr * dt;
    var u = p.life / p.max, s;
    if (p.k === 0) {            /* glint: a little four-point star that swells and goes */
      s = p.s * Math.sin(Math.PI * Math.min(1, u * 1.15)); x.globalAlpha = Math.min(1, u * 2.4);
      x.fillStyle = p.c || '#f6c453';
      x.beginPath(); x.moveTo(p.x, p.y - s * 1.9); x.quadraticCurveTo(p.x, p.y, p.x + s * 1.9, p.y); x.quadraticCurveTo(p.x, p.y, p.x, p.y + s * 1.9); x.quadraticCurveTo(p.x, p.y, p.x - s * 1.9, p.y); x.quadraticCurveTo(p.x, p.y, p.x, p.y - s * 1.9); x.fill();
      x.globalAlpha *= 0.45; x.drawImage(FX.soft, p.x - s * 1.5, p.y - s * 1.5, s * 3, s * 3);
    } else if (p.k === 1) {     /* snowflake: six arms, turning as it falls */
      x.save(); x.translate(p.x, p.y); x.rotate(p.rot || 0); x.globalAlpha = Math.min(1, u * 2.2); x.lineCap = 'round'; x.beginPath();
      for (var a = 0; a < 6; a++) { var ca = Math.cos(a * Math.PI / 3), sa = Math.sin(a * Math.PI / 3); x.moveTo(0, 0); x.lineTo(ca * p.s, sa * p.s); var bx = ca * p.s * 0.62, by = sa * p.s * 0.62, ca2 = Math.cos(a * Math.PI / 3 + 0.9), sa2 = Math.sin(a * Math.PI / 3 + 0.9), ca3 = Math.cos(a * Math.PI / 3 - 0.9), sa3 = Math.sin(a * Math.PI / 3 - 0.9); x.moveTo(bx, by); x.lineTo(bx + ca2 * p.s * 0.3, by + sa2 * p.s * 0.3); x.moveTo(bx, by); x.lineTo(bx + ca3 * p.s * 0.3, by + sa3 * p.s * 0.3); }
      x.strokeStyle = 'rgba(96,140,196,.55)'; x.lineWidth = Math.max(2.4, p.s * 0.34); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = Math.max(1, p.s * 0.16); x.stroke(); x.restore();
    } else if (p.k === 2) {     /* smoke: a soft ball that swells and thins */
      s = p.s + (1 - u) * (p.gr || 18); x.globalAlpha = (p.a || 0.5) * u * Math.min(1, (1 - u) * 6); x.drawImage(FX.soft, p.x - s, p.y - s, s * 2, s * 2);
    } else {                    /* a lump of snow */
      x.globalAlpha = Math.min(1, u * 3); s = p.s * 1.7; x.drawImage(FX.spr, p.x - s, p.y - s, s * 2, s * 2);
    }
  }
  x.globalAlpha = 1;
  if (FX.parts.length) busy = true;
  if (FX.on && quiet) busy = false;   /* a game or a form is up: rest until it closes (funTick starts it again) */
  if (busy || FX.parts.length) FX.raf = requestAnimationFrame(fxFrame); else { x.clearRect(0, 0, FX.w, FX.h); FX.cv.style.display = 'none'; }
}
function glints(x, y, n, spread, col) { for (var i = 0; i < n; i++) part({ k: 0, x: x + rnd(-spread, spread), y: y + rnd(-spread, spread), vx: rnd(-0.5, 0.5), vy: rnd(-0.9, 0.2), life: rnd(26, 58), s: rnd(2.5, 6), c: col }); }

/* ---------- Let it snow ---------- */
function snowBtn() { var b = $('snowb'); if (!b) return; b.className = 'snowb' + (FX.on ? ' on' : ''); b.setAttribute('aria-pressed', FX.on ? 'true' : 'false'); }
function snowToggle() {
  if (snowToggle.skip) { snowToggle.skip = false; return; }   /* that was a hold for a blizzard, not a tap */
  if (Date.now() - (snowToggle.held || 0) < 500) return;
  FX.on = FX.on ? 0 : 1; FX.fill = false; set('snow', FX.on); snowBtn();
  if (FX.on) {
    sfx.twinkle(); motionAsk(); fxKick();
    var b = $('snowb').getBoundingClientRect(); glints(b.left + b.width / 2, b.top + b.height / 2, 9, 22, '#ffffff');
    if (!get('snowtip', 0)) { set('snowtip', 1); setTimeout(function () { toast('Shake your phone, or hold the snowflake, for a blizzard'); }, 500); }
  } else { sfx.down(); FX.bliz = 0; FX.off = performance.now(); fxKick(); }
}
function blizzard() {
  if (!FX.on || overlayUp()) return;
  FX.bliz = Date.now() + 9000; FX.gust = (Math.random() < 0.5 ? -1 : 1) * rnd(3.2, 4.8);
  sfx.wind(); buzz([60, 40, 120]); fxKick(); toast('Blizzard!');
}
var SHK = { n: 0, t: 0, last: 0, x: null, y: 0, z: 0 };
window.addEventListener('devicemotion', function (e) {
  if (!FX.on) return; var a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  if (SHK.x != null) {
    var d = Math.abs(a.x - SHK.x) + Math.abs(a.y - SHK.y) + Math.abs(a.z - SHK.z), now = Date.now();
    if (d > 24) { if (now - SHK.t > 900) SHK.n = 0; SHK.n++; SHK.t = now; if (SHK.n >= 3 && now - SHK.last > 3000) { SHK.last = now; SHK.n = 0; blizzard(); } }
  }
  SHK.x = a.x; SHK.y = a.y; SHK.z = a.z;
});
function motionAsk() { try { if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission()['catch'](function () {}); } catch (e) {} }

/* ====================================================================
   The cottage. The header starts as the unlit painting (img/hero-off.jpg).
   Tapping the windows, the lamppost, the tree or the chimney switches that
   one on: its light is a cut-out of the lit painting laid over the unlit one.
   With the three lights on, the whole lit painting (img/hero-lit.jpg, no painted smoke) fades in.
   All four on: a sleigh crosses the sky. All four off: it sneaks by.
   ==================================================================== */
var COT = get('cot', null) || { win: 0, lamp: 0, tree: 0, chim: 0 };
/* where each cut-out sits on the painting, in percent: left, top, width, height */
var COT_AT = { win: [34.8125, 18.0791, 59.8125, 81.6384], lamp: [24.875, 24.3879, 29.25, 75.6121], tree: [72.375, 14.1243, 27.625, 85.8757] };
var COT_HS = { chim: [73, 0, 14, 30, 'The chimney'], win: [43, 31, 42, 33, 'The cottage windows'], lamp: [32.5, 42, 12.5, 35, 'The lamppost'], tree: [85, 24, 15, 52, 'The Christmas tree'] };
var COT_GLOW = [[50.1, 54.4, 7], [80.9, 54.1, 9], [51.4, 40.6, 4], [67.3, 37.2, 4.4], [61.3, 45.9, 4.4]];
function cotAll() { return COT.win && COT.lamp && COT.tree && COT.chim; }
function cotAny() { return COT.win || COT.lamp || COT.tree || COT.chim; }
function cotInit() {
  var o = $('sco'); if (!o) return;
  var under = '', over = '', k, a;
  for (k in COT_AT) { a = COT_AT[k]; under += '<img class="ml ' + k + '" id="lit-' + k + '" alt="" style="left:' + a[0] + '%;top:' + a[1] + '%;width:' + a[2] + '%;height:' + a[3] + '%">'; }
  over += '<img class="smoke" id="sc-smoke" alt="" style="left:74.095%;top:0;width:16.9683%;height:18.0579%">' +
    '<img class="twk" id="sc-twk" alt="" style="left:79.1855%;top:23.8501%;width:20.8145%;height:48.552%">';
  COT_GLOW.forEach(function (g, i) { over += '<i class="cglow gw" style="left:' + g[0] + '%;top:' + g[1] + '%;width:' + g[2] + '%;animation-delay:-' + (i * 0.53).toFixed(2) + 's"></i>'; });
  over += '<i class="cglow gl" style="left:39.7%;top:50.8%;width:7%"></i><i class="bloom"></i><img class="sleigh" id="sc-sleigh" alt="">';
  for (k in COT_HS) { a = COT_HS[k]; over += '<button class="hs" data-cot="' + k + '" aria-label="' + a[4] + '" style="left:' + a[0] + '%;top:' + a[1] + '%;width:' + a[2] + '%;height:' + a[3] + '%"><i class="hint"></i></button>'; }
  o.insertAdjacentHTML('afterbegin', under); o.insertAdjacentHTML('beforeend', over);
  $('sc-sleigh').addEventListener('animationend', function () { this.className = 'sleigh'; sleighFly.busy = 0; clearInterval(sleighFly.t); });
  /* older browsers without overflow:clip: undo any scroll a focused hot spot causes */
  [$('top'), o.parentNode].forEach(function (e) { e.addEventListener('scroll', function () { if (e.scrollTop) e.scrollTop = 0; if (e.scrollLeft) e.scrollLeft = 0; }); });
  cotApply();
  setTimeout(cotLoad, 900);
}
function cotLoad() {
  /* With all three lights on, the whole lit painting covers these: fetch them only once one can show. */
  if (COT.win && COT.lamp && COT.tree && $('sc-lit').getAttribute('src')) return;
  ['win', 'lamp', 'tree'].forEach(function (k) { var e = $('lit-' + k); if (e && !e.getAttribute('src')) e.src = 'img/fun/lit-' + k + '.webp'; });
  var b = $('sc-base'); if (b && !b.getAttribute('src')) b.src = 'img/hero-off.jpg';
}
function cotApply() {
  var o = $('sco'); if (!o) return;
  var lights = COT.win && COT.lamp && COT.tree, n = (COT.win ? 1 : 0) + (COT.lamp ? 1 : 0) + (COT.tree ? 1 : 0), l = $('sc-lit');
  $('top').className = 'top' + (!cotAny() && !get('cotdone', 0) ? ' asleep' : '');
  o.className = 'sco' + (COT.win ? ' on-win' : '') + (COT.lamp ? ' on-lamp' : '') + (COT.tree ? ' on-tree' : '') + (COT.chim ? ' on-chim' : '') + (get('cotdone', 0) ? ' done' : '') + (cotAny() ? '' : ' dark');
  Array.prototype.forEach.call(o.querySelectorAll('.hs'), function (b) { b.setAttribute('aria-pressed', COT[b.getAttribute('data-cot')] ? 'true' : 'false'); });
  if (n >= 2 && !l.getAttribute('src')) l.src = 'img/hero-lit.jpg';
  l.className = 'full' + (lights ? ' on' : '');
  if (COT.chim && !$('sc-smoke').getAttribute('src')) $('sc-smoke').src = 'img/fun/' + (RM ? 'smoke-s.webp' : 'smoke.webp');
  if (COT.tree && !RM && !$('sc-twk').getAttribute('src')) $('sc-twk').src = 'img/fun/twinkle.webp';
}
function cotPt(px, py) { var r = $('sco').getBoundingClientRect(); return [r.left + r.width * px / 100, r.top + r.height * py / 100, r.width]; }
function cotTap(k) {
  var on = COT[k] = COT[k] ? 0 : 1, first = !get('cotdone', 0), o = $('sco'), p, i;
  set('cot', COT); cotLoad();
  if (k === 'chim') {
    if (on) { sfx.puff(); p = cotPt(81.6, 16.2); for (i = 0; i < 9; i++) part({ k: 2, x: p[0] + rnd(-3, 3), y: p[1] - i * 2, vx: rnd(0.05, 0.5), vy: rnd(-1.25, -0.55), life: rnd(60, 110), s: rnd(4, 8), gr: rnd(12, 22), a: 0.55 }); }
    else sfx.down();
  } else if (k === 'win') { if (on) { sfx.chime(2); o.classList.remove('bl'); void o.offsetWidth; o.classList.add('bl'); } else sfx.click(); }
  else if (k === 'lamp') { if (on) { sfx.tink(); var e = $('lit-lamp'); e.classList.remove('flk'); void e.offsetWidth; e.classList.add('flk'); } else sfx.click(); }
  else if (k === 'tree') { if (on) { sfx.twinkle(); p = cotPt(92, 47); for (i = 0; i < 16; i++) part({ k: 0, x: p[0] + rnd(-0.07, 0.07) * p[2], y: p[1] + rnd(-0.16, 0.16) * p[2], vx: 0, vy: rnd(-0.3, 0.1), life: rnd(24, 60), s: rnd(2.5, 5.5), c: '#ffe9a8' }); } else sfx.down(); }
  buzz(12);
  cotApply();
  clearTimeout(cotTap.t);
  if (cotAll()) {
    set('cotdone', 1); o.classList.add('done');
    setTimeout(function () { sleighFly(false); }, 1100);
    toast(first ? 'The whole cottage is awake. Look up!' : 'All lit up. Look up!');
  } else if (!cotAny()) {
    cotTap.t = setTimeout(function () { if (!cotAny()) { sleighFly(true); toast('Shh. He only comes when everyone’s asleep.'); } }, 1700);
  } else if (first && on) {
    var left = 4 - ((COT.win ? 1 : 0) + (COT.lamp ? 1 : 0) + (COT.tree ? 1 : 0) + (COT.chim ? 1 : 0));
    toast({ win: 'Somebody’s home.', lamp: 'The lamp’s lit.', tree: 'The tree’s twinkling.', chim: 'The fire’s going.' }[k] + ' ' + (left === 1 ? 'One more to find.' : left + ' more to find.'));
  }
}
function sleighFly(quiet) {
  var s = $('sc-sleigh'); if (!s || sleighFly.busy) return; sleighFly.busy = 1;
  function go() {
    if (quiet) sfx.jingle(); else sfx.sleigh();
    s.className = 'sleigh fly';
    clearInterval(sleighFly.t);
    sleighFly.t = setInterval(function () { var r = s.getBoundingClientRect(); if (r.width) part({ k: 0, x: r.left + r.width * 0.12 + rnd(-4, 4), y: r.top + r.height * 0.7 + rnd(-4, 4), vx: rnd(-0.5, -0.1), vy: rnd(0.1, 0.5), life: rnd(22, 44), s: rnd(2, 4.2), c: '#ffe7a0' }); }, 70);
    setTimeout(function () { clearInterval(sleighFly.t); s.className = 'sleigh'; sleighFly.busy = 0; }, 6500);
  }
  if (s.getAttribute('src')) go(); else { s.onload = go; s.onerror = function () { sleighFly.busy = 0; }; s.src = 'img/fun/sleigh.webp'; }
}

/* ---------- tap the countdown: it bursts into snowflakes and tells a joke ---------- */
var JK = { bag: get('jkbag', []), t1: 0, t2: 0 };
function jokeGo() {
  if (!get('jk1', 0)) set('jk1', 1);
  var b = $('bnum'), r = b.getBoundingClientRect(), i, cx = r.left + Math.min(34, r.width / 2), cy = r.top + r.height / 2;
  for (i = 0; i < 18; i++) part({ k: 1, x: cx + rnd(-10, 10), y: cy + rnd(-8, 8), vx: rnd(-3.2, 3.2), vy: rnd(-5.6, -1.2), g: 0.16, life: rnd(50, 90), s: rnd(4.5, 9.5), rot: rnd(0, 6), vr: rnd(-0.12, 0.12) });
  glints(cx, cy, 8, 26, '#ffffff');
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  sfx.twinkle(); buzz(15);
  if (!JK.bag.length || JK.bag.some(function (n) { return n >= JOKES.length; })) JK.bag = shuffle(JOKES.map(function (j, n) { return n; }));
  var j = JOKES[JK.bag.pop()]; set('jkbag', JK.bag);
  var c = $('joke'); c.innerHTML = '<p class="q">' + esc(j[0]) + '</p><p class="a">' + esc(j[1]) + '</p><p class="m">Tap for another</p>'; c.className = 'joke on';
  clearTimeout(JK.t1); clearTimeout(JK.t2);
  JK.t1 = setTimeout(function () { c.className = 'joke on rv'; sfx.rim(); }, 1700);
  JK.t2 = setTimeout(function () { c.className = 'joke'; }, 10000);
}

/* ====================================================================
   The peekers: our own reindeer (lights and bells in his antlers) and our
   own snowman (knit bobble hat). They lean in from a bottom corner now and
   then. Tap the reindeer and his lights flash; tap the snowman and his hat
   pops off. Catches are counted and shared as s:pk:<name> = {b: count}.
   ==================================================================== */
var PK = { on: get('pkon', RM ? 0 : 1), next: Date.now() + rnd(9000, 16000), el: null, kind: '', busy: 0, hideT: 0, st: get('pk', null) || { n: 0, d: 0, s: 0 }, sent: -1 };
var PK_BULBS = [[21.4, 10.2, 'r'], [32.6, 15.6, 'y'], [27.5, 22.5, 'g'], [48.2, 22.7, 'b'], [75.4, 26, 'r'], [89.7, 27.7, 'y'], [97.8, 25, 'b'], [80.7, 34.5, 'g']];
function pkShow(kind, side) {
  if (PK.el) return;
  /* v45 (Nate): now and then Santa himself, worth 5 (about one peek in 30), and they also pop up from the
     bottom and hang down from the top, not only from the sides. */
  kind = kind || (Math.random() < 1 / 30 ? 'santa' : pick(['deer', 'snow', 'elf'])); side = side || (Math.random() < 0.5 ? 'l' : 'r');
  var way = PK.way || (kind === 'santa' ? (Math.random() < 0.6 ? 'up' : 'down') : pick(['side', 'side', 'up', 'down'])); PK.way = '';
  /* v44 (Nate): anywhere up either side, not only the bottom corners. Up the side, his lower half fades
     out (.pk.mid), so he seems to lean out from behind the edge of the screen. */
  var navh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--navh')) || 64,
    ph = Math.min(innerWidth * 0.40, 166) * 1.2, room = innerHeight - navh - ph - 130, up = 0;
  if (way === 'side' && room > 60 && Math.random() < 0.7) up = Math.round(40 + Math.random() * (room - 40));
  var fb = $('fab'), fab = fb && !fb.hidden;
  if (way === 'side' && !up && fab) side = 'l';   /* the floating Add button has the right-hand corner */
  var e = document.createElement('div'); e.className = 'pk ' + (way === 'side' ? side : way) + ' ' + kind + (up ? ' mid' : '');
  if (up) e.style.bottom = 'calc(var(--navh, 64px) - 3px + ' + up + 'px)';
  if (way !== 'side') {   /* across the bottom edge (above the tab bar) or the top edge, anywhere along it */
    var w = kind === 'santa' ? Math.min(innerWidth * 0.52, 220) : Math.min(innerWidth * 0.40, 166);
    var hi = innerWidth - w - 8; if (way === 'up' && fab) hi = Math.min(hi, innerWidth * 0.5 - w * 0.2);
    e.style.left = Math.round(rnd(8, Math.max(9, hi))) + 'px';
  }
  e.innerHTML = '<button class="pkb" data-act="pk" aria-label="' + (kind === 'santa' ? 'Santa is peeking in! Tap him for 5 points!' : kind === 'deer' ? 'A reindeer is peeking in. Tap him!' : kind === 'elf' ? 'An elf is peeking in. Tap him!' : 'A snowman is peeking in. Tap him!') + '"><span class="pkw">' +
    '<img class="c" src="' + (kind === 'santa' ? 'img/ff-santa.webp' : 'img/fun/pk-' + (kind === 'deer' ? 'deer' : kind === 'elf' ? 'elf' : 'snowman') + '.webp') + '" alt="" draggable="false">' +
    (kind === 'elf' || kind === 'santa' ? '' : kind === 'deer' ? PK_BULBS.map(function (b, i) { return '<i class="bulb ' + b[2] + '" style="left:' + b[0] + '%;top:' + b[1] + '%;animation-delay:' + (i * 0.07).toFixed(2) + 's"></i>'; }).join('') : '<img class="hat" src="img/fun/pk-hat.webp" alt="" draggable="false">') +
    '</span></button>';
  document.body.appendChild(e); PK.el = e; PK.kind = kind; PK.busy = 0; PK.out = 0;
  var img = e.querySelector('img.c'), gone = false;
  function go() { if (gone || PK.el !== e) return; gone = true; requestAnimationFrame(function () { requestAnimationFrame(function () { e.classList.add('in'); }); }); PK.hideT = setTimeout(pkHide, rnd(1300, 1800)); }   /* v41: a quick look, then gone (Nate: faster, harder to get; then "twice as fast") */
  /* a picture that fails is asked for again by main.js; give it nine seconds, and if it still has not come, try again soon, not in two minutes */
  if (img.complete && img.naturalWidth) go(); else { img.addEventListener('load', function () { if (img.naturalWidth) go(); }); setTimeout(function () { if (!gone && PK.el === e) { gone = true; pkGone(); PK.next = Date.now() + rnd(20000, 40000); PK.miss = (PK.miss || 0) + 1; } }, 9000); }
}
function pkHide() { var e = PK.el; if (!e) return; clearTimeout(PK.hideT); e.classList.add('out'); e.classList.remove('in'); setTimeout(function () { if (PK.el === e) PK.out = 1; }, 220); setTimeout(function () { if (PK.el === e) pkGone(); }, 260); }   /* v47: a tap still counts for a moment after he starts to duck (Nate: the grown-ups' fingers need it) */
function pkGone() { if (PK.el && PK.el.parentNode) PK.el.parentNode.removeChild(PK.el); PK.el = null; PK.next = Date.now() + rnd(45000, 60000); }   /* the first one comes 9 to 16 seconds after opening, then one every minute to minute and a half, on every tab (Nate, 12/5) */
/* Catches made on this phone are ADDED to the person's shared count (st.up = how many of this phone's catches are
   already in it). Until v33 the phone sent its own total and only if that was larger, so after the app was added
   again (its own count back at 0) nothing counted until it passed the old total. A phone coming from v32 counts as
   already in whatever the shared count covers. */
/* v40 (Nate: "scores reset every day… a daily and an all time leaderboard… same with snowballs"):
   each day's count is its own entry under the same count-only prefixes, so the Worker needs no change:
   s:pk:<name>@<yyyymmdd> = {b: n} and sb:<from>|<to>@<yyyymmdd> = {<device>: n}. The day is California's. */
var DAY_RE = /@\d{8}$/;
function scDay() { try { var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replace(/[^0-9]/g, ''); if (/^\d{8}$/.test(p)) return p; } catch (e) {} return trDay(); }
function pkShare() {
  var s = PK.st; if (!connected() || !me()) return;
  var cur = val('s:pk:' + me()), b = cur && isFinite(+cur.b) ? +cur.b : 0;
  if (s.who !== me()) { s.up = s.who ? s.n : Math.min(s.n, b); s.who = me(); set('pk', s); }   /* a phone handed to someone else takes none of its old catches along */
  if (s.up == null || s.up > s.n) { s.up = Math.min(s.n, b); set('pk', s); }
  var add = s.n - s.up; if (add <= 0) return;
  putSlow('s:pk:' + me(), { b: b + add }); s.up = s.n; set('pk', s);
}
/* The number a catch message shows: the person's all-time catches on every device (the shared count, less any fresh
   start in z:pk:), the same number as the Games scoreboard. This phone's own count (PK.st.n) is only how much of it
   this phone has added; Uncle Dave saw 31 on his phone and 70-some on his PC (12/15). Not connected: this phone's count. */
function pkTotal() {
  if (!connected() || !me()) return PK.st.n;
  pkShare(); pkShareDay();   /* add this catch to the shared count first (on this phone at once; it goes out with the next sync) */
  var cur = val('s:pk:' + me()), b = cur && isFinite(+cur.b) ? +cur.b : 0;
  return Math.max(0, b - pkZero(me()));
}
function pkShareDay() {   /* today's catches: this phone's own count for the day, added to the person's shared count for the day */
  var s = PK.st, d = scDay(); if (!connected() || !me()) return;
  if (s.dd !== d || s.dwho !== me()) { s.dd = d; s.dwho = me(); s.dn = 0; s.dup = 0; }
  var add = (s.dn || 0) - (s.dup || 0); if (add <= 0) return;
  var k = 's:pk:' + me() + '@' + d, cur = val(k), b = cur && isFinite(+cur.b) ? +cur.b : 0;
  putSlow(k, { b: b + add }); s.dup = s.dn; set('pk', s);
}
function pkTap() {
  var e = PK.el; if (!e || PK.busy || PK.out) return; PK.busy = 1; clearTimeout(PK.hideT);
  var r = e.getBoundingClientRect(), s = PK.st, right = /(^| )r( |$)/.test(e.className), i, pts = PK.kind === 'santa' ? 5 : 1;
  if (s.dd !== scDay()) { s.dd = scDay(); s.dwho = me(); s.dn = 0; s.dup = 0; } s.dn = (s.dn || 0) + pts;
  s.n += pts; if (PK.kind === 'deer') s.d++; else if (PK.kind === 'elf') s.e = (s.e || 0) + 1; else if (PK.kind === 'santa') s.sa = (s.sa || 0) + 1; else s.s++; set('pk', s);
  pkPlus(pts, r);
  if (PK.kind === 'santa') {   /* Santa: bells, a shower of gold and a big +5 */
    e.classList.add('zap'); sfx.jingle(); setTimeout(function () { sfx.bell(); }, 180); setTimeout(function () { sfx.bell(); }, 420);
    for (i = 0; i < 26; i++) part({ k: 0, x: r.left + r.width * rnd(0.1, 0.9), y: r.top + r.height * rnd(0.05, 0.5), vx: rnd(-1.4, 1.4), vy: rnd(-2.4, -0.4), life: rnd(34, 70), s: rnd(3, 7), c: pick(['#ffd35a', '#ffe9a8', '#fff3c9', '#ff6b6b']) });
  } else if (PK.kind === 'elf') {   /* the bell on his hat rings and throws off gold */
    e.classList.add('zap'); sfx.jingle();
    for (i = 0; i < 12; i++) part({ k: 0, x: (right ? r.right - r.width * rnd(0.7, 0.98) : r.left + r.width * rnd(0.7, 0.98)), y: r.top + r.height * rnd(0.12, 0.34), vx: rnd(-0.6, 0.6), vy: rnd(-1.2, -0.2), life: rnd(26, 56), s: rnd(3, 6), c: pick(['#ffd35a', '#ffe9a8', '#fff3c9']) });
  } else if (PK.kind === 'deer') {
    e.classList.add('zap'); sfx.jingle();
    for (i = 0; i < 12; i++) part({ k: 0, x: (right ? r.right - r.width * rnd(0.15, 0.95) : r.left + r.width * rnd(0.15, 0.95)), y: r.top + r.height * rnd(0.02, 0.36), vx: rnd(-0.4, 0.4), vy: rnd(-1.1, -0.2), life: rnd(26, 56), s: rnd(3, 6), c: pick(['#ffd35a', '#ff7a66', '#8fe39a', '#8ec5ff']) });
  } else {
    e.classList.add('pop'); sfx.boing();
    for (i = 0; i < 10; i++) part({ k: 3, x: (right ? r.right - r.width * 0.33 : r.left + r.width * 0.33) + rnd(-18, 18), y: r.top + r.height * 0.05, vx: rnd(-2.2, 2.2), vy: rnd(-4.5, -1.5), g: 0.22, life: rnd(30, 55), s: rnd(1.5, 3.6) });
  }
  buzz(25);
  var what = PK.kind === 'elf' ? pick(['Caught the elf!', 'Ding! Got the elf.', 'The elf thought nobody was looking.']) : PK.kind === 'deer' ? pick(['Caught the reindeer!', 'Jingle jingle. Got him!', 'Spotted the reindeer!']) : pick(['Hat’s off! Caught the snowman!', 'Caught the snowman!', 'He never saw it coming.']);
  if (PK.kind === 'santa') what = pick(['Ho ho ho! You caught Santa!', 'Santa! Nice catch!', 'You spotted Santa himself!']);
  var tot = pkTotal();   /* v56: the person's count across all their devices, as the scoreboard shows it (it used to be this phone's own) */
  toast(PK.kind === 'santa' ? what + ' Five points. That’s ' + tot + '.' : tot === pts ? 'Caught one! They peek in now and then. Tap them when you can.' : Math.floor(tot / 10) > Math.floor((tot - pts) / 10) && tot % 10 === 0 ? tot + ' catches! Sharp eyes.' : what + ' That’s ' + tot + '.');
  PK.hideT = setTimeout(pkHide, 1900);
}
function pkPlus(n, r) {   /* a +1 (or Santa's +5) that floats up from where he was caught */
  var p = document.createElement('div'); p.className = 'pk-plus' + (n > 1 ? ' big' : ''); p.textContent = '+' + n; p.setAttribute('aria-hidden', 'true');
  p.style.left = Math.round(Math.min(innerWidth - 60, Math.max(10, r.left + r.width / 2 - 30))) + 'px';
  p.style.top = Math.round(Math.min(innerHeight - 140, Math.max(60, r.top + r.height * 0.3))) + 'px';
  document.body.appendChild(p); setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 1500);
}
function pkCan() { return PK.on && !PK.el && !document.hidden && !overlayUp() && !typing(); }   /* on every tab (Nate, 12/5), but never over a game, a sheet or someone typing */

/* ====================================================================
   Snowball fight. sb:<from>|<to> = {<device>: how many that device has thrown}, so the
   total is the sum (only the thrower's devices write it); sbs:<to> = {<from>: how many
   <to> has seen}. Both only ever go up: core.js keeps the larger number from either side.
   A phone holds five snowballs; a new one packs every three minutes.
   ==================================================================== */
var SB_MAX = 5, SB_EVERY = 180000;
function sbNum(n) { n = Math.floor(+n); return n > 0 && isFinite(n) ? n : 0; }
function sbTot(v) { var t = 0, k; if (v && typeof v === 'object') for (k in v) t += sbNum(v[k]); return t; }   /* a count is {<device>: n, ...}; the total is the sum */
function sbDev() { return devId(); }
function sbName(n) { return String(n || '').replace(/\|/g, '/'); }   /* the bar is the divider in sb:<from>|<to> */
function sbState() {
  var s = get('sbp', null) || { n: SB_MAX, t: Date.now() }, now = Date.now();
  if (s.n < SB_MAX) { var add = Math.floor((now - s.t) / SB_EVERY); if (add > 0) { s.n = Math.min(SB_MAX, s.n + add); s.t = s.n >= SB_MAX ? now : s.t + add * SB_EVERY; set('sbp', s); } } else s.t = now;
  return s;
}
function sbNames() {
  var a = PEOPLE.slice(), k, m;
  for (k in S.map) { if (DAY_RE.test(k)) continue; if ((m = /^sb:([^|]+)\|(.+)$/.exec(k))) { if (a.indexOf(m[1]) < 0) a.push(m[1]); } else if ((m = /^(?:s:[a-z]+|rk:[ms]):(.+)$/.exec(k)) && S.map[k][0] && a.indexOf(m[1]) < 0) a.push(m[1]); }
  return a.filter(function (p) { return p !== me() && sbName(p) !== sbName(me()) && p !== 'Guest'; });
}
function sbTally(day) {   /* all time with no day; one day's throws with one */
  var t = {}, k, m, v;
  for (k in S.map) if ((day ? k.slice(-9) === '@' + day : !DAY_RE.test(k)) && (m = /^sb:([^|]+)\|(.+?)(?:@\d{8})?$/.exec(k)) && (v = S.map[k][0]) && sbTot(v)) { (t[m[1]] = t[m[1]] || { th: 0, hit: 0 }).th += sbTot(v); (t[m[2]] = t[m[2]] || { th: 0, hit: 0 }).hit += sbTot(v); }
  return t;
}
function sbWaiting() {
  var seen = val('sbs:' + sbName(me())) || {}, out = [], k, m, v;
  for (k in S.map) if (!DAY_RE.test(k) && (m = /^sb:([^|]+)\|(.+)$/.exec(k)) && m[2] === sbName(me()) && (v = S.map[k][0]) && sbTot(v) > sbNum(seen[m[1]])) out.push({ from: m[1], n: sbTot(v) - sbNum(seen[m[1]]), all: sbTot(v), t: S.map[k][1] });
  return out.sort(function (p, q) { return p.t - q.t; });
}
function sbSheet() {
  if (!connected()) { openSheet('<h2>Snowball Fight</h2>' + lockCard('Snowball fights with the family')); return; }
  var s = sbState(), t = sbTally(), names = sbNames(), h = '<h2>Snowball Fight</h2>' + scopeTag() +
    '<p class="note">Pick someone. The next time they open the app, it splats on their screen with your name on it.</p>' +
    '<div class="sbpile" id="sbpile" role="img" aria-label="' + s.n + ' of ' + SB_MAX + ' snowballs ready">' + [0, 1, 2, 3, 4].map(function (i) { return '<img src="img/fun/snowball.webp" alt="" class="' + (i < s.n ? '' : 'used') + '">'; }).join('') + '</div>' +
    '<p class="small" id="sbtime"></p>' +
    '<div class="chips sbwho">' + names.map(function (p) { return '<button class="chip" data-sb="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div>';
  function sbRows(tt) { return Object.keys(tt).map(function (k) { return [k, tt[k].th, tt[k].hit]; }).sort(function (a, b) { return b[1] - a[1] || b[2] - a[2]; }); }
  function sbTab(title, rows, none) { return '<h3>' + title + '</h3>' + (rows.length ? '<ul class="board sbb"><li class="hd"><span></span><b>Thrown</b><b>Got hit</b></li>' + rows.map(function (r) { return '<li><span>' + esc(r[0]) + '</span><b>' + r[1] + '</b><b>' + r[2] + '</b></li>'; }).join('') + '</ul>' : '<p class="note">' + none + '</p>'); }
  var rows = sbRows(t), today = sbRows(sbTally(scDay()));
  if (rows.length) h += '<div class="box">' + sbTab('Today', today, 'No snowballs yet today. Starts fresh every morning.') + sbTab('All time', rows, '') + '</div>';
  h += '<div class="btns"><button class="btn" data-act="sheetclose">Done</button></div>';
  openSheet(h); sbClock();
}
function sbClock() {
  var e = $('sbtime'); if (!e) return; var s = sbState();
  if (s.n >= SB_MAX) e.textContent = 'All five are packed and ready.';
  else { var left = Math.max(0, SB_EVERY - (Date.now() - s.t)), m = Math.floor(left / 60000), sec = Math.floor(left % 60000 / 1000); e.textContent = (s.n ? s.n + ' ready. ' : 'You’re out. ') + 'A new one packs in ' + m + ':' + ('0' + sec).slice(-2) + '.'; }
  var imgs = document.querySelectorAll('#sbpile img'); Array.prototype.forEach.call(imgs, function (im, i) { im.className = i < s.n ? '' : 'used'; });
}
function sbThrow(to, from) {
  if (!connected() || !to || to === me()) return false;
  var s = sbState();
  if (s.n < 1) { var left = Math.max(0, SB_EVERY - (Date.now() - s.t)); toast('Out of snowballs. A new one packs in ' + Math.floor(left / 60000) + ':' + ('0' + Math.floor(left % 60000 / 1000)).slice(-2)); return false; }
  if (s.n >= SB_MAX) s.t = Date.now();
  s.n--; set('sbp', s);
  var k = 'sb:' + sbName(me()) + '|' + sbName(to), v = Object.assign({}, val(k) || {}), d = sbDev();
  v[d] = sbNum(v[d]) + 1; put(k, v); S.hot = Date.now() + 120000;
  var kd = k + '@' + scDay(), vd = Object.assign({}, val(kd) || {}); vd[d] = sbNum(vd[d]) + 1; put(kd, vd);   /* today's count too */
  sfx.whoosh(); buzz(20);
  /* the snowball flies up and away from where it was thrown */
  var r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : { left: innerWidth / 2 - 20, top: innerHeight * 0.7, width: 40, height: 40 };
  var x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, b = document.createElement('img');
  b.src = 'img/fun/snowball.webp'; b.className = 'sbfly'; b.alt = ''; b.style.left = (x0 - 28) + 'px'; b.style.top = (y0 - 28) + 'px'; document.body.appendChild(b);
  var dx = (innerWidth / 2 - x0) * 0.5 + rnd(-40, 40);
  if (b.animate && !RM) {
    var an = b.animate([{ transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 }, { transform: 'translate(' + dx * 0.55 + 'px,' + (-y0 * 0.62) + 'px) scale(.55) rotate(260deg)', opacity: 1, offset: 0.6 }, { transform: 'translate(' + dx + 'px,' + (-y0 - 80) + 'px) scale(.18) rotate(520deg)', opacity: 0.9 }], { duration: 620, easing: 'cubic-bezier(.3,.1,.7,.5)' });
    an.onfinish = function () { if (b.parentNode) b.parentNode.removeChild(b); };
  } else setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 200);
  for (var i = 0; i < 8; i++) part({ k: 3, x: x0 + rnd(-10, 10), y: y0 + rnd(-6, 6), vx: rnd(-1.6, 1.6), vy: rnd(-3.4, -0.6), g: 0.2, life: rnd(24, 44), s: rnd(1.4, 3.2) });
  toast('Snowball away! ' + to + ' gets it the next time they open the app.');
  sbClock();
  return true;
}
function sbCheck() {
  if (!connected() || $('splat') || overlayUp() || typing() || document.hidden) return;
  if (Date.now() - S.last > 90000) return;   /* not synced lately: this phone may be behind on what has been seen */
  var w = sbWaiting(); if (!w.length) return;
  sbSplat(w[0]);
}
function sbSplat(hit) {
  var seen = Object.assign({}, val('sbs:' + sbName(me())) || {}); seen[hit.from] = Math.max(sbNum(seen[hit.from]), hit.all); putSlow('sbs:' + sbName(me()), seen); S.hot = Date.now() + 120000;
  var e = document.createElement('div'); e.className = 'splat'; e.id = 'splat'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'A snowball from ' + hit.from);
  e.innerHTML = '<img class="sbin" src="img/fun/snowball.webp" alt=""><div class="splw"><img class="spl" src="img/fun/splat.webp" alt=""></div>' +
    '<div class="spt"><b>Snowball from ' + esc(hit.from) + '!</b>' + (hit.n > 1 ? '<span>' + (hit.n === 2 ? 'And one more right behind it.' : 'And ' + (hit.n - 1) + ' more right behind it.') + '</span>' : '') +
    '<div class="btns"><button class="btn gold big" data-act="sbback" data-v="' + esc(hit.from) + '">Throw one back</button><button class="btn big" data-act="sbwipe">Wipe it off</button></div></div>';
  document.body.appendChild(e);
  var img = e.querySelector('.spl'), started = false;
  function go() {
    if (started) return; started = true;
    sfx.whoosh(); e.classList.add('go');
    setTimeout(function () { if (!e.parentNode) return; e.classList.add('hit'); sfx.splat(); buzz([60, 40, 140]); }, RM ? 10 : 430);
  }
  if (img.complete && img.naturalWidth) go(); else { img.onload = go; setTimeout(go, 1500); }
}
function sbWipe(cb) {
  var e = $('splat'); if (!e || /(^| )wipe( |$)/.test(e.className)) { if (cb && !e) cb(); return; }
  e.classList.add('wipe'); sfx.down();
  setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); if (cb) cb(); fxKick(); setTimeout(sbCheck, 700); }, 420);
}

/* ====================================================================
   The family tree. One tree for everybody; each person hangs one ornament
   a day: tr:<name>:<yyyymmdd> = {k: which ornament, x, y} with x and y in
   thousandths of the tree picture. Tap an ornament to see who hung it.
   ==================================================================== */
var TR = { pick: -1, at: null, tag: -1, tagT: 0, change: false };
function trDay(d) { d = d || new Date(); return '' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }
function trNice(day) { return MO[+day.slice(4, 6) - 1] + ' ' + (+day.slice(6, 8)); }
function trAll() {
  var a = [], k, v, m;
  for (k in S.map) if ((m = /^tr:(.+):(\d{8})$/.exec(k)) && (v = S.map[k][0]) && v.k != null) a.push({ who: m[1], day: m[2], k: v.k | 0, x: +v.x || 0, y: +v.y || 0, t: S.map[k][1] });
  return a.sort(function (p, q) { return p.t - q.t; });
}
function trMine() { var v = connected() ? val('tr:' + me() + ':' + trDay()) : null; return v && v.k != null ? v : null; }
function trOn(x, y) { var mx = Math.floor(x * 40), my = Math.floor(y * 55); if (mx < 0 || mx > 39 || my < 0 || my > 44) return false; var i = my * 40 + mx; return !!((parseInt(TREE_MASK.charAt(i >> 2), 16) >> (3 - (i & 3))) & 1); }
function trStar() { var n = new Date(); return n.getMonth() === 11 && n.getDate() >= 24; }
function ornStyle(k, x, y) { return 'left:' + (x / 10) + '%;top:' + (y / 10) + '%;background-position:' + ((k % 4) * 33.3333).toFixed(3) + '% ' + (Math.floor(k / 4) * 33.3333).toFixed(3) + '%'; }
function trBox(mini) {
  var all = connected() ? trAll() : [], today = trDay(), who = me();
  var h = '<div class="ftbox"' + (mini ? '' : ' id="ftbox"') + '><img class="ftt" src="img/fun/ftree' + (mini ? '-s' : '') + '.webp" alt="" draggable="false">';
  all.forEach(function (o, i) {
    if (!mini && TR.at && o.who === who && o.day === today) return;   /* being moved: the pending one stands in */
    h += '<i class="orn' + (!mini && i === TR.tag ? ' swing' : '') + '" data-i="' + i + '" style="' + ornStyle(o.k, o.x, o.y) + '"></i>';
  });
  if (trStar()) h += '<i class="orn topper" style="' + ornStyle(6, 496, 12) + '"></i>';
  if (!mini && TR.at && TR.pick >= 0) h += '<i class="orn pend" style="' + ornStyle(TR.pick, TR.at.x, TR.at.y) + '"></i>';
  if (!mini && TR.tag >= 0 && all[TR.tag]) { var o = all[TR.tag]; h += '<span class="otag' + (o.x < 260 ? ' l' : o.x > 740 ? ' r' : '') + '" style="left:' + (o.x / 10) + '%;top:' + (o.y / 10) + '%"><b>' + esc(o.who) + '</b>' + esc(trNice(o.day)) + ' · ' + esc(ORNS[o.k] || 'Ornament') + '</span>'; }
  return h + '</div>';
}
function treeCard() {
  var n = connected() ? trAll().length : 0, mine = trMine();
  return '<button class="ftcard" data-game="tree"><span class="ftart"><span class="ftroom mini">' + trBox(true) + '</span></span>' +
    '<span class="fttx"><b>The Family Tree</b><span class="s">' + (!connected() ? 'One tree for all of us. Everybody hangs an ornament a day.' : n ? n + (n === 1 ? ' ornament' : ' ornaments') + ' so far. ' + (mine ? 'Yours is up for today.' : 'Yours isn’t up yet today.') : 'It’s bare. Hang the very first ornament.') + '</span>' +
    '<span class="cta">' + (connected() && !mine ? 'Hang today’s ornament' : 'See the tree') + '</span></span></button>';
}
function treeOpen() { TR.pick = -1; TR.at = null; TR.tag = -1; TR.change = false; openLayer('The Family Tree', 'tree'); trRender(); if (connected()) syncNow(); }
function trRender() {
  if (GAME !== 'tree') return;
  var mine = trMine(), all = connected() ? trAll() : [], h = '', by = {};
  h += '<div class="ftstage"><div class="ftroom" id="ftroom">' + trBox(false) + '<i class="rmfire"></i></div></div>';
  if (!connected()) h += lockCard('Hang ornaments with the family');
  else {
    h += scopeTag();
    if (TR.pick >= 0 && TR.at) h += '<p class="ftsay">Like it there? Tap another branch to move it.</p><div class="btns"><button class="btn pri big" data-act="trsave">Hang it here</button><button class="btn" data-act="trauto">Try another spot</button><button class="btn" data-act="trpick">Pick a different one</button></div>';
    else if (TR.pick >= 0) h += '<p class="ftsay">Now tap a branch on the tree.</p><div class="btns"><button class="btn" data-act="trauto">Pick a spot for me</button><button class="btn" data-act="trpick">Pick a different one</button></div>';
    else if (mine && !TR.change) h += '<p class="ftsay">Your ' + esc((ORNS[mine.k] || 'ornament').toLowerCase()) + ' is up for today. Come back tomorrow to hang another.</p><div class="btns"><button class="btn" data-act="trmove">Move it</button><button class="btn" data-act="trchange">Swap it for a different one</button></div>';
    else h += '<p class="ftsay">' + (mine ? 'Pick a different ornament for today.' : 'Pick today’s ornament, then tap where it goes.') + '</p><div class="scroller orntray">' + ORNS.map(function (nm, i) { return '<button class="ornb" data-orn="' + i + '" aria-label="' + esc(nm) + '"><i class="orn" style="background-position:' + ((i % 4) * 33.3333).toFixed(3) + '% ' + (Math.floor(i / 4) * 33.3333).toFixed(3) + '%"></i></button>'; }).join('') + '</div>';
    all.forEach(function (o) { by[o.who] = (by[o.who] || 0) + 1; });
    var names = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
    h += '<p class="note" style="margin-top:14px">' + (all.length ? all.length + (all.length === 1 ? ' ornament' : ' ornaments') + ' on the tree. Tap one to see who hung it.' : 'Nobody has hung one yet. Be the first.') + (trStar() ? '' : ' The star goes on top on Christmas Eve.') + '</p>';
    if (names.length) h += '<div>' + names.map(function (n) { return '<span class="pill">' + esc(n) + ' ' + by[n] + '</span>'; }).join('') + '</div>';
  }
  var sc = $('layer-b').scrollTop; body(h); $('layer-b').scrollTop = sc;
}
function trTap(e) {
  var box = $('ftbox'); if (!box || GAME !== 'tree') return;
  var r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (TR.pick >= 0) {
    if (!trOn(x, y)) { toast('Tap a branch of the tree'); return; }
    TR.at = { x: Math.round(x * 1000), y: Math.round(y * 1000) }; TR.tag = -1; sfx.pop(); trRender(); return;
  }
  var all = trAll(), best = -1, bd = 0.075, i, d;
  for (i = 0; i < all.length; i++) { d = Math.sqrt(Math.pow(all[i].x / 1000 - x, 2) + Math.pow((all[i].y / 1000 - y) * r.height / r.width, 2)); if (d < bd) { bd = d; best = i; } }
  clearTimeout(TR.tagT);
  if (best < 0) { if (TR.tag >= 0) { TR.tag = -1; trRender(); } return; }
  TR.tag = best; sfx.chime(all[best].k); trRender();
  TR.tagT = setTimeout(function () { TR.tag = -1; trRender(); }, 2800);
}
/* a spot on a branch, well away from the ornaments already up: for a keyboard, a switch, or a small child */
function trAuto() {
  if (TR.pick < 0) return;
  var all = trAll(), best = null, bd = -1, i, j, x, y, d, m;
  for (i = 0; i < 80; i++) {
    x = rnd(0.1, 0.9); y = rnd(0.08, 0.8);
    if (!trOn(x, y)) continue;
    m = 9; for (j = 0; j < all.length; j++) { d = Math.sqrt(Math.pow(all[j].x / 1000 - x, 2) + Math.pow(all[j].y / 1000 - y, 2)); if (d < m) m = d; }
    if (m > bd) { bd = m; best = { x: Math.round(x * 1000), y: Math.round(y * 1000) }; }
  }
  if (!best) return;
  TR.at = best; TR.tag = -1; sfx.pop(); trRender();
}
function trSave() {
  if (!connected() || TR.pick < 0 || !TR.at) return;
  put('tr:' + me() + ':' + trDay(), { k: TR.pick, x: TR.at.x, y: TR.at.y }, true);
  var box = $('ftbox'), r = box.getBoundingClientRect(), px = r.left + r.width * TR.at.x / 1000, py = r.top + r.height * TR.at.y / 1000, nm = ORNS[TR.pick];
  sfx.chime(TR.pick); setTimeout(function () { sfx.chime(TR.pick + 2); }, 140); buzz(20);
  TR.pick = -1; TR.at = null; TR.change = false; trRender();
  glints(px, py, 14, 30, '#ffe9a8');
  toast('Your ' + nm.toLowerCase() + ' is on the tree');
  funHome();
}

/* ====================================================================
   The naughty-or-nice scanner. Hold a thumb on the glass for three seconds.
   The latest finding for a name is shared as s:nn:<name> = {b: percent nice,
   v: 0 naughty-ish / 1 nice / 2 gold star, r: which line}.
   ==================================================================== */
var NN = { who: '', st: 'idle', t0: 0, raf: 0, res: null, lastN: -1, lastX: -1 };
function nnPeople() { var a = PEOPLE.slice(); if (connected() && a.indexOf(me()) < 0) a.unshift(me()); a.push('Guest'); return a; }
function nnOpen() {
  NN.who = NN.who || (connected() ? me() : 'Guest'); NN.st = 'idle'; NN.res = null;
  openLayer('Naughty or Nice', 'nn'); $('layer').className = 'layer on nnl'; nnRender();
}
function nnRender() {
  var fp = '';
  for (var i = 0; i < 7; i++) fp += '<ellipse cx="50" cy="' + (54 + i * 1.5) + '" rx="' + (6 + i * 5.6) + '" ry="' + (8 + i * 6.2) + '"/>';
  body('<div class="scroller nnwho">' + nnPeople().map(function (p) { return '<button class="chip sm' + (p === NN.who ? ' on' : '') + '" data-nnwho="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div>' +
    '<p class="nnsay" id="nnsay" role="status" aria-live="polite"></p>' +
    '<div class="nn" id="nn"><img class="nnp" src="img/fun/scanner.jpg" alt="" draggable="false">' +
    '<i class="nnn" id="nnnl" style="left:23.91%"></i><i class="nncap" style="left:23.91%"></i><i class="nnn" id="nnnr" style="left:75.97%"></i><i class="nncap" style="left:75.97%"></i>' +
    '<i class="nnlamp a" style="left:41%"></i><i class="nnlamp b" style="left:49.89%"></i><i class="nnlamp c" style="left:58.77%"></i>' +
    '<button class="nnpad" id="nnpad" aria-label="The scanner glass. Press and hold for three seconds"><svg class="nnfp" viewBox="0 0 100 100" aria-hidden="true">' + fp + '</svg><i class="nnbeam"></i></button>' +
    '<svg class="nnring" viewBox="0 0 100 100" aria-hidden="true"><ellipse id="nnarc" cx="50" cy="50" rx="48.4" ry="48.6" pathLength="100"/></svg>' +
    '<div class="nnstub"><i></i></div><div class="nnflash"></div><div class="nncard" id="nncard"></div></div>' +
    '<div id="nnlist"></div>');
  var pad = $('nnpad');
  pad.addEventListener('pointerdown', nnDown);
  pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  pad.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); nnDown(null); } });
  pad.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') nnUp(); });
  nnIdle(); nnList();
}
function nnSay(t) { var e = $('nnsay'); if (e) e.textContent = t; }
function nnNeedle(l, r, slow) { var a = $('nnnl'), b = $('nnnr'); if (!a) return; a.style.transition = b.style.transition = slow ? 'transform .9s cubic-bezier(.2,1.6,.4,1)' : 'none'; a.style.transform = 'rotate(' + l + 'deg)'; b.style.transform = 'rotate(' + r + 'deg)'; }
function nnIdle() {
  NN.st = 'idle'; var n = $('nn'); if (!n) return; n.className = 'nn';
  var arc = $('nnarc'); if (arc) arc.style.strokeDashoffset = 100;
  nnNeedle(-62, -58, true);
  nnSay(NN.who === 'Guest' ? 'Guest, hold your thumb on the glass.' : NN.who + ', hold your thumb on the glass.');
}
function nnDown(e) {
  if (NN.st !== 'idle' || GAME !== 'nn') return;
  NN.pid = e ? e.pointerId : null;
  if (e) { e.preventDefault(); try { $('nnpad').setPointerCapture(e.pointerId); } catch (x) {} }
  NN.st = 'scan'; NN.t0 = performance.now(); NN.tick = 0; $('nn').className = 'nn scan'; humStart(); nnSay('Scanning. Keep holding…');
  cancelAnimationFrame(NN.raf); NN.raf = requestAnimationFrame(nnStep);
}
function nnStep(t) {
  if (NN.st !== 'scan' || GAME !== 'nn') { humStop(); return; }
  var p = Math.min(1, (t - NN.t0) / 3000), n = $('nn');
  $('nnarc').style.strokeDashoffset = 100 - p * 100;
  n.className = 'nn scan' + (p > 0.33 ? ' l1' : '') + (p > 0.66 ? ' l2' : '') + (p >= 1 ? ' l3' : '');
  nnNeedle(-62 + p * 70 + Math.sin(t / 55) * 16 * (0.4 + p), -58 + p * 95 + Math.sin(t / 43 + 1) * 22 * (0.4 + p));
  var tk = Math.floor(p * 6); if (tk !== NN.tick) { NN.tick = tk; buzz(18); }
  if (p >= 1) { nnDone(); return; }
  NN.raf = requestAnimationFrame(nnStep);
}
function nnUp() {
  if (NN.st !== 'scan') return;
  humStop(); cancelAnimationFrame(NN.raf); sfx.down(); nnIdle();
  nnSay('Too quick. Hold still until all three lights come on.');
}
function nnVerdict(who) {
  var kid = !!KIDS[who], roll = Math.random(), v, p, r;
  if (!kid && roll < 0.28) { v = 0; p = Math.floor(rnd(51, 68)); do { r = Math.floor(Math.random() * NN_NAUGHTY.length); } while (r === NN.lastX); NN.lastX = r; }
  else { v = roll > 0.9 ? 2 : 1; p = v === 2 ? 100 : Math.floor(rnd(84, 100)); do { r = Math.floor(Math.random() * NN_NICE.length); } while (r === NN.lastN); NN.lastN = r; }
  return { v: v, b: p, r: r, f: Math.floor(Math.random() * NN_FIX.length), no: 10000 + Math.floor(Math.random() * 89999) };
}
function nnDone() {
  NN.st = 'done'; humStop();
  var v = NN.res = nnVerdict(NN.who), n = $('nn');
  n.className = 'nn l1 l2 l3 flash'; sfx.ding(); buzz([40, 60, 40]); nnSay('Checking it twice…');
  nnNeedle(-70 + (v.b - 50) * 2.7, rnd(-30, 50), true);
  setTimeout(function () { if (GAME !== 'nn' || NN.st !== 'done') return; $('nn').className = 'nn l1 l2 l3 print'; sfx.print(); }, 500);
  setTimeout(function () { if (GAME !== 'nn' || NN.st !== 'done') return; nnCard(v); }, 1600);
  if (connected() && NN.who !== 'Guest') putSlow('s:nn:' + NN.who, { b: v.b, v: v.v, r: v.r });
}
function nnCard(v) {
  var c = $('nncard'), nice = v.v > 0, why = nice ? NN_NICE[v.r] : NN_NAUGHTY[v.r];
  c.innerHTML = '<div class="tk"><p class="tkh">North Pole Records<span>No. ' + v.no + '</span></p><h4>' + esc(NN.who === 'Guest' ? 'A mystery guest' : NN.who) + '</h4>' +
    '<div class="stamp ' + (v.v === 2 ? 'gold' : nice ? 'nice' : 'ish') + '">' + (v.v === 2 ? 'Gold star' : nice ? 'Nice' : 'Naughty-ish') + '</div>' +
    '<div class="meter"><i style="width:' + v.b + '%;--w:' + v.b + '"></i></div><p class="pct"><b>' + v.b + '%</b> nice' + (nice ? '' : '. Still on the list, barely.') + '</p>' +
    '<p class="why"><span>On file:</span> ' + esc(why) + '</p>' + (nice ? '' : '<p class="why"><span>The way back:</span> ' + esc(NN_FIX[v.f]) + '</p>') +
    '<p class="sig">Checked twice. <i>S. Claus</i></p></div>' +
    '<div class="btns"><button class="btn gold big" data-act="nnagain">Scan again</button><button class="btn big" data-act="layerclose">Done</button></div>';
  $('nn').className = 'nn l1 l2 l3 card'; sfx.thud(); setTimeout(nice ? sfx.yay : sfx.wah, 260);
  nnSay(nice ? 'The elves have spoken.' : 'Uh oh. The elves have notes.');
  if (nice) { var r = c.getBoundingClientRect(); glints(r.left + r.width / 2, r.top + r.height * 0.3, 16, r.width * 0.4, v.v === 2 ? '#ffd35a' : '#ffffff'); }
  nnList();
}
function nnList() {
  var e = $('nnlist'); if (!e) return;
  if (!connected()) { e.innerHTML = '<p class="small nnnote">Connect with the family code and everyone’s results show up here.</p>'; return; }
  var a = [], k, v; for (k in S.map) if (k.indexOf('s:nn:') === 0 && (v = S.map[k][0]) && v.b != null && isFinite(+v.b)) a.push([k.slice(5), Math.max(0, Math.min(100, Math.round(+v.b))), v.v]);
  a.sort(function (p, q) { return q[1] - p[1]; });
  e.innerHTML = '<div class="nnbox">' + scopeTag() + '<h3>Santa’s list so far</h3>' + (a.length ? '<ul class="board nnb">' + a.map(function (x) { return '<li><span>' + esc(x[0]) + '</span><i class="meter"><i style="width:' + x[1] + '%;--w:' + x[1] + '"></i></i><b>' + x[1] + '%</b></li>'; }).join('') + '</ul>' : '<p class="note">Nobody’s been scanned yet.</p>') + '</div>';
}

/* ---------- Home: the tree card, the two tiles, and the little switches ---------- */
function funTiles() { return gameTile('sb') + gameTile('nn'); }
/* a finish: a burst of gold and snow from the top of the screen, and bells */
function cheer(big) {
  var w = window.innerWidth, h = window.innerHeight, n = big ? 54 : 30, i, cols = ['#ffe9a8', '#E2B24A', '#ffffff', '#f7c6cf'];
  if (!window.matchMedia || !matchMedia('(prefers-reduced-motion: reduce)').matches)
    for (i = 0; i < n; i++) part({ k: i % 3 === 2 ? 1 : 0, x: w * rnd(0.12, 0.88), y: h * rnd(0.08, 0.3), vx: rnd(-1.4, 1.4), vy: rnd(-1.6, 0.8), g: 0.045, life: rnd(50, 120), s: rnd(3, 7.5), c: cols[i % cols.length] });
  sfx.jingle(); buzz([30, 60, 30]);
}
/* ---------- Charlie's and Vivi's own Home (v27) ----------
   A phone connected as Charlie or Vivi (KIDS) gets this in place of the grown-ups' schedule and music: sleeps left,
   what's coming in their own words, a joke and the tree, each with Read it to me. The reading is a recording
   (audio/k/, one British voice) fetched as a whole file and played from memory, so it also works offline once heard;
   a line with no matching recording is read by the phone's own voice (a British one where the phone has one). */
var KZ = { au: null, cur: '', ji: -1, open: false, urls: {}, h: '' };
function kzNorm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function kzClip(id, text) { return KID_SAY[id] && kzNorm(KID_SAY[id]) === kzNorm(text) ? 'audio/k/' + id + '.mp3' : ''; }
function kzBtn(id, text, wide) {
  return '<button class="kz-say' + (wide ? ' kz-wide' : '') + (KZ.cur === id ? ' kz-on' : '') + '" data-say="' + id + '" data-sayt="' + esc(text) + '" aria-pressed="' + (KZ.cur === id) + '"' + (wide ? '' : ' aria-label="Read it to me"') + '>' + ico('say', 'kz-i1') + ico('stop', 'kz-i2') + (wide ? '<span>Read it to me</span>' : '') + '</button>';
}
function kzWhen(ev) { var n = daysUntil(ev.d), dt = dateOf(ev.d); return n === 0 ? 'Today!' : n === 1 ? 'Tomorrow!' : WDL[dt.getDay()] + ' · ' + n + ' sleeps'; }
function kzJoke() { var n = KID_JOKES.length; if (KZ.ji < 0) { var d = new Date(); KZ.ji = Math.floor((day0(d) - new Date(d.getFullYear(), 0, 1)) / 86400000) % n; } return KZ.ji % n; }
function kidHomeHtml() {
  var who = me(), k = who === 'Vivi' ? 'v' : 'c', x = xmasInfo(), day = new Date().getDate(), n = x.merry ? 0 : x.sleeps;
  var line = x.merry && day !== 25 ? 'Merry Christmas!' : kidSleepLine(n);
  var h = '<div class="kz' + (k === 'v' ? ' kz-v' : '') + '"><div class="kz-hi"><h2>' + esc(who) + '’s Christmas</h2><div class="kz-ct">' +
    (x.merry ? '<b aria-hidden="true">🎄</b><span>Merry Christmas!</span>' : '<b>' + x.sleeps + '</b><span>' + (x.sleeps === 1 ? 'sleep' : 'sleeps') + ' until Christmas</span>') + '</div>' + kzBtn('s' + n, line, true) + '</div>';
  var evs = EVENTS.filter(function (ev) { return daysUntil(ev.d) >= 0; });
  if (evs.length) h += '<h2>What’s coming</h2>' + evs.map(function (ev) {
    var t = (KID_EV[ev.id] || {})[k] || ev.title;
    return '<div class="kz-ev' + (daysUntil(ev.d) === 0 ? ' kz-now' : '') + '"><div class="kz-em" aria-hidden="true">' + ev.e + '</div><div class="kz-tx"><b>' + esc(ev.title) + '</b><small>' + kzWhen(ev) + '</small><p>' + esc(t) + '</p>' + (ev.more ? '<button class="btn kz-more" data-act="' + ev.more[0] + '">' + esc(ev.more[2] || ev.more[1]) + '</button>' : '') + '</div>' + kzBtn('e-' + ev.id + '-' + k, t) + '</div>';
  }).join('');
  var ji = kzJoke(), j = KID_JOKES[ji];
  h += '<h2>Joke of the day</h2><div class="box kz-jk"><p class="kz-q">' + esc(j[0]) + '</p>' + (KZ.open ? '<p class="kz-a">' + esc(j[1]) + '</p>' : '') +
    '<div class="btns">' + (KZ.open ? '' : '<button class="btn pri big" data-act="kzans">Tell me!</button>') + kzBtn('j' + ji, j[0] + ' ' + j[1], true) + '<button class="btn big" data-act="kznext">Another one</button></div></div>';
  h += '<h2>Our tree</h2><div class="kz-ev"><div class="kz-em" aria-hidden="true">🎄</div><div class="kz-tx"><p>' + esc(KID_TREE) + '</p></div>' + kzBtn('tree', KID_TREE) + '</div>';
  return h + '</div>';
}
function kidHome() {
  var c = $('kidhome'), p = $('p-home'); if (!c || !p) return;
  var kid = isKid(); p.classList[kid ? 'add' : 'remove']('kidz');
  var h = kid ? kidHomeHtml() : '';
  if (KZ.h === h) return;
  KZ.h = h; c.innerHTML = h;
  if (kid) kzWarm(); else kzStop();
}
/* fetch the recordings for what is on the page now, so a tap plays at once and they are kept for offline */
function kzWarm() {
  Array.prototype.forEach.call(document.querySelectorAll('#kidhome [data-say]'), function (b) {
    var id = b.getAttribute('data-say'), src = kzClip(id, b.getAttribute('data-sayt'));
    if (src && !KZ.urls[id]) { KZ.urls[id] = 'wait'; kzFetch(id, src)['catch'](function () {}); }
  });
}
function kzFetch(id, src) {
  return fetch(src).then(function (r) { if (!r.ok) throw new Error('no clip'); return r.blob(); }).then(function (bl) { if (!bl.size) throw new Error('empty'); return (KZ.urls[id] = URL.createObjectURL(new Blob([bl], { type: 'audio/mpeg' }))); })['catch'](function (e) { delete KZ.urls[id]; throw e; });
}
function kzMark(id) {
  KZ.cur = id;
  Array.prototype.forEach.call(document.querySelectorAll('[data-say]'), function (b) { var on = !!id && b.getAttribute('data-say') === id; b.classList[on ? 'add' : 'remove']('kz-on'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
function kzStop() {
  if (KZ.au) { try { KZ.au.onended = KZ.au.onerror = null; KZ.au.pause(); } catch (e) {} }
  if (window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (e) {} }
  if (KZ.cur) kzMark('');
}
function kzDone(id) { if (KZ.cur !== id) return; kzMark(''); if (id.charAt(0) === 'j' && !KZ.open) { KZ.open = true; kidHome(); } }
function kzSay(id, text) {
  if (KZ.cur === id) { kzStop(); return; }   /* a second tap stops it */
  kzStop(); kzMark(id);
  var src = kzClip(id, text);
  if (!src) { kzSpeak(id, text); return; }
  var a = KZ.au || (KZ.au = new Audio()), url = KZ.urls[id];
  function go(u) {
    if (KZ.cur !== id) return;
    a.onended = function () { kzDone(id); }; a.onerror = function () { if (KZ.cur === id) kzSpeak(id, text); };
    a.src = u; var p = a.play(); if (p && p['catch']) p['catch'](function () { if (KZ.cur === id) kzSpeak(id, text); });
  }
  if (url && url !== 'wait') { go(url); return; }
  /* not here yet: start the player inside this tap (an iPhone lets only a tap start sound), then hand it the recording */
  a.onended = a.onerror = null; a.src = KID_SIL; var p0 = a.play(); if (p0 && p0['catch']) p0['catch'](function () {});
  kzFetch(id, src).then(go, function () { if (KZ.cur === id) kzSpeak(id, text); });
}
function kzSpeak(id, text) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { kzDone(id); return; }
  try {
    var u = new SpeechSynthesisUtterance(text), gb = (speechSynthesis.getVoices() || []).filter(function (v) { return /^en[-_]GB/i.test(v.lang); })[0];
    if (gb) u.voice = gb; u.lang = gb ? gb.lang : 'en-GB'; u.rate = 0.92;
    u.onend = u.onerror = function () { kzDone(id); };
    speechSynthesis.speak(u);
  } catch (e) { kzDone(id); }
}
function kzAct(a) {
  if (a === 'kzans') { KZ.open = true; kidHome(); return true; }
  if (a === 'kznext') { kzStop(); KZ.ji = (kzJoke() + 1) % KID_JOKES.length; KZ.open = false; kidHome(); return true; }
  return false;
}

function funHome() {
  kidHome();
  var c = $('ftcard'), th = treeCard(); if (c && funHome.h !== th) { funHome.h = th; c.innerHTML = th; }
  var r = $('funrow'); if (r && !r.innerHTML) r.innerHTML = '<div class="gs">' + funTiles() + '</div>';
  var s = $('setrow'); if (s) s.innerHTML = '<button class="chip sm' + (SND.on ? ' on' : '') + '" data-act="snd" aria-pressed="' + (SND.on ? 'true' : 'false') + '">' + ico('bell') + 'Sounds ' + (SND.on ? 'on' : 'off') + '</button><button class="chip sm' + (PK.on ? ' on' : '') + '" data-act="pkon" aria-pressed="' + (PK.on ? 'true' : 'false') + '">' + ico('eye') + 'Peekers ' + (PK.on ? 'on' : 'off') + '</button><button class="chip sm' + (get('big', 0) ? ' on' : '') + '" data-act="bigtext" aria-pressed="' + (get('big', 0) ? 'true' : 'false') + '">' + ico('text') + 'Large text ' + (get('big', 0) ? 'on' : 'off') + '</button>';
}
function funShared() {
  if (TAB === 'home') funHome();
  if (GAME === 'tree' && TR.pick < 0) trRender();
  if (GAME === 'nn') nnList();
  if ($('sbpile')) sbClock();
  sbCheck();
}
function funLayerClose(id) {
  if (id === 'fort') ftLeave();
  if (id === 'nn') { humStop(); cancelAnimationFrame(NN.raf); NN.st = 'idle'; }
  if (id === 'tree') { clearTimeout(TR.tagT); funHome(); }
  fxKick();
}
function funTick() {
  if (document.hidden) return;
  funTick.n = funTick.n || 0;
  var td = trDay(); if (funTick.day && funTick.day !== td) { funHome(); if (GAME === 'tree' && TR.pick < 0) trRender(); } funTick.day = td;
  if (FX.on && !FX.raf && !overlayUp()) fxKick();
  if (Date.now() > PK.next) { if (pkCan()) pkShow(); else PK.next = Date.now() + 6000; }
  if ($('sbtime')) sbClock();
  sbCheck();
  if (!get('jk1', 0) && TAB === 'home' && !overlayUp() && ++funTick.n % 12 === 4) { var bn = $('bnum'); bn.classList.remove('wig'); void bn.offsetWidth; bn.classList.add('wig'); }
  pkShare(); pkShareDay();
}
function funInit() {
  fxInit(); cotInit(); snowBtn(); funHome();
  if (FX.on) fxKick();
  setInterval(funTick, 1500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (FX.on) fxKick(); funHome(); setTimeout(sbCheck, 1200); } });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#ftroom') && !e.target.closest('.mini')) trTap(e); });
  ['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function (ev) { if (NN.st === 'scan' && NN.pid != null && ev.pointerId === NN.pid) nnUp(); }); });
  /* hold the snowflake for a blizzard (the same as a shake) */
  var sb = $('snowb'), ht = 0;
  if (sb) { sb.addEventListener('pointerdown', function () { clearTimeout(ht); sb.holding = false; ht = setTimeout(function () { if (FX.on) { sb.holding = true; blizzard(); } }, 650); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { sb.addEventListener(t, function () { clearTimeout(ht); if (sb.holding) { sb.holding = false; snowToggle.held = Date.now(); } }); }); }
  setTimeout(function () { if (PK.on) ['pk-deer.webp', 'pk-snowman.webp', 'pk-hat.webp', 'pk-elf.webp'].forEach(function (f) { var i = new Image(); i.src = 'img/fun/' + f; }); }, 5000);
  setTimeout(sbCheck, 2500);
}

/* ====================================================================
   Fondue night (v31): what we're dipping, pot by pot (FONDUE in data.js), and the family's own ideas.
   An idea is one shared entry, fd:<id> = {n, p, a}; whoever added it (or Nate or Courtenay) can take it off.
   ==================================================================== */
var FD = { pot: '' };
function fdPot(id) { return FONDUE.filter(function (p) { return p.id === id; })[0] || null; }
function fdNorm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function fdIdeas() {
  var a = [], k, v;
  for (k in S.map) if (/^fd:[a-z0-9]{4,24}$/.test(k) && (v = S.map[k][0]) && typeof v === 'object' && typeof v.n === 'string' && v.n.trim() && fdPot(v.p)) a.push({ id: k.slice(3), n: v.n.trim().slice(0, 40), p: v.p, a: String(v.a || '').slice(0, 24), t: +v.c || S.map[k][1] });
  a.sort(function (x, y) { return x.t - y.t; });
  return a;
}
function fdSugHtml() {
  if (!connected()) return '<p class="note">Connect this phone with the family code to see everyone’s ideas and add your own.</p><div class="btns"><button class="btn pri" data-act="family">Connect</button></div>';
  var a = fdIdeas(), mine = me(), boss = mine === 'Nate' || mine === 'Courtenay';
  return a.length ? '<ul class="fdu-sl">' + a.map(function (x) {
    return '<li><div class="fdu-st"><b>' + esc(x.n) + '</b><small>For ' + esc(fdPot(x.p).f) + (x.a ? ' · ' + esc(x.a) : '') + (waitingLong('fd:' + x.id) ? ' · Not shared yet' : '') + '</small></div>' +
      (x.a === mine || boss ? '<button class="fdu-x" data-fddel="' + esc(x.id) + '" aria-label="Take ' + esc(x.n) + ' off the list">' + ico('x') + '</button>' : '') + '</li>';
  }).join('') + '</ul>' : '<p class="note">No ideas yet. Yours can be the first.</p>';
}
function fdSug() { var c = $('fdu-sug'); if (!c) return; var h = fdSugHtml(); if (FD.h !== h || !c.firstChild) { FD.h = h; c.innerHTML = h; } }
function fdPots() { return FONDUE.map(function (p) { return '<button class="chip' + (FD.pot === p.id ? ' on' : '') + '" data-fdpot="' + p.id + '" aria-pressed="' + (FD.pot === p.id) + '"><span aria-hidden="true">' + p.e + '</span> ' + esc(p.name) + '</button>'; }).join(''); }
function fdSheet() {
  FD.pot = '';
  openSheet('<h2>Fondue night</h2><p class="note">Christmas Eve. Fondue is at 4:00, and here is what we’re dipping.</p>' +
    FONDUE.map(function (p) { return '<div class="fdu-pot"><h3><span aria-hidden="true">' + p.e + '</span> ' + esc(p.name) + '</h3><ul class="fdu-l">' + p.items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul></div>'; }).join('') +
    '<h3 class="fdu-h">Ideas from the family</h3><div id="fdu-sug"></div>' +
    (connected() ? '<h3 class="fdu-h">Don’t see something you want to dip?</h3><label class="field"><span>Your idea</span><input id="fd-n" type="text" maxlength="40" autocomplete="off" enterkeyhint="done" placeholder="Pineapple, steak bites, pickles…"></label>' +
      '<p class="fdu-q" id="fd-q">Which pot is it for?</p><div class="chips" id="fd-pots" role="group" aria-labelledby="fd-q">' + fdPots() + '</div>' +
      '<div class="btns"><button class="btn pri big" data-act="fdadd">Add my idea</button></div><p class="small">Shared with the family.</p>' : ''));
  fdSug();
}
function fdAdd() {
  var el = $('fd-n'); if (!el || !connected()) return;
  var n = el.value.replace(/\s+/g, ' ').trim().slice(0, 40), p = fdPot(FD.pot);
  if (!n) { toast('Type what you’d like to dip'); el.focus(); return; }
  if (!p) { toast('Pick the pot it’s for: cheese, butter or chocolate'); return; }
  var k = fdNorm(n);
  if (p.items.some(function (i) { return fdNorm(i) === k; })) { toast('Good news: ' + n + ' is already on the menu'); return; }
  if (fdIdeas().some(function (x) { return x.p === p.id && fdNorm(x.n) === k; })) { toast('Someone already suggested that'); return; }
  put('fd:' + uid(), { n: n, p: p.id, a: me(), c: Date.now() }, true);
  el.value = ''; FD.pot = ''; $('fd-pots').innerHTML = fdPots(); fdSug(); el.blur();
  toast('Added to the ideas');
}
function fdDel(id) {
  var k = 'fd:' + id, was = val(k); if (!was) return;
  put(k, null, true); fdSug();
  toastDo('Taken off', 'Undo', function () { put(k, was, true); fdSug(); });
}
