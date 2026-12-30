# ---------------------------------------------------------------- the balaclava: black knitted cloth over head and neck, only the eyes are seen
fullhd = M(hd.v.copy(), hd.f, hd.w, hd.c); hT = BVHTree.FromPolygons([Vector(q) for q in fullhd.v], fullhd.f)
def eyeR(P, w=0.58, h=0.185, y0=0.03):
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
for a in np.linspace(0, 2 * np.pi, 97):
    c_, s_ = np.cos(a), np.sin(a); r = (abs(c_ / 0.58) ** 3.2 + abs(s_ / 0.185) ** 2.6) ** (-1 / 2.8) * 1.0; q = np.array([c_ * r, EL[1] + 0.03 + s_ * r, 4.0]); h_ = hT.ray_cast(Vector(q), Vector((0, 0, -1))); hem.append(np.array(h_[0]) + np.array(h_[1]) * 0.035)
hem = np.array(hem)[:-1]
for _ in range(10): hem = (np.roll(hem, 1, 0) + np.roll(hem, -1, 0) + 2 * hem) / 4
hem[:, 2] += 0.012; hem = tube(np.vstack([hem, hem[:4]]), 0.055, kn_ * 1.15, 8); hem.w = one('head', len(hem.v))
# of the face only what is seen is kept
hd = take_ = None; ff = [f for f in fullhd.f if eyeR(fullhd.v[f].mean(0))[0] < 1.55]; us = np.unique(np.concatenate([np.asarray(f) for f in ff])); mp_ = -np.ones(len(fullhd.v), int); mp_[us] = np.arange(len(us)); hd = M(fullhd.v[us], [[int(mp_[j]) for j in f] for f in ff], fullhd.w[us], fullhd.c[us])
hd = subdiv(hd, 2); smooth(hd, 2, 0.4); p = hd.v; ax_ = np.abs(p[:, 0]) - 0.31; y_ = p[:, 1] - (EL[1] + 0.165 + 0.10 * ax_ - 0.45 * ax_ ** 2)
brow = np.exp(-(np.abs(ax_ / 0.20) ** 4 + np.abs(y_ / (0.036 - 0.05 * ax_)) ** 3)) * (0.62 + 0.38 * np.sin(p[:, 0] * 260 + np.sign(p[:, 0]) * p[:, 1] * 190)); hd.c = hd.c * (1 - 0.85 * brow[:, None]) + lin('2a1d14') * 0.85 * brow[:, None]
print('eye', eyes[0].R, eyes[0].c0, EL, flush=True)
for e in eyes:
    # lids lie on the ball; at their edge the lashes, a dark line, stronger above
    d = hd.v - e.c0; r = np.linalg.norm(d, axis=1); nr_ = (d[:, 2] > 0) & (r < e.R * 1.6); low_ = nr_ & (r < e.R + 0.012) & (r > e.R * 0.9); hd.v[low_] = e.c0 + d[low_] / r[low_, None] * (e.R + 0.012)
    r = np.linalg.norm(hd.v - e.c0, axis=1); k = np.where(nr_, np.clip(1 - (r - e.R - 0.012) / 0.014, 0, 1), 0) * np.where(d[:, 1] > 0, 0.85, 0.35); hd.c = hd.c * (1 - k[:, None]) + lin('1d130e') * k[:, None]
# ---------------------------------------------------------------- black leather gloves: over the whole hand, thicker than the skin, a welt at the wrist, seams on the back
g_ = subdiv(hands, 1); smooth(g_, 14, 0.5); n_ = normals(g_.v, g_.f); ext, seam = np.full(len(g_.v), 0.05), np.zeros(len(g_.v))
for e in 'LR':
    w_, k_ = head('wrist.' + e), head('lowerarm02.' + e); ax = (k_ - w_) / np.linalg.norm(k_ - w_); t = (g_.v - w_) @ ax; on_ = np.sign(g_.v[:, 0]) == np.sign(w_[0]); ext += on_ * (0.045 * np.exp(-((t - 0.30) / 0.055) ** 2) + 0.012 * np.exp(-((t - 0.12) / 0.03) ** 2)); seam += on_ * np.exp(-((t - 0.20) / 0.02) ** 2)
g_.v += n_ * ext[:, None]; g_.c = np.tile(lin('17171a'), (len(g_.v), 1)) * (1 + 0.35 * noise(g_.v * 5))[:, None] * (1 - 0.6 * np.clip(seam, 0, 1))[:, None]; hands = g_
