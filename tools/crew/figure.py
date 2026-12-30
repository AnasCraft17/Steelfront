# ---------------------------------------------------------------- the clothes (draped, see above) and what is worn, in groups: base, and by army and post
def load(k): z = np.load(k + '.npz'); return M(z['v'], z['f'].tolist(), z['w'], z['c'])
def smst(x, a, b): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
tunic, sk, trous = load('tunic'), load('sk'), load('trous')
tunic = part(tunic, tunic.v[:, 1] > 2.12 - 9 * (np.abs(tunic.v[:, 0]) > 2.0))
q = smst(trous.v[:, 1], -0.75, -0.2); bt = BVHTree.FromPolygons([Vector(p) for p in tights.v], tights.f)
for i in np.nonzero(q > 0)[0]: r = bt.find_nearest(Vector(trous.v[i])); s_ = np.array(r[0]) + np.array(r[1].normalized()) * 0.05; trous.v[i] = trous.v[i] * (1 - q[i]) + s_ * q[i]
smooth(tunic, 2, 0.35); smooth(sk, 1, 0.5); G1 = np.array([1.0, 1.0, 1.0]); PC = {k: C[k] for k in C}
tunic.c = np.tile(C['tunic'], (len(tunic.v), 1)) * grime(tunic.v, 0.13); sk.c = np.tile(C['tunic'], (len(sk.v), 1)) * grime(sk.v, 0.13); trous.c = np.tile(C['trous'], (len(trous.v), 1)) * grime(trous.v, 0.16)
kn = np.exp(-((trous.v[:, 1] + 3.4) / 0.5) ** 2) * (trous.v[:, 2] > 0.2); trous.c *= (1 - 0.25 * kn)[:, None]
outer = join([tunic, sk])
soft = join([M(q.v.copy(), q.f, q.w, q.c) for q in (tunic, sk)]); smooth(soft, 30); soft.v += normals(soft.v, soft.f) * 0.05 # (what is worn lies on the folds, not in them)
