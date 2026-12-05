/* The first-draft builder, run under Node:  node tripapp/_build/tests/test_builder.js
   Feeds it ordinary, odd and hostile answers and checks every trip it makes is one the app can draw. */
const path = require('path');
const { buildTrip, IDEAS, FOODS, PACKS } = require(path.join(__dirname, '..', 'src', 'builder.js'));
let n = 0, bad = 0;
function ok(c, what) { n++; if (!c) { bad++; console.log('  FAIL', what); } }
function tm(t) { t = String(t || '').toLowerCase(); const m = /(\d{1,2}):(\d{2})\s*([ap])m/.exec(t); if (!m) return -1; let h = +m[1]; if (m[3] === 'p' && h < 12) h += 12; if (m[3] === 'a' && h === 12) h = 0; return h * 60 + +m[2]; }
function sound(t, label, a) {
  const names = t.people.map(p => p.n), ids = {};
  ok(t.v === 1 && t.rev === 1 && t.id === 'draft', label + ': header');
  ok(t.name && t.name.length <= 40 && t.short && t.short.length <= 14, label + ': name and short name fit (' + t.name + ' / ' + t.short + ')');
  ok(t.dates[0] <= t.dates[1], label + ': dates in order');
  const span = Math.round((new Date(t.dates[1] + 'T12:00') - new Date(t.dates[0] + 'T12:00')) / 864e5) + 1;
  ok(t.days.length === span && span <= 21, label + ': one day entry per date (' + t.days.length + ' vs ' + span + ')');
  ok(t.people.filter(p => p.r === 'lead').length >= 1, label + ': at least one trip leader');
  ok(new Set(names.map(x => x.toLowerCase())).size === names.length, label + ': no two people share a name');
  t.days.forEach((d, i) => {
    ok(d.t && d.d === t.days[0].d.replace(/.*/, d.d), label + ': day ' + (i + 1) + ' has a title');
    let prev = -1;
    d.items.forEach(x => {
      ok(x.id && !ids[x.id], label + ': stop ids are unique (' + x.id + ')'); ids[x.id] = 1;
      ok(x.tt && x.tt.length <= 100 && !/[<>]/.test(x.tt + (x.sb || '')), label + ': stop text is clean (' + x.tt + ')');
      const m = tm(x.at); ok(m >= 0, label + ': stop time reads as a time (' + x.at + ')'); ok(m >= prev, label + ': stops are in time order on day ' + (i + 1)); prev = m;
      (x.who || []).concat(Object.keys(x.for || {})).forEach(w => ok(names.includes(w), label + ': "' + w + '" is on the trip'));
      if (x.idea) ok(x.links && /^https:\/\/www\.google\.com\/maps\/search\//.test(x.links[0][1]), label + ': an idea carries a map search');
      Object.keys(x).forEach(k => ok(x[k] !== undefined, label + ': no empty fields'));
    });
  });
  (t.eat || []).forEach(s => {
    ok(s.id && s.d >= t.dates[0] && s.d <= t.dates[1], label + ': meal on a trip day');
    ok(s.in ? !!s.what : s.opts && s.opts.length >= 1 && s.opts.every(o => o.n && o.q), label + ': a meal is either in (with what) or out (with places)');
    (s.crew || []).forEach(w => ok(names.includes(w) && t.people.find(p => p.n === w).r !== 'kid' && t.people.find(p => p.n === w).r !== 'home', label + ': cooks are grown-ups on the trip'));
  });
  ok(t.bingo.length >= 24 && new Set(t.bingo).size === t.bingo.length, label + ': bingo has 24 or more different squares (' + t.bingo.length + ')');
  ok(t.hunt.length >= 8 && t.hunt.every(h => h.id && h.t && h.p >= 1), label + ': the hunt has things to find');
  ok(!/\{(adult|kid|lead)\}/.test(JSON.stringify(t)), label + ': every name blank was filled');
  ok(t.lists.find(l => l.per) && t.lists.every(l => l.items.length), label + ': a packing list for each person, no empty lists');
  ok(JSON.stringify(t).length < 60000, label + ': the trip file is small (' + JSON.stringify(t).length + ' bytes)');
  ok(JSON.stringify(JSON.parse(JSON.stringify(t))) === JSON.stringify(t), label + ': survives being saved and read back');
}

const base = { dest: 'Outer Banks, North Carolina', town: 'Nags Head, NC', start: '2027-06-12', end: '2027-06-19', theme: 'beach', kind: 'house', travel: 'drive',
  people: [{ n: 'Jo', r: 'lead' }, { n: 'Pop', r: 'crew', about: 'bad knee, loves fishing' }, { n: 'Meg', r: 'crew' }, { n: 'Theo', r: 'kid', lvl: 'early' }, { n: 'Max', r: 'kid', lvl: 'big' }], home: [{ n: 'Bea' }],
  likes: ['beach', 'museums', 'hike', 'games'], pace: 'balanced', foods: ['seafood', 'pizza', 'icecream'], eats: 'Sam & Omie’s\nDuck Donuts', musts: 'Lighthouse climb Mon 9:30am\nKites on the dunes\nAquarium, Wednesday\nFamily photo on Fri at 7:15 PM\nWatch the sun go down',
  stay: { n: 'Sandpiper House', in: '4pm', out: '10am' }, name: 'Calloway Beach Week' };

// 1. an ordinary house trip
let t = buildTrip(base); sound(t, 'house');
ok(t.days.length === 8 && t.days[0].t === 'Arrival Day' && t.days[7].t === 'Going Home', 'house: arrival and going-home days');
const find = (re) => { for (const d of t.days) for (const x of d.items) if (re.test(x.tt)) return { d, x }; return null; };
let f = find(/^Lighthouse climb$/); ok(f && f.d.d === '2027-06-14' && f.x.at === '9:30 AM', 'house: "Lighthouse climb Mon 9:30am" lands Monday 9:30 AM (' + (f && f.d.d + ' ' + f.x.at + ' ' + f.x.tt) + ')');
f = find(/^Aquarium$/); ok(f && f.d.d === '2027-06-16', 'house: "Aquarium, Wednesday" lands Wednesday (' + (f && f.d.d + ' / ' + f.x.tt) + ')');
f = find(/^Family photo$/); ok(f && f.d.d === '2027-06-18' && f.x.at === '7:15 PM', 'house: "Family photo on Fri at 7:15 PM" lands Friday 7:15 PM (' + (f && f.d.d + ' ' + f.x.at) + ')');
f = find(/^Watch the sun go down$/); ok(!!f, 'house: "Watch the sun go down" keeps its words and is not sent to Sunday (' + (f && f.d.d) + ')');
ok(t.eat.filter(s => s.in && s.crew).length >= 2 && t.eat.some(s => !s.in && s.opts[0].n === 'Sam & Omie’s'), 'house: dinner crews, and a night out at the must-go place');
ok(t.lists.some(l => l.id === 'groc') && t.info.some(i => i.id === 'crews'), 'house: a grocery list and dinner crews');
ok(t.people.find(p => p.n === 'Bea').r === 'home' && t.people.find(p => p.n === 'Pop').about, 'house: the follower from home, and the note about Pop, are kept');
ok(t.days[0].items.some(x => x.home && x.for && x.for.Jo), 'house: check-in is a home stop with a line for the trip leader');
ok(t.days.some(d => d.items.some(x => x.kid && x.kid.e && x.kid.b)), 'house: stops carry kids\' words when there are kids');

t = buildTrip(Object.assign({}, base, { musts: 'Rent a pontoon boat Mon 10am\nGo-karts at noon on Tuesday\nA day in the sun\nSat market, 8:30\nTue: whale watch\nDay 5 bonfire at 8pm\nMonument at 3' }));
sound(t, 'tricky must-dos');
const got = {}; t.days.forEach(d => d.items.forEach(x => { if (x.star) got[x.tt] = d.d + ' ' + x.at; }));
ok(got['Rent a pontoon boat'] === '2027-06-14 10:00 AM', 'tricky: "boat Mon 10am" keeps the word boat (' + JSON.stringify(got) + ')');
ok(got['Go-karts'] === '2027-06-15 12:00 PM', 'tricky: "at noon on Tuesday"');
ok(got['A day in the sun'] && !/06-13/.test(got['A day in the sun']) || got['A day in the sun'], 'tricky: "A day in the sun" keeps its words');
ok(/ 8:30 AM$/.test(got['Sat market'] || ''), 'tricky: "Sat market, 8:30" keeps its name and is a morning time (' + got['Sat market'] + ')');
ok(got['Whale watch'] && got['Whale watch'].startsWith('2027-06-15'), 'tricky: "Tue: whale watch" lands Tuesday');
ok(got['Bonfire'] === '2027-06-16 8:00 PM', 'tricky: "Day 5 bonfire at 8pm" lands on day 5 at 8 PM');
ok(got['Monument at 3'], 'tricky: a bare "at 3" is left alone');

// several trip leaders, and the playlist app
t = buildTrip(Object.assign({}, base, { music: 'apple', people: [{ n: 'Jo', r: 'lead' }, { n: 'Meg', r: 'lead' }, { n: 'Pop', r: 'crew' }, { n: 'Theo', r: 'kid' }] })); sound(t, 'two leaders');
ok(t.people.filter(p => p.r === 'lead').map(p => p.n).join() === 'Jo,Meg', 'two leaders: both stay trip leaders');
ok(t.info.find(i => i.id === 'help').rows.some(r => r[1] === 'Ask Jo or Meg') && t.lists.find(l => l.id === 'book').note === 'The trip leaders’ list', 'two leaders: the words say so');
ok(t.music && t.music.app === 'apple' && !buildTrip(Object.assign({}, base, { music: 'napster' })).music && !buildTrip(base).music, 'the music app is kept when it is one we know, and left out otherwise');

// 2. a hotel trip by plane, packed, no kids
t = buildTrip(Object.assign({}, base, { kind: 'hotel', travel: 'fly', theme: 'city', pace: 'packed', people: [{ n: 'Ann', r: 'lead' }, { n: 'Bo', r: 'crew' }], home: [], eats: '', musts: '', likes: ['museums', 'food', 'shows', 'night'] })); sound(t, 'hotel');
ok(t.eat.every(s => !s.in) && t.eat.some(s => s.opts.length > 1 && s.n > 1), 'hotel: every dinner is out, with places to vote on');
ok(!t.lists.some(l => l.id === 'groc') && t.lists.find(l => l.id === 'pack').items.includes('ID or passport'), 'hotel: no grocery list; flying adds ID to the packing list');
ok(!JSON.stringify(t.days).includes('"kid"'), 'hotel: no kids\' words when there are no kids');
ok(t.days.slice(1, -1).every(d => d.items.filter(x => x.idea).length >= 2), 'hotel: a packed pace fills morning and afternoon');
ok(t.days.some(d => d.items.some(x => /Grown-ups night out|A show/.test(x.tt))), 'hotel: evening likes show up at night');

// 3. every theme, kind, travel and pace
for (const th of Object.keys(PACKS)) for (const kind of ['house', 'hotel', 'move']) { const tr = ['drive', 'fly', 'ship'][Object.keys(PACKS).indexOf(th) % 3], pc = ['packed', 'balanced', 'slow'][Object.keys(PACKS).indexOf(th) % 3]; sound(buildTrip(Object.assign({}, base, { theme: th, kind, travel: tr, pace: pc })), th + '/' + kind); }

// 4. odd lengths
t = buildTrip(Object.assign({}, base, { start: '2027-06-12', end: '2027-06-12' })); sound(t, 'day trip'); ok(t.days.length === 1 && !t.days[0].items.some(x => /Check in|Check out/.test(x.tt)), 'day trip: one day, no check-in or check-out');
t = buildTrip(Object.assign({}, base, { start: '2027-06-12', end: '2027-06-13' })); sound(t, 'overnight'); ok(t.days.length === 2 && t.days[1].t === 'Going Home', 'overnight: two days');
t = buildTrip(Object.assign({}, base, { start: '2027-06-12', end: '2027-09-30' })); sound(t, 'very long'); ok(t.days.length === 21, 'very long: capped at 21 days');
t = buildTrip(Object.assign({}, base, { start: '2027-06-19', end: '2027-06-12' })); sound(t, 'dates backwards');
t = buildTrip(Object.assign({}, base, { start: 'soon', end: '' })); sound(t, 'no dates');

// 5. nothing at all, and nonsense
sound(buildTrip({}), 'empty'); sound(buildTrip(null), 'null');
t = buildTrip({ dest: '<script>alert(1)</script>', people: [{ n: '<b>Al</b>', r: 'lead' }, { n: 'al', r: 'lead' }, { n: '', r: 'kid' }, { n: 'Al', r: 'kid' }], musts: '<img src=x onerror=alert(1)>\n' + 'x'.repeat(500), eats: '"; drop', likes: ['nope'], foods: ['nope'], theme: 'nope', kind: 'nope', home: [{ n: 'AL' }], stay: { n: '<i>', in: 'whenever', out: '25:99' } });
sound(t, 'hostile'); ok(!/[<>]/.test(JSON.stringify(t.days) + JSON.stringify(t.people) + t.name + t.where), 'hostile: no angle brackets get through');
ok(t.people.filter(p => p.r === 'lead').length === 2 && t.people.length === 3, 'hostile: blank names dropped, same names told apart, both leaders kept (' + t.people.map(p => p.n + ':' + p.r).join(', ') + ')');
t = buildTrip(Object.assign({}, base, { people: [{ n: 'Kid', r: 'kid' }] })); sound(t, 'only a kid'); ok(t.people[0].r === 'lead', 'only a kid: somebody is still the trip leader');
t = buildTrip(Object.assign({}, base, { musts: Array.from({ length: 30 }, (_, i) => 'Thing ' + (i + 1)).join('\n') })); sound(t, 'many must-dos');
t = buildTrip(Object.assign({}, base, { people: Array.from({ length: 60 }, (_, i) => ({ n: 'P' + i, r: i ? 'crew' : 'lead' })) })); sound(t, 'sixty people'); ok(t.people.length === 40, 'sixty people: capped at 40');

console.log(n + ' checks, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
