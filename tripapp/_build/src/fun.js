/* ====================================================================
   Fun: the family chat, the photo hunt (with dares from people at home),
   the album, the treat scorecard, bingo, a joke a day, the scoreboard,
   Trip Wrapped, the kids' own pages, and the peekers.
   ==================================================================== */

/* ---------- family chat: travellers and people following from home ---------- */
function chatList() { var a = []; each('m:', function (k, v, t) { if (v && v.x) a.push({ k: k, x: v.x, b: v.b || '', t: t }); }); a.sort(function (p, q) { return p.t - q.t; }); return a.slice(-200); }
function chatNew() { var seen = get('chatSeen', 0), n = 0; chatList().forEach(function (m) { if (m.t > seen && m.b !== me()) n++; }); return n; }
function chatLine() { var n = connected() ? chatNew() : 0; return n ? n + ' new' : 'With everyone at home'; }
function chatDraw() {
  var box = $('ch-box'); if (!box) return;
  var L = chatList(), h = L.map(function (m) { var p = person(m.b), cls = m.b === me() ? ' me' : p && p.r === 'home' ? ' home' : ''; return '<div class="ch-m' + cls + '">' + (m.b === me() ? '' : '<b>' + esc(shown(m.b)) + (p && p.r === 'home' ? ' · at home' : '') + '</b>') + esc(m.x) + '<small>' + ago(m.t) + '</small></div>'; }).join('');
  if (!L.length) h = '<div class="empty"><p>Nobody has said anything yet.' + (canType() ? '<br>Go first.' : '') + '</p></div>';
  var atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  if (box._h !== h) { box._h = h; box.innerHTML = h; if (atEnd || !box._once) { box.scrollTop = box.scrollHeight; box._once = 1; } }
  if (L.length) set('chatSeen', L[L.length - 1].t);
}
ACT.chat = function () {
  if (!connected()) { ACT.family(); return; }
  openSheet('<h2>Family chat</h2><p class="small">Everyone on the trip, plus family and friends following from home.</p><div class="ch-box" id="ch-box"></div>' + (canType() ? '' : '<p class="small">You can read along here. Tell a grown-up what you want to say.</p>') + '<form class="ch-in" id="ch-form"' + (canType() ? '' : ' hidden') + '><input id="ch-x" type="text" maxlength="400" placeholder="Say something" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="Send">' + ico('send') + '</button></form>', true);
  SHEET = 'chat'; S.fast = Date.now() + 10 * 60000; chatDraw();
  $('ch-form').addEventListener('submit', function (e) { e.preventDefault(); var i = $('ch-x'), v = (i.value || '').trim(); if (!v) return; i.value = ''; put('m:' + uid(), { x: v.slice(0, 400), b: me() }, true); chatDraw(); });
  if (!S.local) syncNow();
};

/* ---------- photo scavenger hunt ---------- */
function huntItems() { var a = (T.hunt || []).map(function (x) { return { id: x.id, t: x.t, p: x.p || 1 }; }); each('hs:', function (k, v) { if (v && v.x) a.push({ id: 'hs-' + k.slice(3), t: v.x, p: 1, by: v.b || '' }); }); return a; }
function huntScores() { var pts = {}, items = huntItems(), byId = {}; items.forEach(function (x) { byId[x.id] = x; }); each('hu:', function (k, v) { var p = k.split(':'); if (v && byId[p[1]]) pts[p[2]] = (pts[p[2]] || 0) + byId[p[1]].p; }); return pts; }
function huntLine() { var w = me(), s = huntScores(); return w && s[w] ? s[w] + ' points so far' : (T.hunt || []).length + ' things to find'; }
function huntHtml() {
  if (!connected()) return lockCard('The photo hunt');
  var items = huntItems(), sc = huntScores(), w = me(), h = '<div class="card">';
  var board = Object.keys(sc).sort(function (a, b) { return sc[b] - sc[a]; });
  if (board.length) h += '<div class="lead">' + board.map(function (n, i) { return '<div>' + (i === 0 ? '🏆 ' : '') + esc(shown(n)) + ' <b>' + sc[n] + '</b></div>'; }).join('') + '</div>';
  h += '<p class="small" style="margin:' + (board.length ? '10px' : '0') + ' 0 6px">' + (isHome() ? 'You’re following from home: dare them to find something.' : 'Find it, snap it, tap Got it. Photos stay on your phone unless you add them to the album.') + '</p>';
  items.forEach(function (x) {
    var mine = !!val('hu:' + x.id + ':' + w), who = []; each('hu:' + x.id + ':', function (k, v) { if (v) who.push(k.split(':')[2]); });
    h += '<div class="hu-item' + (mine ? ' done' : '') + '"><div class="pts">' + (mine ? ico('check') : x.p) + '</div><div class="tx">' + esc(x.t) + '<small>' + (x.by ? 'A dare from ' + esc(shown(x.by)) + (who.length ? ' · ' : '') : '') + (who.length ? 'Found by ' + who.map(shown).map(esc).join(', ') : '') + '</small></div>' +
      (mine ? '<img class="th" data-hu="' + esc(x.id) + '" alt="">' : isHome() ? '' : '<button class="btn" data-act="hugot" data-id="' + esc(x.id) + '">Got it</button>') + '</div>';
  });
  if (canType()) h += '<div class="btns"><button class="btn line" data-act="hudare">' + ico('plus') + (isHome() ? 'Send a dare' : 'Add one') + '</button></div>';
  return h + '</div>';
}
var HUPICK = '';
ACT.hugot = function (el) { HUPICK = el.getAttribute('data-id'); openSheet('<h2>Got it!</h2><p>Add the photo as proof, or just take the points.</p><div class="btns"><button class="btn pri big" data-act="huphoto">' + ico('camera') + 'Add the photo</button><button class="btn big" data-act="hujust">Just the points</button></div>'); };
ACT.hujust = function () { put('hu:' + HUPICK + ':' + me(), 1, true); closeSheet(); toast('Points!'); };
ACT.huphoto = function () { $('pickone').click(); };
function huPhoto(file) {
  var id = HUPICK; closeSheet();
  shrinkPhoto(file, function (r) {
    put('hu:' + id + ':' + me(), 1, true);
    if (!r) { toast('Points! (The photo couldn’t be read)'); return; }
    albDbPut('h', id + ':' + me(), r.thumb.buffer); delete ALB.urls['h' + id + ':' + me()];
    render();
    if (canType()) toastDo('Points! Add it to the album too?', 'Add', function () { albAdd([file]); }); else toast('Points!');          /* a child's photo stays on that phone */
  });
}
ACT.hudare = function () { openSheet('<h2>' + (isHome() ? 'Dare them' : 'Add to the hunt') + '</h2><p class="small">One point for whoever finds it.</p><label class="field"><span>Find and photograph…</span><input id="hs-x" type="text" maxlength="80" placeholder="Pop asleep in a beach chair"></label><div class="btns"><button class="btn pri wide big" data-act="hssave">Add it</button></div>', true); };
ACT.hssave = function () { var v = ($('hs-x').value || '').trim(); if (!v) return; put('hs:' + uid(), { x: v.slice(0, 80), b: me() }, true); closeSheet(); toast('Added to the hunt'); };
function huFill() { Array.prototype.forEach.call(document.querySelectorAll('img[data-hu]'), function (im) { if (im.getAttribute('src')) return; albSrc('h', im.getAttribute('data-hu') + ':' + me(), function (u) { if (u) im.src = u; else im.style.display = 'none'; }); }); }

/* ---------- treat scorecard ---------- */
function treatsHtml() {
  if (!connected()) return lockCard('The treat scorecard');
  var h = '<div class="card">', w = me();
  (T.treats || []).forEach(function (t, i) {
    var sum = 0, n = 0, mine = val('tr:' + i + ':' + w) || 0; each('tr:' + i + ':', function (k, v) { if (v > 0) { sum += +v; n++; } });
    h += '<div class="tr-row"><div class="nm"><b>' + esc(t) + '</b><span>' + (n ? (sum / n).toFixed(1) + ' · ' + n + (n === 1 ? ' vote' : ' votes') : 'Not rated yet') + '</span></div>' +
      (isHome() ? '' : '<div class="tr-stars" role="group" aria-label="Your score for ' + esc(t) + '">' + [1, 2, 3, 4, 5].map(function (s) { return '<button class="' + (s <= mine ? 'on' : '') + '" data-act="treat" data-i="' + i + '" data-s="' + s + '" aria-label="' + s + ' out of 5">🍦</button>'; }).join('') + '</div>') + '</div>';
  });
  return h + '</div>';
}
ACT.treat = function (el) { var k = 'tr:' + el.getAttribute('data-i') + ':' + me(), s = +el.getAttribute('data-s'); put(k, val(k) === s ? 0 : s); };

/* ---------- bingo: everyone's card is in a different order ---------- */
function bingoCard(w) { var src = (T.bingo || []).slice(0, 40), r = seeded(hash(w + '|' + (T.id || T.name))), i, j, t; for (i = src.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = src[i]; src[i] = src[j]; src[j] = t; } src = src.slice(0, 24); src.splice(12, 0, '★'); return src; }
function bingoLines(m) { var L = [], i, a = function (x) { return m[x] === '1'; }; for (i = 0; i < 5; i++) { L.push([0, 1, 2, 3, 4].map(function (c) { return i * 5 + c; })); L.push([0, 1, 2, 3, 4].map(function (r) { return r * 5 + i; })); } L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]); return L.filter(function (l) { return l.every(a); }).length; }
function bingoMarks(w) { var v = val('bg:' + w), m = v && typeof v.m === 'string' && v.m.length === 25 ? v.m : '0000000000001000000000000'; return m.slice(0, 12) + '1' + m.slice(13); }
function bingoHtml() {
  if (!connected()) return lockCard('Trip bingo');
  if ((T.bingo || []).length < 24) return '';
  var w = me(), card = bingoCard(w), m = bingoMarks(w), n = bingoLines(m);
  return '<div class="card"><p class="small" style="margin:0 0 8px">' + (isHome() ? 'Their cards are live. This is yours to play along.' : 'Spot it, tap it. Five in a row wins bragging rights.') + (n ? ' <b style="color:var(--accent)">' + (n === 1 ? 'BINGO!' : n + ' bingos!') + '</b>' : '') + '</p><div class="bg-grid">' +
    card.map(function (t, i) { return '<button class="' + (i === 12 ? 'free' : m[i] === '1' ? 'on' : '') + '" data-act="bingo" data-i="' + i + '"' + (i === 12 ? ' aria-label="Free space"' : ' aria-pressed="' + (m[i] === '1') + '"') + '>' + esc(t) + '</button>'; }).join('') + '</div></div>';
}
ACT.bingo = function (el) { var i = +el.getAttribute('data-i'), w = me(), m = bingoMarks(w), was = bingoLines(m); if (i === 12) return; m = m.slice(0, i) + (m[i] === '1' ? '0' : '1') + m.slice(i + 1); put('bg:' + w, { m: m }); if (bingoLines(m) > was) toast('BINGO! 🎉'); };

/* ---------- joke of the day ---------- */
function jokeToday() { var J = T.jokes || []; if (!J.length) return null; var i = Math.abs(Math.round((dateOf(today()) - dateOf('2026-01-01')) / 86400000)) % J.length; return J[i]; }
ACT.joke = function (el) { el.parentNode.querySelector('b').hidden = false; el.hidden = true; };

/* ---------- scoreboard and Trip Wrapped ---------- */
function scoreHtml() {
  var hs = huntScores(), pk = {}, rows = '';
  each('pk:', function (k, v) { if (v > 0) pk[k.slice(3)] = +v; });
  travelers().concat(T.people.filter(function (p) { return p.r === 'home'; })).forEach(function (p) { if (hs[p.n] || pk[p.n]) rows += '<tr><td>' + esc(p.as || p.n) + '</td><td>' + (hs[p.n] || 0) + ' hunt · ' + (pk[p.n] || 0) + ' caught</td></tr>'; });
  return '<div class="card">' + (rows ? '<table class="rows">' + rows + '</table>' : '<p class="small" style="margin:0">Hunt points and peekers caught show up here. A little visitor leans in from the corner now and then: tap it.</p>') + '</div>';
}
function wrappedHtml() {
  var hs = huntScores(), finds = 0, top = '', k, msgs = chatList().length, checks = 0, pkn = 0, best = '', bestAvg = 0;
  for (k in hs) { finds += hs[k]; if (!top || hs[k] > hs[top]) top = k; }
  each('ck:', function (k2, v) { if (v) checks++; }); each('pk:', function (k2, v) { pkn += +v || 0; });
  (T.treats || []).forEach(function (t, i) { var s = 0, n = 0; each('tr:' + i + ':', function (k2, v) { if (v > 0) { s += +v; n++; } }); if (n && s / n > bestAvg) { bestAvg = s / n; best = t; } });
  return '<div class="card navy wrapd"><div class="big">' + esc(T.short || T.name) + '</div><div class="small">' + tripDays().length + (tripDays().length === 1 ? ' day · ' : ' days · ') + travelers().length + (GA() ? ' of us' : ' travellers') + (T.people.length > travelers().length ? ' · ' + (T.people.length - travelers().length) + ' cheering from home' : '') + '</div>' +
    '<div class="grid"><div><b>' + ALB.items.length + '</b>photos</div><div><b>' + finds + '</b>hunt points</div><div><b>' + msgs + '</b>chat messages</div><div><b>' + pkn + '</b>peekers caught</div></div>' +
    (songs().length ? '<p style="margin:12px 0 0">🎵 ' + songs().length + (songs().length === 1 ? ' song' : ' songs') + ' on the trip playlist</p>' : '') +
    (top ? '<p style="margin:' + (songs().length ? '6px' : '12px') + ' 0 0">🏆 Top hunter: <b>' + esc(shown(top)) + '</b></p>' : '') + (best ? '<p style="margin:6px 0 0">🍦 Best treat: <b>' + esc(best) + '</b> (' + bestAvg.toFixed(1) + ')</p>' : '') +
    '<p class="small" style="margin:12px 0 0">Coming with the full service: your album as a printed photo book.</p></div>';
}

function renderFun() {
  var h = '', j = jokeToday(), n = connected() ? chatNew() : 0;
  h += '<button class="tile" data-act="chat" style="width:100%;margin-bottom:10px"><img src="' + tile('postcard') + '" alt=""><span>Family chat<small>' + (n ? n + ' new message' + (n === 1 ? '' : 's') : 'Everyone on the trip, and everyone following from home') + '</small></span></button>';
  if (j) h += '<div class="card joke"><span class="small">Joke of the day</span><br>' + esc(j[0]) + '<b hidden>' + esc(j[1]) + '</b><div class="btns"><button class="btn sm" data-act="joke">Tell me</button></div></div>';
  if (GA()) h += '<div class="tiles">' + [['nn', 'medal', 'Naughty or nice?'], ['cards', 'bingo', 'Party games']].map(function (t) { return '<button class="tile" data-act="hol" data-hol="' + t[0] + '"><img src="' + tile(t[1]) + '" alt=""><span>' + t[2] + '</span></button>'; }).join('') + '</div>';
  h += fold('hunt', 'Photo hunt', 'camera', huntHtml(), huntItems().length + ' to find');
  h += fold('album', 'The album', 'photos', albHtml(), ALB.items.length ? ALB.items.length + ' photos' : '');
  var sgN = connected() ? songs().length : 0;
  h += fold('music', 'Trip playlist', 'radio', musicHtml(), isLead() && connected() && muWait() ? muWait() + ' to add' : sgN ? sgN + (sgN === 1 ? ' song' : ' songs') : '');
  if ((T.treats || []).length) h += fold('treats', 'Treat scorecard', 'icecream', treatsHtml(), T.treats.length + ' treats');
  if ((T.bingo || []).length >= 24) h += fold('bingo', 'Trip bingo', 'bingo', bingoHtml(), '');
  if (kids().length) h += fold('kids', 'For the kids', 'sun', '<div class="card"><p style="margin:0 0 8px">Each kid gets the trip in their own words, with big type and a read-it-to-me button.</p><div class="chips wrapc">' + kids().map(function (p) { return '<button class="chip" data-act="kid" data-who="' + esc(p.n) + '">' + esc(p.n) + '’s ' + esc(T.short || 'trip') + '</button>'; }).join('') + '</div></div>', '');
  h += fold('score', 'Scoreboard', 'medal', scoreHtml(), '');
  if (phase() === 'after' || !LIVE) h += fold('wrapped', 'Trip Wrapped', 'gift', wrappedHtml(), phase() === 'after' ? '' : 'a peek');
  if (T.ad) h += '<div class="ad"><span>A word from our sponsor:</span> <b>' + esc(T.ad) + '</b></div>';
  draw('p-fun', h);
  albFill($('p-fun')); huFill();
  if (FOLD.album) albMaybeRefresh();
}

/* ---------- the kids' own pages ---------- */
var KZ = { who: '', d: '' };
function kidText(x, p) { var k = x.kid; if (!k) return ''; if (typeof k === 'string') return k; return (p && p.lvl === 'big' ? k.b || k.e : k.e || k.b) || ''; }
function kzOpen(w, d) { KZ.who = w; KZ.d = d || (itemsOn(today()) ? today() : T.days.length ? T.days[0].d : ''); $('kidz').className = 'kidz on'; lockPage(true); kzDraw(); $('kidz').scrollTop = 0; focIn($('kidz'), 'kidz'); }
function kzDraw() {
  var p = person(KZ.who) || { n: KZ.who }, ph = phase(), day = itemsOn(KZ.d), early = p.lvl !== 'big', j = jokeToday(), pk = (T.theme && T.theme.pk || ['case'])[0], h;
  h = '<div class="kz-top"><img src="' + A(GA() ? 'img/pk/snowman.webp' : 'img/mascot.webp') + '" alt=""><h2>' + esc(p.n) + '’s<br>' + esc(T.short || T.name) + '</h2><button class="kz-x" data-act="kidclose" aria-label="Close">' + ico('x') + '</button></div>';
  if (ph === 'before') h += '<div class="kz-big">' + sleeps() + (sleeps() === 1 ? ' more sleep!' : ' more sleeps!') + '</div>';
  else if (ph === 'during') h += '<div class="kz-big">It’s day ' + dayNo() + '!</div>';
  h += '<div class="chips">' + T.days.map(function (d) { var dt = dateOf(d.d); return '<button class="chip sm' + (d.d === KZ.d ? ' on' : '') + '" data-act="kidday" data-d="' + d.d + '">' + WD[dt.getDay()] + '</button>'; }).join('') + '</div>';
  var any = false;
  if (day) (day.items || []).forEach(function (x) {
    var t = kidText(x, p); if (!t || !forWho(x, p.n)) return; any = true;
    var mine = x['for'] && x['for'][p.n];
    h += '<div class="kz-card"><span class="em" aria-hidden="true">' + (x.ic || '⭐') + '</span>' + (x.at ? '<div class="tm">' + esc(x.at) + '</div>' : '') + '<span class="kz-t">' + esc(t) + (mine ? '<span class="kz-mine">' + esc(mine) + '</span>' : '') + '</span><br><button class="kz-say" data-act="say">' + ico('say') + 'Read it to me</button></div>';
  });
  if (!any) h += '<div class="kz-card"><span class="em">🌤️</span><span class="kz-t">' + (day ? 'A free day. What do you want to do?' : 'The plan is coming soon!') + '</span></div>';
  if (j) h += '<div class="kz-big">Joke time</div><div class="kz-card"><span class="kz-t">' + esc(j[0]) + ' … ' + esc(j[1]) + '</span><br><button class="kz-say" data-act="say">' + ico('say') + 'Read it to me</button></div>';
  h += '<div class="btns"><button class="btn pri big" data-act="kidhunt">' + ico('camera') + 'My photo hunt</button><button class="btn big" data-act="kidclose">Back to the grown-up app</button></div>';
  if (GA()) h += holKidHtml();
  if (early) h = h.replace(/kz-card"/g, 'kz-card" style="font-size:24px"');
  draw('kidz', h);
}
ACT.kid = function (el) { if (sheetOpen()) closeSheet(); kzOpen(el.getAttribute('data-who'), el.getAttribute('data-d')); };
ACT.kidday = function (el) { KZ.d = el.getAttribute('data-d'); kzDraw(); };
ACT.kidclose = function () { try { speechSynthesis.cancel(); } catch (e) {} $('kidz').className = 'kidz'; if (!overlayUp()) lockPage(false); focOut('kidz'); };
ACT.kidhunt = function () { ACT.kidclose(); secGo('fun', 'hunt'); };
ACT.say = function (el) {
  var t = el.parentNode.querySelector('.kz-t'); if (!t || !window.speechSynthesis) { toast('This phone can’t read aloud'); return; }
  try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t.textContent); u.rate = .92; u.pitch = 1.05; speechSynthesis.speak(u); } catch (e) {}
};

/* ---------- peekers: a little visitor leans in from a bottom corner; a tap catches it ---------- */
var PK = { t: 0, on: false, n: 0 };
function pkCan() { return T && connected() && !overlayUp() && !typing() && !document.hidden && get('pkon', 1); }
function pkReset() { clearTimeout(PK.t); PK.t = setTimeout(pkShow, 9000 + Math.random() * 7000); }
function pkShow() {
  var b = $('pk'), list = T && T.theme && T.theme.pk && T.theme.pk.length ? T.theme.pk : ['case'];
  if (!pkCan()) { PK.t = setTimeout(pkShow, 15000); return; }
  var im = $('pkimg'), name = list[PK.n++ % list.length];
  im.onload = function () { b.hidden = false; b.className = 'pk' + (Math.random() < .5 ? ' l' : '') + (/deer|snowman|elf/.test(name) ? ' side' : ''); void b.offsetWidth; b.classList.add('on'); PK.on = true; PK.t = setTimeout(pkHide, 5200); };
  im.onerror = function () { PK.t = setTimeout(pkShow, 60000); };
  im.src = A('img/pk/' + name + '.webp');
}
function pkHide() { var b = $('pk'); b.classList.remove('on'); b.classList.remove('got'); PK.on = false; setTimeout(function () { b.hidden = true; }, 520); clearTimeout(PK.t); PK.t = setTimeout(pkShow, 70000 + Math.random() * 40000); }
ACT.pk = function () {
  if (!PK.on) return; PK.on = false;
  var b = $('pk'), k = 'pk:' + me(), n = (+val(k) || 0) + 1; b.classList.add('got'); put(k, n);
  if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
  toast('Caught! That’s ' + n); clearTimeout(PK.t); PK.t = setTimeout(pkHide, 700);
};
