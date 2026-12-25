"""legno lucidato che si ripete senza giunte: rumore filtrato in frequenza"""
import os; QUI=os.path.dirname(os.path.abspath(__file__))
import numpy as np; from PIL import Image
r=np.random.default_rng(5); H,W=512,2048
fy,fx=np.meshgrid(np.fft.fftfreq(H)*H,np.fft.fftfreq(W)*W,indexing='ij')
def rum(ax,ay,p): 
    k=np.sqrt((fx/ax)**2+(fy/ay)**2); f=1/(1+k**p); x=np.fft.ifft2(np.fft.fft2(r.normal(size=(H,W)))*f).real; return (x-x.mean())/x.std()
onda=rum(3,3,3); fibre=rum(5,60,1.7); fini=rum(14,230,1.4); mac=rum(4,4,2)
y=np.arange(H)[:,None]/H
anelli=np.sin((y*7+onda*.33)*2*np.pi*1.0)  # venature grandi, intere sul giro
v=.52+.13*anelli+.085*fibre+.05*fini+.06*mac
pori=np.clip(rum(9,260,1.2)-1.7,0,1.2); v-=pori*.16
v=np.clip(v-.03,0.03,1)**1.15; lo=np.array([.13,.075,.05]); hi=np.array([1.,.86,.72])
im=(lo+(hi-lo)*v[...,None]); Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).resize((1024,256),3).save(f'{QUI}/uscita/legno.png')
