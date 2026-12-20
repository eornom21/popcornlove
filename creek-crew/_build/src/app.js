/* ====================================================================
   Tuesday Crew (folder and Worker are still named creek-crew): the app itself. Words and lists first, then the screens.
   Shared entries (see worker.js for what the service does with them):
     ci:<id>   a check-in      {a who, k activity, m minutes, n note, p photo id, c when}
     sc:<id>   a self-care post {a, t words, k sticker, c}
     cm:<id>   kind words       {p post id, a, to, t, c}
     rx:<post id>:<who>  a reaction {e index into RX}
     ng:<id>   a nudge          {a, to, m index into NUDGES, c}
     g:<who>   weekly goal {n};  gw:<week>:<who> the goal that week was judged by {n}
     fp:<week>:<who> a free pass {c};  mc:<week>:<who> did the Monday challenge {c}
     bk:res    the crew walked the Lafayette Reservoir together {a, c}
   ==================================================================== */
var BUILD = 'cc-v2';
var LOCAL = /^(localhost|127\.)/.test(location.hostname);
var SYNC_URL = LOCAL ? location.origin : 'https://creek-crew.natemonroe21.workers.dev';
/* The Tuesday Crew, as Amy gave them on 12/19. */
var PEOPLE = ['Amy', 'Nikki', 'Deanna', 'Janet'];
var TESTERS = ['Nate'];                       /* can look around; never counted with the crew */
var COLORS = { Amy: '#C4664F', Nikki: '#5E8C6A', Deanna: '#D4A537', Janet: '#7C6FA8', Nate: '#6B756C' };
var DEFGOAL = { Amy: 4 }, GOAL0 = 2;        /* Amy: "4-5 for me, 1-3 for the others"; each sets her own on the crew page */
var ACTS = [['walk', 'Walk'], ['run', 'Run / treadmill'], ['hike', 'Hike'], ['kickbox', 'Kickboxing'], ['pilates', 'Pilates'], ['spin', 'Ride'], ['strength', 'Circuit / weights'], ['dogwalk', 'Dog walk'], ['other', 'Anything!']];
var ACT_OLD = ['yoga'];                    /* still drawn if an old check-in has it */
var CARE = [['sleep', 'Slept in'], ['mind', 'Meditated'], ['bath', 'Me time'], ['coffee', 'Iced coffee'], ['scroll', 'Scrolled the socials'], ['martini', 'Espresso martini'], ['dessert', 'Dessert'], ['friend', 'Friend time'], ['dog', 'Dog cuddles'], ['soda', 'Diet Coke break']];
var CARE_OLD = ['book', 'skin', 'food', 'treat', 'wine'];
var RX = ['💪', '🔥', '👏', '❤️', '🐾', '🥂'];
var KIND = ['So proud of you!', 'You showed up. That’s everything.', 'Yes, queen!', 'Biscuit approves 🐾', 'You’re inspiring me to go', 'Look at you go!', 'Earned that espresso martini 🍸'];
/* the same order as NUDGES in worker.js, which writes the alert */
var NUDGES = ['The couch called. It wants a break from you.', 'No workout, no espresso martini. I don’t make the rules.', 'I’m not mad. Just Diet Coke disappointed.', 'Ten minutes counts. Even on the vibration plate.', 'This is us. Us is sweating. Where are you?', 'Biscuit has been holding your sneakers since Tuesday.'];
var MILES_EACH = 2;
/* The journey: crew miles, not road miles. Every check-in moves all four of you along. */
var STOPS = [[0, 'wc', 'The East Bay', 'Home base. Lace up.'], [20, 'diablo', 'Mount Diablo', 'Top of the world, East Bay edition.'], [45, 'res', 'Lafayette Reservoir', 'The loop you keep saying you’ll walk together.'], [75, 'bridge', 'Carquinez Strait', 'Over the water. No turning back now.'], [100, 'vines', 'Wine country', 'Scenic detour. Stay hydrated.'], [120, 'steak', 'Steak night', 'Book the steakhouse. Espresso martinis on arrival.']];
var CHALLENGES = [
  ['Iron Horse sunrise', 'Walk or run a stretch of the Iron Horse Trail before 9 AM one day this week.'],
  ['Phoebe’s pick', 'One walk this week in Phoebe’s honor. Bonus points if she comes along.'],
  ['Shell Ridge', 'Get up into Shell Ridge Open Space once this week. Photo from the top or it didn’t happen.'],
  ['Solo date', 'Take yourself somewhere nice this week, just you. Post it on the Self Care Board.'],
  ['Try something new', 'One class or workout you have never done before. Tell the crew how it went.'],
  ['Buddy up', 'Do one workout with somebody else in the crew this week.'],
  ['Tuesday roll call', 'All four of you check in on Tuesday. It’s the crew’s day, after all.'],
  ['Ten-minute rescue', 'On the day you least feel like it, do ten minutes anyway and check in.'],
  ['Stretch it out', 'Three nights this week, ten minutes of stretching before bed.'],
  ['Morning person', 'Get one workout done before 8 AM this week. Iced coffee after is the law.'],
  ['Water week', 'Carry a water bottle everywhere for seven days. Diet Coke doesn’t count. Nice try.'],
  ['Diablo day', 'Get on a Mount Diablo trail this week, even the short ones.'],
  ['Dance break', 'One full song, dancing like nobody’s home. Check it in as Anything.'],
  ['Phone-free walk', 'One walk with the phone on silent in your pocket. Just the trail.'],
  ['Earn the martini', 'Hit your goal by Friday, then the espresso martini is on the schedule.'],
  ['Cheer squad', 'Leave kind words on every check-in in the feed this week.']];
var BIS = {
  couch: ['Biscuit has made a nest on the couch.', 'One check-in and I’ll get up. Probably.', 'Is it a rest week? Nobody told Biscuit.'],
  stretch: ['Warming up. I can feel a good week coming.', 'Somebody’s moving. Biscuit is intrigued.', 'Play bow means let’s go.'],
  jog: ['Now we’re trotting! Keep it coming.', 'This crew is on a roll. Ears flapping.', 'Halfway to treats. I mean goals.'],
  champ: ['EVERYBODY hit their week. Biscuit is BUFF.', 'Four for four. Somebody order the espresso martinis.', 'Look at these arms. You did this.']
};
var BARKS = ['Woof! You’ve got this.', 'Biscuit believes in you.', 'A walk counts. A walk always counts.', 'Espresso martinis taste better after a workout. Science.', 'Diet Coke is a food group. Biscuit doesn’t judge.', 'It’s always Tuesday somewhere.', 'Did someone say hike?', 'You’re doing better than you think.', 'Sweat now, sip later.', 'I’d fetch your sneakers but I’d keep one.', 'Good girl. Yes, you.', 'Rest days are part of the plan.'];
var TITLES = { home: '', feed: 'The Feed', care: 'Self Care Board', trip: 'The Journey', crew: 'The Crew' };
var MOS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ---------- days and weeks (a week runs Monday to Sunday, by the phone's own clock) ---------- */
function p2(n) { return (n < 10 ? '0' : '') + n; }
function dkey(t) { var d = new Date(t); return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()); }
function kdate(k) { return new Date(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8)); }
function wkOf(t) { var d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dkey(d); }
function wkAdd(k, n) { var d = kdate(k); d.setHours(12); d.setDate(d.getDate() + 7 * n); return dkey(d); }
function wkLabel(k) { var a = kdate(k), b = kdate(k); b.setDate(b.getDate() + 6); return MOS[a.getMonth()] + ' ' + a.getDate() + ' to ' + (a.getMonth() === b.getMonth() ? '' : MOS[b.getMonth()] + ' ') + b.getDate(); }
function ago(t) {
  var s = (Date.now() - t) / 1000, d = new Date(t);
  if (s < 90) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400 && dkey(t) === dkey(Date.now())) return Math.round(s / 3600) + ' hr ago';
  var h = d.getHours(), tm = (h % 12 || 12) + ':' + p2(d.getMinutes()) + (h < 12 ? ' am' : ' pm');
  return (s < 6 * 86400 ? DAYS[d.getDay()] : MOS[d.getMonth()] + ' ' + d.getDate()) + ', ' + tm;
}

/* ---------- reading the crew's copy ---------- */
var DEMO = null;
function demoOn() { return TESTERS.indexOf(me()) >= 0 && get('demo', 1); }
/* A made-up fortnight, shown only on a tester's phone and never sent anywhere, so the screens can be seen full. */
function demoMake() {
  var m = {}, now = Date.now(), w0 = kdate(wkOf(now)).getTime(), i = 0, D = 86400000, H = 3600000;
  function ci(who, dayOff, hr, k, mins, n) { var t = w0 + dayOff * D + hr * H; if (t > now) return; m['ci:demo' + (i++)] = { a: who, k: k, m: mins, n: n, c: t }; }
  function sc(who, dayOff, hr, k, t) { var c = w0 + dayOff * D + hr * H; if (c > now) return; m['sc:demo' + (i++)] = { a: who, k: k, t: t, c: c }; }
  [-14, -7, 0].forEach(function (o) {
    ci('Amy', o, 6.500, 'run', 35, o ? '' : 'Iron Horse before work. Cold but worth it.'); ci('Amy', o + 2, 18, 'pilates', 50, ''); ci('Amy', o + 3, 6, 'strength', 45, ''); ci('Amy', o + 5, 9, 'walk', 60, o ? 'Reservoir loop, solo again' : '');
    ci('Janet', o, 6, 'kickbox', 45, o ? '' : 'Rumble at 6 AM. I regret nothing.'); ci('Janet', o + 3, 6, 'kickbox', 45, ''); ci('Janet', o + 5, 8, 'walk', 30, '');
    ci('Deanna', o + 1, 6.500, 'kickbox', 45, 'Dragged to Rumble by my sister'); ci('Deanna', o + 4, 7, 'spin', 30, '');
    ci('Nikki', o + 1, 7, 'strength', 35, ''); ci('Nikki', o + 2, 6.500, 'run', 25, 'Treadmill. Slow and proud.'); ci('Nikki', o + 5, 9, 'walk', 45, '');
    sc('Amy', o + 1, 20, 'bath', 'Phone in the other room for a whole hour'); sc('Janet', o + 2, 8, 'coffee', 'Iced coffee, big one'); sc('Nikki', o + 3, 19, 'martini', 'One espresso martini, earned'); sc('Deanna', o + 4, 9, 'sleep', 'Slept in until 8. Wild.'); sc('Nikki', o + 5, 15, 'scroll', 'Scrolled for an hour. No notes.'); sc('Amy', o + 5, 21, 'mind', 'Ten minutes of quiet'); sc('Nikki', o, 20, 'soda', 'Diet Coke on the porch');
  });
  var ids = Object.keys(m).filter(function (k) { return k.slice(0, 3) === 'ci:'; }).sort(function (a, b) { return m[b].c - m[a].c; });
  ids.slice(0, 6).forEach(function (k, j) { var id = k.slice(3); PEOPLE.forEach(function (p, q) { if (p !== m[k].a && (j + q) % 2 === 0) m['rx:' + id + ':' + p] = { e: (j + q) % RX.length }; }); });
  if (ids[0]) m['cm:demo' + (i++)] = { p: ids[0].slice(3), a: 'Deanna', to: m[ids[0]].a, t: KIND[0], c: m[ids[0]].c + 600000 };
  if (ids[1]) m['cm:demo' + (i++)] = { p: ids[1].slice(3), a: 'Amy', to: m[ids[1]].a, t: 'Earned that espresso martini 🍸', c: m[ids[1]].c + 900000 };
  m['mc:' + wkOf(now) + ':Amy'] = { c: now };
  return m;
}
function demoMap() { if (!demoOn()) return null; return DEMO || (DEMO = demoMake()); }
function each(prefix, fn) {
  var k, v, n = prefix.length, d = demoMap();
  for (k in S.map) if (k.slice(0, n) === prefix && (v = S.map[k][0])) fn(k.slice(n), v, k);
  if (d) for (k in d) if (k.slice(0, n) === prefix) fn(k.slice(n), d[k], k);
}
function rd(k) { var v = val(k); if (v == null) { var d = demoMap(); if (d && d[k]) v = d[k]; } return v; }
function list(prefix) { var a = []; each(prefix, function (id, v) { if (v && typeof v === 'object') { var o = {}, f; for (f in v) o[f] = v[f]; o.id = id; o.c = +o.c || 0; a.push(o); } }); a.sort(function (x, y) { return y.c - x.c; }); return a; }
function inCrew(n) { return PEOPLE.indexOf(n) >= 0; }
function checkins() { return list('ci:').filter(function (x) { return inCrew(x.a); }); }
function cares() { return list('sc:').filter(function (x) { return inCrew(x.a); }); }
function weekCount(who, wk, L) { return (L || checkins()).filter(function (x) { return x.a === who && wkOf(x.c) === wk; }).length; }
function goalNow(who) { var g = rd('g:' + who); return g && g.n >= 1 && g.n <= 7 ? g.n | 0 : (DEFGOAL[who] || GOAL0); }
function goalSeed() { if (inCrew(me()) && !val('g:' + me())) put('g:' + me(), { n: goalNow(me()) }); }   /* so the morning note counts against the same goal the app shows */
function goalFor(who, wk) { var g = rd('gw:' + wk + ':' + who); return g && g.n >= 1 && g.n <= 7 ? g.n | 0 : goalNow(who); }
function passed(who, wk) { return !!rd('fp:' + wk + ':' + who); }
function made(who, wk, L) { return weekCount(who, wk, L) >= goalFor(who, wk) || passed(who, wk); }
function groupStreak() {
  var L = checkins(); if (!L.length) return 0;
  var first = wkOf(L[L.length - 1].c), cur = wkOf(Date.now()), w = wkAdd(cur, -1), n = 0;
  function all(wk) { return PEOPLE.every(function (p) { return made(p, wk, L); }); }
  while (w >= first && n < 520 && all(w)) { n++; w = wkAdd(w, -1); }
  if (all(cur)) n++;
  return n;
}
function crewPct(wk) { var L = checkins(), a = 0, b = 0; PEOPLE.forEach(function (p) { var g = goalFor(p, wk); b += g; a += passed(p, wk) ? g : Math.min(g, weekCount(p, wk, L)); }); return b ? a / b : 0; }
function bisState(p) { return p >= 1 ? 'champ' : p >= .55 ? 'jog' : p >= .2 ? 'stretch' : 'couch'; }
function milesOf(x) { return MILES_EACH * (new Date(x.c).getDay() === 2 ? 2 : 1); }   /* Tuesday is the crew's day: double */
function miles() { var n = 0; checkins().forEach(function (x) { n += milesOf(x); }); return n; }
function carePts(wk) { var o = {}; PEOPLE.forEach(function (p) { o[p] = 0; }); cares().forEach(function (x) { if (wkOf(x.c) === wk) o[x.a]++; }); return o; }
function leaders(o) { var mx = 0, k, a = []; for (k in o) mx = Math.max(mx, o[k]); if (!mx) return a; for (k in o) if (o[k] === mx) a.push(k); return a; }
function av(n, s) { return '<span class="av' + (s ? ' s' : '') + '" style="background:' + (COLORS[n] || '#6B756C') + '">' + esc(String(n || '?').charAt(0)) + '</span>'; }
function actName(k) { for (var i = 0; i < ACTS.length; i++) if (ACTS[i][0] === k) return ACTS[i][1]; return 'Workout'; }
function okAct(k) { return ACTS.some(function (a) { return a[0] === k; }) || ACT_OLD.indexOf(k) >= 0 ? k : 'other'; }
function okCare(k) { return CARE.some(function (a) { return a[0] === k; }) || CARE_OLD.indexOf(k) >= 0 ? k : 'mind'; }

/* ---------- tabs and sheets ---------- */
var TAB = get('tab', 'home');
function showTab(t) {
  if (!TITLES.hasOwnProperty(t)) t = 'home';
  TAB = t; set('tab', t);
  ['home', 'feed', 'care', 'trip', 'crew'].forEach(function (x) { $('p-' + x).hidden = x !== t; });
  Array.prototype.forEach.call(document.querySelectorAll('#tabs button[data-tab]'), function (b) { if (b.getAttribute('data-tab') === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('top').className = 'top' + (t === 'home' ? '' : ' slim'); $('ttt').textContent = TITLES[t];
  if (t === 'care') { set('careseen', Date.now()); }
  render(); window.scrollTo(0, 0);
}
function lockPage(on) { document.documentElement.classList[on ? 'add' : 'remove']('locked'); }
function openSheet(h) { $('sheet-c').innerHTML = '<button class="shx" data-act="close" aria-label="Close">' + ico('x') + '</button>' + h; $('sheet').className = 'sheet on'; $('sheet-c').scrollTop = 0; lockPage(true); }
function closeSheet() { $('sheet').className = 'sheet'; lockPage(false); CK = null; setTimeout(function () { if (!sheetOpen()) $('sheet-c').innerHTML = ''; }, 260); }
function sheetOpen() { return $('sheet').className.indexOf('on') > 0; }
function popOpen(h) { $('pop').innerHTML = '<div class="in">' + h + '</div>'; $('pop').className = 'pop on'; }
function popClose() { $('pop').className = 'pop'; $('pop').innerHTML = ''; }
function overlayUp() { return sheetOpen() || $('pop').className.indexOf('on') > 0 || $('welc').className.indexOf('on') > 0; }
function renderWho() { var b = $('who'); if (!connected()) { b.hidden = true; return; } b.hidden = false; b.innerHTML = av(me()); b.setAttribute('aria-label', 'The crew and my settings'); }
function onShared() { DEMO = null; if (!connected()) return; nudgeCheck(); if (typing() && !sheetOpen()) { dots(); return; } render(); }
function dots() { var seen = get('careseen', 0), n = cares().filter(function (x) { return x.c > seen && x.a !== me(); }).length; $('dot-care').hidden = !n || TAB === 'care'; }
function render() {
  if (!connected()) return;
  safely(function () { ({ home: renderHome, feed: renderFeed, care: renderCare, trip: renderTrip, crew: renderCrew })[TAB](); });
  dots(); if (TAB === 'crew' && typeof puRender === 'function') puRender();
}
function html(id, h) { var el = $(id); if (el.__h !== h) { el.__h = h; el.innerHTML = h; photosFill(el); } }

/* ---------- Today ---------- */
function ringHtml(p, wk, L) {
  var n = weekCount(p, wk, L), g = goalFor(p, wk), ps = passed(p, wk), f = Math.min(1, n / g), C = 2 * Math.PI * 28, ok = n >= g || ps;
  return '<button class="ring" data-mem="' + esc(p) + '" aria-label="' + esc(p) + ': ' + n + ' of ' + g + ' this week">' +
    '<svg viewBox="0 0 68 68"><circle class="bg" cx="34" cy="34" r="28"/><circle class="fg" cx="34" cy="34" r="28" stroke="' + (COLORS[p] || '#888') + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - (ps ? 1 : f))).toFixed(1) + '"/></svg>' +
    '<span class="in"><span>' + n + '<small>of ' + g + '</small></span></span>' + (ok ? '<span class="done">' + ico('check') + '</span>' : '') + '<b>' + esc(p) + (p === me() ? ' (me)' : '') + '</b></button>';
}
function challenge(wk) { var n = Math.round(kdate(wk).getTime() / (7 * 86400000)); return CHALLENGES[((n % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length]; }
function renderHome() {
  var now = Date.now(), wk = wkOf(now), L = checkins(), pct = crewPct(wk), st = bisState(pct), say = BIS[st][Math.floor(now / 3600000) % BIS[st].length];
  var streak = groupStreak(), mi = miles(), ch = challenge(wk), did = [], dow = new Date().getDay(), mine = inCrew(me()), bk = rd('bk:res');
  each('mc:' + wk + ':', function (who) { if (inCrew(who)) did.push(who); });
  var left = mine ? Math.max(0, goalFor(me(), wk) - weekCount(me(), wk, L)) : 0;
  var h = (demoOn() ? '<p class="demo"><b>Sample week.</b> You’re looking around as ' + esc(me()) + ', so the app is showing a made-up crew. None of it is saved or sent. Turn it off on the crew page (tap the circle, top right).</p>' : '') +
    '<div class="card blush bis"><img class="bis-dog" id="bisdog" data-act="bark" src="img/dog-' + st + '.webp" alt="Biscuit, the crew’s dog" width="560" height="560"><div class="grow"><h3>The crew’s week</h3><div class="bis-say" id="bissay">' + esc(say) + '</div><div class="meter" role="img" aria-label="' + Math.round(pct * 100) + ' percent of the crew’s goals"><i style="width:' + Math.round(pct * 100) + '%"></i></div><p class="small" style="margin-top:6px">' + Math.round(pct * 100) + '% of everyone’s goals. Tap Biscuit.</p></div></div>' +
    (dow === 2 ? '<div class="card gold" style="text-align:center"><h2>It’s Tuesday. Crew day 💛</h2><p>Every check-in today is worth double crew miles.</p></div>' : '') +
    '<button class="btn rose big" data-act="checkin">' + ico('plus') + (mine && !left ? 'Check in again' : 'Check in a workout') + '</button>' +
    '<div class="card"><div class="row"><h2 class="grow">This week</h2><span class="small">' + wkLabel(wk) + '</span></div><div class="rings">' + PEOPLE.map(function (p) { return ringHtml(p, wk, L); }).join('') + '</div><p class="small" style="margin-top:10px;text-align:center">' + (mine ? (left ? left + ' to go for your week. ' : 'You hit your week! ') : '') + 'Tap a friend to cheer or nudge her.</p></div>' +
    '<div class="card"><div class="streak"><span class="n">' + streak + '</span><div class="grow"><h3>' + (streak === 1 ? 'week' : 'weeks') + ' in a row, all four</h3><p class="note">' + (streak ? 'Everybody hit her own goal. Keep it alive together.' : 'The streak starts the first week all four of you hit your own goal.') + '</p></div></div></div>' +
    '<div class="card gold"><p class="small" style="font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7A5A0C">Monday mystery challenge</p><h2 style="margin-top:2px">' + esc(ch[0]) + '</h2><p style="margin-top:6px">' + esc(ch[1]) + '</p><div class="row" style="margin-top:12px"><div class="grow row" style="gap:4px">' + (did.length ? did.map(function (p) { return av(p, 1); }).join('') + '<span class="small" style="margin-left:6px">did it</span>' : '<span class="small">Nobody yet. Be first.</span>') + '</div>' + (mine ? '<button class="btn ' + (did.indexOf(me()) >= 0 ? '' : 'pri') + '" data-act="mcdone">' + (did.indexOf(me()) >= 0 ? ico('check') + 'Done' : 'I did it') + '</button>' : '') + '</div></div>' +
    '<div class="card"><div class="row"><img src="img/s-res.webp" alt="" width="72" height="72" style="width:72px;height:72px;flex:none"><div class="grow"><p class="small" style="font-weight:700;letter-spacing:.08em;text-transform:uppercase">Crew bucket list</p><h3>Walk the Lafayette Reservoir. Together. For real this time.</h3></div></div>' + (bk ? '<p class="note" style="margin-top:10px">' + ico('check') + ' Done ' + MOS[new Date(bk.c).getMonth()] + ' ' + new Date(bk.c).getDate() + '. ' + esc(bk.a) + ' made it official.</p>' : '<div class="row" style="margin-top:10px"><span class="grow small">Still just talk.</span>' + (mine ? '<button class="btn" data-act="bkdone">We did it!</button>' : '') + '</div>') + '</div>' +
    '<button class="card green row" data-tab="trip" style="width:100%;text-align:left"><img src="img/s-' + nextStop(mi)[1] + '.webp" alt="" width="64" height="64" style="width:64px;height:64px;flex:none"><div class="grow"><h3>' + mi + ' crew miles</h3><p class="note">' + (mi >= STOPS[STOPS.length - 1][0] ? 'You made it to steak night!' : (nextStop(mi)[0] - mi) + ' more to ' + esc(nextStop(mi)[2]) + '. Every check-in adds ' + MILES_EACH + ', double on Tuesdays.') + '</p></div></button>' +
    '<button class="btn big" data-act="recap">' + (dow === 0 ? 'This week’s Sunday recap' : 'Last week’s recap') + '</button>';
  html('p-home', h);
}
function nextStop(mi) { for (var i = 0; i < STOPS.length; i++) if (STOPS[i][0] > mi) return STOPS[i]; return STOPS[STOPS.length - 1]; }
function bark() {
  var d = $('bisdog'), s = $('bissay'); if (!d) return;
  d.classList.remove('wag'); void d.offsetWidth; d.classList.add('wag');
  bark.i = ((bark.i == null ? Math.floor(Math.random() * BARKS.length) : bark.i) + 1) % BARKS.length; s.textContent = BARKS[bark.i];
  burst(d, 10, ['🐾', '✨', '💛']);
}

/* ---------- checking in ---------- */
var CK = null;
function ckOpen() {
  if (!inCrew(me())) { toast('You’re looking around as ' + me() + '. Only the crew checks in'); return; }
  CK = { k: '', file: null, url: '', busy: false };
  openSheet('<h2>What did you do?</h2><p class="note">Everything counts. Walks included.</p><div class="tiles" id="ck-tiles">' + ACTS.map(function (a) { return '<button class="tile" data-ck="' + a[0] + '"><img src="img/a-' + a[0] + '.webp" alt="" width="300" height="300">' + a[1] + '</button>'; }).join('') + '</div>' +
    '<div><label class="lab" for="ck-min">Minutes (if you want)</label><div class="chips" id="ck-mins">' + [15, 30, 45, 60, 90].map(function (m) { return '<button class="chip sm" data-ckm="' + m + '">' + m + '</button>'; }).join('') + '</div></div>' +
    '<div><label class="lab" for="ck-note">Say something (if you want)</label><input class="field" id="ck-note" maxlength="140" placeholder="How did it go?" autocomplete="off"></div>' +
    '<div id="ck-ph"><button class="btn" data-act="ckphoto">' + ico('camera') + 'Add a sweaty selfie</button></div>' +
    '<button class="btn rose big" data-act="ckpost" id="ck-go">Check in</button>');
}
function ckPick(k) { if (!CK) return; CK.k = k; Array.prototype.forEach.call(document.querySelectorAll('[data-ck]'), function (b) { b.classList.toggle('on', b.getAttribute('data-ck') === k); }); }
function ckMin(m) { if (!CK) return; CK.m = CK.m === m ? 0 : m; Array.prototype.forEach.call(document.querySelectorAll('[data-ckm]'), function (b) { b.classList.toggle('on', +b.getAttribute('data-ckm') === CK.m); }); }
function ckFile(f) { if (!CK || !f) return; CK.file = f; if (CK.url) URL.revokeObjectURL(CK.url); CK.url = URL.createObjectURL(f); $('ck-ph').innerHTML = '<img class="phprev" src="' + CK.url + '" alt="Your photo"><div class="btns" style="margin-top:8px"><button class="btn" data-act="ckphoto">Pick another</button><button class="btn" data-act="cknoph">Remove</button></div>'; }
function ckPost() {
  if (!CK || CK.busy) return;
  if (!CK.k) { toast('Pick what you did'); return; }
  var note = ($('ck-note').value || '').replace(/\s+/g, ' ').trim().slice(0, 140), id = uid(), k = CK.k, m = CK.m | 0, wk = wkOf(Date.now());
  function fin(pid) {
    var before = weekCount(me(), wk), g = goalFor(me(), wk), v = { a: me(), k: k, c: Date.now() };
    if (m) v.m = m; if (note) v.n = note; if (pid) v.p = pid;
    if (!rd('gw:' + wk + ':' + me())) putLocal('gw:' + wk + ':' + me(), { n: goalNow(me()) });
    put('ci:' + id, v, true); closeSheet(); render(); confetti();
    var hit = before + 1 === g, all = hit && PEOPLE.every(function (p) { return made(p, wk); });
    popOpen('<img class="dg" src="img/dog-' + (all ? 'champ' : hit ? 'champ' : 'jog') + '.webp" alt=""><h2>' + (all ? 'All four of you did it!' : hit ? 'You hit your week!' : 'Checked in!') + '</h2><p>' + (all ? 'Everybody made her goal. The streak lives. Biscuit is flexing.' : hit ? 'That’s ' + g + ' of ' + g + '. The crew will see it.' : (before + 1) + ' of ' + g + ' this week, and ' + milesOf({ c: Date.now() }) + ' more crew miles toward steak night.') + '</p><button class="btn pri big" data-act="popclose">' + (all ? 'Cheers 🍸' : 'Nice') + '</button>');
  }
  if (!CK.file) { fin(''); return; }
  CK.busy = true; $('ck-go').disabled = true; $('ck-go').textContent = 'Sending your photo…';
  photoUp(CK.file, function (pid, why) { if (CK) CK.busy = false; if (!pid) { toast(why || 'The photo didn’t go. Checking in without it'); } fin(pid || ''); });
}

/* ---------- photos (kept by the service like the holiday album; never in the repo) ---------- */
var PH = { urls: {}, wait: {} };
function dataBuf(d) { var b = atob(d.split(',')[1]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
function photoUp(file, cb) {
  var u = URL.createObjectURL(file), im = new Image();
  im.onerror = function () { URL.revokeObjectURL(u); cb('', 'That photo couldn’t be read'); };
  im.onload = function () {
    function at(max, q) { var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); }
    var full, thumb; try { var f = at(1400, .8); if (f.length * .75 > 860 * 1024) f = at(1100, .72); full = dataBuf(f); thumb = dataBuf(at(640, .72)); } catch (e) { URL.revokeObjectURL(u); cb('', ''); return; }
    URL.revokeObjectURL(u);
    var id = uid(), meta = new TextEncoder().encode(JSON.stringify({ code: S.cfg.code, id: id, by: me(), w: im.width, h: im.height })), head = new Uint8Array(8 + meta.length), dv = new DataView(head.buffer), done = false;
    dv.setUint32(0, meta.length); head.set(meta, 4); dv.setUint32(4 + meta.length, thumb.length);
    var to = setTimeout(function () { if (!done) { done = true; cb('', 'No signal for the photo. Checking in without it'); } }, 60000);
    fetch(SYNC_URL + '/album/add', { method: 'POST', body: new Blob([head, thumb, full]) }).then(function (r) { if (done) return; done = true; clearTimeout(to); if (r.status === 200) { PH.urls['t' + id] = URL.createObjectURL(new Blob([thumb], { type: 'image/jpeg' })); cb(id); } else cb('', ''); })['catch'](function () { if (!done) { done = true; clearTimeout(to); cb('', ''); } });
  };
  im.src = u;
}
function photoSrc(id, cb) {
  var key = 't' + id; if (PH.urls[key]) { cb(PH.urls[key]); return; }
  if (PH.wait[key]) { PH.wait[key].push(cb); return; }
  PH.wait[key] = [cb];
  function fin(u) { var w = PH.wait[key] || []; delete PH.wait[key]; if (u) PH.urls[key] = u; w.forEach(function (f) { f(u); }); }
  fetch(SYNC_URL + '/album/get', { method: 'POST', body: JSON.stringify({ code: S.cfg.code, id: id, k: 't' }) }).then(function (r) { return r.status === 200 ? r.arrayBuffer() : null; }).then(function (b) { fin(b && b.byteLength > 100 ? URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })) : ''); })['catch'](function () { fin(''); });
}
function photosFill(root) { Array.prototype.forEach.call(root.querySelectorAll('img[data-ph]'), function (im) { photoSrc(im.getAttribute('data-ph'), function (u) { if (u) im.src = u; else im.style.display = 'none'; }); }); }

/* ---------- the feed ---------- */
function rxOf(pid) { var o = {}; each('rx:' + pid + ':', function (who, v) { if (v && v.e >= 0 && v.e < RX.length) o[who] = v.e | 0; }); return o; }
function rxHtml(pid) {
  var o = rxOf(pid), mineE = o[me()], cnt = RX.map(function () { return 0; }), k;
  for (k in o) cnt[o[k]]++;
  return RX.map(function (e, i) { return '<button class="rx' + (mineE === i ? ' on' : '') + '" data-rx="' + esc(pid) + '" data-e="' + i + '" aria-pressed="' + (mineE === i) + '">' + e + (cnt[i] ? '<b>' + cnt[i] + '</b>' : '') + '</button>'; }).join('');
}
function renderFeed() {
  var L = checkins().slice(0, 40), cms = list('cm:'), h = '';
  if (!L.length) h = '<div class="card empty"><img src="img/dog-stretch.webp" alt=""><h2>Nothing yet</h2><p class="note">The first check-in shows up here for everyone to cheer on.</p><button class="btn rose" data-act="checkin" style="margin-top:12px">Be the first</button></div>';
  L.forEach(function (x) {
    var k = okAct(x.k), mine = x.a === me(), c = cms.filter(function (m) { return m.p === x.id; }).sort(function (a, b) { return a.c - b.c; });
    h += '<article class="card post" id="post-' + esc(x.id) + '"><div class="hd">' + av(x.a) + '<div class="grow"><b>' + esc(x.a) + '</b> <span class="note">' + esc(actName(k).toLowerCase()) + (x.m ? ' · ' + (x.m | 0) + ' min' : '') + '</span><div class="small">' + ago(x.c) + (waitingLong('ci:' + x.id) ? ' · not shared yet' : '') + '</div></div><img class="st" src="img/a-' + k + '.webp" alt="" width="58" height="58"></div>' +
      (x.n ? '<div class="bd"><p class="hw">' + esc(x.n) + '</p></div>' : '') + (x.p ? '<div class="bd"><img class="ph" data-ph="' + esc(x.p) + '" alt="' + esc(x.a) + '’s photo" style="border-radius:16px"></div>' : '') +
      '<div class="ft">' + rxHtml(x.id) + (mine && x.id.slice(0, 4) !== 'demo' ? '<button class="rx" data-delci="' + esc(x.id) + '" aria-label="Take this check-in down" style="margin-left:auto;color:var(--sub)">' + ico('trash') + '</button>' : '') + '</div>' +
      '<div class="cms">' + c.map(function (m) { return '<div class="cm">' + av(m.a, 1) + '<p><b>' + esc(m.a) + '</b>' + esc(m.t) + '</p></div>'; }).join('') +
      (mine ? '' : '<div class="kind">' + KIND.slice(0, 5).map(function (t, i) { return '<button class="chip sm" data-kind="' + esc(x.id) + '" data-i="' + i + '">' + esc(t) + '</button>'; }).join('') + '</div>') +
      '<div class="cmadd"><input class="field" maxlength="200" placeholder="' + (mine ? 'Add a note…' : 'Words of encouragement…') + '" data-cmin="' + esc(x.id) + '" autocomplete="off" aria-label="Write to ' + esc(x.a) + '"><button data-cmgo="' + esc(x.id) + '" aria-label="Send">' + ico('send') + '</button></div></div></article>';
  });
  html('p-feed', h);
}
function react(pid, e, btn) {
  if (!me()) return; var cur = rxOf(pid)[me()];
  put('rx:' + pid + ':' + me(), cur === e ? null : { e: e });
  if (cur !== e && btn) burst(btn, 6, [RX[e]]);
  render();
}
function say(pid, t) {
  t = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 200); if (!t) return;
  var to = '', x = rd('ci:' + pid); if (x) to = x.a;
  put('cm:' + uid(), { p: pid, a: me(), to: to, t: t, c: Date.now() }, true); render(); toast(to && to !== me() ? 'Sent to ' + to : 'Added');
}

/* ---------- the Self Care Board ---------- */
function renderCare() {
  var wk = wkOf(Date.now()), pts = carePts(wk), lead = leaders(pts), L = cares().slice(0, 60);
  var h = '<div class="card"><div class="row"><h2 class="grow">Self-care points</h2><span class="small">this week</span></div><div class="pts" style="margin-top:14px">' + PEOPLE.map(function (p) { return '<div class="pt' + (lead.indexOf(p) >= 0 ? ' lead' : '') + '"><b>' + pts[p] + '</b><span>' + esc(p) + '</span></div>'; }).join('') + '</div><p class="small" style="margin-top:10px">One point for every post. It can be anything you did for yourself today.</p></div>' +
    '<button class="btn pri big" data-act="care">' + ico('leaf') + 'I did something for me</button>' +
    '<div class="board"><img class="bunt" src="img/bunting.webp" alt="">' + (L.length ? '<div class="pins">' + L.map(function (x, i) {
      var hs = 0, mineH = false; each('rx:' + x.id + ':', function (who) { hs++; if (who === me()) mineH = true; });
      return '<button class="pin" style="--r:' + ((hash(x.id) % 9) - 4) * .7 + 'deg;animation-delay:' + Math.min(i, 8) * 45 + 'ms" data-pin="' + esc(x.id) + '"><img src="img/c-' + okCare(x.k) + '.webp" alt="" width="300" height="300"><span class="hw">' + esc(x.t) + '</span><span class="by">' + av(x.a, 1) + esc(x.a) + ' · ' + ago(x.c) + '<span class="hearts">' + (mineH ? '♥' : '♡') + (hs ? ' ' + hs : '') + '</span></span></button>';
    }).join('') + '</div>' : '<div class="card empty" style="margin:0 8px"><h3>The board is empty</h3><p class="note">Pin the first thing you did for yourself.</p></div>') + '</div>';
  html('p-care', h);
}
var CR = null;
function careOpen() {
  if (!inCrew(me())) { toast('You’re looking around as ' + me() + '. Only the crew posts'); return; }
  CR = { k: '' };
  openSheet('<h2>What did you do for you?</h2><p class="note">It doesn’t have to be a workout. One point for each post.</p><div class="tiles c5">' + CARE.map(function (a) { return '<button class="tile" data-cr="' + a[0] + '"><img src="img/c-' + a[0] + '.webp" alt="" width="300" height="300">' + a[1] + '</button>'; }).join('') + '</div><textarea class="field" id="cr-t" maxlength="120" placeholder="Tell the crew…"></textarea><button class="btn pri big" data-act="carepost">Pin it to the board</button>');
}
function carePost() {
  var t = ($('cr-t').value || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!CR || !CR.k) { toast('Pick a picture for it'); return; }
  if (!t) { for (var i = 0; i < CARE.length; i++) if (CARE[i][0] === CR.k) t = CARE[i][1]; }
  put('sc:' + uid(), { a: me(), k: CR.k, t: t, c: Date.now() }, true); CR = null; closeSheet(); set('careseen', Date.now() + 1000); showTab('care'); confetti(40); toast('Pinned. One self-care point for you');
}
function pinTap(id, btn) {
  var x = rd('sc:' + id); if (!x) return;
  if (x.a === me()) { if (id.slice(0, 4) === 'demo') return; var old = x; put('sc:' + id, null, true); render(); toastDo('Taken down', 'Undo', function () { put('sc:' + id, old, true); render(); }); return; }
  var mineH = !!rd('rx:' + id + ':' + me()); put('rx:' + id + ':' + me(), mineH ? null : { e: 3 }); if (!mineH) burst(btn, 7, ['♥', '💛']); render();
}

/* ---------- the journey ---------- */
function renderTrip() {
  var mi = miles(), end = STOPS[STOPS.length - 1][0], doneAll = mi >= end, who = {}, i;
  checkins().forEach(function (x) { who[x.a] = (who[x.a] || 0) + milesOf(x); });
  var h = '<div class="road"><img src="img/road.jpg" alt="" width="1344" height="752"><div class="cap"><b>' + mi + ' crew miles</b>The road to steak night, one check-in at a time</div></div>' +
    (doneAll ? '<div class="card gold" style="text-align:center"><img src="img/cheers2.webp" alt="" width="200" style="width:160px"><h2>You made it!</h2><p>All ' + end + ' crew miles. Pick a night and book the steakhouse for real. Espresso martinis on arrival.</p></div>' : '') +
    '<div class="card"><div class="trail">';
  for (i = 0; i < STOPS.length; i++) {
    var s = STOPS[i], nx = STOPS[i + 1], past = nx ? mi >= nx[0] : mi >= s[0], now = !past && mi >= s[0], f = now && nx ? Math.round((mi - s[0]) / (nx[0] - s[0]) * 100) : 0;
    h += '<div class="stop' + (past ? ' past' : now ? ' now' : '') + '" style="--f:' + f + '%"><img class="bdg" src="img/s-' + s[1] + '.webp" alt="" width="340" height="340">' + (now ? '<img class="here" src="img/dog-jog.webp" alt="Biscuit is here">' : '') + '<div class="grow"><h3><small>MILE ' + s[0] + '</small>' + esc(s[2]) + '</h3><p class="note">' + esc(s[3]) + (now && nx ? ' ' + (nx[0] - mi) + ' to go to ' + esc(nx[2]) + '.' : '') + '</p></div></div>';
  }
  h += '</div></div><div class="card"><h3>Who’s carried us</h3>' + PEOPLE.map(function (p) { var m = who[p] || 0; return '<div class="rcrow">' + av(p, 1) + '<b style="width:64px">' + esc(p) + '</b><div class="bar"><i style="width:' + (mi ? Math.round(m / mi * 100) : 0) + '%;background:' + COLORS[p] + '"></i></div><span class="small">' + m + ' mi</span></div>'; }).join('') + '<p class="small" style="margin-top:10px">Crew miles aren’t road miles: every check-in, whatever it is, adds ' + MILES_EACH + ', and double on a Tuesday.</p></div>';
  html('p-trip', h);
}

/* ---------- the crew page: my goal, free pass, alerts, the code ---------- */
function monthPassUsed() { var ym = dkey(Date.now()).slice(0, 6), used = false; each('fp:', function (rest) { var p = rest.split(':'); if (p[1] === me() && p[0].slice(0, 6) === ym) used = true; }); return used; }
function renderCrew() {
  var wk = wkOf(Date.now()), g = goalNow(me()), mine = inCrew(me()), L = checkins();
  var h = (mine ? '<div class="card"><h2>My weekly goal</h2><p class="note">Yours alone. Nobody is ranked against anybody.</p><div class="row" style="margin-top:12px"><div class="step"><button data-act="gminus" aria-label="One fewer">−</button><b>' + g + '</b><button data-act="gplus" aria-label="One more">+</button></div><span class="grow note">workouts a week</span></div>' +
      '<div class="setrow" style="margin-top:12px;border-top:1px solid var(--line)"><div class="grow"><b>Free pass</b><p class="small">One a month, for the week life wins. Keeps the crew’s streak alive.</p></div>' + (passed(me(), wk) ? '<span class="chip sm on">' + ico('check') + 'Used this week</span>' : monthPassUsed() ? '<span class="small">Used this month</span>' : '<button class="btn" data-act="pass">Use it</button>') + '</div></div>' : '') +
    '<div class="card"><h2>The crew</h2>' + PEOPLE.map(function (p) { var tot = L.filter(function (x) { return x.a === p; }).length; return '<button class="setrow" style="width:100%;text-align:left" data-mem="' + esc(p) + '">' + av(p) + '<div class="grow"><b>' + esc(p) + (p === me() ? ' (me)' : '') + '</b><p class="small">' + weekCount(p, wk, L) + ' of ' + goalFor(p, wk) + ' this week · ' + tot + ' check-ins in all</p></div>' + ico('paw') + '</button>'; }).join('') + '</div>' +
    '<div class="card" id="pushbox"></div>' +
    (TESTERS.indexOf(me()) >= 0 ? '<div class="card"><div class="setrow"><div class="grow"><b>Sample week</b><p class="small">Fill the app with a made-up crew on this phone only.</p></div><button class="chip sm' + (get('demo', 1) ? ' on' : '') + '" data-act="demo">' + (get('demo', 1) ? 'On' : 'Off') + '</button></div></div>' : '') +
    '<div class="card"><p class="note">' + ico('lock') + ' Only phones with the crew’s code can see any of this. You’re in as <b>' + esc(me()) + '</b>.</p><div class="btns" style="margin-top:12px"><button class="btn" data-act="update">' + ico('refresh') + 'Check for the latest version</button><button class="btn ghost" data-act="leave">Sign out of this phone</button></div><p class="small" style="margin-top:10px">Version ' + BUILD.slice(4) + '</p></div>';
  html('p-crew', h); puRender();
}
function memSheet(p) {
  if (p === me() || !inCrew(p)) { if (TAB !== 'crew') showTab('crew'); return; }
  var wk = wkOf(Date.now()), n = weekCount(p, wk), g = goalFor(p, wk);
  openSheet('<div class="row">' + av(p) + '<div class="grow"><h2>' + esc(p) + '</h2><p class="note">' + n + ' of ' + g + ' this week' + (passed(p, wk) ? ' · free pass' : '') + '</p></div></div><h3>Send a nudge</h3><p class="note">Funny, never mean. She gets it on her phone if her alerts are on, and in the app either way.</p><div class="chips">' + NUDGES.map(function (t, i) { return '<button class="chip sm" style="white-space:normal;text-align:left;padding:8px 14px" data-nudge="' + esc(p) + '" data-i="' + i + '">' + esc(t) + '</button>'; }).join('') + '</div>');
}
function nudge(p, i) {
  if (!inCrew(me())) { toast('Only the crew sends nudges'); return; }
  var last = get('ngat', {}); if (Date.now() - (last[p] || 0) < 3600000) { closeSheet(); toast('You nudged ' + p + ' a little while ago. Give her an hour'); return; }
  last[p] = Date.now(); set('ngat', last);
  put('ng:' + uid(), { a: me(), to: p, m: i, c: Date.now() }, true); closeSheet(); toast('Nudge sent to ' + p + ' 🐾');
}
function nudgeCheck() {
  if (!inCrew(me()) || overlayUp()) return;
  var seen = get('ngseen', 0), L = list('ng:').filter(function (x) { return x.to === me() && x.c > seen && Date.now() - x.c < 3 * 86400000; });
  if (!L.length) return;
  set('ngseen', L[0].c);
  popOpen('<img class="dg" src="img/dog-stretch.webp" alt=""><h2>A nudge from ' + esc(L[0].a) + '</h2><p class="bis-say" style="margin-top:12px">' + esc(NUDGES[(L[0].m | 0) % NUDGES.length]) + '</p><div class="btns" style="justify-content:center"><button class="btn rose" data-act="popcheckin">Check in</button><button class="btn" data-act="popclose">Later</button></div>');
}

/* ---------- the Sunday recap ---------- */
function recapOpen(wk) {
  wk = wk || (new Date().getDay() === 0 ? wkOf(Date.now()) : wkAdd(wkOf(Date.now()), -1));
  var L = checkins(), pts = carePts(wk), lead = leaders(pts), tot = 0, hit = 0, did = [];
  each('mc:' + wk + ':', function (who) { if (inCrew(who)) did.push(who); });
  var rows = PEOPLE.map(function (p) { var n = weekCount(p, wk, L), g = goalFor(p, wk), ok = n >= g || passed(p, wk); tot += n; if (ok) hit++; return '<div class="rcrow">' + av(p, 1) + '<b style="width:62px">' + esc(p) + '</b><div class="bar"><i style="width:' + Math.min(100, Math.round(n / g * 100)) + '%"></i></div><span class="small" style="width:74px;text-align:right">' + n + ' of ' + g + (ok ? ' ✓' : '') + '</span></div>'; }).join('');
  openSheet('<div class="recap"><p class="small" style="font-weight:700;letter-spacing:.08em;text-transform:uppercase">The recap · ' + wkLabel(wk) + '</p><img src="img/dog-' + (hit === PEOPLE.length ? 'champ' : hit >= 2 ? 'jog' : 'stretch') + '.webp" alt="" style="width:150px;margin-top:6px"><div class="big">' + tot + '</div><p class="note">workouts between the four of you, between Monday and Sunday</p></div>' +
    '<div class="card">' + rows + '<p class="small" style="margin-top:8px">' + (hit === PEOPLE.length ? 'Everybody hit her own goal. That’s a streak week.' : hit + ' of ' + PEOPLE.length + ' hit her own goal. New week, clean slate.') + '</p></div>' +
    '<div class="card gold" style="text-align:center"><p class="small" style="font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7A5A0C">Self-care ' + (lead.length > 1 ? 'queens' : 'queen') + ' of the week</p>' + (lead.length ? '<h2 style="margin-top:4px">👑 ' + esc(lead.join(' & ')) + '</h2><p>' + pts[lead[0]] + (pts[lead[0]] === 1 ? ' point' : ' points') + ' for looking after herself.</p>' : '<h2 style="margin-top:4px">Up for grabs</h2><p>Nobody posted on the Self Care Board this week.</p>') + '<div class="pts" style="margin-top:12px">' + PEOPLE.map(function (p) { return '<div class="pt"><b>' + pts[p] + '</b><span>' + esc(p) + '</span></div>'; }).join('') + '</div></div>' +
    (did.length ? '<p class="note" style="text-align:center">Mystery challenge (' + esc(challenge(wk)[0]) + '): ' + esc(did.join(', ')) + ' did it.</p>' : '') +
    '<button class="btn" data-recap="' + wkAdd(wk, -1) + '">The week before</button>');
  if (hit === PEOPLE.length) confetti();
}

/* ---------- sparkle: confetti and little bursts (one see-through canvas over everything) ---------- */
var FX = { p: [], on: false };
function fxLoop() {
  var c = $('fx'), g = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  FX.p = FX.p.filter(function (q) { return q.life > 0 && q.y < H + 40; });
  FX.p.forEach(function (q) {
    q.vy += q.g; q.x += q.vx; q.y += q.vy; q.r += q.vr; q.life--; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.globalAlpha = Math.min(1, q.life / 20);
    if (q.t) { g.font = q.s + 'px serif'; g.textAlign = 'center'; g.fillText(q.t, 0, 0); } else { g.fillStyle = q.c; g.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2); }
    g.restore();
  });
  if (FX.p.length) requestAnimationFrame(fxLoop); else { FX.on = false; g.clearRect(0, 0, W, H); }
}
function fxGo() { if (!FX.on) { FX.on = true; requestAnimationFrame(fxLoop); } }
function confetti(n) {
  var cols = ['#C4664F', '#D4A537', '#8FA98B', '#F3CFC6', '#2F4A3C', '#F4E3B1'], i;
  for (i = 0; i < (n || 90); i++) FX.p.push({ x: innerWidth * Math.random(), y: -20 - Math.random() * 120, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 3, g: .06, r: Math.random() * 6, vr: (Math.random() - .5) * .3, s: 7 + Math.random() * 7, c: cols[i % cols.length], life: 170 + Math.random() * 60 });
  fxGo();
}
function burst(el, n, chars) {
  var r = el.getBoundingClientRect(), i;
  for (i = 0; i < n; i++) FX.p.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, vx: (Math.random() - .5) * 6, vy: -2 - Math.random() * 4.500, g: .16, r: 0, vr: (Math.random() - .5) * .1, s: 16 + Math.random() * 10, t: chars[i % chars.length], life: 46 + Math.random() * 20 });
  fxGo();
}

/* ---------- the welcome: nothing is shown without the crew's code ---------- */
var WEL = { step: '', who: '', busy: false };
function welDraw() {
  var w = $('welc'), h = '<div class="art"><img class="sc" src="img/hero.jpg" alt=""><img class="tt" src="img/title2.webp" alt="Tuesday Crew"><img class="dg" src="img/dog-jog.webp" alt=""></div><div class="in">';
  if (WEL.step === 'add') h += '<h2>First, put it on your phone</h2><p class="note">It works best as its own app, and that’s the only way your phone will let it send you alerts.</p><ol class="steps"><li>In Safari, tap the <b>three lines</b> in the bar at the bottom, then <b>Share</b>.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Now find the new <b>Tuesday Crew</b> app on your phone and tap it.</li></ol><button class="btn ghost" data-wel="skip">Keep going here instead</button>';
  else if (WEL.step === 'who') h += '<h2>Who’s this?</h2><p class="note">Sweat now, sip later. Pick your name.</p><div class="chips">' + PEOPLE.concat(TESTERS).map(function (p) { return '<button class="chip' + (WEL.who === p ? ' on' : '') + '" data-welwho="' + esc(p) + '">' + av(p, 1) + esc(p) + '</button>'; }).join('') + '</div><button class="btn pri big" data-wel="next"' + (WEL.who ? '' : ' disabled') + '>Next</button>';
  else h += '<h2>Hi ' + esc(WEL.who) + '. What’s the crew’s code?</h2><p class="note">It came in a text. Capitals, spaces and dashes don’t matter.</p><input class="field" id="wel-code" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="The crew’s code" aria-label="The crew’s code"><button class="btn pri big" data-wel="go"' + (WEL.busy ? ' disabled' : '') + '>' + (WEL.busy ? 'One moment…' : 'Let me in') + '</button><button class="btn ghost" data-wel="back">Not ' + esc(WEL.who) + '?</button>';
  w.innerHTML = h + '</div>'; w.className = 'welc on'; lockPage(true);
}
function welStart() { WEL.step = isIOS() && !standalone() ? 'add' : 'who'; welDraw(); }
function welAct(a) {
  if (a === 'skip' || a === 'back') { WEL.step = 'who'; welDraw(); }
  else if (a === 'next') { if (WEL.who) { WEL.step = 'code'; welDraw(); setTimeout(function () { var i = $('wel-code'); if (i) i.focus(); }, 60); } }
  else if (a === 'go') {
    var code = ($('wel-code').value || '').trim(); if (code.replace(/[^a-z0-9]/gi, '').length < 4) { toast('Type the crew’s code'); return; }
    if (WEL.busy) return; WEL.busy = true; welDraw(); $('wel-code').value = code;
    connectAs(code, WEL.who, function (err) {
      WEL.busy = false;
      if (err) { welDraw(); $('wel-code').value = code; toast(err === 'code' ? 'That code didn’t match' : 'Couldn’t connect. Check the signal and try again'); return; }
      $('welc').className = 'welc'; $('welc').innerHTML = ''; lockPage(false); showTab('home'); confetti(60); toast('You’re in, ' + WEL.who + '!'); goalSeed(); puWarm();
    });
  }
}

/* ---------- taps ---------- */
document.addEventListener('click', function (e) {
  var t = e.target, b = t.closest ? t.closest('button,[data-act]') : null, a;
  if (!b) { if (t === $('sheet')) closeSheet(); else if (t === $('pop')) popClose(); return; }
  if ((a = b.getAttribute('data-tab'))) { showTab(a); return; }
  if ((a = b.getAttribute('data-wel'))) { welAct(a); return; }
  if ((a = b.getAttribute('data-welwho'))) { WEL.who = a; welDraw(); return; }
  if ((a = b.getAttribute('data-ck'))) { ckPick(a); return; }
  if ((a = b.getAttribute('data-ckm'))) { ckMin(+a); return; }
  if ((a = b.getAttribute('data-cr'))) { if (CR) { CR.k = a; Array.prototype.forEach.call(document.querySelectorAll('[data-cr]'), function (x) { x.classList.toggle('on', x === b); }); } return; }
  if ((a = b.getAttribute('data-rx'))) { react(a, +b.getAttribute('data-e'), b); return; }
  if ((a = b.getAttribute('data-kind'))) { say(a, KIND[+b.getAttribute('data-i')]); return; }
  if ((a = b.getAttribute('data-cmgo'))) { var inp = document.querySelector('[data-cmin="' + a + '"]'); if (inp && inp.value.trim()) { var v = inp.value; inp.value = ''; inp.blur(); say(a, v); } return; }
  if ((a = b.getAttribute('data-delci'))) { var old = rd('ci:' + a); if (old) { put('ci:' + a, null, true); render(); toastDo('Check-in taken down', 'Undo', function () { put('ci:' + a, old, true); render(); }); } return; }
  if ((a = b.getAttribute('data-pin'))) { pinTap(a, b); return; }
  if ((a = b.getAttribute('data-mem'))) { memSheet(a); return; }
  if ((a = b.getAttribute('data-nudge'))) { nudge(a, +b.getAttribute('data-i')); return; }
  if ((a = b.getAttribute('data-recap'))) { recapOpen(a); return; }
  if ((a = b.getAttribute('data-puk'))) { puKind(a); return; }
  switch (b.getAttribute('data-act')) {
    case 'close': closeSheet(); break;
    case 'popclose': popClose(); break;
    case 'popcheckin': popClose(); ckOpen(); break;
    case 'me': showTab('crew'); break;
    case 'checkin': ckOpen(); break;
    case 'ckphoto': $('file').value = ''; $('file').click(); break;
    case 'cknoph': if (CK) { CK.file = null; $('ck-ph').innerHTML = '<button class="btn" data-act="ckphoto">' + ico('camera') + 'Add a sweaty selfie</button>'; } break;
    case 'ckpost': ckPost(); break;
    case 'care': careOpen(); break;
    case 'bkdone': put('bk:res', { a: me(), c: Date.now() }, true); confetti(); toast('Finally! Biscuit is so proud'); render(); break;
    case 'carepost': carePost(); break;
    case 'bark': bark(); break;
    case 'recap': recapOpen(); break;
    case 'mcdone': var k = 'mc:' + wkOf(Date.now()) + ':' + me(), had = !!val(k); put(k, had ? null : { c: Date.now() }, true); if (!had) { confetti(50); toast('Challenge done. Biscuit is impressed'); } render(); break;
    case 'gminus': case 'gplus': var g = Math.max(1, Math.min(7, goalNow(me()) + (b.getAttribute('data-act') === 'gplus' ? 1 : -1))); put('g:' + me(), { n: g }); put('gw:' + wkOf(Date.now()) + ':' + me(), { n: g }); render(); break;
    case 'pass': if (!monthPassUsed()) { put('fp:' + wkOf(Date.now()) + ':' + me(), { c: Date.now() }, true); render(); toast('Free pass used. Rest up, the streak is safe'); } break;
    case 'demo': set('demo', get('demo', 1) ? 0 : 1); DEMO = null; render(); break;
    case 'update': checkUpdate(true); break;
    case 'leave': if (welAct.arm) { disconnect(); } else { welAct.arm = 1; setTimeout(function () { welAct.arm = 0; }, 5000); toast('Tap Sign out again to take the crew’s things off this phone'); } break;
    case 'puon': puTurnOn(); break;
    case 'puoff': puOff(); break;
    case 'putest': puTest(); break;
  }
});
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.getAttribute && e.target.getAttribute('data-cmin')) { var id = e.target.getAttribute('data-cmin'), v = e.target.value; if (v.trim()) { e.target.value = ''; e.target.blur(); say(id, v); } } if (e.key === 'Enter' && e.target && e.target.id === 'wel-code') welAct('go'); if (e.key === 'Escape') { if ($('pop').className.indexOf('on') > 0) popClose(); else if (sheetOpen()) closeSheet(); } });
$('file').addEventListener('change', function () { if (this.files && this.files[0]) ckFile(this.files[0]); });

/* ---------- pictures that fail are asked for again; the offline copy waits its turn (holiday app, v20) ---------- */
var T0 = Date.now(), SWR = null;
function picOurs(img) { var s = img && img.tagName === 'IMG' ? img.getAttribute('src') || '' : ''; return /^(img|fonts)\//.test(s) ? s : ''; }
function picAgain(img) {
  var s = picOurs(img); if (!s) return;
  var n = (+img.getAttribute('data-try') || 0) + 1, base = s.replace(/\?.*$/, '');
  img.classList.add('picbad'); if (n > 4) return;
  img.setAttribute('data-try', n);
  setTimeout(function () { img.src = base + '?r=' + n + (Date.now() % 46656).toString(36); }, n === 1 ? 250 : n * 1200);
}
document.addEventListener('error', function (e) { picAgain(e.target); }, true);
document.addEventListener('load', function (e) { var img = e.target; if (!img || img.tagName !== 'IMG' || !picOurs(img)) return; if (!img.naturalWidth) { picAgain(img); return; } img.classList.remove('picbad'); }, true);
function picRetryAll() { Array.prototype.forEach.call(document.querySelectorAll('img.picbad'), function (img) { img.removeAttribute('data-try'); picAgain(img); }); }
Array.prototype.forEach.call(document.images, function (i) { if (i.getAttribute('src') && i.complete && !i.naturalWidth) picAgain(i); });
function picsPending() { return Array.prototype.some.call(document.images, function (i) { return i.getAttribute('src') && !i.complete; }); }
function swSay(w, t) { try { if (w) w.postMessage({ t: t }); } catch (e) {} }
function swTick() {
  if (!SWR || document.hidden) return;
  var age = Date.now() - T0;
  if (SWR.waiting && (age > 45000 || (age > 6000 && !picsPending() && !sheetOpen()))) swSay(SWR.waiting, 'go');
  if (!SWR.waiting && !swTick.warm && age > 9000 && navigator.serviceWorker.controller && !picsPending()) { swTick.warm = 1; swSay(navigator.serviceWorker.controller, 'warm'); }
  if (!SWR.waiting && !swTick.tidy && age > 30000 && navigator.serviceWorker.controller) { swTick.tidy = 1; swSay(navigator.serviceWorker.controller, 'tidy'); }
}
if ('serviceWorker' in navigator) window.addEventListener('load', function () { try { navigator.serviceWorker.register('sw.js').then(function (reg) { SWR = reg; setInterval(swTick, 2500); })['catch'](function () {}); navigator.serviceWorker.addEventListener('controllerchange', function () { swTick.warm = 0; swTick.tidy = 0; }); } catch (e) {} });
var lastCheck = 0;
function checkUpdate(manual) {
  if (!manual && (Date.now() - lastCheck < 30000 || overlayUp() || typing())) return;
  lastCheck = Date.now(); if (manual) toast('Checking…');
  fetch('sw.js?b=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    var m = /var VERSION = '(cc-v\d+)'/.exec(t);
    if (m && +m[1].slice(4) > +BUILD.slice(4) && (manual || !overlayUp())) { if (manual) toast('Updating…'); location.reload(); return; }
    if (manual) toast(m ? 'You have the newest version' : 'Couldn’t check. Try again with a signal');
  })['catch'](function () { if (manual) toast('Couldn’t check. Try again with a signal'); });
}

/* ---------- start ---------- */
window.addEventListener('online', function () { picRetryAll(); if (connected()) syncNow(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden) { checkUpdate(); picRetryAll(); if (connected()) syncNow(); } });
setInterval(function () { if (connected() && !document.hidden) syncNow(); }, 20000);
setInterval(function () { checkUpdate(); }, 5 * 60000);
(function () {
  renderWho();
  if (!connected()) { welStart(); return; }
  var m = /#([a-z]+)/.exec(location.hash || '');
  showTab(m && TITLES.hasOwnProperty(m[1]) ? m[1] : TAB === 'crew' ? 'home' : TAB);
  if (m && m[1] === 'recap') recapOpen();
  syncNow(function () { goalSeed(); nudgeCheck(); }); puWarm(); puRefresh();
})();
