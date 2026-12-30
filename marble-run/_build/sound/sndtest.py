# plays a real race in the test browser at real speed with the sound on, records what comes out of the game, and measures it like the video
import sys, json, wave, numpy as np; sys.path.insert(0, '/home/claude/mr/dave'); sys.path.insert(0, '/home/claude/mr/snd')
from playwright.sync_api import sync_playwright
import http.server, threading, functools, base64, render
site = sys.argv[1]; secs = int(sys.argv[2]) if len(sys.argv) > 2 else 40; tpl = int(sys.argv[3]) if len(sys.argv) > 3 else 0
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=site)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    p = b.new_context(viewport={'width': 900, 'height': 600}).new_page(); errs = []; p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    p.add_init_script("window.__arApi='http://127.0.0.1:8791';localStorage.setItem('ar.code','\"testmarbles\"');localStorage.setItem('ar.who','\"Tester\"');window.__arStop=true;"); p.goto(f'http://127.0.0.1:{srv.server_port}/', wait_until='networkidle'); p.wait_for_timeout(1500)
    p.evaluate("()=>{__ar.setQuality(false);window.__arSkip=1;let t0=performance.now(),n=0;setInterval(()=>{const want=Math.floor((performance.now()-t0)*60/1000);let k=0;while(n<want&&k++<6){__ar.tick(1/60);n++}if(n<want-30)n=want},4)}"); p.mouse.click(450, 300); p.wait_for_timeout(800)
    print('ctx', p.evaluate("()=>[__ar.SFX.ctx&&__ar.SFX.ctx.state, Object.keys(__ar.SFX.buf), __ar.SFX.ctx&&__ar.SFX.ctx.sampleRate]"))
    p.evaluate("""(tpl)=>{const S=__ar.SFX,c=S.ctx,sp=c.createScriptProcessor(4096,1,1);window.__rec={buf:[],n:0};sp.onaudioprocess=e=>{__rec.buf.push(new Float32Array(e.inputBuffer.getChannelData(0)));__rec.n+=4096};S.master.connect(sp);const z=c.createGain();z.gain.value=0;sp.connect(z);z.connect(c.destination);
      document.querySelectorAll('[data-tr]')[tpl].click();}""", tpl); p.wait_for_timeout(700)
    print('mode', p.evaluate("()=>[__ar.G.mode, document.querySelector('#setup').className]"))
    p.evaluate("()=>{const b=[...document.querySelectorAll('#setup button')].find(x=>/start line/i.test(x.textContent)); if(b) b.click();}"); p.wait_for_timeout(secs * 1000)
    info = p.evaluate("()=>({mode:__ar.G.mode,t:__ar.G.race&&__ar.G.race.sim.raceT,fin:__ar.G.race&&__ar.G.race.sim.finished,voices:__ar.G.race&&__ar.G.race.rv&&__ar.G.race.rv.length,n:__rec.n})"); print(info)
    raw = p.evaluate("()=>{const a=new Float32Array(__rec.n);let o=0;for(const b of __rec.buf){a.set(b,o);o+=b.length}const u=new Uint8Array(a.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}")
    sr = p.evaluate("()=>__ar.SFX.ctx.sampleRate"); b.close()
a = np.frombuffer(base64.b64decode(raw), '<f4').astype(float); print('errors', errs, 'secs', len(a) / sr, 'peak', round(float(np.abs(a).max()), 2), 'rms dB', round(20 * np.log10(np.sqrt((a * a).mean()) + 1e-9), 1))
ref = json.load(open('/home/claude/mr/snd/ref.json'))
for sg in ref['seg'][:1]: render.show(dict(sg), 'video ' + sg['t'])
k = int(6 * sr); a2 = a[k:] + 1e-7 * np.random.default_rng(1).standard_normal(len(a) - k); render.show(render.stats(a2, sr), 'game in browser')
w = wave.open('/home/claude/mr/snd/browser.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(int(sr)); w.writeframes((np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
