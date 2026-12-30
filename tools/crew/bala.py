# ---------------------------------------------------------------- the balaclava: black knitted cloth over head and neck, only the eyes are seen
fullhd = M(hd.v.copy(), hd.f, hd.w, hd.c); hT = BVHTree.FromPolygons([Vector(q) for q in fullhd.v], fullhd.f)
def eyeR(P, w=0.60, h=0.175, y0=0.035):
    # 1 on the edge of the opening, less inside it (seen from the front)
    P = np.atleast_2d(P); r = (np.abs(P[:, 0] / w) ** 3.2 + np.abs((P[:, 1] - EL[1] - y0) / h) ** 2.6) ** (1 / 2.8); return np.where(P[:, 2] > 0.55, r, 9)
bala = subdiv(M(hd.v.copy(), hd.f, hd.w, hd.c), 1); GAP = 0.055
for k_ in range(5):
    smooth(bala, 6, 0.5)
    for i, q in enumerate(bala.v):
        r = hT.find_nearest(Vector(q)); n_ = np.array(r[1]); c_ = np.array(r[0]); d = (q - c_) @ n_
        if d < GAP and np.linalg.norm(q - c_) < 0.6: bala.v[i] = q + n_ * (GAP - d)
smooth(bala, 9, 0.5)
fc = np.array([bala.v[f].mean(0) for f in bala.f]); keep = eyeR(fc) > 1.0; bala.f = [f for f, k in zip(bala.f, keep) if k]; us = np.unique(np.concatenate([np.asarray(f) for f in bala.f])); mp_ = -np.ones(len(bala.v), int); mp_[us] = np.arange(len(us)); fd = [[int(mp_[j]) for j in f] for f in bala.f]
kn_ = lin('131416'); bala = M(bala.v[us], fd, bala.w[us], np.tile(kn_, (len(us), 1))); bala.c = bala.c * (1 + 0.25 * noise(bala.v * 3))[:, None]
bT = BVHTree.FromPolygons([Vector(q) for q in bala.v], bala.f); hem = []
for a in np.linspace(0, 2 * np.pi, 49):
    c_, s_ = np.cos(a), np.sin(a); r = (abs(c_ / 0.60) ** 3.2 + abs(s_ / 0.175) ** 2.6) ** (-1 / 2.8); q = np.array([c_ * r, EL[1] + 0.035 + s_ * r, 4.0]); h_ = hT.ray_cast(Vector(q), Vector((0, 0, -1))); hem.append(np.array(h_[0]) + np.array(h_[1]) * 0.035)
hem = tube(hem, 0.055, kn_ * 1.15, 8); hem.w = one('head', len(hem.v))
# of the face only what is seen is kept
hd = take_ = None; ff = [f for f in fullhd.f if eyeR(fullhd.v[f].mean(0))[0] < 1.55]; us = np.unique(np.concatenate([np.asarray(f) for f in ff])); mp_ = -np.ones(len(fullhd.v), int); mp_[us] = np.arange(len(us)); hd = M(fullhd.v[us], [[int(mp_[j]) for j in f] for f in ff], fullhd.w[us], fullhd.c[us])
