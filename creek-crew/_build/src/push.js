/* Alerts (the holiday app's notifications, v43): each person turns them on herself; an iPhone allows it only in the app added to the phone. */
var PU_KINDS = [['dy', 'One good-morning note a day'], ['ng', 'Nudges from the crew'], ['ci', 'Every check-in'], ['cm', 'Kind words on my posts'], ['sc', 'Self-care posts'], ['wk', 'Sunday recap and Monday challenge']];
var PU = { busy: 0 };
function puCan() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function puState() { var s = get('push', null); s = s && typeof s === 'object' ? s : { on: 0, k: { dy: 1, ng: 1, ci: 0, cm: 0, sc: 0, wk: 0 } }; s.k = s.k || {}; return s; }
function puPost(path, body) {
  body.code = S.cfg.code; body.dev = devId();
  return fetch(SYNC_URL + '/push/' + path, { method: 'POST', body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j && j.error || 'busy'); return j; }); });
}
function puKey(u) { var s = u.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
function puWarm() {   /* fetch the Worker's public key ahead of time, so a tap can subscribe at once */
  if (!connected() || !puCan() || get('pushkey', '')) return;
  puPost('key', {}).then(function (j) { if (j.key) set('pushkey', j.key); })['catch'](function () {});
}
function puOn(st) { st = st || puState(); return !!st.on && puCan() && Notification.permission === 'granted'; }
function puSave(sub, st) {
  return puPost('sub', { who: me(), sub: sub.toJSON(), on: st.k }).then(function () { st.on = 1; st.who = me(); st.t = Date.now(); set('push', st); });
}
function puTurnOn() {
  if (PU.busy || !connected()) return;
  if (!puCan()) { toast(isIOS() && !standalone() ? 'Open the Tuesday Crew app on your phone (not Safari) to turn these on' : 'This browser can’t show alerts'); return; }
  PU.busy = 1; puRender();
  var st = puState();
  Notification.requestPermission().then(function (p) {
    if (p !== 'granted') throw new Error(p === 'denied' ? 'denied' : 'later');
    return navigator.serviceWorker.ready;
  }).then(function (reg) {
    var key = get('pushkey', '');
    var keyP = key ? Promise.resolve(key) : puPost('key', {}).then(function (j) { set('pushkey', j.key); return j.key; });
    return keyP.then(function (k) {
      return reg.pushManager.getSubscription().then(function (old) { return old || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: puKey(k) }); });
    });
  }).then(function (sub) { return puSave(sub, st); }).then(function () {
    PU.busy = 0; puRender(); toast('Alerts are on'); puPost('test', {})['catch'](function () {});
  })['catch'](function (e) {
    PU.busy = 0; puRender();
    var m = String(e && e.message || '');
    toast(m === 'denied' ? 'Alerts are blocked for Tuesday Crew in your phone’s Settings' : m === 'later' ? 'No alerts for now' : 'Couldn’t turn them on. Try again in a minute');
  });
}
function puOff() {
  var st = puState(); st.on = 0; set('push', st); puRender();
  if (connected()) puPost('off', {})['catch'](function () {});
  if (puCan()) navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) { if (s) s.unsubscribe(); })['catch'](function () {});
  toast('Alerts are off');
}
function puKind(k) {
  var st = puState(); st.k[k] = st.k[k] ? 0 : 1; set('push', st); puRender();
  navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) { if (s) return puSave(s, st); })['catch'](function () { toast('Not saved. Try again in a minute'); });
}
/* once a day, and whenever the person on this phone changes, tell the Worker again (a phone's address can change) */
function puRefresh() {
  var st = puState(); if (!connected() || !puOn(st)) return;
  if (st.who === me() && Date.now() - (st.t || 0) < 86400000) return;
  navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) { if (s) return puSave(s, st); st.on = 0; set('push', st); puRender(); })['catch'](function () {});
}
function puRender() {
  var c = $('pushbox'); if (!c) return;
  if (!connected()) { c.innerHTML = ''; c.hidden = true; return; }
  c.hidden = false;
  var st = puState(), h = '<div class="pu-h">' + ico('bell') + '<b>Alerts on this phone</b></div>';
  if (!puCan()) h += '<p class="note">' + (isIOS() && !standalone() ? 'Open the Tuesday Crew app on your phone (not Safari) and turn them on here.' : 'This browser can’t show alerts.') + '</p>';
  else if (Notification.permission === 'denied') h += '<p class="note">They’re blocked for this app. Turn them on in your phone’s Settings, under Notifications, then come back here.</p>';
  else if (puOn(st)) {
    h += '<div class="pu-k" role="group" aria-label="What to get">' + PU_KINDS.map(function (k) { var on = !!st.k[k[0]]; return '<button class="chip sm' + (on ? ' on' : '') + '" data-puk="' + k[0] + '" aria-pressed="' + on + '">' + (on ? ico('check') : '') + k[1] + '</button>'; }).join('') + '</div>' +
      '<div class="btns"><button class="btn" data-act="putest">Send me a test</button><button class="btn" data-act="puoff">Turn off</button></div>';
  } else h += '<p class="note">Off until you say so. Turned on, it’s one good-morning note a day with where you stand, plus any nudge a friend sends. You can add more below.</p><div class="btns"><button class="btn pri" data-act="puon"' + (PU.busy ? ' disabled' : '') + '>' + (PU.busy ? 'One moment…' : 'Turn on alerts') + '</button></div>';
  if (c.innerHTML !== h) c.innerHTML = h;
}
function puTest() { puPost('test', {}).then(function (j) { toast(j.ok ? 'Sent. It should show up in a few seconds' : 'Your phone’s notification service didn’t take it'); })['catch'](function () { toast('Couldn’t send one. Try Turn off, then on again'); }); }
/* a tap on an alert: go where it points */
function puGo(url) { var m = /#([a-z]+)/.exec(String(url || '')); if (!m) return; if (m[1] === 'recap') { showTab('home'); recapOpen(); } else if (TITLES[m[1]]) showTab(m[1]); }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.go) puGo(e.data.go); if (e.data && e.data.sync && connected()) syncNow(); });
