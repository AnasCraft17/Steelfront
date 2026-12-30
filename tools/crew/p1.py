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
_V = V.copy(); V = np.zeros_like(V); tgt('macrodetails/caucasian-male-old', 0.42); tgt('macrodetails/caucasian-male-young', -0.42); tgt('macrodetails/universal-male-old-averagemuscle-averageweight', 0.42); tgt('macrodetails/universal-male-young-averagemuscle-averageweight', -0.42)
_t = np.clip((_V[:, 1] - 6.7) / 0.7, 0, 1)[:, None]; _d = V.copy(); _hy = _V[:, 1] > 7.4; _d -= _d[_hy].mean(0); _ec = [_V[np.unique(np.concatenate(G[g]))].mean(0) for g in ('helper-l-eye', 'helper-r-eye')]; _ne = 1 - 0.94 * np.clip(sum(np.exp(-(((_V[:, 0] - c[0]) / 0.27) ** 2 + ((_V[:, 1] - c[1]) / 0.19) ** 2 + ((_V[:, 2] - c[2]) / 0.6) ** 2) ** 2) for c in _ec), 0, 1)[:, None] # (the lids of a young man: open, not hanging)
V = np.zeros_like(V); [tgt(f'eyes/{q}-eye-{t}', w) for q in 'lr' for t, w in (('height2-incr', 0.25), ('height1-incr', 0.15), ('height3-incr', 0.2), ('bag-decr', 0.4))]; _e2 = V.copy(); V = _V + _d * _t * _ne + _e2 # (an older face; the rig keeps its joints)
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
    for yy, g in ((-8.42, 0.02), (-8.28, 0.05), (-8.18, 0.05), (-8.16, 0.02)):
        L, R = [], []
        for z in zs: q = fx[np.abs(fx[:, 2] - z) < 0.3]; q = q if len(q) else fx[np.abs(fx[:, 2] - z).argsort()[:4]]; e = 0.55 + 0.45 * min(1, (z - zs[0]) / 0.5, (zs[-1] - z) / 0.5); mx, mn = q[:, 0].max(), q[:, 0].min(); c = (mx + mn) / 2; h = (mx - mn) / 2 * e + g; L.append([c + h, yy, z]); R.append([c - h, yy, z])
        P.append(L + R[::-1])
    P = np.array(P); P = P if s else P; m = grid(P[:, ::-1], C['boot'] * 0.7, w=None); m.w = one('foot.L' if s > 0 else 'foot.R', len(m.v)); m.f = [f[::-1] for f in m.f]; soles.append(m)
# skirt of the tunic
sk = subdiv(take(G['helper-skirt'], C['tunic']), 1); sk = part(sk, (sk.v[:, 1] < 2.35) & (sk.v[:, 1] > -0.8)); n = normals(sk.v, sk.f); fl = np.clip((2.1 - sk.v[:, 1]) / 3.2, 0, 1)
sk.v += n * (0.24 + 0.14 * fl + 0.10 * fl * np.sin(np.arctan2(sk.v[:, 0], sk.v[:, 2]) * 9))[:, None]; folds(sk, 0.04, 1.3); sk.c = sk.c * (grime(sk.v, 0.2) - 0.1 * fl[:, None])
outer = join([tunic, sk])
# head, neck and hands of the body
b = V; hn = (b[:, 1] > 6.35) & (np.abs(b[:, 0]) < 1.25); hw = WT[:, [i for i, q in enumerate(BN) if 'finger' in q or 'metacarpal' in q or 'wrist' in q or 'lowerarm02' in q]].sum(1) > 0.25 # (with a piece of the forearm: the cuffs are open)
hd = subdiv(take([f for f in G['body'] if hn[f].all()], C['skin']), 1); smooth(hd, 1, 0.3); hands = subdiv(take([f for f in G['body'] if hw[f].all()], C['skin']), 0)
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
    # the ball: front part of a sphere, white with a warm rim, iris with rays and a dark edge, pupil, the light in it
    e0 = take(G[g], lin('d8d2c8')); c = (e0.v.max(0) + e0.v.min(0)) / 2; R_ = float(np.median(np.linalg.norm(e0.v - c, axis=1))); P, Q = [], []; ir = 0.47; gz = np.array([0.03 * s, -0.03, 1.0]); gz /= np.linalg.norm(gz); ux = np.cross([0, 1, 0], gz); ux /= np.linalg.norm(ux); uy = np.cross(gz, ux)
    for th in np.r_[np.linspace(0.004, ir * 1.15, 22), np.linspace(ir * 1.25, 1.75, 14)]:
        for a in np.arange(72) / 72 * 2 * np.pi:
            d = gz * np.cos(th) + (ux * np.cos(a) + uy * np.sin(a)) * np.sin(th); P.append(c + d * R_ * (1 + 0.035 * np.clip(1 - th / ir, 0, 1) ** 0.5)); t = th / ir
            if t < 0.40: q = lin('050505')
            elif t < 1.0: q = lin('6d5a3c') * (0.75 + 0.5 * t) * (1 + 0.22 * np.sin(a * 23 + 3 * np.sin(a * 5)) + 0.12 * np.sin(a * 41)) * (1 - 0.8 * np.clip((t - 0.80) / 0.2, 0, 1)) * (0.7 + 0.3 * np.clip((t - 0.4) / 0.12, 0, 1))
            else: k = np.clip((t - 1) / 0.12, 0, 1); q = lin('3a342b') * (1 - k) + lin('b9b0a4') * k; q = q * (1 - np.array([0.10, 0.38, 0.36]) * np.clip((t - 1.5) / 1.3, 0, 1))
            q = np.array(q, float) * (1 - 0.55 * np.clip((np.sin(a) * np.sin(th) - 0.10) / 0.28, 0, 1)) # (the shadow of the upper lid)
            hl = np.hypot(np.cos(a) * th + 0.15, np.sin(a) * th - 0.17) / 0.075; q = q + (1 - q) * 0.9 * np.clip(1.6 - hl, 0, 1) * (hl < 1.6); Q.append(np.clip(q, 0, 1))
    P = np.array(P).reshape(-1, 72, 3); F = [[i * 72 + j, i * 72 + (j + 1) % 72, (i + 1) * 72 + (j + 1) % 72, (i + 1) * 72 + j] for i in range(len(P) - 1) for j in range(72)]; f0 = F[800]; X = P.reshape(-1, 3); F = F if np.cross(X[f0[1]] - X[f0[0]], X[f0[2]] - X[f0[1]]) @ (X[f0[0]] - c) > 0 else [f[::-1] for f in F]
    e = M(X, F, one('head', len(X)), np.array(Q)); e.w = np.tile(e0.w.mean(0), (len(X), 1)); e.R, e.c0 = R_, c; eyes.append(e)
