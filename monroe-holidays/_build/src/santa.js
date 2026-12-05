/* ====================================================================
   Santa tracker: a countdown to takeoff, then his night on a map. He's
   wherever it has just turned midnight on Christmas morning.
   ==================================================================== */
function nowT() { return window.__fakeNow ? +window.__fakeNow : Date.now(); }
function santaYear() { var d = new Date(nowT()); return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); }
function stopTime(s, y) { return Date.UTC(y, 11, 25, 0, 0) - s[3] * 3600e3; }
function santaState() {
  var y = santaYear(), t = nowT(), stops = SANTA_STOPS.map(function (s) { return { s: s, t: stopTime(s, y) }; }).sort(function (a, b) { return a.t - b.t; });
  var start = stops[0].t, end = stops[stops.length - 1].t + 3600e3, done = stops.filter(function (x) { return x.t <= t; });
  return { y: y, t: t, stops: stops, start: start, end: end, done: done, phase: t < start ? 'before' : t < end ? 'flying' : 'home', cal: stops.filter(function (x) { return x.s[0] === 'California'; })[0] };
}
function px(lon, lat) { return [(lon + 180).toFixed(1), (85 - lat).toFixed(1)]; }
function santaMap(st) {
  var h = '<svg class="map" viewBox="0 0 360 170" role="img" aria-label="Map of Santa’s trip"><path class="land" d="' + LAND + '"/>';
  // the trail, split wherever it would jump across the map
  if (st.phase !== 'before' && st.done.length) {
    var segs = [[px(st.done[0].s[1], 84).join(',')]], prev = st.done[0].s[1];
    st.done.forEach(function (x) { if (Math.abs(x.s[1] - prev) > 90) segs.push([]); segs[segs.length - 1].push(px(x.s[1], x.s[2]).join(',')); prev = x.s[1]; });
    segs.forEach(function (sg) { if (sg.length > 1) h += '<polyline class="trail" points="' + sg.join(' ') + '"/>'; });
  }
  st.stops.forEach(function (x) { var p = px(x.s[1], x.s[2]), on = x.t <= st.t; h += '<circle class="stop" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (on ? 1.6 : 0.9) + '" opacity="' + (on ? 1 : .35) + '"/>'; });
  var at = st.phase === 'flying' && st.done.length ? st.done[st.done.length - 1].s : null, sp = at ? px(at[1], at[2]) : px(-20, 80);
  /* the painted sleigh (the same one that crosses the header), kept inside the map: before takeoff it waits at the North Pole */
  var sx = Math.max(1, Math.min(303, +sp[0] - 28)), sy = Math.max(1, Math.min(145, +sp[1] - 25));
  if (!at) h += '<text class="pole" x="' + (sx + 28) + '" y="' + (sy + 29) + '" text-anchor="middle">waiting at the North Pole</text>';
  h += '<image class="sleighpic" href="img/fun/sleigh.webp" x="' + sx + '" y="' + sy + '" width="56" height="23.6" preserveAspectRatio="xMidYMid meet"/>';
  return h + '</svg>';
}
function two(n) { return ('0' + n).slice(-2); }
function renderSanta() {
  var c = $('santa'); if (!c) return;
  var st = santaState(), key = st.phase + st.done.length, h = '';
  if (st.phase === 'before') {
    var ms = st.start - st.t, d = Math.floor(ms / 864e5), hr = Math.floor(ms / 36e5) % 24, mi = Math.floor(ms / 6e4) % 60, se = Math.floor(ms / 1e3) % 60;
    var take = new Date(st.start);
    h += '<div class="st">Santa takes off from the North Pole in</div><div class="cd"><div><b>' + d + '</b><small>days</small></div><div><b>' + two(hr) + '</b><small>hours</small></div><div><b>' + two(mi) + '</b><small>min</small></div><div><b>' + two(se) + '</b><small>sec</small></div></div>' +
      '<div class="st">That’s ' + WDL[take.getDay()] + ', ' + MO[take.getMonth()] + ' ' + take.getDate() + ' at ' + take.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + ' our time. His first stop is the Pacific, where Christmas starts.</div>';
  } else if (st.phase === 'flying') {
    var last = st.done[st.done.length - 1], next = st.stops[st.done.length];
    h += '<div class="st" style="font-size:17px">Santa is over <b>' + esc(last.s[0]) + '</b> right now.</div>' + (next ? '<div class="st">Next: ' + esc(next.s[0]) + ' at ' + new Date(next.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + ' our time.</div>' : '') +
      '<div class="st" style="margin-top:6px">' + (st.t < st.cal.t ? 'He reaches California around midnight. Bedtime! 🛏️' : 'He’s been to California. Go to sleep! 🤫') + '</div>';
  } else {
    h += '<div class="st" style="font-size:17px"><b>Santa’s back at the North Pole.</b></div><div class="st">Every stop done. Merry Christmas! 🎄</div>';
  }
  if ($('sk-txt') && renderSanta.key === key) { $('sk-txt').innerHTML = h; return; }
  renderSanta.key = key;
  h = '<h2>Santa tracker</h2><div class="sky"><div id="sk-txt">' + h + '</div>' + santaMap(st) + '</div>';
  h += '<h2>Track him live</h2><div class="box"><p class="note">The big trackers run all day on Christmas Eve, with Santa’s Village games before then.</p><div class="btns"><a class="btn dark" href="https://www.noradsanta.org/" target="_blank" rel="noopener">NORAD Tracks Santa</a><a class="btn dark" href="https://santatracker.google.com/" target="_blank" rel="noopener">Google Santa Tracker</a></div>' +
    '<p class="small" style="margin-top:10px">Kids can call NORAD’s Santa line on Christmas Eve: 1-877-HI-NORAD.</p></div>';
  c.innerHTML = h;
}
setInterval(function () { if (TAB === 'santa' && !document.hidden) renderSanta(); }, 1000);
