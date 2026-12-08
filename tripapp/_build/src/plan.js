/* ====================================================================
   The plan. Scan first, open what you want (learned on a real trip): each stop is
   one short row and a tap opens its details. The trip leader can change
   any stop on the spot, and every phone gets the change.
   ==================================================================== */
var PL = { day: '', open: {} };
function ensureIds() { T.days.forEach(function (d, di) { (d.items || (d.items = [])).forEach(function (x, i) { if (!x.id) x.id = 's' + di + 'x' + i; }); }); (T.eat || []).forEach(function (s, i) { if (!s.id) s.id = 'e' + i; }); }
function uberTo(p) { return 'https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff%5Bformatted_address%5D=' + enc(mapQ(p)); }
function rowHtml(x, d, st) {
  var open = !!PL.open[x.id], w = me(), mine = x['for'] && w && x['for'][w], pl = x.home ? homePlace() : x.map, tag = '';
  if (st === 'now') tag = '<span class="tg">now</span>'; else if (x.flag) tag = '<span aria-label="Heads up">⚠️</span>'; else if (x.bk) tag = '<span class="tg bk">booked</span>'; else if (x.idea) tag = '<span class="tg idea">idea</span>';
  var h = '<div class="pl-row ' + st + (x.star ? ' star' : '') + '" id="pl-' + esc(x.id) + '"><button class="pl-h" data-act="plrow" data-id="' + esc(x.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '"><span class="tm">' + esc(x.at || 'Any time') + '</span><span class="em" aria-hidden="true">' + (x.ic || '•') + '</span><span class="tt">' + esc(x.tt) + (mine ? ' <span style="color:var(--accent)">★</span>' : '') + '</span>' + tag + '</button>';
  if (!open) return h + '</div>';
  h += '<div class="pl-b">';
  if (x.flag) h += '<div class="note pl-flag">⚠️ ' + esc(x.flag) + '</div>';
  if (x.sb) h += '<p>' + esc(x.sb) + '</p>';
  if (x.idea) h += '<div class="note pl-flag">' + (isLead() ? 'Not picked yet. Tap Find ideas, choose a place, then tap Change and put its name here.' : 'The place isn’t picked yet. Your trip leader is on it.') + '</div>';
  if (x.li && x.li.length) h += '<ul>' + x.li.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
  if (x.who && x.who.length) h += '<p class="small">Who: ' + x.who.map(shown).map(esc).join(', ') + '</p>';
  if (mine) h += '<div class="pl-for"><b>Just for ' + esc(shown(w)) + ':</b> ' + esc(mine) + '</div>';
  var b = '';
  if (pl) b += '<a class="btn" href="' + esc(dirTo(pl)) + '" target="_blank" rel="noopener">' + ico('pin') + 'Directions</a>' + (!atHouse() || x.ub ? '<a class="btn line" href="' + esc(uberTo(pl)) + '" target="_blank" rel="noopener">' + ico('car') + 'Uber there</a>' : '');
  if (x.tel) b += '<a class="btn line" href="tel:' + esc(String(x.tel).replace(/[^0-9+]/g, '')) + '">' + ico('phone') + 'Call</a>';
  (x.links || []).forEach(function (l) { var u = safeUrl(l[1]); if (u) b += '<a class="btn line" href="' + esc(u) + '" target="_blank" rel="noopener">' + ico('open') + esc(l[0]) + '</a>'; });
  if (x.kid && kids().length) b += '<button class="btn line" data-act="mykid" data-d="' + esc(d) + '">' + (kids().length === 1 ? 'For ' + esc(kids()[0].n) : 'For the kids') + '</button>';
  if (isLead()) b += '<button class="btn dark" data-act="pledit" data-id="' + esc(x.id) + '" data-d="' + esc(d) + '">' + ico('pencil') + 'Change</button>';
  return h + (b ? '<div class="btns">' + b + '</div>' : '') + '</div></div>';
}
function renderPlan() {
  var days = T.days, td = today(), h, cur;
  if (!PL.day || !itemsOn(PL.day)) PL.day = itemsOn(td) ? td : days.length ? days[0].d : '';
  cur = itemsOn(PL.day);
  h = '<div class="chips">' + days.map(function (d, i) { var dt = dateOf(d.d); return '<button class="chip' + (d.d === PL.day ? ' on' : '') + '" data-act="plday" data-d="' + d.d + '">' + WD[dt.getDay()] + ' <small>' + dt.getDate() + '</small>' + (d.d === td ? ' ·' : '') + '</button>'; }).join('') + '</div>';
  if (!cur) { draw('p-plan', h + '<div class="card empty"><img src="' + tile('cal') + '" alt=""><p>No plan yet.</p></div>'); return; }
  h += '<div class="card pl-day"><img src="' + tile(cur.art || 'map') + '" alt=""><div><div class="small">' + esc(dayLabel(cur.d, 1)) + ' · Day ' + (days.indexOf(cur) + 1) + '</div><h2>' + esc(cur.t || 'Day ' + (days.indexOf(cur) + 1)) + '</h2>' + (cur.sub ? '<div class="small">' + esc(cur.sub) + '</div>' : '') + '</div></div>';
  var m = nowMin(), isToday = cur.d === td, list = (cur.items || []).slice().sort(function (a, b) { var x = mins(a.at), y = mins(b.at); return (x < 0 ? 9999 : x) - (y < 0 ? 9999 : y); }), nowId = '';
  if (isToday) list.forEach(function (x) { var mm = mins(x.at); if (mm >= 0 && mm <= m) nowId = x.id; });
  h += list.map(function (x) { var mm = mins(x.at), st = cur.d < td ? 'past' : isToday && x.id === nowId ? 'now' : isToday && mm >= 0 && mm < m ? 'past' : ''; return rowHtml(x, cur.d, st); }).join('');
  if (!list.length) h += '<div class="card empty"><p>A free day. Nothing on the clock.</p></div>';
  h += '<div class="btns">' + (isLead() ? '<button class="btn dark" data-act="pladd" data-d="' + esc(cur.d) + '">' + ico('plus') + 'Add a stop</button>' : '') + '<button class="btn" data-act="ics">' + ico('cal') + 'Add the trip to my calendar</button></div>';
  if (GA()) h += holFoodHtml(cur.d);
  if (isLead()) h += '<p class="small" style="margin:10px 2px 0">You lead this trip: open any stop and tap Change. Everyone’s app updates.</p>';
  draw('p-plan', h);
}
ACT.plday = function (el) { PL.day = el.getAttribute('data-d'); render(); window.scrollTo(0, 0); };
ACT.plrow = function (el) { var id = el.getAttribute('data-id'); PL.open[id] = !PL.open[id]; render(); };

/* ---------- the trip leader changes the plan ---------- */
function findStop(d, id) { var day = itemsOn(d), i; if (!day) return null; for (i = 0; i < day.items.length; i++) if (day.items[i].id === id) return { day: day, i: i, x: day.items[i] }; return null; }
function editSheet(d, id) {
  var f = id ? findStop(d, id) : null, x = f ? f.x : { at: '', tt: '', sb: '' };
  openSheet('<h2>' + (f ? 'Change this stop' : 'Add a stop') + '</h2><p class="small">' + esc(dayLabel(d, 1)) + '</p>' +
    '<label class="field"><span>Time</span><input id="pe-at" type="text" value="' + esc(x.at || '') + '" placeholder="6:30 PM"></label>' +
    '<label class="field"><span>What</span><input id="pe-tt" type="text" maxlength="90" value="' + esc(x.tt || '') + '" placeholder="Mini golf"></label>' +
    '<label class="field"><span>Details <span class="small">(optional)</span></span><textarea id="pe-sb" maxlength="400" placeholder="Anything people should know">' + esc(x.sb || '') + '</textarea></label>' +
    '<label class="field"><span>Place <span class="small">(optional, for directions)</span></span><input id="pe-map" type="text" maxlength="90" value="' + esc(x.map ? x.map.n || '' : '') + '" placeholder="Name of the place"></label>' +
    '<label class="field" style="display:flex;gap:10px;align-items:center"><input id="pe-tell" type="checkbox" checked style="width:24px;height:24px"><span style="margin:0">Tell everyone it changed</span></label>' +
    '<div class="btns"><button class="btn pri big" style="flex:1" data-act="plsave" data-d="' + esc(d) + '" data-id="' + esc(id || '') + '">Save</button>' + (f ? '<button class="btn line big" data-act="pldel" data-d="' + esc(d) + '" data-id="' + esc(id) + '">' + ico('trash') + 'Remove</button>' : '') + '</div>', true);
}
ACT.pledit = function (el) { editSheet(el.getAttribute('data-d'), el.getAttribute('data-id')); };
ACT.pladd = function (el) { editSheet(el.getAttribute('data-d'), ''); };
ACT.plsave = function (el) {
  var d = el.getAttribute('data-d'), id = el.getAttribute('data-id'), f = id ? findStop(d, id) : null, day = itemsOn(d);
  var at = ($('pe-at').value || '').trim(), tt = ($('pe-tt').value || '').trim(), sb = ($('pe-sb').value || '').trim(), mp = ($('pe-map').value || '').trim(), tell = $('pe-tell').checked;
  if (!tt) { toast('Give the stop a name'); return; }
  var x = f ? f.x : { id: 's' + uid(), ic: '📌' }, note;
  note = f ? (x.at !== at && at ? '“' + tt + '” is now at ' + at + ' (' + dayLabel(d) + ').' : '“' + tt + '” (' + dayLabel(d) + ') was updated.') : 'New on ' + dayLabel(d) + (at ? ' at ' + at : '') + ': ' + tt + '.';
  x.at = at; x.tt = tt; x.sb = sb; if (mp) { x.map = { n: mp }; delete x.idea; } else if (!x.home) delete x.map;
  if (!f) day.items.push(x);
  PL.open[x.id] = true; closeSheet();
  saveTrip(tell ? note : '', function (ok) { if (ok) toast(tell ? 'Saved. Everyone has been told' : 'Saved'); render(); });
};
ACT.pldel = function (el) {
  var d = el.getAttribute('data-d'), f = findStop(d, el.getAttribute('data-id')); if (!f) return;
  if (!el._arm) { el._arm = 1; el.lastChild.textContent = 'Tap again'; setTimeout(function () { el._arm = 0; }, 4000); return; }
  var gone = f.day.items.splice(f.i, 1)[0]; closeSheet();
  saveTrip('“' + gone.tt + '” (' + dayLabel(d) + ') is off the plan.', function () { toast('Removed'); render(); });
};
/* Save the changed trip. Live: the service checks it, gives it the next version number and tells every phone. */
function saveTrip(note, done) {
  var base = T.rev || 1;          /* the plan this change was made on. With more than one trip leader, the service refuses a change made on a plan that has moved on. */
  T.rev = base + 1;
  if (LIVE) {
    post('save', { code: S.cfg.code, dev: devId(), trip: T, note: note || '', base: base }, function (s, j) {
      if (s === 200 && j && j.trip) { T = j.trip; set('trip', T); syncNow(); if (done) done(true); }
      else if (s === 409 && j && j.trip) { T = j.trip; set('trip', T); applyTheme(); renderHeader(); toast('Someone else changed the plan a moment ago. This is the latest. Make your change again.'); render(); if (done) done(false); }
      else { toast(s === 403 ? 'Only a trip leader can change the plan' : 'Couldn’t save. Check the signal and try again'); tripRefresh(); if (done) done(false); }
    });
    return;
  }
  if (PREVIEW) { try { localStorage.setItem(DRAFT, JSON.stringify(T)); } catch (e) {} } else set('edit', T);
  if (note) put('n:' + uid(), { x: note, b: me() });
  if (done) done(true);
}

/* ---------- the calendar file: every timed stop, no alerts ---------- */
function icsText() {
  function z(n) { return ('0' + n).slice(-2); }
  function stamp(d, m) { var p = d.split('-'); return p[0] + p[1] + p[2] + 'T' + z(Math.floor(m / 60)) + z(m % 60) + '00'; }
  function tx(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//' + (GA() ? 'One Holiday' : 'One Suitcase') + '//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + tx(T.name)];
  T.days.forEach(function (d) {
    var list = timed(d);
    list.forEach(function (o, i) {
      var end = Math.min(i + 1 < list.length ? Math.max(o.m + 30, Math.min(list[i + 1].m, o.m + 120)) : o.m + 60, 1439);
      L.push('BEGIN:VEVENT', 'UID:' + (T.id || 'trip') + '-' + d.d + '-' + o.x.id + '@tripapp', 'DTSTAMP:' + stamp(T.dates[0], 0) + 'Z', 'DTSTART:' + stamp(d.d, o.m), 'DTEND:' + stamp(d.d, end), 'SUMMARY:' + tx(o.x.tt));
      if (o.x.sb) L.push('DESCRIPTION:' + tx(o.x.sb));
      if (o.x.map && o.x.map.n) L.push('LOCATION:' + tx(o.x.map.n));
      L.push('END:VEVENT');
    });
  });
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
ACT.ics = function () {
  try {
    var u = URL.createObjectURL(new Blob([icsText()], { type: 'text/calendar' })), a = document.createElement('a');
    a.href = u; a.download = (T.short || 'trip').replace(/[^A-Za-z0-9]+/g, '-') + '.ics'; document.body.appendChild(a); a.click(); a.remove();
    toast('Open the file to add every stop. No alerts are set');
  } catch (e) { toast('This phone can’t make the calendar file'); }
};
