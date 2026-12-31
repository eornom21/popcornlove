// The public site's small extras: the idea box and "make this an app". Nothing here names anyone.
const $ = id => document.getElementById(id);
const track = (n, p) => { try { if (window.track) window.track(n, p); } catch (e) {} };
const close = () => document.querySelectorAll('.sheet.on').forEach(s => { s.classList.remove('on'); const v = s.querySelector('video'); if (v) { try { v.pause(); } catch (e) {} } });
document.addEventListener('click', e => { if (e.target.closest('[data-close]') || (e.target.classList && e.target.classList.contains('sheet'))) close(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

// ---- the idea box: one Google Form shared with The Marble Maze; the last line says which game and where it was sent from
const IDEA_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSeJ0KN-cOE5ebacAjlYVW8Cw64ybBXOJCZCn6Pxs7RV1uF8xA/formResponse', IDEA_FIELD = 'entry.1699316236';
let ideaFrom = '';
const getJ = (k, d) => { try { return JSON.parse(localStorage.getItem('mb.' + k)) || d; } catch (e) { return d; } };
document.addEventListener('click', e => { const b = e.target.closest('[data-idea]'); if (!b) return; close(); ideaFrom = b.dataset.idea; $('ideamsg').textContent = ''; $('ideasheet').classList.add('on'); });
$('ideago').addEventListener('click', async () => {
  const text = $('ideatext').value.trim(), msg = $('ideamsg'); if (text.length < 4) { msg.textContent = 'Type your idea first.'; return; }
  const day = new Date().toISOString().slice(0, 10), n = getJ('ideas', {}); if (n.d === day && n.n >= 8) { msg.textContent = 'That\u2019s plenty for one day. Thank you!'; return; }
  const who = $('ideaname').value.trim().slice(0, 30), ver = ($('vno').textContent || '').replace('Version ', 'v');
  const note = '[Cat\u2019s Eye Derby ' + ver + ' \u00b7 ' + ideaFrom + ' \u00b7 ' + (matchMedia('(pointer:coarse)').matches ? 'phone' : 'computer') + (who ? ' \u00b7 from ' + who : '') + ']';
  $('ideago').disabled = true; msg.textContent = 'Sending\u2026';
  try { await fetch(IDEA_URL, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [IDEA_FIELD]: text.slice(0, 800) + '\n\n' + note }) }); try { localStorage.setItem('mb.ideas', JSON.stringify({ d: day, n: (n.d === day ? n.n : 0) + 1 })); } catch (e) {} track('idea_sent', { where: ideaFrom }); $('ideatext').value = ''; msg.textContent = 'Got it, thank you! The game maker reads every one.'; }
  catch (e) { msg.textContent = 'Couldn\u2019t send it. Are you online?'; }
  $('ideago').disabled = false;
});

// ---- make this an app
const APPS = { ios: ['On an iPhone or iPad', ['Open this page in Safari.', 'Tap the Share button, the square with an arrow pointing up. On newer iPhones it is inside the three-dot menu.', 'Scroll down and tap Add to Home Screen.', 'Tap Add. Then look for the Cat\u2019s Eye Derby icon and open the game from there.']],
  android: ['On an Android phone', ['Open this page in Chrome.', 'Tap the three dots at the top right.', 'Tap Add to Home screen, or Install app.', 'Tap Install. The game is now with your other apps.']],
  pc: ['On a computer', ['Open this page in Chrome or Edge.', 'Click the small install icon at the right end of the address bar, or open the menu and choose Install.', 'Click Install. The game opens in its own window.']] };
let installEv = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; });
document.addEventListener('click', e => { const b = e.target.closest('[data-app]'); if (!b) return; close();
  const ua = navigator.userAgent, ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), me = ios ? 'ios' : /Android/.test(ua) ? 'android' : 'pc', inapp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|TikTok|Messenger/i.test(ua);
  const part = k => '<h3>' + APPS[k][0] + '</h3><ol>' + APPS[k][1].map(x => '<li>' + x + '</li>').join('') + '</ol>';
  $('appbody').innerHTML = '<p class="lnote">No download and no login. It just puts the game on your phone like any other app.</p>' + (inapp ? '<p class="lnote"><b>First:</b> you are inside another app\u2019s browser. Use its menu to open this page in ' + (ios ? 'Safari' : 'Chrome') + ', then follow the steps.</p>' : '') + part(me) + '<details><summary>On something else</summary>' + Object.keys(APPS).filter(k => k !== me).map(part).join('') + '</details>';
  $('appinst').style.display = installEv ? '' : 'none'; $('appsheet').classList.add('on'); track('app_help', { where: b.dataset.app });
});
$('appinst').addEventListener('click', async () => { if (!installEv) return; try { installEv.prompt(); await installEv.userChoice; } catch (e) {} installEv = null; close(); });
try { if (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true) document.documentElement.classList.add('asapp'); } catch (e) {}
window.addEventListener('appinstalled', () => { track('app_installed'); document.documentElement.classList.add('asapp'); });
