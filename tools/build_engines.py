"""Engine loops, one pair (idle, running) per kind of engine, from CC0 recordings on freesound.org -> assets/audio/engines/*.ogg
usage: python3 tools/build_engines.py <folder with the recordings as <id>.mp3>   (needs numpy, scipy, ffmpeg)
Every loop: a steady stretch (or a rev made steady by following its tone), its end blended into its start, the loudness (A-weighted) of the
Leopard recordings the game had before. Prints the tone ratio running : idle, which js/enginesnd.js uses to keep the pitch joined."""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt
SR = 44100
SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio')

def read(p):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def cut(i, a, b): return read(f'{SRC}/{i}.mp3')[int(a * SR):int(b * SR)]
def warp(x, r):  # play faster by r (number or one value per sample)
    pos = np.arange(0, len(x) - 1, r) if np.isscalar(r) else None
    if pos is None:
        t, pos = 0.0, []
        while t < len(x) - 2: pos.append(t); t += r[int(t)]
        pos = np.array(pos)
    if np.isscalar(r) and r > 1.05: x = sosfiltfilt(butter(6, 0.46 / r * SR, fs=SR, output='sos'), x)
    return np.interp(pos, np.arange(len(x)), x)
def steady(x, guide, tol=0.07):
    """guide: [(s, Hz), ...] of one tone; follows it within tol and makes it constant (the mean)"""
    n, h = 8192, 1024; ts, fs = [], []
    for i in range(0, len(x) - n, h):
        t = (i + n / 2) / SR; g = np.interp(t, [a for a, _ in guide], [b for _, b in guide]); w = np.abs(np.fft.rfft(x[i:i + n] * np.hanning(n), 8 * n)); f = np.arange(len(w)) * SR / (8 * n); m = (f > g * (1 - tol)) & (f < g * (1 + tol)); ts.append(t); fs.append(f[m][np.argmax(w[m])])
    fs = np.convolve(np.pad(np.array(fs), 4, mode='edge'), np.hanning(11)[1:-1] / np.hanning(11).sum(), 'valid'); F = float(np.mean(fs)); return warp(x, F / np.interp(np.arange(len(x)) / SR, ts, fs)), F
def hp(x, f, o=2): return sosfilt(butter(o, f, 'highpass', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'lowpass', fs=SR, output='sos'), x)
def aw(x):
    X = np.abs(np.fft.rfft(x)) ** 2; f = np.arange(len(X)) * SR / len(x); f2 = f * f; A = 12194 ** 2 * f2 * f2 / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-9) * 1.2589; return np.sqrt((X * A * A).sum()) / len(x)
def even(x):  # slow swells of the recording levelled
    e = np.sqrt(sosfiltfilt(butter(2, 1.2, fs=SR, output='sos'), x * x).clip(1e-9)); return x * (np.median(e) / e.clip(np.median(e) * 0.4)) ** 0.7
def loop(x, sec, fade=0.35):
    x = even(hp(x, 28)); F = int(fade * SR); N = min(int(sec * SR), len(x) - F - 1); best = (-9, N)  # the length whose tail fits its head best
    for n in range(N, max(N - int(0.14 * SR), F), -7):
        a, b = x[:F:4], x[n:n + F:4]; c = float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum() + 1e-12)); best = max(best, (c, n))
    n = best[1]; y = x[:n].copy(); c = max(0.0, best[0]); u = np.linspace(0, 1, F); g = 1 / np.sqrt(u * u + (1 - u) ** 2 + 2 * c * u * (1 - u)); y[:F] = (x[:F] * u + x[n:n + F] * (1 - u)) * g; return y, best[0]

REF = {k: aw(read(f'{OUT}/{f}.ogg')) for k, f in (('lo', 'engine_idle'), ('hi', 'engine_run'))}
def save(name, k, x, sec=3.6):
    x, c = loop(x, sec); x = x / (np.sqrt(np.mean(x * x)) + 1e-9); x = np.tanh(x * 0.32) / 0.32  # (peaks rounded: a phone's speaker gets more of the low tones' harmonics)
    x *= REF[k] / aw(x); p = np.abs(x).max(); x *= min(1, 0.97 / p); d = os.path.join(OUT, 'engines'); os.makedirs(d, exist_ok=True); f = f'{d}/{name}_{k}.ogg'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libvorbis', '-q:a', '3', f], input=x.astype(np.float32).tobytes(), check=True); print(f'  {name}_{k} {len(x) / SR:.2f} s, seam {c:.2f}, peak {min(p, 9):.2f}, {os.path.getsize(f) // 1024} KB')
def pair(name, lo, hi, ratio): print(f'{name}: ratio {ratio:.2f}'); save(name, 'lo', lo); save(name, 'hi', hi)

J = {}
def job(f): J[f.__name__] = f; return f
@job
def radial(): x, F = steady(cut(437734, 18.8, 21.6), [(0, 145), (0.5, 152), (1.1, 157), (1.6, 165), (2.1, 171), (2.8, 150)], 0.06); pair('radial', cut(437734, 28.5, 36.5), x, F / 86)
@job
def v12p(): x, F = steady(cut(276597, 1.9, 4.7), [(0, 128), (2.8, 127)], 0.09); pair('v12p', cut(276597, 27, 34), x, F / 85)
@job
def v8(): pair('v8', cut(432508, 60, 67), cut(432508, 23.2, 26.9), 1.45)
@job
def i6(): x = cut(435212, 44.5, 54); pair('i6', cut(435212, 66, 73), lp(warp(x, 1.95), 5200), 1.95)
@job
def boxer(): x, F = steady(cut(273334, 22.7, 25.1), [(0, 146), (2.4, 149)], 0.08); pair('boxer', cut(273334, 0.4, 6.2), x, F / 5 / 11.8)
@job
def d6(): x, F = steady(cut(418436, 14.8, 19.6), [(0, 121), (0.8, 115), (1.2, 108), (1.8, 107), (2.3, 114), (3, 121), (3.6, 129), (4.8, 126)], 0.05); pair('d6', cut(435656, 12, 20), x, F / 2 / 30.4)
@job
def v2(): x, F = steady(cut(405086, 14.4, 19.8), [(0, 77), (0.6, 83), (1.2, 94), (1.8, 97), (3.3, 99), (4.2, 94), (4.8, 85), (5.4, 81)], 0.06); pair('v2', cut(405086, 0.6, 8), x, F / 38)
@job
def two():  # two big two-stroke diesels, with the firing beat of a fast two-stroke V8 (made here) that their recording lacks at truck speed
    def beat(x, f):
        x = lp(x, 2400); n = len(x); rng = np.random.default_rng(2); w = np.interp(np.arange(n), np.linspace(0, n, 90), rng.normal(0, 0.012, 90)); ph = np.cumsum(2 * np.pi * f * (1 + w) / SR)
        q = sum(np.sin(ph * k / 2 + k * k) * (0.35 if k % 2 else 1) / (k / 2) ** 0.75 for k in range(1, 29)); q /= q.std(); return x / x.std() * (0.75 + 0.35 * np.clip(q, -1.5, 2)) + 0.8 * q
    pair('two', beat(warp(cut(783839, 0.1, 4.7), 1.3), 66), beat(warp(cut(783840, 0.1, 4.7), 2.1), 66 * 2.19), 2.19)
@job
def air(): x = cut(128160, 4, 14); pair('air', x, lp(warp(x, 1.9), 7000), 1.9)
@job
def small(): x = cut(842194, 10, 27); pair('small', x[:8 * SR], lp(warp(x, 2.0), 6500), 2.0)
@job
def turbine():  # the rush of a fighter's engine with the thin whine of a turboprop over it
    def mix(r):
        a, b = warp(cut(322178, 26, 40), r), warp(cut(547050, 5, 19), r); n = min(len(a), len(b)); a, b = hp(a[:n], 160), hp(b[:n], 1500, 4); return a / a.std() + 1.1 * b / b.std()
    pair('turbine', mix(1.0), mix(1.45), 1.45)
if __name__ == '__main__':
    for k in (sys.argv[2:] or J): J[k]()
