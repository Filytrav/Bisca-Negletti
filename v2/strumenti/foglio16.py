"""Un foglio quadrato 4x4 (16 pose) -> atlante del gioco, coi passaggi di personaggi.py. python3 foglio16.py <foglio> <id> <cartella>"""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from multiprocessing import Pool
import personaggi as P
def celle16(f):
    im=Image.open(f).convert('RGB');im=im.resize((2048,2048),Image.LANCZOS) if im.width!=2048 else im
    a=np.asarray(im).astype(np.float32)/255;sf=np.median(a[:6].reshape(-1,3),0);k=1.45;out=[]
    pieno=np.abs(a-sf).max(2)>.16
    lab,n=nd.label(nd.binary_closing(pieno,iterations=3));ob=nd.find_objects(lab)
    big=[i for i,o in enumerate(ob) if (lab[o]==i+1).sum()>30000];assert len(big)==16,len(big)
    big.sort(key=lambda i:(round((ob[i][0].start+ob[i][0].stop)/1024-.5),ob[i][1].start))
    for i in big:
        o=ob[i];mio=nd.binary_dilation(nd.binary_fill_holes(lab==i+1),iterations=6)
        y0,y1,x0,x1=max(0,o[0].start-14),min(2048,o[0].stop+14),max(0,o[1].start-14),min(2048,o[1].stop+14)
        c=np.where(mio[y0:y1,x0:x1,None],a[y0:y1,x0:x1],sf)
        z=Image.fromarray((c*255).astype(np.uint8));z=z.resize((round(z.width*k),round(z.height*k)),Image.LANCZOS)
        t=Image.new('RGB',(896,900),tuple(int(v*255+.5) for v in sf));t.paste(z,((896-z.width)//2,870-z.height));out.append(np.asarray(t).astype(np.float32)/255)
    return out
def una(x):
    # stoffe chiare quasi del grigio dello sfondo: per il ritaglio si scaldano, poi torna il colore vero
    c,i,chiari,ricci=x;sf=np.median(c[:6].reshape(-1,3),0);d=c-sf
    caldo=nd.gaussian_filter(d[...,0]-d[...,2],1.5)>.018
    m=c.copy();m[caldo,2]=np.clip(m[caldo,2]-.3,0,1)
    ff=np.abs(c-sf).max(2)>.16;y=np.nonzero(ff.sum(1)>40)[0].max();x=np.nonzero(ff[y-6:y].any(0))[0];m[y-4:y+1,x.min():x.max()+1]=0 if i>13 else m[y-4:y+1,x.min():x.max()+1]  # sotto e' aperto: si chiude
    rgba,solido,crudo=P.ritaglia(m,False,chiari,i>13)
    crudo[...,:3]=c
    if ricci:rgba[...,3]*=~nd.binary_dilation((c.min(2)>.42)&(c.max(2)-c.min(2)<.07)&(np.arange(len(c))[:,None]<y*.62)&nd.binary_dilation(rgba[...,3]<.1,iterations=26 if i<15 else 90),iterations=2)  # grigio rimasto fra i ricci
    if i>13:rgba[y-330:y-3,448-120:448+120,3]=1  # la camicia chiara resta piena
    # dentro alla figura vale il disegno originale; sul bordo resta il calcolo della trasparenza, fatto coi colori veri
    a=rgba[...,3:];rgba[...,:3]=np.where(a>.02,np.clip((c-sf*(1-a))/np.maximum(a,.02),0,1),0)
    ys,xs=np.nonzero(solido);cx,base=(xs.min()+xs.max())/2,np.percentile(ys,99.8)
    return P.finestra(rgba,cx,base),P.finestra(crudo,cx,base)
if __name__=='__main__':
    f,ident,dove=sys.argv[1:4]
    F=[((470,700,90,680),(310,384,150,92)),((470,700,90,640),(315,400,150,100))]
    with Pool(4) as p:
        t=p.map(una,[(c,i,ident=='a13',ident in('a15','a16')) for i,c in enumerate(celle16(f))],chunksize=1)
        v=p.map(P.faccia,[(t[g*6+i],t[g*6][0],*F[g]) for g in(0,1) for i in range(1,6)],chunksize=1)
        g=p.map(P.sulla_testa,[(t[i][0],t[0][0],i>13) for i in range(12,16)],chunksize=1)
    print(ident,[e for _,e in v],[e for _,e in g])
    q=[t[0][0],*[x for x,_ in v[:5]],t[6][0],*[x for x,_ in v[5:]],*[x for x,_ in g]]
    os.makedirs(dove,exist_ok=True);P.salva(q,f'{dove}/{ident}');P.mani(f'{dove}/{ident}',ident=='a15')
