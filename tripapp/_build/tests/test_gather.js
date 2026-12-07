/* One Holiday's first draft, run under Node:  node tripapp/_build/tests/test_gather.js
   Feeds it ordinary, odd and hostile answers and checks every gathering it makes is one the app can draw. */
const path = require('path');
const { buildGather, TRAD, MEALS } = require(path.join(__dirname, '..', 'src', 'gbuild.js'));
let n = 0, bad = 0;
function ok(c, what) { n++; if (!c) { bad++; console.log('  FAIL', what); } }
function tm(t) { const m = /^(\d{1,2}):(\d{2}) ([AP])M$/.exec(t); if (!m) return -1; return (+m[1] % 12 + (m[3] === 'P' ? 12 : 0)) * 60 + +m[2]; }
function sound(t, label) {
  const names = t.people.map(p => p.n), ids = {}, js = JSON.stringify(t);
  ok(t.kind === 'gather' && t.hol === 'xmas' && t.theme.key === 'xmas' && t.id === 'draft' && t.v === 1, label + ': header');
  ok(t.name && t.name.length <= 40 && t.short && t.short.length <= 14, label + ': name and short name fit (' + t.name + ' / ' + t.short + ')');
  ok(t.dates[0] <= t.dates[1] && t.days.length >= 1 && t.days.length <= 14 && t.days[0].d === t.dates[0] && t.days[t.days.length - 1].d === t.dates[1], label + ': days match the dates');
  ok(t.people.some(p => p.r === 'lead') && new Set(names.map(x => x.toLowerCase())).size === names.length && names.length <= 40, label + ': a host, and no two people share a name');
  t.days.forEach((d, i) => {
    let prev = -1; ok(d.t && d.items, label + ': day ' + i + ' has a title');
    d.items.forEach(x => { ok(x.id && !ids[x.id], label + ': ids are unique'); ids[x.id] = 1; const m = tm(x.at); ok(m >= 0, label + ': time reads as a time (' + x.at + ')'); ok(m >= prev, label + ': in order on day ' + i); prev = m; ok(x.tt && x.tt.length <= 100, label + ': has words'); });
  });
  ok(t.days[0].items[0] && t.days.some(d => d.items.length), label + ': something to do');
  t.eat.forEach(s => ok(s.id && s.d >= t.dates[0] && s.d <= t.dates[1] && s.in && s.what && tm(s.at) >= 0, label + ': meals are on a day of it'));
  ok(new Set(t.eat.map(s => s.id)).size === t.eat.length, label + ': meal ids are unique');
  ok(t.lists.every(l => l.items.length && new Set(l.items.map(x => x.toLowerCase())).size === l.items.length), label + ': no empty lists and nothing twice on one');
  ok(t.bingo.length >= 24 && new Set(t.bingo).size === t.bingo.length, label + ': 24 or more different bingo squares (' + t.bingo.length + ')');
  ok(t.hunt.length >= 8 && t.jokes.length >= 8, label + ': a hunt and jokes');
  ok(!/\{(adult|kid|host)\}|undefined|NaN/.test(js), label + ': every blank is filled'); ok(!/[<>]/.test(js), label + ': no angle brackets');
  ok(js.length < 60000 && JSON.stringify(JSON.parse(js)) === js, label + ': small, and survives being saved');
}
const PEOPLE = [{ n: 'Rosa', r: 'lead' }, { n: 'Bill', r: 'lead' }, { n: 'Ana', r: 'crew' }, { n: 'Max', r: 'kid', lvl: 'big' }, { n: 'Ivy', r: 'kid', lvl: 'early' }];
const A = { people: PEOPLE, home: [{ n: 'Carol' }], start: '2026-12-24', end: '2026-12-25', arrive: '2pm', dest: 'Rosa’s house', town: 'Reno, NV', trad: Object.keys(TRAD), meals: Object.keys(MEALS), share: 'bring', dishes: 'Ham\nPie\nham', musts: 'Church Christmas Eve at 5pm\nGrandpa leaves Christmas Day at 6pm\nIce skating Dec 25 10am', name: 'Rivera Christmas', music: 'spotify' };
const t = buildGather(A); sound(t, 'a full one');
const eve = t.days[0].items, day = t.days[1].items, at = (d, re) => (d.find(x => re.test(x.tt)) || {}).at;
ok(at(eve, /^Church$/) === '5:00 PM' && !eve.some(x => /service/i.test(x.tt)), 'church is on the eve at 5, once (' + eve.map(x => x.at + ' ' + x.tt) + ')');
ok(at(day, /Grandpa leaves/) === '6:00 PM' && at(day, /Ice skating/) === '10:00 AM', 'what the host typed keeps its day and time');
ok(eve[0].at === '2:00 PM' && /Rosa’s house/.test(eve[0].tt), 'it opens with everyone coming'); ok(eve.some(x => /Santa/.test(x.tt)) && day.some(x => /Call everyone/.test(x.tt)), 'Santa’s cookies and the phone call are on it');
ok(t.lists.find(l => l.id === 'bring').items.join() === 'Ham,Pie', 'the dishes are the host’s, once each');
const nk = buildGather(Object.assign({}, A, { people: PEOPLE.slice(0, 3), home: [] })); sound(nk, 'no kids');
ok(!JSON.stringify(nk.days).match(/Santa|"kid"|Call everyone/), 'with no kids and nobody away: no Santa’s cookies, no kids’ words, no phone call');
const one = buildGather({ people: PEOPLE, start: '2026-12-20', end: '2026-12-20', arrive: 'noon', trad: ['gifts', 'santa', 'church', 'movie'], share: 'host' }); sound(one, 'one day, before Christmas');
ok(one.days.length === 1 && !/Christmas Eve|Santa/.test(JSON.stringify(one.days)) && one.lists.some(l => l.id === 'groc') && !one.lists.some(l => l.id === 'bring' || l.per), 'a one-day party early in December is not called Christmas Eve, and nobody packs');
sound(buildGather({}), 'nothing answered'); sound(buildGather({ people: [{ n: 'Max', r: 'kid' }] }), 'only a kid typed'); sound(buildGather({ people: PEOPLE, start: '2026-12-31', end: '2027-01-02' }), 'over New Year');
sound(buildGather({ people: [{ n: '<b>x' }, { n: 'Ana' }, { n: 'ana' }, null, 7], home: [{ n: 'ANA' }], start: 'x', end: 'y', arrive: '<99pm', dest: '<script>', musts: '<img src=x onerror=1> at 25:99\n\n;;;at 5pm', dishes: '<i>\n<i>', trad: 'cookies', meals: { a: 1 }, name: '<>'.repeat(40) }), 'hostile');
let seed = 7; const r = k => (seed = (seed * 1103515245 + 12345) % 2147483648) % k, some = a => a.filter(() => r(2));
for (let i = 0; i < 250; i++) {
  const s = 18 + r(10), e = Math.min(31, s + r(6));
  sound(buildGather({ people: some(PEOPLE), home: r(2) ? [{ n: 'Carol' }] : [], start: '2026-12-' + s, end: '2026-12-' + e, arrive: ['', '9am', '2:00 PM', '11:30 pm', 'noon', 'soon'][r(6)], trad: some(Object.keys(TRAD)), meals: some(Object.keys(MEALS)), share: r(2) ? 'bring' : 'host', dishes: ['', 'Ham\nPie'][r(2)], musts: ['', 'Skating Dec 23 10am\nMass on Thursday 5:30 pm\nBrunch'][r(2)], name: ['', 'Christmas at the Very Long Family Name'][r(2)] }), 'random ' + i);
}
console.log('test_gather: ' + n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
