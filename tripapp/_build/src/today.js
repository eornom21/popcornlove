/* ====================================================================
   Today: the countdown or what is on now, the leader's latest update,
   what is just for you, the big buttons, where everybody is, weather.
   ==================================================================== */
function itemsOn(d) { for (var i = 0; i < T.days.length; i++) if (T.days[i].d === d) return T.days[i]; return null; }
function timed(day) { return (day ? day.items || [] : []).map(function (x) { return { x: x, m: mins(x.at) }; }).filter(function (o) { return o.m >= 0; }).sort(function (a, b) { return a.m - b.m; }); }
function nowNext() {
  var day = itemsOn(today()), list = timed(day).filter(function (o) { return isLead() || forWho(o.x, me()); }), m = nowMin(), cur = null, nxt = null, i;
  for (i = 0; i < list.length; i++) { if (list[i].m <= m) cur = list[i].x; else { nxt = list[i].x; break; } }
  return { day: day, cur: cur, nxt: nxt };
}
function forWho(x, w) { return !x.who || !x.who.length || !w || x.who.indexOf(w) >= 0; }   /* a stop with a "who" list is only for those people */
function shortly(s, n) { s = String(s || ''); if (s.length <= n) return s; var c = s.slice(0, n), i = c.lastIndexOf(' '); return c.slice(0, i > n * .6 ? i : n).replace(/[\s,;:.]+$/, '') + '…'; }
function greet() { var h = now().getHours(), w = me(); return (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + (w ? ', ' + shown(w) : ''); }
function latestNews() { var best = null; each('n:', function (k, v, t) { if (v && v.x && (!best || t > best.t)) best = { k: k, x: v.x, b: v.b || '', t: t }; }); return best; }
function stopLine(x, lbl) {
  var pl = x.home ? homePlace() : x.map;
  return '<div class="lbl">' + lbl + '</div><div class="tt">' + (x.ic ? x.ic + ' ' : '') + esc(x.tt) + '</div><div class="small">' + esc(x.at || '') + (x.sb ? ' · ' + esc(shortly(x.sb, 110)) : '') + '</div>' +
    (pl ? '<div class="btns"><a class="btn" href="' + esc(dirTo(pl)) + '" target="_blank" rel="noopener">' + ico('pin') + 'Directions</a><button class="btn line" data-act="goplan" data-d="' + esc(today()) + '">See the day</button></div>' : '');
}
function forMe(d) {             /* the lines written just for this person, for one day */
  var w = me(), out = [], day = itemsOn(d); if (!w || !day) return out;
  (day.items || []).forEach(function (x) {
    if (x['for'] && x['for'][w]) out.push({ at: x.at, t: x['for'][w], tt: x.tt });
    else if (x.who && x.who.indexOf(w) >= 0) out.push({ at: x.at, t: 'You’re in for this one.', tt: x.tt });
  });
  (T.eat || []).forEach(function (s) { if (s.d === d && s.crew && s.crew.indexOf(w) >= 0) out.push({ at: s.at, tt: s.meal + ' crew', t: 'You’re cooking' + (s.crew.length > 1 ? ' with ' + s.crew.filter(function (n) { return n !== w; }).map(shown).join(' and ') : '') + (s.what ? ': ' + s.what : '') + '.' }); });
  return out;
}
var SPOTS = { house: ['At the house', 'On the beach', 'At the pool', 'Out for a walk', 'Gone for food', 'Napping'], other: ['At the hotel', 'Out exploring', 'At dinner', 'Heading back', 'Shopping', 'Resting'] };
function spots() { return T.spots || SPOTS[atHouse() ? 'house' : 'other']; }
function whereHtml() {
  if (!connected()) return lockCard('Where is everybody?');
  var h = '<div class="card">', any = false, mine = val('st:' + me());
  T.people.forEach(function (p) {
    var v = val('st:' + p.n), t = when('st:' + p.n);
    if (!v || !v.x || (!S.local && Date.now() - t > 36 * 3600000)) return;
    any = true;
    h += '<div class="stat"><div class="av' + (p.r === 'home' ? ' home' : '') + '">' + esc((p.as || p.n).slice(0, 1)) + '</div><div><b>' + esc(p.as || p.n) + '</b><span>' + esc(v.x) + ' · ' + ago(t) + '</span></div></div>';
  });
  if (!any) h += '<p class="small" style="margin:0">Nobody has said yet. Tap where you are and the whole group sees it.</p>';
  if (!isHome() && canType()) h += '<div class="chips" style="margin-top:10px;padding-bottom:0">' + spots().map(function (s) { return '<button class="chip sm' + (mine && mine.x === s ? ' on' : '') + '" data-act="spot" data-x="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '<button class="chip sm" data-act="spotother">Somewhere else…</button></div>';
  return h + '</div>';
}
function jumpHtml() {
  if (LIVE) return '';
  var j = get('jump', null), days = tripDays(), h = '<div class="chips" aria-label="See the app on another day"><span class="chip sm" style="border-style:dashed;background:transparent">' + ico('eye', 'sm') + 'See it on</span>';
  h += '<button class="chip sm' + (!j ? ' on' : '') + '" data-act="jump" data-d="">Today</button>';
  [1, Math.min(3, days.length), days.length].filter(function (v, i, a) { return a.indexOf(v) === i; }).forEach(function (n) { var d = days[n - 1]; h += '<button class="chip sm' + (j && j.d === d ? ' on' : '') + '" data-act="jump" data-d="' + d + '">Day ' + n + '</button>'; });
  var aft = addDays(T.dates[1], 2);
  return h + '<button class="chip sm' + (j && j.d === aft ? ' on' : '') + '" data-act="jump" data-d="' + aft + '">After</button></div>';
}
function renderToday() {
  var ph = phase(), h = jumpHtml(), w = me(), nn, nw = latestNews(), mineT = forMe(today());
  /* the count */
  h += '<div class="card navy"><div class="count">';
  if (ph === 'before') { var n = sleeps(); h += '<div class="num' + (n > 99 ? ' n3' : '') + '">' + n + '</div><div><b>' + (n === 1 ? 'sleep' : 'sleeps') + ' until ' + esc(T.short || T.name) + '</b><span class="small">' + esc(greet()) + '. ' + (GA() ? 'It starts ' : isHome() ? 'They leave ' : 'You leave ') + esc(dayLabel(T.dates[0], 1)) + '.</span></div>'; }
  else if (ph === 'during') { var dd = itemsOn(today()); h += '<div class="num">' + dayNo() + '</div><div><b>Day ' + dayNo() + ' of ' + tripDays().length + (dd && dd.t ? ' · ' + esc(dd.t) : '') + '</b><span class="small">' + esc(greet()) + '. ' + esc(dayLabel(today(), 1)) + '.</span></div>'; }
  else h += '<div class="num">♡</div><div><b>That was ' + esc(T.short || T.name) + '</b><span class="small">' + (GA() ? 'What a year. See how it went.' : 'Home again. See how it went.') + '</span><div class="btns"><button class="btn gold" data-act="goto" data-tab="fun" data-fold="wrapped">Trip Wrapped</button></div></div>';
  h += '</div></div>' + leadStartHtml();
  /* the leader's latest word */
  if (nw || isLead()) {
    h += '<div class="card"><div class="news">' + ico('bell') + '<div style="flex:1">' + (nw ? '<b>' + esc(nw.x) + '</b><span class="small">From ' + (nw.b && person(nw.b) ? esc(shown(nw.b)) : 'your trip leader') + ' · ' + ago(nw.t) + '</span>' : '<b>No updates yet</b><span class="small">Post one and every phone on the trip sees it.</span>') + '</div></div>' +
      (isLead() ? '<div class="btns"><button class="btn" data-act="postnews">' + ico('pencil') + 'Post an update</button></div>' : '') + '</div>';
  }
  h += kidCardHtml() + endCardHtml() + doneCardHtml() + pushCardHtml();
  /* now and next */
  if (ph === 'during') {
    nn = nowNext();
    if (nn.cur || nn.nxt) h += '<div class="card now">' + (nn.cur ? stopLine(nn.cur, 'Now') : '') + (nn.nxt ? '<div class="' + (nn.cur ? 'next' : '') + '">' + stopLine(nn.nxt, 'Next up') + '</div>' : '') + '</div>';
    else if (nn.day) h += '<div class="card now"><div class="lbl">Today</div><div class="tt">' + esc(nn.day.t || 'A free day') + '</div><div class="small">' + esc(nn.day.sub || 'Nothing on the clock.') + '</div></div>';
  } else if (ph === 'before' && T.days.length) {
    var d0 = T.days[0], f = timed(d0)[0];
    h += '<div class="card now"><div class="lbl">First up · ' + esc(dayLabel(d0.d)) + '</div><div class="tt">' + esc(d0.t || 'Day 1') + '</div>' + (f ? '<div class="small">' + esc(f.x.at) + ' · ' + esc(f.x.tt) + '</div>' : '') + '<div class="btns"><button class="btn" data-act="goplan" data-d="' + esc(d0.d) + '">See the plan</button></div></div>';
  }
  /* just for you */
  if (w && mineT.length && ph === 'during') h += '<div class="card tint"><h3 style="font-size:22px">Just for ' + esc(shown(w)) + '</h3>' + mineT.map(function (o) { return '<p style="margin:8px 0 0"><b>' + esc(o.at ? o.at + ' · ' : '') + esc(o.tt) + '</b><br>' + esc(o.t) + '</p>'; }).join('') + '</div>';
  h += myListHtml();            /* what was given to me, what I am cooking, and (before the trip) my packing */
  /* the big buttons */
  var hp = homePlace(), tl = [];
  if (GA()) { h += holTodayHtml(); tl = holTiles(); }
  else if (isHome()) tl = [['goto', 'photos', 'The album', 'See their photos', 'fun', 'album'], ['chat', 'postcard', 'Family chat', 'Say hello from home'], ['goto', 'camera', 'Photo hunt', 'Send them a dare', 'fun', 'hunt'], ['tab', 'cal', 'The plan', 'What they’re up to', 'plan']];
  else tl = [['home', 'home', 'Take us home', hp.n], ['driver', 'compass', 'Show the driver', 'Our address, big'], ['tab', 'picnic', 'Where to eat', 'Picks and votes', 'eat'], ['chat', 'postcard', 'Family chat', chatLine()], ['goto', 'camera', 'Photo hunt', huntLine(), 'fun', 'hunt'], ['goto', 'photos', 'The album', ALB.items.length ? ALB.items.length + ' photos' : 'Add the first photo', 'fun', 'album'], ['tab', 'pack', 'Lists', 'Packing and more', 'info'], ['mykid', 'sun', 'For the kids', kids().map(function (p) { return p.n; }).slice(0, 3).join(', ') || 'Kid pages']];
  h += '<div class="tiles">' + tl.map(function (t) {
    if (t[0] === 'mykid' && !kids().length) return '';
    if (t[0] === 'hol') return '<button class="tile" data-act="hol" data-hol="' + t[4] + '"><img src="' + tile(t[1]) + '" alt=""><span>' + esc(t[2]) + '<small>' + esc(t[3] || '') + '</small></span></button>';
    var inner = '<img src="' + tile(t[1]) + '" alt=""><span>' + esc(t[2]) + '<small>' + esc(t[3] || '') + '</small></span>';
    if (t[0] === 'home') return '<a class="tile" href="' + esc(dirTo(hp)) + '" target="_blank" rel="noopener">' + inner + '</a>';
    return '<button class="tile" data-act="' + (t[0] === 'tab' ? 'tab' : t[0]) + '"' + (t[4] ? ' data-tab="' + t[4] + '"' : '') + (t[5] ? ' data-fold="' + t[5] + '"' : '') + '>' + inner + '</button>';
  }).join('') + '</div>';
  if (PREVIEW) h += '<div class="card tint"><h3 style="font-size:22px">This is your first draft</h3><p style="margin:6px 0 0">Built on this phone from your answers. Tap around. On the Plan tab, open a stop and tap Change. Tap your name at the top to see someone else’s version.</p>' + (SVC || get('live', null) ? '' : '<p class="small" style="margin:8px 0 0">The finished app adds real places picked for your group, a painted title, a private code for each person and for family at home, and the shared album, chat and updates.</p>') + '<div class="btns"><a class="btn dark" href="' + siteUrl(GA() ? 'gather/' : 'start/') + '#where">Change my answers</a><button class="btn line" data-act="sharedraft">' + ico('share') + 'Text this draft to someone</button></div></div>' + liveCardHtml();
  /* where is everybody */
  h += '<h2 class="sec"><img src="' + tile('map') + '" alt="">Where is everybody?</h2>' + whereHtml();
  /* weather */
  if (!GA() || (T.geo && T.geo.us)) h += '<h2 class="sec"><img src="' + tile('sun') + '" alt="">Weather<small id="wx-src"></small></h2><div class="card" id="wx">' + wxHtml() + '</div>';
  h += installHtml() + makeOneHtml();
  draw('p-today', h);
  wxLoad();
}
function installHtml() {
  if (standalone() || get('instx', 0) || SAMPLE) return '';
  return '<div class="card install"><b>Add this to your phone like an app</b><ol>' +
    (isIOS() ? '<li>Open this page in <b>Safari</b> (a texted link opens there).</li><li>Tap <b>Share</b>, then <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Find the new <b>' + esc(T.short || 'trip') + '</b> app on your phone and open it.' + (LIVE && connected() && S.cfg.code ? ' It asks for your code once: <b style="white-space:nowrap;letter-spacing:.04em">' + esc(S.cfg.code.slice(0, 4) + '-' + S.cfg.code.slice(4)) + '</b>' : '') + '</li>' : '<li>Open the browser menu.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li>') +
    '</ol><div class="btns"><button class="btn" data-act="instx">Got it</button></div></div>';
}
/* A first draft can be texted: the link carries the answers (not the built trip), and the other phone builds the same draft. */
ACT.sharedraft = function () {
  var a = ''; try { a = localStorage.getItem(ANSWERS) || ''; } catch (e) {}
  if (!a) { toast('Nothing to send yet'); return; }
  var b = btoa(unescape(encodeURIComponent(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  var link = location.origin + location.pathname.replace(/t\/(preview|gather)\/(index\.html)?$/, GA() ? 'gather/' : 'start/') + '#a=' + b, msg = 'Here is a first draft of an app for ' + T.name + '. Tap to open it: ' + link;
  openSheet('<h2>Text this draft</h2><p>They get the draft the way your answers built it. Changes you made by hand stay on this phone.</p><p class="small">The link holds your answers, first names included. Send it only to people you would tell about the trip.</p><div class="btns"><a class="btn pri big" style="flex:1" href="' + esc(smsHref(msg)) + '">' + ico('send') + 'Text it</a><button class="btn big" data-act="copy" data-x="' + esc(link) + '">Copy the link</button></div>');
};
ACT.instx = function () { set('instx', 1); render(); };
ACT.tab = function (el) { showTab(el.getAttribute('data-tab')); };
ACT.goto = function (el) { secGo(el.getAttribute('data-tab'), el.getAttribute('data-fold')); };
function secGo(tab, id) { if (GA()) tab = holSec(tab, id); FOLD = {}; FOLD[id] = 1; showTab(tab); var b = document.querySelector('button.sec[data-fold="' + id + '"]'); if (b) setTimeout(function () { b.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); }
ACT.goplan = function (el) { PL.day = el.getAttribute('data-d'); showTab('plan'); };
ACT.jump = function (el) { var d = el.getAttribute('data-d'); if (d) set('jump', { d: d, m: 10 * 60 + 20 }); else del('jump'); PL.day = ''; render(); };
ACT.driver = function () { var p = homePlace(); openSheet('<h2>Show the driver</h2><div class="addr">' + esc(p.n) + (p.a ? '<br><span style="font-weight:600;font-size:22px">' + esc(p.a) + '</span>' : '') + '</div>' + (val('x:home') ? '' : '<p class="small">The trip leader can add the street address under Info. It is only ever shown to people on the trip.</p>') + '<div class="btns"><a class="btn pri wide big" href="' + esc(dirTo(p)) + '" target="_blank" rel="noopener">' + ico('pin') + 'Open in Maps</a></div>'); };
ACT.spot = function (el) { if (!connected()) { ACT.family(); return; } put('st:' + me(), { x: el.getAttribute('data-x') }, true); };
ACT.spotother = function () { openSheet('<h2>Where are you?</h2><label class="field"><span>Tell the group</span><input id="spot-x" type="text" maxlength="60" placeholder="At the ice cream place"></label><div class="btns"><button class="btn pri wide big" data-act="spotsave">Share it</button></div>', true); };
ACT.spotsave = function () { var v = ($('spot-x').value || '').trim(); if (!v) return; put('st:' + me(), { x: v.slice(0, 60) }, true); closeSheet(); };
ACT.postnews = function () { openSheet('<h2>Post an update</h2><p class="small">Everyone on the trip, and everyone following from home, sees this at the top of Today.</p><label class="field"><span>What changed?</span><textarea id="news-x" maxlength="240" placeholder="Dinner moved to 6:30. Meet on the deck at 6:15."></textarea></label><div class="btns"><button class="btn pri wide big" data-act="newssave">Post it</button></div>', true); };
ACT.newssave = function () { var v = ($('news-x').value || '').trim(); if (!v) return; put('n:' + uid(), { x: v.slice(0, 240), b: me() }, true); closeSheet(); toast('Posted to everyone'); };
ACT.mykid = function (el) { var k = kids(), d = el && el.getAttribute('data-d') || ''; if (k.length === 1) { kzOpen(k[0].n, d); return; } openSheet('<h2>For the kids</h2><p>Each kid gets the trip in their own words.</p><div class="chips wrapc">' + k.map(function (p) { return '<button class="chip" data-act="kid" data-who="' + esc(p.n) + '"' + (d ? ' data-d="' + esc(d) + '"' : '') + '>' + esc(p.n) + '</button>'; }).join('') + '</div>'); };

/* ---------- weather. US trips: the National Weather Service (public, no key). Kept an hour. ---------- */
var WX = get('wx', null);
function wxEmoji(s) { s = String(s).toLowerCase(); return /thunder/.test(s) ? '⛈️' : /snow|flurr|sleet/.test(s) ? '🌨️' : /rain|shower|drizzle/.test(s) ? '🌧️' : /fog|haze/.test(s) ? '🌫️' : /partly|mostly sunny|mostly clear/.test(s) ? '⛅' : /cloud|overcast/.test(s) ? '☁️' : '☀️'; }
function wxHtml() {
  if (!T.geo || !T.geo.us) return '<span class="small">Weather links come with trips in the United States for now.</span><div class="btns"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/search?q=' + enc('weather ' + (T.town || T.where || '')) + '">' + ico('open') + 'Look it up</a></div>';
  if (!WX || !WX.days) return '<span class="small">Loading the forecast for ' + esc(T.town || T.where) + '…</span>';
  return '<div class="wx">' + WX.days.slice(0, 7).map(function (d) { return '<div>' + esc(d.n) + '<i>' + wxEmoji(d.s) + '</i><b>' + d.hi + '°</b>' + (d.lo != null ? d.lo + '°' : '') + (d.p ? '<br>' + d.p + '% rain' : '') + '</div>'; }).join('') + '</div>';
}
function wxLoad() {
  var src = $('wx-src'); if (src && WX && WX.days) src.textContent = (T.town || '') + ' · right now';
  if (!T.geo || !T.geo.us || !window.fetch || wxLoad.busy || (WX && Date.now() - WX.at < 3600000)) return;
  wxLoad.busy = true;
  function fail() { wxLoad.busy = false; if (!WX) { WX = { at: Date.now() - 3300000, days: null }; var c = $('wx'); if (c) c.innerHTML = '<span class="small">The forecast isn’t answering right now.</span>'; } }
  fetch('https://api.weather.gov/points/' + (+T.geo.lat).toFixed(4) + ',' + (+T.geo.lon).toFixed(4)).then(function (r) { return r.json(); }).then(function (j) {
    return fetch(j.properties.forecast).then(function (r) { return r.json(); });
  }).then(function (j) {
    var ps = j.properties.periods || [], days = [], i, p, cur;
    for (i = 0; i < ps.length; i++) {
      p = ps[i];
      if (p.isDaytime) { cur = { n: /^(today|this)/i.test(p.name) ? 'Today' : String(p.name).slice(0, 3), s: p.shortForecast, hi: p.temperature, lo: null, p: p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value || 0 }; days.push(cur); }
      else if (cur) { cur.lo = p.temperature; cur = null; }
      else days.push({ n: 'Tonight', s: p.shortForecast, hi: p.temperature, lo: null, p: p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value || 0 });
    }
    if (!days.length) return fail();
    WX = { at: Date.now(), days: days }; set('wx', WX); wxLoad.busy = false;
    var c = $('wx'); if (c) c.innerHTML = wxHtml(); var s2 = $('wx-src'); if (s2) s2.textContent = (T.town || '') + ' · right now';
  })['catch'](fail);
}
