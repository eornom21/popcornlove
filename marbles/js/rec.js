// Making a video of a race (12/30: "add the ability to record your race and post it on socials, like marble maze can").
// While one is being made the game draws itself tall (720 by 1280); every picture is copied onto a second, flat canvas with the
// game's name, the address and the words the moment needs, and that canvas, with the game's own sounds, is what gets recorded.
// Nothing leaves the device: the finished file is handed to the phone's own share menu, or saved.
// game.js decides what happens in the video (VID there); this file only records and paints the words.
export const VW = 720, VH = 1280, FPS = 30;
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
const R = { on: false, cv: null, g: null, rec: null, parts: [], stream: null, tap: null, t0: 0, type: '', name: '', site: '' };
export const recOn = () => R.on;

// start(gl, audio, brand): gl is the game's own canvas; audio is { ctx, node } for the sounds, or null; brand is { name, site }
export function recStart(gl, audio, brand) {
  try { document.fonts.load('400 60px Bungee'); } catch (e) {}
  const cv = R.cv || (R.cv = document.createElement('canvas')); cv.width = VW; cv.height = VH; R.g = cv.getContext('2d', { alpha: false }); R.gl = gl; R.g.fillStyle = '#0a1022'; R.g.fillRect(0, 0, VW, VH);
  R.name = (brand && brand.name) || ''; R.site = (brand && brand.site) || '';
  const stream = cv.captureStream(FPS); R.tap = null;
  if (audio && audio.ctx && audio.ctx.createMediaStreamDestination) { try { const d = audio.ctx.createMediaStreamDestination(); audio.node.connect(d); R.tap = { d, node: audio.node }; const a = d.stream.getAudioTracks()[0]; if (a) stream.addTrack(a); } catch (e) { R.tap = null; } }
  const type = pick(); let rec = null; try { rec = type ? new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5e6, audioBitsPerSecond: 128000 }) : new MediaRecorder(stream); } catch (e) { rec = new MediaRecorder(stream); }
  R.parts = []; rec.ondataavailable = e => { if (e.data && e.data.size) R.parts.push(e.data); }; R.rec = rec; R.stream = stream; R.type = rec.mimeType || type || 'video/mp4'; R.t0 = performance.now(); R.on = true; rec.start();
}
// stop(): the finished file, or null if nothing was recorded
export function recStop() {
  return new Promise(done => { const rec = R.rec; R.on = false; if (!rec) return done(null);
    const end = () => { try { R.stream.getTracks().forEach(t => t.stop()); } catch (e) {} if (R.tap) { try { R.tap.node.disconnect(R.tap.d); } catch (e) {} R.tap = null; } R.rec = null;
      const type = (R.type || 'video/mp4').split(';')[0], blob = new Blob(R.parts, { type }); R.parts = []; done(blob.size > 20000 ? { blob, type, ext: /webm/.test(type) ? 'webm' : 'mp4', secs: (performance.now() - R.t0) / 1000 } : null); };
    let fired = false; const once = () => { if (!fired) { fired = true; end(); } }; rec.onstop = once; rec.onerror = once; try { if (rec.state !== 'inactive') rec.stop(); else once(); } catch (e) { once(); } setTimeout(once, 4000); });
}

// ---- the words on the picture. s = { tag, card: { head, line, small } }
const BIG = '400 %px Bungee, Impact, "Arial Black", sans-serif', TXT = '700 %px system-ui, -apple-system, "Segoe UI", sans-serif';
const shadow = (g, on) => { g.shadowColor = on ? 'rgba(0,0,0,.75)' : 'transparent'; g.shadowBlur = on ? 14 : 0; g.shadowOffsetY = on ? 3 : 0; };
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function fit(g, text, max, px, font) { let p = px; do { g.font = font.replace('%', p); if (g.measureText(text).width <= max) break; p -= 2; } while (p > 16); return p; }
export function recFrame(s) {
  if (!R.on) return; const g = R.g;
  try { g.drawImage(R.gl, 0, 0, VW, VH); } catch (e) { return; }
  const top = g.createLinearGradient(0, 0, 0, 300); top.addColorStop(0, 'rgba(8,14,34,.8)'); top.addColorStop(.6, 'rgba(8,14,34,.3)'); top.addColorStop(1, 'rgba(8,14,34,0)'); g.fillStyle = top; g.fillRect(0, 0, VW, 300);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  if (R.name) { fit(g, R.name.toUpperCase(), VW - 80, 58, BIG); g.fillStyle = '#5a1408'; g.fillText(R.name.toUpperCase(), 36, 150); g.fillStyle = '#ffe066'; g.fillText(R.name.toUpperCase(), 36, 144); }
  if (R.site) { shadow(g, true); g.fillStyle = '#fff'; g.font = TXT.replace('%', 26); g.fillText(R.site, 38, 190); shadow(g, false); }
  if (s.tag) { g.font = TXT.replace('%', 30); g.textAlign = 'center'; const w = g.measureText(s.tag).width + 52; g.fillStyle = 'rgba(8,14,34,.74)'; rr(g, (VW - w) / 2, 1040, w, 60, 30); g.fill(); g.fillStyle = '#fff'; g.fillText(s.tag, VW / 2, 1081); }
  if (s.card) { const c = s.card; g.fillStyle = 'rgba(8,14,34,.55)'; g.fillRect(0, 0, VW, VH);
    const x = 50, w = VW - 100, y = 420, h = 420; shadow(g, true); g.fillStyle = 'rgba(10,16,34,.94)'; rr(g, x, y, w, h, 26); g.fill(); shadow(g, false);
    g.textAlign = 'center'; g.fillStyle = '#ffe066'; fit(g, c.head, w - 60, 58, BIG); g.fillText(c.head, VW / 2, y + 112);
    g.fillStyle = '#dfe6f5'; fit(g, c.line || '', w - 60, 30, TXT); g.fillText(c.line || '', VW / 2, y + 176);
    if (c.small) { g.fillStyle = '#fff'; fit(g, c.small, w - 60, 34, TXT); g.fillText(c.small, VW / 2, y + 272); }
    if (R.site) { g.fillStyle = '#ffe066'; g.font = BIG.replace('%', 40); g.fillText(R.site, VW / 2, y + 346); } }
}
