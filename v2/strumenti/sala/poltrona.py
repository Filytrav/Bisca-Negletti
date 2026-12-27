"""la poltrona intera di chi siede ai lati del tavolo nel menu: due immagini, tutta e solo quello che sta davanti a chi siede.
   Uso: python poltrona.py [lato in pixel] [campioni]"""
import os, sys; QUI=os.path.dirname(os.path.abspath(__file__)); LATO=int(sys.argv[1]) if len(sys.argv)>1 else 1024; CAMP=int(sys.argv[2]) if len(sys.argv)>2 else 96
# lo schienale è quello delle altre poltrone: stesso modello, più grande
exec(open(f'{QUI}/sedia.py').read().split('\narea(')[0])
liscio('pelle','#6a2019',.36,macchie=.22,vernice=.35,bump=.12,scala=6)
for o in S.objects:
    for i,m in enumerate(o.data.materials):
        if m.name.startswith('cuoio'): o.data.materials[i]=MAT['pelle']
schiena=list(S.objects); K=1.2
for o in schiena: o.matrix_world=Matrix.Translation(G(0,1.95,-1.2))@Matrix.Rotation(math.radians(-7),4,'X')@Matrix.Scale(K,4)@o.matrix_world
# il legno dello schienale prende la luce di taglio: qui più scuro, come nelle poltrone in fondo
for o in schiena:
    for i,m in enumerate(o.data.materials):
        if m.name.startswith('mogano'):
            n=m.copy(); n.name='scuro'; b=next(x for x in n.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); q=b.inputs['Base Color']; t=n.node_tree
            if q.links: h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Value'].default_value=.42; h.inputs['Saturation'].default_value=1.15; da=q.links[0].from_socket; t.links.new(da,h.inputs['Color']); t.links.new(h.outputs['Color'],q)
            b.inputs['Roughness'].links and t.links.remove(b.inputs['Roughness'].links[0]); b.inputs['Roughness'].default_value=.5; o.data.materials[i]=n
GRUPPI.clear()
def lungo(P):
    d=[0]
    for a,b in zip(P,P[1:]): d.append(d[-1]+math.dist(a,b))
    return d
def lungo_a(P,D,s):
    s=max(0,min(D[-1],s)); i=next(k for k in range(1,len(D)) if D[k]>=s-1e-9); t=(s-D[i-1])/(D[i]-D[i-1]); a,b=P[i-1],P[i]; n=(-(b[1]-a[1]),b[0]-a[0]); q=math.hypot(*n)
    return a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,n[0]/q,n[1]/q
def trapunta(P,z0,z1,pu,pv,alto,lato=1,NU=150,NV=170,orlo=.16):
    """pelle a rombi stesa lungo un profilo (x,y), da z0 a z1, con un bottone d'ottone a ogni incrocio"""
    D=lungo(P); L=D[-1]; W=z1-z0; bm=bmesh.new(); V={}
    def h(u,v):
        a=(u/pu+v/pv)*math.pi; b=(u/pu-v/pv)*math.pi; e=max(0,min(1,min(u,W-u)/orlo))*max(0,min(1,min(v,L-v)/orlo))
        return (abs(math.sin(a)*math.sin(b)))**.36*alto*e**.6
    for i in range(NU+1):
        for j in range(NV+1):
            u,v=i/NU*W,j/NV*L; x,y,nx,ny=lungo_a(P,D,v); q=h(u,v)*lato; V[i,j]=bm.verts.new(G(x+nx*q,y+ny*q,z0+u))
    for i in range(NU):
        for j in range(NV): bm.faces.new([V[i,j],V[i+1,j],V[i+1,j+1],V[i,j+1]])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); aggiungi(bm,'pelle',.5,tondo=True)
    for a in range(0,int(W/pu*2)+2):
        for b in range(0,int(L/pv*2)+2):
            if (a+b)%2: continue
            u,v=a*pu/2,b*pv/2
            if orlo<u<W-orlo and orlo<v<L-orlo:
                x,y,nx,ny=lungo_a(P,D,v); palla(x+nx*.02*lato,y+ny*.02*lato,z0+u,.05)
def palla(x,y,z,r,mat='ottone'):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=12,v_segments=8,radius=r); bmesh.ops.translate(bm,vec=G(x,y,z),verts=bm.verts); aggiungi(bm,mat,.5,tondo=True)
def borchie(P,z,passo=.17,r=.045):
    D=lungo(P); n=round(D[-1]/passo)
    for i in range(n+1): x,y,*_=lungo_a(P,D,D[-1]*i/n); palla(x,y,z,r)
# braccioli arrotolati: fianco dritto, ricciolo in cima, poi giù fino al cuscino
Z0,Z1,CX,CY,RG=-1.75,.95,1.72,2.72,.47
def braccio(s):
    giro=[(CX+RG*math.cos(a),CY+RG*math.sin(a)) for a in [math.radians(-38+k*(256/26)) for k in range(27)]]
    P=[(1.86,.62),(1.86,1.4),(1.86,2.2),(1.9,2.34)]+giro+[(1.3,2.3),(1.3,1.6)]
    P=[(s*x,y) for x,y in P]
    trapunta(P,Z0,Z1,.78,.86,.13,lato=-s)
    # la testata: pelle liscia col suo filo di borchie
    F=P+[(s*1.3,.62)]; F=F if s>0 else F[::-1]; cx,cy=s*1.58,1.9
    piatto(F,0,0,Z1,.12,'pelle',.07)
    B=[(cx+(x-cx)*.86,cy+(y-cy)*.93) for x,y in P]; borchie(B,Z1+.13)
    tornio(s*CX,CY,Z1+.12,[(0,.09),(.1,.075),(.15,.03),(.16,0)],'ottone',24,asse='Z')
# solo quello verso di noi: l'altro finirebbe dentro al tavolo
dietro=[*schiena]; braccio(-1)
# zoccolo di mogano e piedi torniti
box(0,.5,-.4,3.95,.26,3.0,'moganoX',.07,seg=3)
borchie([(-1.9,.7),(1.9,.7)],1.12); [palla(-1.99,.7,Z0+.1+i*.17,.045) for i in range(16)]
for x in (-1.75,1.75):
    for z in (-1.6,.85): tornio(x,0,z,[(0,0),(.13,0),(.17,.06),(.15,.12),(.2,.22),(.24,.3),(.2,.4),(0,.4)],'ottone' if z>0 else 'moganoY',24)
# cuscino e davanzale della seduta
dietro.append(box(0,2.0,-.3,2.55,.62,2.75,'pelle',.24,seg=6)); box(0,1.16,.82,2.6,1.1,.3,'pelle',.1,seg=4)
# girata verso il tavolo
for o in S.objects: o.matrix_world=Matrix.Rotation(math.radians(57),4,'Z')@o.matrix_world
area(3,9,6,5,4,620,(1,.76,.5),(0,2.5,0)); area(-7,5,3,3,5,330,(1,.66,.36),(0,2.5,0)); area(5,5,-6,3,5,420,(1,.6,.28),(0,3,0)); area(-1,3,12,8,6,130,(.62,.78,.85),(0,2,0))
c=bpy.data.cameras.new('s'); c.type='ORTHO'; c.ortho_scale=7.4; o=bpy.data.objects.new('s',c); S.collection.objects.link(o); a=math.radians(9); o.location=G(0,3.25+math.sin(a)*20,math.cos(a)*20); o.rotation_euler=(math.pi/2-a,0,0); S.camera=o
S.world=None; S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=LATO; S.cycles.samples=CAMP
S.render.filepath=f'{QUI}/uscita/poltrona-tutta.png'; bpy.ops.render.render(write_still=True)
# davanti a chi siede: bracciolo verso di noi, testata e zoccolo. Schienale e cuscino fanno solo da sagoma
for o in dietro: o.is_holdout=True
S.render.filepath=f'{QUI}/uscita/poltrona-davanti.png'; bpy.ops.render.render(write_still=True)
