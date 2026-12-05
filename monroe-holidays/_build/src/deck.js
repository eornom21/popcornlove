/* ====================================================================
   Deck the Wall: decorate a real-looking fireplace wall by dragging
   decorations onto it, then save the picture to the family album.
   Pictures made in Higgsfield (img/deck/). Positions are fractions of
   the wall picture, so a design looks the same on a phone or the iPad.
   ==================================================================== */
var DECK_WALLS = [
  { id: 'white', name: 'White bookcases', src: 'img/deck/bg-white.jpg', fire: [.484, .64, .07, .1], live: ['img/deck/fire-white.webp', .3958, .5185, .1875, .2593] },
  { id: 'stone', name: 'Stone farmhouse', src: 'img/deck/bg-stone.jpg', fire: [.49, .56, .07, .1], live: ['img/deck/fire-stone.webp', .3906, .4296, .201, .2778] }
];
/* id, name, group, default width (share of the wall's width), glows in cozy mode */
var DECK_ITEMS = [
  ['stocking-red', 'Red velvet stocking', 'Stockings', .065], ['stocking-plaid', 'Plaid stocking', 'Stockings', .065], ['stocking-knit', 'Knit stocking', 'Stockings', .065], ['stocking-green', 'Green velvet stocking', 'Stockings', .065],
  ['garland', 'Mantel garland with lights', 'Greenery', .4, 1], ['swag', 'Shelf swag', 'Greenery', .14], ['wreath', 'Wreath', 'Greenery', .13], ['holly', 'Holly', 'Greenery', .06], ['mistletoe', 'Mistletoe', 'Greenery', .05], ['poinsettia', 'Poinsettia', 'Greenery', .08],
  ['tree', 'Christmas tree', 'Tree and gifts', .22, 1], ['tabletree', 'Tabletop tree', 'Tree and gifts', .07, 1], ['presents', 'Presents', 'Tree and gifts', .13], ['sled', 'Wooden sled', 'Tree and gifts', .12], ['blanket', 'Blanket basket', 'Tree and gifts', .09], ['birch', 'Birch logs', 'Tree and gifts', .09],
  ['bow-red', 'Red bow', 'Bows and lights', .06], ['bow-gold', 'Gold bow', 'Bows and lights', .06], ['lights', 'String lights', 'Bows and lights', .3, 1], ['star', 'Marquee star', 'Bows and lights', .08, 1], ['bells', 'Jingle bells', 'Bows and lights', .05], ['ornaments', 'Ornament cluster', 'Bows and lights', .06],
  ['candlesticks', 'Brass candlesticks', 'On the mantel', .05, 1], ['lantern', 'Lantern', 'On the mantel', .05, 1], ['doughbowl', 'Candle bowl', 'On the mantel', .1, 1], ['nutcracker', 'Nutcracker', 'On the mantel', .045], ['santa', 'Santa figure', 'On the mantel', .05], ['reindeer', 'Birch reindeer', 'On the mantel', .07], ['village', 'Village house', 'On the mantel', .06, 1], ['snowglobe', 'Snow globe', 'On the mantel', .045], ['teddy', 'Teddy bear', 'On the mantel', .06], ['cardinal', 'Cardinal', 'On the mantel', .05],
  ['cookies', 'Cookies for Santa', 'Treats', .07], ['cocoa', 'Hot cocoa', 'Treats', .07], ['candycanes', 'Candy cane jar', 'Treats', .045], ['gingerbread', 'Gingerbread house', 'Treats', .08],
  /* signs (v34, Nate: "signs you can put up with xmas sayings... and be sure there is one that says Say Shalom"). The lettering is in the picture: read it before adding one. */
  ['sign-deck', 'Deck the Halls', 'Signs', .15], ['sign-jingle', 'Jingle Bells', 'Signs', .14], ['sign-snow', 'Let It Snow', 'Signs', .14], ['sign-merry', 'Merry & Bright', 'Signs', .14], ['sign-joy', 'Joy to the World', 'Signs', .1], ['sign-falala', 'Fa La La La La', 'Signs', .2], ['sign-hoho', 'Ho Ho Ho', 'Signs', .05], ['sign-santa', 'Santa Stop Here', 'Signs', .15], ['sign-believe', 'Believe', 'Signs', .14], ['sign-shalom', 'Say Shalom', 'Signs', .14]
];
var DK = { wall: 'white', items: [], sel: -1, drag: null, cozy: false, group: 'Stockings', imgs: {}, open: false };
function dkItem(id) { for (var i = 0; i < DECK_ITEMS.length; i++) if (DECK_ITEMS[i][0] === id) return DECK_ITEMS[i]; return null; }
function dkLoad() { var s = get('deck', null); if (s && s.items) { DK.wall = s.wall || 'white'; DK.items = s.items.filter(function (x) { return dkItem(x.id); }); DK.cozy = !!s.cozy; } }
function dkSave() { set('deck', { wall: DK.wall, items: DK.items, cozy: DK.cozy }); }
function dkWall() { for (var i = 0; i < DECK_WALLS.length; i++) if (DECK_WALLS[i].id === DK.wall) return DECK_WALLS[i]; return DECK_WALLS[0]; }
function deckOpen() {
  dkLoad(); DK.open = true; DK.sel = -1;
  var d = $('deck');
  d.innerHTML = '<div class="dkbar"><button class="dkx" data-act="deckclose" aria-label="Close">' + ico('x') + '</button><b>Deck the Wall</b><span class="grow"></span>' +
    '<button class="dkb" data-act="dkwall">' + ico('wall') + 'Wall</button><button class="dkb' + (DK.cozy ? ' on' : '') + '" data-act="dkcozy" aria-pressed="' + !!DK.cozy + '">' + ico('candle') + 'Cozy lights</button><button class="dkb" data-act="dkclear">Start over</button><button class="dkb gold" data-act="dksave">' + ico('camera') + 'Save to album</button></div>' +
    '<div class="dkstage" id="dkstage"><div class="dkroom" id="dkroom"><img class="dkbg" id="dkbg" alt="" draggable="false"><div class="dkdim"></div><img class="dklive" id="dklive" alt="" draggable="false"><div class="dkfire" id="dkfire"></div><div id="dkitems"></div></div><div class="dkhint" id="dkhint">Tap a decoration below to add it, then drag it into place. Pinch or use the size slider to resize.</div><div class="dkturn">Turn your phone sideways for a bigger wall</div></div>' +
    '<div class="dkedit" id="dkedit"></div>' +
    '<div class="dktray"><div class="dkgroups" id="dkgroups"></div><div class="dkpick" id="dkpick"></div></div>';
  d.className = 'deck on'; focIn(d, 'deck');
  $('dkbg').onload = dkLayout; $('dkbg').src = dkWall().src;
  dkGroups(); dkRender();
}
function deckClose() { DK.open = false; $('deck').className = 'deck'; $('deck').innerHTML = ''; focOut('deck'); }
function dkGroups() {
  var gs = []; DECK_ITEMS.forEach(function (x) { if (gs.indexOf(x[2]) < 0) gs.push(x[2]); });
  $('dkgroups').innerHTML = gs.map(function (g) { return '<button class="dkg' + (g === DK.group ? ' on' : '') + '" data-dkg="' + esc(g) + '">' + esc(g) + '</button>'; }).join('');
  $('dkpick').innerHTML = DECK_ITEMS.filter(function (x) { return x[2] === DK.group; }).map(function (x) {
    return '<button class="dkp" data-dkadd="' + x[0] + '" aria-label="Add ' + esc(x[1]) + '"><img src="img/deck/t/' + x[0] + '.webp" alt="" draggable="false"><span>' + esc(x[1]) + '</span></button>';
  }).join('');
}
/* fit the wall picture inside the stage, keeping its shape */
function dkLayout() {
  var st = $('dkstage'), im = $('dkbg'), rm = $('dkroom'); if (!st || !im || !im.naturalWidth) return;
  var W = st.clientWidth, H = st.clientHeight, r = im.naturalWidth / im.naturalHeight, w = W, h = W / r;
  if (h > H) { h = H; w = H * r; }
  rm.style.width = w + 'px'; rm.style.height = h + 'px'; rm.style.left = (W - w) / 2 + 'px'; rm.style.top = (H - h) / 2 + 'px';
  rm.className = 'dkroom' + (DK.cozy ? ' cozy' : '');
  /* the burning fire: a looping picture cut from the same video the wall picture is a frame of, laid over the firebox */
  var lv = dkWall().live, le = $('dklive');
  if (le && lv) { if (!le.dkw) { le.dkw = 1; le.addEventListener('load', function () { DK.fire = 'ok ' + le.naturalWidth + 'x' + le.naturalHeight; }); le.addEventListener('error', function () { DK.fire = 'failed'; }); } if (le.getAttribute('src') !== lv[0]) { DK.fire = 'loading'; le.src = lv[0]; } le.style.left = lv[1] * 100 + '%'; le.style.top = lv[2] * 100 + '%'; le.style.width = lv[3] * 100 + '%'; le.style.height = lv[4] * 100 + '%'; }
  var f = dkWall().fire, fe = $('dkfire'); if (f && fe) { fe.style.left = (f[0] - f[2]) * 100 + '%'; fe.style.top = (f[1] - f[3]) * 100 + '%'; fe.style.width = f[2] * 200 + '%'; fe.style.height = f[3] * 200 + '%'; }
  dkRender();
}
window.addEventListener('resize', function () { if (DK.open) dkLayout(); });
function dkRender() {
  var rm = $('dkroom'), box = $('dkitems'); if (!rm || !box) return;
  var W = rm.clientWidth, H = rm.clientHeight;
  box.innerHTML = DK.items.map(function (x, i) {
    var it = dkItem(x.id), glow = DK.cozy && it[4];
    return '<img class="dki' + (i === DK.sel ? ' sel' : '') + (glow ? ' glow' : '') + '" data-dki="' + i + '" src="img/deck/' + x.id + '.webp" alt="" draggable="false" style="left:' + (x.x * W) + 'px;top:' + (x.y * H) + 'px;width:' + (x.w * W) + 'px;transform:translate(-50%,-50%) scaleX(' + (x.f ? -1 : 1) + ')">';
  }).join('');
  $('dkhint').style.display = DK.items.length ? 'none' : 'block';
  dkEditBar();
}
function dkEditBar() {
  var e = $('dkedit'), x = DK.items[DK.sel]; if (!e) return;
  if (!x) { e.className = 'dkedit'; e.innerHTML = ''; return; }
  e.className = 'dkedit on';
  e.innerHTML = '<span class="dkn">' + esc(dkItem(x.id)[1]) + '</span><label class="dks">Size <input type="range" id="dksize" min="2" max="70" step=".5" value="' + (x.w * 100).toFixed(1) + '"></label>' +
    '<button class="dkb" data-act="dkflip">' + ico('flip') + 'Flip</button><button class="dkb" data-act="dkfront">' + ico('up') + 'Front</button><button class="dkb" data-act="dkback">' + ico('down') + 'Back</button><button class="dkb" data-act="dkcopy">' + ico('copy') + 'Copy</button><button class="dkb" data-act="dkdel">' + ico('trash') + 'Remove</button><button class="dkb" data-act="dkdone">Done</button>';
}
function dkAdd(id) {
  var it = dkItem(id); if (!it) return;
  // stagger new things a little so a second stocking doesn't land on the first
  var n = DK.items.filter(function (x) { return x.id === id; }).length;
  DK.items.push({ id: id, x: Math.min(.9, .5 + n * .06), y: .45 + (n % 3) * .03, w: it[3], f: false });
  DK.sel = DK.items.length - 1; dkSave(); dkRender();
}
function dkSel(i) { DK.sel = i; dkRender(); }
/* dragging and pinching */
var DKP = {};
function dkDown(e) {
  var t = e.target.closest && e.target.closest('[data-dki]'), rm = $('dkroom');
  if (!rm) return;
  if (!t) { if (e.target.closest('#dkroom')) { DK.sel = -1; dkRender(); } return; }
  e.preventDefault();
  var i = +t.getAttribute('data-dki');
  DKP[e.pointerId] = { x: e.clientX, y: e.clientY };
  if (DK.sel !== i) { DK.sel = i; dkRender(); }
  var x = DK.items[i], ids = Object.keys(DKP);
  if (ids.length === 1) DK.drag = { i: i, sx: e.clientX, sy: e.clientY, ox: x.x, oy: x.y };
  else if (ids.length === 2) { var a = DKP[ids[0]], b = DKP[ids[1]]; DK.drag = { i: i, pinch: Math.hypot(a.x - b.x, a.y - b.y), ow: x.w }; }
  try { rm.setPointerCapture(e.pointerId); } catch (err) {}
}
function dkMove(e) {
  if (!DK.drag || !DKP[e.pointerId]) return;
  e.preventDefault();
  DKP[e.pointerId] = { x: e.clientX, y: e.clientY };
  var rm = $('dkroom'), x = DK.items[DK.drag.i], ids = Object.keys(DKP); if (!x) return;
  if (DK.drag.pinch && ids.length >= 2) { var a = DKP[ids[0]], b = DKP[ids[1]]; x.w = Math.max(.02, Math.min(.7, DK.drag.ow * Math.hypot(a.x - b.x, a.y - b.y) / DK.drag.pinch)); }
  else if (!DK.drag.pinch) { x.x = Math.max(0, Math.min(1, DK.drag.ox + (e.clientX - DK.drag.sx) / rm.clientWidth)); x.y = Math.max(0, Math.min(1, DK.drag.oy + (e.clientY - DK.drag.sy) / rm.clientHeight)); }
  var el = document.querySelector('[data-dki="' + DK.drag.i + '"]');
  if (el) { el.style.left = x.x * rm.clientWidth + 'px'; el.style.top = x.y * rm.clientHeight + 'px'; el.style.width = x.w * rm.clientWidth + 'px'; }
  var s = $('dksize'); if (s) s.value = (x.w * 100).toFixed(1);
}
function dkUp(e) { delete DKP[e.pointerId]; if (!Object.keys(DKP).length) { if (DK.drag) dkSave(); DK.drag = null; } }
document.addEventListener('pointerdown', function (e) { if (DK.open && e.target.closest && e.target.closest('#dkroom')) dkDown(e); });
document.addEventListener('pointermove', function (e) { if (DK.open) dkMove(e); }, { passive: false });
['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function (e) { if (DK.open) dkUp(e); }); });
document.addEventListener('input', function (e) {
  if (e.target.id !== 'dksize') return;
  var x = DK.items[DK.sel]; if (!x) return; x.w = +e.target.value / 100;
  var rm = $('dkroom'), el = document.querySelector('[data-dki="' + DK.sel + '"]'); if (el && rm) el.style.width = x.w * rm.clientWidth + 'px';
  clearTimeout(dkSave.t); dkSave.t = setTimeout(dkSave, 400);
});
function dkAct(a) {
  var i = DK.sel, x = DK.items[i];
  if (a === 'dkflip' && x) { x.f = !x.f; }
  else if (a === 'dkfront' && x) { DK.items.splice(i, 1); DK.items.push(x); DK.sel = DK.items.length - 1; }
  else if (a === 'dkback' && x) { DK.items.splice(i, 1); DK.items.unshift(x); DK.sel = 0; }
  else if (a === 'dkcopy' && x) { DK.items.push({ id: x.id, x: Math.min(1, x.x + .05), y: x.y, w: x.w, f: x.f }); DK.sel = DK.items.length - 1; }
  else if (a === 'dkdel' && x) { DK.items.splice(i, 1); DK.sel = -1; }
  else if (a === 'dkdone') { DK.sel = -1; }
  else if (a === 'dkcozy') { DK.cozy = !DK.cozy; var b = document.querySelector('[data-act="dkcozy"]'); if (b) b.className = 'dkb' + (DK.cozy ? ' on' : ''); $('dkroom').className = 'dkroom' + (DK.cozy ? ' cozy' : ''); }
  else if (a === 'dkwall') { var k = 0; DECK_WALLS.forEach(function (w, n) { if (w.id === DK.wall) k = n; }); DK.wall = DECK_WALLS[(k + 1) % DECK_WALLS.length].id; $('dkbg').src = dkWall().src; toast(dkWall().name); }
  else if (a === 'dkclear') { if (dkAct.arm) { DK.items = []; DK.sel = -1; dkAct.arm = 0; toast('Fresh wall'); } else { dkAct.arm = 1; setTimeout(function () { dkAct.arm = 0; }, 3000); toast('Tap Start over again to take everything down'); return; } }
  dkSave(); dkRender();
}
/* draw the finished wall into one picture */
function dkLoadImg(src) {
  if (DK.imgs[src]) return Promise.resolve(DK.imgs[src]);
  return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { DK.imgs[src] = im; ok(im); }; im.onerror = no; im.src = src; });
}
function dkCompose() {
  var wall = dkWall();
  return Promise.all([dkLoadImg(wall.src)].concat(DK.items.map(function (x) { return dkLoadImg('img/deck/' + x.id + '.webp'); }))).then(function (ims) {
    var bg = ims[0], W = Math.min(1920, bg.naturalWidth), H = Math.round(W * bg.naturalHeight / bg.naturalWidth), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H;
    if (DK.cozy && 'filter' in g) g.filter = 'brightness(.62) saturate(1.1)';
    g.drawImage(bg, 0, 0, W, H); g.filter = 'none';
    DK.items.forEach(function (x, n) {
      var im = ims[n + 1], w = x.w * W, h = w * im.naturalHeight / im.naturalWidth, it = dkItem(x.id);
      g.save(); g.translate(x.x * W, x.y * H); if (x.f) g.scale(-1, 1);
      if (DK.cozy) { if (it[4]) { g.shadowColor = 'rgba(255,190,90,.9)'; g.shadowBlur = w * .12; } else if ('filter' in g) g.filter = 'brightness(.72)'; }
      g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
    });
    return c;
  });
}
function dkSaveAlbum() {
  if (!DK.items.length) { toast('Add some decorations first'); return; }
  toast('Making your picture…');
  dkCompose().then(function (c) {
    c.toBlob(function (b) {
      if (!b) { toast('Couldn’t make the picture'); return; }
      var file = new File([b], 'deck-the-wall.jpg', { type: 'image/jpeg' });
      if (connected()) { toast('Sending it to the family album'); albAdd([file], function (ok) { toast(ok ? 'In the family album 🎄' : 'It hasn’t reached the album yet. It’s waiting on the Photos tab'); }); }
      else if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] })['catch'](function () {});
      else { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); }
    }, 'image/jpeg', .88);
  })['catch'](function () { toast('Couldn’t make the picture. Check the signal and try again'); });
}
document.addEventListener('click', function (e) {
  if (!DK.open) return;
  var t = e.target, el;
  if ((el = t.closest('[data-dkg]'))) { DK.group = el.getAttribute('data-dkg'); dkGroups(); return; }
  if ((el = t.closest('[data-dkadd]'))) { dkAdd(el.getAttribute('data-dkadd')); return; }
  if ((el = t.closest('[data-act]'))) {
    var a = el.getAttribute('data-act');
    if (a === 'deckclose') { deckClose(); e.stopPropagation(); }
    else if (a === 'dksave') dkSaveAlbum();
    else if (/^dk/.test(a)) dkAct(a);
  }
}, true);
