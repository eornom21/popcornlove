/* ====================================================================
   Snow Fort Fight (v50): two people, each on their own device, throwing
   snowballs at each other's snow fort at the same moment. Abby and
   Taylor's idea ("like tanks, but snowballs"; Taylor: pop your head up
   in three spots and the other one has to pick where to throw).

   What you see is your own view across the yard: the other fort (three
   stacks of snow blocks) with the other person behind one of them.
   Tap a stack to throw at it, tap one of your own three spots to move,
   tap Build to add a block where you are. A throw takes down the top
   block of a stack; it hits the person if they are there with no block
   left, or if they are up throwing. One block 1 point, a hit 3,
   flattening the whole fort 5. Two minutes.

   The two devices talk straight to each other (WebRTC data channel).
   Only the handshake goes through the family's shared copy, as entries
   ft:<caller>|<other>:o… (offer) and :a… (answer), cut into pieces to
   fit the Worker's 1,500 characters an entry, and cleared afterwards.
   Each device is the judge of its own fort: it decides what an arriving
   snowball did and tells the thrower.
   A fort's stacks are numbered 0 to 2 from its owner's left; the other
   side sees them mirrored (2 - i).
   ==================================================================== */
var FT_HATS = ['hat-bobble', 'hat-beanie', 'hat-santa', 'hat-trapper', 'hat-cowboy', 'hat-earmuffs', 'hat-crown', 'hat-cap', 'hat-party', ''];
var FT_SCARVES = ['scarf-plaid', 'scarf-green', 'scarf-blue', 'scarf-rainbow', ''];
var FT_MITTS = ['red', 'green', 'blue', 'purple'];
/* each painted face (img/fort/face-N.webp): [middle of the head across, top of the hair, width of the head, where the neck
   meets the collar, the picture's height over its width], as shares of the picture; read off the pictures by eye */
var FT_FACES = [[.5, .05, .45, .56, 1], [.5, .04, .45, .57, 1], [.5, .06, .46, .56, 1], [.5, .03, .4, .53, 1], [.5, .03, .42, .6, 1], [.5, .03, .46, .57, 1], [.5, .04, .44, .6, 1], [.5, .03, .4, .55, 1]];
var FT_T = { fly: 650, up: 950, build: 1300, pack: 1500, stun: 1500, match: 120000, rebuild: 2500 };
var FT_MAXH = 3, FT_AMMO = 5, FT_PTS = { block: 1, hit: 3, flat: 5 };
var FT = { on: false, mode: '', me: null, foe: null, net: null, timers: [], seen: {} };
function ftLook() { var l = get('ftlook', null) || {}; return { f: l.f >= 0 && l.f < FT_FACES.length ? l.f : 0, h: FT_HATS.indexOf(l.h) >= 0 ? l.h : 'hat-bobble', s: FT_SCARVES.indexOf(l.s) >= 0 ? l.s : 'scarf-plaid', m: FT_MITTS.indexOf(l.m) >= 0 ? l.m : 'red' }; }
function ftCleanLook(l) { l = l || {}; return { f: l.f >= 0 && l.f < FT_FACES.length ? Math.floor(l.f) : 0, h: FT_HATS.indexOf(l.h) >= 0 ? l.h : '', s: FT_SCARVES.indexOf(l.s) >= 0 ? l.s : '', m: FT_MITTS.indexOf(l.m) >= 0 ? l.m : 'red' }; }
/* a person: a painted face with a hat and a scarf from the snowman's trays laid on it (FT_FACES says where each
   face's head and neck are). Everything is placed in shares of the face picture, so it scales as one. */
function ftAvatar(look, mitt) {
  var F = FT_FACES[look.f] || FT_FACES[0], h = '', ar, w, hh, c;
  if (look.s) { ar = SN_AR[look.s] || 1; w = F[2] * 1.5; hh = w * ar / F[4]; h += '<img class="ft-a2" src="img/snow/' + look.s + '.webp" alt="" draggable="false" style="left:' + ((F[0] - w / 2) * 100) + '%;top:' + ((F[3] - hh * .1) * 100) + '%;width:' + (w * 100) + '%">'; }
  if (look.h) { c = SN_HAT[look.h] || [1, .3]; ar = SN_AR[look.h] || 1; w = F[2] * c[0] * 1.12; hh = w * ar / F[4]; h += '<img class="ft-a2" src="img/snow/' + look.h + '.webp" alt="" draggable="false" style="left:' + ((F[0] - w / 2) * 100) + '%;top:' + ((F[1] - hh + hh * (c[1] + .1)) * 100) + '%;width:' + (w * 100) + '%">'; }
  return '<span class="ft-av"><img class="ft-a1" src="img/fort/face-' + look.f + '.webp" alt="" draggable="false">' + h + (mitt ? '<img class="ft-am" src="img/fort/mitt-' + look.m + '.webp" alt="" draggable="false">' : '') + '</span>';
}

/* ---------- the lobby: how you look, and who to play ---------- */
function ftOpen() { openLayer('Snow Fort Fight', 'fort'); S.fast = true; ftLobby(); if (connected()) syncNow(); }
function ftPick(label, key, list, cur, show) {
  return '<h3 class="ft-h">' + label + '</h3><div class="ft-picks">' + list.map(function (v, i) {
    var val = key === 'f' ? i : v;
    return '<button class="ft-pk' + (val === cur ? ' on' : '') + '" data-ft="look" data-k="' + key + '" data-v="' + esc(String(val)) + '" aria-pressed="' + (val === cur) + '" aria-label="' + esc(show(v, i)[1]) + '">' + show(v, i)[0] + '</button>';
  }).join('') + '</div>';
}
function ftLobby() {
  if (GAME !== 'fort' || FT.on) return;
  var L = ftLook(), N = FT.net, h = '';
  h += '<div class="ft-me"><div class="ft-mebox">' + ftAvatar(L, true) + '</div><p class="lead">This is who the other fort sees. Pick your look, then pick a fight.</p></div>';
  if (N && N.st === 'calling') h += '<div class="box ft-call"><p class="gbig">Calling ' + esc(N.who) + '…</p><p class="center">' + esc(N.who) + ' gets an alert in the app, and on their phone if they have notifications on. When they tap Join, the fight starts.</p><div class="btns center"><button class="btn" data-ft="cancel">Cancel</button></div></div>';
  else if (N && N.st === 'joining') h += '<div class="box ft-call"><p class="gbig">Joining ' + esc(N.who) + '…</p><div class="btns center"><button class="btn" data-ft="cancel">Cancel</button></div></div>';
  else {
    var inv = ftInvites();
    h += inv.map(function (v) { return '<div class="box ft-inv"><p><b>' + esc(v.who) + '</b> wants a snowball fight!</p><button class="btn pri big" data-ft="join" data-who="' + esc(v.who) + '">Join</button></div>'; }).join('');
    h += '<h3 class="ft-h">Pick a fight</h3>';
    if (!window.RTCPeerConnection) h += '<p class="note">This device can’t connect to another one for a live fight, but the Snow Bot is always ready.</p>';
    else if (!connected() || !me()) h += '<p class="note">Connect to the family (bottom of Home) to challenge someone on their own device.</p>';
    else h += '<div class="chips">' + PEOPLE.filter(function (p) { return p !== me(); }).map(function (p) { return '<button class="chip" data-ft="call" data-who="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div><p class="small ft-tip">You each play on your own phone or iPad, at the same time. It connects best on the same wifi.</p>';
    h += '<div class="btns"><button class="btn dark big wide" data-ft="bot">Practice against the Snow Bot</button></div>';
  }
  if (!N) {
    h += ftPick('Face', 'f', FT_FACES, L.f, function (v, i) { return ['<img src="img/fort/face-' + i + '.webp" alt="">', 'Face ' + (i + 1)]; });
    h += ftPick('Hat', 'h', FT_HATS, L.h, function (v) { return [v ? '<img src="img/snow/t/' + v + '.webp" alt="">' : '<i>None</i>', v ? dkLabel(v) : 'No hat']; });
    h += ftPick('Scarf', 's', FT_SCARVES, L.s, function (v) { return [v ? '<img src="img/snow/t/' + v + '.webp" alt="">' : '<i>None</i>', v ? dkLabel(v) : 'No scarf']; });
    h += ftPick('Mittens', 'm', FT_MITTS, L.m, function (v) { return ['<img src="img/fort/mitt-' + v + '.webp" alt="">', v + ' mittens']; });
    h += '<ul class="rules"><li>Tap one of their three stacks to throw at it. Each throw knocks off the top block.</li><li>They’re hiding behind one stack. No blocks left there, or caught popping up to throw? Splat.</li><li>Tap your own spots to move, and Build to stack a block where you are. You can’t do both at once.</li></ul>';
  }
  body(h);
}
function dkLabel(id) { for (var i = 0; i < SNOW_ITEMS.length; i++) if (SNOW_ITEMS[i][0] === id) return SNOW_ITEMS[i][1]; return id; }

/* ---------- finding each other: the handshake through the family's copy ---------- */
var FT_ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
function ftBase(from, to) { return 'ft:' + from + '|' + to; }
function ftPublish(base, kind, sdp, extra) {
  var id = uid(), n = Math.ceil(sdp.length / 900), head = { n: n, id: id, c: Date.now() }, k;
  for (k in (extra || {})) head[k] = extra[k];
  for (var i = 0; i < n; i++) put(base + ':' + kind + i, { s: sdp.slice(i * 900, i * 900 + 900), id: id });
  put(base + ':' + kind, head, true);
  return id;
}
function ftRead(base, kind) {
  var head = val(base + ':' + kind); if (!head || typeof head !== 'object' || !(head.n > 0 && head.n < 12)) return null;
  if (Math.abs(Date.now() - (+head.c || 0)) > 200000) return null;
  for (var s = '', i = 0; i < head.n; i++) { var p = val(base + ':' + kind + i); if (!p || p.id !== head.id || typeof p.s !== 'string') return null; s += p.s; }
  return { sdp: s, id: head.id, re: head.re };
}
function ftWipe(base, kind) { var head = val(base + ':' + kind); if (!head) return; for (var i = 0; i < (head.n || 0) && i < 12; i++) put(base + ':' + kind + i, null); put(base + ':' + kind, null); }
function ftInvites() {
  if (!connected() || !me() || !window.RTCPeerConnection) return [];
  return PEOPLE.filter(function (p) { if (p === me()) return false; var o = ftRead(ftBase(p, me()), 'o'); return o && !FT.seen[o.id]; }).map(function (p) { return { who: p }; });
}
function ftIceDone(pc) {
  return new Promise(function (ok) {
    if (pc.iceGatheringState === 'complete') return ok();
    var t = setTimeout(ok, 2500);
    pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } });
  });
}
function ftWire(N, dc) {
  N.dc = dc;
  /* once open, each side says hi (its look) until the fight has begun: a hi can be sent before the other side is
     listening, so the one who joined keeps saying it every second and a half until the caller answers go */
  dc.onopen = function () {
    if (FT.net !== N || N.st === 'open') return; N.st = 'open'; ftWipe(N.base, 'o'); ftWipe(N.base, 'a');
    var n = 0; (function hi() { if (FT.net !== N || N.dc.readyState !== 'open') return; try { dc.send(JSON.stringify({ t: 'hi', look: ftLook(), name: me() })); } catch (e) {} if (!N.host && !N.went && ++n < 12) N.hiT = setTimeout(hi, 1500); })();
  };
  if (dc.readyState === 'open') setTimeout(dc.onopen, 0);   /* it can already be open when it reaches the one who joined */
  dc.onmessage = function (e) { if (FT.net !== N) return; var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m && typeof m === 'object') ftRecv(m); };
  dc.onclose = function () { if (FT.net === N) ftLost(); };
}
function ftCall(who) {
  if (FT.net || !window.RTCPeerConnection) return;
  var N = FT.net = { st: 'calling', who: who, host: true, base: ftBase(me(), who) }, pc = N.pc = new RTCPeerConnection(FT_ICE);
  ftWire(N, pc.createDataChannel('ft'));
  pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { return ftIceDone(pc); }).then(function () {
    if (FT.net !== N) return; N.oid = ftPublish(N.base, 'o', pc.localDescription.sdp);
  })['catch'](function () { ftHang('Couldn’t start the call. Try again'); });
  N.give = setTimeout(function () { if (FT.net === N && N.st === 'calling') ftHang(who + ' didn’t pick up'); }, 180000);
  ftLobby();
}
function ftJoin(who) {
  if (FT.net) return; var base = ftBase(who, me()), o = ftRead(base, 'o'); if (!o) { toast('That invitation has gone. Ask ' + who + ' to call again'); ftLobby(); return; }
  FT.seen[o.id] = 1;
  var N = FT.net = { st: 'joining', who: who, host: false, base: base }, pc = N.pc = new RTCPeerConnection(FT_ICE);
  pc.ondatachannel = function (e) { ftWire(N, e.channel); };
  pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); }).then(function () { return ftIceDone(pc); }).then(function () {
    if (FT.net !== N) return; ftPublish(base, 'a', pc.localDescription.sdp, { re: o.id });
  })['catch'](function () { ftHang('Couldn’t join. Ask ' + who + ' to call again'); });
  N.give = setTimeout(function () { if (FT.net === N && N.st === 'joining') ftHang('Couldn’t reach ' + who + '. Being on the same wifi helps'); }, 30000);
  ftLobby();
}
function ftHang(msg) {
  var N = FT.net; FT.net = null; if (!N) return;
  clearTimeout(N.give);
  if (N.st !== 'open') { ftWipe(N.base, N.host ? 'o' : 'a'); }
  try { if (N.dc) N.dc.close(); N.pc.close(); } catch (e) {}
  if (msg) toast(msg);
  if (FT.on) ftStop(); else ftLobby();
}
/* v51: a challenge for me shows wherever I am in the app (a message with a Join button, a jingle and a buzz), once per
   challenge. Tapping the phone notification, or Join here, goes to the lobby and joins. */
function ftAlert() {
  if (FT.on || FT.net || GAME === 'fort') return;
  FT.alerted = FT.alerted || {};
  PEOPLE.forEach(function (p) {
    if (p === me() || !connected() || !window.RTCPeerConnection) return;
    var o = ftRead(ftBase(p, me()), 'o'); if (!o || FT.seen[o.id] || FT.alerted[o.id]) return;
    FT.alerted[o.id] = 1;
    if (typeof sfx === 'object') sfx.jingle(); buzz([80, 60, 80]);
    toastDo('❄️ ' + p + ' wants a snowball fight!', 'Join', function () { ftGo(p); }, 20000);
  });
}
function ftGo(who) {
  if (FT.on) return;
  if (DK.open) deckClose();
  if (GAME && GAME !== 'fort') closeLayer();
  if (GAME !== 'fort') ftOpen();
  var inv = ftInvites();
  if (!who && inv.length === 1) who = inv[0].who;
  if (who && inv.some(function (v) { return v.who === who; })) ftJoin(who);
  else FT.want = Date.now() + 30000;   /* opened from a notification before the challenge has arrived: join it when it does */
}
function ftLost() { var N = FT.net; if (!N) return; var was = FT.on && !FT.over; ftHang(was ? 'Lost the connection to ' + N.who : ''); }
/* called whenever the family's copy changes */
function ftShared() {
  ftAlert();
  if (GAME !== 'fort') return;
  var N = FT.net;
  if (N && N.st === 'calling' && N.oid && !N.answered) {
    var a = ftRead(N.base, 'a');
    if (a && a.re === N.oid) { N.answered = true; N.pc.setRemoteDescription({ type: 'answer', sdp: a.sdp })['catch'](function () { ftHang('Couldn’t connect. Try again'); }); }
  }
  if (!N && !FT.on && FT.want > Date.now()) { var iv = ftInvites(); if (iv.length === 1) { FT.want = 0; ftJoin(iv[0].who); return; } }
  if (!N && !FT.on) { var k = ftInvites().map(function (v) { return v.who; }).join(','); if (k !== FT.invk) { FT.invk = k; ftLobby(); } }
}
function ftSend(m) {
  if (FT.mode === 'bot') { setTimeout(function () { if (FT.on) ftBotRecv(m); }, 40); return; }
  var N = FT.net; try { if (N && N.dc && N.dc.readyState === 'open') N.dc.send(JSON.stringify(m)); } catch (e) {}
}

/* ---------- the fight ---------- */
function ftNewSide(look, name) { return { pos: 1, up: 0, h: [2, 2, 2], ammo: FT_AMMO, busy: 0, stun: 0, sc: 0, look: look, name: name }; }
function ftLater(fn, ms) { var t = setTimeout(function () { if (FT.on) fn(); }, ms); FT.timers.push(t); return t; }
function ftSum(h) { return h[0] + h[1] + h[2]; }
/* what a snowball arriving at stack `lane` does to the side P; changes P */
function ftResolve(P, lane, now) {
  if (P.pos === lane && (P.up > now || P.h[lane] === 0)) return { r: 'hit' };
  if (P.h[lane] > 0) { P.h[lane]--; return { r: 'block', flat: ftSum(P.h) === 0 }; }
  return { r: 'miss' };
}
function ftStart(mode, foeLook, foeName) {
  FT.mode = mode; FT.on = true; FT.over = false; FT.seen = FT.seen || {};
  FT.me = ftNewSide(ftLook(), me() || 'You'); FT.foe = ftNewSide(ftCleanLook(foeLook), foeName);
  var d = $('ftg'); if (!d) { d = document.createElement('div'); d.id = 'ftg'; d.className = 'ftg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Snow Fort Fight'); document.body.appendChild(d); }
  var lanes = ['left', 'middle', 'right'];
  d.innerHTML = '<img class="ft-bg" src="img/fort/bg.jpg" alt="" draggable="false">' +
    '<div class="ft-far" id="ftfar"><div class="ft-hide"><div class="ft-foe" id="ftfoe">' + ftAvatar(FT.foe.look, true) + '</div></div><div class="ft-wall" id="ftwall"></div>' +
    lanes.map(function (n, i) { return '<button class="ft-lane" data-ft="throw" data-l="' + i + '" style="left:' + (i * 33.333) + '%" aria-label="Throw at their ' + n + ' stack"></button>'; }).join('') + '</div>' +
    '<div class="ft-fx" id="ftfx"></div><img class="ft-hand" id="fthand" src="img/fort/hand-' + FT.me.look.m + '.webp" alt="" draggable="false">' +
    '<div class="ft-top"><span class="ft-sc me"><small>You</small><b id="ftsme">0</b></span><span class="ft-clock" id="ftclock">2:00</span><span class="ft-sc"><small>' + esc(foeName) + '</small><b id="ftsfoe">0</b></span><button class="ft-x" data-ft="quit" aria-label="Leave the fight">' + ico('x') + '</button></div>' +
    '<div class="ft-ctl"><div class="ft-ammo" id="ftammo" aria-label="Snowballs"></div><div class="ft-pads">' + lanes.map(function (n, i) { return '<button class="ft-pad" data-ft="move" data-l="' + i + '" aria-label="Move to your ' + n + ' stack"></button>'; }).join('') + '</div>' +
    '<button class="ft-build" data-ft="build"><span class="ft-bfill" id="ftbfill"></span><b>' + ico('plus') + 'Build</b></button></div>' +
    '<div class="ft-splat" id="ftsplat"><img src="img/fort/splat-glass.webp" alt=""><b>Splat!</b></div><div class="ft-msg" id="ftmsg"></div>';
  d.className = 'ftg on'; awake(true);
  ftDraw(); ftCount();
}
function ftCount() {
  var n = 3; FT.live = false;
  (function tick() { if (!FT.on) return; if (n > 0) { ftMsg(String(n)); sfx.tink(); n--; ftLater(tick, 800); } else { ftMsg('Go!', 700); sfx.yay(); FT.live = true; FT.t0 = Date.now(); ftLoop(); if (FT.mode === 'bot') ftBotLoop(); } })();
}
function ftMsg(t, ms) { var m = $('ftmsg'); if (!m) return; m.textContent = t; m.className = 'ft-msg on'; clearTimeout(ftMsg.t); if (ms) ftMsg.t = setTimeout(function () { m.className = 'ft-msg'; }, ms); }
function ftLoop() {
  if (!FT.on || FT.over) return;
  var now = Date.now(), M = FT.me, left = Math.max(0, FT_T.match - (now - FT.t0)), s = Math.ceil(left / 1000);
  $('ftclock').textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
  if (M.ammo < FT_AMMO && now - (M.packed || FT.t0) >= FT_T.pack) { M.ammo++; M.packed = now; ftDrawMe(); } else if (M.ammo >= FT_AMMO) M.packed = now;
  if (M.upSent && M.up <= now) { M.upSent = false; ftState(); }
  if (left <= 0 && (FT.mode === 'bot' || !FT.net || FT.net.host)) { ftSend({ t: 'end', sc: M.sc }); ftEnd(); return; }
  if (left <= -3000) { ftEnd(); return; }      /* the caller's device calls time; if its word never comes, stop anyway */
  FT.raf = setTimeout(ftLoop, 100);
}
function ftState() { var M = FT.me; ftSend({ t: 'st', pos: M.pos, up: M.up > Date.now(), h: M.h, sc: M.sc }); }
function ftDraw() { ftDrawFoe(); ftDrawMe(); }
function ftBlocks(n) { for (var s = '', i = 0; i < n; i++) s += '<img src="img/fort/block.webp" alt="" draggable="false">'; return s; }
function ftDrawFoe() {
  var F = FT.foe, w = $('ftwall'), a = $('ftfoe'); if (!w) return;
  w.innerHTML = [0, 1, 2].map(function (c) { return '<div class="ft-col">' + ftBlocks(F.h[2 - c]) + '</div>'; }).join('');
  a.style.left = ((2 - F.pos) * 33.333 + 16.667) + '%';
  a.className = 'ft-foe' + (F.up ? ' up' : '') + (F.hit > Date.now() ? ' hit' : '');
  $('ftsfoe').textContent = F.sc;
}
function ftDrawMe() {
  var M = FT.me, now = Date.now(), pads = document.querySelectorAll('#ftg .ft-pad'); if (!pads.length) return;
  for (var i = 0; i < 3; i++) { pads[i].innerHTML = '<span class="ft-stack">' + ftBlocks(M.h[i]) + '</span>' + (M.pos === i ? '<span class="ft-you">You</span>' : ''); pads[i].className = 'ft-pad' + (M.pos === i ? ' on' : '') + (M.h[i] === 0 ? ' bare' : ''); }
  for (var s = '', k = 0; k < FT_AMMO; k++) s += '<i class="' + (k < M.ammo ? 'on' : '') + '"></i>';
  $('ftammo').innerHTML = s; $('ftsme').textContent = M.sc;
  $('fthand').className = 'ft-hand' + (M.ammo > 0 ? '' : ' empty') + (M.up > now ? ' throw' : '');
  var b = document.querySelector('#ftg .ft-build'); if (b) b.disabled = M.h[M.pos] >= FT_MAXH;
}
function ftCan() { var M = FT.me, now = Date.now(); return FT.on && FT.live && !FT.over && M.busy <= now && M.stun <= now; }
function ftThrow(screenLane) {
  var M = FT.me, now = Date.now(); if (!ftCan()) return;
  if (M.ammo <= 0) { ftMsg('Packing a snowball…', 600); return; }
  M.ammo--; if (M.ammo === FT_AMMO - 1) M.packed = now; M.up = now + FT_T.up; M.busy = now + 420; M.upSent = true;
  var lane = 2 - screenLane, id = uid();
  ftSend({ t: 'throw', lane: lane, id: id }); ftState(); sfx.whoosh(); buzz(8);
  ftBall(false, screenLane); ftDrawMe(); ftLater(ftDrawMe, FT_T.up + 30);
}
function ftMove(l) { var M = FT.me; if (!ftCan() || M.pos === l) return; M.pos = l; M.busy = Date.now() + 180; sfx.click(); ftState(); ftDrawMe(); }
function ftBuild() {
  var M = FT.me, now = Date.now(), lane = M.pos; if (!ftCan()) return;
  if (M.h[lane] >= FT_MAXH) { ftMsg('That stack is as tall as it goes', 700); return; }
  M.busy = now + FT_T.build; var f = $('ftbfill'); f.style.transition = 'none'; f.style.width = '0'; void f.offsetWidth; f.style.transition = 'width ' + FT_T.build + 'ms linear'; f.style.width = '100%';
  sfx.puff();
  ftLater(function () { f.style.transition = 'none'; f.style.width = '0'; if (FT.over || M.stun > Date.now() - FT_T.build + 50 && M.stunAt > now) return; if (M.h[lane] < FT_MAXH) { M.h[lane]++; sfx.thud(); ftState(); } ftDrawMe(); }, FT_T.build);
}
/* a snowball in the air: mine flies up the yard and shrinks, theirs comes at me and grows */
function ftBall(incoming, screenLane) {
  var fx = $('ftfx'), far = $('ftfar'); if (!fx || !far) return;
  var g = $('ftg').getBoundingClientRect(), r = far.getBoundingClientRect(), b = document.createElement('img');
  b.src = 'img/snow/ball-3.webp'; b.className = 'ft-ball'; b.alt = ''; fx.appendChild(b);
  var fxX = r.left - g.left + r.width * (screenLane * .33333 + .16667), fy = r.top - g.top + r.height * .62, nx = incoming ? g.width * (.2 + screenLane * .3) : g.width * .72, ny = g.height * .9;
  var A = incoming ? [fxX, fy, .16] : [nx, ny, 1], B = incoming ? [nx, ny, 1.5] : [fxX, fy, .16], mx = (A[0] + B[0]) / 2, my = Math.min(A[1], B[1]) - g.height * .16;
  function tf(p) { return 'translate(' + p[0] + 'px,' + p[1] + 'px) translate(-50%,-50%) scale(' + p[2] + ')'; }
  if (b.animate) b.animate([{ transform: tf(A) }, { transform: tf([mx, my, (A[2] + B[2]) / 2]), offset: .5 }, { transform: tf(B) }], { duration: FT_T.fly, easing: 'linear', fill: 'forwards' });
  else b.style.transform = tf(B);
  setTimeout(function () { b.remove(); }, FT_T.fly);
}
function ftPuff(x, y, size) {
  var fx = $('ftfx'); if (!fx) return; var p = document.createElement('img'); p.src = 'img/fort/splat.webp'; p.alt = ''; p.className = 'ft-puff'; p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.width = size + 'px'; fx.appendChild(p); setTimeout(function () { p.remove(); }, 520);
}
function ftPuffFar(screenLane) { var g = $('ftg').getBoundingClientRect(), r = $('ftfar').getBoundingClientRect(); ftPuff(r.left - g.left + r.width * (screenLane * .33333 + .16667), r.top - g.top + r.height * .62, r.width * .42); }
function ftPlus(n, txt) { var m = document.createElement('b'); m.className = 'ft-plus'; m.textContent = '+' + n + (txt ? ' ' + txt : ''); $('ftg').appendChild(m); setTimeout(function () { m.remove(); }, 1000); }
/* a message from the other side (or the Snow Bot) */
function ftRecv(m) {
  var N = FT.net, M = FT.me, F = FT.foe, now = Date.now();
  if (m.t === 'hi') { if (N) { N.foeLook = m.look; if (N.host && !FT.on) { N.dc.send(JSON.stringify({ t: 'go' })); ftBegin(); } else if (N.host && !FT.over) N.dc.send(JSON.stringify({ t: 'go', again: 0 })); } return; }
  if (m.t === 'go') { if (N && !N.host) { N.went = true; clearTimeout(N.hiT); if (FT.on && m.again === 0) return; if (FT.on) ftStop(true); ftBegin(); } return; }
  if (!FT.on) return;
  if (m.t === 'st') {
    if (m.pos >= 0 && m.pos <= 2) F.pos = Math.floor(m.pos); F.up = !!m.up;
    if (m.h && m.h.length === 3) F.h = m.h.map(function (v) { return Math.max(0, Math.min(FT_MAXH, Math.floor(+v || 0))); });
    if (m.sc >= 0 && m.sc < 9999) F.sc = Math.floor(m.sc);
    ftDrawFoe();
  } else if (m.t === 'throw') {
    var lane = Math.max(0, Math.min(2, Math.floor(+m.lane || 0))), id = String(m.id || '').slice(0, 16);
    F.up = true; ftDrawFoe(); ftLater(function () { F.up = false; ftDrawFoe(); }, FT_T.up);
    ftBall(true, lane);
    ftLater(function () {
      if (FT.over) return;
      var res = ftResolve(M, lane, Date.now()), g = $('ftg').getBoundingClientRect();
      if (res.r === 'hit') { M.stun = Date.now() + FT_T.stun; M.stunAt = Date.now(); M.up = 0; sfx.splat(); buzz([60, 40, 120]); var sp = $('ftsplat'); sp.className = 'ft-splat on'; ftLater(function () { sp.className = 'ft-splat'; ftDrawMe(); }, FT_T.stun); }
      else if (res.r === 'block') { sfx.thud(); buzz(20); ftPuff(g.width * (.2 + lane * .3), g.height * .82, g.width * .5); if (res.flat) { ftMsg('Your fort is down! Rebuilding…', 1800); ftLater(function () { if (ftSum(M.h) === 0) { M.h = [1, 1, 1]; ftState(); ftDrawMe(); } }, FT_T.rebuild); } }
      else { sfx.puff(); ftPuff(g.width * (.2 + lane * .3), g.height * .86, g.width * .3); }
      ftSend({ t: 'res', id: id, r: res.r, flat: !!res.flat, lane: lane }); ftState(); ftDrawMe();
    }, FT_T.fly);
  } else if (m.t === 'res') {
    var sl = 2 - Math.max(0, Math.min(2, Math.floor(+m.lane || 0)));
    if (m.r === 'hit') { M.sc += FT_PTS.hit; F.hit = now + 1200; ftPlus(FT_PTS.hit, 'Splat!'); sfx.ding(); ftPuffFar(sl); ftLater(ftDrawFoe, 1250); }
    else if (m.r === 'block') { M.sc += FT_PTS.block + (m.flat ? FT_PTS.flat : 0); ftPlus(FT_PTS.block + (m.flat ? FT_PTS.flat : 0), m.flat ? 'Fort down!' : ''); sfx.thud(); ftPuffFar(sl); if (m.flat) cheer(false); }
    else ftPuffFar(sl);
    ftState(); ftDrawMe(); ftDrawFoe();
  } else if (m.t === 'end') { if (m.sc >= 0 && m.sc < 9999) F.sc = Math.floor(m.sc); if (!FT.over) { ftSend({ t: 'end', sc: M.sc }); ftEnd(); } else ftEndDraw(); }
}
function ftBegin() { var N = FT.net; if (!N) return; clearTimeout(N.give); ftStart('net', N.foeLook, N.who); }
function ftEnd() {
  if (FT.over) return; FT.over = true; FT.live = false; clearTimeout(FT.raf); ftState();
  setTimeout(ftEndDraw, 350);
}
function ftEndDraw() {
  var d = $('ftg'); if (!d || !FT.on) return; var M = FT.me, F = FT.foe, win = M.sc > F.sc, tie = M.sc === F.sc, old = $('ftend');
  if (!old && win) cheer(true);
  if (old) old.remove();
  var e = document.createElement('div'); e.id = 'ftend'; e.className = 'ft-end';
  e.innerHTML = '<div class="ft-endc"><p class="gbig">' + (tie ? 'A tie!' : win ? 'You win!' : esc(F.name) + ' wins!') + '</p><div class="ft-vs"><span>' + ftAvatar(M.look) + '<b>' + M.sc + '</b><small>You</small></span><span>' + ftAvatar(F.look) + '<b>' + F.sc + '</b><small>' + esc(F.name) + '</small></span></div>' +
    '<div class="btns center">' + (FT.mode === 'bot' || (FT.net && FT.net.host) ? '<button class="btn pri big" data-ft="again">Play again</button>' : '<p class="small">' + esc(F.name) + ' can start a rematch.</p>') + '<button class="btn big" data-ft="quit">Done</button></div></div>';
  d.appendChild(e);
}
function ftAgain() {
  if (FT.mode === 'bot') { ftStop(true); ftStart('bot', ftBotLook(), 'Snow Bot'); return; }
  var N = FT.net; if (!N || !N.host) return; try { N.dc.send(JSON.stringify({ t: 'go' })); } catch (e) {} ftStop(true); ftBegin();
}
function ftStop(keepNet) {
  FT.timers.forEach(clearTimeout); FT.timers = []; clearTimeout(FT.raf); clearTimeout(FT.bot);
  FT.on = false; FT.over = false; FT.live = false; awake(false);
  var d = $('ftg'); if (d) { d.className = 'ftg'; d.innerHTML = ''; }
  if (!keepNet) { if (FT.net) ftHang(); else if (GAME === 'fort') ftLobby(); }
}
function ftLeave() { if (FT.on) ftStop(); else if (FT.net) ftHang(); FT.net = null; }      /* the layer was closed */

/* ---------- the Snow Bot: plays the other side on this device ---------- */
function ftBotLook() { return { f: Math.floor(Math.random() * FT_FACES.length), h: FT_HATS[Math.floor(Math.random() * (FT_HATS.length - 1))], s: FT_SCARVES[Math.floor(Math.random() * (FT_SCARVES.length - 1))], m: FT_MITTS[Math.floor(Math.random() * 4)] }; }
function ftBotSt() { var B = FT.botS; ftRecv({ t: 'st', pos: B.pos, up: B.up > Date.now(), h: B.h, sc: B.sc }); }
function ftBotRecv(m) {
  var B = FT.botS; if (!B) return;
  if (m.t === 'throw') ftLater(function () { var res = ftResolve(B, m.lane, Date.now()); if (res.r === 'hit') B.stun = Date.now() + FT_T.stun; if (res.flat) ftLater(function () { if (ftSum(B.h) === 0) { B.h = [1, 1, 1]; ftBotSt(); } }, FT_T.rebuild); ftRecv({ t: 'res', id: m.id, r: res.r, flat: !!res.flat, lane: m.lane }); ftBotSt(); }, FT_T.fly);
  else if (m.t === 'res') { B.sc += m.r === 'hit' ? FT_PTS.hit : m.r === 'block' ? FT_PTS.block + (m.flat ? FT_PTS.flat : 0) : 0; ftBotSt(); }
  else if (m.t === 'st') B.sees = m;
}
function ftBotLoop() {
  if (!FT.on || FT.over) return;
  var B = FT.botS = FT.botS && FT.botS.game === FT.t0 ? FT.botS : { game: FT.t0, pos: 1, up: 0, h: [2, 2, 2], ammo: FT_AMMO, stun: 0, sc: 0, sees: { pos: 1, h: [2, 2, 2] } }, now = Date.now(), wait = 1100 + Math.random() * 1000;
  if (B.stun <= now) {
    var r = Math.random(), S2 = B.sees, seen = S2.up || S2.h[S2.pos] <= 1;      /* it only knows where you are if you're showing */
    if (B.ammo < FT_AMMO && Math.random() < .5) B.ammo++;
    if (r < .58 && B.ammo > 0) {
      var stacks = [0, 1, 2].filter(function (i) { return S2.h[i] > 0; }), lane = seen && Math.random() < .6 ? S2.pos : stacks.length ? stacks[Math.floor(Math.random() * stacks.length)] : Math.floor(Math.random() * 3);
      B.ammo--; B.up = now + FT_T.up; ftBotSt(); ftRecv({ t: 'throw', lane: lane, id: uid() }); ftLater(ftBotSt, FT_T.up + 20);
    } else if (r < .8) { B.pos = Math.floor(Math.random() * 3); ftBotSt(); }
    else if (B.h[B.pos] < FT_MAXH) { var bl = B.pos; wait = FT_T.build + 300; ftLater(function () { if (B.stun <= Date.now() - 100 && B.h[bl] < FT_MAXH) { B.h[bl]++; ftBotSt(); } }, FT_T.build); }
  }
  FT.bot = setTimeout(ftBotLoop, wait);
}
document.addEventListener('click', function (e) {
  var el = e.target.closest && e.target.closest('[data-ft]'); if (!el) return;
  var a = el.getAttribute('data-ft'), l = +el.getAttribute('data-l');
  if (a === 'throw') ftThrow(l);
  else if (a === 'move') ftMove(l);
  else if (a === 'build') ftBuild();
  else if (a === 'quit') { if (FT.net && FT.on && !FT.over) ftSend({ t: 'end', sc: FT.me.sc }); ftStop(); }
  else if (a === 'again') ftAgain();
  else if (a === 'bot') { FT.botS = null; ftStart('bot', ftBotLook(), 'Snow Bot'); }
  else if (a === 'call') ftCall(el.getAttribute('data-who'));
  else if (a === 'join') ftJoin(el.getAttribute('data-who'));
  else if (a === 'cancel') ftHang();
  else if (a === 'look') { var L = ftLook(), k = el.getAttribute('data-k'), v = el.getAttribute('data-v'); L[k] = k === 'f' ? +v : v; set('ftlook', L); var y = $('layer-b').scrollTop; ftLobby(); $('layer-b').scrollTop = y; }
});
