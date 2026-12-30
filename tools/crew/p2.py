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
trim = [hel]; strapH = []
for a in (1.15, -1.15, math.pi): q = np.array([math.sin(a) * 0.93, 0.30, math.cos(a) * 0.93 * 1.17]); m = lathe([(0.001, 0.02), (0.035, 0.015), (0.045, 0)], C['helm'] * 0.8, 8); m.v = m.v @ np.array(Vector((0, 1, 0)).rotation_difference(Vector(q * [1, 0, 1]).normalized()).to_matrix()).T + HC + q; m.w = one('head', len(m.v)); m.f = [f[::-1] for f in m.f]; trim.append(m)
chin = [[s * 0.84, HC[1] - 0.05, 0.62] for s in (1,)] + [[0.80, EL[1] - 0.35, 0.72], [0.66, EL[1] - 0.95, 0.95], [0.38, EL[1] - 1.24, 1.18], [0, EL[1] - 1.33, 1.24], [-0.38, EL[1] - 1.24, 1.18], [-0.66, EL[1] - 0.95, 0.95], [-0.80, EL[1] - 0.35, 0.72], [-0.84, HC[1] - 0.05, 0.62]]
hb = BVHTree.FromPolygons([Vector(q) for q in bala.v], bala.f)
def on(bvh, q, off): r = bvh.find_nearest(Vector(q)); return np.array(r[0] + r[1].normalized() * off), np.array(r[1].normalized())
def curve(pts, n):
    pts = np.array(pts, float); t = np.linspace(0, len(pts) - 1, n); i = np.clip(t.astype(int), 0, len(pts) - 2); f = (t - i)[:, None]; g = lambda k: pts[np.clip(k, 0, len(pts) - 1)]
    return 0.5 * (2 * g(i) + (g(i + 1) - g(i - 1)) * f + (2 * g(i - 1) - 5 * g(i) + 4 * g(i + 1) - g(i + 2)) * f ** 2 + (3 * g(i) - g(i - 1) - 3 * g(i + 1) + g(i + 2)) * f ** 3)
m = tube([on(hb, q, 0.02)[0] for q in curve(chin, 30)], 0.045, C['strap'], 6, 0.35); m.w = one('head', len(m.v)); strapH.append(m)
# things worn on the tunic: they follow the cloth under them (weights of the nearest vertex)
ob = BVHTree.FromPolygons([Vector(q) for q in soft.v], soft.f); ov = soft.v; tb = BVHTree.FromPolygons([Vector(q) for q in soft.v], [f for f in soft.f if np.abs(soft.v[f, 0]).max() < 2.1])
def near(q): return np.linalg.norm(ov - np.array(q), axis=1).argmin()
def ride(m, rigid=False):
    if rigid: m.w = np.tile(outer.w[near(m.v.mean(0))], (len(m.v), 1))
    else: m.w = np.array([outer.w[near(q)] for q in m.v])
    return m
def strap(pts, w, col, n=26, off=0.035, th=0.03):
    # a flat band lying on the cloth
    c = [on(ob, q, off) for q in curve(pts, n)]; P = np.array([q[0] for q in c]); N = np.array([q[1] for q in c]); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(T, N); B /= np.linalg.norm(B, axis=1, keepdims=True)
    for _ in range(6): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    c = [on(ob, q, off) for q in P]; P = np.array([q[0] for q in c]); N = np.array([q[1] for q in c])
    for _ in range(3): N[1:-1] = (N[:-2] + 2 * N[1:-1] + N[2:]) / 4
    N /= np.linalg.norm(N, axis=1, keepdims=True); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(T, N); B /= np.linalg.norm(B, axis=1, keepdims=True)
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
bl = ringy(WY, 0.44, C["strap"], 0.11); bl.f = [f[::-1] for f in bl.f]; kit = [ride(bl)]; buckle = [front([0, WY, 3], (0.42, 0.42, 0.06), C['metal'], off=0.12)]; ys, pouch, pock, small, coll, board = [], [], [], [], [], []
for s in (1, -1):
    ys.append(strap([[s * 0.80, WY + 0.1, 1.5], [s * 0.86, 4.0, 1.6], [s * 0.95, 5.6, 1.4], [s * 0.98, 6.45, 0.5], [s * 0.75, 6.1, -0.6], [s * 0.35, 5.2, -1.3], [s * 0.08, 4.6, -1.4]], 0.27, C['strap'], 40))
    for i, dx in enumerate((0.52, 0.95, 1.36)): # ammunition pouches
        q = [s * dx, WY - 0.05, 2]; pouch.append(front(q, (0.38, 0.62, 0.34), C['strap'] * 1.5, off=0.06)); pouch.append(front([s * dx, WY + 0.12, 2], (0.42, 0.26, 0.40), C['strap'] * 1.9, off=0.05))
    pock.append(patch([s * 0.92, 4.5, 2], 0.95, 0.95, C['tunic'] * 0.86, 0.05)); pock.append(patch([s * 0.92, 4.92, 2], 1.02, 0.34, C['tunic'] * 1.1, 0.10, 6, 3)) # breast pockets
    pock.append(patch([s * 1.1, 0.75, 2], 1.0, 1.15, C['tunic'] * 0.86, 0.06)); pock.append(patch([s * 1.1, 1.28, 2], 1.08, 0.36, C['tunic'] * 1.1, 0.12, 6, 3)) # skirt pockets
    for yy in (4.82, ): small.append(front([s * 0.86, yy, 2], (0.10, 0.10, 0.05), C['metal'], off=0.08))
    board.append(strap([[s * 0.75, 6.6, 0.25], [s * 1.15, 6.45, 0.25], [s * 1.6, 6.25, 0.22]], 0.34, C['collar'], 9, 0.0, 0.05)) # shoulder boards
    pass
ys.append(strap([[0, 4.7, -1.4], [0, 3.6, -1.4], [0, WY, -1.4]], 0.27, C['strap'], 14))
coll.append(strap([[0.07, 6.2, 1.5], [0.07, 5, 1.8], [0.07, 3.5, 1.7], [0.07, 1.5, 1.7], [0.07, -0.6, 1.8]], 0.05, C['tunic'] * 0.55, 30, 0.012, 0.012))
for yy in (5.75, 4.9, 4.05, 3.2, 1.55): small.append(front([0, yy, 2.4], (0.10, 0.10, 0.05), C['metal'] * 0.8, off=0.02))
back = [front([-0.95, 1.55, -2], (1.05, 1.05, 0.42), C['bag'], off=0.05), front([-0.95, 1.95, -2], (1.10, 0.42, 0.47), C['bag'] * 1.12, off=0.05), front([0.95, 1.55, -2], (0.62, 1.0, 0.46), C['bag'] * 0.8, off=0.05), front([0.95, 2.05, -2], (0.24, 0.2, 0.24), C['strap'], off=0.1)] # bread bag and flask
rol = [tube(np.stack([np.linspace(-1.25, 1.25, 9), np.full(9, 3.35), np.full(9, on(ob, [0, 3.35, -2], 0.36)[0][2])], 1), 0.36, C['bag'] * 1.1, 14)] + [tube(np.stack([np.linspace(x - 0.05, x + 0.05, 2), np.full(2, 3.35), np.full(2, on(ob, [0, 3.35, -2], 0.36)[0][2])], 1), 0.385, C['strap'], 14) for x in (-0.7, 0.7)]
back += [ride(m, True) for m in rol]
# neckerchief
sc = []
for i, (yy, r, g) in enumerate(((6.88, 0.80, 0.17), (7.10, 0.74, 0.16), (7.28, 0.70, 0.13))):
    a = np.linspace(0, 2 * np.pi, 33)[:-1]; P = np.array([[np.sin(q) * r, yy + 0.13 * -np.cos(q) + 0.05 * math.sin(q * 3 + i * 2), 0.36 + np.cos(q) * r * 1.02 + i * 0.03] for q in a]); R = []
    for j in range(32): d = np.array([math.sin(a[j]), 0, math.cos(a[j])]); g2 = g * (1 + 0.18 * math.sin(q_ := a[j] * 5 + i)); R.append([P[j] + g2 * (math.cos(u) * d + math.sin(u) * np.array([0, 1, 0])) for u in np.arange(8) / 8 * 2 * np.pi])
    R = np.array(R); m = grid(np.concatenate([R, R[:1]]), C['scarf'], cap=False); m.f = [f[::-1] for f in m.f]; m.w = one('neck01', len(m.v)) * 0.6 + one('neck02', len(m.v)) * 0.4; sc.append(m)

def collar(col):
    rim = tunic.v[(tunic.v[:, 1] > 6.55) & (np.abs(tunic.v[:, 0]) < 1.3)]; mid = np.array([0, 0, 0.32]); an = np.arctan2(rim[:, 0], rim[:, 2] - mid[2]); A_ = np.linspace(0.10, 2 * np.pi - 0.10, 46); R_ = []
    for a in A_:
        w_ = np.exp(-(((an - a + np.pi) % (2 * np.pi) - np.pi) / 0.22) ** 2) * (rim[:, 1] > rim[:, 1].max() - 1.2); near_ = np.abs((an - a + np.pi) % (2 * np.pi) - np.pi) < 0.3; q = rim[near_]; top = q[q[:, 1] > q[:, 1].max() - 0.12].mean(0); d = np.array([math.sin(a), 0, math.cos(a)]); rad = np.hypot(top[0], top[2] - mid[2]); f = max(0, math.cos(a)); y0 = top[1]; fr = math.exp(-(min(a, 2 * np.pi - a) / 0.45) ** 2)
        R_.append([a, rad, y0, fr])
    R_ = np.array(R_)
    for _ in range(6): R_[1:-1, 1:3] = (R_[:-2, 1:3] + 2 * R_[1:-1, 1:3] + R_[2:, 1:3]) / 4
    P = []
    for a, rad, y0, fr in R_:
        d = np.array([math.sin(a), 0, math.cos(a)]); p = lambda r, y_: np.array([0, y_, mid[2]]) + d * r; low = np.array([p(rad + 0.24 + 0.14 * fr, y0 - 0.36 - 0.22 * fr)])[0]; r_ = ob.find_nearest(Vector(low)); g = np.array(r_[0]) + np.array(r_[1].normalized()) * 0.09; low = g if np.linalg.norm(g - low) < 0.45 else low
        P.append([p(rad - 0.03, y0 - 0.18), p(rad - 0.01, y0 + 0.04), p(rad + 0.05, y0 + 0.075), p(rad + 0.12, y0 + 0.03), low * 0.5 + p(rad + 0.14, y0 + 0.0) * 0.5 + d * 0.05, low + d * 0.02, low - [0, 0.03, 0] - d * 0.02, low * 0.5 + p(rad + 0.10, y0 - 0.05) * 0.5])
    m = grid(np.array(P), col); return ride(m)
coll.append(collar(C['tunic'] * 0.92))
# boots: a welt, a heel, the edge of the shaft, a strap over the instep
bv_ = BVHTree.FromPolygons([Vector(q) for q in boots.v], boots.f)
