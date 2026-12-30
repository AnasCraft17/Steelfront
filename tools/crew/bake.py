# ---------------------------------------------------------------- fine model -> game model: fewer triangles, one texture sheet with colour, relief and gloss baked from the fine one
import time
exec(open('fig.py').read()); exec(open('rig.py').read()); exec(open('cloth.py').read()); from mathutils.kdtree import KDTree
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; T0 = time.time()
# kinds of stuff: how rough, and what the finest relief is like
KIND = {}
def kind(k, ms):
    for m in ms: KIND[id(m)] = k
kind('leather', [boots, *soles, *kit, *ys, *pouch, *holster, hands]); kind('skin', [hd]); kind('eye', eyes); kind('metal', buckle + small); kind('paint', trim + [modern[0]]); kind('rubber', modern[1:] + phones); kind('glass', gl_)
def smat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; N = T.nodes; L = T.links; P = N['Principled BSDF']; a = N.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; g = N.new('ShaderNodeNewGeometry')
    def noise_(sc, det=3, stretch=None):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = det; src = g.outputs['Position']
        if stretch: mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(src, mp.inputs['Vector']); src = mp.outputs[0]
        L.new(src, n.inputs['Vector']); return n.outputs[0]
    def mul(col, fac, lo, hi, f0=0.3, f1=0.7):
        r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = f0; r.inputs[2].default_value = f1; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi; L.new(fac, r.inputs[0]); x = N.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; L.new(col, x.inputs[0]); L.new(r.outputs[0], x.inputs['Scale']); return x.outputs[0]
    def bump(h, dist, prev=None): b = N.new('ShaderNodeBump'); b.inputs['Distance'].default_value = dist; b.inputs['Strength'].default_value = 1; L.new(h, b.inputs['Height']); prev and L.new(prev, b.inputs['Normal']); return b.outputs[0]
    c = a.outputs[0]; ro = 0.9; nr = None
    if name == 'cloth': c = mul(c, noise_(420, 2), 0.86, 1.12); c = mul(c, noise_(26, 4), 0.86, 1.1); c = mul(c, noise_(900, 1, (1, 0.12, 1)), 0.93, 1.06); nr = bump(noise_(900, 1), 0.0005, bump(noise_(70, 3), 0.0016)); ro = 0.93
    if name == 'leather': c = mul(c, noise_(30, 5), 0.65, 1.5); c = mul(c, noise_(300, 3), 0.85, 1.2); nr = bump(noise_(330, 3), 0.0006, bump(noise_(45, 3), 0.0014)); ro = 0.55
    if name == 'skin': c = mul(c, noise_(60, 4), 0.90, 1.08); c = mul(c, noise_(700, 2), 0.90, 1.08); nr = bump(noise_(800, 2), 0.0005, bump(noise_(170, 3), 0.0004)); ro = 0.58
    if name == 'paint': c = mul(c, noise_(40, 5), 0.82, 1.15); c = mul(c, noise_(380, 2), 0.9, 1.1); nr = bump(noise_(500, 2), 0.0004); ro = 0.7
    if name == 'rubber': c = mul(c, noise_(60, 4), 0.85, 1.15); nr = bump(noise_(420, 2), 0.0003); ro = 0.75
    if name == 'metal': ro = 0.4
    if name in ('eye', 'glass'): ro = 0.15
    P.inputs['Roughness'].default_value = ro
    if nr: L.new(nr, P.inputs['Normal'])
    e = N.new('ShaderNodeEmission'); L.new(c, e.inputs[0]); o = N['Material Output']; m['n'] = (e.name, P.name, o.name); return m
MS = {}
def setpass(emit):
    for m in MS.values(): e, p, o = m['n']; T = m.node_tree; T.links.new(T.nodes[e if emit else p].outputs[0], T.nodes[o].inputs['Surface'])
def obj(name, v, f, c, k=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(q) for q in v], [], [tuple(q) for q in f]); me.update(); a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([c, np.ones((len(c), 1))]).ravel()); o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    for q in me.polygons: q.use_smooth = True
    if k: MS.setdefault(k, None) or MS.__setitem__(k, smat(k)); me.materials.append(MS[k])
    return o
# how many triangles each thing gets (near); base things first
BUD = {id(tunic): 2300, id(sk): 420, id(trous): 900, id(boots): 760, id(hd): 1000, id(bala): 1250, id(hem): 420, id(hands): 1500, id(coll[-1]): 200, id(kit[0]): 190, id(hel): 640, id(sc[0]): 110, id(sc[1]): 110, id(sc[2]): 110, id(padded[0]): 330, id(cv): 330, id(cap[0]): 200, id(cap[1]): 160, id(cap[2]): 130, id(vest_[0]): 520}
for m in eyes: BUD[id(m)] = 150
LOWS, HIGH = {}, {}
def decim(name, v, f, n):
    # (sides both kept; thin things as they are when small enough)
    T = [[q[0], q[i], q[i + 1]] for q in f for i in range(1, len(q) - 1)]; o = obj(name, v, T, np.ones((len(v), 3)))
    if n < len(T):
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / len(T); d.use_symmetry = False; bpy.context.view_layer.objects.active = o
        with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', P); N = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', N); I = np.array([q.vertices[:] for q in me.polygons]); bpy.data.objects.remove(o); return P.reshape(-1, 3), N.reshape(-1, 3), I
parts_ = []; GN = list(GR); CLS = {}
for c_, ms in dict(j=[tunic, sk, *pock, *coll], b=boots_ if False else [boots, *soles], t=[trous], c=cap, h=[hel, *trim[1:]], m=[cv], p=padded, x=phones, v=vest_, k=[hd], n=[bala, hem, hands], s=sc, o=board, l=[*kit, *ys, *pouch, *holster], a=back).items():
    for m in ms: CLS[id(m)] = c_
for gn in GN:
    for m in GR[gn]:
        k = KIND.get(id(m), 'cloth'); v, w = rest(m); nT = sum(len(q) - 2 for q in m.f); n = BUD.get(id(m), max(16, min(nT, 120 if k in ('cloth', 'leather') else 90))); P, N, I = decim('l', v, m.f, n); kd = KDTree(len(v)); [kd.insert(Vector(q), i) for i, q in enumerate(v)]; kd.balance(); W = np.array([w[kd.find(Vector(q))[1]] for q in P])
        hm = subdiv(M(v, m.f, w, m.c), 1) if id(m) in (id(hd), id(hands)) else M(v, m.f, w, m.c); parts_.append(dict(g=gn, k=k, cl=CLS.get(id(m), 'x'), P=P, N=N, I=I, W=W, m=m, hv=hm.v, hf=hm.f, hc=hm.c))
far_ = []
for p in parts_:
    n = {id(tunic): 230, id(sk): 60, id(trous): 130, id(boots): 90, id(hd): 40, id(bala): 130, id(hem): 0, id(hands): 80, id(hel): 130, id(cv): 110, id(padded[0]): 999, id(cap[0]): 999, id(cap[1]): 999, id(cap[2]): 90, id(vest_[0]): 90}.get(id(p['m']), 0 if p['k'] in ('eye', 'metal', 'glass') or p['cl'] == 'o' else min(36 if p['cl'] == 'p' else 12 if p['cl'] in 'lv' else 18, len(p['I'])))
    if not n: continue
    v = p['hv']; w = p['W']; P0 = p['P'] - p['N'] * 0.010 * np.clip((p['P'][:, 1:2] - conv(EL)[1] - 0.02) / 0.02, 0, 1) if p['m'] is bala else p['P']; P, N, I = decim('f', P0, p['I'].tolist(), n); kd = KDTree(len(p['P'])); [kd.insert(Vector(q), i) for i, q in enumerate(p['P'])]; kd.balance(); W = np.array([w[kd.find(Vector(q))[1]] for q in P]); kc = KDTree(len(v)); [kc.insert(Vector(q), i) for i, q in enumerate(v)]; kc.balance(); far_.append(dict(g=p['g'], cl=p['cl'], P=P, N=N, I=I, W=W, c=np.array([np.mean([p['hc'][j] for _, j, _ in kc.find_n(Vector(q), 8)], 0) for q in P])))
print('low', {g: sum(len(p['I']) for p in parts_ if p['g'] == g) for g in GN}, round(time.time() - T0), flush=True)
# one sheet for all: the head and the hands larger on it
off = 0; AP, AI, AF = [], [], []
for i, p in enumerate(parts_): AP.append(p['P']); AI.append(p['I'] + off); AF += [i] * len(p['I']); off += len(p['P'])
AP, AI, AF = np.vstack(AP), np.vstack(AI), np.array(AF); lo = obj('all', AP, AI, np.ones((len(AP), 3))); bpy.context.view_layer.objects.active = lo; lo.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.0, area_weight=0.6); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
U = np.empty(len(AI) * 6); lo.data.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 3, 2); SZ = {id(hd): 3.6, id(bala): 1.5, id(hem): 1.3, id(hands): 1.35, id(boots): 0.8, id(trous): 0.85}
for m in eyes: SZ[id(m)] = 4.0
for i, p in enumerate(parts_): U[AF == i] *= SZ.get(id(p['m']), 1.25 if p['g'] in ('steel', 'padded', 'cap', 'modern') else 1.0)
lo.data.uv_layers[0].data.foreach_set('uv', U.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=0.0022, margin_method='FRACTION', shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); lo.data.uv_layers[0].data.foreach_get('uv', U := np.empty(len(AI) * 6)); U = U.reshape(-1, 3, 2); bpy.data.objects.remove(lo)
_a, _b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; a2 = np.abs(_a[:, 0] * _b[:, 1] - _a[:, 1] * _b[:, 0]).sum() / 2; print('uv used', round(a2, 3), round(time.time() - T0), flush=True)
RES = int(os.environ.get('RES', 2048)); IM = {}
for n_ in ('col', 'nor', 'rou', 'ao'): IM[n_] = bpy.data.images.new(n_, RES, RES, float_buffer=True, alpha=True); IM[n_].colorspace_settings.name = 'Non-Color'
bm = bpy.data.materials.new('bake'); bm.use_nodes = True; tx = bm.node_tree.nodes.new('ShaderNodeTexImage'); bm.node_tree.nodes.active = tx
SC.render.engine = 'CYCLES'; SC.cycles.device = 'CPU'; SC.cycles.use_denoising = False; w_ = bpy.data.worlds.new('w'); SC.world = w_; b_ = SC.render.bake; b_.use_selected_to_active = True; b_.use_clear = False; b_.margin = 5; b_.margin_type = 'EXTEND'
# things that touch each other are baked apart, else one is painted on the other
SETS = [[i for i, p in enumerate(parts_) if p['g'] == g and (id(p['m']) in map(id, s) if s is not None else True)] for g, s in [('base', [tunic]), ('base', [sk]), ('base', [trous]), ('base', [boots]), ('base', soles), ('base', [hd]), ('base', [bala]), ('base', [hem]), ('base', [hands]), ('base', eyes), ('steel', [hel]), ('padded', padded[:1]), ('modern', [cv]), ('cap', cap[:1]), ('base', coll), ('base', kit)]]
seen = {i for s in SETS for i in s}; rest_ = {}
for i, p in enumerate(parts_):
    if i not in seen: rest_.setdefault((p['g'], p['k'], i % 3), []).append(i)
SETS += list(rest_.values()); done = 0
for s in SETS:
    if not s: continue
    hs = [obj('h', parts_[i]['hv'], parts_[i]['hf'], parts_[i]['hc'], parts_[i]['k']) for i in s]; f = np.isin(AF, s); I = AI[f]; ids, inv = np.unique(I, return_inverse=True); L_ = obj('L', AP[ids], inv.reshape(-1, 3), np.ones((len(ids), 3))); uv = L_.data.uv_layers.new(name='uv'); uv.data.foreach_set('uv', U[f].ravel()); L_.data.materials.append(bm)
    bpy.ops.object.select_all(action='DESELECT'); [h.select_set(True) for h in hs]; L_.select_set(True); bpy.context.view_layer.objects.active = L_; big = any(id(parts_[i]['m']) in (id(tunic), id(trous), id(sk)) for i in s); shl = any(parts_[i]['m'] is q for i in s for q in (hel, padded[0], cv, cap[0])); b_.cage_extrusion = 0.012 if big else 0.007 if shl else 0.004; b_.max_ray_distance = 0.03 if big else 0.016 if shl else 0.012
    for n_, ty, em, spp in (('col', 'EMIT', 1, 4), ('nor', 'NORMAL', 0, 4), ('rou', 'ROUGHNESS', 0, 1), ('ao', 'AO', 0, 24)): tx.image = IM[n_]; setpass(em); SC.cycles.samples = spp; w_.light_settings.distance = 0.12; bpy.ops.object.bake(type=ty)
    for h in hs + [L_]: bpy.data.objects.remove(h)
print('baked', round(time.time() - T0), flush=True)
px = {}
for n_, im in IM.items(): q = np.empty(RES * RES * 4, 'f4'); im.pixels.foreach_get(q); px[n_] = q.reshape(RES, RES, 4)[::-1]
np.savez('baked.npz', **px); import pickle
pickle.dump(dict(far=far_, parts=[dict(g=p['g'], k=p['k'], cl=p['cl'], P=p['P'], N=p['N'], I=p['I'], W=p['W'], c=np.median(p['m'].c, 0)) for p in parts_], U=U, AF=AF, BONES=BONES, joints={k: np.round(conv(v), 4).tolist() for k, v in JT.items()}), open('low.pkl', 'wb')); print('done', round(time.time() - T0), flush=True)
