/* ====================================================================
   Notifications (v43). Each person turns them on from the box at the bottom of Home; an iPhone
   only allows it from the app added to the phone (not Safari) and only from a tap. The Worker
   keeps who each phone belongs to and what it wants (worker.js, "notifications"):
   sb a snowball hits you, mb a new note, ph new photos (once an hour at most), ev schedule
   reminders. This phone remembers its own choices in mh.push = {on: 1, k: {sb, mb, ph, ev}, who, t}.
   ==================================================================== */
var PU_KINDS = [['ev', 'Schedule reminders'], ['ft', 'Snowball fight challenges'], ['sb', 'Snowballs at me'], ['mb', 'New notes'], ['ph', 'New photos']];
var PU = { busy: 0 };
function puCan() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function puState() { var s = get('push', null); s = s && typeof s === 'object' ? s : { on: 0, k: { sb: 1, mb: 1, ph: 1, ev: 1 } }; s.k = s.k || {}; if (s.k.ft === undefined) s.k.ft = 1; return s; }   /* ft (v51): on unless switched off */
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
  if (!puCan()) { toast(isIOS() && !standalone() ? 'Open the Monroe Xmas app on your phone (not Safari) to turn these on' : 'This browser can’t show notifications'); return; }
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
    PU.busy = 0; puRender(); toast('Notifications are on'); puPost('test', {})['catch'](function () {});
  })['catch'](function (e) {
    PU.busy = 0; puRender();
    var m = String(e && e.message || '');
    toast(m === 'denied' ? 'Notifications are blocked for Monroe Xmas in your phone’s Settings' : m === 'later' ? 'No notifications for now' : 'Couldn’t turn them on. Try again in a minute');
  });
}
function puOff() {
  var st = puState(); st.on = 0; set('push', st); puRender();
  if (connected()) puPost('off', {})['catch'](function () {});
  if (puCan()) navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) { if (s) s.unsubscribe(); })['catch'](function () {});
  toast('Notifications are off');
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
  var st = puState(), h = '<div class="pu-h">' + ico('bell') + '<b>Notifications</b></div>';
  if (!puCan()) h += '<p class="note">' + (isIOS() && !standalone() ? 'Open the Monroe Xmas app on your phone (not Safari) and turn them on here.' : 'This browser can’t show notifications.') + '</p>';
  else if (Notification.permission === 'denied') h += '<p class="note">They’re blocked for this app. Turn them on in your phone’s Settings, under Notifications, then come back here.</p>';
  else if (puOn(st)) {
    h += '<div class="pu-k" role="group" aria-label="What to get">' + PU_KINDS.map(function (k) { var on = !!st.k[k[0]]; return '<button class="chip sm' + (on ? ' on' : '') + '" data-puk="' + k[0] + '" aria-pressed="' + on + '">' + (on ? ico('check') : '') + k[1] + '</button>'; }).join('') + '</div>' +
      '<div class="btns"><button class="btn" data-act="putest">Send me a test</button><button class="btn" data-act="puoff">Turn off</button></div>';
  } else h += '<p class="note">Snowballs that hit you, new notes, new photos, and a reminder the morning of each event and an hour before.</p><div class="btns"><button class="btn pri" data-act="puon"' + (PU.busy ? ' disabled' : '') + '>' + (PU.busy ? 'One moment…' : 'Turn on notifications') + '</button></div>';
  if (c.innerHTML !== h) c.innerHTML = h;
}
function puTest() { puPost('test', {}).then(function (j) { toast(j.ok ? 'Sent. It should show up in a few seconds' : 'Your phone’s notification service didn’t take it'); })['catch'](function () { toast('Couldn’t send one. Try Turn off, then on again'); }); }
/* a tap on a notification: go where it points */
function puGo(url) { var m = /#([a-z]+)/.exec(String(url || '')); if (m && m[1] === 'fort') ftGo(); else if (m && TITLES[m[1]]) showTab(m[1]); }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.go) puGo(e.data.go); if (e.data && e.data.sync && connected()) syncNow(); });
