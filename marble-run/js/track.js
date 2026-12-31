/* Visitor counts for Uncle Dave's Marble Maze (Google Analytics G-JWB6JTMSEJ, property "Marble Maze"), with a cookie choice.
   The same rules as the coloring pages: visitors in Europe (EU, EEA, UK, Switzerland; by the browser's time zone) see a bar and
   Analytics loads only after they tap OK; everyone else gets it unless the browser sends Global Privacy Control or they chose
   "No thanks" under Cookie choices at the foot of the front screen. The choice is kept as ar.consent = "yes" | "no".
   Only counts are sent: window.track('race_start', {marbles: 8}). Never a name, a board's name, the code or anything typed, and a
   sent board's text is cut from the address before Analytics sees it. A link can say where it was posted: ?from=fb-universe
   is counted as source facebook, campaign fb-universe (fb, ig, rd reddit, dc discord, mc marbleconnection, yt, tt; anything else is its own source). */
(function () {
  var GA_ID = 'G-JWB6JTMSEJ', KEY = 'ar.consent', loaded = false;
  window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
  var live = location.hostname === 'popcornlove.net'; // test copies and local servers are not counted
  window.track = function (name, params) { try { if (loaded) gtag('event', name, params || {}); } catch (e) {} };
  var from = ''; try { from = (new URLSearchParams(location.search).get('from') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30); } catch (e) {}
  var SRC = { fb: 'facebook', ig: 'instagram', rd: 'reddit', dc: 'discord', mc: 'marbleconnection', yt: 'youtube', tt: 'tiktok', video: 'video' }, pre = from.split('-')[0];
  var page = location.origin + location.pathname + (from ? '?utm_source=' + (SRC[pre] || from) + '&utm_medium=' + (SRC[pre] ? (pre === 'video' ? 'video' : 'social') : 'link') + '&utm_campaign=' + from : '');
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function put(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  var europe = /^Europe\//.test(tz) || /^Atlantic\/(Canary|Madeira|Azores|Reykjavik|Faroe|Faeroe)$/.test(tz) || tz === 'Arctic/Longyearbyen';
  var gpc = navigator.globalPrivacyControl === true;
  function load() {
    if (loaded || !live) return; loaded = true; window['ga-disable-' + GA_ID] = false;
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID; document.head.appendChild(s);
    var app = false; try { app = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
    gtag('js', new Date()); gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: page, page_title: "Uncle Dave's Marble Maze", as_app: app ? 1 : 0 });
  }
  var bar = null; function hide() { if (bar) { bar.remove(); bar = null; } }
  function show() {
    if (bar) return; bar = document.createElement('div'); bar.id = 'ckbar'; bar.className = 'paper'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Cookie choice');
    bar.innerHTML = '<p>This game uses Google Analytics cookies to count visits and races. No ads, and nothing is sold. <a href="privacy/">Privacy</a></p><div><button type="button" class="btn sm line no">No thanks</button><button type="button" class="btn sm ok">OK</button></div>';
    bar.querySelector('.ok').onclick = function () { put('yes'); hide(); load(); };
    bar.querySelector('.no').onclick = function () { put('no'); hide(); window['ga-disable-' + GA_ID] = true; };
    document.body.appendChild(bar);
  }
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-cookie-choices]'); if (a) { e.preventDefault(); hide(); show(); } });
  var c = get();
  if (c === 'yes') load();
  else if (c === 'no') { }
  else if (europe) { if (document.body) show(); else document.addEventListener('DOMContentLoaded', show); }
  else if (!gpc) load();
})();
