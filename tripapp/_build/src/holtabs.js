/* ====================================================================
   One Holiday's own five tabs. Only the holiday page carries this file,
   and every gathering is drawn by the holiday page, so it can simply
   replace what core.js set up for a trip.

     today  Home            what's next, the family tree, a couple of games
     plan   Plan            the schedule, with each day's food under it
     fun    Games           the bookcase, the photo hunt, bingo, the scores
     board  Family          the note board, the album, the chat, the playlist
     lists  Lists           wish lists; who's bringing what and the other lists
     info   (not a tab)     the address, people, codes and settings: tap your name

   Anything that jumps to a section by its trip-app tab (secGo, data-act="goto")
   is sent to the right place by holSec(). The trip app's Eat tab lives in Plan.
   ==================================================================== */
TITLES = { today: '', plan: 'The Plan', fun: 'Games', board: 'Family', lists: 'Lists', info: 'The details' };
TAB_ALIAS = { eat: 'plan' };
var HT = { ls: get('lsv', 'gifts'), opened: 0 };
function holSec(tab, id) {
  id = String(id || '');
  if (id.slice(0, 2) === 'l-') { HT.ls = 'todo'; HT.opened = 1; return 'lists'; }
  if (id === 'album') { NB.view = 'photos'; return 'board'; }
  if (id === 'music') return 'board';
  if (/^(house|people|set|i-.*)$/.test(id)) return 'info';
  return tab === 'eat' ? 'plan' : tab;
}
function holDots() {
  var b = document.querySelector('nav.tabs button[data-tab="board"]'); if (!b) return;
  var on = connected() && TAB !== 'board' && (nbNew() > 0 || chatNew() > 0); b.classList[on ? 'add' : 'remove']('ht-dot'); if (on) b.setAttribute('aria-label', 'Family, something new'); else b.removeAttribute('aria-label');
}

/* ---------- your name, at the top right: who you are, and everything that is not a tab ---------- */
ACT.famsheet = ACT.family;
ACT.family = function () { if (connected() && !sheetOpen()) { FOLD = {}; showTab('info'); } else ACT.famsheet(); };
function holMeHtml() {
  if (!connected()) return lockCard('The details');
  return '<div class="card"><h3 style="font-size:25px">' + esc(shown(me())) + '</h3><p class="small" id="fam-st" style="margin:2px 0 0">' + (LIVE ? famStatus() : 'Everyone gets their own version. See it as anyone.') + '</p><div class="btns">' + (LIVE ? '<button class="btn" data-act="syncnow">' + ico('refresh') + 'Check for changes</button><button class="btn line" data-act="leave">Leave on this phone</button>' : '<button class="btn dark" data-act="famsheet">' + ico('people') + 'Be someone else</button>') + '</div></div>';
}

/* ---------- Plan: the food for the day being looked at ---------- */
function holFoodHtml(d) {
  var a = (T.eat || []).filter(function (s) { return s.d === d || (!s.d && T.days.length && T.days[0].d === d); });
  if (!a.length && !isLead()) return '';
  return '<h2 class="sec" style="margin-top:22px"><img src="' + tile('picnic') + '" alt="">What we’re eating</h2>' + (a.map(slotHtml).join('') || '<div class="card empty"><p>No meals on this day yet.</p></div>') + (isLead() ? '<div class="btns" style="margin:4px 0 12px"><button class="btn" data-act="etadd">' + ico('plus') + 'Add a meal</button></div>' : '');
}

/* ---------- Games: a bookcase. Each game is a box stood face-out on a painted shelf (img/hol/shelf/, whose board's top runs from
   about 82% to 94% down the picture). HB: what opens it, its painting, its name, the box's colour and its darker edge. ---------- */
var HB = { snow: ['hol', 'sb', 'Snowball Fight', '#2C5B8A', '#173654'], act: ['card', 'char', 'Charades', '#855A0E', '#553805'], draw: ['card', 'draw', 'Draw It', '#1F5A3C', '#0F3322'], emoji: ['card', 'emoji', 'Guess the Emoji', '#5B2A62', '#361739'], triv: ['card', 'triv', 'Christmas Trivia', '#16595E', '#0A3538'], deck: ['hol', 'deck', 'Deck the Wall', '#7A3A1C', '#48200D'], nn: ['hol', 'nn', 'Naughty or Nice', '#2E6B2E', '#183F18'] };
var HSH = [['Play together', [['a', ['snow', 'act', 'draw']], ['b', ['emoji', 'triv', 'p-nutcracker', 'p-snowglobe']]]], ['On your own', [['c', ['p-tabletree', 'deck', 'nn', 'p-lantern']]]]];
function holCase(c) {
  return '<div class="bkc"><div class="bkc-top"><h2>' + c[0] + '</h2></div>' + c[1].map(function (row) {
    var n = 0;
    return '<div class="bkc-row"><img class="bkc-bg" src="' + A('img/hol/shelf/' + row[0] + '.webp') + '" alt="" width="1120" height="627"><div class="bkc-on">' + row[1].map(function (id) {
      if (id.slice(0, 2) === 'p-') return '<img class="bkc-p ' + id + '" src="' + A('img/hol/shelf/' + id + '.webp') + '" alt="">';
      var g = HB[id]; return '<button class="gbx gbx' + (n++) + '" data-act="' + (g[0] === 'hol' ? 'hol" data-hol="' : 'hcard" data-k="') + id + '" style="--bxc:' + g[3] + ';--bxd:' + g[4] + '"><span class="gbx-f"><img src="' + A('img/hol/g/' + g[1] + '.webp') + '" alt="" width="540" height="360"><b>' + g[2] + '</b></span></button>';
    }).join('') + '</div></div>';
  }).join('') + '<div class="bkc-base"></div></div>';
}
ACT.hcard = function (el) { holOpen('cards'); ACT.cdgo(el); };
function renderGames() {
  var j = jokeToday(), h = '<div class="bkcs">' + HSH.map(holCase).join('') + '</div>';
  h += fold('hunt', 'Photo hunt', 'camera', huntHtml(), huntItems().length + ' to find');
  if ((T.bingo || []).length >= 24) h += fold('bingo', 'Christmas bingo', 'bingo', bingoHtml(), '');
  if ((T.treats || []).length) h += fold('treats', 'Treat scorecard', 'icecream', treatsHtml(), T.treats.length + ' treats');
  if (kids().length) h += fold('kids', 'For the kids', 'sun', '<div class="card"><p style="margin:0 0 8px">Each kid gets Christmas in their own words, with big type and a read-it-to-me button.</p><div class="chips wrapc">' + kids().map(function (p) { return '<button class="chip" data-act="kid" data-who="' + esc(p.n) + '">' + esc(p.n) + '</button>'; }).join('') + '</div></div>', '');
  h += fold('score', 'Scoreboard', 'medal', scoreHtml(), '');
  if (phase() === 'after' || !LIVE) h += fold('wrapped', 'Christmas, Wrapped', 'gift', wrappedHtml(), phase() === 'after' ? '' : 'a peek');
  if (j) h += '<div class="card joke"><span class="small">Joke of the day</span><br>' + esc(j[0]) + '<b hidden>' + esc(j[1]) + '</b><div class="btns"><button class="btn sm" data-act="joke">Tell me</button></div></div>';
  draw('p-fun', h); huFill();
}

/* ---------- Family: the note board and the album, with the chat on top ---------- */
function renderBoard() {
  var el = $('p-board'), n = connected() ? chatNew() : 0, sg, h, bare;
  h = '<button class="tile" data-act="chat" style="width:100%;margin-bottom:10px"><img src="' + tile('postcard') + '" alt=""><span>Family chat<small>' + (n ? n + ' new message' + (n === 1 ? '' : 's') : 'Everyone who’s coming, and everyone who can’t be there') + '</small></span></button>';
  if (!connected()) { draw(el, h + lockCard('The note board and the album')); return; }
  h += nbBar(true) + (NB.view === 'photos' ? albHtml() : nbHtml());
  sg = songs().length; h += fold('music', 'Family playlist', 'radio', musicHtml(), isLead() && muWait() ? muWait() + ' to add' : sg ? sg + (sg === 1 ? ' song' : ' songs') : '');
  bare = nbBare(h); if (el._bare !== bare || !el.firstChild) { el._bare = bare; el._h = null; el.innerHTML = h; }          /* a note's arrival, once seen, is not a reason to draw the board again */
  albFill(el); if (NB.view === 'photos') albMaybeRefresh();
}

/* ---------- Lists: wish lists, or the family's other lists ---------- */
function renderLists() {
  var v = isKidMe() ? 'todo' : HT.ls, L = T.lists || [], h = '';
  if (!isKidMe()) h += '<div class="mb-seg ht-seg" role="group" aria-label="Show">' + [['gifts', 'Wish lists'], ['todo', 'Who’s bringing what']].map(function (x) { return '<button data-act="htls" data-v="' + x[0] + '" aria-pressed="' + (v === x[0]) + '" class="' + (v === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
  if (v === 'gifts') h += connected() ? giHtml() : lockCard('Wish lists');
  else {
    if (!HT.opened) { HT.opened = 1; FOLD = {}; if (L.length) FOLD['l-' + L[0].id] = 1; }
    L.forEach(function (x) { var d = connected() && !(isHome() && x.per) ? listDone(x, me()) : null; h += fold('l-' + x.id, x.t, x.art || 'pack', listHtml(x), d ? d.done + '/' + d.all : ''); });
    if (!L.length) h += '<div class="card empty"><p>No lists yet.</p></div>';
    h += listsFootHtml();
  }
  draw('p-lists', h);
}
ACT.htls = function (el) { HT.ls = el.getAttribute('data-v'); set('lsv', HT.ls); render(); window.scrollTo(0, 0); };

RENDER.fun = renderGames; RENDER.board = renderBoard; RENDER.lists = renderLists;
