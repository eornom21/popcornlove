/* ====================================================================
   The group's shared copy: checkmarks, picks, where-is-everybody notes,
   the chat, hunt finds and suggestions, scores, the leader's updates.
   Each entry is [value, time, arrival stamp]. In a live trip the service
   (worker.js) keeps the copy and the time; this is the holiday app's
   v21 design: a phone sends only what it changed and how long ago, gets
   back only what is new, and keeps re-sending a change for 90 seconds.
   In a sample or a preview there is no service: the copy lives on this
   phone and a few pretend entries (trip.demo) make the sample feel lived in.

   Keys:  ck:<list>:<i>[:<who>]  a checkmark          ep:<meal>:<who>  a restaurant pick
          st:<who>  where I am                         m:<id>  a chat line {x, b}
          hu:<item>:<who>  found it                    hs:<id>  a hunt idea from anyone {x, b}
          tr:<i>:<who>  a treat score                  bg:<who>  a bingo card's marks
          sg:<id>  a song for the trip playlist {x, b, in}
          pk:<who>  peekers caught (only goes up)      n:<id>  an update from a trip leader {x, b}
          a gathering's own keys are listed in holiday.js and holplay.js
          x:home  the address, door code and wifi (leader writes; never sent to people following from home)
   ==================================================================== */
var S = { map: get('sync', {}), cfg: get('cfg', null), busy: false, dirty: false, last: get('last', 0), err: '', lastTry: 0, ls: 0,
  pend: get('pend', {}), since: get('since', 0), needFull: false, fullAt: 0, fast: 0, local: !LIVE, onRes: {} };
function connected() { return !!(S.cfg && S.cfg.who && (S.local || S.cfg.code)); }
function devId() { var d = get('dev', ''); if (!d) { d = 'd' + uid(); set('dev', d); } return d; }
function val(k) { var e = S.map[k]; return e ? e[0] : undefined; }
function when(k) { var e = S.map[k]; return e ? e[1] : 0; }
function each(prefix, fn) { for (var k in S.map) if (k.indexOf(prefix) === 0 && S.map[k][0] !== null && S.map[k][0] !== undefined) fn(k, S.map[k][0], S.map[k][1]); }
function growOnly(k) { return /^(pk|sb|sv|sd):/.test(k); }
function canon(v) { if (!v || typeof v !== 'object') return JSON.stringify(v); var ks = Object.keys(v).sort(), o = {}, i; for (i = 0; i < ks.length; i++) o[ks[i]] = v[ks[i]]; return JSON.stringify(o); }
function waitingCount() { var n = 0, k; for (k in S.pend) if (!S.pend[k].ok) n++; return n; }
function waitingLong(k) { var p = S.pend[k]; return !!(p && !p.ok && (S.err || Date.now() - p.at > 4000)); }
/* Something this phone changed: it shows at once, and (live) waits in S.pend until the service has taken it. */
function put(k, v, quick) {
  var old = S.map[k], t = Date.now();
  S.ls = Math.max(t, S.ls + 1);
  S.map[k] = [v, S.ls, old ? old[2] || 0 : 0];
  if (!S.local) { S.pend[k] = { v: v, at: t, nw: old ? 0 : 1 }; set('pend', S.pend); }
  set('sync', S.map);
  onShared();                       /* what this phone changes shows on this phone at once */
  if (S.local) return;
  if (quick) syncNow(); else syncSoon();
}
function syncSoon() { if (S.local || !connected()) return; S.dirty = true; clearTimeout(syncSoon.t); syncSoon.t = setTimeout(function () { syncNow(); }, 900); }
function post(path, body, cb, kind) {
  if (!window.fetch) { cb(0); return; }
  var done = false, to = setTimeout(function () { if (!done) { done = true; cb(0); } }, kind === 'up' ? 120000 : 25000);
  fetch(API + '/' + path, { method: 'POST', body: typeof body === 'string' || body instanceof Blob ? body : JSON.stringify(body) }).then(function (r) {
    return (r.status === 200 && kind === 'img' ? r.arrayBuffer() : r.json()).then(function (d) { if (!done) { done = true; clearTimeout(to); cb(r.status, d); } });
  })['catch'](function () { if (!done) { done = true; clearTimeout(to); cb(0); } });
}
function syncNow(cb) {
  if (S.local || !connected()) { if (cb) cb(false); return; }
  if (S.busy) { S.dirty = true; if (cb) cb(false); return; }
  S.busy = true; S.dirty = false; S.lastTry = Date.now();
  var now = Date.now(), ks = Object.keys(S.pend).sort(function (a, b) { var p = S.pend[a], q = S.pend[b]; return (p.ok ? 1 : 0) - (q.ok ? 1 : 0) || p.at - q.at; }), ch = [], sent = {}, i, k;
  for (i = 0; i < ks.length; i++) { k = ks[i]; if (ch.length >= 200) { if (!S.pend[k].ok) S.dirty = true; break; } ch.push([k, S.pend[k].v, Math.max(0, now - S.pend[k].at)]); sent[k] = canon(S.pend[k].v); }
  post('sync', { v: 2, code: S.cfg.code, dev: devId(), since: S.needFull ? 0 : S.since || 0, ch: ch, rev: T ? T.rev || 0 : 0 }, function (s, j) {
    S.busy = false;
    if (s === 410) { tripOver(); return; }
    if (s === 403 && j && j.error === 'parent') { kidShut(); return; }
    if (s === 403) S.err = 'code'; else if (s !== 200 || !j || j.v !== 2) S.err = 'net';
    else { S.err = ''; S.last = Date.now(); set('last', S.last); safely(function () { syncApply(j, sent); }); if (j.rev && T && j.rev > (T.rev || 0)) tripRefresh(); }
    renderWho();
    if (cb) cb(s === 200);
    if (S.dirty || S.needFull) syncSoon();
  });
}
function larger(a, b) { return typeof a === 'number' && typeof b === 'number' ? Math.max(a, b) : b == null ? a : b; }
function syncApply(j, sent) {
  var now = Date.now(), res = j.res || {}, ents = j.ents || {}, k, e, l, p, r, ch = false, alb = false, f, arrived = [];
  for (k in res) {
    r = res[k]; p = S.pend[k];
    if (r === 'ok' || r === 'same') { if (p && sent[k] === canon(p.v) && !p.ok) p.ok = now; }
    else if (r !== 'retry') {
      if (p && sent[k] === canon(p.v)) delete S.pend[k];
      if (r === 'taken') { ch = true; NEWS.note = 'Somebody already has that one'; }
      if (r === 'no') { delete S.map[k]; ch = true; toast('That one is for a trip leader to change'); }
      else if (r === 'bad' || r === 'full') { S.needFull = true; toast(r === 'full' ? 'The shared copy is full. That wasn’t shared' : 'That couldn’t be shared'); }
    }
  }
  if (j.full) { var keep = {}; for (k in S.pend) if (!S.pend[k].ok && S.map[k]) keep[k] = S.map[k]; S.map = {}; for (k in keep) S.map[k] = [keep[k][0], keep[k][1], 0]; S.needFull = false; S.fullAt = now; ch = true; }
  for (k in ents) {
    e = ents[k]; if (!e || e.length < 2) continue;
    l = S.map[k]; p = S.pend[k];
    if (p && !p.ok) { S.map[k] = [l ? l[0] : p.v, l ? l[1] : now, e[2] || 0]; p.nw = 0; continue; }
    if (l && growOnly(k) && larger(l[0], e[0]) !== e[0]) { S.pend[k] = { v: l[0], at: now, nw: 0 }; S.dirty = true; continue; }
    if (!l || canon(l[0]) !== canon(e[0])) { ch = true; if (k.slice(0, 3) === 'al:') alb = true; if (k.slice(0, 2) === 'n:' && l === undefined && !j.full) NEWS.fresh = k; if (!j.full && (k.slice(0, 3) === 'li:' || k.slice(0, 3) === 'ck:')) arrived.push(k); }
    S.map[k] = [e[0], e[1], e[2] || 0];
  }
  if (arrived.length) NEWS.note = liNotice(arrived) || NEWS.note;       /* something was given to me, or something I gave out was checked off */
  for (k in S.pend) if (S.pend[k].ok && now - S.pend[k].ok > 90000) delete S.pend[k];
  if (j.a) { S.since = j.a; set('since', S.since); }
  var n = 0, sum = 0;
  for (k in S.map) { p = S.pend[k]; if (p && !p.ok && p.nw) continue; n++; sum = (sum + (S.map[k][2] || 0) % 1000000007) % 1000000007; }
  if ((n !== j.n || sum !== j.sum) && now - S.fullAt > 30000) S.needFull = true;
  set('sync', S.map); set('pend', S.pend);
  if (alb) albRefresh();
  if (ch) onShared();
}
var NEWS = { fresh: '', note: '' };
function typing() { var a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
var SHEETS = {};                                /* sheets that show shared things say how to redraw themselves */
function onShared() {
  if (NEWS.fresh) { var nv = val(NEWS.fresh); NEWS.fresh = ''; NEWS.note = ''; if (nv && nv.x) toast('Update: ' + String(nv.x).slice(0, 90)); }
  else if (NEWS.note) { toast(String(NEWS.note).slice(0, 110)); NEWS.note = ''; }
  if (SHEET === 'chat') { chatDraw(); }           /* the chat keeps what is being typed: only its list is redrawn */
  if (TAB === 'fun' || TAB === 'board') muDraw();                    /* the same for the playlist's song box */
  if (TAB === 'info' || TAB === 'lists') liDraw();                   /* and for a list's "add" box */
  if (typing()) { onShared.wait = true; return; }
  onShared.wait = false;
  if (GA() && HOL.id) safely(holShared);
  var y = window.pageYOffset;
  if (SHEET && SHEETS[SHEET] && SHEET !== 'chat') safely(SHEETS[SHEET]);
  if ($('kidz').className.indexOf('on') > 0) safely(kzDraw);
  render();
  window.scrollTo(0, y);
}
setInterval(function () {
  if (!T) return;
  if (onShared.wait && !typing()) onShared();
  if (S.local || !connected() || document.hidden) return;
  var iv = Date.now() < S.fast ? 4000 : 30000;
  if (Date.now() - S.lastTry > iv) syncNow();
}, 1000);
document.addEventListener('visibilitychange', function () { if (!document.hidden && T) { render(); if (connected()) syncNow(); } });

/* ---------- joining ---------- */
function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function joinWith(code, done) {
  code = normCode(code);
  if (code.length < 6) { done('short'); return; }
  post('join', { code: code, dev: devId() }, function (s, j) {
    if (s === 410) { done('over'); return; }
    if (s === 403 && j && j.error === 'parent') { set('kidcode', code); done('parent'); return; }
    if (s === 403) { done('code'); return; }
    if (s !== 200 || !j || !j.trip) { done('net'); return; }
    S.cfg = { code: code, who: j.who, role: j.role }; set('cfg', S.cfg);
    T = j.trip; set('trip', T); S.needFull = true; del('kidcode');
    done('');
  });
}
function tripRefresh() {
  if (!LIVE || !connected() || tripRefresh.busy) return;
  tripRefresh.busy = true;
  post('trip', { code: S.cfg.code, rev: T ? T.rev || 0 : 0 }, function (s, j) {
    tripRefresh.busy = false;
    if (s === 200 && j && j.trip) { T = j.trip; set('trip', T); applyTheme(); renderHeader(); if (!overlayUp() && !typing()) render(); else onShared.wait = true; }
    else if (s === 410) tripOver();
    else if (s === 403 && j && j.error === 'parent') kidShut();
    else if (s === 403) { S.err = 'code'; renderWho(); }
  });
}
/* The trip has deleted itself (or a trip leader deleted it): this phone lets go of its copy too. */
function tripOver() {
  var name = T && T.name; leaveTrip(); try { pushStop(); } catch (e) {}
  var dead = [], i, k; try { for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (k && k.indexOf('ta.' + TKEY + '.') === 0) dead.push(k); } dead.forEach(function (x) { localStorage.removeItem(x); }); } catch (e) {}
  mem = {}; putAway(name);
}
function putAway(name) { hideAll(); bootMsg((name ? '<b>' + esc(name) + '</b> has been put away.' : 'This trip has been put away.') + '<br>Trips delete themselves a while after they end, photos and all.', '<br><a class="btn pri" href="' + siteUrl(BOOT.hol || GA() ? 'holiday/' : '') + '">Make one for your trip</a>'); }
function hideAll() { if (sheetOpen()) closeSheet(); $('kidz').className = 'kidz'; $('hol').className = 'hol'; $('viewer').className = 'viewer'; if ($('deck')) { DK.open = false; $('deck').className = 'deck'; } if ($('splat')) $('splat').parentNode.removeChild($('splat')); lockPage(false); ['top', 'main', 'tabs', 'ribbon', 'pk'].forEach(function (x) { $(x).hidden = true; }); $('boot').style.top = '0'; }
/* A parent has taken back their OK: the child's phone closes, and keeps only the code it would need to come back. */
function kidShut() { var c = S.cfg && S.cfg.code; leaveTrip(); if (c) set('kidcode', c); hideAll(); welcome('parent'); }
function leaveTrip() { S.cfg = null; del('cfg'); S.map = {}; S.pend = {}; S.since = 0; set('sync', {}); set('pend', {}); set('since', 0); del('trip'); albWipe(); }

/* ---------- who is this phone? ---------- */
var ROLE_LINE = { lead: 'Trip leader', kid: 'Kid', home: 'Following from home', crew: '' };
ACT.family = function () {
  var h;
  if (LIVE) {
    if (connected()) {
      h = '<h2>' + esc(shown(me())) + '</h2><p>This phone is joined as <b>' + esc(shown(me())) + '</b>' + (ROLE_LINE[myRole()] ? ' (' + ROLE_LINE[myRole()].toLowerCase() + ')' : '') + '.</p>' +
        '<p class="small" id="fam-st">' + famStatus() + '</p>' +
        '<div class="btns"><button class="btn dark" data-act="syncnow">' + ico('refresh') + 'Check for changes</button><button class="btn line" data-act="leave">Leave on this phone</button></div>';
    } else {
      h = '<h2>Join the trip</h2><p>Type the code from your trip leader’s text. It is yours alone: it tells the app who you are.</p>' +
        '<label class="field"><span>Your code</span><input id="fam-code" type="text" autocapitalize="characters" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="ABCD-EFGH"></label>' +
        '<div class="btns"><button class="btn pri big wide" data-act="join">Join</button></div><p class="small" id="fam-err"></p>';
    }
    openSheet(h, !connected()); SHEET = 'family'; return;
  }
  h = '<h2>Who are you?</h2><p>' + (SAMPLE ? 'Everyone on a trip gets their own version. Pick anyone and look around as them.' : 'Pick anyone to see the app the way they will.') + '</p>';
  var grp = { lead: [], crew: [], kid: [], home: [] };
  T.people.forEach(function (p) { (grp[p.r || 'crew'] || grp.crew).push(p); });
  [['lead', grp.lead.length > 1 ? 'Trip leaders' : 'Trip leader'], ['crew', 'On the trip'], ['kid', 'Kids'], ['home', 'Following from home']].forEach(function (g) {
    if (!grp[g[0]].length) return;
    h += '<div class="field"><span>' + g[1] + '</span><div class="chips wrapc">' + grp[g[0]].map(function (p) { return '<button class="chip' + (p.n === me() ? ' on' : '') + '" data-act="iam" data-who="' + esc(p.n) + '">' + esc(p.as || p.n) + '</button>'; }).join('') + '</div></div>';
  });
  openSheet(h); SHEET = 'family';
};
function famStatus() { return S.err === 'code' ? 'This code no longer works. Ask your trip leader for a new one.' : S.err ? 'Can’t reach the trip right now. What you change is kept and sent when the signal is back.' : waitingCount() ? 'Sending your changes…' : S.last ? 'Up to date as of ' + ago(S.last) + '.' : 'Connecting…'; }
ACT.iam = function (el) {
  var w = el.getAttribute('data-who'); S.cfg = { who: w }; set('cfg', S.cfg); closeSheet(); pkReset();
  toast('You’re ' + shown(w) + (ROLE_LINE[myRole()] ? ' · ' + ROLE_LINE[myRole()].toLowerCase() : ''));
  showTab('today'); if (isKidMe()) kzOpen(w);
};
ACT.join = function () {
  var inp = $('fam-code'), er = $('fam-err'); if (!inp) return;
  er.textContent = 'Checking…';
  joinWith(inp.value, function (e) {
    if (e) { er.textContent = e === 'code' ? 'That code didn’t match. Check the text from your trip leader.' : e === 'parent' ? KID_WAIT : e === 'over' ? 'This trip has been put away.' : e === 'short' ? 'The code is 8 letters and numbers.' : 'Couldn’t reach the trip. Check the signal and try again.'; return; }
    closeSheet(); start(); toast('Welcome, ' + shown(me()));
  });
};
ACT.syncnow = function () { syncNow(function () { var s = $('fam-st'); if (s) s.textContent = famStatus(); }); };
ACT.leave = function (el) {
  if (!el._arm) { el._arm = 1; el.textContent = 'Tap again to leave'; setTimeout(function () { el._arm = 0; el.textContent = 'Leave on this phone'; }, 4000); return; }
  var gone = false; function go() { if (gone) return; gone = true; leaveTrip(); closeSheet(); location.reload(); }
  pushStop(go); setTimeout(go, 2500);            /* this phone stops getting alerts first; a slow signal does not hold the leaving up */
};
ACT.sheetclose = function () { closeSheet(); };
