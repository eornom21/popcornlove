/* ====================================================================
   Lists and jobs. A trip has lists: one for each person (packing) or one
   for the whole group (groceries, jobs, what to book). A list starts with
   the lines the trip was built with. Anyone on the trip can add to a group
   list or to their own packing list, and a trip leader can give any line
   to one person. What is given to you shows on your own list at the top
   of Today, to check off; the trip leaders are told when it is done.

     starter lines   in the trip file (T.lists[].items); a checkmark is kept under a key made from the line's words,
                     so taking a line out never moves anyone's checkmarks
     added lines     shared entries   li:<id> = {l: list id, x: the words, b: who added it, to: who it is for (left out when nobody)}
     a starter line given to someone   the same kind of entry, under the starter line's own key (li:<line key>): it says who the line is for
     checkmarks      ck:<list>:<line key>[:<who>]     (":<who>" on a list each person has their own copy of)
   ==================================================================== */
var LS = { edit: '', fresh: {}, to: {} };
function liKey(x) { var s = String(x), h = 2166136261, i; for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return 'i' + ('000000' + (h >>> 0).toString(36)).slice(-7); }   /* always 8 letters and digits; build.py makes the same key for a sample's pretend entries */
function listOf(id) { var L = T.lists || [], i; for (i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
function liAdded(lid) {
  var a = []; each('li:', function (k, v, t) { if (v && v.l === lid && v.x) a.push({ k: k.slice(3), x: String(v.x), by: v.b || '', to: v.to || '', self: v.self || 0, t: t, li: 1 }); });
  a.sort(function (p, q) { return p.t - q.t || (p.k < q.k ? -1 : 1); }); return a;
}
function liCount() { var n = 0; each('li:', function () { n++; }); return n; }
/* What one person sees on a list: the starter lines, then what was added (on a list each person has, only what is for everyone or for them). */
function listItems(L, who) {
  var by = {}, added = liAdded(L.id), a;
  added.forEach(function (it) { by[it.k] = it; });
  a = (L.items || []).map(function (x) { var k = liKey(x), s = by[k]; if (s) s.used = 1; return { k: k, x: x, to: s && !L.per ? s.to : '', by: s && !L.per ? s.by : '', self: s && s.self || 0 }; });
  added.forEach(function (it) { if (!it.used && (!L.per || !it.to || it.to === who)) a.push(it); });
  return a;
}
function ckKey(L, it, who) { return 'ck:' + L.id + ':' + it.k + (L.per ? ':' + (it.to || who) : ''); }
function listDone(L, who) { var a = listItems(L, who), n = 0; a.forEach(function (it) { if (val(ckKey(L, it, who))) n++; }); return { done: n, all: a.length }; }
/* Everything someone else gave this person, on any list. */
function myJobs(who) {
  var a = [];
  (T.lists || []).forEach(function (L) { liAdded(L.id).forEach(function (it) { if (it.to === who && (it.by !== who || !L.per)) { var k = ckKey(L, it, who); a.push({ L: L, it: it, k: k, done: !!val(k) }); } }); });
  return a;
}
function myCooking(who) { var a = [], td = today(); (T.eat || []).forEach(function (s) { if (s['in'] && s.crew && s.crew.indexOf(who) >= 0 && (!s.d || s.d >= td)) a.push(s); }); return a; }
function myPack() { var L = (T.lists || []).filter(function (l) { return l.per; })[0]; if (!L) return null; var p = listDone(L, me()); return { id: L.id, t: L.t, done: p.done, all: p.all || 1 }; }

/* ---------- one line ---------- */
function liRow(L, it, who, o) {
  var k = ckKey(L, it, who), on = !!val(k);
  var inner = '<i class="bx">' + ico('check') + '</i><span>' + esc(it.x) + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</span>' + (o.fresh ? '<em class="li-tag">New</em>' : '');
  return '<li>' + (o.ro ? '<div class="li-ro' + (on ? ' on' : '') + '">' + inner + '</div>' : '<button class="' + (on ? 'on' : '') + '" data-act="ck" data-k="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + inner + '</button>') + (o.tail || '') + '</li>';
}
function liBin(act, it, extra) { return '<button class="mu-x" data-act="' + act + '" data-k="' + esc(it.k) + '"' + (extra || '') + ' aria-label="Remove ' + esc(it.x) + '">' + ico('trash') + '</button>'; }

/* ---------- a list, as its section on Info ---------- */
function listBodyHtml(L) {
  var w = me(), per = !!L.per, lead = isLead(), edit = lead && LS.edit === L.id, items = listItems(L, w), pr = listDone(L, w), h = '';
  h += (per ? '<div class="small">' + esc(shown(w)) + '’s own list</div>' : '') + '<div class="prog"><i style="width:' + (pr.all ? Math.round(100 * pr.done / pr.all) : 0) + '%"></i></div><div class="small">' + pr.done + ' of ' + pr.all + ' done' + (L.note ? ' · ' + esc(L.note) : '') + '</div>';
  if (!items.length) h += '<p class="small" style="margin:10px 0 0">Nothing on this list yet.' + (isHome() || !canType() ? '' : ' Add the first thing below.') + '</p>';
  h += '<ul class="ck">' + items.map(function (it) {
    var sub = '', tail = '';
    if (per) sub = !it.li ? '' : it.to && it.by && it.by !== w ? 'From ' + esc(shown(it.by)) : it.by && it.by !== w ? 'Added by ' + esc(shown(it.by)) : '';
    else sub = it.to ? (it.to === w ? 'Yours' + (it.by && it.by !== w && !it.self ? ', from ' + esc(shown(it.by)) : '') : esc(shown(it.to)) + ' is on it') : it.li && it.by && it.by !== w ? 'Added by ' + esc(shown(it.by)) : '';
    if (lead && !per) tail += '<button class="mu-x" data-act="liwho" data-l="' + esc(L.id) + '" data-k="' + esc(it.k) + '" aria-label="Give ' + esc(it.x) + ' to someone">' + ico('people') + '</button>';
    if (!per && !isHome() && canType() && L.id !== 'book') { if (!it.to) tail = '<button class="btn sm li-got" data-act="ligot" data-l="' + esc(L.id) + '" data-k="' + esc(it.k) + '">I’ve got it</button>' + tail; else if (it.to === w && (it.self || it.by === w)) tail = '<button class="btn sm line li-got" data-act="ligot" data-l="' + esc(L.id) + '" data-k="' + esc(it.k) + '" data-off="1">Not me</button>' + tail; }
    if (it.li) { if (it.by === w || lead) tail += liBin('lidel', it); }
    else if (edit) tail += liBin('lsdrop', it, ' data-l="' + esc(L.id) + '"');
    return liRow(L, it, w, { sub: sub, tail: tail, ro: isHome() });
  }).join('') + '</ul>';
  if (per && lead) {
    var others = liAdded(L.id).filter(function (it) { return it.to && it.to !== w; });
    if (others.length) h += '<div class="li-sec">Given to one person</div><ul class="ck">' + others.map(function (it) { return liRow(L, it, it.to, { sub: 'For ' + esc(shown(it.to)), ro: true, tail: liBin('lidel', it) }); }).join('') + '</ul>';
    h += '<p class="small" style="margin:10px 0 0"><b>Everyone:</b> ' + travelers().map(function (p) { var d = listDone(L, p.n); return esc(p.as || p.n) + ' ' + d.done + '/' + d.all; }).join(' · ') + '</p>';
  }
  return h;
}
function listHtml(L) {
  if (!connected()) return lockCard(L.t);
  var w = me(), per = !!L.per, lead = isLead(), edit = lead && LS.edit === L.id;
  if (isHome() && per) return '<div class="card"><p class="small" style="margin:0">A list for each traveller. You’re following from home, so nothing to pack.</p></div>';
  var h = '<div class="card"><div id="li-b-' + esc(L.id) + '">' + listBodyHtml(L) + '</div>';
  if (!isHome() && canType()) {
    h += '<form class="ch-in li-add" data-l="' + esc(L.id) + '"><input class="li-x" type="text" maxlength="120" placeholder="' + (per ? (lead ? 'Something to pack' : 'Add to my list') : 'Add to this list') + '" autocomplete="off" enterkeyhint="done" aria-label="Add to ' + esc(L.t) + '"><button type="submit" aria-label="Add it">' + ico('plus') + '</button></form>';
    if (lead) {
      var cur = LS.to[L.id] || '';
      h += '<label class="li-for"><span>Who is it for?</span><select class="li-to" data-l="' + esc(L.id) + '"><option value="">' + (per ? 'Everyone' : 'Anyone') + '</option>' + travelers().map(function (p) { return '<option value="' + esc(p.n) + '"' + (cur === p.n ? ' selected' : '') + '>' + (p.n === w ? 'Just me' : esc(p.as || p.n)) + '</option>'; }).join('') + '</select></label>';
      h += '<div class="btns"><button class="btn line" data-act="lsedit" data-l="' + esc(L.id) + '">' + (edit ? 'Done' : ico('pencil') + 'Change this list') + '</button>' + (edit ? '<button class="btn line" data-act="lsdel" data-l="' + esc(L.id) + '">' + ico('trash') + '<span>Remove the whole list</span></button>' : '') + '</div>';
    }
  }
  return h + '</div>';
}
function liDraw(id) {            /* redraw only a list's lines, so what is being typed in its box stays put */
  var ids = id ? [id] : (T.lists || []).map(function (L) { return L.id; });
  ids.forEach(function (i) { var el = $('li-b-' + i), L = listOf(i); if (el && L && connected()) draw(el, listBodyHtml(L)); });
}
function listsFootHtml() { return isLead() ? '<div class="btns" style="margin:0 0 12px"><button class="btn" data-act="lsadd">' + ico('plus') + 'Add a list</button></div>' : ''; }

ACT.ck = function (el) { var k = el.getAttribute('data-k'); if (!connected()) { ACT.family(); return; } put(k, val(k) ? 0 : 1); if (TAB === 'info' || TAB === 'lists') liDraw(); };
document.addEventListener('submit', function (e) { var f = e.target; if (f && f.classList && f.classList.contains('li-add')) { e.preventDefault(); safely(function () { liAdd(f); }); } });
document.addEventListener('change', function (e) { var s = e.target; if (s && s.classList && s.classList.contains('li-to')) LS.to[s.getAttribute('data-l')] = s.value; });
function liAdd(f) {
  if (!connected()) { ACT.family(); return; }
  var L = listOf(f.getAttribute('data-l')), i = f.querySelector('.li-x'), v = (i.value || '').replace(/\s+/g, ' ').trim().slice(0, 120), w = me();
  if (!L || !v || isHome()) return;
  var to = isLead() ? (LS.to[L.id] || '') : (L.per ? w : ''), o = { l: L.id, x: v, b: w };
  if (listItems(L, to || w).some(function (it) { return it.x.toLowerCase() === v.toLowerCase() && (!it.li || (it.to || '') === to); })) { toast('That is already on the list'); i.value = ''; return; }
  if (liCount() >= 600) { toast('The lists are full'); return; }
  if (to) o.to = to;
  i.value = ''; put('li:' + uid(), o, true); liDraw(L.id);
  toast(to && to !== w ? 'Given to ' + shown(to) + '. It is on their list' : 'Added');
}
ACT.lidel = function (el) {
  var k = 'li:' + el.getAttribute('data-k'), v = val(k); if (!v) return;
  put(k, null, true); if (TAB === 'info' || TAB === 'lists') liDraw(); else render();
  toastDo('Removed “' + String(v.x).slice(0, 40) + '”', 'Undo', function () { put(k, v, true); if (TAB === 'info' || TAB === 'lists') liDraw(); else render(); });
};
function liFind(lid, k) { var L = listOf(lid), a = L ? listItems(L, me()) : [], i; for (i = 0; i < a.length; i++) if (a[i].k === k) return a[i]; return null; }
ACT.liwho = function (el) {       /* a trip leader gives a line on a group list to one person, or takes it back */
  var lid = el.getAttribute('data-l'), k = el.getAttribute('data-k'), it = liFind(lid, k); if (!it || !isLead()) return;
  var at = ' data-act="liwhoset" data-l="' + esc(lid) + '" data-k="' + esc(k) + '"';
  openSheet('<h2>Who is on it?</h2><p>' + esc(it.x) + '</p><div class="chips wrapc"><button class="chip' + (!it.to ? ' on' : '') + '"' + at + ' data-to="">Anyone</button>' +
    travelers().map(function (p) { return '<button class="chip' + (it.to === p.n ? ' on' : '') + '"' + at + ' data-to="' + esc(p.n) + '">' + esc(p.as || p.n) + '</button>'; }).join('') + '</div><p class="small" style="margin-top:12px">It shows on their own list on Today, and they are told.</p>');
};
ACT.liwhoset = function (el) {
  var lid = el.getAttribute('data-l'), k = el.getAttribute('data-k'), it = liFind(lid, k), to = el.getAttribute('data-to'); if (!it || !isLead()) return;
  var o = { l: lid, x: it.x, b: it.li ? it.by || me() : me() }; if (to) o.to = to;
  put('li:' + k, !to && !it.li ? null : o, true);          /* a starter line that is nobody's again needs no entry of its own */
  closeSheet(); liDraw(); toast(to ? (to === me() ? 'It is yours' : 'Given to ' + shown(to) + '. It is on their list') : 'Anyone can take it');
};
/* "I've got it": anyone coming takes a line nobody has, or hands theirs back. A starter line gets its own entry; an added line keeps the words and whose idea it was. */
ACT.ligot = function (el) {
  if (!connected()) { ACT.family(); return; }
  var lid = el.getAttribute('data-l'), k = el.getAttribute('data-k'), it = liFind(lid, k), off = el.getAttribute('data-off'), w = me(); if (!it) return;
  var cur = val('li:' + k);
  if (off) put('li:' + k, cur && !it.li ? null : { l: lid, x: it.x, b: it.by || w }, true);
  else { var o = { l: lid, x: it.x, b: cur && cur.b || w, to: w }; if (cur && cur.b && cur.b !== w) o.self = 1; put('li:' + k, o, true); }
  liDraw(lid); toast(off ? 'Back on the list for anyone' : 'It’s yours. It’s on your list on Today');
};
ACT.lsedit = function (el) { var id = el.getAttribute('data-l'); LS.edit = LS.edit === id ? '' : id; render(); };
ACT.lsdrop = function (el) {      /* a starter line comes off the list (trip leaders); the plan is saved */
  var L = listOf(el.getAttribute('data-l')), k = el.getAttribute('data-k'); if (!L || !isLead()) return;
  var was = L.items.slice(), gone = was.filter(function (x) { return liKey(x) === k; })[0]; if (gone === undefined) return;
  L.items = was.filter(function (x) { return liKey(x) !== k; });
  if (val('li:' + k)) put('li:' + k, null);                 /* and it is nobody's job any more */
  saveTrip('', function (ok) { render(); if (ok) toastDo('Removed “' + String(gone).slice(0, 40) + '”', 'Undo', function () { var M = listOf(L.id); if (M) { M.items = was; saveTrip('', function () { render(); }); } }); });
};
ACT.lsdel = function (el) {
  var id = el.getAttribute('data-l'), L = listOf(id); if (!L || !isLead()) return;
  if (!el._arm) { el._arm = 1; el.lastChild.textContent = 'Tap again to remove it'; setTimeout(function () { el._arm = 0; if (el.lastChild) el.lastChild.textContent = 'Remove the whole list'; }, 4000); return; }
  T.lists = T.lists.filter(function (x) { return x.id !== id; }); LS.edit = '';
  liAdded(id).forEach(function (it) { put('li:' + it.k, null); });          /* its added lines go with it */
  saveTrip('', function (ok) { render(); if (ok) toast('“' + L.t + '” is gone'); });
};
ACT.lsadd = function () {
  openSheet('<h2>Add a list</h2><label class="field"><span>What is it called?</span><input id="ls-t" type="text" maxlength="40" placeholder="Beach bag"></label>' +
    '<div class="field"><span>Who checks it off?</span><div class="chips wrapc" id="ls-kind"><button type="button" class="chip on" data-act="lskind" data-v="" aria-pressed="true">One list for the group</button><button type="button" class="chip" data-act="lskind" data-v="per" aria-pressed="false">A copy for each person</button></div></div>' +
    '<p class="small">A group list is for things like groceries and jobs. A copy for each person is for things everyone packs.</p><div class="btns"><button class="btn pri wide big" data-act="lssave">Add it</button></div>', true);
};
ACT.lskind = function (el) { Array.prototype.forEach.call(document.querySelectorAll('#ls-kind .chip'), function (b) { var on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); };
ACT.lssave = function () {
  var t = ($('ls-t').value || '').replace(/\s+/g, ' ').trim().slice(0, 40), on = document.querySelector('#ls-kind .chip.on'), per = !!(on && on.getAttribute('data-v'));
  if (!t) { toast('Give the list a name'); return; }
  if ((T.lists || []).length >= 12) { toast('Twelve lists is the most a trip can hold'); return; }
  var id = 'l' + uid().slice(-7), L = { id: id, t: t, art: per ? 'pack' : 'jobs', items: [] }; if (per) L.per = true;
  (T.lists || (T.lists = [])).push(L); closeSheet();
  saveTrip('', function (ok) { if (ok) { FOLD = {}; FOLD['l-' + id] = 1; toast('Added. Put the first thing on it'); } render(); });
};

/* ---------- Today: my own list, and (for trip leaders) what has been checked off ---------- */
function myListHtml() {
  var w = me(); if (!w || !connected() || isHome()) return '';
  var jobs = myJobs(w), open = jobs.filter(function (j) { return !j.done; }), cook = myCooking(w), pk = phase() === 'before' ? myPack() : null;
  if (!open.length && !cook.length && !pk) return '';
  var seen = get('seen', {}), ch = false, h = '<div class="card tint" id="li-mine"><h3 style="font-size:22px">' + esc(shown(w)) + '’s list</h3>';
  if (open.length) {
    h += '<ul class="ck">' + open.map(function (j) {
      var sk = w + '|' + j.it.k; if (!seen[sk]) { seen[sk] = 1; ch = true; LS.fresh[sk] = 1; }       /* "New" shows until the app is next opened */
      return liRow(j.L, j.it, w, { sub: (j.it.by && j.it.by !== w && !j.it.self ? 'From ' + esc(shown(j.it.by)) + ' · ' : '') + esc(j.L.t), fresh: !!LS.fresh[sk] });
    }).join('') + '</ul>';
    if (ch) set('seen', seen);
  }
  cook.forEach(function (s) {
    var with_ = s.crew.filter(function (n) { return n !== w; }).map(shown);
    h += '<p class="li-cook"><span aria-hidden="true">🍳</span><span>You’re cooking <b>' + (s.d ? esc(dayLabel(s.d)) + ' ' : '') + esc((s.meal || 'dinner').toLowerCase()) + '</b>' + (s.what ? ': ' + esc(s.what) : '') + (with_.length ? ', with ' + esc(with_.join(' and ')) : '') + '</span></p>';
  });
  if (jobs.length > open.length) h += '<p class="small" style="margin:8px 0 0">' + (jobs.length - open.length) + ' done. Nice.</p>';
  if (pk) h += '<div class="prog"><i style="width:' + Math.round(100 * pk.done / pk.all) + '%"></i></div><div class="small">' + pk.done + ' of ' + pk.all + ' packed</div>';
  return h + '<div class="btns"><button class="btn" data-act="goto" data-tab="info" data-fold="l-' + esc(pk ? pk.id : (open[0] ? open[0].L.id : (myPack() || {}).id || '')) + '">' + (pk ? 'Open my packing list' : 'Open the lists') + '</button></div></div>';
}
/* Things given to someone that they have checked off, and that this leader has not yet said "Got it" to. */
function doneLately() {
  var a = [], ack = get('ack', {}), w = me();
  (T.lists || []).forEach(function (L) { liAdded(L.id).forEach(function (it) { if (!it.to || it.to === w) return; var k = ckKey(L, it, it.to); if (val(k) && ack[w + '|' + k] !== when(k)) a.push({ it: it, k: k, t: when(k) }); }); });
  a.sort(function (p, q) { return q.t - p.t; }); return a;
}
function doneCardHtml() {
  if (!isLead() || !connected()) return '';
  var a = doneLately(); if (!a.length) return '';
  return '<div class="card" id="li-done"><div class="news">' + ico('check') + '<div style="flex:1"><b>Checked off</b>' + a.slice(0, 6).map(function (d) { return '<span class="li-d">' + esc(shown(d.it.to)) + ': ' + esc(d.it.x) + ' <small>· ' + ago(d.t) + '</small></span>'; }).join('') + (a.length > 6 ? '<span class="small">and ' + (a.length - 6) + ' more</span>' : '') + '</div></div><div class="btns"><button class="btn" data-act="liack">Got it</button></div></div>';
}
ACT.liack = function () { var ack = get('ack', {}), w = me(); doneLately().forEach(function (d) { ack[w + '|' + d.k] = d.t; }); set('ack', ack); render(); };
/* Something just arrived from another phone: say so, once. (sync.js calls this with the entries that changed.) */
function liNotice(keys) {
  var w = me(), msg = '';
  keys.forEach(function (k) {
    var v = val(k), p, it;
    if (k.slice(0, 3) === 'li:' && v && v.to === w && v.b && v.b !== w) msg = 'New for you from ' + shown(v.b) + ': ' + v.x;
    else if (k.slice(0, 3) === 'ck:' && v === 1 && isLead()) { p = k.split(':'); it = val('li:' + p[2]); if (it && it.to && it.to !== w && !msg) msg = shown(it.to) + ' checked off: ' + it.x; }
  });
  return msg;
}
