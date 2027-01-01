import numpy as np, scipy.io.wavfile as w, scipy.signal as sg, sys
sr,x=w.read('full.wav'); x=x/32768
def cen(y,lo=0):
    f,p=sg.welch(y,sr,nperseg=4096); k=f>=lo; f,p=f[k],p[k]; return int((f*p).sum()/p.sum()), round(float(p[f>3000].sum()/p.sum()),3)
for a,b in [(1,7.3),(9,11.3),(12,14.9),(16.3,22.5),(23,24.9),(28.7,32.8),(43.3,48.4),(56,57.8),(67.6,71.3)]:
    print(a,b,[cen(x[int(t*sr):int((t+1)*sr)])[0] for t in np.arange(a,b-.99,1)])
parts=[(43.35,48.45),(16.35,22.45)]
hp=sg.butter(2,140,'hp',fs=sr,output='sos'); xf=int(.35*sr); Y=[]
for a,b in parts:
    s=sg.sosfiltfilt(hp,x[int(a*sr):int(b*sr)])
    e=np.sqrt(sg.filtfilt(*sg.butter(1,1.2,fs=sr),s*s).clip(1e-8)); s=s/e      # take out the slow swells; the marble's own speed sets the loudness in the game
    Y.append(s)
t=np.linspace(0,1,xf); fi,fo=np.sin(t*np.pi/2),np.cos(t*np.pi/2)
y=Y[0]
for s in Y[1:]: y=np.concatenate([y[:-xf],y[-xf:]*fo+s[:xf]*fi,s[xf:]])
y=np.concatenate([y[-xf:]*fo+y[:xf]*fi,y[xf:-xf]])     # the end runs into the beginning
pk=np.quantile(abs(y),.9995); y=np.tanh(y/pk*1.0)*pk    # the odd tick, rounded off
O=16000; z=sg.resample_poly(np.tile(y,3),1,3); n=len(z)//3; z=z[n:2*n]; z=z/np.sqrt((z*z).mean())*float(sys.argv[1]); print('peak',abs(z).max(),'secs',n/O)
w.write('roll.wav',O,(z.clip(-1,1)*32767).astype('<i2'))
f,p=sg.welch(z,O,nperseg=4096); tot=p.sum()
print('centroid',int((f*p).sum()/tot),'>3k',p[f>3000].sum()/tot,' as a phone speaker (from 400 Hz):',p[f>3000].sum()/p[f>400].sum())
b=[125*2**(i/3) for i in range(20)]; print(' '.join('%d:%.0f'%(c,10*np.log10(p[(f>=c)&(f<c*2**(1/3))].sum()/tot+1e-9)) for c in b))
m=sg.medfilt(10*np.log10(p),61); d=10*np.log10(p)-m; k=(f>150)&(f<4000); i=np.argsort(-d*k)[:6]; print('ringing tones over the rest, dB',[(int(f[j]),round(float(d[j]),1)) for j in i])
h=int(.05*O); E=10*np.log10((z[:n//h*h].reshape(-1,h)**2).mean(1)); print('loudness wobble sd',E.std().round(1),'min/max',E.min().round(),E.max().round()); print('seam',abs(z[0]-z[-1]),np.abs(np.diff(z)).mean())
