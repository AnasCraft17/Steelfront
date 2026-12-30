# ---------------------------------------------------------------- baked.npz + low.pkl -> crew.glb, crew_c.webp (colour), crew_n.webp (relief), crew_r.webp (gloss)
import numpy as np, pickle, json, struct, sys, os
from PIL import Image
D, OUT = sys.argv[1], sys.argv[2]; L = pickle.load(open(D + '/low.pkl', 'rb')); Z = np.load(D + '/baked.npz')
for p in L['parts'] + L['far']:
    if p['g'] == 'cap' and p['cl'] == 'x' or p['g'] == 'cap' and p.get('k') == 'rubber': p['g'] = 'phones'; p['cl'] = 'x'
RES = Z['col'].shape[0]; cov = Z['col'][..., 3] > 0; srgb = lambda a: np.clip(np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055), 0, 1)
def spread(a):
    # colour of the nearest filled place in the gaps (no dark seams in the smaller mip levels)
    a = a.copy(); m = np.abs(Z['nor'][..., :3]).sum(2) > 0.01; k = m.astype('f4')[..., None]; pyr = [(a * k, k)]
    while pyr[-1][0].shape[0] > 1: x, w = pyr[-1]; f = lambda q: q.reshape(q.shape[0] // 2, 2, q.shape[1] // 2, 2, -1).sum((1, 3)); pyr.append((f(x), f(w)))
    low = pyr[-1][0] / np.maximum(pyr[-1][1], 1e-6)
    for x, w in pyr[-2::-1]: low = low.repeat(2, 0).repeat(2, 1); low = np.where(w > 0, x / np.maximum(w, 1e-6), low)
    return low
ao = Z['ao'][..., :1]; c = srgb(spread(Z['col'][..., :3] * (0.22 + 0.78 * np.clip(ao * 1.08, 0, 1)))); n = Z['nor'][..., :3].copy(); v = n * 2 - 1; bad = v[..., 2] < 0.25; n[bad] = [0.5, 0.5, 1]; n = spread(n); r = spread(Z['rou'][..., :3])
im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')); im(c).save(OUT + '/crew_c.webp', quality=86, method=6); im(n).save(OUT + '/crew_n.webp', quality=84, method=6); im(r).resize((512, 512), Image.BOX).convert('L').convert('RGB').save(OUT + '/crew_r.webp', quality=70, method=6)
CL = 'xjbtchmpvksolan'; bin_, views, accs, meshes, groups = b'', [], [], [], {}
def acc(a, ct, ty, norm=False, target=34962):
    global bin_; a = np.ascontiguousarray(a); raw = a.tobytes(); raw += b'\0' * (-len(raw) % 4); views.append(dict(buffer=0, byteOffset=len(bin_), byteLength=len(raw), target=target)); bin_ += raw; d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a.ravel()) if ty == 'SCALAR' else len(a), type=ty)
    if norm: d['normalized'] = True
    if ty == 'VEC3' and ct == 5126: d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    accs.append(d); return len(accs) - 1
def build(name, parts, uv):
    order = []; [order.append(p['g']) for p in parts if p['g'] not in order]; VV, I_, o, G = [[] for _ in range(6)], [], 0, {}
    for g in order:
        s = sum(len(i) for i in I_)
        for q, p in enumerate(parts):
            if p['g'] != g: continue
            if uv: U = L['U'][L['AF'] == q]; ky = np.hstack([p['I'].reshape(-1, 1), np.round(U.reshape(-1, 2) * 16384)]); k, first, inv = np.unique(ky, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); vi = p['I'].reshape(-1)[first]; tex = U.reshape(-1, 2)[first] * [1, -1] + [0, 1]; col = np.ones((len(vi), 3))
            else: vi = np.arange(len(p['P'])); inv = p['I'].ravel(); tex = np.zeros((len(vi), 2)); col = p['c']
            for a, b in zip(VV, (p['P'][vi], p['N'][vi], tex, np.hstack([np.clip(col, 0, 1), np.full((len(vi), 1), CL.index(p['cl']) / 255)]), p['W'][vi])): a.append(b)
            I_.append(inv + o); o += len(vi)
        G[g] = [int(s), int(sum(len(i) for i in I_) - s)]
    P, N, T, C, W = [np.vstack(a) for a in VV[:5]]; I = np.concatenate(I_); top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1, keepdims=True); q = np.floor(tw * 255 + 0.5).astype(int); q[:, 0] += 255 - q.sum(1); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    at = dict(POSITION=acc(P.astype('<f4'), 5126, 'VEC3'), NORMAL=acc(np.hstack([np.round(N * 127), np.zeros((len(N), 1))]).astype('i1'), 5120, 'VEC4', True), COLOR_0=acc(np.round(np.hstack([C[:, :3], C[:, 3:]]) * 255).astype('u1'), 5121, 'VEC4', True), JOINTS_0=acc(top.astype('u1'), 5121, 'VEC4'), WEIGHTS_0=acc(q.astype('u1'), 5121, 'VEC4', True))
    if uv: at['TEXCOORD_0'] = acc(np.round(np.clip(T, 0, 1) * 65535).astype('<u2'), 5123, 'VEC2', True)
    assert len(P) < 65536; meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=acc(I.astype('<u2'), 5123, 'SCALAR', target=34963))])); groups[name] = G; print(name, len(P), 'verts', len(I) // 3, 'tris', G)
build('near', L['parts'], True); build('far', L['far'], False)
ex = dict(bones=L['BONES'], joints=L['joints'], groups=groups, classes=CL)
js = json.dumps(dict(asset=dict(version='2.0', generator='steelfront build_crew'), scene=0, scenes=[dict(nodes=[0, 1], extras=ex)], nodes=[dict(name='near', mesh=0), dict(name='far', mesh=1)], meshes=meshes, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(bin_))])).encode(); js += b' ' * (-len(js) % 4)
open(OUT + '/crew.glb', 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(bin_)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(bin_)) + b'BIN\0' + bin_)
print({f: os.path.getsize(OUT + '/' + f) for f in ('crew.glb', 'crew_c.webp', 'crew_n.webp', 'crew_r.webp')})
