"""lo schienale della poltrona da gioco: velluto trapuntato, cornice di mogano, borchie d'ottone"""
import os; QUI=os.path.dirname(os.path.abspath(__file__)); exec(open(f'{QUI}/sala.py').read())
for o in list(S.objects): bpy.data.objects.remove(o)
GRUPPI.clear(); GR='retro'
W2,H2=2.5,2.9
def sag(w,h,f=.5,n=28): # spalle tonde
    P=[(-w/2,0),(w/2,0)]; r=w/2
    return P+[(math.copysign(abs(math.cos(a))**.72,math.cos(a))*r,h-r*f+math.sin(a)**.8*r*f if math.sin(a)>0 else h-r*f) for a in [i/n*math.pi for i in range(n+1)]]
piatto(sag(W2,H2),0,0,-.1,.26,'moganoY',.09,[[(x*.80,y*.87+.12) for x,y in sag(W2,H2)][::-1]])
# imbottitura trapuntata
N=90; bm=bmesh.new(); V={}
def dentro(x,y):
    w=W2*.41; 
    if abs(x)>w or y<.05: return 0
    top=H2-.17-W2/2*.5; 
    if y<=top: return 1
    k=(y-top)/(W2/2*.47); return 1 if (abs(x)/w)**1.6+k**1.6<1 else 0
bott=[(x*.44+(.22 if j%2 else 0),.42+j*.38) for j in range(6) for x in range(-3,4)]
def alt(x,y):
    a=(x/.44+(y-.42)/.76)*math.pi; b=(x/.44-(y-.42)/.76)*math.pi
    e=max(0,min(1,(y-.05)/.3))*max(0,min(1,(W2*.41-abs(x))/.12)); top=H2-.17-W2/2*.5
    if y>top: k=(y-top)/(W2/2*.47); e*=max(0,min(1,(1-(abs(x)/(W2*.41))**1.6-k**1.6)/.35))
    return (abs(math.sin(a))*abs(math.sin(b)))**.35*.17*e**.6
for i in range(N+1):
    for j in range(N+1):
        x=(i/N-.5)*W2*.84; y=.06+j/N*(H2-.2); V[i,j]=bm.verts.new((x,-(-.14+alt(x,y)+.12*(1-(abs(x)/(W2*.42))**4)),y)) if dentro(x,y) else None
for i in range(N):
    for j in range(N):
        q=[V[i,j],V[i+1,j],V[i+1,j+1],V[i,j+1]]
        if all(q): bm.faces.new(q)
aggiungi(bm,'cuoio',.5,tondo=True)
for x,y in bott:
    if dentro(x*1.08,y+.12) and dentro(x*1.08,y-.05): tornio(x,y,-.03,[(0,.05),(.035,.04),(.05,0)],'ottone',12,asse='Z')
P=[(x*.86,y*.905+.09) for x,y in sag(W2,H2,n=44)]
for k in range(len(P)-1):
    a,b=P[k+1],P[(k+2)%len(P)]; n=max(1,round(math.dist(a,b)/.13))
    for i in range(n):
        x,y=a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n
        if y>.2: tornio(x,y,.09,[(0,.045),(.03,.035),(.042,0)],'ottone',10,asse='Z')
area(0,6.,4.,3,2,340,(1,.74,.46),(0,1.2,0)); area(-4,3,-2.6,1,4,260,(1,.6,.28),(0,1.5,0)); area(4,3,-2.6,1,4,260,(1,.6,.28),(0,1.5,0)); area(0,1,7,6,3,30,(.5,.75,.8),(0,1,0))
c=bpy.data.cameras.new('s'); c.type='ORTHO'; c.ortho_scale=3.2; o=bpy.data.objects.new('s',c); S.collection.objects.link(o); o.location=G(0,1.5,8); o.rotation_euler=(math.pi/2,0,0); S.camera=o
S.world=None; S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=640; S.cycles.samples=64; S.render.filepath=f'{QUI}/uscita/sedia.png'; bpy.ops.render.render(write_still=True)
