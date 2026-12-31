// Making a video (12/30, Nate: "a record button to record a short video that would be ready to go as a reel... and an easy way to
// share it"). The game draws itself tall (720 by 1280) while a video is being made; every picture is copied onto a second, flat
// canvas with the sign, the address and whatever words the moment needs, and that canvas, with the board's own sounds, is what
// gets recorded. Nothing leaves the device: the finished file is handed to the phone's own share sheet, or saved.
// game.js decides what happens in the video (VID there); this file only records and paints the words.
export const VW = 720, VH = 1280, FPS = 30;
const SITE = 'popcornlove.net/marble-run';
const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Safari\//.test(navigator.userAgent) && !/Chrom(e|ium)\/|Edg\/|Firefox\//.test(navigator.userAgent));
const ok = t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } };
export function canRecord() { try { return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && pick() !== null); } catch (e) { return false; } }
// phones and social apps want H.264 in an .mp4. Safari records that when asked for plain video/mp4; Chrome needs the codec spelled out;
// a browser with neither (Firefox) makes a .webm, which Facebook takes and Instagram does not
function pick() {
  if (apple) return ok('video/mp4') ? 'video/mp4' : '';
  for (const t of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2']) if (ok(t)) return t;
  for (const t of ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) if (ok(t)) return t;
  return window.MediaRecorder ? '' : null;
}
const R = { on: false, cv: null, g: null, rec: null, parts: [], stream: null, tap: null, sign: null, t0: 0, n: 0, type: '' };
export const recOn = () => R.on;
const sign = new Image(); sign.decoding = 'async';
export function recWarm() { if (!sign.src) sign.src = 'img/ui/sign.webp'; try { document.fonts.load('700 60px Besley'); document.fonts.load('600 30px Franklin'); } catch (e) {} }

// start(gl, audio): gl is the game's own canvas; audio is { ctx, node } for the sounds, or null
export function recStart(gl, audio) {
  recWarm(); const cv = R.cv || (R.cv = document.createElement('canvas')); cv.width = VW; cv.height = VH; R.g = cv.getContext('2d', { alpha: false }); R.gl = gl; R.g.fillStyle = '#120b07'; R.g.fillRect(0, 0, VW, VH);
  const stream = cv.captureStream(FPS); R.tap = null;
  if (audio && audio.ctx && audio.ctx.createMediaStreamDestination) { try { const d = audio.ctx.createMediaStreamDestination(); audio.node.connect(d); R.tap = { d, node: audio.node }; const a = d.stream.getAudioTracks()[0]; if (a) stream.addTrack(a); } catch (e) { R.tap = null; } }
  const type = pick(); let rec = null; try { rec = type ? new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5e6, audioBitsPerSecond: 128000 }) : new MediaRecorder(stream); } catch (e) { rec = new MediaRecorder(stream); }
  R.parts = []; rec.ondataavailable = e => { if (e.data && e.data.size) R.parts.push(e.data); }; R.rec = rec; R.stream = stream; R.type = rec.mimeType || type || 'video/mp4'; R.t0 = performance.now(); R.n = 0; R.on = true; rec.start();
}
// stop(): the finished file, or null if nothing was recorded
export function recStop() {
  return new Promise(done => { const rec = R.rec; R.on = false; if (!rec) return done(null);
    const end = () => { try { R.stream.getTracks().forEach(t => t.stop()); } catch (e) {} if (R.tap) { try { R.tap.node.disconnect(R.tap.d); } catch (e) {} R.tap = null; } R.rec = null;
      const type = (R.type || 'video/mp4').split(';')[0], blob = new Blob(R.parts, { type }); R.parts = []; done(blob.size > 20000 ? { blob, type, ext: /webm/.test(type) ? 'webm' : 'mp4', secs: (performance.now() - R.t0) / 1000 } : null); };
    let fired = false; const once = () => { if (!fired) { fired = true; end(); } }; rec.onstop = once; rec.onerror = once; try { if (rec.state !== 'inactive') rec.stop(); else once(); } catch (e) { once(); } setTimeout(once, 4000); });
}
export function recDrop() { if (R.on || R.rec) recStop(); }

// ---- the words on the picture. s = { clock, count, fade, card: { head, line, small }, tag }
const shadow = (g, on) => { g.shadowColor = on ? 'rgba(0,0,0,.75)' : 'transparent'; g.shadowBlur = on ? 14 : 0; g.shadowOffsetY = on ? 3 : 0; };
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function fit(g, text, max, px, font) { let p = px; do { g.font = font.replace('%', p); if (g.measureText(text).width <= max) break; p -= 2; } while (p > 16); return p; }
export function recFrame(s) {
  if (!R.on) return; const g = R.g; R.n++;
  try { g.drawImage(R.gl, 0, 0, VW, VH); } catch (e) { return; }
  // a soft dark band at the top so the sign and address read over any board
  const top = g.createLinearGradient(0, 0, 0, 330); top.addColorStop(0, 'rgba(12,7,4,.78)'); top.addColorStop(.6, 'rgba(12,7,4,.3)'); top.addColorStop(1, 'rgba(12,7,4,0)'); g.fillStyle = top; g.fillRect(0, 0, VW, 330);
  if (sign.complete && sign.naturalWidth) { const w = 330, h = w * sign.naturalHeight / sign.naturalWidth; shadow(g, true); g.drawImage(sign, 28, 92, w, h); shadow(g, false); }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; shadow(g, true); g.fillStyle = '#f3e8cb'; g.font = '600 26px Franklin, system-ui, sans-serif'; g.fillText(SITE, 34, 262); shadow(g, false);
  if (s.clock) { g.font = '700 34px Besley, Georgia, serif'; const w = Math.max(132, g.measureText(s.clock).width + 44); g.fillStyle = '#f4ead2'; shadow(g, true); rr(g, VW - w - 30, 112, w, 62, 8); g.fill(); shadow(g, false); g.fillStyle = '#2c1c12'; g.textAlign = 'center'; g.fillText(s.clock, VW - 30 - w / 2, 155); }
  if (s.tag) { g.font = '600 28px Franklin, system-ui, sans-serif'; g.textAlign = 'center'; const w = g.measureText(s.tag).width + 48; g.fillStyle = 'rgba(20,12,7,.72)'; rr(g, (VW - w) / 2, 860, w, 56, 28); g.fill(); g.fillStyle = '#f3e8cb'; g.fillText(s.tag, VW / 2, 898); }
  if (s.count) { g.textAlign = 'center'; g.font = '800 ' + (s.count.length > 1 ? 150 : 210) + 'px Besley, Georgia, serif'; shadow(g, true); g.fillStyle = '#f3e8cb'; g.fillText(s.count, VW / 2, 720); shadow(g, false); }
  if (s.card) { const c = s.card, a = Math.min(1, c.a === undefined ? 1 : c.a); g.globalAlpha = a; g.fillStyle = 'rgba(12,7,4,.5)'; g.fillRect(0, 0, VW, VH);
    const x = 60, w = VW - 120, y = 430, h = c.line ? 400 : 330; shadow(g, true); g.fillStyle = '#f4ead2'; rr(g, x, y, w, h, 10); g.fill(); shadow(g, false);
    g.textAlign = 'center'; g.fillStyle = '#2c1c12'; fit(g, c.head, w - 60, 64, '800 %px Besley, Georgia, serif'); g.fillText(c.head, VW / 2, y + 108);
    let yy = y + 172; if (c.line) { g.fillStyle = '#5a4433'; fit(g, c.line, w - 60, 34, '600 %px Franklin, system-ui, sans-serif'); g.fillText(c.line, VW / 2, yy); yy += 76; } else yy += 6;
    g.fillStyle = '#9c2b1f'; g.font = '700 32px Besley, Georgia, serif'; g.fillText(c.small || 'Build your own and race it', VW / 2, yy); g.fillStyle = '#2c1c12'; g.font = '700 38px Franklin, system-ui, sans-serif'; g.fillText(SITE, VW / 2, yy + 62); g.globalAlpha = 1; }
  if (s.fade > 0) { g.fillStyle = 'rgba(8,5,3,' + Math.min(1, s.fade) + ')'; g.fillRect(0, 0, VW, VH); }
}
