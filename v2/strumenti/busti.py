import json
J={}
# ritaglio finale: maschera anime ristretta, niente cerchio al neon, pixel isolati via
import numpy as np,glob,os
from PIL import Image,ImageFilter
from collections import deque
R='/home/user/Bisca-Negletti/v2/public/v2/busti/';os.makedirs(R,exist_ok=True)
sheet=Image.new('RGB',(9*200,2*200),(60,140,90))
import scipy.ndimage as nd
for i,f in enumerate(sorted(glob.glob('/tmp/seg/*-0.png'))):
  im=Image.open(f);a=np.asarray(im).astype(np.float32);h,w=a.shape[:2]
  al=np.clip((a[...,3]/255-.55)/.4,0,1)
  n=os.path.basename(f)[:-6]
  if n!='don-fiches':
    # anello: togli sottile struttura con apertura morfologica
    m=al>.4; o=nd.binary_opening(m,iterations=max(2,w//80)); o=nd.binary_dilation(o,iterations=max(2,w//80)+1)
    lab,k=nd.label(o&m); 
    if k: big=np.argmax(nd.sum(m,lab,range(1,k+1)))+1; o=nd.binary_dilation(lab==big,iterations=1)
    al=al*o
  yy,xx=np.mgrid[:h,:w]
  out=a.copy();out[...,3]=al*255
  I=Image.fromarray(out.astype('uint8'));bb=I.getchannel('A').point(lambda v:255*(v>40)).getbbox()
  I=I.crop((0,bb[1],w,bb[3]))
  C=Image.new('RGBA',(384,384));s=min(384/I.width,376/I.height);I=I.resize((int(I.width*s),int(I.height*s)),3);C.paste(I,((384-I.width)//2,384-I.height));J[n]=[round(I.width/384,4),round((384-I.width)/768,4),round((384-I.height)/384-bb[1]*s/384,4)];C.save(R+n+'.webp',quality=88)
  t=C.resize((198,198));sheet.paste(t,(i%9*200,i//9*200),t)
sheet.save('/tmp/seg/fin.png')
open('/home/user/Bisca-Negletti/v2/src/tre/busti.json','w').write(json.dumps(J))
