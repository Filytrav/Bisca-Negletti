import sys; sys.argv=[sys.argv[0]]+sys.argv[1:]
import os; QUI=os.path.dirname(os.path.abspath(__file__)); exec(open(f'{QUI}/sala.py').read())
import time
nomi=sys.argv[1].split(','); k=float(sys.argv[2]); S.cycles.samples=int(sys.argv[3])
# specchio della meta' destra
for g in ('banco','terra'):
    for o in list(GRUPPI[g]):
        q=o.copy(); q.scale=(-1,1,1); S.collection.objects.link(q)
for l in [o for o in S.objects if o.type=='LIGHT' and o.name.startswith('c')]:
    q=l.copy(); q.location.x*=-1; S.collection.objects.link(q)
print('tri',sum(len(o.data.polygons) for o in S.objects if o.type=='MESH'))
for n in nomi:
    t=time.time(); c=CAM[n]; S.camera=c; S.render.resolution_x=int(c['w']*k); S.render.resolution_y=int(c['h']*k); S.render.filepath=f'{QUI}/uscita/{n}.png'; bpy.ops.render.render(write_still=True); print(n,round(time.time()-t),'s')
