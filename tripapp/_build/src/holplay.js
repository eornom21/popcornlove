/* ====================================================================
   One Holiday: the play that came over from the owner's own family app.
   Only the holiday page carries this file (and deck.js, the wall).

     snowballs      sb:<from>:<to> = how many, ever      sv:<to>:<from> = how many of those <to> has seen
                    sd:<from>:<yyyymmdd> = thrown that day                        all three only ever go up
     the note board mb:<id> = {x: words, or q: one of a child's ready-made notes, b: who (the service signs it),
                               k: paper, px, py: where, in thousandths of the board, r: tilt in tenths of a degree}
     the cottage    nothing shared: which lights are on is kept on this phone ('cot')
   ==================================================================== */

/* ---------- sounds, made on the spot (no files), and only ever inside a tap ---------- */
var HSND = { ctx: null, out: null };
function hAc() {
  if (!get('snd', 1)) return null;
  try {
    if (!HSND.ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null; HSND.ctx = new C(); HSND.out = HSND.ctx.createGain(); HSND.out.gain.value = .5; HSND.out.connect(HSND.ctx.destination); }
    if (HSND.ctx.state !== 'running') { if (navigator.userActivation && !navigator.userActivation.isActive) return null; HSND.ctx.resume(); }
    return HSND.ctx;
  } catch (e) { return null; }
}
function hTone(f, d, o) {
  var c = hAc(); if (!c) return; o = o || {};
  try { var t = c.currentTime + (o.t || 0), os = c.createOscillator(), g = c.createGain(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.v || .2, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); os.connect(g); g.connect(HSND.out); os.start(t); os.stop(t + d + .05); } catch (e) {}
}
function hHiss(d, o) {
  var c = hAc(); if (!c) return; o = o || {};
  try { var t = c.currentTime + (o.t || 0), n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), ch = b.getChannelData(0), i; for (i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1; var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + d); f.Q.value = o.q || 1; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.v || .2, t + (o.a || .01)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(g); g.connect(HSND.out); s.start(t); s.stop(t + d + .05); } catch (e) {}
}
var hSfx = {
  bell: function (f) { hTone(f, 1.1, { v: .16 }); hTone(f * 2.76, .5, { v: .05 }); },
  click: function () { hHiss(.03, { f: 2200, q: 2, v: .18 }); hTone(140, .05, { v: .12 }); },
  whoosh: function () { hHiss(.42, { f: 500, f2: 2600, q: 1.2, v: .28, a: .12 }); },
  splat: function () { hHiss(.28, { type: 'lowpass', f: 1800, f2: 300, v: .5 }); hTone(130, .2, { f2: 48, v: .4 }); hHiss(.5, { t: .05, f: 5200, q: .7, v: .06 }); },
  puff: function () { hHiss(.34, { type: 'lowpass', f: 700, f2: 240, v: .26, a: .05 }); },
  twinkle: function () { [1568, 1976, 2349, 3136].forEach(function (f, i) { hTone(f, .32, { t: i * .07, v: .07 }); }); },
  tink: function () { hTone(1760, .08, { v: .1 }); hTone(2640, .3, { t: .09, v: .1 }); },
  down: function () { hTone(660, .16, { f2: 330, v: .12 }); },
  sleigh: function () { for (var i = 0; i < 14; i++) { hHiss(.08, { t: i * .24, f: 7600, q: 7, v: .1 }); hTone(3136 + (i % 3) * 210, .1, { t: i * .24, v: .03 }); } }
};
ACT.setsnd = function (el) { set('snd', +el.getAttribute('data-v')); render(); };
function holSetHtml() { var s = get('snd', 1); return '<div class="field"><span>Sounds</span><div class="chips wrapc"><button class="chip' + (s ? ' on' : '') + '" data-act="setsnd" data-v="1">On</button><button class="chip' + (!s ? ' on' : '') + '" data-act="setsnd" data-v="0">Off</button></div></div>'; }

/* ---------- the painted game tiles: Today, Fun, the kids' pages ---------- */
var HG = {                                /* on Home and the kids' pages; the Games tab is a bookcase (holtabs.js) */
  snow: ['sb', 'Snowball fight', 'Pick someone. Let it fly.'], deck: ['deck', 'Deck the wall', 'Hang it all your way.'], notes: ['notes', 'The note board', 'Pin one up.'], nn: ['nn', 'Naughty or nice?', 'Ask the scanner.'], cards: ['char', 'Party games', 'One phone, whole room.'] };
function hgTile(id, line) { var g = HG[id]; return '<button class="hg" data-act="hol" data-hol="' + id + '"><img src="' + A('img/hol/g/' + g[0] + '.webp') + '" alt="" width="540" height="360"><span><b>' + g[1] + '</b><small>' + esc(line || g[2]) + '</small></span></button>'; }
function hgTiles(ids) { return '<div class="hgs">' + ids.map(function (id) { return hgTile(id, id === 'notes' && connected() ? nbLine() : id === 'snow' && connected() && sbWaiting().length ? 'Duck!' : ''); }).join('') + '</div>'; }

/* ---------- snowball fight: five a phone, a new one packs every three minutes ---------- */
var SB_MAX = 5, SB_EVERY = 180000;
function sbState() {
  var s = get('sbp', null) || { n: SB_MAX, t: Date.now() }, n = Date.now(), add;
  if (s.n < SB_MAX) { add = Math.floor((n - s.t) / SB_EVERY); if (add > 0) { s.n = Math.min(SB_MAX, s.n + add); s.t = s.n >= SB_MAX ? n : s.t + add * SB_EVERY; set('sbp', s); } } else s.t = n;
  return s;
}
function sbLeft(s) { var l = Math.max(0, SB_EVERY - (Date.now() - s.t)); return Math.floor(l / 60000) + ':' + ('0' + Math.floor(l % 60000 / 1000)).slice(-2); }
function sbNum(v) { v = Math.floor(+v); return v > 0 && isFinite(v) ? v : 0; }
function sbRows() {
  var t = {}, d = trDay(); function at(n) { return t[n] = t[n] || { n: n, th: 0, hit: 0, day: 0 }; }
  each('sb:', function (k, v) { var p = k.split(':'); if (p.length === 3 && sbNum(v) && person(p[1]) && person(p[2])) { at(p[1]).th += sbNum(v); at(p[2]).hit += sbNum(v); } });
  each('sd:', function (k, v) { var p = k.split(':'); if (p.length === 3 && p[2] === d && person(p[1])) at(p[1]).day += sbNum(v); });
  return Object.keys(t).map(function (n) { return t[n]; }).sort(function (a, b) { return b.day - a.day || b.th - a.th || b.hit - a.hit; });
}
function sbWaiting() {
  var a = [], m = me(); if (!m) return a;
  each('sb:', function (k, v, t) { var p = k.split(':'); if (p.length !== 3 || p[2] !== m || !person(p[1])) return; var n = sbNum(v) - sbNum(val('sv:' + m + ':' + p[1])); if (n > 0) a.push({ from: p[1], n: n, all: sbNum(v), t: t }); });
  return a.sort(function (p, q) { return p.t - q.t; });
}
function sbDraw() {
  var s = sbState(), rows = sbRows(), h = '<p class="hl-small">Pick someone. The next time they open the app, it splats on their screen with your name on it.</p><div class="sbpile" id="sbpile">' + [0, 1, 2, 3, 4].map(function () { return '<img src="' + A('img/hol/snowball.webp') + '" alt="">'; }).join('') + '</div><p class="hl-say" id="sbtime" role="status"></p>' +
    '<div class="chips wrapc sbwho">' + T.people.filter(function (p) { return p.n !== me(); }).map(function (p) { return '<button class="chip" data-act="sbthrow" data-who="' + esc(p.n) + '">' + esc(shown(p.n)) + '</button>'; }).join('') + '</div>';
  if (rows.length) h += '<div class="card"><table class="rows sbt"><tr><th></th><th>Today</th><th>In all</th><th>Got hit</th></tr>' + rows.map(function (r) { return '<tr><td>' + esc(shown(r.n)) + '</td><td>' + r.day + '</td><td>' + r.th + '</td><td>' + r.hit + '</td></tr>'; }).join('') + '</table></div>';
  holBody(h); sbClock();
}
function sbClock() {
  var e = $('sbtime'); if (!e) return; var s = sbState(), t = s.n >= SB_MAX ? 'All five are packed and ready.' : (s.n ? s.n + ' ready. ' : 'You’re out. ') + 'A new one packs in ' + sbLeft(s) + '.';
  if (e.textContent !== t) e.textContent = t;
  Array.prototype.forEach.call(document.querySelectorAll('#sbpile img'), function (im, i) { im.className = i < s.n ? '' : 'used'; });
}
function sbThrow(to, from) {
  if (!connected() || !to || to === me() || !person(to)) return false;
  var s = sbState(), k = 'sb:' + me() + ':' + to, kd = 'sd:' + me() + ':' + trDay();
  if (s.n < 1) { toast('Out of snowballs. A new one packs in ' + sbLeft(s)); return false; }
  if (s.n >= SB_MAX) s.t = Date.now();
  s.n--; set('sbp', s);
  put(k, sbNum(val(k)) + 1); put(kd, sbNum(val(kd)) + 1); S.fast = Date.now() + 120000;
  hSfx.whoosh(); hbuzz(20);
  var r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : { left: innerWidth / 2 - 20, top: innerHeight * .7, width: 40, height: 40 }, x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, dx = (innerWidth / 2 - x0) * .5 + Math.random() * 80 - 40, b = document.createElement('img');
  b.src = A('img/hol/snowball.webp'); b.className = 'sbfly'; b.alt = ''; b.style.left = (x0 - 28) + 'px'; b.style.top = (y0 - 28) + 'px'; document.body.appendChild(b);
  function off() { if (b.parentNode) b.parentNode.removeChild(b); }
  if (b.animate && !HRM) { b.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + dx * .55 + 'px,' + (-y0 * .62) + 'px) scale(.55) rotate(260deg)', opacity: 1, offset: .6 }, { transform: 'translate(' + dx + 'px,' + (-y0 - 80) + 'px) scale(.18) rotate(520deg)', opacity: .9 }], { duration: 620, easing: 'cubic-bezier(.3,.1,.7,.5)' }).onfinish = off; setTimeout(off, 900); } else setTimeout(off, 200);
  toast(S.local ? 'Snowball away! In a real one, it splats on ' + shown(to) + '’s screen.' : 'Snowball away! ' + shown(to) + ' gets it the next time they open the app.');
  sbClock(); return true;
}
ACT.sbthrow = function (el) { sbThrow(el.getAttribute('data-who'), el); if (HOL.id === 'snow') { HOL.h = ''; var y = $('hol').scrollTop; sbDraw(); $('hol').scrollTop = y; } };
function sbCheck() {
  if (!T || !connected() || $('splat') || document.hidden || typing() || sheetOpen() || (DK && DK.open) || (HOL.id && HOL.id !== 'snow') || $('viewer').className.indexOf('on') > 0 || $('main').hidden) return;       /* it may land on a kid's page, never on a form or a game */
  if (sbCheck.who !== me()) { sbCheck.who = me(); sbCheck.at = Date.now() + (S.local ? 7000 : 2500); }          /* a moment to look around first */
  if (Date.now() < sbCheck.at || (!S.local && Date.now() - S.last > 90000)) return;         /* not synced lately: this phone may be behind on what has been seen */
  var w = sbWaiting(); if (w.length) sbSplat(w[0]);
}
function sbSplat(hit) {
  put('sv:' + me() + ':' + hit.from, hit.all); S.fast = Date.now() + 120000;
  var e = document.createElement('div'), img, started = false; e.className = 'splat'; e.id = 'splat'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'A snowball from ' + shown(hit.from));
  e.innerHTML = '<img class="sbin" src="' + A('img/hol/snowball.webp') + '" alt=""><div class="splw"><img class="spl" src="' + A('img/hol/splat.webp') + '" alt=""></div><div class="spt"><b>Snowball from ' + esc(shown(hit.from)) + '!</b>' + (hit.n > 1 ? '<span>' + (hit.n === 2 ? 'And one more right behind it.' : 'And ' + (hit.n - 1) + ' more right behind it.') + '</span>' : '') + '<div class="btns"><button class="btn gold big" data-act="sbback" data-who="' + esc(hit.from) + '">Throw one back</button><button class="btn big" data-act="sbwipe">Wipe it off</button></div></div>';
  document.body.appendChild(e); img = e.querySelector('.spl');
  function go() { if (started) return; started = true; hSfx.whoosh(); e.classList.add('go'); setTimeout(function () { if (!e.parentNode) return; e.classList.add('hit'); hSfx.splat(); try { if (navigator.userActivation && navigator.userActivation.hasBeenActive) hbuzz([60, 40, 140]); } catch (x) {} }, HRM ? 10 : 430); }
  if (img.complete && img.naturalWidth) go(); else { img.onload = go; setTimeout(go, 1500); }
}
function sbWipe(cb) { var e = $('splat'); if (!e || e.className.indexOf('wipe') > 0) return; e.classList.add('wipe'); hSfx.down(); setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); if (cb) cb(); }, 420); }
ACT.sbwipe = function () { sbWipe(); };
ACT.sbback = function (el) { var w = el.getAttribute('data-who'); sbWipe(function () { sbThrow(w); }); };
setInterval(function () { if (HOL.id === 'snow') sbClock(); if (T && GA()) safely(sbCheck); }, 1000);

/* ---------- the note board: one cork board; a note lands where there is the most room, so it fills up and then piles up ---------- */
/* each paper: file, height over width, the box words go in (left, top, right, bottom as shares of the picture), the ink */
var MB_P = [
  { f: 'n-cream', n: 'Cream', ar: 1.207, b: [.08, .27, .90, .84], ink: '#262a4a' }, { f: 'n-mint', n: 'Mint', ar: 1.107, b: [.08, .20, .92, .88], ink: '#1d3a31' }, { f: 'n-yellow', n: 'Yellow', ar: 1.079, b: [.08, .15, .92, .84], ink: '#2e2a10' },
  { f: 'n-pink', n: 'Pink', ar: 1.261, b: [.08, .34, .92, .93], ink: '#4a1831' }, { f: 'n-kraft', n: 'Gift tag', ar: 1.118, b: [.09, .37, .91, .92], ink: '#24160a' }, { f: 'n-card', n: 'Card', ar: 1.063, b: [.10, .19, .90, .90], ink: '#1f2b4f' }
];
/* what a child's version can pin: a tap, never a keyboard. Add to the end only: a note keeps its place in this list. */
var NB_KID = ['Merry Christmas!', 'I love you!', 'Is it Christmas yet?', 'Santa is coming!', 'Ho ho ho!', 'Save me a cookie!', 'I’ve been so good!', 'Let’s build a snowman!', 'I miss you!', 'Thank you!', 'Best day ever!', 'Come play with me!'];
var NB_MAX = 160, NB = { k: 0, q: 0, shown: null, top: {}, z: 0, view: get('nbv', 'board') };
function nbAll() {
  var a = []; function cl(v, lo, hi) { v = +v || 0; return Math.max(lo, Math.min(hi, v)); }
  each('mb:', function (k, v, t) { if (!v || typeof v !== 'object') return; var x = typeof v.x === 'string' && v.x.trim() ? v.x.trim().slice(0, NB_MAX) : v.q != null ? NB_KID[v.q | 0] || '' : ''; if (x) a.push({ id: k.slice(3), x: x, b: String(v.b || ''), k: cl(Math.floor(v.k), 0, MB_P.length - 1), px: cl(v.px, 0, 1000) / 1000, py: cl(v.py, 0, 1000) / 1000, r: cl(v.r, -90, 90) / 10, t: t }); });
  return a.sort(function (p, q) { return p.t - q.t || (p.id < q.id ? -1 : 1); });
}
function nbNew() { var s = get('nbseen', 0), m = me(); return nbAll().filter(function (n) { return n.t > s && n.b !== m; }).length; }
function nbLine() { var a = nbAll().length, n = nbNew(); return n ? n + ' new' : a ? a + (a === 1 ? ' note' : ' notes') : 'Pin the first one.'; }
function nbWhen(t) { var d = new Date(t), h = d.getHours(); return MO[d.getMonth()] + ' ' + d.getDate() + ', ' + (h % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + (h < 12 ? ' am' : ' pm'); }
/* the biggest handwriting (in shares of the paper's width) that still fits the words in the paper's box */
function nbFont(t, k) {
  var p = MB_P[k], bw = (p.b[2] - p.b[0]) * 100, bh = (p.b[3] - p.b[1]) * p.ar * 100 - 11, words = t.split(/\s+/), fs, cpl, lines, len, i, w;
  for (fs = 19; fs > 6.5; fs -= .5) { cpl = Math.max(1, Math.floor(bw / (fs * .43))); lines = 1; len = 0; for (i = 0; i < words.length; i++) { w = words[i].length; if (w > cpl) { lines += Math.ceil(w / cpl) - (len ? 0 : 1); len = w % cpl; continue; } if (len && len + 1 + w > cpl) { lines++; len = w; } else len += (len ? 1 : 0) + w; } if (lines * fs * 1.06 <= bh) break; }
  return fs;
}
function nbNote(n, big, i, fresh) {
  var p = MB_P[n.k], tag = big ? 'div' : 'button';
  return '<' + tag + ' class="mb-n' + (big ? ' mb-big' : '') + (fresh ? ' mb-new' : '') + '"' + (big ? '' : ' data-act="nbopen" data-id="' + esc(n.id) + '" style="--x:' + n.px.toFixed(3) + ';--y:' + n.py.toFixed(3) + ';--r:' + n.r.toFixed(1) + 'deg;--ar:' + p.ar + ';z-index:' + (NB.top[n.id] || i + 1) + (fresh ? ';animation-delay:' + (fresh * .14).toFixed(2) + 's' : '') + '" aria-label="' + esc('Note from ' + shown(n.b) + ': ' + n.x) + '"') + '>' +
    '<span class="mb-p" style="aspect-ratio:1/' + p.ar + '"><img src="' + A('img/hol/notes/' + p.f + '.webp') + '" alt="" draggable="false"><span class="mb-in" style="left:' + p.b[0] * 100 + '%;top:' + p.b[1] * 100 + '%;right:' + (100 - p.b[2] * 100).toFixed(1) + '%;bottom:' + (100 - p.b[3] * 100).toFixed(1) + '%;color:' + p.ink + '"><span class="mb-t" style="font-size:' + nbFont(n.x, n.k) + 'cqw">' + esc(n.x) + '</span><span class="mb-s"><b>' + esc(n.b ? shown(n.b) : '') + '</b>' + (n.t ? ' ' + esc(nbWhen(n.t)) : '') + (n.id && waitingLong('mb:' + n.id) ? ' (not shared yet)' : '') + '</span></span></span></' + tag + '>';
}
function nbBar(photos) { return '<div class="mb-bar"><div class="mb-seg" role="group" aria-label="Show">' + [['board', 'Board'], ['list', photos ? 'List' : 'Every note']].concat(photos ? [['photos', 'Photos']] : []).map(function (v) { return '<button data-act="nbview" data-v="' + v[0] + '" aria-pressed="' + (NB.view === v[0]) + '" class="' + (NB.view === v[0] ? 'on' : '') + '">' + v[1] + '</button>'; }).join('') + '</div>' + (photos && NB.view === 'photos' ? '' : '<button class="btn gold mb-w" data-act="nbwrite">' + ico('pencil') + '<span>Pin a note</span></button>') + '</div>'; }
function nbBare(h) { return h.replace(/ mb-new"/g, '"').replace(/;animation-delay:[\d.]+s/g, ''); }
function nbHtml() {
  var all = nbAll(), seen = get('nbseen', 0), m = me(), first = !NB.shown, f = 0, mx = seen, h;
  if (first) NB.shown = {};
  if (NB.view === 'list') h = all.length ? '<ul class="mb-l">' + all.slice().reverse().map(function (n) { return '<li><button class="mb-li mb-c' + n.k + '" data-act="nbopen" data-id="' + esc(n.id) + '" style="color:' + MB_P[n.k].ink + '"><span class="mb-lt">' + esc(n.x) + '</span><span class="mb-ls"><b>' + esc(shown(n.b)) + '</b> ' + esc(nbWhen(n.t)) + '</span></button></li>'; }).join('') + '</ul>' : '<p class="mb-lk">No notes yet. Pin the first one.</p>';
  else h = '<div class="mb-wrap"><div class="mb-frame"><div class="mb-board">' + (all.length ? all.map(function (n, i) { var nu = !HRM && f < 8 && (first ? n.t > seen && n.b !== m : !NB.shown[n.id]) ? ++f : 0; return nbNote(n, false, i, nu); }).join('') : '<div class="mb-hint">' + nbNote({ id: '', x: 'Nobody has pinned a note yet. Be the first!', b: '', k: 0, t: 0 }, true) + '</div>') + '</div></div><img class="mb-gar" src="' + A('img/hol/notes/garland.webp') + '" alt="" draggable="false"></div>';
  all.forEach(function (n) { NB.shown[n.id] = 1; if (n.t > mx) mx = n.t; }); if (mx > seen) set('nbseen', mx);
  return h;
}
function nbDraw() {           /* on the Family tab, or (from a kid's page) over everything */
  if (HOL.id !== 'notes') { if (TAB === 'board') render(); return; }
  if (NB.view === 'photos') NB.view = 'board';
  var h = nbBar() + nbHtml(), bare = nbBare(h), y = $('hol').scrollTop; if (NB.h === bare && HOL.h) return;
  NB.h = bare; HOL.h = ''; holBody(h); $('hol').scrollTop = y;
}
ACT.nbview = function (el) { NB.view = el.getAttribute('data-v'); set('nbv', NB.view); NB.h = ''; nbDraw(); };
function nbSpot() {          /* where a new note goes: the spot that covers the least, newer notes counting more */
  var all = nbAll(), L = all.length, nw = .36, R = 1.3, nh = nw * 1.15, best = [.5, .3], bs = 1e9, i, j, x, y, s, n;
  for (i = 0; i < 60; i++) { x = Math.random(); y = Math.random(); s = Math.random() * .002; for (j = 0; j < L; j++) { n = all[j]; s += Math.max(0, nw - Math.abs(x - n.px) * (1 - nw)) * Math.max(0, nh - Math.abs(y - n.py) * (R - nh)) * (1 + 3 * (j + 1) / L); } if (s < bs) { bs = s; best = [x, y]; } }
  return best;
}
ACT.nbwrite = function () {
  if (!connected()) { ACT.family(); return; }
  NB.k = Math.min(MB_P.length - 1, Math.max(0, get('nbk', Math.floor(Math.random() * MB_P.length)) | 0)); NB.q = 0;
  openSheet('<h2>Pin a note</h2><div class="mb-cork"><div class="mb-prev" id="mbprev"></div></div>' +
    (canType() ? '<label class="field"><span>Your note</span><textarea id="mb-t" maxlength="' + NB_MAX + '" rows="3" placeholder="Merry Christmas, everybody!"></textarea></label><p class="mb-cnt" id="mb-cnt" aria-live="polite"></p>' : '<div class="field"><span>What should it say?</span><div class="chips wrapc">' + NB_KID.map(function (t, i) { return '<button class="chip" data-act="nbq" data-q="' + i + '">' + esc(t) + '</button>'; }).join('') + '</div></div>') +
    '<p class="mb-q" id="mb-q">Paper</p><div class="mb-sw" role="radiogroup" aria-labelledby="mb-q">' + MB_P.map(function (p, i) { return '<button role="radio" data-act="nbk" data-k="' + i + '" aria-checked="false" aria-label="' + p.n + '"><img src="' + A('img/hol/notes/' + p.f + '.webp') + '" alt="" draggable="false"></button>'; }).join('') + '</div><div class="btns"><button class="btn pri big wide" data-act="nbpost">Pin it to the board</button></div>', true);
  if ($('mb-t')) $('mb-t').addEventListener('input', nbPrev);
  nbPrev();
};
function nbWords() { return canType() ? ($('mb-t') ? $('mb-t').value.replace(/\s+/g, ' ').trim().slice(0, NB_MAX) : '') : NB_KID[NB.q]; }
function nbPrev() {
  var pv = $('mbprev'), t = nbWords(), left; if (!pv) return;
  pv.innerHTML = nbNote({ id: '', x: t || 'Your note goes here', b: me(), k: NB.k, t: Date.now() }, true); pv.classList[t ? 'remove' : 'add']('mb-ph');
  if ($('mb-cnt')) { left = NB_MAX - $('mb-t').value.length; $('mb-cnt').textContent = left <= 30 ? left + ' letters left' : ''; }
  Array.prototype.forEach.call(document.querySelectorAll('.mb-sw [data-k]'), function (b) { b.setAttribute('aria-checked', String(+b.getAttribute('data-k') === NB.k)); });
  Array.prototype.forEach.call(document.querySelectorAll('#sheet-c [data-act="nbq"]'), function (b) { b.className = 'chip' + (+b.getAttribute('data-q') === NB.q ? ' on' : ''); });
}
ACT.nbk = function (el) { NB.k = +el.getAttribute('data-k'); set('nbk', NB.k); nbPrev(); };
ACT.nbq = function (el) { NB.q = +el.getAttribute('data-q'); nbPrev(); };
ACT.nbpost = function () {
  var t = nbWords(), at = nbSpot(), id = uid(), o; if (!t) { toast('Write something first'); return; }
  o = { b: me(), k: NB.k, px: Math.round(at[0] * 1000), py: Math.round(at[1] * 1000), r: Math.round(Math.random() * 120 - 60) }; if (canType()) o.x = t; else o.q = NB.q;
  closeSheet(); NB.view = 'board'; set('nbv', 'board'); NB.h = ''; put('mb:' + id, o, true);
  if (HOL.id !== 'notes' && TAB !== 'board') holOpen('notes'); else nbDraw();
  var el = document.querySelector('.mb-n[data-id="' + id + '"]'); if (el) try { el.scrollIntoView({ block: 'center', behavior: HRM ? 'auto' : 'smooth' }); } catch (e) {}
  hSfx.click(); hbuzz(12); toast('Pinned to the board');
};
ACT.nbopen = function (el) {
  var id = el.getAttribute('data-id'), n = nbAll().filter(function (x) { return x.id === id; })[0]; if (!n) return;
  NB.top[id] = 1000 + (++NB.z); if (el.className.indexOf('mb-n') === 0) el.style.zIndex = NB.top[id];
  openSheet('<h2>From ' + esc(shown(n.b)) + '</h2><div class="mb-cork mb-rd">' + nbNote(n, true) + '</div><div class="btns"><button class="btn pri big" data-act="nbwrite">Pin a note</button>' + (n.b === me() || isLead() ? '<button class="btn line big" data-act="nbdel" data-id="' + esc(id) + '">' + ico('trash') + 'Take it down</button>' : '') + '</div>');
};
ACT.nbdel = function (el) { var k = 'mb:' + el.getAttribute('data-id'), v = val(k); closeSheet(); if (!v) return; put(k, null, true); nbDraw(); if (v.b === me()) toastDo('Taken down', 'Undo', function () { put(k, v, true); nbDraw(); }); else toast('Taken down'); };

/* ---------- the cottage in the header: tap the windows, the lamppost, the tree or the chimney and that one wakes up.
   The header starts as the unlit painting; each light is a cut-out of the lit one laid over it. All four: a sleigh crosses the sky. ---------- */
var COT = get('cot', null) || { win: 0, lamp: 0, tree: 0, chim: 0 };
var COT_AT = { win: [34.8125, 18.0791, 59.8125, 81.6384], lamp: [24.875, 24.3879, 29.25, 75.6121], tree: [72.375, 14.1243, 27.625, 85.8757] };      /* percent of the painting: left, top, width, height */
var COT_HS = { chim: [73, 0, 14, 31, 'The chimney'], win: [43, 31, 42, 33, 'The cottage windows'], lamp: [32.5, 42, 12.5, 35, 'The lamppost'], tree: [85, 24, 15, 52, 'The Christmas tree'] };
var COT_GLOW = [[50.1, 54.4, 7], [80.9, 54.1, 9], [51.4, 40.6, 4], [67.3, 37.2, 4.4], [61.3, 45.9, 4.4]];
function cotN() { return (COT.win ? 1 : 0) + (COT.lamp ? 1 : 0) + (COT.tree ? 1 : 0) + (COT.chim ? 1 : 0); }
function cotOn() { return T && T.theme && T.theme.key === 'xmas' && !T.theme.hero; }
function scFit() {        /* keeps the lights on the painting: the same sum as .top .scene's object-fit: cover and object-position */
  var t = $('top'), o = $('sco'); if (!o || !t.clientWidth) return; var W = t.clientWidth, H = t.clientHeight, s = Math.max(W / 1280, H / 850), w = 1280 * s, h = 850 * s;
  o.style.left = ((W - w) / 2) + 'px'; o.style.top = ((H - h) * (/(^| )slim( |$)/.test(t.className) ? .12 : .62)) + 'px'; o.style.width = w + 'px'; o.style.height = h + 'px';
}
function cotInit() {
  if (!cotOn() || $('sco')) return;
  var o = document.createElement('div'), k, a, h = '<img class="full" id="sc-lit" alt="">'; o.id = 'sco'; o.className = 'sco';
  for (k in COT_AT) { a = COT_AT[k]; h += '<img class="ml ' + k + '" id="lit-' + k + '" alt="" style="left:' + a[0] + '%;top:' + a[1] + '%;width:' + a[2] + '%;height:' + a[3] + '%">'; }
  h += '<img class="smoke" id="sc-smoke" alt="" style="left:74.095%;top:0;width:16.9683%;height:18.0579%"><img class="twk" id="sc-twk" alt="" style="left:79.1855%;top:23.8501%;width:20.8145%;height:48.552%">';
  COT_GLOW.forEach(function (g, i) { h += '<i class="cglow gw" style="left:' + g[0] + '%;top:' + g[1] + '%;width:' + g[2] + '%;animation-delay:-' + (i * .53).toFixed(2) + 's"></i>'; });
  h += '<i class="cglow gl" style="left:39.7%;top:50.8%;width:7%"></i><i class="bloom"></i><img class="sleigh" id="sc-sleigh" alt="">';
  for (k in COT_HS) { a = COT_HS[k]; h += '<button class="cot-h" data-act="cot" data-cot="' + k + '" aria-label="' + a[4] + '" style="left:' + a[0] + '%;top:' + a[1] + '%;width:' + a[2] + '%;height:' + a[3] + '%"><i class="cot-i"></i></button>'; }
  o.innerHTML = h; $('hero').parentNode.appendChild(o); $('top').classList.add('cot');
  if (!cotN() && !get('cotdone', 0)) { var tip = document.createElement('div'); tip.id = 'cottip'; tip.className = 'cot-tip'; tip.textContent = 'Psst. Tap the cottage'; $('top').appendChild(tip); }
  if (window.ResizeObserver) new ResizeObserver(scFit).observe($('top')); else window.addEventListener('resize', scFit);
  scFit(); cotApply(); cotLoad();
}
function cotLoad() { if (COT.win && COT.lamp && COT.tree && $('sc-lit').getAttribute('src')) return; ['win', 'lamp', 'tree'].forEach(function (k) { var e = $('lit-' + k); if (!e.getAttribute('src')) e.src = A('img/hol/cot/lit-' + k + '.webp'); }); }
function cotApply() {
  var o = $('sco'); if (!o) return; var lights = COT.win && COT.lamp && COT.tree, n = cotN(), l = $('sc-lit'), off = A('img/hol/cot/off.jpg');
  if ($('hero').getAttribute('src') !== off) $('hero').src = off;
  o.className = 'sco' + (COT.win ? ' on-win' : '') + (COT.lamp ? ' on-lamp' : '') + (COT.tree ? ' on-tree' : '') + (COT.chim ? ' on-chim' : '') + (get('cotdone', 0) ? ' done' : '');
  Array.prototype.forEach.call(o.querySelectorAll('.cot-h'), function (b) { b.setAttribute('aria-pressed', COT[b.getAttribute('data-cot')] ? 'true' : 'false'); });
  if (n >= 2 && !l.getAttribute('src')) l.src = A('img/hol/cot/lit.jpg');
  l.className = 'full' + (lights ? ' on' : '');
  if (COT.chim && !$('sc-smoke').getAttribute('src')) $('sc-smoke').src = A('img/hol/cot/' + (HRM ? 'smoke-s.webp' : 'smoke.webp'));
  if (COT.tree && !HRM && !$('sc-twk').getAttribute('src')) $('sc-twk').src = A('img/hol/cot/twinkle.webp');
}
ACT.cot = function (el) {
  var k = el.getAttribute('data-cot'), on = COT[k] = COT[k] ? 0 : 1, first = !get('cotdone', 0), o = $('sco'), e, left;
  set('cot', COT); cotLoad(); hbuzz(12); if ($('cottip')) $('cottip').hidden = true;
  if (k === 'chim') { if (on) hSfx.puff(); else hSfx.down(); }
  else if (k === 'win') { if (on) { hSfx.bell(659.25); cotApply(); o.classList.add('bl'); } else hSfx.click(); }
  else if (k === 'lamp') { if (on) { hSfx.tink(); e = $('lit-lamp'); e.classList.remove('flk'); void e.offsetWidth; e.classList.add('flk'); } else hSfx.click(); }
  else if (on) hSfx.twinkle(); else hSfx.down();
  cotApply(); if (k === 'win' && on) { void o.offsetWidth; o.classList.add('bl'); }
  clearTimeout(ACT.cot.t); left = 4 - cotN();
  if (!left) { set('cotdone', 1); o.classList.add('done'); setTimeout(function () { cotSleigh(); }, 1100); toast(first ? 'The whole cottage is awake. Look up!' : 'All lit up. Look up!'); }
  else if (left === 4) ACT.cot.t = setTimeout(function () { if (!cotN()) { cotSleigh(); toast('Shh. He only comes when everyone’s asleep.'); } }, 1700);
  else if (first && on) toast({ win: 'Somebody’s home.', lamp: 'The lamp’s lit.', tree: 'The tree’s twinkling.', chim: 'The fire’s going.' }[k] + ' ' + (left === 1 ? 'One more to find.' : left + ' more to find.'));
};
function cotSleigh() {
  var s = $('sc-sleigh'); if (!s || cotSleigh.busy) return; cotSleigh.busy = 1;
  function go() { hSfx.sleigh(); s.className = 'sleigh fly'; setTimeout(function () { s.className = 'sleigh'; cotSleigh.busy = 0; }, 6000); }
  if (s.getAttribute('src')) go(); else { s.onload = go; s.onerror = function () { cotSleigh.busy = 0; }; s.src = A('img/hol/sleigh.webp'); }
}

/* what holiday.js opens by name */
var HOL_X = { snow: sbDraw, notes: nbDraw };
