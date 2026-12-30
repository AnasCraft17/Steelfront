# ---------------------------------------------------------------- other head-dress: a padded tank helmet, a modern crewman's helmet, a field cap with headphones; and a protective vest
ear = np.array([0.70, EL[1] - 0.14, 0.42]) # (the side of the head at the ear)
def skull(off, cut, it=6, n=56, rows=20):
    # a close cap over the skull: rays from its middle
    c = Vector((0, EL[1] + 0.30, 0.25)); P = []; full = BVHTree.FromPolygons([Vector(q) for q in V], [f for f in G['body'] if (V[f, 1] > 6.6).all()])
    for i in range(rows):
        th = 0.02 + (math.pi * 0.5 + 0.85) * i / (rows - 1); R_ = []
        for a in np.arange(n) / n * 2 * np.pi:
            low = cut(a); t = min(th, low); d = Vector((math.sin(t) * math.sin(a), math.cos(t), math.sin(t) * math.cos(a))); r = full.ray_cast(c + d * 4, -d); p = np.array(r[0]) if r[0] else np.array(c + d); R_.append(p + np.array(d) * off)
        P.append(R_)
    P = np.array(P)
    for _ in range(it): Q_ = P.copy(); Q_[1:-1] = (P[:-2] + P[2:] + np.roll(P, 1, 1)[1:-1] + np.roll(P, -1, 1)[1:-1] + 2 * P[1:-1]) / 6; P = Q_
    P[0] = P[0].mean(0); return P[::-1]
def shellof(P, th, col):
    # thickness: the skin turned in at the lower edge
    c = np.array([0, EL[1] + 0.3, 0.25]); d = P - c; d /= np.linalg.norm(d, axis=2, keepdims=True); m = grid(np.concatenate([(P - d * th)[3::-1], P]), col, cap=False); m.w = one('head', len(m.v)); return m
def disc(c, r, th, col, ax=(1, 0, 0), n=22, prof=None):
    m = lathe(prof or [(0.001, th), (r * 0.72, th), (r * 0.92, th * 0.82), (r, th * 0.4), (r * 0.98, 0), (r * 0.8, -0.03)][::-1], col, n); R = np.array(Vector((0, 1, 0)).rotation_difference(Vector(ax).normalized()).to_matrix()); m.v = m.v @ R.T + np.array(c); m.w = one('head', len(m.v)); return m
def hw(m): m.w = one('head', len(m.v)); return m
_ab = lambda a: abs((a + math.pi) % (2 * math.pi) - math.pi)
cutH = lambda a: 1.42 + 0.92 * float(smst(_ab(a), 0.72, 1.12)) - 0.30 * float(smst(_ab(a), 1.9, 2.6))
hP = skull(0.13, cutH); padded = [shellof(hP, 0.09, C['pad'])]; pb = BVHTree.FromPolygons([Vector(q) for q in hP.reshape(-1, 3)], grid(hP, C['pad'], cap=False).f)
for x in (-0.42, 0, 0.42): # the ribs from brow to nape
    pts = []
    for t in np.linspace(-1.12, 1.55, 24): d = np.array([x, math.cos(t), math.sin(-t)]); d /= np.linalg.norm(d); r = pb.ray_cast(Vector(np.array([0, EL[1] + 0.3, 0.25]) + d * 4), Vector(-d)); pts.append(np.array(r[0]) + d * 0.045 if r[0] else np.array([0, EL[1] + 0.3, 0.25]) + d * 1.0)
    padded.append(hw(tube(pts, np.r_[0.05, np.full(22, 0.125), 0.05], C['pad'] * 1.08, 10, 0.75)))
pts = []
for a in np.linspace(-1.25, 1.25, 20): d = np.array([math.sin(a) * 0.95, 0.42, math.cos(a)]); d /= np.linalg.norm(d); r = pb.ray_cast(Vector(np.array([0, EL[1] + 0.3, 0.25]) + d * 4), Vector(-d)); pts.append(np.array(r[0]) + d * 0.03 if r[0] else np.array([0, EL[1] + 0.3, 0.25]) + d)
padded.append(hw(tube(pts, 0.11, C['pad'] * 1.05, 10, 0.8)))
for s in (1, -1):
    c = ear * [s, 1, 1] + [s * 0.02, 0, 0.02]; padded += [disc(c + [s * 0.10, 0, 0], 0.37, 0.24, C['pad'] * 1.1, (s, 0.05, 0.0)), disc(c + [s * 0.32, 0, 0], 0.22, 0.05, C['strap'], (s, 0.05, 0.0))]
    padded.append(hw(tube([on(hb, q, 0.05)[0] for q in curve([[s * 0.80, EL[1] - 0.3, 0.35], [s * 0.70, EL[1] - 0.9, 0.75], [s * 0.36, EL[1] - 1.26, 1.12], [0, EL[1] - 1.34, 1.22]], 16)], 0.075, C['pad'] * 0.8, 6, 0.4)))
# modern: a hard shell over a headset, a microphone on a boom, goggles pushed up
pm = [(0.001, 1.06), (0.25, 1.045), (0.48, 0.98), (0.68, 0.86), (0.84, 0.68), (0.94, 0.46), (0.985, 0.24), (1.0, 0.04), (0.995, -0.12), (0.97, -0.14), (0.93, -0.08), (0.90, 0.15)]
def fl2(P):
    for r in P:
        for q in r: a = math.atan2(q[0], q[2]); dn = np.clip(-(q[1] - 0.35) / 0.5, 0, 1); f = max(0, math.cos(a)); q[1] += dn * (0.13 * f ** 2 - 0.42 * max(0, -math.cos(a)) - 0.02); q[0] *= 1 + 0.05 * dn
    return P
cv = lathe([(r * 0.95, q * 0.95) for r, q in pm][::-1], C['modern'], 36, 1.0, 1.14, fl2); cv.v += HC + [0, -0.09, -0.02]; cv.w = one('head', len(cv.v)); modern = [cv]
for s in (1, -1):
    c = ear * [s, 1, 1] + [s * 0.02, 0.02, 0.02]; e = disc(c, 0.38, 0.30, C['strap'] * 1.6, (s, 0, 0)); e.v = (e.v - c) * [1, 1.18, 0.95] + c; modern.append(e); modern.append(hw(box(c + [s * 0.29, 0, 0], (0.06, 0.34, 0.26), C['strap'] * 1.1)))
modern.append(hw(tube(curve([ear + [0.26, -0.25, 0.1], [0.92, EL[1] - 0.62, 0.72], [0.66, EL[1] - 0.86, 1.30], [0.24, EL[1] - 0.80, 1.60]], 18), 0.028, C['strap'], 6))); modern.append(hw(box([0.13, EL[1] - 0.80, 1.63], (0.26, 0.15, 0.12), C['strap'])))
modern.append(hw(tube([on(hb, q, 0.03)[0] for q in curve([[0.80, EL[1] - 0.4, 0.45], [0.66, EL[1] - 0.95, 0.95], [0.36, EL[1] - 1.26, 1.18], [0, EL[1] - 1.34, 1.24], [-0.36, EL[1] - 1.26, 1.18], [-0.66, EL[1] - 0.95, 0.95], [-0.80, EL[1] - 0.4, 0.45]], 26)], 0.05, C['strap'], 6, 0.4)))
cb = BVHTree.FromPolygons([Vector(q) for q in cv.v], cv.f); L_, F_ = [], []
for a in np.linspace(-1.02, 1.02, 21): d = Vector((math.sin(a), 0.36, math.cos(a))).normalized(); r = cb.ray_cast(Vector(HC) + d * 4, -d); n_ = np.array(d); p = np.array(r[0]); h_ = 0.21 - 0.07 * math.exp(-(a / 0.14) ** 2) - 0.05 * max(0, abs(a) - 0.7) / 0.3; L_.append([p + n_ * -0.02 + [0, h_, 0], p + n_ * 0.12 + [0, h_ - 0.02, 0], p + n_ * 0.15, p + n_ * 0.12 + [0, -h_ + 0.02, 0], p + n_ * -0.02 + [0, -h_, 0]])
gg = hw(grid(np.array(L_), C['strap'] * 1.3)); lens_ = hw(grid(np.array([[r[1] + [0, -0.06, 0] + (r[2] - r[0]) * 0.10, r[2] + (r[2] - r[0]) * 0.10, r[3] + [0, 0.06, 0] + (r[2] - r[0]) * 0.10] for r in np.array(L_)[1:-1]]), lin('15181a'), closed=False)); modern += [gg]; gl_ = [lens_]
pts = [np.array(cb.ray_cast(Vector(HC) + Vector((math.sin(a), 0.36, math.cos(a))).normalized() * 4, -Vector((math.sin(a), 0.36, math.cos(a))).normalized())[0]) for a in np.linspace(1.0, 2 * math.pi - 1.0, 30)]; R_ = [[p + [0, .11, 0], p + (p - HC) * 0.03 + [0, .11, 0], p + (p - HC) * 0.03 - [0, .11, 0], p - [0, .11, 0]] for p in pts]; modern.append(hw(grid(np.array(R_), C['strap'] * 1.2)))
# the cap: a soft crown, a turned-up band, a peak; headphones over it
def cutC(a): return 1.44 + 0.42 * (1 - math.cos(a)) / 2
cp = skull(0.10, cutC, 5); top = cp[:, :, 1] - (EL[1] + 0.55); cp[:, :, 1] += np.clip(top, 0, 1) ** 2 * 0.10; cap = [shellof(cp, 0.06, C['cap'])]; cpb = BVHTree.FromPolygons([Vector(q) for q in cp.reshape(-1, 3)], grid(cp, C['cap'], cap=False).f); R_ = []
for a in np.arange(40) / 40 * 2 * np.pi:
    d = np.array([math.sin(a), 0, math.cos(a)]); hh = 0.42 + 0.10 * math.cos(2 * a); y0 = EL[1] + 0.40 - 0.22 * (1 - math.cos(a)) / 2; r = [cpb.ray_cast(Vector(np.array([0, y_, 0.25]) + d * 4), Vector(-d))[0] for y_ in (y0, y0 + hh)]; p0, p1 = [np.array(q) if q else np.array([0, y_, 0.25]) + d * 0.9 for q, y_ in zip(r, (y0, y0 + hh))]; R_.append([p0 + d * 0.0, p0 + d * 0.07, p1 + d * 0.075, p1 + d * 0.02])
cap.append(hw(grid(np.array(R_ + R_[:1]).transpose(1, 0, 2)[:, :-1], C['cap'] * 1.06, cap=False))); R_ = []
skb = BVHTree.FromPolygons([Vector(q) for q in V], [f for f in G['body'] if (V[f, 1] > 7.6).all() and (V[f, 2] > -1).all()]); PK = 0.98
def brow(a, y_): d = np.array([math.sin(a), 0, math.cos(a)]); r = skb.ray_cast(Vector(np.array([0, y_, 0.25]) + d * 4), Vector(-d))[0]; return (np.array(r) if r else np.array([0, y_, 0.25]) + d * 1.1), d
B0 = np.array([brow(a, EL[1] + 0.46)[0] for a in np.linspace(-PK, PK, 33)])
for _ in range(4): B0[1:-1] = (B0[:-2] + 2 * B0[1:-1] + B0[2:]) / 4
R_ = []
for a, p in zip(np.linspace(-PK, PK, 33), B0): # the peak: one curved piece, rooted under the band, longest in the middle and drooping
    d = np.array([math.sin(a) * 0.62, 0, math.cos(a)]); d /= np.linalg.norm(d); L2 = 0.70 * max(0.0, math.cos(a / PK * 1.5708)) ** 0.55 + 0.03; dn = 0.05 * (a / PK) ** 2; p = p + d * 0.05
    R_.append([p - d * 0.10 + [0, 0.05, 0]] + [p + d * (0.09 + L2 * u) + [0, 0.05 - 0.25 * L2 * u ** 1.5 - dn, 0] for u in (0.0, 0.35, 0.7, 0.96, 1.0)] + [p + d * (0.09 + L2 * u) + [0, 0.0 - 0.25 * L2 * u ** 1.5 - dn, 0] for u in (0.98, 0.6, 0.0)] + [p - d * 0.10])
cap.append(hw(grid(np.array(R_), C['cap'])))
for y_ in (0.62, 0.78): q, d = brow(0, EL[1] + y_); cap.append(disc(np.array([0, EL[1] + y_, 0.25]) + d * 4 - d * (4 - np.linalg.norm(np.array(cpb.ray_cast(Vector(np.array([0, EL[1] + y_, 0.25]) + d * 4), Vector(-d))[0]) - [0, EL[1] + y_, 0.25]) - 0.085), 0.045, 0.03, C['metal'] * 0.7, (0, 0, 1), 10))
phones = []; pts = [np.array([math.sin(t) * 1.0, EL[1] + 0.02 + math.cos(t) * 1.0 * 1.18, 0.42]) for t in np.linspace(-1.5, 1.5, 24)]
def lift(p): d = Vector(p - np.array([0, EL[1] + 0.02, 0.42])).normalized(); r = cpb.ray_cast(Vector((0, EL[1] + 0.02, 0.42)) + d * 4, -d); return np.array(r[0]) + np.array(d) * 0.06 if r[0] else p * [0.93, 1, 1]
P_ = np.array([lift(p) for p in pts]); 
for _ in range(3): P_[1:-1] = (P_[:-2] + 2 * P_[1:-1] + P_[2:]) / 4
phones.append(hw(tube(P_, 0.075, C['strap'], 8, 0.4)))
for s in (1, -1): phones += [disc(ear * [s, 1, 1], 0.36, 0.28, C['strap'] * 1.5, (s, 0, 0)), disc(ear * [s, 1, 1] + [s * 0.265, 0, 0], 0.18, 0.05, C['metal'] * 0.5, (s, 0, 0))]
# throat microphone lead, holster; the vest: plates, collar, pouches
holster = [front([1.15, WY - 0.5, 2.0], (0.62, 0.95, 0.34), C['strap'] * 1.7, off=0.10), front([1.15, WY - 0.25, 2.0], (0.68, 0.5, 0.42), C['strap'] * 2.0, off=0.10)]
def vest():
    ys_ = np.linspace(2.45, 6.35, 24); A_ = np.arange(56) / 56 * 2 * np.pi; P = []
    for y_ in ys_:
        R_ = []
        for a in A_: d = np.array([math.sin(a), 0, math.cos(a)]); r = tb.ray_cast(Vector(d * 6 + [0, y_, 0.1]), Vector(-d)); p = np.array(r[0]) if r[0] else d * [1.6, 0, 1.1] + [0, y_, 0.1]; R_.append(p + d * 0.17)
        P.append(R_)
    P = np.array(P)
    for _ in range(5): Q_ = P.copy(); Q_[1:-1] = (P[:-2] + P[2:] + np.roll(P, 1, 1)[1:-1] + np.roll(P, -1, 1)[1:-1]) / 4; P = Q_
    m = grid(P, C['vest'], cap=False); keep = np.ones(len(m.v), bool); ang = np.tile(np.abs(np.sin(A_)), 24); hi = np.repeat(ys_, 56); keep &= ~((ang > 0.80) & (hi > 4.75)); fr = np.tile(np.cos(A_), 24); keep &= ~((hi > 5.9) & (fr > 0) & (ang < 0.42)); m = part(m, keep); return m
vs = vest(); vs = subdiv(vs, 1); _n = normals(vs.v, vs.f); _bk = M(vs.v - _n * 0.10, [f[::-1] for f in vs.f], vs.w, vs.c); vs = join([vs, _bk]); vs.w = np.array([outer.w[near(q)] for q in vs.v]); vest_ = [vs]; vb = BVHTree.FromPolygons([Vector(q) for q in vs.v], vs.f)
def onv(q, sz, col, off=0.0, bev=0.18):
    r = vb.find_nearest(Vector(q)); z = np.array(r[1].normalized()); z = z if z @ (np.array(q) * [1, 0, 1]) > 0 else -z; c = np.array(r[0]) + z * (sz[2] / 2 * 0.8 + off); up = np.array([0, 1, 0]) - z * z[1]; up /= np.linalg.norm(up); return ride(box(c, sz, col, np.stack([np.cross(up, z), up, z], 1), bev), True)
for s in (1, -1):
    for i, dx in enumerate((0.32, 0.98)): vest_ += [onv([s * dx, 3.35, 2.4], (0.56, 0.92, 0.34), C['vest'] * 0.9), onv([s * dx, 3.72, 2.4], (0.60, 0.30, 0.40), C['vest'] * 1.1)]
    vest_.append(onv([s * 0.75, 5.0, 2.4], (0.62, 0.55, 0.14), C['vest'] * 0.92))
    vest_.append(ride(strap([[s * 0.85, 5.7, 1.4], [s * 0.95, 6.45, 0.5], [s * 0.88, 6.2, -0.55], [s * 0.85, 5.5, -1.3]], 0.62, C['vest'], 20, 0.12, 0.10)))
for y_ in (4.35, 4.62): vest_.append(ringy(y_, 0.10, C['vest'] * 0.8, 0.24, 0.03) if False else onv([0, y_, 2.6], (1.9, 0.09, 0.05), C['vest'] * 0.8))
