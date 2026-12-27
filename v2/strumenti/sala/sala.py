"""La sala della Bisca, costruita e illuminata in Blender. Coordinate del gioco (x destra, y alto, z verso chi gioca)."""
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix
R = random.Random(7)
PAV, MURO, PIANO = -3.4, -17.0, -0.5
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
def G(x, y, z): return Vector((x, -z, y))
def rgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v / 12.92) if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c) + (1,)

# ---------------------------------------------------------------- materiali
MAT = {}
def nodi(nome):
    m = bpy.data.materials.new(nome); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    return m, n, l, n['Principled BSDF']
def tono(n, l):
    a = n.new('ShaderNodeAttribute'); a.attribute_name = 'tono'; return a
def legno(nome, chiaro, scuro, asse, ruv=.38, vernice=.35, scala=1.0, usura=.0):
    """venature lunghe lungo l'asse, macchie larghe, un filo di vernice"""
    m, n, l, b = nodi(nome)
    co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); l.new(co.outputs['Object'], mp.inputs['Vector'])
    k = [3.2 * scala] * 3; k[asse] = .22 * scala; mp.inputs['Scale'].default_value = k
    at = tono(n, l)
    # ogni asse di legno ha le sue venature: il tono sposta il disegno
    ad = n.new('ShaderNodeVectorMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = (37, 53, 71)
    l.new(at.outputs['Color'], ad.inputs[0]); l.new(mp.outputs['Vector'], ad.inputs[2])
    n1 = n.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 2.2; n1.inputs['Detail'].default_value = 7; n1.inputs['Roughness'].default_value = .62; n1.inputs['Distortion'].default_value = 1.1
    l.new(ad.outputs[0], n1.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .33; r.color_ramp.elements[1].position = .68
    r.color_ramp.elements[0].color = rgb(scuro); r.color_ramp.elements[1].color = rgb(chiaro); l.new(n1.outputs['Fac'], r.inputs['Fac'])
    hs = n.new('ShaderNodeHueSaturation'); mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .62; mr.inputs['To Max'].default_value = 1.3
    l.new(at.outputs['Fac'], mr.inputs['Value']); l.new(mr.outputs[0], hs.inputs['Value']); l.new(r.outputs[0], hs.inputs['Color'])
    # spigoli consumati, piu' chiari
    fi = n.new('ShaderNodeAttribute'); fi.attribute_name = 'filo'; e = n.new('ShaderNodeMath'); e.operation = 'MULTIPLY'; e.inputs[1].default_value = .3; l.new(fi.outputs['Fac'], e.inputs[0])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(e.outputs[0], mx.inputs['Factor']); l.new(hs.outputs[0], mx.inputs['A']); c = Vector(rgb(chiaro)[:3]) * 1.9; mx.inputs['B'].default_value = (*c, 1)
    l.new(mx.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = ruv; b.inputs['Coat Weight'].default_value = vernice; b.inputs['Coat Roughness'].default_value = .22
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .28; bp.inputs['Distance'].default_value = .03; l.new(n1.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    MAT[nome] = m
def liscio(nome, colore, ruv=.5, metallo=0., macchie=.25, vernice=0., bump=.0, scala=3.):
    m, n, l, b = nodi(nome); at = tono(n, l)
    co = n.new('ShaderNodeTexCoord'); n1 = n.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = scala; n1.inputs['Detail'].default_value = 6; l.new(co.outputs['Object'], n1.inputs['Vector'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7; mr.inputs['To Min'].default_value = 1 - macchie; mr.inputs['To Max'].default_value = 1 + macchie; l.new(n1.outputs['Fac'], mr.inputs['Value'])
    hs = n.new('ShaderNodeHueSaturation'); hs.inputs['Color'].default_value = rgb(colore); l.new(mr.outputs[0], hs.inputs['Value']); l.new(hs.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = ruv; b.inputs['Metallic'].default_value = metallo; b.inputs['Coat Weight'].default_value = vernice; b.inputs['Coat Roughness'].default_value = .15
    if bump:
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .04; l.new(n1.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    MAT[nome] = m
def tinto(nome, ruv=.25, trasp=0., vernice=.6, forza=1.):
    """il colore lo decide ogni pezzo (attributo colore)"""
    m, n, l, b = nodi(nome); a = n.new('ShaderNodeAttribute'); a.attribute_name = 'colore'; l.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = ruv; b.inputs['Coat Weight'].default_value = vernice; b.inputs['Coat Roughness'].default_value = .08
    if trasp:
        tr = n.new('ShaderNodeBsdfTranslucent'); l.new(a.outputs['Color'], tr.inputs['Color']); mx = n.new('ShaderNodeMixShader'); mx.inputs[0].default_value = trasp
        l.new(b.outputs[0], mx.inputs[1]); l.new(tr.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], n['Material Output'].inputs['Surface'])
    MAT[nome] = m
def luce(nome, colore, forza):
    m, n, l, b = nodi(nome); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = rgb(colore); e.inputs[1].default_value = forza; l.new(e.outputs[0], n['Material Output'].inputs['Surface']); MAT[nome] = m

NOCE = ('#6d4128', '#331a0e')
for i, a in enumerate('XZY'):  # X lungo il banco, Z in profondita', Y in piedi (assi di Blender: x, y=-z, z=y)
    legno('noce' + a, *NOCE, i)
    legno('mogano' + a, '#5d2c1c', '#2a110a', i, ruv=.3, vernice=.5)
legno('assito', '#6a4a33', '#33211a', 1, ruv=.42, vernice=.25)
liscio('verde', '#23443a', .5, macchie=.18, vernice=.25, bump=.08)
liscio('intonaco', '#4a4a3d', .9, macchie=.3, bump=.25, scala=1.6)
liscio('ottone', '#c98f45', .27, 1., .2)
liscio('ottonescuro', '#8a5f2c', .4, 1., .3)
liscio('ferro', '#3a342e', .4, .7)
liscio('rame', '#a9552f', .25, 1., .2)
liscio('cuoio', '#5a1c1b', .42, macchie=.3, vernice=.2, bump=.15, scala=7)
liscio('smalto', '#2f6b52', .25, macchie=.1, vernice=.8)
liscio('cuoioverde', '#234032', .42, macchie=.3, vernice=.2, bump=.15, scala=7)
liscio('marmo', '#8c8172', .18, macchie=.35, vernice=.5, scala=1.4)
liscio('porcellana', '#d9cdb8', .2, macchie=.05, vernice=.6)
liscio('specchio', '#3d4038', .12, 1., .3, scala=1.)
liscio('carta', '#c9b48c', .8, macchie=.15)
tinto('vetro', .1, .55); tinto('dipinto', .5, 0, .2)
luce('lampadina', '#ffdba0', 30.); luce('opale', '#ffcf8c', 5.)
# vetro opalino acceso da sotto le mensole: ogni ripiano ha la sua striscia di luce
def ambra():
    m, n, l, b = nodi('ambra'); co = n.new('ShaderNodeTexCoord'); sx = n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'], sx.inputs[0])
    r = n.new('ShaderNodeValToRGB'); E = r.color_ramp.elements; E[0].position = 0; E[1].position = 1
    mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0; mr.inputs['From Max'].default_value = 6; l.new(sx.outputs['Z'], mr.inputs['Value']); l.new(mr.outputs[0], r.inputs[0])
    def el(p, v):
        e = E.new(p); e.color = (v, v, v, 1)
    E[0].color = (.9,) * 3 + (1,); E[1].color = (.1,) * 3 + (1,)
    for y0, y1 in ((.18, 1.66), (1.78, 3.2), (3.32, 5.5)): el(y0 / 6, .95); el((y0 + (y1 - y0) * .45) / 6, .34); el(y1 / 6, .14)
    n0 = n.new('ShaderNodeTexNoise'); n0.inputs['Scale'].default_value = 1.1; l.new(co.outputs['Object'], n0.inputs['Vector'])
    c = n.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color = rgb('#d9701f'); c.color_ramp.elements[1].color = rgb('#ffb45a'); l.new(r.outputs[0], c.inputs[0])
    ml = n.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; l.new(r.outputs[0], ml.inputs[0]); a2 = n.new('ShaderNodeMapRange'); a2.inputs['To Min'].default_value = 1.1; a2.inputs['To Max'].default_value = 2.5; l.new(n0.outputs['Fac'], a2.inputs['Value']); l.new(a2.outputs[0], ml.inputs[1])
    e = n.new('ShaderNodeEmission'); l.new(c.outputs[0], e.inputs[0]); l.new(ml.outputs[0], e.inputs[1]); l.new(e.outputs[0], n['Material Output'].inputs['Surface']); MAT['ambra'] = m
ambra()
# mattoni: la parete dietro a tutto
def mattoni():
    m, n, l, b = nodi('mattoni'); co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0); l.new(co.outputs['Object'], mp.inputs['Vector'])
    t = n.new('ShaderNodeTexBrick'); t.inputs['Scale'].default_value = 1; t.inputs['Brick Width'].default_value = 1.15; t.inputs['Row Height'].default_value = .4; t.inputs['Mortar Size'].default_value = .035; t.inputs['Mortar Smooth'].default_value = .5; t.inputs['Bias'].default_value = -.1
    t.inputs['Color1'].default_value = rgb('#6b3a2b'); t.inputs['Color2'].default_value = rgb('#40241c'); t.inputs['Mortar'].default_value = rgb('#2b211c')
    n0 = n.new('ShaderNodeTexNoise'); n0.inputs['Scale'].default_value = 1.4; n0.inputs['Detail'].default_value = 8; l.new(co.outputs['Object'], n0.inputs['Vector'])
    ad = n.new('ShaderNodeVectorMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = (.05, .05, .05); l.new(n0.outputs['Color'], ad.inputs[0]); l.new(mp.outputs['Vector'], ad.inputs[2]); l.new(ad.outputs[0], t.inputs['Vector'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7; mr.inputs['To Min'].default_value = .6; mr.inputs['To Max'].default_value = 1.35; l.new(n0.outputs['Fac'], mr.inputs['Value'])
    hs = n.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .85; l.new(t.outputs['Color'], hs.inputs['Color']); l.new(mr.outputs[0], hs.inputs['Value']); l.new(hs.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .85
    b1 = n.new('ShaderNodeBump'); b1.invert = True; b1.inputs['Strength'].default_value = .8; b1.inputs['Distance'].default_value = .08; l.new(t.outputs['Fac'], b1.inputs['Height'])
    b2 = n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .35; b2.inputs['Distance'].default_value = .05; l.new(n0.outputs['Fac'], b2.inputs['Height']); l.new(b1.outputs[0], b2.inputs['Normal']); l.new(b2.outputs[0], b.inputs['Normal'])
    MAT['mattoni'] = m
mattoni()

# ---------------------------------------------------------------- pezzi
GRUPPI = {}
GR = 'retro'
def aggiungi(bm, mat, t=None, col=None, tondo=False):
    if GR != 'retro': bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
    t = R.random() if t is None else t
    a = me.color_attributes.new('tono', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', [t, t, t, 1] * len(me.vertices))
    c = rgb(col) if col else (1, 1, 1, 1)
    a = me.color_attributes.new('colore', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', list(c) * len(me.vertices))
    a = me.color_attributes.new('filo', 'FLOAT_COLOR', 'CORNER'); k = []
    for p in me.polygons:
        f = 0. if tondo or max(abs(x) for x in p.normal) > .985 else 1.
        k += [f, f, f, 1.] * p.loop_total
    a.data.foreach_set('color', k)
    if tondo: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new('p', me); S.collection.objects.link(o); me.materials.append(MAT[mat]); GRUPPI.setdefault(GR, []).append(o)
    return o
def box(x, y, z, w, h, d, mat, sm=.05, t=None, ry=0., rx=0., rz=0., seg=2, col=None):
    """centro e misure in coordinate del gioco"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    sm = min(sm, w * .45, h * .45, d * .45); seg = 1 if sm <= .036 else seg
    if sm > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=sm, segments=seg, profile=.5, affect='EDGES')
    M = Matrix.Translation(G(x, y, z)) @ Matrix.Rotation(ry, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Y')
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts); return aggiungi(bm, mat, t, col, tondo=False)
def tornio(x, y, z, prof, mat, seg=20, col=None, giu=False, asse='Y', s=1., t=None):
    bm = bmesh.new(); giri = []
    for r, h in prof:
        giri.append([bm.verts.new((math.cos(i / seg * math.tau) * r * s, math.sin(i / seg * math.tau) * r * s, h * s)) for i in range(seg)] if r > 1e-4 else [bm.verts.new((0, 0, h * s))])
    for a, b in zip(giri, giri[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    M = Matrix.Translation(G(x, y, z))
    if asse == 'X': M = M @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    if asse == 'Z': M = M @ Matrix.Rotation(math.pi / 2, 4, 'X')
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts); return aggiungi(bm, mat, t, col, tondo=True)
def tubo(x, y, z, r, lungo, mat, asse='X', seg=14):
    return tornio(x, y, z, [(0, -lungo / 2), (r, -lungo / 2), (r, lungo / 2), (0, lungo / 2)], mat, seg, asse=asse)
def anello(x, y, z, r, g, mat, asse='Z', seg=40, tubi=8):
    bm = bmesh.new(); V = [[bm.verts.new(((r + g * math.cos(b)) * math.cos(a), (r + g * math.cos(b)) * math.sin(a), g * math.sin(b))) for b in [k / tubi * math.tau for k in range(tubi)]] for a in [i / seg * math.tau for i in range(seg)]]
    for i in range(seg):
        for k in range(tubi): bm.faces.new((V[i][k], V[(i + 1) % seg][k], V[(i + 1) % seg][(k + 1) % tubi], V[i][(k + 1) % tubi]))
    M = Matrix.Translation(G(x, y, z)) @ (Matrix.Rotation(math.pi / 2, 4, 'X') if asse == 'Z' else Matrix.Identity(4)); bmesh.ops.transform(bm, matrix=M, verts=bm.verts); return aggiungi(bm, mat, tondo=True)
def piatto(punti, x, y, z, sp, mat, sm=.04, buchi=()):
    """sagoma piatta (nel piano x-y del gioco) con spessore"""
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = sp / 2; cu.bevel_depth = sm; cu.bevel_resolution = 2
    for P in (punti, *buchi):
        s = cu.splines.new('POLY'); s.points.add(len(P) - 1); s.use_cyclic_u = True
        for q, (a, b) in zip(s.points, P): q.co = (a, b, 0, 1)
    o = bpy.data.objects.new('c', cu); S.collection.objects.link(o); d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d)); bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.transform(bm, matrix=Matrix.Translation(G(x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts); return aggiungi(bm, mat)
def arco(w, h, giu=0., n=20):
    """porta ad arco ribassato, base a y=giu"""
    r = w / 2; f = r * .42
    return [(-r, giu), (r, giu)] + [(math.cos(a) * r, h - f + math.sin(a) * f) for a in [i / n * math.pi for i in range(n + 1)]]
def pannello(x, y, z, w, h, mat_c, mat_p, a='X'):
    """riquadro a cornice con lo specchio bombato"""
    c = .17
    for s in (-1, 1):
        box(x + s * (w / 2 - c / 2), y, z, c, h, .16, mat_c + 'Y', .035); box(x, y + s * (h / 2 - c / 2), z, w - 2 * c, c, .15, mat_c + 'X', .035)
    box(x, y, z - .05, w - 2 * c, h - 2 * c, .06, mat_p, 0); box(x, y, z, w - 2 * c - .22, h - 2 * c - .22, .13, mat_p, .06, seg=3)
BOTT = [[(0, 0), (.2, 0), (.215, .03), (.215, .58), (.19, .67), (.085, .78), (.07, .84), (.07, 1)], [(0, 0), (.25, 0), (.265, .03), (.265, .6), (.24, .68), (.1, .74), (.085, .8), (.085, .97)],
        [(0, 0), (.18, 0), (.24, .1), (.25, .3), (.2, .48), (.1, .64), (.075, .74), (.075, .98)], [(0, 0), (.17, 0), (.18, .03), (.18, .5), (.07, .7), (.06, 1.02)]]
VETRI = ['#2f6b3a', '#b9701f', '#7d231a', '#2b5a49', '#c98f2e', '#5f3d1a', '#a39a72', '#8a4a16', '#3b5e2c']
def bottiglia(x, y, z, s=1.):
    k = R.randrange(4); h = R.uniform(1.0, 1.28) * s
    p = BOTT[k]; tornio(x, y, z, p, 'vetro', 14, R.choice(VETRI), s=h)
    r = max(a for a, b in p[2:5]) * 1.012; lo, hi = [(.16, .46), (.16, .48), (.14, .32), (.14, .42)][k]
    tornio(x, y, z, [(r, lo), (r, hi)], 'dipinto', 14, R.choice(['#d8c49a', '#b89554', '#cfc3a2', '#7d2a20', '#2e4a3a']), s=h)
    tornio(x, y, z, [(0, 1.09), (.08, 1.09), (.085, .97), (.0, .97)] if k != 1 else [(0, 1.08), (.1, 1.08), (.1, .96), (0, .96)], 'dipinto', 10, R.choice(['#2a1712', '#8a6334', '#6d1f18']), s=h)
def bicchiere(x, y, z, s=1.):
    tornio(x, y, z, [(0, 0), (.13, 0), (.17, .42), (.155, .42), (.12, .04), (0, .04)], 'vetro', 12, '#8d8a74', s=s)
def lampada_sospesa(x, y, z, filo=8.):
    tubo(x, y + filo / 2 + .5, z, .03, filo, 'ferro', 'Y', 6)
    tornio(x, y, z, [(.12, .62), (.2, .5), (.24, .36), (.62, .22), (.98, -.08), (1.02, -.16), (.97, -.16), (.6, .14), (.2, .3)], 'smalto', 28)
    anello(x, y - .16, z, 1.0, .035, 'ottone', 'Y', 40, 6); tornio(x, y, z, [(0, .7), (.13, .66), (.13, .5), (0, .5)], 'ottone', 14)
    tornio(x, y - .02, z, [(0, .24), (.17, .12), (.2, -.02), (.12, -.15), (0, -.19)], 'lampadina', 14)
    l = bpy.data.lights.new('l', 'SPOT'); l.energy = 2100; l.color = (1., .69, .4); l.spot_size = 2.35; l.spot_blend = .8; l.shadow_soft_size = .3
    o = bpy.data.objects.new('l', l); o.location = G(x, y - .3, z); S.collection.objects.link(o)

# ---------------------------------------------------------------- parete e retrobanco
box(0, 4.6, MURO - .25, 54, 16, .5, 'mattoni', 0)
# mobile basso del retrobanco, con le antine
ZR = MURO + .85
box(0, -1.75, ZR - .1, 40, 3.3, 1.3, 'noceX', .03)
for i in range(16): pannello(-18 + i * 2.4, -1.7, ZR + .6, 2.2, 2.7, 'noce', 'verde')
box(0, .02, ZR + .08, 40.4, .2, 1.95, 'marmo', .06, seg=3)
box(0, -.14, ZR + .1, 40.2, .1, 1.8, 'ottonescuro', .02)
# la parte centrale: boiserie sotto l'insegna
box(0, 1.35, MURO + .12, 9.4, 2.5, .24, 'noceX', .03)
for x in (-3.1, 0, 3.1): pannello(x, 1.35, MURO + .32, 2.9, 2.2, 'mogano', 'verde')
box(0, 2.72, MURO + .3, 9.6, .22, .6, 'mogano' + 'X', .06, seg=3)
# tre scaffali ad arco per lato, con la luce ambra dietro alle bottiglie
LW, ALT = 3.7, 5.55
for lato in (-1, 1):
    for k in range(3):
        cx = lato * (6.75 + k * 4.25)
        A = arco(LW - .5, ALT - .55, .1); B = [(-LW / 2 - .28, -.02), (LW / 2 + .28, -.02), (LW / 2 + .28, ALT + .12), (-LW / 2 - .28, ALT + .12)]
        piatto(B, cx, .12, MURO + .86, .16, 'moganoY', .035, [A[::-1]])
        # fondo: vetro opalino acceso, piu' forte in basso
        box(cx, .12 + ALT / 2, MURO + .06, LW, ALT, .06, 'ambra', 0)
        for s in (-1, 1): box(cx + s * (LW / 2 + .02), .12 + ALT / 2, MURO + .45, .16, ALT, .8, 'moganoY', .02)
        for j, y in enumerate((.12, 1.72, 3.26)):
            if j: box(cx, y, MURO + .48, LW - .1, .11, .76, 'moganoX', .025); box(cx, y - .01, MURO + .88, LW - .42, .07, .05, 'ottone', .015)
            n = 7 if j < 2 else 6
            for i in range(n):
                if R.random() < .1: continue
                bottiglia(cx + (i - (n - 1) / 2) * (LW - 1.05) / (n - 1) + R.uniform(-.03, .03), y + .06, MURO + .55 + R.uniform(-.08, .1), 1.05 if j < 2 else .92)
        # chiave dell'arco
        box(cx, ALT + .0, MURO + .98, .42, .5, .16, 'ottonescuro', .05)
    for k in range(4):
        x = lato * (4.63 + k * 4.25)
        box(x, 2.95, MURO + .74, .5, 5.7, 1.0, 'noceY', .05); box(x, .34, MURO + .8, .66, .46, 1.12, 'noceY', .06); box(x, 5.6, MURO + .8, .66, .3, 1.12, 'noceY', .06)
        for d in (-.12, 0, .12): box(x + d, 2.95, MURO + 1.25, .05, 4.4, .05, 'ottonescuro', .02)
    box(lato * 11, 6.02, MURO + .75, 13.7, .32, 1.25, 'moganoX', .07, seg=3); box(lato * 11, 6.28, MURO + .85, 14, .2, 1.5, 'moganoX', .08, seg=3)
    tubo(lato * 11, 5.84, MURO + 1.38, .045, 13.5, 'ottone')
    # sopra la cornice: botti e bottiglioni
    for x, r in ((5.2, 0), (9.0, 1), (12.6, 0), (16.2, 1)):
        if r:
            tornio(lato * x, 6.98, MURO + .95, [(0, -.62), (.46, -.62), (.6, 0), (.46, .62), (0, .62)], 'assito', 24, asse='X')
            for d in (-.4, .4): tubo(lato * x + d, 6.98, MURO + .95, .555, .1, 'ferro', 'X', 24)
        else:
            for d in (-.35, .35): bottiglia(lato * x + d, 6.38, MURO + .95, 1.0)
# macchina del caffe': cilindro di rame e ottone con la cupola
def macchina(x, y, z):
    box(x, y + .16, z, 2.5, .3, 1.15, 'ferro', .06); box(x, y + 1.0, z, 2.3, .5, .85, 'rame', .16, seg=5); tubo(x, y + 1.42, z, .5, 2.15, 'rame', 'X', 28)
    for s in (-1, 1):
        anello(x + s * 1.02, y + 1.42, z, .5, .06, 'ottone', 'X'); 
        tubo(x + s * 1.12, y + 1.42, z, .42, .08, 'ottone', 'X', 24); box(x + s * 1.02, y + .6, z, .16, .7, .7, 'ottone', .05)
    for s in (-.6, .6):
        tubo(x + s, y + .78, z + .48, .15, .3, 'ottone', 'Y', 16); tubo(x + s, y + .66, z + .78, .05, .55, 'ferro', 'Z', 8)
        tornio(x + s, y + .32, z + .42, [(0, 0), (.09, 0), (.15, .2), (.12, .2), (.07, .03), (0, .03)], 'porcellana', 14)
    tornio(x, y + 1.85, z, [(.5, 0), (.52, .08), (.42, .3), (.2, .42), (.08, .46), (.1, .54), (.04, .64), (0, .66)], 'ottone', 24)
    for i in range(5): tornio(x - .95 + i * .16 if i < 2 else x + .55 + (i - 2) * .18, y + 1.86, z + .2, [(0, 0), (.08, 0), (.13, .18), (.1, .18), (0, .03)], 'porcellana', 12)
macchina(2.75, .12, ZR + .15)
# registratore di cassa
def cassa(x, y, z):
    box(x, y + .3, z, 1.5, .55, 1.05, 'moganoX', .05); box(x, y + .9, z - .12, 1.3, .75, .75, 'ottonescuro', .14, seg=4); box(x, y + 1.42, z - .2, 1.1, .4, .35, 'ottone', .1, seg=3); box(x, y + 1.44, z - .01, .8, .22, .05, 'carta', .01)
    for r in range(3):
        for c in range(6): tubo(x - .45 + c * .18, y + .62 + r * .17, z + .3 - r * .05, .055, .08, 'porcellana', 'Z', 10)
cassa(-2.9, .12, ZR + .1)
for i, x in enumerate((-1.35, -.95, -.55, .1, .5, .9)): bicchiere(x, .12, ZR + .35 + (i % 2) * .22, 1.15)
for x in (-1.15, -.75, .3, .7): bicchiere(x, .6, ZR + .46, 1.1)
tornio(-.2, .12, ZR, [(0, 0), (.36, 0), (.4, .06), (.12, .1), (.1, .4), (.42, .5), (.44, .56), (0, .52)], 'ottone', 24)
# i quattro semi: targhe intagliate
def giro(n, r, dx=0, dy=0): return [(dx + math.cos(i / n * math.tau) * r, dy + math.sin(i / n * math.tau) * r) for i in range(n)]
SEMI = [[[(-.95, 1.1), (.95, 1.1), (.8, .35), (.5, -.1), (.16, -.32), (.14, -.85), (.6, -1.1), (.6, -1.2), (-.6, -1.2), (-.6, -1.1), (-.14, -.85), (-.16, -.32), (-.5, -.1), (-.8, .35)]],
        [giro(40, 1.1), giro(36, .8)[::-1]], 
        [[(0, 1.35), (.2, 1.0), (.18, -.42), (.7, -.46), (.72, -.7), (.16, -.72), (.14, -1.05), (.24, -1.2), (0, -1.34), (-.24, -1.2), (-.14, -1.05), (-.16, -.72), (-.72, -.7), (-.7, -.46), (-.18, -.42), (-.2, 1.0)]],
        [[(-.26, 1.2), (.22, 1.26), (.42, .9), (.27, .3), (.58, .46), (.62, .32), (.28, -.02), (.24, -1.2), (-.2, -1.24), (-.25, -.3), (-.55, -.05), (-.62, -.2), (-.3, -.5), (-.34, .6)]]]
for i, x in enumerate((-13.3, -8.1, 8.1, 13.3)):
    y = 8.2
    tubo(x, y, MURO + .22, 1.42, .3, 'noceX', 'Z', 48); anello(x, y, MURO + .38, 1.4, .1, 'ottone', 'Z', 56, 10); tubo(x, y, MURO + .3, 1.24, .22, 'verde', 'Z', 48)
    piatto([(a * .8, b * .8) for a, b in SEMI[i][0]], x, y, MURO + .5, .1, 'ottone', .045, [[(a * .8, b * .8) for a, b in B] for B in SEMI[i][1:]])
    if i == 1: tornio(x, y, MURO + .46, [(0, .14), (.23, .12), (.34, 0)], 'ottone', 28, asse='Z')
# trave e perlinato in alto
box(0, 11.6, MURO + .4, 54, .7, 1.0, 'noceX', .08)
for x in range(-24, 25, 6): box(x, 11.9, MURO + 7, .7, .8, 15, 'noceZ', .07)
for x in (-15.2, -10.4, -5.2, 5.2, 10.4, 15.2): lampada_sospesa(x, 5.9, MURO + 3.9)

# ---------------------------------------------------------------- bancone (solo meta' destra: l'altra e' lo specchio)
GR = 'banco'
ZB = MURO + 4
box(10.2, PAV + 1.3, ZB, 21.6, 2.6, 1.5, 'noceX', .0)
for i in range(8): pannello(1.32 + i * 2.64, PAV + 1.42, ZB + .82, 2.2, 1.95, 'mogano', 'verde')
for i in range(9):
    x = i * 2.64
    box(x, PAV + 1.42, ZB + .86, .3, 2.2, .26, 'noceY', .05); box(x, PAV + 2.42, ZB + .92, .38, .22, .36, 'ottonescuro', .05)
box(10.2, PAV + .2, ZB + .84, 21.6, .4, .3, 'noceX', .05); box(10.2, PAV + 2.52, ZB + .9, 21.6, .16, .34, 'moganoX', .05)
box(10.2, PAV + 2.78, ZB + .08, 21.6, .24, 2.35, 'moganoX', .09, seg=4)
tubo(10.2, PAV + 2.66, ZB + 1.22, .05, 21.6, 'ottone')
tubo(10.2, PAV + .55, ZB + 1.45, .09, 21.6, 'ottone')
for i in range(8):
    x = 1.32 + i * 2.64
    tubo(x, PAV + .55, ZB + 1.2, .05, .5, 'ottonescuro', 'Z', 8); tornio(x, PAV + .55, ZB + 1.45, [(0, -.09), (.13, -.07), (.13, .07), (0, .09)], 'ottonescuro', 14, asse='X'); tubo(x, PAV + .27, ZB + 1.45, .05, .55, 'ottonescuro', 'Y', 8)
def sgabello(x, z, mat):
    tornio(x, PAV, z, [(0, 0), (.62, 0), (.64, .05), (.5, .12), (.16, .2), (.1, .5), (.1, 1.5), (.2, 1.62), (.55, 1.7), (.55, 1.76), (0, 1.76)], 'ottonescuro', 24)
    anello(x, PAV + .78, z, .42, .04, 'ottone', 'Y', 28, 6)
    for a in range(4): tubo(x + math.cos(a * math.pi / 2) * .2, PAV + .78, z + math.sin(a * math.pi / 2) * .2, .025, .42, 'ottone', 'X' if a % 2 == 0 else 'Z', 6)
    tornio(x, PAV + 1.72, z, [(0, 0), (.76, 0), (.84, .1), (.84, .22), (.74, .36), (.4, .44), (0, .45)], mat, 30); anello(x, PAV + 1.8, z, .84, .035, 'ottone', 'Y', 40, 6)
for i, x in enumerate((3.95, 7.25, 10.55, 13.85, 17.15)): sgabello(x, ZB + 2.35, 'cuoio' if i % 2 == 0 else 'cuoioverde')
# cose sul banco, lontane dal centro: li' passano il barista e il gatto
tornio(6.1, PIANO, ZB - .35, [(0, 0), (.5, 0), (.52, .05), (.1, .1), (.1, .3), (0, .3)], 'ottone', 24); tornio(6.1, PIANO + .3, ZB - .35, [(0, .52), (.05, .5), (.3, .4), (.42, .16), (.44, 0), (.4, 0), (.38, .15), (0, .46)], 'vetro', 24, '#a8743a')
for dx, dz in ((0, 0), (.42, .1), (.2, .38)): bicchiere(11.6 + dx, PIANO, ZB - .5 + dz, 1.1)
bottiglia(12.6, PIANO, ZB - .5, 1.05)

# ---------------------------------------------------------------- pavimento e lati (meta' destra)
GR = 'terra'
L = 1.05; x = -L / 2
while x < 24:
    z = 13.; 
    while z > MURO:
        lu = R.uniform(4, 8); a, b = max(MURO, z - lu), z
        box(x + L / 2, PAV - .06, (a + b) / 2, L - .025, .12, b - a - .025, 'assito', .018, seg=1); z -= lu
    x += L
TX, TZ = 18.5, 14.5
def tappeto():
    m, n, l, b = nodi('tappeto'); co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.vector_type = 'POINT'; mp.inputs['Scale'].default_value = (1 / TX, 1 / TZ, 1); mp.inputs['Location'].default_value = (.5, .5, 0); l.new(co.outputs['Object'], mp.inputs['Vector'])
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{QUI}/tappeto.png'); l.new(mp.outputs[0], t.inputs[0])
    n0 = n.new('ShaderNodeTexNoise'); n0.inputs['Scale'].default_value = 1.3; n0.inputs['Detail'].default_value = 9; n0.inputs['Roughness'].default_value = .7; l.new(co.outputs['Object'], n0.inputs['Vector'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7; mr.inputs['To Min'].default_value = .68; mr.inputs['To Max'].default_value = 1.18; l.new(n0.outputs['Fac'], mr.inputs['Value'])
    hs = n.new('ShaderNodeHueSaturation'); l.new(t.outputs[0], hs.inputs['Color']); l.new(mr.outputs[0], hs.inputs['Value']); l.new(hs.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .95; b.inputs['Sheen Weight'].default_value = .4; b.inputs['Sheen Roughness'].default_value = .5; MAT['tappeto'] = m
tappeto()
box(0, PAV + .05, 0, TX, .1, TZ, 'tappeto', .04)
for i in range(118): box(0 if 0 else (TX / 2 + .16), PAV + .02, -TZ / 2 + .12 + i * (TZ - .24) / 117, .34, .03, .035, 'carta', 0)
box(12.6, PAV - .16, -.5, 25.4, .1, 34, 'ferro', 0)
box(24.2, 4.6, -.5, .5, 16, 34, 'intonaco', 0)
box(23.9, -1.6, -.5, .3, 3.6, 34, 'noceZ', .02)
def pann_l(z):
    c = .17; w, h, x, y = 2.9, 3., 23.7, -1.6
    for s in (-1, 1): box(x, y, z + s * (w / 2 - c / 2), .16, h, c, 'moganoY', .035); box(x, y + s * (h / 2 - c / 2), z, .15, c, w - 2 * c, 'moganoZ', .035)
    box(x + .02, y, z, .13, h - 2 * c - .22, w - 2 * c - .22, 'verde', .06, seg=3)
for i in range(10): pann_l(-15 + i * 3.1)
box(23.65, .3, -.5, .6, .2, 34, 'moganoZ', .06, seg=3)
def tavolino(x, z):
    tornio(x, PAV, z, [(0, 0), (.95, 0), (.9, .1), (.3, .22), (.17, .5), (.15, 2.1), (.5, 2.3), (0, 2.3)], 'ferro', 24)
    tornio(x, PAV + 2.3, z, [(0, 0), (1.85, 0), (1.95, .05), (1.95, .15), (1.88, .2), (0, .2)], 'moganoX', 44); anello(x, PAV + 2.38, z, 1.95, .045, 'ottone', 'Y', 56, 6)
    tornio(x + .3, PAV + 2.5, z - .2, [(0, 0), (.2, 0), (.24, .3), (.2, .3), (.17, .05), (0, .05)], 'vetro', 16, '#b9701f'); tornio(x + .3, PAV + 2.56, z - .2, [(0, .22), (.05, .14), (.06, .05), (0, 0)], 'lampadina', 10)
    l = bpy.data.lights.new('c', 'POINT'); l.energy = 26; l.color = (1, .58, .26); l.shadow_soft_size = .12; o = bpy.data.objects.new('c', l); o.location = G(x + .3, PAV + 3.05, z - .2); S.collection.objects.link(o)
def sedia(x, z, ry):
    M = lambda dx, dz: (x + dx * math.cos(ry) + dz * math.sin(ry), z - dx * math.sin(ry) + dz * math.cos(ry))
    for dx in (-.5, .5):
        for dz in (-.5, .5): a, b = M(dx, dz); box(a, PAV + (.75 if dz > 0 else 1.55), b, .13, 1.5 if dz > 0 else 3.1, .13, 'noceY', .03, ry=ry)
    a, b = M(0, 0); box(a, PAV + 1.5, b, 1.2, .16, 1.2, 'cuoio', .07, ry=ry, seg=3)
    for y in (2.2, 2.7): a, b = M(0, -.5); box(a, PAV + y, b, .95, .22, .09, 'noceX', .03, ry=ry)
for x, z in ((15.6, -7.8), (18.6, .4)):
    tavolino(x, z); sedia(x - 2.5, z + .9, 1.9); sedia(x + 1.9, z + 2., 3.6)

# ---------------------------------------------------------------- luci
def area(x, y, z, w, h, e, col, verso):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = w; l.size_y = h; l.energy = e; l.color = col
    o = bpy.data.objects.new('a', l); o.location = G(x, y, z); d = G(*verso) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
# la lampada del tavolo da gioco
l = bpy.data.lights.new('t', 'SPOT'); l.energy = 5200; l.color = (1, .74, .46); l.spot_size = 1.75; l.spot_blend = .9; l.shadow_soft_size = 1.1; o = bpy.data.objects.new('t', l); o.location = G(0, 10.5, .5); S.collection.objects.link(o)
# faretto sul muro centrale (l'insegna la mette il gioco)
area(0, 10.6, MURO + 2.2, 6, .4, 700, (1, .72, .42), (0, 5, MURO))
area(2.75, 4.2, MURO + 3.2, 2.5, .5, 90, (1, .75, .48), (2.75, 1, MURO + 1)); area(-2.9, 4.2, MURO + 3.2, 2, .5, 45, (1, .75, .48), (-2.9, 1, MURO + 1))
# sera fresca che entra da davanti: solo un filo, stacca le ombre dal caldo
area(0, 11, 16, 34, 6, 2600, (.42, .66, .74), (0, 0, -12))
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.35, .5, .55, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .1

def camera(pos, look, fov, w, h, nome):
    c = bpy.data.cameras.new(nome); c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(fov); o = bpy.data.objects.new(nome, c); S.collection.objects.link(o)
    o.location = G(*pos); d = G(*look) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); o['w'], o['h'] = w, h; return o
CAM = {'menu': camera((-3.4, 5.2, 15.5), (-3.4, 2.7, 0), 34, 1440, 810, 'menu'), 'tavolo': camera((0, 9.6, 15.6), (0, .6, -.6), 34, 1440, 810, 'tavolo'),
       'tel': camera((0, 14.2, 15.6), (0, .4, 0), 34, 390, 844, 'tel'), 'casa': camera((0, 4.6, 20.5), (0, 3.15, 0), 34, 390, 844, 'casa')}
S.render.engine = 'CYCLES'; S.cycles.use_denoising = True; S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 4; S.cycles.glossy_bounces = 3; S.cycles.sample_clamp_indirect = 6
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
