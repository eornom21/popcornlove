/* ====================================================================
   Build a Snowman (v49): Deck the Wall's room (deck.js, mode 'snow') set
   in a front yard. Roll each snowball by spinning a finger round it,
   stack them, dress him from the trays, name him, and save the picture
   to the family album. Pictures made in Higgsfield (img/snow/).
   No silk top hat, pipe or broom here either: he is our own snowman.
   ==================================================================== */
var SNOW_WALLS = [
  { id: 'dusk', name: 'Evening lights', src: 'img/snow/bg-dusk.jpg', dim: 1 },
  { id: 'morning', name: 'Snowy morning', src: 'img/snow/bg-morning.jpg' }
];
/* id, name, group, default width (share of the scene's width), glows in the evening, 1 = not in the tray (rolled instead) */
var SNOW_ITEMS = [
  ['ball-1', 'Snowball', 'Snowballs', .15, 0, 1], ['ball-2', 'Snowball', 'Snowballs', .15, 0, 1], ['ball-3', 'Snowball', 'Snowballs', .15, 0, 1],
  ['hat-bobble', 'Red bobble hat', 'Hats', .09], ['hat-beanie', 'Striped beanie', 'Hats', .09], ['hat-santa', 'Santa hat', 'Hats', .1], ['hat-trapper', 'Plaid trapper', 'Hats', .1], ['hat-cowboy', 'Cowboy hat', 'Hats', .13],
  ['hat-earmuffs', 'Earmuffs', 'Hats', .11], ['hat-crown', 'Crown', 'Hats', .07], ['hat-bucket', 'Tin bucket', 'Hats', .07], ['hat-cap', 'Ball cap', 'Hats', .09], ['hat-party', 'Party hat', 'Hats', .05],
  ['eyes-coal', 'Coal eyes', 'Faces', .04], ['eyes-button', 'Button eyes', 'Faces', .04], ['eyes-googly', 'Googly eyes', 'Faces', .045], ['brows', 'Twig eyebrows', 'Faces', .045],
  ['nose-carrot', 'Carrot nose', 'Faces', .035], ['nose-stubby', 'Stubby carrot', 'Faces', .02], ['mouth-coal', 'Coal smile', 'Faces', .045], ['mouth-berry', 'Cranberry grin', 'Faces', .05],
  ['stache', 'Pine moustache', 'Faces', .045], ['shades', 'Sunglasses', 'Faces', .065], ['hearts', 'Heart glasses', 'Faces', .065],
  ['scarf-plaid', 'Plaid scarf', 'Scarves', .11], ['scarf-green', 'Striped scarf', 'Scarves', .11], ['scarf-blue', 'Snowflake scarf', 'Scarves', .11], ['scarf-rainbow', 'Rainbow scarf', 'Scarves', .11],
  ['arm-stick', 'Stick arm', 'Arms', .11], ['arm-mitten', 'Mitten arm', 'Arms', .11], ['arm-wave', 'Waving arm', 'Arms', .09],
  ['buttons-coal', 'Coal buttons', 'Outfit', .018], ['buttons-big', 'Big buttons', 'Outfit', .02], ['bowtie', 'Bow tie', 'Outfit', .045], ['necktie', 'Christmas tie', 'Outfit', .03],
  ['lights', 'String of lights', 'Outfit', .13, 1], ['holly', 'Holly', 'Outfit', .03],
  ['dog', 'Snow dog', 'Yard', .08], ['cat', 'Snow cat', 'Yard', .06], ['tree', 'Little tree', 'Yard', .1, 1], ['gifts', 'Presents', 'Yard', .09], ['sled', 'Sled', 'Yard', .16], ['shovel', 'Snow shovel', 'Yard', .055],
  ['skis', 'Skis', 'Yard', .07], ['lantern', 'Lantern', 'Yard', .04, 1], ['candycane', 'Candy cane', 'Yard', .035], ['cardinal', 'Cardinal', 'Yard', .04], ['cocoa', 'Cocoa', 'Yard', .035]
];
/* each picture's height over its width, measured when the pictures were trimmed */
var SN_AR = {'arm-mitten': 0.251, 'arm-stick': 0.318, 'arm-wave': 1.043, 'ball-1': 1.0, 'ball-2': 0.993, 'ball-3': 1.007, 'bowtie': 0.59, 'brows': 0.233, 'buttons-coal': 3.2, 'buttons-big': 3.013, 'candycane': 1.978, 'cardinal': 1.086, 'cat': 1.216, 'cocoa': 1.25, 'dog': 1.165, 'eyes-button': 0.487, 'eyes-coal': 0.41, 'eyes-googly': 0.493, 'gifts': 1.04, 'hat-beanie': 1.252, 'hat-bobble': 1.198, 'hat-bucket': 1.02, 'hat-cap': 0.814, 'hat-cowboy': 0.819, 'hat-crown': 0.829, 'hat-earmuffs': 0.911, 'hat-party': 1.351, 'hat-santa': 0.771, 'hat-trapper': 1.188, 'hearts': 0.547, 'holly': 1.093, 'lantern': 1.555, 'lights': 0.556, 'mouth-berry': 0.426, 'mouth-coal': 0.371, 'necktie': 3.934, 'nose-carrot': 0.581, 'nose-stubby': 1.481, 'scarf-blue': 1.589, 'scarf-green': 1.023, 'scarf-plaid': 1.417, 'scarf-rainbow': 1.229, 'shades': 0.501, 'shovel': 1.756, 'skis': 2.392, 'sled': 0.667, 'stache': 0.335, 'tree': 1.555};
var SN_A = 16 / 9;            /* the scene's width over its height */
var SN_GROUND = .8;          /* where a snowman's bottom rests, as a share of the scene's height */
/* where a thing lands on a snowman that is already standing: [width as a share of the head (or body), how far down the
   head its middle sits, in head heights from the head's middle] */
var SN_FACE = { 'brows': [.5, -.3], 'eyes-coal': [.46, -.16], 'eyes-button': [.46, -.16], 'eyes-googly': [.5, -.16], 'shades': [.72, -.15], 'hearts': [.72, -.15],
  'nose-carrot': [.4, .03], 'nose-stubby': [.2, .03], 'stache': [.5, .17], 'mouth-coal': [.48, .26], 'mouth-berry': [.52, .26] };
var SN_HAT = { 'hat-bobble': [.95, .24], 'hat-beanie': [.95, .24], 'hat-santa': [1.1, .3], 'hat-trapper': [1.08, .4], 'hat-cowboy': [1.5, .3], 'hat-earmuffs': [1.3, .75], 'hat-crown': [.7, .18], 'hat-bucket': [.75, .2], 'hat-cap': [1, .3], 'hat-party': [.5, .12] };
function snIsBall(x) { return x.id.slice(0, 5) === 'ball-'; }
function snHalf(x) { return x.w * (SN_AR[x.id] || 1) * SN_A / 2; }      /* half a thing's height, as a share of the scene's height */
function snBalls() { return DK.items.filter(snIsBall).sort(function (a, b) { return a.y - b.y; }); }   /* top one first */
function snCenter() {
  var st = $('dkstage'), rm = $('dkroom');
  return st && rm && rm.clientWidth ? Math.max(.12, Math.min(.88, (st.clientWidth / 2 - rm.offsetLeft) / rm.clientWidth)) : .5;
}
function snPut(o) { o.x = Math.max(.02, Math.min(.98, o.x)); o.y = Math.max(.02, Math.min(.98, o.y)); o.f = !!o.f; o.r = o.r || 0; DK.items.push(o); DK.sel = DK.items.length - 1; dkSave(); dkRender(); dkTip(); return true; }
/* a thing from the tray goes straight to where it belongs on the snowman (it can still be dragged anywhere) */
function snAdd(it) {
  var b = snBalls(); if (!b.length) return false;
  var id = it[0], g = it[2], head = b[0], body = b[1] || b[0], hh = snHalf(head), bh = snHalf(body), ar = SN_AR[id] || 1, o = { id: id }, n = DK.items.filter(function (x) { return x.id === id; }).length, c;
  function half() { return o.w * ar * SN_A / 2; }
  if (g === 'Hats') { c = SN_HAT[id] || [1, .3]; o.w = head.w * c[0]; o.x = head.x; o.y = head.y - hh - half() + half() * 2 * c[1]; }
  else if (g === 'Faces') { c = SN_FACE[id] || [.5, 0]; o.w = head.w * c[0]; o.x = head.x + (id === 'nose-carrot' ? head.w * .1 : 0); o.y = head.y + hh * 2 * c[1]; }
  else if (g === 'Scarves') { o.w = head.w * 1.12; o.x = head.x; o.y = head.y + hh + half() * 2 * .38; }   /* the loop of the scarf sits at his neck, its tails hang down his front */
  else if (g === 'Arms') {
    var arms = DK.items.filter(function (x) { return x.id.slice(0, 4) === 'arm-'; }).length, left = arms % 2 === 1;
    o.w = body.w * .85; o.f = left; o.x = body.x + (left ? -1 : 1) * (body.w * .4 + o.w * .42); o.y = body.y - bh * .3 - (id === 'arm-wave' ? half() * .7 : 0);
  }
  else if (id === 'lights') { o.w = body.w * 1.02; o.x = body.x; o.y = body.y - bh * .35; }
  else if (id === 'bowtie') { o.w = head.w * .5; o.x = head.x; o.y = head.y + hh * .98; }
  else if (id === 'necktie') { o.w = head.w * .3; o.x = head.x; o.y = head.y + hh * .9 + half(); }
  else if (id === 'holly') { o.w = head.w * .34; o.x = body.x + body.w * .22; o.y = body.y - bh * .45; }
  else if (g === 'Outfit') { o.w = body.w * .15; o.x = body.x; o.y = body.y + bh * .05; }
  else {       /* the yard: on the snow beside him, left and right in turn */
    var low = b[b.length - 1], yard = DK.items.filter(function (x) { var t = dkItem(x.id); return t && t[2] === 'Yard'; }).length, side = yard % 2 ? -1 : 1;
    o.w = it[3]; o.x = low.x + side * (low.w * .62 + o.w * .5 + Math.floor(yard / 2) * .09); if (o.x < .04 || o.x > .96) o.x = .1 + (yard * .17) % .8;
    o.y = Math.min(.97, low.y + snHalf(low)) - half() + n * .01;
  }
  return snPut(o);
}
/* a rolled ball: the first one rests on the snow in the middle of what is on the screen, each one after it sits on
   top of the highest ball, pressed into it a little */
function snPlaceBall(id, w) {
  var b = snBalls(), o = { id: id, w: w, f: false, r: 0 }, h = snHalf(o), at = 0;
  if (b.length) { o.x = b[0].x; o.y = b[0].y - snHalf(b[0]) - h * .7; }
  else { o.x = snCenter(); o.y = SN_GROUND - h; }
  o.y = Math.max(h * .6, o.y);
  DK.items.forEach(function (x, i) { if (snIsBall(x)) at = i + 1; });      /* in front of the balls under it, behind everything he wears */
  DK.items.splice(at, 0, o); DK.sel = -1; dkSave(); dkRender();
  var n = b.length + 1;
  if (n === 1) toast('A fine base! Roll a smaller one for his middle');
  else if (n === 2) toast('Now roll a small one for his head');
  else if (n === 3) { DK.group = 'Faces'; dkGroups(); toast('There he is! Now give him a face'); }
}
function snPickHead(g) {
  return g === 'Snowballs' ? '<button class="dkp sn-rollb" data-act="snroll" aria-label="Roll a snowball"><img src="img/snow/t/ball-1.webp" alt="" draggable="false"><span>Roll a snowball</span></button>' +
    '<p class="sn-how">Spin a finger round and round to roll each ball. A big one, a middle one, then a head.</p>' : '';
}
/* ---------- rolling: spin a finger round the ball and it grows ---------- */
var SN_W0 = .04, SN_TURNS = 5;
/* how big this ball may get: the first up to about a third of the scene's height, each one after it no bigger than
   what still fits under the top of the picture with room for a hat */
function snRollMax() { var b = snBalls(); if (!b.length) return .17; var room = b[0].y - snHalf(b[0]) - .16; return Math.max(.045, Math.min(.17, b[0].w * .8, room / (SN_A * .85))); }
function snRollStart() {
  var el = $('snroll'); if (!el || DK.roll) return;
  if (snBalls().length >= 6) { toast('That’s a lot of snowballs! Take one away to roll another'); return; }
  DK.sel = -1; dkRender(); $('dkhint').style.display = 'none'; $('dkstage').className = 'dkstage sn-rolling';
  DK.roll = { id: 'ball-' + (1 + Math.floor(Math.random() * 3)), abs: 0, rot: 0, last: null, pid: null, tick: 0, max: snRollMax() };
  el.innerHTML = '<div class="sn-rollc" id="snrollc"><span class="sn-ring"><i></i></span><img id="snball" src="img/snow/' + DK.roll.id + '.webp" alt="" draggable="false"></div>' +
    '<p class="sn-tip" id="sntip">Spin your finger round and round the snowball</p>' +
    '<div class="sn-rbtns"><button class="dkb" data-act="snrollx">Cancel</button><button class="dkb gold" data-act="snrollok">' + ico('check') + 'Big enough</button></div>';
  el.className = 'sn-roll on'; snRollDraw();
}
function snRollW() { var r = DK.roll, t = Math.min(1, r.abs / (Math.PI * 2 * SN_TURNS)); return SN_W0 + (r.max - SN_W0) * Math.sqrt(t); }
function snRollDraw() {
  var r = DK.roll, c = $('snrollc'), rm = $('dkroom'); if (!r || !c || !rm) return;
  /* on the screen the ball is drawn larger than it will stand in the yard, so there is something to spin a finger round */
  var st = $('dkstage'), big = Math.min(st.clientWidth, st.clientHeight) * .6, px = Math.max(56, big * (.3 + .7 * snRollW() / .17)); c.style.width = px + 'px'; c.style.height = px + 'px';
  $('snball').style.transform = 'rotate(' + r.rot + 'rad)';
  if (r.abs > 1 && !r.told) { r.told = 1; $('sntip').textContent = 'Keep going! Tap Big enough when he’s the size you want'; c.className = 'sn-rollc go'; }
  if (r.abs >= Math.PI * 2 * SN_TURNS && r.told < 2) { r.told = 2; $('sntip').textContent = 'That’s as big as they come!'; sfx.pop(); }
}
function snRollMove(e) {
  var r = DK.roll, c = $('snrollc'); if (!r || !c || (r.pid !== null && e.pointerId !== r.pid)) return;
  var b = c.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
  if (Math.hypot(dx, dy) < 14) { r.last = null; return; }
  var a = Math.atan2(dy, dx);
  if (r.last !== null) {
    var d = a - r.last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) < 1.2) {
      r.abs += Math.abs(d); r.rot += d;
      if (r.abs - r.tick > 1.1) { r.tick = r.abs; hiss(0.09, { type: 'lowpass', f: 1500, f2: 420, v: 0.13 }); buzz(5); snPuff(e.clientX, e.clientY); }
      snRollDraw();
    }
  }
  r.last = a;
}
function snPuff(x, y) {
  var el = $('snroll'); if (!el) return; var b = el.getBoundingClientRect();
  for (var i = 0; i < 3; i++) { var p = document.createElement('i'); p.className = 'sn-puff'; p.style.left = (x - b.left) + 'px'; p.style.top = (y - b.top) + 'px'; p.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px'); p.style.setProperty('--dy', (-20 - Math.random() * 40) + 'px'); el.appendChild(p); (function (q) { setTimeout(function () { q.remove(); }, 620); })(p); }
}
function snRollEnd(keep) {
  var r = DK.roll, el = $('snroll'); if (!r) return;
  if (keep && r.abs < 2.5) { toast('Spin your finger round him a few more times first'); return; }
  var w = snRollW();
  DK.roll = null; if (el) { el.className = 'sn-roll'; el.innerHTML = ''; } if ($('dkstage')) $('dkstage').className = 'dkstage'; dkRender();
  if (keep) { sfx.thud(); snPlaceBall(r.id, w); }
}
document.addEventListener('pointerdown', function (e) { var r = DK.roll; if (!r || !e.target.closest || !e.target.closest('#snroll') || e.target.closest('button')) return; e.preventDefault(); r.pid = e.pointerId; r.last = null; snRollMove(e); });
document.addEventListener('pointermove', function (e) { if (DK.roll && DK.roll.pid === e.pointerId) { e.preventDefault(); snRollMove(e); } }, { passive: false });
['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function (e) { var r = DK.roll; if (r && r.pid === e.pointerId) { r.pid = null; r.last = null; } }); });
function snAct(a) {
  if (a === 'snroll') snRollStart();
  else if (a === 'snrollok') snRollEnd(true);
  else if (a === 'snrollx') snRollEnd(false);
}
DK_MODES.snow = { key: 'snowman', dir: 'img/snow/', title: 'Build a Snowman', group: 'Snowballs', wallBtn: 'Scene', snow: true, walls: SNOW_WALLS, items: SNOW_ITEMS, pickHead: snPickHead, add: snAdd,
  hint: 'Tap Roll a snowball below, then spin your finger round and round to roll it up.', turn: 'Turn your phone sideways for a bigger yard',
  empty: 'Roll a snowball first', fresh: 'Fresh snow. Build another!', clear: 'Fresh snow', clearAsk: 'Tap Start over again to clear the yard',
  finTitle: 'Name your snowman', finAlt: 'Your finished snowman', finLabel: 'Name tag along the bottom', keep: 'Keep building', keepThis: 'Keep working on this one', again: 'Build another snowman', file: 'snowman.jpg', sigPx: .036,
  sigs: function (w) { return w ? [w + '’s snowman', 'Built by ' + w, 'Merry Christmas from ' + w, ''] : ['Our snowman', 'Merry Christmas!', '']; } };
