import sys
exec(open('p1.py').read()); exec(open('cloth.py').read())
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.gravity = (0, -9.81, 0)
def smst(x, a, b): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
def even(m, it=70):
    # the same surface with its points spread evenly (the open edges stay)
    bv = BVHTree.FromPolygons([Vector(q) for q in m.v], m.f); cnt = {}
    for f in m.f:
        for i in range(len(f)): k = (min(f[i], f[i - 1]), max(f[i], f[i - 1])); cnt[k] = cnt.get(k, 0) + 1
    fix = np.zeros(len(m.v), bool); fix[[a for k, c in cnt.items() if c == 1 for a in k]] = True; a, b, n = neigh(m)
    for i in range(it):
        s = np.zeros_like(m.v); np.add.at(s, a, m.v[b]); p = m.v + 0.6 * (s / n[:, None] - m.v); p[fix] = m.v[fix]; m.v = p
        if i % 10 == 9: m.v = np.array([q if fx else np.array(bv.find_nearest(Vector(q))[0]) for q, fx in zip(m.v, fix)])
    return m
def quadri(m, n):
    # the same surface in even quads
    o = mesh_ob('q', m); bpy.context.view_layer.objects.active = o; o.select_set(True); print(bpy.ops.object.quadriflow_remesh(target_faces=n, use_preserve_boundary=True, use_mesh_symmetry=False, seed=2)); me = o.data; v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3) * 10; f = [list(p.vertices) for p in me.polygons]; bpy.data.objects.remove(o)
    from mathutils.kdtree import KDTree
    kd = KDTree(len(m.v)); [kd.insert(Vector(q), i) for i, q in enumerate(m.v)]; kd.balance(); W = np.zeros((len(v), m.w.shape[1]))
    for i, q in enumerate(v):
        for _, j, d in kd.find_n(Vector(q), 4): W[i] += m.w[j] / (d + 0.02)
    print('quads', len(m.f), '->', len(f), flush=True); return M(v, f, W / W.sum(1, keepdims=True), m.c[0])
which = sys.argv[-1]; k = collider(tights); WY = 2.32
if which == 'tunic':
    tunic = quadri(tunic, 17000); smooth(tunic, 3); yy = tunic.v[:, 1]; xw = np.where(tunic.v[:, 0] > 0, 1, -1); hw_ = head('wrist.L'); dw = np.linalg.norm(tunic.v - np.stack([xw * hw_[0], np.full(len(yy), hw_[1]), np.full(len(yy), hw_[2])], 1), axis=1)
    pin = np.maximum.reduce([smst(yy, 6.45, 6.75) * (np.abs(tunic.v[:, 0]) < 1.2), (np.abs(yy - WY) < 0.16) * (np.abs(tunic.v[:, 0]) < 1.9), (yy < 1.6) * (np.abs(tunic.v[:, 0]) < 1.9) * 1.0, smst(-dw, -0.6, -0.4)]); m = drape(tunic, pin, 0.09, 32, 15, 1.2)
else:
    trous = quadri(trous, 9500); smooth(trous, 2); yt = trous.v[:, 1]; m = drape(trous, np.maximum(smst(yt, 1.5, 1.8), smst(-yt, 4.25, 4.45)), 0.08, 32, 15, 1.4)
    np.savez('trous.npz', v=m.v, w=m.w, c=m.c, f=np.array([list(q) for q in m.f])); collider(m, 0.005); sk = subdiv(even(sk, 40), 1); smooth(sk, 3); n = normals(sk.v, sk.f); sk.v += n * 0.08; m = drape(sk, smst(sk.v[:, 1], 2.0, 2.2), 0.05, 40, 15, 1.2); which = 'sk'
np.savez(which + '.npz', v=m.v, w=m.w, c=m.c, f=np.array([list(q) for q in m.f]))
