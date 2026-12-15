/* ====================================================================
   Games: Holiday Balderdash (multi-phone), Forehead Frenzy, trivia,
   Sketch-Off (iPad drawing for the TV), charades, emoji guess.
   ==================================================================== */
var GAME = '';
function openLayer(t, id) { GAME = id; $('layer-t').textContent = t; $('layer').className = 'layer on'; $('layer-b').scrollTop = 0; S.fast = id === 'bd'; focIn($('layer'), 'layer'); }
function closeLayer() { var was = GAME; GAME = ''; S.fast = false; $('layer').className = 'layer'; $('layer-b').innerHTML = ''; stopClock(); if (TAB === 'games') renderGames(); funLayerClose(was); focOut('layer'); }
function body(h) { $('layer-b').innerHTML = '<div class="wrap">' + h + '</div>'; }
function bestOf(prefix) {
  var a = [], k, v; for (k in S.map) if (k.indexOf(prefix) === 0 && !DAY_RE.test(k) && (v = S.map[k][0]) && v.b != null && isFinite(+v.b)) a.push([k.slice(prefix.length), +v.b]);
  if (prefix === 's:pk:') a = a.map(function (x) { return [x[0], x[1] - pkZero(x[0])]; }).filter(function (x) { return x[1] > 0; });
  return a.sort(function (p, q) { return q[1] - p[1]; });
}
/* A fresh start for someone's peeker count (v33). The count itself only ever goes up, in the family's copy and on
   every phone, so it cannot be set back; z:pk:<name> = {b: n} says "count from n", and the scoreboard shows the
   catches since. Written by hand through /sync when Nate asks for a clean slate. */
function pkToday() {   /* today's peeker catches, highest first */
  var a = [], d = '@' + scDay(), k, v;
  for (k in S.map) if (k.indexOf('s:pk:') === 0 && k.slice(-9) === d && (v = S.map[k][0]) && isFinite(+v.b) && +v.b > 0) a.push([k.slice(5, -9), +v.b]);
  return a.sort(function (p, q) { return q[1] - p[1]; });
}
function sbBoard(day) { var t = sbTally(day); return Object.keys(t).filter(function (k) { return t[k].th; }).map(function (k) { return [k, t[k].th]; }).sort(function (p, q) { return q[1] - p[1]; }); }
function pkZero(name) { var z = val('z:pk:' + name); return z && isFinite(+z.b) && +z.b > 0 ? +z.b : 0; }
function saveBest(key, score) {
  if (!connected()) return false;
  var k = key + me(), v = val(k) || { b: 0, n: 0 }, best = score > (v.b || 0);
  put(k, { b: Math.max(v.b || 0, score), n: (v.n || 0) + 1, l: score }, true);
  return best;
}
/* The Games tab: two shelves of painted tiles (the first of each is the wide one), then one scoreboard card that opens on a tap.
   A tile's picture is img/tiles/<id>.webp, 540 by 360. */
var GAMES = [
  ['fort', 'Snow Fort Fight', 'Two forts, two phones. Knock down their wall and splat them.', 't'],
  ['bd', 'Holiday Balderdash', 'Real holiday words nobody knows. Bluff the family with a made-up meaning.', 't'],
  ['ff', 'Forehead Frenzy', 'Phone on your forehead. The room gives clues.', 't'],
  ['draw', 'Sketch-Off', 'One draws on the big screen. Teams guess.', 't'],
  ['char', 'Charades', 'Secret cards and a timer.', 't'],
  ['emoji', 'Emoji Guess', 'Name the movie or song.', 't'],
  ['tc', 'Uncle Dave’s Trivia Cards', 'One reads, two teams shout. 98 cards.', 't'],
  ['jig', 'Uncle Dave’s Jigsaw Puzzles', 'Fifteen Christmas jigsaws to put together online.', 's'],
  ['deck', 'Deck the Wall', 'A bare fireplace wall. Hang the stockings, the garland and the rest your way.', 's'],
  ['snow', 'Build a Snowman', 'Roll the snowballs, stack them up and dress him your way.', 's'],
  ['triv', 'Christmas Trivia', 'Ten questions. Beat the family.', 's'],
  ['rank', 'Family Favorites', 'Rank your top ten movies and songs.', 's'],
  ['sb', 'Snowball Fight', 'Pick someone and let it fly.', 's'],
  ['nn', 'Naughty or Nice', 'Thumb on Santa’s scanner.', 's']
];
function gameTile(id, big) {
  var g = GAMES.filter(function (x) { return x[0] === id; })[0];
  return '<button class="gt' + (big ? ' big' : '') + '" data-game="' + g[0] + '"><img src="img/tiles/' + g[0] + '.webp" alt="" width="540" height="360"><span class="gtx"><b>' + g[1] + '</b><span>' + g[2] + '</span></span></button>';
}
/* The Games tab is a bookcase (v26): each game is a box stood face-out on a shelf. One case a shelf group,
   two shelves a case; a shelf is a painted picture (img/shelf/a-d.webp) and the boxes stand on its board.
   BOX: the box's colour and its darker edge. SHELVES: which picture, then what stands on it, left to right
   (a game id, or p-<name> for a decoration from img/shelf/). */
var BOX = { jig: ['#2D5A6B', '#173540'], fort: ['#1E5E8C', '#0E3554'], bd: ['#8C1F2D', '#541019'], ff: ['#252E5E', '#131838'], draw: ['#1F5A3C', '#0F3322'], char: ['#855A0E', '#553805'], emoji: ['#5B2A62', '#361739'], tc: ['#9A2E3A', '#5E1520'],
  deck: ['#7A3A1C', '#48200D'], snow: ['#2A4F8F', '#152B57'], triv: ['#16595E', '#0A3538'], rank: ['#A3342B', '#641B15'], sb: ['#2C5B8A', '#173654'], nn: ['#2E6B2E', '#183F18'] };
var SHELVES = [
  ['t', 'Play together', [['a', ['fort', 'bd', 'ff']], ['b', ['draw', 'char', 'emoji']], ['c', ['tc', 'p-nutcracker', 'p-snowglobe']]]],
  ['s', 'On your own', [['d', ['deck', 'snow', 'triv']], ['a', ['rank', 'sb', 'nn']], ['c', ['jig', 'p-lantern']]]]
];
function gameBox(id, n) {
  var g = GAMES.filter(function (x) { return x[0] === id; })[0], c = BOX[id] || ['#252E5E', '#131838'];
  return '<button class="bx bx' + n + '" data-game="' + g[0] + '" aria-label="' + esc(g[1] + '. ' + g[2]) + '" style="--bxc:' + c[0] + ';--bxd:' + c[1] + '"><span class="bx-f"><img src="img/tiles/' + g[0] + '.webp" alt="" width="540" height="360"><b>' + g[1] + '</b></span></button>';
}
function bookcase(sh) {
  return '<div class="bkc"><div class="bkc-top"><h2>' + sh[1] + '</h2></div>' + sh[2].map(function (row) {
    var n = 0;
    return '<div class="bkc-row"><img class="bkc-bg" src="img/shelf/' + row[0] + '.webp" alt="" width="1120" height="627"><div class="bkc-on">' + row[1].map(function (it) {
      return it.slice(0, 2) === 'p-' ? '<img class="bkc-p ' + it + '" src="img/shelf/' + it + '.webp" alt="">' : gameBox(it, n++);
    }).join('') + '</div></div>';
  }).join('') + '<div class="bkc-base"></div></div>';
}
var SB_OPEN = false;
function scoreCard() {
  if (!connected()) return '<div class="box sbrd off">' + ico('trophy') + '<div class="grow"><b>Scoreboard</b><p class="note">Connect with the family code and everyone’s scores show up here.</p><div class="btns"><button class="btn pri" data-act="family">Connect</button></div></div></div>';
  var boards = [['Balderdash', 'this game', bdTotals(), ' pts'], ['Trivia', 'best of 10', bestOf('s:triv:'), ''], ['Forehead Frenzy', 'best round', bestOf('s:ff:'), ''], ['Peekers today', 'caught today', pkToday(), ''], ['Peekers all time', 'caught since the start', bestOf('s:pk:'), ''], ['Snowballs today', 'thrown today', sbBoard(scDay()), ''], ['Snowballs all time', 'thrown since the start', sbBoard(), '']];
  var has = boards.filter(function (b) { return b[2].length; }), none = boards.filter(function (b) { return !b[2].length; });
  var lead = has.map(function (b) { return b[0] + ': ' + esc(b[2][0][0]) + ' ' + b[2][0][1]; }).join(' · ');
  var h = '<details class="box sbrd" id="sbrd"><summary>' + ico('trophy') + '<span class="grow"><b>Scoreboard</b><span class="note">' + (lead || 'No scores yet. Somebody has to go first.') + '</span></span>' + ico('chev', 'cv') + '</summary>';
  h += has.map(function (b) { return '<h3>' + b[0] + ' <small>' + b[1] + '</small></h3><ul class="board">' + b[2].map(function (x, i) { return '<li' + (x[1] === b[2][0][1] ? ' class="sb1"' : '') + '><span>' + esc(x[0]) + '</span><b>' + x[1] + b[3] + '</b></li>'; }).join('') + '</ul>'; }).join('');
  if (none.length) h += '<p class="note" style="margin-top:12px">No scores yet for ' + none.map(function (b) { return b[0]; }).join(', ').replace(/, ([^,]*)$/, ' or $1') + '.</p>';
  return h + '<p class="small" style="margin-top:10px">Shared with the family.</p></details>';
}
function renderGames() {
  var c = $('games'), r = bdCur(), h = '';
  if (r && r.st !== 'end') h += '<div class="live"><img class="lth" src="img/tiles/bd.webp" alt=""><div class="grow"><b>A Balderdash round is on</b><span class="note">' + esc(r.h) + ' is reading.</span></div><button class="btn pri" data-game="bd">Join</button></div>';
  h += '<div class="bkcs">' + SHELVES.map(bookcase).join('') + '</div>';
  h += scoreCard();
  if (renderGames.h === h && c.firstChild) return;   /* nothing changed since it was last drawn: leave the pictures alone (this runs every time the family's copy is checked) */
  renderGames.h = h; c.innerHTML = h;
  var d = $('sbrd'); if (d && d.tagName === 'DETAILS') d.open = SB_OPEN;
}
/* how a game ends: where that leaves you in the family */
function standing(prefix) {
  if (!connected()) return '';
  var a = bestOf(prefix); if (a.length < 2) return '';
  var best = a[0][1], mine = a.filter(function (x) { return x[0] === me(); })[0];
  var tops = a.filter(function (x) { return x[1] === best && x[0] !== me(); }).map(function (x) { return esc(x[0]); });
  if (mine && mine[1] === best) return tops.length ? 'You’re tied with ' + tops.join(' and ') + ' for the family’s best: ' + best + '.' : 'You hold the family’s best: ' + best + '.';
  return tops.join(' and ') + (tops.length > 1 ? ' hold' : ' holds') + ' the family’s best: ' + best + (mine ? '. Yours is ' + mine[1] + '.' : '.');
}

/* ---------- Holiday Balderdash ----------
   bd:game = {id}; bd:cur = {r, i, h, st: write|vote|reveal|end, g}; bd:<r>:x = {i, h, g, done};
   bd:<r>:f:<who> = fake meaning; bd:<r>:v:<who> = 'real' or the faker's name. */
var bdDraft = '', bdPaper = null;
function bdOn() { return GAME === 'bd'; }
function bdCur() { var e = S.map['bd:cur']; if (!e || !e[0] || !e[0].r) return null; if (Date.now() - e[1] > 4 * 3600e3) return null; return e[0]; }
function bdGameId() { var g = val('bd:game'); return g && g.id ? g.id : ''; }
function bdPart(r, kind) { var p = 'bd:' + r + ':' + kind + ':', o = {}, k; for (k in S.map) if (k.indexOf(p) === 0 && S.map[k][0]) o[k.slice(p.length)] = S.map[k][0]; return o; }
function bdRounds() { var a = [], k, m, g = bdGameId(); for (k in S.map) if ((m = /^bd:([a-z0-9]+):x$/.exec(k)) && S.map[k][0] && S.map[k][0].g === g) a.push({ r: m[1], x: S.map[k][0], t: S.map[k][1] }); return a.sort(function (p, q) { return p.t - q.t; }); }
function bdPoints(r, host) {
  var votes = bdPart(r, 'v'), pts = {}, anyReal = false, n = 0, v;
  for (v in votes) { n++; var k = votes[v]; if (k === 'real') { anyReal = true; pts[v] = (pts[v] || 0) + 2; } else if (k !== v) pts[k] = (pts[k] || 0) + 1; }
  if (n && !anyReal) pts[host] = (pts[host] || 0) + 3;
  return pts;
}
function bdCard(i) { return BALDER[i] || { w: 'A word from a newer version', m: 'Update the app to play this round: Home, at the bottom, “Check for the latest version.”' }; }
function bdTotals() {
  var t = {}; bdRounds().forEach(function (o) { if (!o.x.done) return; var p = bdPoints(o.r, o.x.h), k; for (k in p) t[k] = (t[k] || 0) + p[k]; });
  return Object.keys(t).map(function (k) { return [k, t[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
}
function bdOptions(cur) {
  var f = bdPart(cur.r, 'f'), o = [{ k: 'real', t: bdCard(cur.i).m }], k;
  for (k in f) o.push({ k: k, t: String(f[k]) });
  return shuffle(o.sort(function (a, b) { return a.k < b.k ? -1 : 1; }), hash(cur.r));
}
function bdStart() {
  if (!connected()) { bdPaperStart(); return; }
  var g = bdGameId(); if (!g) { g = uid(); put('bd:game', { id: g }); }
  var used = {}; bdRounds().forEach(function (o) { used[o.x.i] = 1; });
  var pool = []; BALDER.forEach(function (c, i) { if (!used[i]) pool.push(i); }); if (!pool.length) pool = BALDER.map(function (c, i) { return i; });
  var i = pool[Math.floor(Math.random() * pool.length)], r = uid();
  bdDraft = '';
  put('bd:' + r + ':x', { i: i, h: me(), g: g });
  put('bd:cur', { r: r, i: i, h: me(), st: 'write', g: g }, true);
  bdRender();
}
function bdSet(st) { var c = bdCur(); if (!c) return; c = Object.assign({}, c, { st: st }); if (st === 'reveal') { var x = val('bd:' + c.r + ':x') || {}; put('bd:' + c.r + ':x', Object.assign({}, x, { done: true })); } put('bd:cur', c, true); bdRender(); }
function bdNewGame() { put('bd:game', { id: uid() }); var c = bdCur(); if (c) put('bd:cur', Object.assign({}, c, { st: 'end' })); syncNow(); bdRender(); renderGames(); toast('New game: scores start at zero'); }
function bdBoard() {
  var t = bdTotals();
  return '<div class="box"><h3>Scores this game</h3>' + (t.length ? '<ul class="board">' + t.map(function (x) { return '<li><span>' + esc(x[0]) + '</span><b>' + x[1] + '</b></li>'; }).join('') + '</ul>' : '<p class="note">No rounds yet.</p>') +
    '<p class="small" style="margin-top:8px">2 points for picking the real meaning. 1 point for every vote your fake gets. The reader gets 3 if nobody finds the real one.</p></div>';
}
function bdRender() {
  if (!bdOn()) return;
  if (bdPaper) { bdPaperRender(); return; }
  if (typing() && $('bd-fake')) { bdStatusOnly(); return; }
  var c = bdCur(), h = '', mine = me();
  if (!connected()) {
    h = '<p class="lead">One person reads a strange (but real) holiday word. Everyone else makes up a meaning that sounds real. Then everyone guesses which one is true.</p>' +
      '<div class="box"><b>Play on everyone’s phone</b><p class="note">Connect with the family code and each person writes and votes on their own phone, with the scores kept for you.</p><div class="btns"><button class="btn pri" data-act="family">Connect</button></div></div>' +
      '<div class="box"><b>Or play with paper</b><p class="note">One phone, everybody else writes on slips of paper.</p><div class="btns"><button class="btn dark" data-act="bdpaper">Paper version</button></div></div>';
    body(h); return;
  }
  if (!c || c.st === 'end') {
    h = '<p class="lead">You read a strange (but real) holiday word out loud. Everyone else writes a meaning that sounds real on their own phone. Then everybody votes for the one they think is true.</p>' +
      '<div class="btns"><button class="btn pri big wide" data-act="bdstart">Start a round (I’ll read)</button></div>' + bdBoard() +
      '<div class="btns"><button class="btn" data-act="bdpaper">Paper version</button><button class="btn" data-act="bdnew">New game (scores to zero)</button></div>';
    body(h); return;
  }
  var card = bdCard(c.i), host = c.h === mine, fakes = bdPart(c.r, 'f'), votes = bdPart(c.r, 'v'), nf = Object.keys(fakes).length, nv = Object.keys(votes).length;
  h += '<p class="center note">' + esc(c.h) + ' is reading</p><p class="gbig">' + esc(card.w) + '</p>';
  if (c.st === 'write') {
    if (host) {
      h += '<div class="box"><b>Read the word out loud.</b> Spell it if you need to. Everyone writes a fake meaning on their phone.</div>' +
        '<div class="secret hid" id="bd-real" data-hold="1">Press and hold to peek at the real meaning</div>' +
        '<h3 style="margin-top:16px">Meanings in: ' + nf + '</h3><p class="note" id="bd-st">' + (nf ? Object.keys(fakes).map(esc).join(', ') : 'Waiting for the first one…') + '</p>' +
        '<div class="btns"><button class="btn pri big wide" data-act="bdvote"' + (nf ? '' : ' disabled') + '>Everyone’s in: start voting</button></div>';
    } else {
      var mineF = fakes[mine];
      h += '<label class="field"><span>Make up a meaning that sounds real</span><textarea id="bd-fake" maxlength="300" placeholder="It’s a…">' + esc(bdDraft || mineF || '') + '</textarea></label>' +
        '<div class="btns"><button class="btn pri big wide" data-act="bdsend">' + (mineF ? 'Update my meaning' : 'Send my meaning') + '</button></div>' +
        '<p class="note center" id="bd-st" style="margin-top:10px">' + (mineF ? ico('check') + ' Sent. You can change it until voting starts.' : '') + ' ' + nf + ' in so far.</p>';
    }
  } else if (c.st === 'vote') {
    if (host) {
      h += '<div class="box"><b>Read every meaning out loud, in this order.</b> Then everyone votes on their phone.</div>' +
        bdOptions(c).map(function (o, n) { return '<div class="opt">' + (n + 1) + '. ' + esc(o.t) + '</div>'; }).join('') +
        '<h3 style="margin-top:16px">Votes in: ' + nv + '</h3><p class="note" id="bd-st">' + (nv ? Object.keys(votes).map(esc).join(', ') : 'Waiting…') + '</p>' +
        '<div class="btns"><button class="btn pri big wide" data-act="bdreveal">Reveal the real one</button></div>';
    } else {
      var my = votes[mine];
      h += '<p class="center"><b>Which one is the real meaning?</b></p>' + bdOptions(c).map(function (o, n) {
        if (o.k === mine) return '<div class="opt" style="opacity:.5">' + (n + 1) + '. ' + esc(o.t) + '<small>Yours. You can’t vote for it.</small></div>';
        return '<button class="opt' + (my === o.k ? ' sel' : '') + '" data-bdv="' + esc(o.k) + '">' + (n + 1) + '. ' + esc(o.t) + '</button>';
      }).join('') + '<p class="note center" id="bd-st">' + (my ? ico('check') + ' Voted. Tap another to change it.' : '') + '</p>';
    }
  } else if (c.st === 'reveal') {
    var pts = bdPoints(c.r, c.h), voters = {};
    Object.keys(votes).forEach(function (v) { (voters[votes[v]] = voters[votes[v]] || []).push(v); });
    h += '<div class="opt right"><b>The real meaning:</b> ' + esc(card.m) + (voters.real ? '<small>Found it: ' + voters.real.map(esc).join(', ') + '</small>' : '<small>Nobody found it. ' + esc(c.h) + ' gets 3.</small>') + '</div>';
    Object.keys(fakes).forEach(function (k) {
      h += '<div class="opt">' + esc(fakes[k]) + '<small>by ' + esc(k) + (voters[k] ? ' · fooled ' + voters[k].map(esc).join(', ') : ' · fooled nobody') + '</small></div>';
    });
    var pk = Object.keys(pts);
    if (pk.length) h += '<p class="center" style="margin-top:10px">' + pk.map(function (k) { return '<span class="pill">' + esc(k) + ' +' + pts[k] + '</span>'; }).join(' ') + '</p>';
    h += '<div class="btns"><button class="btn pri big wide" data-act="bdstart">Next round (I’ll read)</button></div>' + bdBoard() +
      '<div class="btns"><button class="btn" data-act="bdnew">New game (scores to zero)</button></div>';
  }
  body(h);
}
function bdStatusOnly() {
  var c = bdCur(), e = $('bd-st'); if (!c || !e) return;
  if (c.st !== 'write') { var t = $('bd-fake'); if (t) t.blur(); setTimeout(bdRender, 50); return; }
  var nf = Object.keys(bdPart(c.r, 'f')).length; e.textContent = nf + ' in so far.';
}
function bdSend() {
  var c = bdCur(), t = $('bd-fake'); if (!c || !t) return;
  var v = t.value.trim().slice(0, 300); if (v.length < 3) { toast('Write a meaning first'); return; }
  t.blur(); bdDraft = ''; put('bd:' + c.r + ':f:' + me(), v, true); toast('Sent'); bdRender();
}
function bdVote(k) { var c = bdCur(); if (!c || c.st !== 'vote' || k === me()) return; put('bd:' + c.r + ':v:' + me(), k, true); bdRender(); }
/* paper version: one phone, slips of paper */
function bdPaperStart() { bdPaper = { order: shuffle(BALDER.map(function (c, i) { return i; })), n: 0, show: false }; bdPaperRender(); }
function bdPaperRender() {
  var p = bdPaper, card = BALDER[p.order[p.n % p.order.length]];
  body('<p class="center note">Paper version · word ' + (p.n + 1) + '</p><p class="gbig">' + esc(card.w) + '</p>' +
    '<div class="box"><ol style="margin-left:20px"><li>Read the word out loud.</li><li>Everyone writes a fake meaning on a slip of paper and hands it to you.</li><li>Mix in the real one, read them all, and everyone votes.</li></ol></div>' +
    (p.show ? '<div class="opt right"><b>Real meaning:</b> ' + esc(card.m) + '</div>' : '<div class="btns"><button class="btn dark big wide" data-act="bdpshow">Show me the real meaning</button></div>') +
    '<div class="btns"><button class="btn pri big wide" data-act="bdpnext">Next word</button></div>' +
    (connected() ? '<div class="btns"><button class="btn" data-act="bdphones">Play on everyone’s phones instead</button></div>' : ''));
}

/* ---------- a shared one-minute clock ---------- */
var CLK = { t: 0, end: 0, el: null, cb: null };
function startClock(sec, el, cb) { stopClock(); CLK.end = Date.now() + sec * 1000; CLK.el = el; CLK.cb = cb; tickClock(); CLK.t = setInterval(tickClock, 200); awake(true); }
/* A phone that dims and locks in the middle of a 60-second round ruins it: hold the screen on while a clock runs. */
function awake(on) {
  try {
    if (on) { if (!awake.lock && navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(function (l) { awake.lock = l; l.addEventListener('release', function () { if (awake.lock === l) awake.lock = null; }); if (!CLK.t) awake(false); })['catch'](function () {}); }
    else if (awake.lock) { var l = awake.lock; awake.lock = null; l.release()['catch'](function () {}); }
  } catch (e) {}
}
document.addEventListener('visibilitychange', function () { if (!document.hidden && CLK.t) awake(true); });
function tickClock() {
  var left = Math.max(0, Math.ceil((CLK.end - Date.now()) / 1000)), el = typeof CLK.el === 'string' ? $(CLK.el) : CLK.el;
  if (el) { el.textContent = Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2); el.className = el.className.replace(/ ?low/, '') + (left <= 10 ? ' low' : ''); }
  if (left <= 0) { var cb = CLK.cb; stopClock(); if (navigator.vibrate) navigator.vibrate(400); if (cb) cb(); }
}
function stopClock() { clearInterval(CLK.t); CLK.t = 0; awake(false); }

/* ---------- Forehead Frenzy ---------- */
var FF = { on: false, deck: null, words: [], i: 0, got: [], pass: [], arm: true, phase: '', motion: false };
function ffMenu() {
  body('<ul class="rules"><li>Phone sideways on your forehead, screen out.</li><li>The room shouts clues. Nobody says the word.</li><li>Tip it <b>down</b> when you get it, <b>up</b> to pass. Tapping the right or left side works too.</li></ul>' +
    '<h3>Pick a deck <small>60 seconds a round</small></h3>' + DECKS.map(function (d) { return '<button class="opt" data-ffdeck="' + d.id + '"><i class="oe">' + d.e + '</i>' + esc(d.name) + '</button>'; }).join('') +
    '<button class="opt" data-ffdeck="mix">' + ico('die') + 'Mix of everything</button>' +
    '<p class="small" style="margin-top:10px">On iPhone, tap Allow when it asks about motion. ' + (get('fflip', 0) ? 'Tilt is flipped. ' : '') + '<button class="lnk" data-act="fflip">Tilt working backwards? Flip it</button></p>');
}
function ffStart(deckId) {
  var words = deckId === 'mix' ? DECKS.reduce(function (a, d) { return a.concat(d.w); }, []) : DECKS.filter(function (d) { return d.id === deckId; })[0].w;
  FF.words = shuffle(words); FF.i = 0; FF.got = []; FF.pass = []; FF.arm = false; FF.on = true; FF.deck = deckId;
  function go() { ffShow('wait'); var n = 3, el = $('fh'); el.innerHTML = '<button class="q" data-act="ffquit" aria-label="Stop">' + ico('x') + '</button><div><div class="w">Get ready</div><div class="sub">Phone on your forehead, screen out</div></div>';
    setTimeout(function tick() { if (!FF.on) return; if (n === 0) { ffRun(); return; } el.innerHTML = '<button class="q" data-act="ffquit" aria-label="Stop">' + ico('x') + '</button><div class="w">' + n + '</div>'; n--; setTimeout(tick, 900); }, 1400); }
  if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') {
    DeviceMotionEvent.requestPermission().then(function (s) { FF.motion = s === 'granted'; go(); })['catch'](function () { FF.motion = false; go(); });
  } else { FF.motion = !!window.DeviceMotionEvent; go(); }
}
function ffShow(cls) { $('fh').className = 'fh on ' + cls; focIn($('fh'), 'fh'); }
function ffRun() {
  FF.phase = 'play'; FF.arm = true; ffWord();
  startClock(60, 'fh-t', ffDone);
}
function ffWord() {
  if (FF.i >= FF.words.length) { ffDone(); return; }
  ffShow(''); $('fh').innerHTML = '<span class="s">' + FF.got.length + '</span><button class="q" data-act="ffquit" aria-label="Stop">' + ico('x') + '</button><span class="t" id="fh-t"></span><div class="w">' + esc(FF.words[FF.i]) + '</div><div class="h">Down = got it · Up = pass · or tap right / left</div>';
  tickClock();
}
function ffMark(ok) {
  if (FF.phase !== 'play') return;
  (ok ? FF.got : FF.pass).push(FF.words[FF.i]); FF.i++;
  if (navigator.vibrate) navigator.vibrate(ok ? 60 : [30, 40, 30]);
  ffShow(ok ? 'ok' : 'pass'); $('fh').innerHTML = '<div class="w">' + (ok ? 'Got it!' : 'Pass') + '</div>';
  FF.phase = 'flash'; setTimeout(function () { if (FF.on && FF.phase === 'flash') { FF.phase = 'play'; ffWord(); } }, 650);
}
function ffDone() {
  if (!FF.on) return; stopClock(); FF.on = false; FF.phase = '';
  $('fh').className = 'fh'; $('fh').innerHTML = ''; focOut('fh');
  var best = saveBest('s:ff:', FF.got.length), st = standing('s:ff:');
  if (FF.got.length) cheer(best);
  body('<p class="gbig">' + FF.got.length + ' right' + (FF.got.length ? '!' : '') + '</p>' + (best ? '<p class="center"><span class="pill">' + ico('trophy') + 'Your best yet</span></p>' : '') + (st ? '<p class="center note">' + st + '</p>' : '') +
    '<div class="box"><h3>Got them</h3><p>' + (FF.got.map(esc).join(', ') || '—') + '</p><h3 style="margin-top:10px">Passed</h3><p>' + (FF.pass.map(esc).join(', ') || '—') + '</p></div>' +
    '<div class="btns"><button class="btn pri big" data-ffdeck="' + FF.deck + '">Play again</button><button class="btn" data-act="ffmenu">Pick a deck</button></div>' +
    (connected() ? '<p class="small">Score shared with the family as ' + esc(me()) + '.</p>' : ''));
}
function ffQuit() { FF.on = false; FF.phase = ''; stopClock(); $('fh').className = 'fh'; $('fh').innerHTML = ''; focOut('fh'); ffMenu(); }
window.addEventListener('devicemotion', function (e) {
  if (!FF.on || FF.phase !== 'play' && FF.phase !== 'flash') return;
  var g = e.accelerationIncludingGravity; if (!g || g.z == null) return;
  var z = g.z * (isIOS() ? 1 : -1) * (get('fflip', 0) ? -1 : 1); // screen toward the floor = positive
  if (Math.abs(z) < 3.5) { FF.arm = true; return; }
  if (!FF.arm || FF.phase !== 'play') return;
  if (z > 7) { FF.arm = false; ffMark(true); } else if (z < -7) { FF.arm = false; ffMark(false); }
});
$('fh').addEventListener('click', function (e) {
  if (e.target.closest('[data-act]')) return;
  if (FF.phase !== 'play') return;
  ffMark(e.clientX > window.innerWidth / 2);
});

/* ---------- Christmas trivia ---------- */
var TV = null;
function tvMenu() {
  var who = connected() ? me() : (TV && TV.who) || '';
  body('<p class="center lead">Ten questions. Pass the phone around, or each play on your own.</p>' +
    (connected() ? '<p class="center note">Playing as <b>' + esc(me()) + '</b></p>' : '<div class="field"><span>Who’s playing?</span><div class="chips">' + PEOPLE.map(function (p) { return '<button class="chip' + (p === who ? ' on' : '') + '" data-tvwho="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div></div>') +
    '<button class="opt" data-tvgo="all">' + ico('people') + 'Questions for everybody</button><button class="opt" data-tvgo="kids">' + ico('star') + 'Questions for kids</button>');
}
function tvStart(level) {
  var pool = TRIVIA.filter(function (q) { return level === 'kids' ? q.k : true; });
  TV = { who: connected() ? me() : (TV && TV.who) || '', qs: shuffle(pool).slice(0, 10), n: 0, score: 0, picked: -1, level: level };
  tvShow();
}
function tvShow() {
  var q = TV.qs[TV.n]; if (!q) { tvDone(); return; }
  if (!q.order) q.order = shuffle([0, 1, 2, 3]);
  var h = '<div class="prog"><i style="width:' + (TV.n * 10) + '%"></i></div><p class="note">Question ' + (TV.n + 1) + ' of ' + TV.qs.length + ' · ' + TV.score + ' right</p><h3 style="font-size:21px;margin:8px 0 6px">' + esc(q.q) + '</h3>';
  h += q.order.map(function (o) {
    var cls = TV.picked < 0 ? '' : o === 0 ? ' right' : o === TV.picked ? ' wrong' : '';
    return '<button class="opt' + cls + '" data-tva="' + o + '"' + (TV.picked >= 0 ? ' disabled' : '') + '>' + esc(q.a[o]) + '</button>';
  }).join('');
  if (TV.picked >= 0) h += '<div class="btns"><button class="btn pri big wide" data-act="tvnext">' + (TV.n + 1 < TV.qs.length ? 'Next question' : 'See my score') + '</button></div>';
  body(h);
}
function tvAnswer(o) { if (TV.picked >= 0) return; TV.picked = o; if (o === 0) TV.score++; if (navigator.vibrate) navigator.vibrate(o === 0 ? 50 : [40, 50, 40]); tvShow(); }
function tvNext() { TV.n++; TV.picked = -1; tvShow(); }
function tvDone() {
  var best = connected() && saveBest('s:triv:', TV.score), st = standing('s:triv:');
  if (TV.score >= 6 || best) cheer(TV.score >= 9 || best);
  body('<p class="gbig">' + TV.score + ' out of ' + TV.qs.length + '</p><p class="center lead">' + (TV.score >= 9 ? 'Christmas genius! 🌟' : TV.score >= 6 ? 'Nicely done! 🎄' : 'The elves are proud of you. 🧝') + '</p>' + (best ? '<p class="center"><span class="pill">' + ico('trophy') + 'Your best yet</span></p>' : '') + (st ? '<p class="center note">' + st + '</p>' : '') +
    '<div class="btns"><button class="btn pri big" data-tvgo="' + TV.level + '">Play again</button><button class="btn" data-act="tvmenu">Change player</button></div>');
}

/* ---------- Sketch-Off: drawing screen for the iPad, secret words on a phone ---------- */
var DRAW_WORDS = ['Snowman', 'Candy cane', 'Reindeer', 'Christmas tree', 'Santa', 'Elf', 'Present', 'Stocking', 'Gingerbread man', 'Sleigh', 'Snowflake', 'Ornament', 'Wreath', 'Fireplace', 'Igloo', 'Penguin', 'Polar bear', 'Hot cocoa', 'Mittens', 'Ice skates', 'Sled', 'Bell', 'Star', 'Angel', 'Chimney', 'Cookies and milk', 'North Pole', 'Nutcracker', 'Snow globe', 'Grinch', 'Rudolph', 'Frosty', 'Train', 'Teddy bear', 'Fondue', 'Ugly sweater', 'Snowball fight', 'Mistletoe', 'Lights', 'Scarf', 'Pine cone', 'Elf on the shelf', 'Gift bow', 'Candle', 'Owl', 'Cabin', 'Hat', 'Moose', 'Christmas lights', 'Sleeping in'];
function drawMenu() {
  body('<ul class="rules"><li>Draw on the biggest screen in the room: a tablet propped up, or one mirrored to the TV.</li><li>Whoever is drawing gets a secret word on their own phone.</li><li>One minute to draw it. Two teams shout guesses.</li></ul>' +
    '<button class="opt" data-act="drawopen">' + ico('pencil') + 'Open the drawing screen here</button><button class="opt" data-act="wordcard">' + ico('eyeoff') + 'Give me a secret word</button>');
}
var DW = { strokes: [], color: '#16241E', size: 6, cur: null, cv: null, ctx: null, red: 0, green: 0, words: null, n: 0 };
var DCOL = ['#16241E', '#C4243A', '#1F8A4C', '#2F5D8C', '#E2B24A', '#7A4A9E', '#B5651D', '#F28DB2'];
function drawOpen() {
  var d = $('draw');
  d.innerHTML = '<canvas id="dcv"></canvas><div class="dtop"><button class="dclock" id="dclock" data-act="dclock">1:00</button><div class="dteams"><button data-act="dred" aria-label="A point for the red team"><i class="dot r"></i><span id="dred">' + DW.red + '</span></button><button data-act="dgreen" aria-label="A point for the green team"><i class="dot g"></i><span id="dgreen">' + DW.green + '</span></button><button data-act="dwin">Finish</button><button data-act="drawclose" aria-label="Close" style="min-width:44px">' + ico('x') + '</button></div></div>' +
    '<div class="dtools">' + DCOL.map(function (c) { return '<button class="c' + (c === DW.color ? ' on' : '') + '" style="background:' + c + '" data-dcol="' + c + '" aria-label="Color"></button>'; }).join('') +
    '<button class="t' + (DW.color === '#ffffff' ? ' on' : '') + '" data-dcol="#ffffff" aria-pressed="' + (DW.color === '#ffffff') + '">Eraser</button>' + [[3, 'Thin line'], [6, 'Medium line'], [18, 'Thick line']].map(function (z) { var d = Math.min(18, z[0] + 3); return '<button class="t z' + (DW.size === z[0] ? ' on' : '') + '" data-dsize="' + z[0] + '" aria-label="' + z[1] + '" aria-pressed="' + (DW.size === z[0]) + '"><i style="width:' + d + 'px;height:' + d + 'px"></i></button>'; }).join('') + '<button class="t" data-act="dundo">Undo</button><button class="t" data-act="dclear">Clear</button></div>';
  d.className = 'draw on'; focIn(d, 'draw');
  var cv = $('dcv'); DW.cv = cv; DW.ctx = cv.getContext('2d'); drawSize();
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} DW.cur = { c: DW.color, s: DW.size, p: [[e.clientX, e.clientY]] }; DW.strokes.push(DW.cur); drawAll(); });
  cv.addEventListener('pointermove', function (e) { if (!DW.cur) return; e.preventDefault(); var ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; ev.forEach(function (q) { DW.cur.p.push([q.clientX, q.clientY]); }); drawSeg(DW.cur); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { cv.addEventListener(t, function () { DW.cur = null; }); });
}
function drawSize() { var cv = DW.cv; if (!cv) return; var r = window.devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; DW.ctx.setTransform(r, 0, 0, r, 0, 0); drawAll(); }
window.addEventListener('resize', function () { if ($('draw').className.indexOf('on') > 0) drawSize(); });
function strokePath(s, from) {
  var x = DW.ctx; x.strokeStyle = s.c; x.lineWidth = s.c === '#ffffff' ? s.s * 3 : s.s; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); var p = s.p, i = Math.max(0, from); x.moveTo(p[i][0], p[i][1]); if (p.length === 1) x.lineTo(p[0][0] + .1, p[0][1]); for (i++; i < p.length; i++) x.lineTo(p[i][0], p[i][1]); x.stroke();
}
function drawSeg(s) { strokePath(s, s.p.length - 4); }
function drawAll() { var x = DW.ctx; x.fillStyle = '#fff'; x.fillRect(0, 0, innerWidth, innerHeight); DW.strokes.forEach(function (s) { strokePath(s, 0); }); }
function drawClose() { stopClock(); $('draw').className = 'draw'; $('draw').innerHTML = ''; DW.cv = null; focOut('draw'); }
/* the tools show what is picked: one colour or the eraser, and one line width */
function drawTools() {
  Array.prototype.forEach.call(document.querySelectorAll('#draw [data-dcol]'), function (b) { var on = b.getAttribute('data-dcol') === DW.color; b.classList[on ? 'add' : 'remove']('on'); b.setAttribute('aria-pressed', on); });
  Array.prototype.forEach.call(document.querySelectorAll('#draw [data-dsize]'), function (b) { var on = +b.getAttribute('data-dsize') === DW.size; b.classList[on ? 'add' : 'remove']('on'); b.setAttribute('aria-pressed', on); });
}
/* Finish: which team guessed more */
function drawWin() {
  var r = DW.red, g = DW.green;
  if (!r && !g) { toast('Tap a team’s dot each time they guess one'); return; }
  stopClock(); cheer(true);
  var w = $('draw').querySelector('.dwin'); if (w) w.parentNode.removeChild(w);
  w = document.createElement('div'); w.className = 'dwin ' + (r === g ? 'tie' : r > g ? 'r' : 'g');
  w.innerHTML = '<div><p class="gbig">' + (r === g ? 'A tie!' : (r > g ? 'Red' : 'Green') + ' team wins!') + '</p><p class="lead">' + Math.max(r, g) + ' to ' + Math.min(r, g) + '</p><div class="btns" style="justify-content:center"><button class="btn pri big" data-act="dagain">Play again</button><button class="btn big" data-act="drawclose">Done</button></div></div>';
  $('draw').appendChild(w);
}
function wordCard() {
  if (!DW.words) DW.words = shuffle(DRAW_WORDS);
  var w = DW.words[DW.n % DW.words.length];
  body('<p class="center note">Only you look at this one.</p><div class="secret hid" data-hold="1" data-word="' + esc(w) + '">Press and hold to see your word</div>' +
    '<div class="btns"><button class="btn pri big wide" data-act="wordnext">Next word</button></div><p class="small center" style="margin-top:8px">Start the clock on the drawing screen when you’re ready.</p>');
}

/* ---------- Charades ---------- */
var CH = { deck: 'act', words: null, n: 0 };
function chMenu() {
  body('<p class="center lead">No talking. Act it out for your team.</p><h3>Pick a deck <small>60 seconds a card</small></h3>' + DECKS.filter(function (d) { return d.id !== 'food'; }).map(function (d) {
    return '<button class="opt" data-chdeck="' + d.id + '"><i class="oe">' + d.e + '</i>' + esc(d.name) + '</button>'; }).join(''));
}
function chCard() {
  if (CH.n >= CH.words.length) { cheer(true); body('<p class="gbig">That’s the whole deck!</p><p class="center lead">All ' + CH.words.length + ' cards acted out. Take a bow.</p><div class="btns" style="justify-content:center"><button class="btn pri big" data-act="chmenu">Pick another deck</button></div>'); return; }
  var w = CH.words[CH.n];
  body('<p class="center note">' + esc(DECKS.filter(function (d) { return d.id === CH.deck; })[0].name) + ' · card ' + (CH.n + 1) + ' of ' + CH.words.length + '</p><div class="secret hid" data-hold="1" data-word="' + esc(w) + '">Press and hold to see your card</div>' +
    '<p class="gbig" id="chclock" style="font-size:46px">1:00</p><div class="btns"><button class="btn dark big" data-act="chgo">Start the clock</button><button class="btn pri big" data-act="chnext">Next card</button><button class="btn" data-act="chmenu">Decks</button></div>');
}

/* ---------- Emoji guess ---------- */
var EM = { order: null, n: 0, show: false };
function emShow() {
  if (!EM.order) EM.order = shuffle(EMOJI.map(function (x, i) { return i; }));
  if (EM.n >= EM.order.length) { cheer(true); body('<p class="gbig">That’s all ' + EMOJI.length + '!</p><p class="center lead">Every movie and song, guessed.</p><div class="btns" style="justify-content:center"><button class="btn pri big" data-act="emagain">Shuffle and go again</button></div>'); return; }
  var e = EMOJI[EM.order[EM.n]];
  body('<p class="center note">' + (EM.n + 1) + ' of ' + EMOJI.length + ' · a Christmas movie or song</p><p class="center" style="font-size:74px;line-height:1.2;margin:18px 0">' + e[0] + '</p>' +
    (EM.show ? '<p class="gbig">' + esc(e[1]) + '</p>' : '<div class="btns"><button class="btn dark big wide" data-act="emshow">Show the answer</button></div>') +
    '<div class="btns"><button class="btn pri big wide" data-act="emnext">Next one</button></div>');
}

/* ---------- Uncle Dave's Jigsaw Puzzles (v53) ----------
   A page of painted cards; each opens Dave's puzzle on Jigidi in the browser. Done marks are kept per phone (mh.jig). */
function jgShow() {
  var done = get('jig', null) || {}, n = JIGSAWS.filter(function (j) { return done[j[1]]; }).length;
  body('<p class="lead">Fifteen Christmas jigsaw puzzles Uncle Dave made. Tap one to open it on Jigidi. It may ask you to show you’re a real person first.</p>' +
    (n ? '<p class="small center">' + n + ' of ' + JIGSAWS.length + ' done on this phone.</p>' : '') +
    '<div class="jg-grid">' + JIGSAWS.map(function (j, i) {
      var d = !!done[j[1]];
      return '<div class="jg-card' + (d ? ' done' : '') + '"><a class="jg-open" href="https://www.jigidi.com/created.php?id=' + encodeURIComponent(j[1]) + '" target="_blank" rel="noopener" aria-label="Open ' + esc(j[0]) + ' on Jigidi">' +
        '<span class="jg-pic"><img class="jg-blur" src="img/jig/' + (i + 1) + '.webp" alt="" loading="lazy"><img class="jg-img" src="img/jig/' + (i + 1) + '.webp" alt="" loading="lazy"><i class="jg-num">' + (i + 1) + '</i>' + (d ? '<b class="jg-tick">' + ico('check') + 'Done</b>' : '') + '</span>' +
        '<span class="jg-name">' + esc(j[0]) + '<small>' + j[2] + ' pieces</small></span></a>' +
        '<button class="jg-mark" data-jig="' + esc(j[1]) + '" aria-pressed="' + d + '">' + (d ? 'Not done yet' : 'Mark done') + '</button></div>';
    }).join('') + '</div>');
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-jig]'); if (!b) return;
  var done = get('jig', null) || {}, id = b.getAttribute('data-jig');
  if (done[id]) delete done[id]; else { done[id] = 1; sfx.ding(); }
  set('jig', done); var y = $('layer-b').scrollTop; jgShow(); $('layer-b').scrollTop = y;
});

/* ---------- Uncle Dave's Trivia Cards (v48) ----------
   His paper decks, read from photos: TRIVIA_CARDS in data.js, [question, answer]. One phone reads; two teams
   (red and green) shout answers. Where the game stands is kept per phone (mh.tc): order, card, red, green, shown. */
function tcState() {
  var s = get('tc', null);
  if (!s || !s.o || s.o.length !== TRIVIA_CARDS.length) s = { o: shuffle(TRIVIA_CARDS.map(function (x, i) { return i; })), n: 0, r: 0, g: 0, sh: false, st: false };
  return s;
}
function tcScore(s) {
  return '<div class="tc-score"><span><i class="tc-dot r"></i>Red <b>' + s.r + '</b></span><span><i class="tc-dot g"></i>Green <b>' + s.g + '</b></span></div>';
}
function tcShow() {
  var s = tcState(), N = TRIVIA_CARDS.length;
  if (!s.st) {
    body('<ul class="rules"><li>Split into two teams, Red and Green. One person holds the phone and reads.</li><li>Read the card out loud. First team to shout the right answer gets the point.</li><li>Tap Show the answer, then tap who got it.</li></ul>' +
      '<p class="center small">' + N + ' cards from Uncle Dave’s Christmas trivia decks.</p>' +
      (s.n ? tcScore(s) + '<p class="center small">Card ' + (s.n + 1) + ' of ' + N + ' is next.</p>' : '') +
      '<div class="btns"><button class="btn pri big wide" data-act="tcgo">' + (s.n ? 'Keep going' : 'Deal the first card') + '</button>' + (s.n ? '<button class="btn wide" data-act="tcnew">New game</button>' : '') + '</div>');
    return;
  }
  if (s.n >= N) {
    cheer(true);
    body('<p class="gbig">' + (s.r === s.g ? 'A tie!' : (s.r > s.g ? 'Red' : 'Green') + ' team wins!') + '</p>' + tcScore(s) + '<p class="center lead">That’s every card in the deck.</p><div class="btns" style="justify-content:center"><button class="btn pri big" data-act="tcnew">Shuffle and play again</button></div>');
    return;
  }
  var c = TRIVIA_CARDS[s.o[s.n]];
  body(tcScore(s) + '<p class="center note">Card ' + (s.n + 1) + ' of ' + N + '</p><div class="tc-card"><p class="tc-q">' + esc(c[0]) + '</p>' +
    (s.sh ? '<p class="tc-a">' + esc(c[1]) + '</p>' : '') + '</div>' +
    (s.sh ? '<div class="btns tc-who"><button class="btn big tc-red" data-act="tcr">Red got it</button><button class="btn big tc-green" data-act="tcg">Green got it</button></div><div class="btns"><button class="btn wide" data-act="tcx">Nobody · next card</button></div>'
      : '<div class="btns"><button class="btn dark big wide" data-act="tcshow">Show the answer</button></div><div class="btns"><button class="btn wide" data-act="tcskip">Skip this card</button></div>'));
}
function tcAct(a) {
  var s = tcState();
  if (a === 'tcgo') s.st = true;
  else if (a === 'tcnew') { del('tc'); s = tcState(); s.st = true; }
  else if (a === 'tcshow') s.sh = true;
  else { if (a === 'tcr') s.r++; if (a === 'tcg') s.g++; if (a === 'tcr' || a === 'tcg') sfx.ding(); s.n++; s.sh = false; }
  set('tc', s); tcShow(); $('layer-b').scrollTop = 0;
}

/* ---------- press-and-hold cards ---------- */
function holdOn(el) {
  if (!el) return;
  if (el.id === 'bd-real') { var c = bdCur(); if (c) el.textContent = bdCard(c.i).m; }
  else el.textContent = el.getAttribute('data-word');
  el.className = 'secret';
}
function holdOff(el) {
  if (!el) return;
  el.className = 'secret hid';
  el.textContent = el.id === 'bd-real' ? 'Press and hold to peek at the real meaning' : 'Press and hold to see your ' + (GAME === 'char' ? 'card' : 'word');
}
document.addEventListener('pointerdown', function (e) { var h = e.target.closest && e.target.closest('[data-hold]'); if (h) { e.preventDefault(); holdOn(h); } });
['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { document.addEventListener(t, function (e) { var h = e.target.closest && e.target.closest('[data-hold]'); if (h) holdOff(h); }, true); });
document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-hold]')) e.preventDefault(); });

function openGame(id) {
  if (id === 'bd') { bdPaper = null; openLayer('Holiday Balderdash', 'bd'); bdRender(); if (connected()) syncNow(); }
  else if (id === 'ff') { openLayer('Forehead Frenzy', 'ff'); ffMenu(); }
  else if (id === 'triv') { openLayer('Christmas Trivia', 'triv'); tvMenu(); }
  else if (id === 'draw') { openLayer('Sketch-Off', 'draw'); drawMenu(); }
  else if (id === 'char') { openLayer('Charades', 'char'); chMenu(); }
  else if (id === 'deck') { deckOpen(); }
  else if (id === 'snow') { deckOpen('snow'); }
  else if (id === 'fort') { ftOpen(); }
  else if (id === 'rank') { openLayer('Family Favorites', 'rank'); rkRender(); if (connected()) syncNow(); }
  else if (id === 'emoji') { openLayer('Emoji Guess', 'emoji'); EM.show = false; emShow(); }
  else if (id === 'jig') { openLayer('Uncle Dave’s Jigsaw Puzzles', 'jig'); jgShow(); }
  else if (id === 'tc') { openLayer('Uncle Dave’s Trivia Cards', 'tc'); var s = tcState(); s.st = false; s.sh = false; set('tc', s); tcShow(); }
  else if (id === 'tree') treeOpen();
  else if (id === 'nn') nnOpen();
  else if (id === 'sb') sbSheet();
}

/* ---------- Family Favorites: everyone ranks their top ten Christmas movies and songs ----------
   A person's ranking is one shared entry, rk:m:<name> or rk:s:<name>, holding the titles in order. */
var RK = { kind: 'm', view: 'mine' };
function rkList() { return RK.kind === 'm' ? RANK_MOVIES : RANK_SONGS; }
function rkMine() { var v = val('rk:' + RK.kind + ':' + me()); return v && v.r ? v.r.slice() : []; }
function rkAll() { var out = [], p = 'rk:' + RK.kind + ':', k, v; for (k in S.map) if (k.indexOf(p) === 0 && (v = S.map[k][0]) && v.r && v.r.length) out.push([k.slice(p.length), v.r]); return out; }
function rkRender() {
  var noun = RK.kind === 'm' ? 'movies' : 'songs';
  var h = '<div class="seg"><button class="chip' + (RK.kind === 'm' ? ' on' : '') + '" data-rk="kind" data-v="m">Movies</button><button class="chip' + (RK.kind === 's' ? ' on' : '') + '" data-rk="kind" data-v="s">Songs</button></div>';
  if (!connected()) { body(h + '<div class="box"><p class="note">Connect with the family code to rank your favorites and see the family’s list.</p><div class="btns"><button class="btn pri" data-act="family">Connect</button></div></div>'); return; }
  h += '<div class="seg"><button class="chip sm' + (RK.view === 'mine' ? ' on' : '') + '" data-rk="view" data-v="mine">My top ten</button><button class="chip sm' + (RK.view === 'all' ? ' on' : '') + '" data-rk="view" data-v="all">The family’s list</button></div>';
  if (RK.view === 'mine') {
    var mine = rkMine();
    h += scopeTag();
    h += mine.length ? '<ol class="rk">' + mine.map(function (t, i) {
      return '<li><b>' + (i + 1) + '</b><span>' + esc(t) + '</span><button class="rkb" data-rk="up" data-v="' + i + '" aria-label="Move up"' + (i ? '' : ' disabled') + '>' + ico('up') + '</button><button class="rkb" data-rk="dn" data-v="' + i + '" aria-label="Move down"' + (i < mine.length - 1 ? '' : ' disabled') + '>' + ico('down') + '</button><button class="rkb" data-rk="rm" data-v="' + i + '" aria-label="Remove">' + ico('x') + '</button></li>';
    }).join('') + '</ol>' : '<div class="box center"><p class="note">Tap your favorite ' + noun + ' below, best one first.</p></div>';
    if (mine.length < 10) {
      var left = rkList().filter(function (t) { return mine.indexOf(t) < 0; });
      h += '<h3 style="margin-top:18px">Tap to add your number ' + (mine.length + 1) + '</h3><div class="chips">' + left.map(function (t) { return '<button class="chip sm" data-rk="add" data-v="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
      h += '<label class="field" style="margin-top:16px"><span>Not on the list?</span><input id="rk-own" type="text" maxlength="50" placeholder="' + (RK.kind === 'm' ? 'The Family Stone' : 'Christmas Wrapping') + '"></label><div class="btns"><button class="btn" data-rk="own">Add it</button></div>';
    } else h += '<p class="note" style="margin-top:12px">That’s your ten. Remove one to swap it.</p>';
  } else {
    var all = rkAll(), pts = {}, firsts = {}, cnt = {};
    all.forEach(function (e) { e[1].slice(0, 10).forEach(function (t, i) { pts[t] = (pts[t] || 0) + (10 - i); cnt[t] = (cnt[t] || 0) + 1; if (!i) (firsts[t] = firsts[t] || []).push(e[0]); }); });
    var rows = Object.keys(pts).sort(function (a, b) { return pts[b] - pts[a] || cnt[b] - cnt[a] || (a < b ? -1 : 1); });
    h += rows.length ? '<ol class="rk">' + rows.slice(0, 25).map(function (t, i) {
      return '<li><b>' + (i + 1) + '</b><span>' + esc(t) + (firsts[t] ? '<small>Number 1 for ' + esc(firsts[t].join(', ')) + '</small>' : '') + '</span><i>' + pts[t] + ' pts</i></li>';
    }).join('') + '</ol><p class="small">A number 1 pick is worth 10 points, number 2 is worth 9, and so on down to 1. Ranked so far: ' + esc(all.map(function (e) { return e[0]; }).join(', ')) + '.</p>'
      : '<div class="box center"><p class="note">Nobody has ranked their ' + noun + ' yet. Be the first.</p></div>';
  }
  body(h);
}
function rkAct(a, v) {
  if (a === 'kind') { RK.kind = v; rkRender(); return; }
  if (a === 'view') { RK.view = v; rkRender(); return; }
  var m = rkMine(), i = +v, t;
  if (a === 'add') { if (m.length < 10 && m.indexOf(v) < 0) m.push(v); }
  else if (a === 'own') {
    t = ($('rk-own').value || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    if (!t) { toast('Type a name first'); return; }
    if (m.some(function (x) { return x.toLowerCase() === t.toLowerCase(); })) { toast('That’s already on your list'); return; }
    m.push(rkList().filter(function (x) { return x.toLowerCase() === t.toLowerCase(); })[0] || t);
  }
  else if (a === 'up' && i > 0) { t = m[i]; m[i] = m[i - 1]; m[i - 1] = t; }
  else if (a === 'dn' && i < m.length - 1) { t = m[i]; m[i] = m[i + 1]; m[i + 1] = t; }
  else if (a === 'rm') m.splice(i, 1);
  put('rk:' + RK.kind + ':' + me(), { r: m.slice(0, 10) }); rkRender();
}
