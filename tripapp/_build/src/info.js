/* ====================================================================
   Info: home base (the address, door code and wifi stay behind the
   codes), the leader's sections, the lists, who is on the trip and
   their codes, the trip desk, settings.
   ==================================================================== */
function rowsHtml(rows) { return '<table class="rows">' + rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>'; }
function houseHtml() {
  var hm = T.home || {}, x = val('x:home'), h = '<div class="card">', rows = [];
  if (hm.n) rows.push(['Where', hm.n + (hm.a ? ', ' + hm.a : '')]);
  if (hm['in']) rows.push(['Check-in', hm['in']]); if (hm.out) rows.push(['Check-out', hm.out]);
  if (rows.length) h += rowsHtml(rows);
  if (hm.lines && hm.lines.length) h += '<ul style="margin:10px 0 0;padding-left:20px">' + hm.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
  var g = safeUrl(hm.guide); if (g) h += '<div class="btns"><a class="btn" href="' + esc(g) + '" target="_blank" rel="noopener">' + ico('open') + 'House guide</a></div>';
  h += '</div>';
  if (!connected() || isHome()) return h + '<div class="card lockc">' + ico('lock', 'big') + '<div><b>Address, door code and wifi</b><div class="small">' + (isHome() ? 'Only people on the trip see these.' : 'Only people with a code for this trip see these.') + '</div></div></div>';
  h += '<div class="card tint"><div style="display:flex;gap:8px;align-items:center;font-weight:800">' + ico('lock') + 'Only for people on the trip</div>';
  if (x && (x.a || x.door || x.wifi || x.note)) h += rowsHtml([['Address', x.a], ['Door code', x.door], ['Wifi', x.wifi], ['Notes', x.note]].filter(function (r) { return r[1]; }));
  else h += '<p class="small" style="margin:8px 0 0">' + (isLead() ? 'Add the street address, door code and wifi here. They are never in the public part of the app.' : 'Your trip leader hasn’t added these yet.') + '</p>';
  if (isLead()) h += '<div class="btns"><button class="btn dark" data-act="homeedit">' + ico('pencil') + (x ? 'Change' : 'Add them') + '</button></div>';
  return h + '</div>';
}
ACT.homeedit = function () {
  var x = val('x:home') || {};
  openSheet('<h2>Private details</h2><p class="small">Shown only to people on the trip. People following from home never get these.</p>' +
    '<label class="field"><span>Street address</span><input id="hx-a" type="text" maxlength="140" value="' + esc(x.a || '') + '"></label>' +
    '<label class="field"><span>Door or gate code</span><input id="hx-door" type="text" maxlength="60" value="' + esc(x.door || '') + '"></label>' +
    '<label class="field"><span>Wifi name and password</span><input id="hx-wifi" type="text" maxlength="120" value="' + esc(x.wifi || '') + '"></label>' +
    '<label class="field"><span>Anything else</span><textarea id="hx-note" maxlength="300">' + esc(x.note || '') + '</textarea></label>' +
    '<div class="btns"><button class="btn pri wide big" data-act="homesave">Save</button></div>', true);
};
ACT.homesave = function () { var g = function (i) { return ($(i).value || '').trim(); }; put('x:home', { a: g('hx-a'), door: g('hx-door'), wifi: g('hx-wifi'), note: g('hx-note') }, true); closeSheet(); toast('Saved for people on the trip'); };

function listHtml(L) {
  if (!connected()) return lockCard(L.t);
  var w = me(), per = !!L.per, done = 0, h = '<div class="card">', items = L.items || [];
  if (isHome() && per) return '<div class="card"><p class="small" style="margin:0">A list for each traveller. You’re following from home, so nothing to pack.</p></div>';
  var body = items.map(function (t, i) { var k = 'ck:' + L.id + ':' + i + (per ? ':' + w : ''), on = !!val(k); if (on) done++; return '<li><button class="' + (on ? 'on' : '') + '" data-act="ck" data-k="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i class="bx">' + ico('check') + '</i><span>' + esc(t) + '</span></button></li>'; }).join('');
  h += (per ? '<div class="small">' + esc(shown(w)) + '’s own list</div>' : '') + '<div class="prog"><i style="width:' + (items.length ? Math.round(100 * done / items.length) : 0) + '%"></i></div><div class="small">' + done + ' of ' + items.length + ' done' + (L.note ? ' · ' + esc(L.note) : '') + '</div><ul class="ck">' + body + '</ul>';
  if (per && isLead()) { h += '<p class="small" style="margin:10px 0 0"><b>Everyone:</b> ' + travelers().map(function (p) { var n = 0; items.forEach(function (t, i) { if (val('ck:' + L.id + ':' + i + ':' + p.n)) n++; }); return esc(p.as || p.n) + ' ' + n + '/' + items.length; }).join(' · ') + '</p>'; }
  return h + '</div>';
}
ACT.ck = function (el) { var k = el.getAttribute('data-k'); put(k, val(k) ? 0 : 1); };

function peopleHtml() {
  var h = '<div class="card">', grp = [['lead', leads().length > 1 ? 'Trip leaders' : 'Trip leader'], ['crew', 'On the trip'], ['kid', 'Kids'], ['home', 'Following from home']];
  grp.forEach(function (g) { var L = T.people.filter(function (p) { return (p.r || 'crew') === g[0]; }); if (L.length) h += '<p style="margin:0 0 8px"><span class="small">' + g[1] + '</span><br><b>' + L.map(function (p) { return esc(p.as || p.n); }).join(', ') + '</b></p>'; });
  if (LIVE && isLead()) h += '<div class="btns"><button class="btn dark" data-act="codes">' + ico('send') + 'Everyone’s codes and links</button></div>';
  else if (!LIVE) h += '<p class="small" style="margin:6px 0 0">In a live trip everyone gets their own code by text. The code tells the app who they are, so each person opens their own version, and family at home can follow along.</p>';
  return h + '</div>';
}
ACT.codes = function () {
  openSheet('<h2>Codes and links</h2><p class="small">One for each person. Text each link to its owner; it opens their own version of the app.</p><div id="codes-b"><p class="small">Loading…</p></div>'); SHEET = 'codes';
  post('codes', { code: S.cfg.code }, function (s, j) {
    var b = $('codes-b'); if (!b) return;
    if (s !== 200 || !j || !j.people) { b.innerHTML = '<p class="note">Couldn’t load them. Check the signal.</p>'; return; }
    var base = location.origin + location.pathname.replace(/index\.html$/, '');
    b.innerHTML = j.people.map(function (p) {
      var link = base + '#' + p.code, msg = 'Here is our ' + T.name + ' app, made just for you: ' + link;
      return '<div class="stat"><div class="av' + (p.r === 'home' ? ' home' : '') + '">' + esc(p.n.slice(0, 1)) + '</div><div style="flex:1"><b>' + esc(shown(p.n)) + '</b><span>' + esc(ROLE_LINE[p.r] || 'On the trip') + ' · ' + esc(p.code) + '</span></div><a class="btn sm" href="' + esc(smsHref(msg)) + '">Text it</a><button class="btn line" data-act="copy" data-x="' + esc(link) + '" aria-label="Copy the link">' + ico('share') + '</button></div>';
    }).join('');
  });
};
ACT.copy = function (el) { var x = el.getAttribute('data-x'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(x).then(function () { toast('Copied'); }, function () { toast(x); }); else toast(x); };

/* ---------- the trip desk: the leader asks for a change in plain words, checks it, and it goes to every phone ---------- */
var DESK = { log: [], busy: false, draft: null };
function deskDraw() {
  var b = $('desk-b'); if (!b) return;
  b.innerHTML = DESK.log.map(function (m) { return '<div class="ch-m' + (m.me ? ' me' : '') + '">' + esc(m.x) + '</div>'; }).join('') + (DESK.busy ? '<div class="ch-m">Working on it…</div>' : '') +
    (DESK.draft ? (DESK.draft.changes && DESK.draft.changes.length ? '<div class="ch-m" style="max-width:100%;background:#fff7e0"><b style="color:#4a3b12">What would change</b><ul style="margin:4px 0 0;padding-left:18px">' + DESK.draft.changes.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></div>' : '') + '<div class="btns"><button class="btn pri" data-act="deskapply">Use these changes</button><button class="btn line" data-act="deskdrop">Never mind</button></div>' : '');
  b.scrollTop = b.scrollHeight;
}
ACT.desk = function () {
  openSheet('<h2>Trip desk</h2><p class="small">Tell it what to change, or ask for ideas. You see the changes before anyone else does.</p><div class="ch-box" id="desk-b"></div><form class="ch-in" id="desk-f"><input id="desk-x" type="text" maxlength="400" placeholder="Move Tuesday dinner to 6:30 and add mini golf after" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="Send">' + ico('send') + '</button></form>', true);
  SHEET = 'desk';
  if (!DESK.log.length) DESK.log.push({ x: LIVE ? 'What should change? I can move, add or drop stops, suggest places for the group you described, and tell everyone when it’s done.' : 'This is where a trip leader changes the plan in plain words: “It’s raining tomorrow, swap the beach and the aquarium.” It switches on with a live trip. In this ' + (SAMPLE ? 'sample' : 'preview') + ', open any stop on the Plan tab and tap Change.' });
  deskDraw();
  $('desk-f').addEventListener('submit', function (e) {
    e.preventDefault(); var i = $('desk-x'), v = (i.value || '').trim(); if (!v || DESK.busy) return; i.value = '';
    DESK.log.push({ me: 1, x: v }); DESK.draft = null;
    if (!LIVE) { DESK.log.push({ x: 'The trip desk needs a live trip. Nothing was changed.' }); deskDraw(); return; }
    DESK.busy = true; deskDraw();
    post('desk', { code: S.cfg.code, ask: v, rev: T.rev || 0 }, function (s, j) {
      DESK.busy = false;
      if (s === 200 && j) { DESK.log.push({ x: j.reply || 'Done.' }); if (j.trip) DESK.draft = { trip: j.trip, note: j.note || '', changes: j.changes || [] }; }
      else DESK.log.push({ x: s === 503 ? 'The trip desk isn’t switched on for this trip yet. Open a stop on the Plan tab and tap Change.' : s === 403 ? 'Only a trip leader can use the trip desk.' : 'That didn’t go through. Check the signal and try again.' });
      deskDraw();
    });
  });
};
ACT.deskapply = function () { if (!DESK.draft) return; var d = DESK.draft; DESK.draft = null; T = d.trip; ensureIds(); saveTrip(d.note, function (ok) { DESK.log.push({ x: ok ? 'Done. Everyone’s app has the new plan.' : 'It didn’t save. If someone else just changed the plan, ask me again.' }); deskDraw(); render(); }); };   /* the draft keeps the plan number it was made from, so a plan that moved on since is caught by the service */
ACT.deskdrop = function () { DESK.draft = null; DESK.log.push({ x: 'Okay, nothing changed.' }); deskDraw(); };

function settingsHtml() {
  var mp = mapPref(), pk = get('pkon', 1);
  return '<div class="card"><div class="field" style="margin-top:0"><span>Open directions in</span><div class="chips wrapc"><button class="chip' + (mp === 'apple' ? ' on' : '') + '" data-act="setmap" data-v="apple">Apple Maps</button><button class="chip' + (mp === 'google' ? ' on' : '') + '" data-act="setmap" data-v="google">Google Maps</button></div></div>' +
    '<div class="field"><span>Peekers (the little visitors in the corner)</span><div class="chips wrapc"><button class="chip' + (pk ? ' on' : '') + '" data-act="setpk" data-v="1">On</button><button class="chip' + (!pk ? ' on' : '') + '" data-act="setpk" data-v="0">Off</button></div></div>' +
    (!LIVE ? '<div class="btns"><button class="btn line" data-act="resetdemo">' + ico('refresh') + 'Start this ' + (SAMPLE ? 'sample' : 'preview') + ' fresh</button></div>' : '<div class="btns"><button class="btn line" data-act="update">' + ico('refresh') + 'Check for the latest version</button></div>') +
    '<p class="small" style="margin:10px 0 0">Version ' + BUILD.replace('ta-v', '') + (T.rev ? ' · plan ' + T.rev : '') + '</p></div>';
}
ACT.setmap = function (el) { set('map', el.getAttribute('data-v')); render(); };
ACT.setpk = function (el) { set('pkon', +el.getAttribute('data-v')); render(); };
ACT.resetdemo = function (el) {
  if (!el._arm) { el._arm = 1; el.lastChild.textContent = 'Tap again to clear what you tried'; return; }
  ['sync', 'pend', 'since', 'seeded', 'edit', 'jump', 'alb', 'cfg', 'chatSeen', 'asked', 'tab'].forEach(del); albWipe(); location.reload();
};
ACT.update = function () { checkUpdate(true); };

function renderInfo() {
  var h = '';
  if (T.home) h += fold('house', T.kind === 'house' ? 'The house' : 'Where we’re staying', 'home', houseHtml(), '');
  (T.info || []).forEach(function (s, i) {
    var b = '<div class="card">' + (s.body ? '<p style="margin:0 0 8px">' + esc(s.body) + '</p>' : '') + (s.rows ? rowsHtml(s.rows) : '') + (s.lines ? '<ul style="margin:' + (s.rows ? '10px' : '0') + ' 0 0;padding-left:20px">' + s.lines.map(function (l) { return '<li style="margin:4px 0">' + esc(l) + '</li>'; }).join('') + '</ul>' : '');
    (s.links || []).forEach(function (l, j) { var u = safeUrl(l[1]); if (u) b += (j ? '' : '<div class="btns">') + '<a class="btn line" href="' + esc(u) + '" target="_blank" rel="noopener">' + ico('open') + esc(l[0]) + '</a>'; }); if ((s.links || []).length) b += '</div>';
    h += fold('i-' + (s.id || i), s.t, s.art || '', b + '</div>', '');
  });
  (T.lists || []).forEach(function (L) { var n = 0; if (connected()) (L.items || []).forEach(function (t, i) { if (val('ck:' + L.id + ':' + i + (L.per ? ':' + me() : ''))) n++; }); h += fold('l-' + L.id, L.t, L.art || 'pack', listHtml(L), connected() ? n + '/' + (L.items || []).length : ''); });
  h += fold('people', 'Who’s coming', 'medal', peopleHtml(), travelers().length + ' going' + (T.people.length > travelers().length ? ' · ' + (T.people.length - travelers().length) + ' at home' : ''));
  if (isLead()) h += '<button class="tile" data-act="desk" style="width:100%;margin-top:10px"><img src="' + tile('compass') + '" alt=""><span>Trip desk<small>Change the plan in plain words. Only you see this</small></span></button>';
  h += fold('set', 'Settings', '', settingsHtml(), '');
  h += '<div class="ad" style="justify-content:center;text-align:center;flex-direction:column;gap:2px"><span>' + (T.madeWith ? 'Made with ' + esc(T.madeWith) : 'Made with a trip app') + '</span>' + (SAMPLE || PREVIEW ? '<a href="../../" style="font-weight:800">Make one for your trip</a>' : '') + '</div>';
  draw('p-info', h);
}
