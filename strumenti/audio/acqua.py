"""Altre versioni dell’acqua di Navale, tra cui scegliere. Uso: python3 strumenti/audio/acqua.py cartella"""
import json
import sys

from base import *
W=lambda n,*a,**k: rec('wyzowl/'+n+'.flac',*a,**k)
def bolle(d,n,f0,f1,seme,quando=None,sale=.6):
    """acqua vera = tante bollicine: ognuna è una nota brevissima che sale mentre si chiude"""
    g=np.random.default_rng(seme); out=np.zeros((int((d+.4)*SR),2))
    for _ in range(n):
        f=f0*(f1/f0)**g.random(); L=min(.3,14/f*(1+g.random())*3); t=tempo(L); k=L/5
        a=(f0/f)**.6*(.3+g.random())
        x=np.sin(2*np.pi*f*(t+sale*t*t/L/2))*np.exp(-t/k)*np.minimum(1,t/.0015)*a
        q=quando(g) if quando else g.random(); i=int(max(0,min(1,q))*d*SR); p=g.random()
        out[i:i+len(x)]+=np.column_stack([x*(1-p*.6),x*(.4+p*.6)])[:len(out)-i]
    return norm(out)
def spruzzo(d,lo,hi,punti,seme): return norm(filtro(rumore(d,seme),'bandpass',[lo,hi])*curva(d,punti))
def tuffo(d,f0,f1): return norm(scivolo(curva(d,[(0,f0),(d,f1)]),curva(d,[(0,0),(.01,1),(d*.4,.5),(d,0)])))
presto=lambda g: g.random()**2.2
V={}
V['splash-a']=('Colonna d’acqua: tonfo e pioggia di schizzi che ricade',presenza(mix((tuffo(.35,130,55),0,-3),(spruzzo(1.3,500,6500,[(0,0),(.05,1),(.25,.45),(.5,.3),(1.3,0)],1),.02,-7),(bolle(1.2,260,900,5200,2,lambda g:.15+.85*g.random()**1.3),.05,-3),(bolle(.7,40,220,700,3,presto),.03,-4)),.25))
V['splash-b']=('Sasso nello stagno: un “plop” pulito e due goccioline',mix((bolle(.02,1,330,331,1,sale=1.6),.03,0),(bolle(.25,14,500,1500,5,presto),.05,-8),(spruzzo(.18,1200,6000,[(0,1),(.18,0)],2),0,-15),(bolle(.01,1,900,901,4,sale=1.2),.42,-9),(bolle(.01,1,1250,1251,6,sale=1.2),.6,-13)))
V['splash-c']=('Tuffo profondo: colpo ovattato e bolle che risalgono',presenza(mix((tuffo(.5,95,42),0,-1),(spruzzo(.5,200,1500,[(0,0),(.03,1),(.5,0)],6),0,-9),(bolle(1.3,60,240,1100,7,lambda g:.12+.88*g.random()),.1,-3)),.35))
V['splash-d']=('Schizzo secco: rapido e brillante, non copre il resto',mix((W('impact-light-firm',.9),0,-6),(spruzzo(.4,900,9000,[(0,0),(.012,1),(.1,.4),(.4,0)],8),0,-4),(bolle(.4,110,1100,5500,9,presto),.01,-2)))
V['splash-e']=('Onda: l’acqua si apre e torna indietro',mix((tuffo(.3,120,60),0,-6),(spruzzo(1.6,300,4200,[(0,0),(.08,.8),(.35,.25),(.8,.75),(1.6,0)],10),0,-3),(bolle(1.4,200,500,3000,11,lambda g:.1+.9*g.random()),.05,-3)))
V['splash-f']=('Da cartone animato: “blup blup”',mix(*[(norm(scivolo(curva(.13,[(0,190+60*i),(.13,520+130*i)]),curva(.13,[(0,0),(.02,1),(.09,.8),(.13,0)]))),.15*i,-1-3*i) for i in range(3)],(bolle(.3,10,600,1600,12,presto),.0,-10)))


def finita(k):
    return sfuma(stanza(V[k][1],.08,.6),.001,.15)


if __name__ == '__main__':
    for k,(t,x) in V.items():
        x=livella(finita(k),-17); mp3(x,f'{sys.argv[1]}/{k}.mp3',128); sf.write(f'{sys.argv[1]}/{k}.wav',x,SR)
    json.dump({k:[t,0] for k,(t,_) in V.items()},open(f'{sys.argv[1]}/acqua.json','w'),ensure_ascii=False)
