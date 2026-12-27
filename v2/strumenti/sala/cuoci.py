"""python cuoci.py gruppo lato campioni : luce calcolata e stesa in una sola immagine per gruppo, piu' la geometria"""
import sys, time; ARG=sys.argv[1:]
import os; QUI=os.path.dirname(os.path.abspath(__file__)); exec(open(f'{QUI}/sala.py').read())
g,LATO,CAMP=ARG[0],int(ARG[1]),int(ARG[2])
def unisci(oo,nome):
    bpy.ops.object.select_all(action='DESELECT')
    for o in oo: o.select_set(True)
    bpy.context.view_layer.objects.active=oo[0]; bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.name=nome; return o
O={k:unisci(v,k) for k,v in GRUPPI.items()}
for k in ('banco','terra'):
    q=O[k].copy(); q.name=k+'_specchio'; q.scale=(-1,1,1); S.collection.objects.link(q)
for l in [o for o in S.objects if o.type=='LIGHT' and o.name.startswith('c')]:
    q=l.copy(); q.location.x*=-1; S.collection.objects.link(q)
o=O[g]
# via quello che dal gioco non si vede mai: la camera sta sempre davanti e in alto
from mathutils.bvhtree import BVHTree
V=[];F=[]
for q in [x for x in S.objects if x.type=='MESH']:
    k=len(V); V+=[q.matrix_world@v.co for v in q.data.vertices]; F+=[[k+i for i in p.vertices] for p in q.data.polygons]
albero=BVHTree.FromPolygons(V,F,epsilon=0)
OCCHI=[G(*p) for p in ((0,14.2,16),(0,9.6,15.6),(7,9,14),(-7,9,14),(0,4.6,20.5),(-3.4,5.2,15.5),(4.2,4.8,14.5),(0,5.2,9.2),(0,19,12),(3,16,8),(-3,16,8),(2.6,6.4,20))]
bm=bmesh.new(); bm.from_mesh(o.data)
# pezzi lunghi tagliati: stanno meglio nell'immagine
tagli=[((x,0,0),(1,0,0)) for x in ((5.28,10.56,15.84) if g=='banco' else (-20.5,-13.6,-6.8,0,6.8,13.6,20.5) if g=='retro' else ())]+[((0,0,z),(0,0,1)) for z in ((6.6,) if g=='retro' else ())]
for co,no in tagli:
    r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no); bmesh.ops.split_edges(bm,edges=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)])
bm.normal_update()
def visto(f):
    c=f.calc_center_median(); P=[c]+[c.lerp(v.co,.93) for v in f.verts]+[c.lerp(v.co,.5) for v in f.verts]
    e=[l.edge.calc_length() for l in f.loops]
    if max(e)>1.5 and len(f.verts)==4:
        a,b,cc,d=[v.co for v in f.verts]; P+=[a.lerp(b,u).lerp(d.lerp(cc,u),w) for u in [i/12+.04 for i in range(12)] for w in (.06,.25,.5,.75,.94)]
    for p in P:
        for oc in OCCHI:
            v=oc-p
            if v.dot(f.normal)<=0.02: continue
            v.normalize()
            if albero.ray_cast(p+f.normal*.004+v*.004,v,60)[0] is None: return True
    return False
via=[f for f in bm.faces if not visto(f)]; print('facce',len(bm.faces),'nascoste',len(via))
bmesh.ops.delete(bm,geom=via,context='FACES')
if g=='retro': bmesh.ops.delete(bm,geom=[f for f in bm.faces if abs(f.calc_center_median().x)>23 or f.calc_center_median().z>13.2],context='FACES')
if g=='terra': bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().z>9],context='FACES')
bm.to_mesh(o.data); bm.free()
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
o.data.uv_layers.new(name='luce')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(58),island_margin=0,scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode='OBJECT')
PESO={'ferro':.12,'intonaco':.35,'ambra':.5,'tappeto':1.7,'mattoni':.85,'vetro':.9}
uv=o.data.uv_layers['luce'].data; nomi=[m.name for m in o.data.materials]
for p in o.data.polygons:
    k=PESO.get(nomi[p.material_index],1.)
    if p.center.z>10 : k*=.6
    if g=='terra' and p.center.x>17: k*=.5
    for i in p.loop_indices: uv[i].uv=uv[i].uv*k
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(margin_method='FRACTION',margin=2.2/2048,rotate=True,rotate_method='CARDINAL',shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
im=bpy.data.images.new('cotto',LATO,LATO,float_buffer=True,alpha=False)
for m in o.data.materials:
    n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=im; m.node_tree.nodes.active=n; n.select=True
S.camera=CAM['tavolo']; S.render.bake.view_from='ACTIVE_CAMERA'; S.render.bake.margin=max(3,LATO//340); S.render.bake.margin_type='EXTEND'; S.cycles.samples=CAMP; S.cycles.use_denoising=True; S.render.threads_mode='AUTO'
t=time.time(); bpy.ops.object.bake(type='COMBINED'); print(g,'cotto in',round(time.time()-t),'s, tri',sum(len(p.vertices)-2 for p in o.data.polygons))
im.filepath_raw=f'{QUI}/uscita/{g}.exr'; im.file_format='OPEN_EXR'; im.save()
S.render.image_settings.file_format='PNG'; im.save_render(f'{QUI}/uscita/{g}.png',scene=S)
for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
o.data.materials.clear(); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{QUI}/uscita/{g}.glb',use_selection=True,export_yup=True,export_normals=False,export_materials='NONE',export_apply=False)
