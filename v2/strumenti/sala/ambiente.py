"""quello che si vede dal tavolo girando la testa: serve per i riflessi su legno, ottone e fiche"""
import os; QUI=os.path.dirname(os.path.abspath(__file__)); exec(open(f'{QUI}/sala.py').read())
for g in ('banco','terra'):
    for o in list(GRUPPI[g]):
        q=o.copy(); q.scale=(-1,1,1); S.collection.objects.link(q)
c=bpy.data.cameras.new('p'); c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'; o=bpy.data.objects.new('p',c); S.collection.objects.link(o); o.location=G(0,1.2,1); o.rotation_euler=(math.pi/2,0,0); S.camera=o
# la lampada del tavolo e la sala alle spalle di chi gioca: due luci lunghe e basse, solo per i riflessi
box(0,9.5,1.5,3.4,.1,2.4,'opale',0); 
for x in (-9,0,9): box(x,7,15,2.2,.5,.1,'opale',0)
box(0,3,17,50,16,.2,'noceX',0)
S.render.resolution_x,S.render.resolution_y=512,256; S.cycles.samples=64; S.render.filepath=f'{QUI}/uscita/pano.exr'; S.render.image_settings.file_format='OPEN_EXR'; bpy.ops.render.render(write_still=True)
im=bpy.data.images.load(f'{QUI}/uscita/pano.exr'); import numpy as np
from PIL import Image
a=np.array(im.pixels[:],np.float32).reshape(256,512,-1)[::-1,:,:3]; print('max',a.max(),'medio',a.mean())
a=a.reshape(128,2,256,2,3).mean((1,3)); Image.fromarray((np.clip(a/12,0,1)**(1/2.4)*255+.5).astype(np.uint8)).save(f'{QUI}/uscita/pano.png')
