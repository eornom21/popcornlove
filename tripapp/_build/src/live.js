/* ====================================================================
   Going live. A first draft lives on one phone; a live trip has its own
   private address on the service (worker.js), a code for each person,
   and the shared album, chat and updates.
     * a draft opened on the service (BOOT.svc) offers "Make it live"
     * a live trip's leader is walked to "text everyone their link"
     * alerts: a phone that turns them on is nudged when a trip leader
       posts an update (the words are fetched by the phone, not sent
       through the push services)
   On the publishing site alone (no service) none of this shows.
   ==================================================================== */
var SVC = PREVIEW && !!BOOT.svc;

/* ---------- a draft becomes a live trip ---------- */
function liveCardHtml() {
  var lv = get('live', null);
  if (lv && lv.url && lv.code) return '<div class="card navy"><h3 style="font-size:22px">Your trip is live</h3><p style="margin:6px 0 0">It has its own private address now. Open it, then text everyone their own link.</p><div class="btns"><a class="btn gold big" href="' + esc(lv.url + '#' + lv.code) + '">Open my live trip</a></div><p class="small" style="margin:10px 0 0">This draft stays on this phone. Changes you make from now on belong in the live trip.</p></div>';
  if (!SVC) return '';
  return '<div class="card navy"><h3 style="font-size:22px">Ready? Make it live</h3><p style="margin:6px 0 0">Your trip gets its own private address, a code for each person and for family at home, and the shared album, chat and updates.</p><div class="btns"><button class="btn gold big" data-act="golive">Make it live</button></div></div>';
}
ACT.golive = function () {
  openSheet('<h2>Make it live</h2><p>Everyone on your trip gets a link of their own. You can keep changing the plan afterwards.</p>' +
    '<label class="field"><span>Early access key</span><input id="lv-key" type="text" maxlength="60" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off"></label>' +
    '<p class="small">Live trips are in early access. Your key came with your invitation. No key yet? Ask whoever told you about us.</p>' + agreeHtml() + '<p class="small" id="lv-err" role="alert" style="color:#b3261e;font-weight:700;min-height:18px"></p>' +
    '<div class="btns"><button class="btn pri wide big" data-act="golivego" id="lv-go">Make it live</button></div>', true);
  SHEET = 'golive';
};
ACT.golivego = function () {
  var key = ($('lv-key').value || '').trim(), er = $('lv-err'), go = $('lv-go');
  if (!key) { er.textContent = 'Type your early access key.'; return; }
  if (!$('lv-agree').checked) { er.textContent = 'Tick the box that says you’re 18 or older.'; return; }
  var kidsOk = Array.prototype.filter.call(document.querySelectorAll('.lv-kid'), function (b) { return b.checked; }).map(function (b) { return b.getAttribute('data-who'); });
  if (go.disabled) return;
  var trip = JSON.parse(JSON.stringify(T)); delete trip.demo;          /* the pretend entries of a draft are not part of a real trip */
  go.disabled = true; er.textContent = ''; go.textContent = 'Making your trip…';
  post('api/trips', { key: key, trip: trip, agree: true, kidsOk: kidsOk }, function (s, j) {
    go.disabled = false; go.textContent = 'Make it live';
    if (s === 200 && j && j.url && j.code) {
      set('live', { id: j.id, url: j.url, code: j.code, at: Date.now() });
      openSheet('<h2>Your trip is live</h2><p><b>' + esc(T.name) + '</b> has its own private address, and ' + (j.people > 1 ? 'all ' + j.people + ' people have a code.' : 'you have a code.') + '</p>' +
        '<p>Next: open it, then go to <b>Info</b>, <b>Who’s coming</b> and text everyone their own link.</p><div class="btns"><a class="btn pri wide big" href="' + esc(j.url + '#' + j.code) + '">Open my live trip</a></div>');
      render(); return;
    }
    er.textContent = s === 403 ? 'That key didn’t match. Check your invitation.' : s === 503 ? 'Live trips aren’t open yet.' : s === 429 ? 'A lot of trips were made today. Try again tomorrow.' : s === 400 || s === 413 ? 'This draft couldn’t be made live as it is. Change your answers and build it again.' : 'Couldn’t reach the service. Check the signal and try again.';
  });
};

/* ---------- a live trip's leader: the first thing to do is send everyone their link ---------- */
function leadStartHtml() {
  if (!LIVE || !isLead() || get('sent', 0)) return '';
  var n = T.people.length - 1;
  if (n < 1) return '';
  return '<div class="card tint"><h3 style="font-size:22px">Send everyone their link</h3><p style="margin:6px 0 0">' + (n === 1 ? 'The other person on this trip has' : 'The other ' + n + ' people on this trip each have') + ' a link of their own. Text it to them and their phone opens their own version.</p>' +
    '<div class="btns"><button class="btn dark" data-act="codes">' + ico('send') + 'Everyone’s codes and links</button><button class="btn line" data-act="sentx">Done</button></div></div>';
}
ACT.sentx = function () { set('sent', 1); render(); };

/* ---------- children. Anyone marked as a kid is treated as under 13: their version opens only after a parent or
   guardian says OK, from a grown-up's own phone, and it never takes words, photos or alerts. The service enforces both. ---------- */
function privacyLink(words) { return '<a href="' + siteUrl('privacy/') + '" target="_blank" rel="noopener">' + words + '</a>'; }
function kidDoes(n) {
  return '<ul class="kd-l"><li><b>What ' + n + ' gets:</b> the plan in kid words, the photos, the chat to read, and the games.</li>' +
    '<li><b>What it keeps:</b> ' + n + '’s first name, and what ' + n + ' taps (checkmarks, votes, games and ready-made notes). The phone also gets a random number so it can stay signed in.</li>' +
    '<li><b>What it can’t do:</b> type anything, send a photo, or get alerts. No ads, nothing is sold, and the AI is for trip leaders only.</li>' +
    '<li><b>Who sees it:</b> only people with a code for this trip.</li>' +
    '<li><b>When it ends:</b> everything is deleted eight weeks after the trip. You can take back your OK any time, under Info, Who’s coming.</li></ul>';
}
function agreeHtml() {
  var k = kids(), h = '';
  if (k.length) h += '<div class="kd-box"><b>The kids on this trip</b><p class="small">A kid’s version opens only after their parent or guardian says OK. Tick the ones that are yours. Other parents can say OK on their own phones.</p>' +
    k.map(function (p) { return '<label class="kd-ck"><input type="checkbox" class="lv-kid" data-who="' + esc(p.n) + '"><span>I’m <b>' + esc(p.n) + '</b>’s parent or guardian, and it’s OK</span></label>'; }).join('') +
    '<details class="small"><summary>What a kid’s version does and keeps</summary>' + kidDoes('your child') + '</details></div>';
  return h + '<label class="kd-ck"><input type="checkbox" id="lv-agree"><span>I’m 18 or older, and everyone under 13 is marked as a kid</span></label><p class="small">' + privacyLink('How we handle your family’s information') + '</p>';
}
function kidsWaiting() { return LIVE && connected() && !isKidMe() ? kids().filter(function (p) { return !p.ok; }) : []; }
function kidCardHtml() {               /* on every grown-up's Today until each child has an OK */
  var k = kidsWaiting().filter(function (p) { return !p.no && !get('kidx', {})[p.n]; }); if (!k.length) return '';
  return '<div class="card" id="kd-card"><div class="news">' + ico('people') + '<div style="flex:1"><b>' + (k.length === 1 ? esc(k[0].n) + ' needs a parent’s OK' : 'Some kids need a parent’s OK') + '</b><span class="small">A kid’s version stays closed until their parent or guardian says OK. If that’s you, tap their name.</span></div></div><div class="btns">' +
    k.map(function (p) { return '<button class="btn dark" data-act="kidok" data-who="' + esc(p.n) + '">' + esc(p.n) + ' is mine</button>'; }).join('') + '<button class="btn line" data-act="kidnotmine">Not mine</button></div></div>';
}
ACT.kidnotmine = function () { var x = get('kidx', {}); kidsWaiting().forEach(function (p) { x[p.n] = 1; }); set('kidx', x); render(); };
ACT.kidok = function (el) {
  var n = el.getAttribute('data-who'), p = person(n); if (!p) return;
  openSheet('<h2>Is it OK for ' + esc(n) + '?</h2>' + kidDoes(esc(n)) + '<p class="small">' + privacyLink('The whole privacy page') + '</p>' +
    '<label class="kd-ck"><input type="checkbox" id="kd-p"><span>I’m <b>' + esc(n) + '</b>’s parent or guardian</span></label><p class="small" id="kd-err" role="alert" style="color:#b3261e;font-weight:700;min-height:18px"></p>' +
    '<div class="btns"><button class="btn pri big" style="flex:1" data-act="kidyes" data-who="' + esc(n) + '">Yes, it’s OK</button><button class="btn line big" data-act="kidno" data-who="' + esc(n) + '">No</button></div>', true);
};
function kidSend(n, ok) {
  post('kid', { code: S.cfg.code, kid: n, ok: ok, parent: ok }, function (s, j) {
    if (s === 200 && j && j.trip) { T = j.trip; set('trip', T); closeSheet(); render(); toast(ok ? n + ' is all set. Their code works now' : n + '’s version is closed'); return; }
    var m = s === 403 && j && j.by ? shown(j.by) + ' is the one who can change that' : 'That didn’t go through. Check the signal and try again'; var er = $('kd-err'); if (er) er.textContent = m; else toast(m);
  });
}
ACT.kidyes = function (el) { if (!$('kd-p').checked) { $('kd-err').textContent = 'Tick the box that says you’re their parent or guardian.'; return; } kidSend(el.getAttribute('data-who'), true); };
ACT.kidno = function (el) { kidSend(el.getAttribute('data-who'), false); };
function kidRowsHtml() {               /* under Who's coming: each child, who said OK, and how to change it */
  if (!LIVE || !connected() || isKidMe() || !kids().length) return '';
  return '<div class="kd-box"><b>Kids and their parents’ OK</b>' + kids().map(function (p) {
    var st = p.ok ? 'OK from ' + shown(p.ok) : p.no ? shown(p.no) + ' said not for now' : 'Waiting for a parent’s OK', b = '';
    if (p.ok) { if (p.ok === me() || isLead()) b = '<button class="btn sm line" data-act="kidoff" data-who="' + esc(p.n) + '">Take back</button>'; }
    else if (!p.no || p.no === me() || !person(p.no)) b = '<button class="btn sm" data-act="kidok" data-who="' + esc(p.n) + '">I’m the parent</button>';
    return '<div class="stat"><div class="av">' + esc(p.n.slice(0, 1)) + '</div><div style="flex:1"><b>' + esc(shown(p.n)) + '</b><span>' + esc(st) + '</span></div>' + b + '</div>';
  }).join('') + '</div>';
}
ACT.kidoff = function (el) {
  var n = el.getAttribute('data-who');
  if (!el._arm) { el._arm = 1; el.textContent = 'Tap again'; toast('This closes ' + n + '’s version and clears what it saved'); setTimeout(function () { el._arm = 0; el.textContent = 'Take back'; }, 4000); return; }
  kidSend(n, false);
};

/* ---------- the end of a trip: photos saved, then everything deletes itself ---------- */
function endCardHtml() {               /* on a grown-up's Today once the trip is over */
  if (!LIVE || !connected() || isKidMe() || phase() !== 'after') return '';
  return '<div class="card" id="end-card"><div class="news">' + ico('camera') + '<div style="flex:1"><b>Save your photos by ' + esc(lastDayText()) + '</b><span class="small">That is when this trip deletes itself, so nobody’s photos or plans stay online for good.</span></div></div>' + (ALB.items.length ? '<div class="btns"><button class="btn dark" data-act="albsave">' + ico('share') + 'Save all ' + ALB.items.length + (ALB.items.length === 1 ? ' photo' : ' photos') + '</button></div>' : '') + '</div>';
}
function endSetHtml() {                /* in Settings */
  if (!LIVE || !connected()) return '';
  return '<div class="field"><span>When it ends</span><p class="small" style="margin:4px 0 0">This trip deletes itself on ' + esc(lastDayText()) + ', photos and all.' + (isLead() ? ' You can delete it sooner.' : '') + '</p>' + (isLead() ? '<div class="btns"><button class="btn line" data-act="endask">' + ico('trash') + 'Delete this trip</button></div>' : '') + '</div>';
}
ACT.endask = function () {
  openSheet('<h2>Delete this trip?</h2><p>This deletes the plan, the chat, the lists and ' + (ALB.items.length > 1 ? 'all ' + ALB.items.length + ' photos' : 'every photo') + ', for everyone, right now. It can’t be undone.</p><label class="field"><span>Type the name to be sure: <b>' + esc(T.name) + '</b></span><input id="end-n" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><p class="small" id="end-err" role="alert" style="color:#b3261e;font-weight:700;min-height:18px"></p><div class="btns"><button class="btn pri wide big" data-act="endgo">Delete it for everyone</button></div>', true);
};
ACT.endgo = function (el) {
  var v = ($('end-n').value || '').replace(/\s+/g, ' ').trim(), er = $('end-err');
  if (v.toLowerCase() !== T.name.toLowerCase()) { er.textContent = 'That isn’t the name.'; return; }
  if (el.disabled) return; el.disabled = true;
  post('end', { code: S.cfg.code, name: v }, function (s) { el.disabled = false; if (s === 200) tripOver(); else er.textContent = 'That didn’t go through. Check the signal and try again.'; }, 'up');
};

/* ---------- "Make one for your trip": at the bottom of every trip (never a child's version) ---------- */
function makeOneHtml() {
  if (isKidMe()) return '';
  return '<div class="mk"><span>Made with ' + esc(T.madeWith || (GA() ? 'One Holiday' : 'One Suitcase')) + '</span><a href="' + siteUrl(GA() ? 'holiday/' : '') + '"' + (LIVE ? ' target="_blank" rel="noopener"' : '') + '>Make one for your trip</a></div>';
}

/* ---------- alerts ---------- */
function pushCan() { return LIVE && canType() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function pushOn() { return !!get('push', 0) && pushCan() && Notification.permission === 'granted'; }
function pushCardHtml() {            /* on Today, once: most people never open Settings */
  if (!LIVE || !connected() || isLead() && T.people.length < 2 || get('pushx', 0) || pushOn() || !pushCan() || Notification.permission === 'denied') return '';
  return '<div class="card"><div class="news">' + ico('bell') + '<div style="flex:1"><b>Get alerts on this phone</b><span class="small">' + (isLead() ? 'When someone checks off a job you gave them, or another trip leader posts an update.' : 'When ' + esc(aLeader()) + ' posts an update or gives you something to do.') + '</span></div></div><div class="btns"><button class="btn dark" data-act="pushon">Turn on alerts</button><button class="btn line" data-act="pushx">Not now</button></div></div>';
}
function pushSetHtml() {             /* in Settings, always */
  if (!LIVE || !canType()) return '';
  var h = '<div class="field"><span>Alerts on this phone <span class="small">(updates, and jobs given or checked off)</span></span>';
  if (!pushCan()) return h + '<p class="small" style="margin:4px 0 0">' + (isIOS() && !standalone() ? 'On an iPhone, alerts work once this app is on your Home Screen and opened from there.' : 'This browser can’t show alerts.') + '</p></div>';
  if (Notification.permission === 'denied') return h + '<p class="small" style="margin:4px 0 0">Alerts are switched off for this app in your phone’s settings.</p></div>';
  return h + '<div class="chips wrapc"><button class="chip' + (pushOn() ? ' on' : '') + '" data-act="pushon" aria-pressed="' + pushOn() + '">On</button><button class="chip' + (!pushOn() ? ' on' : '') + '" data-act="pushoff" aria-pressed="' + !pushOn() + '">Off</button></div></div>';
}
function b64bytes(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), a = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
ACT.pushon = function () {
  if (!pushCan()) { toast(isIOS() && !standalone() ? 'Add this app to your Home Screen first, then turn alerts on from there' : 'This browser can’t show alerts'); return; }
  if (pushOn()) return;
  var asked = false;
  function answered(p) {
    if (asked) return; asked = true;
    if (p !== 'granted') { toast('Alerts are off for this app in your phone’s settings'); render(); return; }
    post('push/key', { code: S.cfg.code }, function (s, j) {
      if (s !== 200 || !j || !j.key) { toast('Couldn’t turn alerts on. Try again with a signal'); return; }
      navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64bytes(j.key) }); }).then(function (sub) {
        post('push/sub', { code: S.cfg.code, dev: devId(), endpoint: sub.endpoint }, function (s2) { if (s2 === 200) { set('push', 1); toast('Alerts are on'); } else toast('Couldn’t turn alerts on. Try again with a signal'); render(); });
      })['catch'](function () { toast('This phone wouldn’t turn alerts on'); render(); });
    });
  }
  try { var r = Notification.requestPermission(answered); if (r && r.then) r.then(answered, function () { answered('denied'); }); } catch (e) { answered('denied'); }
};
function pushStop(done) {            /* this phone stops getting alerts: here, and on the service */
  var had = !!get('push', 0), code = S.cfg && S.cfg.code; del('push');
  try { if ('serviceWorker' in navigator && 'PushManager' in window) navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) { if (sub) sub.unsubscribe(); })['catch'](function () {}); } catch (e) {}
  if (had && code) post('push/off', { code: code, dev: devId() }, function () { if (done) done(); }); else if (done) done();
}
ACT.pushoff = function () { if (!get('push', 0)) return; pushStop(); toast('Alerts are off'); render(); };
ACT.pushx = function () { set('pushx', 1); render(); };

/* ---------- the trip desk can finish a first draft: real places for every "idea" ---------- */
function ideasLeft() { var n = 0; (T.days || []).forEach(function (d) { (d.items || []).forEach(function (x) { if (x.idea) n++; }); }); return n; }
function deskFinishHtml() { var n = ideasLeft(); return LIVE && n && !DESK.busy && !DESK.draft ? '<div class="btns"><button class="btn" data-act="deskplan">' + ico('spark') + 'Pick real places for my ' + n + (n === 1 ? ' idea' : ' ideas') + '</button></div>' : ''; }
ACT.deskplan = function () {
  if (DESK.busy || !LIVE) return;
  DESK.log.push({ me: 1, x: 'Pick real places for the ideas in my plan.' }); DESK.draft = null; DESK.busy = true; deskDraw();
  post('desk', { code: S.cfg.code, plan: true, rev: T.rev || 0 }, deskAnswer, 'up');
};

/* ---------- who is on the trip can change: someone joins late, someone drops out, a helper becomes a trip leader ---------- */
var PPL = null;
var PPL_ROLES = [['lead', 'Trip leader'], ['crew', 'On the trip'], ['big', 'Big kid'], ['early', 'Little kid'], ['home', 'Following from home']];
function pplRole(p) { return p.r === 'kid' ? (p.lvl === 'big' ? 'big' : 'early') : p.r || 'crew'; }
function pplName(s) { return String(s || '').replace(/[<>:"'`\\\/{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24); }
function pplDraw() {
  var b = $('ppl-b'); if (!b) return;
  b.innerHTML = PPL.map(function (p, i) {
    var nm = esc(p.as || p.n);
    return '<div class="stat pp-row"><div class="pp-n"><b>' + nm + '</b>' + (p.n === me() ? '<span>That’s you</span>' : '') + '</div>' +
      '<select class="pp-sel" data-i="' + i + '" aria-label="What ' + nm + ' is on this trip">' + PPL_ROLES.map(function (r) { return '<option value="' + r[0] + '"' + (pplRole(p) === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select>' +
      (p.n === me() ? '<span class="pp-gap"></span>' : '<button class="mu-x" data-act="ppldel" data-i="' + i + '" aria-label="Take ' + nm + ' off the trip">' + ico('trash') + '</button>') + '</div>';
  }).join('');
}
ACT.ppl = function () {
  PPL = JSON.parse(JSON.stringify(T.people));
  openSheet('<h2>Who’s on the trip</h2><p class="small">Anyone under 13 should be marked as a kid. ' + (LIVE ? 'A kid’s version opens once their parent says OK. ' : '') + (LIVE ? 'Someone new gets a code of their own. Someone taken off loses theirs.' : 'Add someone, take someone off, or change what they are.') + '</p><div id="ppl-b"></div>' +
    '<form class="ch-in" id="ppl-f" style="margin-top:14px"><input id="ppl-n" type="text" maxlength="24" placeholder="Add a first name" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="A first name to add"><button type="submit" aria-label="Add this person">' + ico('plus') + '</button></form>' +
    '<p class="small" id="ppl-err" role="alert" style="color:#b3261e;font-weight:700;min-height:18px"></p><div class="btns"><button class="btn pri wide big" data-act="pplsave">Save</button></div>', true);
  SHEET = 'ppl'; pplDraw();
};
document.addEventListener('change', function (e) {
  var s = e.target; if (!s || !s.classList || !s.classList.contains('pp-sel') || !PPL) return;
  var p = PPL[+s.getAttribute('data-i')], v = s.value; if (!p) return;
  if (v === 'big' || v === 'early') { p.r = 'kid'; p.lvl = v; } else { p.r = v; delete p.lvl; }
  $('ppl-err').textContent = '';
});
document.addEventListener('submit', function (e) { if (e.target && e.target.id === 'ppl-f') { e.preventDefault(); safely(ACT.ppladd); } });
ACT.ppladd = function () {
  var i = $('ppl-n'), n = pplName(i.value), er = $('ppl-err'); if (!n) return;
  if (PPL.some(function (p) { return p.n.toLowerCase() === n.toLowerCase(); })) { er.textContent = n + ' is already on the list.'; return; }
  if (PPL.length >= 40) { er.textContent = 'Forty people is the most a trip can hold.'; return; }
  PPL.push({ n: n, r: 'crew' }); i.value = ''; er.textContent = ''; pplDraw();
};
ACT.ppldel = function (el) { PPL.splice(+el.getAttribute('data-i'), 1); pplDraw(); };
ACT.pplsave = function () {
  var er = $('ppl-err'), pend = pplName(($('ppl-n') || {}).value);
  if (pend) { ACT.ppladd(); if (er.textContent) return; }            /* a name typed and not yet added is added, not lost */
  var was = T.people.map(function (p) { return p.n; }), now = PPL.map(function (p) { return p.n; });
  if (!PPL.some(function (p) { return p.r === 'lead'; })) { er.textContent = 'A trip needs at least one trip leader.'; return; }
  var mine = PPL.filter(function (p) { return p.n === me(); })[0];
  if (LIVE && (!mine || mine.r !== 'lead')) { er.textContent = 'You can’t take your own trip leader role away. Another trip leader can.'; return; }
  var added = now.filter(function (n) { return was.indexOf(n) < 0; }), gone = {}, home = {};
  was.forEach(function (n) { if (now.indexOf(n) < 0) gone[n] = 1; }); PPL.forEach(function (p) { if (p.r === 'home') home[p.n] = 1; });
  T.people = PPL; PPL = null;
  /* someone taken off comes off every "who is going", every "just for" line and every cooking crew; so does someone now following from home */
  (T.days || []).forEach(function (d) { (d.items || []).forEach(function (x) {
    if (x.who) { x.who = x.who.filter(function (n) { return !gone[n] && !home[n]; }); if (!x.who.length) delete x.who; }
    if (x['for']) Object.keys(x['for']).forEach(function (n) { if (gone[n]) delete x['for'][n]; });
  }); });
  (T.eat || []).forEach(function (s) { if (s.crew) { s.crew = s.crew.filter(function (n) { return !gone[n] && !home[n]; }); if (!s.crew.length) delete s.crew; } });
  if (!LIVE && !person(me())) { var L = leads()[0]; S.cfg = { who: L ? L.n : T.people[0].n }; set('cfg', S.cfg); }
  closeSheet();
  saveTrip('', function (ok) {
    render(); renderWho();
    if (!ok) return;
    if (LIVE && added.length) { toast('Saved. ' + added.join(' and ') + (added.length === 1 ? ' has a code now' : ' have codes now')); ACT.codes(); }
    else toast('Saved');
  });
};
