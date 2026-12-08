/* ====================================================================
   Eat. Meals by day; one place a meal, the rest behind "alternatives"
   (learned on a real trip). Anyone can heart the place they want; the group sees
   the votes. Nights in show who is cooking.
   ==================================================================== */
var ET = { open: {}, alt: {} };
function votes(slot) { var by = {}; each('ep:' + slot.id + ':', function (k, v) { var w = k.split(':')[2]; if (typeof v === 'number' && v >= 0) (by[v] = by[v] || []).push(w); }); return by; }
function optHtml(slot, o, i, by, lead) {
  var mine = val('ep:' + slot.id + ':' + me()) === i, v = by[i] || [], b = '';
  if (!isHome()) b += '<button class="btn heart' + (mine ? ' on' : '') + '" data-act="etpick" data-s="' + esc(slot.id) + '" data-i="' + i + '" aria-pressed="' + (mine ? 'true' : 'false') + '">' + ico('heart') + (mine ? 'My pick' : 'Pick this') + '</button>';
  b += '<a class="btn line" href="' + esc(place(o.q || o.n + (o.area ? ', ' + o.area : ''))) + '" target="_blank" rel="noopener">' + ico('pin') + 'Map</a>';
  if (o.tel) b += '<a class="btn line" href="tel:' + esc(String(o.tel).replace(/[^0-9+]/g, '')) + '">' + ico('phone') + 'Call</a>';
  (o.links || []).forEach(function (l) { var u = safeUrl(l[1]); if (u) b += '<a class="btn line" href="' + esc(u) + '" target="_blank" rel="noopener">' + ico('open') + esc(l[0]) + '</a>'; });
  return '<div class="et-opt' + (lead ? ' pick' : '') + '">' + (lead ? '<span class="et-lead">In the lead</span><br>' : '') + '<b>' + esc(o.n) + '</b>' + (o.area ? ' <span class="small">· ' + esc(o.area) + '</span>' : '') + (o.why ? '<p class="why">' + esc(o.why) + '</p>' : '') +
    (v.length ? '<div class="et-votes">♥ ' + v.map(shown).map(esc).join(', ') + '</div>' : '') + '<div class="btns">' + b + '</div></div>';
}
function slotHtml(s) {
  var h = '<div class="card et-slot"><div class="et-meal"><b>' + esc(s.meal || 'Meal') + '</b><span>' + esc(s.at || '') + '</span></div>';
  if (s['in']) {
    h += '<div class="et-crew"><img src="' + tile('picnic') + '" alt="" width="40" height="40"><div><b>' + esc(s.what || 'At the house') + '</b>' + (s.crew && s.crew.length ? '<div class="small">Cooking: ' + s.crew.map(shown).map(esc).join(' and ') + '</div>' : isLead() ? '<div class="small">Nobody is down to cook yet.</div>' : '') + (s.note ? '<div class="small">' + esc(s.note) + '</div>' : '') + '</div></div>';
    return h + etLeadBtn(s) + '</div>';
  }
  var by = votes(s), opts = s.opts || [], n = Math.max(1, s.n || 1), top = 0, i;
  for (i in by) if (by[i].length > (by[top] || []).length) top = +i;           /* the group's favourite shows first */
  var order = opts.map(function (o, j) { return j; }).sort(function (a, b) { return (b === top && by[top] ? 1 : 0) - (a === top && by[top] ? 1 : 0) || a - b; });
  var lead = by[top] && opts.length > 1 ? top : -1;
  order.slice(0, n).forEach(function (j) { h += optHtml(s, opts[j], j, by, j === lead); });
  if (opts.length > n) {
    if (ET.alt[s.id]) order.slice(n).forEach(function (j) { h += optHtml(s, opts[j], j, by, false); });
    h += '<div class="btns"><button class="btn line" data-act="etalt" data-s="' + esc(s.id) + '">' + (ET.alt[s.id] ? 'Hide alternatives' : 'View alternatives (' + (opts.length - n) + ')') + '</button></div>';
  }
  if (s.note) h += '<p class="small" style="margin:8px 0 0">' + esc(s.note) + '</p>';
  return h + etLeadBtn(s) + '</div>';
}
function etLeadBtn(s) { return isLead() ? '<div class="btns"><button class="btn dark" data-act="etedit" data-s="' + esc(s.id) + '">' + ico('pencil') + 'Change</button></div>' : ''; }
function renderEat() {
  var slots = T.eat || [], td = today(), h = '', days = {}, order = [];
  var add = isLead() ? '<div class="btns" style="margin:4px 0 12px"><button class="btn" data-act="etadd">' + ico('plus') + 'Add a meal</button></div>' : '';
  if (!slots.length) { draw('p-eat', '<div class="card empty"><img src="' + tile('picnic') + '" alt=""><p><b>No meals planned yet</b><br>' + (isLead() ? 'Add the first one: a night in with cooks, or places to vote on.' : esc(aLeader(1)) + ' can add meals and places to eat.') + '</p></div>' + add); return; }
  slots.forEach(function (s) { var d = s.d || ''; if (!days[d]) { days[d] = []; order.push(d); } days[d].push(s); });
  order.sort();
  var first = order.indexOf(td) >= 0 ? td : order.filter(function (d) { return d >= td; })[0] || order[0];
  if (slots.some(function (s) { return (s.opts || []).length > 1; })) h += '<p class="small" style="margin:0 2px 10px;color:var(--onp2)">' + (isHome() ? 'Where they are eating, and how the votes are going.' : ico('heart', 'sm') + ' Tap “Pick this” on the place you want. Everyone sees the votes.') + '</p>';
  order.forEach(function (d) {
    var open = d in ET.open ? ET.open[d] : d === first, body = days[d].map(slotHtml).join('');
    h += '<button class="sec" data-act="etday" data-d="' + esc(d) + '" aria-expanded="' + (open ? 'true' : 'false') + '"><span>' + (d ? esc(dayLabel(d, 1)) : 'Any day') + '</span><small>' + days[d].length + (days[d].length === 1 ? ' meal' : ' meals') + (d === td ? ' · today' : '') + '</small>' + ico('chev', 'chev') + '</button><div class="secb' + (open ? '' : ' folded') + '">' + body + '</div>';
  });
  draw('p-eat', h + add);
}
ACT.etday = function (el) { var d = el.getAttribute('data-d'); ET.open[d] = el.getAttribute('aria-expanded') !== 'true'; render(); };
ACT.etalt = function (el) { var s = el.getAttribute('data-s'); ET.alt[s] = !ET.alt[s]; render(); };
ACT.etpick = function (el) {
  if (!connected()) { ACT.family(); return; }
  if (isHome()) { toast('Following from home: you can cheer in the chat'); return; }
  var k = 'ep:' + el.getAttribute('data-s') + ':' + me(), i = +el.getAttribute('data-i');
  put(k, val(k) === i ? -1 : i);
};

/* ---------- a trip leader plans the meals by hand: a night in (what, and who cooks) or places to vote on ---------- */
function etSlot(id) { var a = T.eat || [], i; for (i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
function etSheet(id) {
  var s = id ? etSlot(id) : null, x = s || { d: (T.eat || []).length ? '' : T.dates[0], meal: 'Dinner', at: '6:30 PM', 'in': atHouse() }, td = today();
  var d0 = x.d || (GA() && itemsOn(PL.day) ? PL.day : '') || (td >= T.dates[0] && td <= T.dates[1] ? td : T.dates[0]), isIn = !!x['in'], crew = x.crew || [];
  openSheet('<h2>' + (s ? 'Change this meal' : 'Add a meal') + '</h2>' +
    '<label class="field"><span>Day</span><select id="et-d">' + tripDays().map(function (d) { return '<option value="' + d + '"' + (d === d0 ? ' selected' : '') + '>' + esc(dayLabel(d, 1)) + '</option>'; }).join('') + '</select></label>' +
    '<div style="display:flex;gap:10px"><label class="field" style="flex:1.4"><span>Meal</span><input id="et-meal" type="text" maxlength="30" value="' + esc(x.meal || '') + '" placeholder="Dinner"></label><label class="field" style="flex:1"><span>Time</span><input id="et-at" type="text" maxlength="20" value="' + esc(x.at || '') + '" placeholder="6:30 PM"></label></div>' +
    '<div class="field"><span>Where</span><div class="chips wrapc" id="et-kind"><button type="button" class="chip' + (isIn ? ' on' : '') + '" data-act="etkind" data-v="in" aria-pressed="' + isIn + '">At the house</button><button type="button" class="chip' + (!isIn ? ' on' : '') + '" data-act="etkind" data-v="out" aria-pressed="' + !isIn + '">Out</button></div></div>' +
    '<div id="et-in"' + (isIn ? '' : ' hidden') + '><label class="field"><span>What’s cooking</span><input id="et-what" type="text" maxlength="80" value="' + esc(x.what || '') + '" placeholder="Taco night"></label>' +
    '<div class="field"><span>Who’s cooking <span class="small">(it goes on their own list)</span></span><div class="chips wrapc" id="et-crew">' + travelers().filter(function (p) { return p.r !== 'kid' || p.lvl === 'big'; }).map(function (p) { var on = crew.indexOf(p.n) >= 0; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="etcook" data-who="' + esc(p.n) + '" aria-pressed="' + on + '">' + esc(p.as || p.n) + '</button>'; }).join('') + '</div></div></div>' +
    '<div id="et-out"' + (isIn ? ' hidden' : '') + '><label class="field"><span>Places to choose from <span class="small">(one on each line)</span></span><textarea id="et-opts" maxlength="600" placeholder="The Dockside Grill, Tahoe City">' + esc((x.opts || []).map(function (o) { return o.n + (o.area ? ', ' + o.area : ''); }).join('\n')) + '</textarea></label><p class="small">Everyone hearts the one they want.</p></div>' +
    '<label class="field"><span>Note <span class="small">(optional)</span></span><input id="et-note" type="text" maxlength="240" value="' + esc(x.note || '') + '" placeholder="Bring a sweater, we eat on the deck"></label>' +
    '<label class="field" style="display:flex;gap:10px;align-items:center"><input id="et-tell" type="checkbox" checked style="width:24px;height:24px"><span style="margin:0">Tell everyone it changed</span></label>' +
    '<div class="btns"><button class="btn pri big" style="flex:1" data-act="etsave" data-s="' + esc(id || '') + '">Save</button>' + (s ? '<button class="btn line big" data-act="etdel" data-s="' + esc(id) + '">' + ico('trash') + '<span>Remove</span></button>' : '') + '</div>', true);
  SHEET = 'meal';
}
ACT.etedit = function (el) { if (isLead()) etSheet(el.getAttribute('data-s')); };
ACT.etadd = function () { if (isLead()) etSheet(''); };
ACT.etkind = function (el) {
  var isIn = el.getAttribute('data-v') === 'in';
  Array.prototype.forEach.call(document.querySelectorAll('#et-kind .chip'), function (b) { var on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  $('et-in').hidden = !isIn; $('et-out').hidden = isIn;
};
ACT.etcook = function (el) { var on = !el.classList.contains('on'); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on ? 'true' : 'false'); };
ACT.etsave = function (el) {
  var id = el.getAttribute('data-s'), s = id ? etSlot(id) : null, g = function (i) { return ($(i).value || '').replace(/\s+/g, ' ').trim(); };
  var d = $('et-d').value, meal = g('et-meal') || 'Dinner', at = g('et-at'), isIn = !$('et-in').hidden, note = g('et-note'), tell = $('et-tell').checked, say;
  var o = s || { id: 'e' + uid().slice(-7) };
  if (isIn) {
    var crew = Array.prototype.map.call(document.querySelectorAll('#et-crew .chip.on'), function (b) { return b.getAttribute('data-who'); }), what = g('et-what') || 'At the house';
    o['in'] = true; o.what = what; if (crew.length) o.crew = crew; else delete o.crew; delete o.opts; delete o.n;
    say = dayLabel(d) + ' ' + meal.toLowerCase() + ': ' + what + (crew.length ? '. ' + crew.map(shown).join(' and ') + (crew.length === 1 ? ' is' : ' are') + ' cooking.' : '.');
  } else {
    var old = o.opts || [], names = ($('et-opts').value || '').split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean).slice(0, 6);
    if (!names.length) { toast('Add at least one place'); return; }
    var opts = names.map(function (l) {
      var hit = old.filter(function (q) { return (q.n + (q.area ? ', ' + q.area : '')).toLowerCase() === l.toLowerCase() || q.n.toLowerCase() === l.toLowerCase(); })[0]; if (hit) return hit;
      var c = l.indexOf(','), q = { n: (c > 0 ? l.slice(0, c) : l).trim().slice(0, 80) }; if (c > 0 && l.slice(c + 1).trim()) q.area = l.slice(c + 1).trim().slice(0, 50); return q;
    });
    /* hearts are kept by a place's position: when the choices change, the meal gets a fresh id and the group votes again */
    if (s && (opts.length !== old.length || opts.some(function (q, i) { return q !== old[i]; }))) o.id = 'e' + uid().slice(-7);
    delete o['in']; delete o.what; delete o.crew; o.opts = opts; o.n = Math.min(o.n || 1, opts.length);
    say = dayLabel(d) + ' ' + meal.toLowerCase() + (opts.length > 1 ? ': heart the place you want. ' + opts.map(function (q) { return q.n; }).join(', ') + '.' : ' is at ' + opts[0].n + '.');
  }
  o.d = d; o.meal = meal; o.at = at; if (note) o.note = note; else delete o.note;
  if (!s) (T.eat || (T.eat = [])).push(o);
  T.eat.sort(function (a, b) { var x = mins(a.at), y = mins(b.at); return a.d < b.d ? -1 : a.d > b.d ? 1 : (x < 0 ? 9999 : x) - (y < 0 ? 9999 : y); });
  ET.open[d] = true; closeSheet();
  saveTrip(tell ? say : '', function (ok) { if (ok) toast(tell ? 'Saved. Everyone has been told' : 'Saved'); render(); });
};
ACT.etdel = function (el) {
  var id = el.getAttribute('data-s'), s = etSlot(id); if (!s) return;
  if (!el._arm) { el._arm = 1; el.lastChild.textContent = 'Tap again'; setTimeout(function () { el._arm = 0; if (el.lastChild) el.lastChild.textContent = 'Remove'; }, 4000); return; }
  T.eat = T.eat.filter(function (x) { return x.id !== id; }); closeSheet();
  saveTrip((s.d ? dayLabel(s.d) + ' ' : '') + (s.meal || 'meal').toLowerCase() + ' is off the plan.', function () { toast('Removed'); render(); });
};
