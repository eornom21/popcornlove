/* ====================================================================
   One Holiday's questions and first draft: a family's Christmas gathering
   as a kind of trip (kind: 'gather'). hSteps() is the questions (start.html
   shows them one at a time); buildGather(answers) makes the whole trip file
   on the phone, the way builder.js does for a trip. Nothing is made up about
   anyone: every time, dish and tradition is the host's to change.

     answers: {people, home, start, end, arrive, dest (whose house), town, dest2, trad: [keys of TRAD],
               meals: [keys of MEALS], share: 'bring' | 'host', dishes: "one a line", musts: "one a line", music, name, tagline}
   Also runs under Node (tests).
   ==================================================================== */
/* when: eve = Christmas Eve, day = Christmas Day, first = the first day, any = spread out. k = only with kids, h = only when someone can't come */
var TRAD = {
  tree:     { lbl: '🎄 Decorate the tree', when: 'first', at: '3:00 PM', ic: '🎄', tt: 'Decorate the tree', sb: 'Everyone hangs one they love. Tallest person does the top.', e: 'We decorate the tree! Pick a pretty one to hang.', b: 'Tree time. Find the oldest ornament in the box.' },
  cookies:  { lbl: '🍪 Bake cookies', when: 'eve', at: '2:30 PM', ic: '🍪', tt: 'Bake cookies', sb: 'Rolling pins out. Broken ones do not count against you.', e: 'We bake cookies! You can use the sprinkles.', b: 'Cookies. Save the best one for Santa.' },
  ginger:   { lbl: '🏠 Gingerbread houses', when: 'any', at: '2:00 PM', ic: '🏠', tt: 'Gingerbread houses', sb: 'Teams of two. Judging is not fair and never has been.', e: 'We build a candy house!', b: 'Gingerbread houses. Plan the roof first.' },
  church:   { lbl: '⛪ Christmas Eve service', when: 'eve', at: '4:30 PM', ic: '⛪', tt: 'Christmas Eve service', sb: 'Check the time and leave early. Parking fills up.', e: 'We go to church. Listen for the songs.', b: 'Church. Sing the ones you know.' },
  lights:   { lbl: '✨ Drive to see lights', when: 'eve', at: '7:15 PM', ic: '✨', tt: 'Drive around to see the lights', sb: 'Cocoa in the cup holders. Everyone votes for the best house.', e: 'We go see all the lights! Wow!', b: 'Lights tour. Vote for the best house.' },
  pjs:      { lbl: '🧦 Matching pajamas', when: 'eve', at: '8:00 PM', ic: '🧦', tt: 'Matching pajamas, and the picture', sb: 'Nobody gets out of it.', e: 'Put on your Christmas jammies!', b: 'Pajama photo. Best silly face wins.' },
  movie:    { lbl: '🎬 A Christmas movie', when: 'eve', at: '8:15 PM', ic: '🎬', tt: 'A Christmas movie', sb: 'Vote before dinner. No changing it after.', e: 'Movie time! Get your blanket.', b: 'Christmas movie. Claim your spot on the couch.' },
  story:    { lbl: '📖 A story out loud', when: 'eve', at: '8:30 PM', ic: '📖', tt: 'The story, out loud', sb: 'Same one as every year. The youngest reader picks a page.', e: 'Story time. Snuggle up!', b: 'Story time. You read a page.' },
  santa:    { lbl: '🥛 Cookies for Santa', when: 'eve', at: '8:45 PM', ic: '🥛', tt: 'Cookies out for Santa', sb: 'And a carrot. Then straight to bed.', k: 1, e: 'Leave cookies for Santa. Then go to sleep!', b: 'Cookies and a carrot out. Then bed, really.' },
  swap:     { lbl: '🎁 A gift swap', when: 'eve', at: '7:00 PM', ic: '🎁', tt: 'The gift swap', sb: 'Draw numbers. Three steals and it is frozen.', e: 'We trade presents! What will you get?', b: 'Gift swap. Steal wisely.' },
  carols:   { lbl: '🎶 Sing carols', when: 'eve', at: '6:45 PM', ic: '🎶', tt: 'Carols', sb: 'Loud counts more than good.', e: 'We sing! Do you know Jingle Bells?', b: 'Carols. Pick the first one.' },
  stock:    { lbl: '🧦 Stockings first', when: 'day', at: '8:00 AM', ic: '🧦', tt: 'Stockings', sb: 'Before coffee, if the kids get their way.', e: 'Look in your stocking!', b: 'Stockings. Check the very bottom.' },
  gifts:    { lbl: '🎁 Open presents', when: 'day', at: '9:00 AM', ic: '🎁', tt: 'Presents', sb: 'One at a time, youngest first, so everyone sees.', star: 1, e: 'Time for presents! Say thank you.', b: 'Presents. Take turns, and save the good boxes.' },
  photo:    { lbl: '📸 The family picture', when: 'day', at: '1:00 PM', ic: '📸', tt: 'The family picture', sb: 'Before anyone spills. Set the timer and run.', star: 1, e: 'Smile for the picture!', b: 'Family picture. Everyone says the same silly word.' },
  call:     { lbl: '📞 Call who can’t come', when: 'day', at: '1:30 PM', ic: '📞', tt: 'Call everyone who couldn’t come', sb: 'Pass the phone around. Yes, everybody.', h: 1, e: 'We call our family far away. Say hi!', b: 'Phone call time. Tell them your favorite present.' },
  walk:     { lbl: '🚶 A walk after dinner', when: 'day', at: '5:00 PM', ic: '🚶', tt: 'The walk after dinner', sb: 'Around the block counts.', e: 'We go for a walk. Jump in the puddles!', b: 'A walk. Count the snowmen.' },
  games:    { lbl: '🎲 Games', when: 'any', at: '5:30 PM', ic: '🎲', tt: 'Game time', sb: 'The party games are on the Games tab.', e: 'Game time! You pick first.', b: 'Games. Charades is in the app.' },
  puzzle:   { lbl: '🧩 The big puzzle', when: 'first', at: '3:30 PM', ic: '🧩', tt: 'Start the puzzle', sb: 'Edges first. Nobody hides the last piece.', e: 'Help with the puzzle!', b: 'The big puzzle. Find the corners.' },
  snow:     { lbl: '⛄ Play outside', when: 'any', at: '11:00 AM', ic: '⛄', tt: 'Everybody outside', sb: 'Snow if there is any. Football if there is not.', e: 'Go outside and play!', b: 'Outside. Bundle up.' },
  give:     { lbl: '💝 Give something back', when: 'first', at: '11:00 AM', ic: '💝', tt: 'Give something back', sb: 'Drop off cookies for a neighbor, or a bag at the food bank.', e: 'We give a present to someone else.', b: 'Pick something good to give away.' }
};
var MEALS = { evedin: ['🍲 Christmas Eve dinner', 'eve', '5:45 PM', 'Christmas Eve dinner'], brk: ['🥞 Christmas breakfast', 'day', '10:00 AM', 'Christmas breakfast'], lunch: ['🥪 Something at noon', 'day', '12:00 PM', 'Lunch'], din: ['🍗 Christmas dinner', 'day', '3:00 PM', 'Christmas dinner'] };
var DISHES = ['The main dish', 'Potatoes', 'A green vegetable', 'Salad', 'Rolls and butter', 'Pie', 'Cookies', 'Something for breakfast', 'Drinks', 'Ice', 'Cheese and crackers'];
var HPACK = {
  hunt: [['The ugliest sweater in the house', 2], ['Somebody asleep in a chair', 2], ['The best-wrapped present', 1], ['The worst-wrapped present', 1], ['The oldest and the youngest, together', 3], ['A pet in a bow or a hat', 2], ['An ornament older than {kid}', 2], ['{adult} sneaking a cookie', 2], ['A house that went all out on lights', 2], ['Someone with wrapping paper stuck to them', 1], ['The messiest spot in the kitchen', 1], ['Everyone in one photo, all looking', 3], ['{host} sitting down for once', 3], ['Two people wearing the same color', 1]],
  treats: ['Sugar cookies', 'Fudge', 'Pie', 'Hot chocolate', 'Peppermint bark', 'Gingerbread', 'Eggnog'],
  bingo: ['Somebody cries happy tears', 'Batteries not included', 'The tape runs out', 'A present with the wrong name on it', '{adult} says “you shouldn’t have”', 'Someone saves the wrapping paper', 'A timer goes off and nobody knows why', 'Second dessert', 'The dog gets into something', 'Scissors go missing', 'Somebody falls asleep sitting up', 'A really old story gets told again', 'Matching gifts by accident', 'Someone asks for the wifi password', '{kid} asks “can we open one now?”', 'A dish gets dropped', 'The same song plays twice', 'Someone guesses a gift before opening it', '“Who made this? It’s so good”', 'An ornament breaks', 'We run out of chairs', 'Group photo attempt number five', 'Somebody wears a bow on their head', 'Leftovers before bedtime', 'A card with money in it', 'Someone burns the rolls', '{host} finally sits down', 'Somebody sings', 'A phone at the table', 'A toast'],
  jokes: [['What do you call an elf who sings?', 'A wrapper.'], ['Why was the snowman digging through the carrots?', 'He was picking his nose.'], ['What do reindeer hang on their Christmas trees?', 'Horn-aments.'], ['How does a snowman get around?', 'He rides an icicle.'], ['What falls at the North Pole and never gets hurt?', 'Snow.'], ['Where does a snowman keep his money?', 'In a snow bank.'], ['What did one snowman say to the other?', '“Do you smell carrots?”'], ['Why did the gingerbread man go to the doctor?', 'He was feeling crumby.'], ['What kind of photos do elves take?', 'Elfies.'], ['What do you call an old snowman?', 'Water.'], ['What does a gingerbread man put on his bed?', 'Cookie sheets.'], ['What do elves learn in school?', 'The elf-abet.'], ['Why does Santa have three gardens?', 'So he can ho, ho, ho.'], ['How do sheep say Merry Christmas?', 'Fleece Navidad.'], ['What is a Christmas tree’s favorite candy?', 'Orna-mints.']]
};

function buildGather(a) {
  a = a || {};
  var WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function clean(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 80); }
  function dOf(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function lines(s, n) { return String(s || '').split(/\n|;/).map(function (x) { return clean(x, 90); }).filter(Boolean).slice(0, n || 12); }
  function hm(m) { m = Math.max(0, Math.min(1425, m)); var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + ('0' + mm).slice(-2) + ' ' + ap; }
  function tm(t) { t = String(t || '').toLowerCase(); if (/\bnoon\b/.test(t)) return 720; var m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m?\b/.exec(t) || /(\d{1,2}):(\d{2})()/.exec(t); if (!m) return -1; var h = +m[1], mm = +(m[2] || 0); if (m[3] === 'p' && h < 12) h += 12; else if (m[3] === 'a' && h === 12) h = 0; else if (!m[3] && h >= 1 && h <= 6) h += 12; return h > 23 || mm > 59 ? -1 : h * 60 + mm; }
  function real(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && ymd(dOf(s)) === s; }

  /* ---- the days ---- */
  var td = new Date(), y = td.getFullYear() + (td.getMonth() === 11 && td.getDate() > 26 ? 1 : 0);
  var s0 = real(a.start) ? a.start : y + '-12-24', e0 = real(a.end) && a.end >= s0 ? a.end : real(a.start) ? a.start : y + '-12-25', dates = [], d = dOf(s0), g = 0;
  while (ymd(d) <= e0 && g++ < 14) { dates.push(ymd(d)); d.setDate(d.getDate() + 1); }
  e0 = dates[dates.length - 1];
  var N = dates.length, eveI = -1, dayI = -1;
  dates.forEach(function (x, i) { if (x.slice(5) === '12-24') eveI = i; if (x.slice(5) === '12-25') dayI = i; });
  var realEve = eveI >= 0, realDay = dayI >= 0;
  if (eveI < 0) eveI = dayI > 0 ? dayI - 1 : 0; if (dayI < 0) dayI = eveI < N - 1 && realEve ? eveI + 1 : N - 1;

  /* ---- people ---- */
  var seen = {}, people = [];
  (a.people || []).forEach(function (p) { var n = clean(p && p.n, 24), base = n, i = 2; if (!n) return; while (seen[n.toLowerCase()]) n = base + ' ' + i++; seen[n.toLowerCase()] = 1; var r = p.r === 'lead' || p.r === 'kid' ? p.r : 'crew', o = { n: n, r: r }; if (r === 'kid') o.lvl = p.lvl === 'big' ? 'big' : 'early'; if (clean(p.about, 200)) o.about = clean(p.about, 200); people.push(o); });
  if (!people.length) people.push({ n: 'Me', r: 'lead' });
  if (!people.some(function (p) { return p.r === 'lead'; })) { var f = people.filter(function (p) { return p.r !== 'kid'; })[0] || people[0]; f.r = 'lead'; delete f.lvl; }
  (a.home || []).forEach(function (p) { var n = clean(p && p.n, 24); if (!n || seen[n.toLowerCase()]) return; seen[n.toLowerCase()] = 1; people.push({ n: n, r: 'home' }); });
  people = people.slice(0, 40);
  var hosts = people.filter(function (p) { return p.r === 'lead'; }), host = hosts[0], adults = people.filter(function (p) { return p.r === 'lead' || p.r === 'crew'; }), kidsL = people.filter(function (p) { return p.r === 'kid'; }), far = people.filter(function (p) { return p.r === 'home'; }), pick = 0;
  function fill(t) { return String(t).replace(/\{adult\}/g, function () { var o = adults.filter(function (p) { return p !== host; }); o = o.length ? o : adults; return o[pick++ % o.length].n; }).replace(/\{kid\}/g, function () { return kidsL.length ? kidsL[pick++ % kidsL.length].n : 'Somebody'; }).replace(/\{host\}/g, host.n); }

  /* ---- the plan ---- */
  var sid = 0, days = dates.map(function (x, i) {
    var xm = x.slice(5), t = xm === '12-24' ? 'Christmas Eve' : xm === '12-25' ? 'Christmas Day' : xm === '12-23' ? 'Christmas Eve Eve' : xm === '12-26' ? 'The Day After' : i === 0 && N > 1 ? 'Everyone Arrives' : N === 1 ? 'The Big Day' : i === N - 1 ? 'Hugs and Leftovers' : 'All Together';
    return { d: x, t: t, sub: xm === '12-25' ? 'Merry Christmas' : i === 0 ? 'Come hungry' : '', art: xm === '12-25' ? 'gift' : i === 0 ? 'home' : 'light', items: [] };
  });
  function stop(o) { o.id = 's' + (++sid); return o; }
  function put(i, o) {           /* two things never start on top of each other: the later one slides half an hour at a time */
    var m = tm(o.at), n = 0; while (n++ < 12 && days[i].items.some(function (x) { return Math.abs(tm(x.at) - m) < 25; }) && m < 1290) m += 30;
    o.at = hm(m); days[i].items.push(stop(o));
  }
  var where = clean(a.dest, 50) || host.n + '’s house', town = clean(a.town, 60), arr = tm(a.arrive) >= 0 ? tm(a.arrive) : 840;
  days[0].items.push(stop({ at: hm(arr), ic: '🏠', tt: 'Everyone comes to ' + where, sb: 'Doors open. Shoes off, coats on the bed. Tap your name in the app for the address.', home: 1, kid: kidsL.length ? { e: 'We are here! Give everyone a hug.', b: 'We made it. Go find your cousins.' } : undefined }));
  /* what the host typed, at the time they said, comes before anything we suggest */
  var eat = [], share = a.share === 'host' ? 'host' : 'bring';
  lines(a.musts, 14).forEach(function (m) {
    var at = tm(m.replace(/\bdec(ember)?\.?\s*\d{1,2}\b|\b12\/\d{1,2}\b/ig, ' ')), i = -1, x, t = m;
    if ((x = /\b(christmas eve|on the eve)\b/i.exec(m))) i = eveI; else if ((x = /\b(christmas day|christmas morning)\b/i.exec(m))) i = dayI; else if ((x = /\b(?:dec(?:ember)?\.?\s*|12\/)(\d{1,2})\b/i.exec(m))) dates.forEach(function (q, j) { if (+q.slice(8) === +x[1]) i = j; });
    else WDL.forEach(function (w, j) { if (i < 0 && new RegExp('\\b' + w + 's?\\b', 'i').test(m)) dates.forEach(function (q, k) { if (i < 0 && dOf(q).getDay() === j) { i = k; x = new RegExp('\\b(on )?' + w + 's?\\b', 'i').exec(m); } }); });
    if (x && i >= 0) t = t.replace(x[0], ' '); if (at >= 0) t = t.replace(/[,:\-–]?\s*(\bat\s+)?\d{1,2}(:\d{2})?\s*[ap]\.?m\b\.?/i, ' ').replace(/[,:\-–]?\s*(\bat\s+)?\d{1,2}:\d{2}/, ' ').replace(/[,:\-–]?\s*(\bat\s+)?\bnoon\b/i, ' ');
    t = clean(t.replace(/\s+(on|at)\s*$/i, '').replace(/^[\s,:\-–]+|[\s,:\-–(]+$/g, ''), 80) || m; t = t.charAt(0).toUpperCase() + t.slice(1);
    put(i < 0 ? (realEve ? eveI : 0) : i, { at: at >= 0 ? hm(at) : hm(Math.max(arr + 60, 960)), ic: '⭐', tt: t, sb: '', star: 1, kid: kidsL.length ? { e: t + '!', b: t + '.' } : undefined });
  });
  var meals = (Array.isArray(a.meals) ? a.meals : []).filter(function (k) { return MEALS[k]; }); if (!meals.length) meals = realEve && realDay ? ['evedin', 'din'] : ['din'];
  function meal(i, at, name) { var m = tm(at); if (i === 0 && m < arr) m = Math.min(1170, arr + 120); if (eat.some(function (s) { return s.d === dates[i] && Math.abs(tm(s.at) - m) < 60; })) return; at = hm(m); eat.push({ id: 'e' + (eat.length + 1), d: dates[i], meal: name, at: at, 'in': true, what: name, note: share === 'bring' ? 'Who’s bringing what is on the Lists tab.' : '' }); put(i, { at: at, ic: '🍽️', tt: name, sb: share === 'bring' ? 'Who’s bringing what is under Info.' : 'Come hungry.', kid: kidsL.length ? { e: 'Time to eat! Wash your hands.', b: 'Time to eat. Help set the table.' } : undefined }); }
  meals.forEach(function (k) { var M = MEALS[k], eve = M[1] === 'eve'; meal(eve ? eveI : dayI, M[2], eve ? (realEve ? M[3] : 'Dinner') : realDay ? M[3] : k === 'brk' ? 'Breakfast' : k === 'lunch' ? 'Lunch' : 'The big dinner'); });
  days.forEach(function (x, i) { if (i !== eveI && i !== dayI) meal(i, '6:00 PM', 'Dinner'); });
  var trad = (Array.isArray(a.trad) ? a.trad : []).filter(function (k) { return TRAD[k]; }); if (!trad.length) trad = ['cookies', 'movie', 'gifts', 'photo'].concat(kidsL.length ? ['santa'] : []);
  if (!realDay && !realEve) trad = trad.filter(function (k) { return k !== 'santa' && k !== 'stock'; });
  var said = lines(a.musts, 14).join(' '), SAID = { church: /church|service|mass\b/i, lights: /lights/i, movie: /movie/i, gifts: /presents|gifts\b/i, stock: /stocking/i, carols: /carol/i, swap: /swap|white elephant|secret santa/i, cookies: /cookies/i, photo: /picture|photo/i, walk: /\bwalk/i, santa: /for santa/i, games: /\bgame/i, tree: /\btree\b/i };
  trad = trad.filter(function (k) { return !SAID[k] || !SAID[k].test(said); });         /* the host already said when that one is */
  var spread = 0;
  trad.forEach(function (k) {
    var q = TRAD[k]; if ((q.k && !kidsL.length) || (q.h && !far.length)) return;
    var i = q.when === 'eve' ? eveI : q.when === 'day' ? dayI : q.when === 'first' ? 0 : spread++ % N, m = tm(q.at);
    if (i === 0 && m < arr) { if (q.when === 'any' && N > 1) i = 1; else m = arr + 45; }
    var o = { at: hm(m), ic: q.ic, tt: q.when === 'eve' && !realEve && k === 'church' ? 'Church' : q.tt, sb: q.sb }; if (q.star) o.star = 1; if (kidsL.length) o.kid = { e: q.e, b: q.b };
    put(i, o);
  });
  days.forEach(function (x) { x.items.forEach(function (o) { for (var k in o) if (o[k] === undefined || o[k] === '') delete o[k]; }); x.items.sort(function (p, q) { return tm(p.at) - tm(q.at); }); });
  eat.forEach(function (s) { if (!s.note) delete s.note; }); eat.sort(function (p, q) { return p.d < q.d ? -1 : p.d > q.d ? 1 : tm(p.at) - tm(q.at); });

  /* ---- lists ---- */
  var dish = lines(a.dishes, 24); if (!dish.length) dish = DISHES.filter(function (x) { return x !== 'Something for breakfast' || meals.indexOf('brk') >= 0; });
  var uq = {}; dish = dish.filter(function (x) { var k = x.toLowerCase(); if (uq[k]) return false; uq[k] = 1; return true; });
  var lists = [];
  if (share === 'bring') lists.push({ id: 'bring', t: 'Who’s bringing what', art: 'picnic', note: 'Tap “I’ve got it”', items: dish });
  else lists.push({ id: 'groc', t: 'Groceries', art: 'picnic', items: dish });
  lists.push({ id: 'jobs', t: 'Little jobs', art: 'jobs', note: 'Take one, or a host can hand them out', items: ['Bring folding chairs', 'Be in charge of the music', 'Take the pictures', 'Dishes, round one', 'Dishes, round two', 'Trash bags for the wrapping paper'] });
  lists.push({ id: 'book', t: 'Before everyone comes', art: 'home', note: hosts.length > 1 ? 'The hosts’ list' : host.n + '’s list', items: ['Find the good tablecloth', 'Make room in the fridge', 'Towels and sheets', 'Batteries, scissors and tape', 'Salt the front step', 'Somewhere to put the coats'] });
  if (N > 1) lists.push({ id: 'pack', t: 'Staying over? Bring this', art: 'pack', per: true, items: ['Pajamas (matching, if we’re matching)', 'Toothbrush', 'Phone charger', 'Something nice for the picture', 'Any medicine you take', 'The presents!'].concat(kidsL.length ? ['One comfort thing from home'] : []) });

  /* ---- info, games, name ---- */
  var hunt = HPACK.hunt.map(function (h, i) { return { id: 'h' + (i + 1), t: fill(h[0]), p: h[1] }; });
  var info = [{ id: 'go', t: 'When to come', art: 'cal', rows: [['Come', WDL[dOf(s0).getDay()] + ' at ' + hm(arr).replace(':00', '')], ['Where', where + (town ? ', ' + town : '')]].concat(clean(a.dest2, 60) ? [['And also', clean(a.dest2, 60)]] : []).concat(N > 1 ? [['Through', WDL[dOf(e0).getDay()]]] : []), lines: ['Running late? Tap “On the way” on Today and everyone knows.'] },
    { id: 'help', t: 'If something comes up', art: 'light', rows: [['Emergency', 'Call the local emergency number (911 in the US)'], ['Everything else', 'Ask ' + hosts.map(function (p) { return p.n; }).join(' or ')]] }];
  var yr = e0.slice(0, 4), name = clean(a.name, 40) || 'Our Christmas ' + yr, w = name.split(' '), tail = w.slice(-1)[0], short = name.length <= 14 ? name : /christmas/i.test(name) ? 'Christmas' : tail.length <= 14 ? tail : name.slice(0, 14).trim();
  var trip = { v: 1, rev: 1, id: 'draft', kind: 'gather', hol: 'xmas', name: name, 'short': short, tagline: clean(a.tagline, 70) || 'All together, all in one place', where: where, town: town || where, dates: [s0, e0], theme: { key: 'xmas', pk: ['deer', 'snowman', 'elf'] }, people: people,
    home: { n: where, a: town, 'in': WDL[dOf(s0).getDay()] + ', ' + hm(arr), out: N > 1 ? WDL[dOf(e0).getDay()] : '', lines: ['A host adds the address, gate code and wifi. Only people who are coming see them.'] },
    spots: ['On the way', 'Almost there', 'Here!', 'In the kitchen', 'Out for ice', 'Napping'], days: days, eat: eat, lists: lists, hunt: hunt, treats: HPACK.treats.slice(), bingo: HPACK.bingo.map(fill), jokes: HPACK.jokes.slice(), info: info,
    music: typeof MUSIC_APPS !== 'undefined' && MUSIC_APPS[a.music] ? { app: a.music } : undefined, madeWith: 'One Holiday',
    demo: [['n:welcome', { x: 'Welcome! Hang an ornament on the tree, then start your wish list.', b: host.n }, 3]] };
  if (!trip.music) delete trip.music; if (!trip.home.out) delete trip.home.out; if (!trip.home.a) delete trip.home.a;
  return trip;
}

/* ---------- the questions (used by start.html's one-at-a-time screens) ---------- */
function hBlank() { var t = new Date(), y = t.getFullYear() + (t.getMonth() === 11 && t.getDate() > 26 ? 1 : 0); return { dest: '', town: '', dest2: '', start: y + '-12-24', end: y + '-12-25', arrive: '2:00 PM', people: [{ n: '', r: 'lead' }], home: [], trad: [], meals: ['evedin', 'din'], share: 'bring', dishes: '', musts: '', music: '', stay: {}, name: '', tagline: '' }; }
function hSteps() {
  function toggle(k) { return function (x) { return A[k].indexOf(x) >= 0; }; }
  var T0 = STEPS, by = {}; T0.forEach(function (s) { by[s.id] = s; });
  var who = Object.assign({}, by.who, { draw: function () { return '<h1>Who’s coming?</h1><p class="lede">Everyone gets their own version of the app. Kids get their own pages. There can be more than one host: each one can change the plan. Mark anyone under 13 as a kid.</p><div id="q-people">' + peopleHtml() + '</div><button type="button" class="btn wide" id="q-addp">+ Add a person</button>'; } });
  var far = Object.assign({}, by.home, { draw: function () { return '<h1>Anyone who can’t be there?</h1><p class="lede">The daughter in Denver, the uncle who’s working. They get the photos, the chat and the wish lists, and can hang an ornament on the tree. They never see the address or the gate code.</p><div class="chips" id="q-home">' + homeHtml() + '</div><div style="display:flex;gap:8px;margin-top:12px"><input id="q-homen" type="text" maxlength="24" placeholder="Aunt Carol" autocomplete="off" enterkeyhint="done"><button type="button" class="btn" id="q-homeadd">Add</button></div>'; } });
  return [
    { id: 'hello', draw: function () {
        return '<div class="hello"><img class="m" src="../img/pk/snowman.webp" alt=""><h1>Your family’s Christmas, as its own app</h1><p class="lede">Answer a few questions. You get an app made for your family, with a version for every person.</p>' +
          '<ul><li><img src="../img/tiles/cal.webp" alt=""><span>When to come, and what’s happening<small>Change it any time. Everyone’s app follows.</small></span></li><li><img src="../img/tiles/gift.webp" alt=""><span>Wish lists that keep a secret<small>See what’s taken on every list but your own.</small></span></li><li><img src="../img/tiles/picnic.webp" alt=""><span>Who’s bringing what<small>No more four green bean casseroles.</small></span></li></ul>' +
          '<p class="lede" style="font-size:14.5px">About four minutes. Nothing leaves this phone until you say so.</p>' + (HAVE ? '<div class="note" style="text-align:left">You have one in progress' + (A.name ? ': <b>' + esc(A.name) + '</b>' : '') + '. <button type="button" class="chip" style="min-height:36px;padding:4px 12px;margin:6px 6px 0 0" data-open="1">Open it</button><button type="button" class="chip" style="min-height:36px;padding:4px 12px;margin-top:6px" data-fresh="1">Start over</button></div>' : '') + '<p style="margin-top:16px"><a href="../t/winslow/">See a finished one first</a></p></div>';
      }, next: function () { return HAVE ? 'Keep going' : 'Start'; } },
    who, far,
    { id: 'when', draw: function () { return '<h1>When?</h1><p class="lede">The first day and the last. If it’s one day, pick it twice.</p><div class="row2"><label class="f"><span>First day</span><input id="q-start" type="date" value="' + esc(A.start) + '"></label><label class="f"><span>Last day</span><input id="q-end" type="date" value="' + esc(A.end) + '"></label></div><label class="f"><span>What time should people come?</span><input id="q-arr" type="text" maxlength="12" value="' + esc(A.arrive) + '" placeholder="2:00 PM"></label>'; },
      read: function () { A.start = $('q-start').value; A.end = $('q-end').value; A.arrive = $('q-arr').value.trim(); }, check: function () { return !A.start || !A.end ? 'Pick both days.' : A.end < A.start ? 'The last day is before the first day.' : nDays() > 14 ? 'Two weeks is the most it can hold.' : ''; } },
    { id: 'where', draw: function () { return '<h1>Whose house?</h1><p class="lede">What your family calls it. The address goes in later, where only people who are coming can see it.</p><label class="f"><span>Where</span><input id="q-dest" type="text" maxlength="50" autocomplete="off" placeholder="Grandma June’s house" value="' + esc(A.dest) + '"></label><label class="f"><span>Town <small>(optional)</small></span><input id="q-town" type="text" maxlength="60" autocomplete="off" value="' + esc(A.town) + '"></label><label class="f"><span>Anywhere else? <small>(optional)</small></span><input id="q-dest2" type="text" maxlength="60" autocomplete="off" placeholder="Christmas morning at ours" value="' + esc(A.dest2) + '"></label>'; },
      read: function () { A.dest = $('q-dest').value.trim(); A.town = $('q-town').value.trim(); A.dest2 = $('q-dest2').value.trim(); } },
    { id: 'trad', draw: function () { return '<h1>What does your family always do?</h1><p class="lede">Tap everything. We’ll put each one on the plan, and you can move it.</p>' + chips(Object.keys(TRAD).map(function (k) { return [k, TRAD[k].lbl]; }), toggle('trad'), 'tog="trad" data-v'); } },
    { id: 'food', draw: function () { return '<h1>What are you eating?</h1><p class="lede">Which meals are you having together?</p>' + chips(Object.keys(MEALS).map(function (k) { return [k, MEALS[k][0]]; }), toggle('meals'), 'tog="meals" data-v') + '<div class="lab">Who’s cooking?</div>' + chips([['bring', '🥘 Everyone brings something'], ['host', '👩‍🍳 We’ve got it all']], function (k) { return A.share === k; }, 'one="share" data-v') + '<label class="f"><span>What’s on the list? <small>(one a line; leave it blank and we’ll start one)</small></span><textarea id="q-dishes" maxlength="1200" placeholder="Ham&#10;Potatoes&#10;Aunt Deb’s rolls">' + esc(A.dishes) + '</textarea></label>'; }, read: function () { A.dishes = $('q-dishes').value; } },
    { id: 'musts', draw: function () { return '<h1>Anything with a set time?</h1><p class="lede">One a line. Say the day and time if you know them.</p><label class="f"><span>We can’t miss</span><textarea id="q-musts" maxlength="1400" placeholder="Church Christmas Eve at 5pm&#10;Ice skating Dec 23 10am&#10;Grandpa leaves Christmas Day at 6pm">' + esc(A.musts) + '</textarea></label>'; }, read: function () { A.musts = $('q-musts').value; } },
    by.music,
    { id: 'name', draw: function () { var yr = (A.end || '').slice(0, 4), sug = ['Our Christmas ' + yr, 'Christmas at ' + ((A.dest || 'Home').replace(/[’']s house$/i, '’s')), 'The Big Christmas']; return '<h1>Name it</h1><p class="lede">This goes at the top, and under the icon on everyone’s phone.</p><label class="f"><span>Name</span><input id="q-name" type="text" maxlength="40" autocomplete="off" placeholder="Rivera Christmas" value="' + esc(A.name) + '"></label><div class="chips" style="margin-top:8px">' + sug.map(function (s) { return '<button type="button" class="chip" data-name="' + esc(s.slice(0, 40)) + '">' + esc(s.slice(0, 40)) + '</button>'; }).join('') + '</div><label class="f"><span>A line under it <small>(optional)</small></span><input id="q-tag" type="text" maxlength="70" autocomplete="off" placeholder="All together, all in one place" value="' + esc(A.tagline) + '"></label><div class="note">Next you get a <b>first draft</b>, built on this phone from your answers. Tap through it and change anything. Then make it live, and text everyone their own link.' + (DRAFTED ? '<br><br>Changed an answer? Building again replaces anything you changed by hand in the draft.' : '') + '</div>'; }, read: function () { A.name = $('q-name').value.trim(); A.tagline = $('q-tag').value.trim(); }, next: 'Build my app' }
  ];
}
if (typeof module !== 'undefined' && module.exports && typeof document === 'undefined') module.exports = Object.assign(module.exports || {}, { buildGather: buildGather, TRAD: TRAD, MEALS: MEALS });
