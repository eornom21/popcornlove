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
    h += '<div class="et-crew"><img src="' + tile('picnic') + '" alt="" width="40" height="40"><div><b>' + esc(s.what || 'At the house') + '</b>' + (s.crew && s.crew.length ? '<div class="small">Cooking: ' + s.crew.map(shown).map(esc).join(' and ') + '</div>' : '') + (s.note ? '<div class="small">' + esc(s.note) + '</div>' : '') + '</div></div>';
    return h + '</div>';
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
  return h + '</div>';
}
function renderEat() {
  var slots = T.eat || [], td = today(), h = '', days = {}, order = [];
  if (!slots.length) { draw('p-eat', '<div class="card empty"><img src="' + tile('picnic') + '" alt=""><p><b>No meals planned yet</b><br>Your trip leader can add places to eat.</p></div>'); return; }
  slots.forEach(function (s) { var d = s.d || ''; if (!days[d]) { days[d] = []; order.push(d); } days[d].push(s); });
  order.sort();
  var first = order.indexOf(td) >= 0 ? td : order.filter(function (d) { return d >= td; })[0] || order[0];
  h += '<p class="small" style="margin:0 2px 10px;color:var(--onp2)">' + (isHome() ? 'Where they are eating, and how the votes are going.' : ico('heart', 'sm') + ' Tap “Pick this” on the place you want. Everyone sees the votes.') + '</p>';
  order.forEach(function (d) {
    var open = d in ET.open ? ET.open[d] : d === first, body = days[d].map(slotHtml).join('');
    h += '<button class="sec" data-act="etday" data-d="' + esc(d) + '" aria-expanded="' + (open ? 'true' : 'false') + '"><span>' + (d ? esc(dayLabel(d, 1)) : 'Any day') + '</span><small>' + days[d].length + (days[d].length === 1 ? ' meal' : ' meals') + (d === td ? ' · today' : '') + '</small>' + ico('chev', 'chev') + '</button><div class="secb' + (open ? '' : ' folded') + '">' + body + '</div>';
  });
  draw('p-eat', h);
}
ACT.etday = function (el) { var d = el.getAttribute('data-d'); ET.open[d] = el.getAttribute('aria-expanded') !== 'true'; render(); };
ACT.etalt = function (el) { var s = el.getAttribute('data-s'); ET.alt[s] = !ET.alt[s]; render(); };
ACT.etpick = function (el) {
  if (!connected()) { ACT.family(); return; }
  if (isHome()) { toast('Following from home: you can cheer in the chat'); return; }
  var k = 'ep:' + el.getAttribute('data-s') + ':' + me(), i = +el.getAttribute('data-i');
  put(k, val(k) === i ? -1 : i);
};
