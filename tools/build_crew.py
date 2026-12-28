# Builds the crew figures (assets/models/crew.glb): a WW2-style field uniform with steel helmet, with a small rig that js/crew.js moves.
# Body, skeleton and skin weights: MakeHuman base mesh and targets (assets are CC0 1.0, github.com/makehumancommunity/makehuman).
# Uniform, helmet, straps, pouches, boots, poses and colours are made here. No insignia.
# Usage: bpyenv/bin/python -I tools/build_crew.py <makehuman/data dir> assets/models/crew.glb
import bpy, sys, json, math, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a_ = [q for q in sys.argv[1:] if q != '--']; D, OUT = a_[0].rstrip('/') + '/', a_[1]
rng = np.random.default_rng(7)
# ---------------------------------------------------------------- the base mesh, a young man
V, G, cur = [], {}, None
for l in open(D + '3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(q) for q in l.split()[1:4]])
    elif l.startswith('g '): cur = l.split()[1]
    elif l.startswith('f '): G.setdefault(cur, []).append([int(q.split('/')[0]) - 1 for q in l.split()[1:]])
V = np.array(V); BASE = V.copy()
def tgt(p, w=1):
    global V
    for l in open(D + 'targets/' + p + '.target'):
        if l.startswith('#') or not l.strip(): continue
        i, x, y, z = l.split(); V[int(i)] += w * np.array([float(x), float(y), float(z)])
tgt('macrodetails/caucasian-male-young'); tgt('macrodetails/universal-male-young-averagemuscle-averageweight')
tgt('head/head-rectangular', 0.35); tgt('chin/chin-jaw-drop-incr', 0.15); tgt('chin/chin-width-incr', 0.35); tgt('head/head-fat-decr', 0.5)
S = json.load(open(D + 'rigs/default.mhskel')); W0 = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
BN = list(S['bones']); BI = {b: i for i, b in enumerate(BN)}; J = {k: V[v].mean(0) for k, v in S['joints'].items()}
WT = np.zeros((len(V), len(BN)))
for b, L in W0.items():
    for i, w in L: WT[int(i), BI[b]] = w
WT /= np.maximum(WT.sum(1, keepdims=True), 1e-9)
head = lambda b: J[S['bones'][b]['head']]
kids = {}
for b in BN: kids.setdefault(S['bones'][b]['parent'], []).append(b)
def subtree(b): return [b] + [q for c in kids.get(b, []) for q in subtree(c)]
# ---------------------------------------------------------------- small mesh tools (arrays: verts, faces, weights, colours)
class M:
    def __init__(s, v, f, w, c): s.v, s.f, s.w, s.c = np.array(v, float), [list(q) for q in f], np.array(w, float), np.array(c, float) if np.ndim(c) == 2 else np.tile(np.array(c, float), (len(v), 1))
def take(faces, col):
    ids = sorted({a for f in faces for a in f}); m = {a: i for i, a in enumerate(ids)}
    return M(V[ids], [[m[a] for a in f] for f in faces], WT[ids], col)
def subdiv(m, n=1):
    for _ in range(n):
        E, v, w, c, F = {}, list(m.v), list(m.w), list(m.c), []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in E: E[k] = len(v); v.append((m.v[a] + m.v[b]) / 2); w.append((m.w[a] + m.w[b]) / 2); c.append((m.c[a] + m.c[b]) / 2)
            return E[k]
        for f in m.f:
            e = [mid(f[i], f[(i + 1) % len(f)]) for i in range(len(f))]; ct = len(v); v.append(m.v[f].mean(0)); w.append(m.w[f].mean(0)); c.append(m.c[f].mean(0))
            for i in range(len(f)): F.append([f[i], e[i], ct, e[i - 1]])
        m = M(v, F, w, c)
    return m
def neigh(m):
    a, b = [], []
    for f in m.f:
        for i in range(len(f)): p, q = f[i], f[(i + 1) % len(f)]; a += [p, q]; b += [q, p]
    k = np.unique(np.array([a, b]), axis=1); return k[0], k[1], np.maximum(np.bincount(k[0], minlength=len(m.v)), 1)
def smooth(m, it, k=0.5):
    a, b, n = neigh(m)
    for _ in range(it):
        s = np.zeros_like(m.v); np.add.at(s, a, m.v[b]); m.v += k * (s / n[:, None] - m.v)
def normals(v, F):
    n = np.zeros_like(v)
    for f in F:
        p = v[f]; q = np.cross(p[1] - p[0], p[2] - p[0]) if len(f) == 3 else np.cross(p[2] - p[0], p[3] - p[1])
        for i in f: n[i] += q
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def _h(i): i = i.astype(np.int64); q = (i[..., 0] * 374761393 + i[..., 1] * 668265263 + i[..., 2] * 2147483647) & 0xffffffff; q = ((q ^ (q >> 13)) * 1274126177) & 0xffffffff; return ((q ^ (q >> 16)) & 0xffff) / 65535.0
def noise(p):
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): r = r + _h(i + [dx, dy, dz]) * (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
    return r * 2 - 1
def folds(m, amp, seed=0, along=None):
    # cloth folds: ridges running across the limb (axis = the strongest bone's direction)
    ax = np.zeros_like(m.v); dom = m.w.argmax(1)
    for i, b in enumerate(BN):
        s = dom == i
        if s.any(): d = J[S['bones'][b]['tail']] - J[S['bones'][b]['head']]; ax[s] = d / max(np.linalg.norm(d), 1e-6)
    t = (m.v * ax).sum(1, keepdims=True); per = m.v - ax * t
    q = per * 1.1 + ax * t * 2.6 + seed; q2 = per * 2.4 + ax * t * 5.5 + seed * 3
    d = (1 - np.abs(noise(q)) * 2.2) * 0.65 + noise(q2) * 0.35
    m.v += normals(m.v, m.f) * (d * amp)[:, None] if np.ndim(amp) else normals(m.v, m.f) * (d * amp)[:, None]
def join(ms):
    v, f, w, c, o = [], [], [], [], 0
    for m in ms: v.append(m.v); f += [[a + o for a in q] for q in m.f]; w.append(m.w); c.append(m.c); o += len(m.v)
    return M(np.vstack(v), f, np.vstack(w), np.vstack(c))
one = lambda b, n: np.tile(np.eye(len(BN))[BI[b]], (n, 1))
def grid(P, col, closed=True, cap=True, w=None):
    # P: rings x points x 3
    r, n = P.shape[:2]; v = P.reshape(-1, 3); F = []
    for i in range(r - 1):
        for j in range(n if closed else n - 1): F.append([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j])
    if cap and closed: F += [[j for j in range(n)][::-1], [(r - 1) * n + j for j in range(n)]]
    return M(v, F, np.zeros((len(v), len(BN))) if w is None else w, col)
def lathe(prof, col, n=28, sx=1, sz=1, f=None):
    a = np.arange(n) / n * 2 * np.pi; P = np.array([[[r * np.sin(q) * sx, y, r * np.cos(q) * sz] for q in a] for r, y in prof]); P = f(P) if f else P
    return grid(P, col, cap=False)
def box(c, sz, col, R=np.eye(3), bev=0.18):
    # rounded box: two bevelled rings
    x, y, z = np.array(sz) / 2; b = bev * min(x, y, z) * 2
    def ring(X, Y, Z): return [[X - b, Y, Z], [X, Y - b, Z], [X, -Y + b, Z], [X - b, -Y, Z], [-X + b, -Y, Z], [-X, -Y + b, Z], [-X, Y - b, Z], [-X + b, Y, Z]]
    P = np.array([ring(x - b, y - b, -z), ring(x, y, -z + b), ring(x, y, z - b), ring(x - b, y - b, z)]); P = P[:, ::-1]
    m = grid(P, col); m.v = m.v @ np.array(R).T + np.array(c); return m
def tube(pts, r, col, n=8, flat=1):
    pts = np.array(pts, float); t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); P = []; u = np.cross(t[0], [0.1, 1, 0.3]); u /= np.linalg.norm(u)
    for i in range(len(pts)):
        u = u - t[i] * (u @ t[i]); u /= np.linalg.norm(u); b = np.cross(t[i], u); rr = r[i] if np.ndim(r) else r
        P.append([pts[i] + rr * (np.cos(q) * u + flat * np.sin(q) * b) for q in np.arange(n) / n * 2 * np.pi])
    m = grid(np.array(P), col); return m
# ---------------------------------------------------------------- colours (linear)
lin = lambda h: np.array([((int(h[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (0, 2, 4)])
C = dict(tunic=lin('5f655a'), collar=lin('3b443c'), trous=lin('57544a'), boot=lin('241f1a'), strap=lin('29231d'), helm=lin('474c45'), skin=lin('c79a7d'), scarf=lin('272a33'), metal=lin('8d8f8a'), bag=lin('6d684f'), shell=lin('9c7a3a'), steel=lin('55584f'))
# ---------------------------------------------------------------- the figure in the rest pose
tights = subdiv(take(G['helper-tights'], C['tunic']), 1); smooth(tights, 6)
armw = tights.w[:, [i for i, b in enumerate(BN) if any(k in b for k in ('upperarm', 'lowerarm', 'wrist', 'shoulder', 'finger', 'metacarpal'))]].sum(1)
def part(m, keep):
    F = [f for f in m.f if keep[f].mean() > 0.5]; ids = sorted({a for f in F for a in f}); k = {a: i for i, a in enumerate(ids)}
    return M(m.v[ids], [[k[a] for a in f] for f in F], m.w[ids], m.c[ids])
y = tights.v[:, 1]
arms = (np.abs(tights.v[:, 0]) > 1.75) & (y > 1.5)
tunic = part(tights, (y > 1.25) | arms); trous = part(tights, (y < 2.0) & (y > -4.75) & ~arms); boots = part(tights, (y < -3.95) & ~arms)
n = normals(tunic.v, tunic.f); ta = (np.abs(tunic.v[:, 0]) > 1.95).astype(float)
wr = np.linalg.norm(tunic.v * [1, 1, 1] - np.where(tunic.v[:, :1] > 0, head('wrist.L'), head('wrist.L') * [-1, 1, 1]), axis=1)
tunic.v += n * (0.16 + 0.10 * ta + 0.06 * np.clip(1 - wr / 0.7, 0, 1) * ta)[:, None]
folds(tunic, 0.055 + 0.075 * ta, 3.1)
grime = lambda v, a: (1 + a * noise(v * 1.4) + a * 0.8 * noise(v * 4.1 + 7))[:, None]
tunic.c = np.tile(C['tunic'], (len(tunic.v), 1)) * grime(tunic.v, 0.2)
n = normals(trous.v, trous.f); k = np.clip(-(trous.v[:, 1] + 1.0) / 2.5, 0, 1); hem = np.clip(1 - np.abs(trous.v[:, 1] + 4.15) / 0.8, 0, 1)
trous.v += n * (0.14 + 0.16 * k + 0.16 * hem - 0.25 * np.clip(-(trous.v[:, 1] + 4.3) / 0.4, 0, 1))[:, None]; folds(trous, 0.12, 9.7)
trous.c = np.tile(C['trous'], (len(trous.v), 1)) * (grime(trous.v, 0.24) - 0.2 * k[:, None])
n = normals(boots.v, boots.f); sh = np.clip((boots.v[:, 1] + 7.0) / 1.0, 0, 1); boots.v += n * (0.09 + 0.10 * sh)[:, None]; folds(boots, 0.035 * (1 - np.clip((boots.v[:, 1] + 5.2), 0, 1)), 5)
boots.v[:, 1] = np.maximum(boots.v[:, 1], -8.28); boots.c = np.tile(C['boot'], (len(boots.v), 1)) * (1 + 0.35 * noise(boots.v * 1.8))[:, None]
soles = []
for s in (1, -1):
    fx = V[[a for f in G['helper-tights'] for a in f]]; fx = fx[(fx[:, 1] < -7.9) & (fx[:, 0] * s > 0)]; P = []
    zs = np.linspace(fx[:, 2].min() - 0.12, fx[:, 2].max() + 0.12, 12)
    for yy, g in ((-8.42, 0.02), (-8.26, 0.08)):
        L, R = [], []
        for z in zs: q = fx[np.abs(fx[:, 2] - z) < 0.3]; q = q if len(q) else fx[np.abs(fx[:, 2] - z).argsort()[:4]]; e = 0.55 + 0.45 * min(1, (z - zs[0]) / 0.4, (zs[-1] - z) / 0.5); mx, mn = q[:, 0].max(), q[:, 0].min(); c = (mx + mn) / 2; h = (mx - mn) / 2 * e + g; L.append([c + h, yy, z]); R.append([c - h, yy, z])
        P.append(L + R[::-1])
    P = np.array(P); P = P if s else P; m = grid(P[:, ::-1], C['boot'] * 0.7, w=None); m.w = one('foot.L' if s > 0 else 'foot.R', len(m.v)); m.f = [f[::-1] for f in m.f]; soles.append(m)
# skirt of the tunic
sk = subdiv(take(G['helper-skirt'], C['tunic']), 1); sk = part(sk, (sk.v[:, 1] < 2.35) & (sk.v[:, 1] > -0.8)); n = normals(sk.v, sk.f); fl = np.clip((2.1 - sk.v[:, 1]) / 3.2, 0, 1)
sk.v += n * (0.24 + 0.14 * fl + 0.10 * fl * np.sin(np.arctan2(sk.v[:, 0], sk.v[:, 2]) * 9))[:, None]; folds(sk, 0.04, 1.3); sk.c = sk.c * (grime(sk.v, 0.2) - 0.1 * fl[:, None])
outer = join([tunic, sk])
# head, neck and hands of the body
b = V; hn = (b[:, 1] > 6.35) & (np.abs(b[:, 0]) < 1.25); hw = WT[:, [i for i, q in enumerate(BN) if 'finger' in q or 'metacarpal' in q or 'wrist' in q or 'lowerarm02' in q]].sum(1) > 0.25 # (with a piece of the forearm: the cuffs are open)
hd = take([f for f in G['body'] if hn[f].all()], C['skin']); hands = subdiv(take([f for f in G['body'] if hw[f].all()], C['skin']), 0)
ori = hd.w[:, [i for i, q in enumerate(BN) if 'oris' in q]].sum(1); p = hd.v; EL = head('eye.L')
hd.c = hd.c * (1 + 0.10 * noise(p * 2.2))[:, None]
up = np.clip((p[:, 1] - (EL[1] + 0.42)) / 0.12, 0, 1)[:, None] * 0.24; hd.v = p - (p - np.array([0, EL[1] + 0.35, 0.35])) * up # (the skull stays under the helmet)
mouth = np.exp(-((p[:, 0] / 0.27) ** 2 + ((p[:, 1] - (EL[1] - 0.78)) / 0.085) ** 2) ** 2) * (p[:, 2] > 1.2); hd.c = hd.c * (1 - mouth[:, None]) + lin('8f5647') * mouth[:, None]
ax_ = np.abs(p[:, 0]) - 0.33; brow = np.exp(-((ax_ / 0.21) ** 2 + ((p[:, 1] - (EL[1] + 0.235 - 0.25 * ax_ ** 2)) / 0.045) ** 2) ** 2) * (p[:, 2] > 1.1) * 0.85; hd.c = hd.c * (1 - brow[:, None]) + lin('3a2b20') * brow[:, None]
sock = np.exp(-(((np.abs(p[:, 0]) - 0.3) / 0.22) ** 2 + ((p[:, 1] - EL[1]) / 0.15) ** 2)) * (p[:, 2] > 1); hd.c *= (1 - 0.28 * sock)[:, None]
beard = np.clip((EL[1] - 0.62 - p[:, 1]) / 0.25, 0, 1) * np.clip((p[:, 1] - 7.0) / 0.2, 0, 1) * (p[:, 2] > 0.5); hd.c = hd.c * (1 - 0.22 * beard[:, None] * (1 - mouth[:, None])); cheek = np.exp(-(((np.abs(p[:, 0]) - 0.45) / 0.22) ** 2 + ((p[:, 1] - EL[1] + 0.42) / 0.2) ** 2)) * (p[:, 2] > 0.9); hd.c[:, 1:] *= (1 - 0.13 * cheek)[:, None]
hair = np.clip((p[:, 1] - 7.75) / 0.2, 0, 1) * np.clip((0.35 - p[:, 2]) / 0.2, 0, 1) * (np.abs(p[:, 0]) < 0.78); hd.c = hd.c * (1 - hair[:, None]) + lin('3b2c1f') * hair[:, None]
hands.c = hands.c * (0.9 + 0.12 * noise(hands.v * 4))[:, None]
eyes = []
for g, s in (('helper-l-eye', 1), ('helper-r-eye', -1)):
    e = subdiv(take(G[g], lin('d8d2c8')), 1); c = e.v.mean(0); d = np.hypot(e.v[:, 0] - c[0] - 0.01 * s, e.v[:, 1] - c[1]); fr = e.v[:, 2] > c[2]
    e.c[(d < 0.09) & fr] = lin('3a3c36'); e.c[(d < 0.045) & fr] = 0.01; eyes.append(e)
# the steel helmet: a skull dome, a flat step to the visor, flared over ears and neck
HC = np.array([0, EL[1] + 0.44, 0.40])
def flare(P):
    for r in P:
        for q in r:
            a = math.atan2(q[0], q[2]); f = max(0, math.cos(a)); s = abs(math.sin(a)); bk = max(0, -math.cos(a)); dn = np.clip(-(q[1] - 0.12) / 0.45, 0, 1)
            q[1] += dn * (0.30 * f ** 2 - 0.10 * s - 0.17 * bk); q[2] += dn * (0.17 * f ** 3 - 0.12 * bk); q[0] *= 1 + 0.03 * dn * s
    return P
prof = [(0.001, 1.09), (0.22, 1.075), (0.44, 1.02), (0.64, 0.92), (0.80, 0.77), (0.91, 0.58), (0.97, 0.38), (0.99, 0.22), (1.0, 0.12), (1.045, 0.05), (1.13, -0.12), (1.20, -0.28), (1.235, -0.33), (1.225, -0.35), (1.17, -0.28), (1.08, -0.10), (0.96, 0.06), (0.93, 0.25), (0.86, 0.5)]
hel = lathe([(r * 0.93, q * 0.98) for r, q in prof][::-1], C['helm'], 36, 1.0, 1.17, flare); hel.v += HC; hel.w = one('head', len(hel.v))
inn = np.arange(len(hel.v)) < 36 * 5; hel.c[inn] = lin('2a251f'); hel.c = hel.c * (1 + 0.14 * noise(hel.v * 2.2))[:, None]
trim = [hel]
for a in (1.15, -1.15, math.pi): q = np.array([math.sin(a) * 0.93, 0.30, math.cos(a) * 0.93 * 1.17]); m = lathe([(0.001, 0.02), (0.035, 0.015), (0.045, 0)], C['helm'] * 0.8, 8); m.v = m.v @ np.array(Vector((0, 1, 0)).rotation_difference(Vector(q * [1, 0, 1]).normalized()).to_matrix()).T + HC + q; m.w = one('head', len(m.v)); m.f = [f[::-1] for f in m.f]; trim.append(m)
chin = [[s * 0.84, HC[1] - 0.05, 0.62] for s in (1,)] + [[0.80, EL[1] - 0.35, 0.72], [0.66, EL[1] - 0.95, 0.95], [0.38, EL[1] - 1.24, 1.18], [0, EL[1] - 1.33, 1.24], [-0.38, EL[1] - 1.24, 1.18], [-0.66, EL[1] - 0.95, 0.95], [-0.80, EL[1] - 0.35, 0.72], [-0.84, HC[1] - 0.05, 0.62]]
hb = BVHTree.FromPolygons([Vector(q) for q in hd.v], hd.f)
def on(bvh, q, off): r = bvh.find_nearest(Vector(q)); return np.array(r[0] + r[1].normalized() * off), np.array(r[1].normalized())
def curve(pts, n):
    pts = np.array(pts, float); t = np.linspace(0, len(pts) - 1, n); i = np.clip(t.astype(int), 0, len(pts) - 2); f = (t - i)[:, None]; g = lambda k: pts[np.clip(k, 0, len(pts) - 1)]
    return 0.5 * (2 * g(i) + (g(i + 1) - g(i - 1)) * f + (2 * g(i - 1) - 5 * g(i) + 4 * g(i + 1) - g(i + 2)) * f ** 2 + (3 * g(i) - g(i - 1) - 3 * g(i + 1) + g(i + 2)) * f ** 3)
m = tube([on(hb, q, 0.02)[0] for q in curve(chin, 30)], 0.045, C['strap'], 6, 0.35); m.w = one('head', len(m.v)); trim.append(m)
# things worn on the tunic: they follow the cloth under them (weights of the nearest vertex)
ob = BVHTree.FromPolygons([Vector(q) for q in outer.v], outer.f); ov = outer.v; tb = BVHTree.FromPolygons([Vector(q) for q in outer.v], [f for f in outer.f if np.abs(outer.v[f, 0]).max() < 2.1])
def near(q): return np.linalg.norm(ov - np.array(q), axis=1).argmin()
def ride(m, rigid=False):
    if rigid: m.w = np.tile(outer.w[near(m.v.mean(0))], (len(m.v), 1))
    else: m.w = np.array([outer.w[near(q)] for q in m.v])
    return m
def strap(pts, w, col, n=26, off=0.035, th=0.03):
    # a flat band lying on the cloth
    c = [on(ob, q, off) for q in curve(pts, n)]; P = np.array([q[0] for q in c]); N = np.array([q[1] for q in c]); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(T, N); B /= np.linalg.norm(B, axis=1, keepdims=True)
    for _ in range(3): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    R = np.stack([P + B * w / 2, P + B * w / 2 + N * th, P - B * w / 2 + N * th, P - B * w / 2], 1); m = grid(R, col); m.f = [f[::-1] for f in m.f]; return ride(m)
def front(q, sz, col, tilt=None, off=0, bev=0.18):
    c, n_ = on(ob, q, sz[2] / 2 * 0.8 + off); z = n_; up = np.array([0, 1, 0]) - z * z[1]; up /= np.linalg.norm(up); x = np.cross(up, z); R = np.stack([x, up, z], 1); return ride(box(c, sz, col, R, bev), True)
def patch(q, w, h, col, th=0.05, nx=6, ny=6, r=0.1):
    # a piece of cloth sewn on: it takes the shape of the cloth below it
    c, z = on(tb, q, 0); up = np.array([0, 1, 0]) - z * z[1]; up /= np.linalg.norm(up); x = np.cross(up, z); G_ = []
    for k_ in range(2):
        for i in range(ny):
            for j in range(nx):
                u, v_ = j / (nx - 1) * 2 - 1, i / (ny - 1) * 2 - 1; e = 1 - r * (abs(u) * abs(v_)) ** 3; G_.append(on(tb, c + x * u * w / 2 * e + up * v_ * h / 2 * e, th if k_ == 0 and max(abs(u), abs(v_)) < 0.99 else th * 0.8 if k_ == 0 else -0.03)[0])
    F = [[i * nx + j, i * nx + j + 1, (i + 1) * nx + j + 1, (i + 1) * nx + j] for i in range(ny - 1) for j in range(nx - 1)]; rim = [j for j in range(nx)] + [i * nx + nx - 1 for i in range(1, ny)] + [(ny - 1) * nx + j for j in range(nx - 2, -1, -1)] + [i * nx for i in range(ny - 2, 0, -1)]; o = nx * ny
    F += [[rim[i], rim[i] + o, rim[(i + 1) % len(rim)] + o, rim[(i + 1) % len(rim)]] for i in range(len(rim))]; return ride(M(G_, F, np.zeros((len(G_), len(BN))), col))
def ringy(yy, w, col, off=0.05, th=0.06, n=48):
    P, N = [], []
    for a in np.arange(n) / n * 2 * np.pi:
        d = np.array([math.sin(a), 0, math.cos(a)]); r = tb.ray_cast(Vector(d * 6 + [0, yy, 0.15]), Vector(-d)); 
        P.append(np.array(r[0]) if r[0] else d * [1.7, 0, 1.2] + [0, yy, 0.15]); N.append(d)
    P, N = np.array(P), np.array(N)
    for _ in range(4): P = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4
    P += N * off; R = np.stack([P + [0, w / 2, 0], P + N * th + [0, w / 2, 0], P + N * th - [0, w / 2, 0], P - [0, w / 2, 0]], 0); m = grid(R, col, cap=False); return m
WY = 2.32
bl = ringy(WY, 0.44, C["strap"], 0.11); bl.f = [f[::-1] for f in bl.f]; kit = [ride(bl), front([0, WY, 3], (0.42, 0.42, 0.06), C['metal'], off=0.12)]
for s in (1, -1):
    kit.append(strap([[s * 0.80, WY + 0.1, 1.5], [s * 0.86, 4.0, 1.6], [s * 0.95, 5.6, 1.4], [s * 0.98, 6.45, 0.5], [s * 0.75, 6.1, -0.6], [s * 0.35, 5.2, -1.3], [s * 0.08, 4.6, -1.4]], 0.27, C['strap'], 40))
    for i, dx in enumerate((0.52, 0.95, 1.36)): # ammunition pouches
        q = [s * dx, WY - 0.05, 2]; kit.append(front(q, (0.38, 0.62, 0.34), C['strap'] * 1.5, off=0.06)); kit.append(front([s * dx, WY + 0.12, 2], (0.42, 0.26, 0.40), C['strap'] * 1.9, off=0.05))
    kit.append(patch([s * 0.92, 4.5, 2], 0.95, 0.95, C['tunic'] * 0.86, 0.05)); kit.append(patch([s * 0.92, 4.92, 2], 1.02, 0.34, C['tunic'] * 1.1, 0.10, 6, 3)) # breast pockets
    kit.append(patch([s * 1.1, 0.75, 2], 1.0, 1.15, C['tunic'] * 0.86, 0.06)); kit.append(patch([s * 1.1, 1.28, 2], 1.08, 0.36, C['tunic'] * 1.1, 0.12, 6, 3)) # skirt pockets
    for yy in (4.82, ): kit.append(front([s * 0.86, yy, 2], (0.09, 0.09, 0.05), C['metal'], off=0.08))
    kit.append(strap([[s * 0.75, 6.6, 0.25], [s * 1.15, 6.45, 0.25], [s * 1.6, 6.25, 0.22]], 0.34, C['collar'], 9, 0.0, 0.05)) # shoulder boards
    kit.append(strap([[s * 0.12, 6.45, 1.35], [s * 0.38, 6.72, 1.05], [s * 0.62, 6.95, 0.5], [s * 0.5, 7.0, 0.0], [s * 0.1, 7.0, -0.25]], 0.42, C['collar'], 14, 0.05, 0.05)) # collar
kit.append(strap([[0, 4.7, -1.4], [0, 3.6, -1.4], [0, WY, -1.4]], 0.27, C['strap'], 14))
kit.append(strap([[0.07, 6.2, 1.5], [0.07, 5, 1.8], [0.07, 3.5, 1.7], [0.07, 1.5, 1.7], [0.07, -0.6, 1.8]], 0.05, C['tunic'] * 0.55, 30, 0.012, 0.012))
for yy in (5.75, 4.9, 4.05, 3.2, 1.55): kit.append(front([0, yy, 2.4], (0.10, 0.10, 0.05), C['metal'] * 0.8, off=0.02))
back = [front([-0.95, 1.55, -2], (1.05, 1.05, 0.42), C['bag'], off=0.05), front([-0.95, 1.95, -2], (1.10, 0.42, 0.47), C['bag'] * 1.12, off=0.05), front([0.95, 1.55, -2], (0.62, 1.0, 0.46), C['bag'] * 0.8, off=0.05), front([0.95, 2.05, -2], (0.24, 0.2, 0.24), C['strap'], off=0.1)] # bread bag and flask
rol = [tube(np.stack([np.linspace(-1.25, 1.25, 9), np.full(9, 3.35), np.full(9, on(ob, [0, 3.35, -2], 0.36)[0][2])], 1), 0.36, C['bag'] * 1.1, 14)] + [tube(np.stack([np.linspace(x - 0.05, x + 0.05, 2), np.full(2, 3.35), np.full(2, on(ob, [0, 3.35, -2], 0.36)[0][2])], 1), 0.385, C['strap'], 14) for x in (-0.7, 0.7)]
back += [ride(m, True) for m in rol]
# neckerchief
sc = []
for i, (yy, r, g) in enumerate(((6.88, 0.80, 0.17), (7.10, 0.74, 0.16), (7.28, 0.70, 0.13))):
    a = np.linspace(0, 2 * np.pi, 33)[:-1]; P = np.array([[np.sin(q) * r, yy + 0.13 * -np.cos(q) + 0.05 * math.sin(q * 3 + i * 2), 0.36 + np.cos(q) * r * 1.02 + i * 0.03] for q in a]); R = []
    for j in range(32): d = np.array([math.sin(a[j]), 0, math.cos(a[j])]); g2 = g * (1 + 0.18 * math.sin(q_ := a[j] * 5 + i)); R.append([P[j] + g2 * (math.cos(u) * d + math.sin(u) * np.array([0, 1, 0])) for u in np.arange(8) / 8 * 2 * np.pi])
    R = np.array(R); m = grid(np.concatenate([R, R[:1]]), C['scarf'], cap=False); m.f = [f[::-1] for f in m.f]; m.w = one('neck01', len(m.v)) * 0.6 + one('neck02', len(m.v)) * 0.4; sc.append(m)
cuffs = []
FIG = lambda bk, hand=True: join([tunic, sk, trous, boots, *soles, hd, *([hands] if hand else []), *eyes, *trim, *kit, *(back if bk else []), *sc])
# ---------------------------------------------------------------- bending the skeleton
def rotm(a, d):
    a = np.array(a, float); a /= np.linalg.norm(a); c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
class Pose:
    def __init__(s): s.M = {b: np.eye(4) for b in BN}
    def at(s, b, k='head'): return (s.M[b] @ np.append(J[S['bones'][b][k]], 1))[:3]
    def turn(s, b, R):
        p = s.at(b); T = np.eye(4); T[:3, :3] = R; T[:3, 3] = p - R @ p
        for q in subtree(b): s.M[q] = T @ s.M[q]
    def rot(s, b, axis, d): s.turn(b, rotm(axis, d))
    def curl(s, sd, deg, thumb=25):
        for f in range(2, 6):
            for j in range(1, 4):
                b = f'finger{f}-{j}.{sd}'; d = s.at(b, 'tail') - s.at(b); side = s.at(f'finger2-1.{sd}') - s.at(f'finger5-1.{sd}'); s.rot(b, side - d * (side @ d) / (d @ d), deg * (-1 if sd == 'L' else 1) * (1 if j < 3 else 0.7)) # (towards the palm)
        b = f'finger1-2.{sd}'; side = s.at(f'finger2-1.{sd}') - s.at(f'finger5-1.{sd}'); s.rot(b, np.cross(s.at(b, 'tail') - s.at(b), side), thumb * (1 if sd == 'L' else -1))
    def skin(s, m):
        T = np.stack([s.M[b] for b in BN]); A = np.einsum('vb,bij->vij', m.w / np.maximum(m.w.sum(1, keepdims=True), 1e-9), T); return np.einsum('vij,vj->vi', A[:, :3, :3], m.v) + A[:, :3, 3]
def todecim(name, v, T, c, tris):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(q) for q in v], [], T); me.update(); a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([c, np.ones((len(c), 1))]).ravel())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / len(T)); bpy.context.view_layer.objects.active = o
    with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); N = np.empty(n * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    # ambient occlusion into the vertex colours
    F = [tuple(q.vertices) for q in me.polygons]; bv = BVHTree.FromPolygons([Vector(q) for q in P], F); col = np.empty(n * 4); at = me.color_attributes['Color']; at.data.foreach_get('color', col); col = col.reshape(-1, 4); k = 40; ph = np.arange(k) * 2.39996; zz = np.sqrt((np.arange(k) + 0.5) / k); rr = np.sqrt(1 - zz ** 2); ds = np.stack([rr * np.cos(ph), rr * np.sin(ph), zz], 1)
    for i in range(n):
        nn = Vector(N[i]); 
        if nn.length < 0.1: continue
        R = np.array(Vector((0, 0, 1)).rotation_difference(nn).to_matrix()); o0 = Vector(P[i]) + nn * 0.006; h = 0
        for d in ds @ R.T:
            r = bv.ray_cast(o0, Vector(d), 0.25)
            if r[0]: h += 1 - r[3] / 0.25
        col[i, :3] *= max(0.25, 1 - 0.95 * h / k)
    at.data.foreach_set('color', col.ravel())
    for q in me.polygons: q.use_smooth = True
    return o
# ---------------------------------------------------------------- the rig, moved by js/crew.js: 17 bones, and two for every finger (a at the knuckle, b at the next joint)
def group(b):
    k = b.split('.')[0]; sd = '.' + b[-1] if b[-2:] in ('.L', '.R') else ''
    if k.startswith('finger'): return f'f{k[6]}' + ('a' if k[8] == '1' else 'b') + sd
    if k.startswith(('metacarpal', 'wrist')): return 'ha' + sd
    if k.startswith('lowerarm'): return 'fa' + sd
    if k.startswith('upperarm'): return 'ua' + sd
    if k.startswith(('foot', 'toe')): return 'ft' + sd
    if k.startswith('lowerleg'): return 'sh' + sd
    if k.startswith('upperleg'): return 'th' + sd
    if k in ('root', 'pelvis'): return 'root'
    if k in ('spine05', 'spine04'): return 'spA'
    if k.startswith(('spine', 'clavicle', 'shoulder', 'breast')): return 'spB'
    return 'neck' if k.startswith('neck') else 'head'
BONES = ['root', 'spA', 'spB', 'neck', 'head'] + [q + s for s in ('.L', '.R') for q in ('ua', 'fa', 'ha', 'th', 'sh', 'ft')] + [f'f{f}{q}.{s}' for s in 'LR' for f in range(1, 6) for q in 'ab']
RED = np.zeros((len(BN), len(BONES)))
for i, b in enumerate(BN): RED[i, BONES.index(group(b))] = 1
FLOOR = -8.42
conv = lambda v: (np.array(v) - [0, FLOOR, 0]) / 10 # metres, soles at 0
JT = {'root': (head('upperleg01.L') + head('upperleg01.R')) / 2, 'spA': head('spine05'), 'spB': head('spine03'), 'neck': head('neck01'), 'head': head('head')}
for s_ in 'LR': JT.update({'ua.' + s_: head('upperarm01.' + s_), 'fa.' + s_: head('lowerarm01.' + s_), 'ha.' + s_: head('wrist.' + s_), 'th.' + s_: head('upperleg01.' + s_), 'sh.' + s_: head('lowerleg01.' + s_), 'ft.' + s_: head('foot.' + s_), 'fin.' + s_: head('finger3-1.' + s_), 'toe.' + s_: head('toe3-1.' + s_), 'side.' + s_: head('wrist.' + s_) + head('finger2-1.' + s_) - head('finger5-1.' + s_)})
REST = Pose()
for s_ in 'LR':
    REST.curl(s_, 6, 0) # (nearly straight: crew.js closes them)
    for f in range(1, 6): JT.update({f'f{f}a.{s_}': REST.at(f'finger{f}-1.{s_}'), f'f{f}b.{s_}': REST.at(f'finger{f}-2.{s_}'), f'f{f}t.{s_}': REST.at(f'finger{f}-3.{s_}', 'tail')})
def rest(m):
    p = REST; return conv(p.skin(m)), m.w @ RED
def reduced(name, m, tris, ao=None):
    v, w = rest(m); T = [[f[0], f[i], f[i + 1]] for f in m.f for i in range(1, len(f) - 1)]
    o = todecim(name, v, T, m.c, tris); me = o.data; n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); N = np.empty(n * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); c = np.empty(n * 4); me.color_attributes['Color'].data.foreach_get('color', c); c = c.reshape(-1, 4)
    kd = KDTree(len(v)); [kd.insert(Vector(q), i) for i, q in enumerate(v)]; kd.balance(); W = np.array([w[kd.find(Vector(q))[1]] for q in P]); I = np.array([q.vertices[:] for q in me.polygons]); print(name, len(T), '->', len(I), 'corners', n, flush=True); return P, N, c, W, I
def cat(a, b): return tuple(np.vstack([x, y]) for x, y in zip(a[:4], b[:4])) + (np.vstack([a[4], b[4] + len(a[0])]),)
import struct
from mathutils.kdtree import KDTree
bpy.ops.wm.read_factory_settings(use_empty=True)
body = cat(reduced('body', FIG(0, False), 6300), reduced('hands', hands, 1500)); pack = reduced('pack', join(back), 520); near_ = cat(body, pack); far_ = reduced('far', FIG(0), 950)
bin_, views, accs, meshes = b'', [], [], []
def acc(a, ct, ty, norm=False, target=34962):
    global bin_; a = np.ascontiguousarray(a); raw = a.tobytes(); raw += b'\0' * (-len(raw) % 4); views.append(dict(buffer=0, byteOffset=len(bin_), byteLength=len(raw), target=target)); bin_ += raw; d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a.ravel()) if ty == 'SCALAR' else len(a), type=ty)
    if norm: d['normalized'] = True
    if ty == 'VEC3' and ct == 5126: d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    accs.append(d); return len(accs) - 1
for nm, (P, N, c, W, I) in (('near', near_), ('far', far_)):
    top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1, keepdims=True); q = np.floor(tw * 255 + 0.5).astype(int); q[:, 0] += 255 - q.sum(1)
    meshes.append(dict(name=nm, primitives=[dict(attributes=dict(POSITION=acc(P.astype('<f4'), 5126, 'VEC3'), NORMAL=acc(np.hstack([np.round(N * 127), np.zeros((len(N), 1))]).astype('i1'), 5120, 'VEC4', True), COLOR_0=acc(np.round(np.clip(np.hstack([c[:, :3], np.ones((len(c), 1))]), 0, 1) * 65535).astype('<u2'), 5123, 'VEC4', True), JOINTS_0=acc(top.astype('u1'), 5121, 'VEC4'), WEIGHTS_0=acc(q.astype('u1'), 5121, 'VEC4', True)), indices=acc(I.astype('<u2').ravel(), 5123, 'SCALAR', target=34963))]))
ex = dict(bones=BONES, joints={k: np.round(conv(v), 4).tolist() for k, v in JT.items()}, body=int(len(body[4]) * 3))
js = json.dumps(dict(asset=dict(version='2.0', generator='steelfront build_crew'), scene=0, scenes=[dict(nodes=[0, 1], extras=ex)], nodes=[dict(name='near', mesh=0), dict(name='far', mesh=1)], meshes=meshes, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(bin_))])).encode(); js += b' ' * (-len(js) % 4)
open(OUT, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(bin_)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(bin_)) + b'BIN\0' + bin_); print('bytes', os.path.getsize(OUT), {k: v for k, v in ex['joints'].items()})
