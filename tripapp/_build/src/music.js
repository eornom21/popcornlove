/* ====================================================================
   The trip playlist. Anyone on the trip, and family following from home,
   adds a song. A trip leader picks the music app the group uses and
   pastes the link to the real playlist; every song gets a one-tap search
   in that app, and a check once a leader has approved it and put it on
   the real one.
   Songs cannot flow into the real playlist by themselves: Spotify caps a
   small outside app at five users, Amazon Music's door is invite-only,
   and Pandora has none (checked Dec 5, 2026; see _build/CLAUDE.md).
   A song is one shared entry:   sg:<id> = {x: "Song, artist", b: who, in: 1 once it is on the real playlist}
   ==================================================================== */
var MUSIC = {
  spotify: { n: 'Spotify', q: function (s) { return 'https://open.spotify.com/search/' + enc(s); } },
  apple:   { n: 'Apple Music', q: function (s) { return 'https://music.apple.com/us/search?term=' + enc(s); } },
  pandora: { n: 'Pandora', q: function (s) { return 'https://www.pandora.com/search/' + enc(s) + '/all'; } },
  amazon:  { n: 'Amazon Music', q: function (s) { return 'https://music.amazon.com/search/' + enc(s); } },
  youtube: { n: 'YouTube Music', q: function (s) { return 'https://music.youtube.com/search?q=' + enc(s); } }
};
function musicHost(u) {         /* which app a pasted playlist link belongs to, or '' */
  u = safeUrl(u); if (!u) return '';
  var h = u.slice(8).split(/[/?#]/)[0].toLowerCase();
  return /(^|\.)spotify\.(com|link)$/.test(h) ? 'spotify' : /(^|\.)music\.apple\.com$/.test(h) ? 'apple' : /(^|\.)pandora\.com$|(^|\.)pandora\.app\.link$/.test(h) ? 'pandora' : /^music\.amazon\.[a-z.]{2,6}$/.test(h) ? 'amazon' : /(^|\.)youtube\.com$|^youtu\.be$/.test(h) ? 'youtube' : '';
}
function songs() {              /* waiting ones first, newest first */
  var a = []; each('sg:', function (k, v, t) { if (v && v.x) a.push({ k: k, x: String(v.x), b: v.b || '', on: !!v['in'], t: t }); });
  a.sort(function (p, q) { return (p.on ? 1 : 0) - (q.on ? 1 : 0) || q.t - p.t; }); return a;
}
var MU_ALL = false;             /* show every song that is already on the playlist, not just the latest few */
function muListHtml() {
  var mu = T.music || {}, app = MUSIC[mu.app], L = songs(), w = me(), lead = isLead(), nOn = 0, hid = 0;
  if (!L.length) return '<div class="empty" style="padding:14px 8px 6px"><p>No songs yet. What should this trip sound like?</p></div>';
  var h = app ? '<p class="small mu-hint">Tap a song to ' + (lead ? 'find it' : 'hear it') + ' on ' + app.n + '.</p>' : '';
  h += L.map(function (s) {
    if (s.on && ++nOn > 6 && !MU_ALL) { hid++; return ''; }
    var sub = (s.b ? 'From ' + esc(shown(s.b)) : '') + (s.on ? ' · on the playlist' : lead ? '' : ' · waiting for ' + esc(aLeader()));
    var t = '<b>' + esc(s.x) + '</b><small>' + sub + '</small>';
    var del = s.b === w || lead ? '<button class="mu-x" data-act="mudel" data-k="' + esc(s.k) + '" aria-label="Remove ' + esc(s.x) + '">' + ico('trash') + '</button>' : '';
    var todo = lead && !s.on;       /* a trip leader's to-do: find it, put it on the real playlist, tick it */
    return '<div class="mu-row' + (s.on ? ' on' : '') + '"><div class="mu-top">' +
      (app ? '<a class="mu-t" href="' + esc(app.q(s.x)) + '" target="_blank" rel="noopener">' + t + '</a>' : '<div class="mu-t">' + t + '</div>') + (todo ? '' : del) + '</div>' +
      (todo ? '<div class="btns">' + (app ? '<a class="btn" href="' + esc(app.q(s.x)) + '" target="_blank" rel="noopener">' + ico('open') + 'Find it</a>' : '') + '<button class="btn line" data-act="muin" data-k="' + esc(s.k) + '">' + ico('check') + 'I added it</button>' + del + '</div>' : '') + '</div>';
  }).join('');
  if (hid) h += '<div class="btns"><button class="btn line wide" data-act="muall">Show all ' + nOn + ' on the playlist</button></div>';
  return h;
}
function muWait() { return songs().filter(function (s) { return !s.on; }).length; }
function muDraw() { var el = $('mu-list'); if (el) draw(el, muListHtml()); }
function musicHtml() {
  if (!connected()) return lockCard('The trip playlist');
  var mu = T.music || {}, app = MUSIC[mu.app], url = musicHost(mu.url) ? safeUrl(mu.url) : '', L = songs(), lead = isLead(), h = '<div class="card">';
  var n = L.filter(function (s) { return s.on; }).length;
  if (url && app) h += '<a class="btn pri big wide" href="' + esc(url) + '" target="_blank" rel="noopener">▶&nbsp; Play the trip playlist</a><p class="small" style="margin:8px 0 0">On ' + app.n + '. ' + (n ? n + (n === 1 ? ' song' : ' songs') + ' from the group so far.' : 'Add the first song below.') + (lead ? ' <button class="chip sm" data-act="musicset" style="margin-left:4px">Change</button>' : '') + '</p>';
  else if (lead) h += '<div class="note">' + (app ? 'Your group is on ' + app.n + '. Paste the link to your playlist there and everyone gets a Play button.' : 'Pick the music app your group uses and paste the link to your playlist there. Then everyone gets a Play button.') + '</div><div class="btns"><button class="btn dark" data-act="musicset">' + ico('pencil') + 'Set up the playlist</button></div>';
  else h += '<p class="small" style="margin:0">' + esc(aLeader(1)) + ' has not linked the playlist yet. Add your songs now and they will be waiting.</p>';
  if (canType()) h += '<form class="ch-in mu-add" id="mu-form"><input id="mu-x" type="text" maxlength="100" placeholder="Song and artist" autocomplete="off" enterkeyhint="done" aria-label="A song for the trip playlist"><button type="submit" aria-label="Add the song">' + ico('plus') + '</button></form>';
  return h + '<div id="mu-list">' + muListHtml() + '</div></div>';
}
document.addEventListener('submit', function (e) { if (e.target && e.target.id === 'mu-form') { e.preventDefault(); safely(ACT.muadd); } });
ACT.muadd = function () {
  if (!connected()) { ACT.family(); return; }
  var i = $('mu-x'), v = (i.value || '').replace(/\s+/g, ' ').trim().slice(0, 100), L = songs(); if (!v) return;
  if (L.some(function (s) { return s.x.toLowerCase() === v.toLowerCase(); })) { toast('That one is already on the list'); i.value = ''; return; }
  if (L.length >= 200) { toast('The list is full'); return; }
  i.value = ''; put('sg:' + uid(), { x: v, b: me() }, true); muDraw(); toast('Added');
};
ACT.muin = function (el) {      /* a trip leader: "I put this one on the real playlist" */
  var k = el.getAttribute('data-k'), v = val(k); if (!v || !isLead()) return;
  put(k, { x: v.x, b: v.b, 'in': 1 }, true); muDraw();
  toastDo('On the playlist', 'Undo', function () { put(k, { x: v.x, b: v.b }, true); muDraw(); });
};
ACT.muall = function () { MU_ALL = true; muDraw(); };
ACT.mudel = function (el) { var k = el.getAttribute('data-k'), v = val(k); if (!v) return; put(k, null, true); muDraw(); toastDo('Removed “' + String(v.x).slice(0, 40) + '”', 'Undo', function () { put(k, v, true); muDraw(); }); };
ACT.musicset = function () {
  var mu = T.music || {};
  openSheet('<h2>The trip playlist</h2><p class="small">Make a playlist in your music app (one the group can add to works best), then paste its share link here. Everyone on the trip gets a Play button.</p>' +
    '<div class="field"><span>Which app does your group use?</span><div class="chips wrapc" id="mu-apps">' + Object.keys(MUSIC).map(function (k) { return '<button type="button" class="chip' + (mu.app === k ? ' on' : '') + '" data-act="muapp" data-v="' + k + '" aria-pressed="' + (mu.app === k) + '">' + MUSIC[k].n + '</button>'; }).join('') + '</div></div>' +
    '<label class="field"><span>Link to the playlist <span class="small">(you can add it later)</span></span><input id="mu-url" type="url" inputmode="url" maxlength="400" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://" value="' + esc(mu.url || '') + '"></label><p class="small" id="mu-err" role="alert" style="color:#b3261e;font-weight:700;min-height:18px"></p>' +
    '<div class="btns"><button class="btn pri wide big" data-act="musicsave">Save</button></div>', true);
  SHEET = 'music';
};
ACT.muapp = function (el) { Array.prototype.forEach.call(document.querySelectorAll('#mu-apps .chip'), function (b) { var on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); $('mu-err').textContent = ''; };
ACT.musicsave = function () {
  var url = ($('mu-url').value || '').trim(), on = document.querySelector('#mu-apps .chip.on'), app = on ? on.getAttribute('data-v') : '', er = $('mu-err'), had = T.music && T.music.url;
  if (url && !/^https:\/\//i.test(url)) url = 'https://' + url.replace(/^http:\/\//i, '');
  var host = url ? musicHost(url) : '';
  if (url && !host) { er.textContent = 'That is not a playlist link from Spotify, Apple Music, Pandora, Amazon Music or YouTube Music.'; return; }
  if (host) app = host;                         /* the link itself says which app it is */
  if (!MUSIC[app]) { er.textContent = 'Pick the app first.'; return; }
  T.music = { app: app }; if (url) T.music.url = url;
  closeSheet();
  saveTrip(url && !had ? 'The trip playlist is up on ' + MUSIC[app].n + '. Add your songs under Fun.' : '', function (ok) { if (ok) toast('Saved'); render(); });
};
