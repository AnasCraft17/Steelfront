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
