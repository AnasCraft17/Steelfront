# Expressive + gruff pass over the Kokoro takes (wav4): WORLD analysis, exaggerated intonation (x1.8 around the
# line's median), shouted lift on urgent lines, formants lowered ~7% (a bigger, heavier voice), a touch of rasp,
# then a driven intercom chain.
import os, sys, json, random, subprocess, glob
import numpy as np, soundfile as sf, pyworld as pw
from scipy.ndimage import median_filter, gaussian_filter1d
D = sys.argv[1]; WAV = sys.argv[2]; OUT = sys.argv[3]; os.makedirs(OUT, exist_ok=True); TMP = OUT + '/_t'; os.makedirs(TMP, exist_ok=True)
SEMI = {'C': -1.0, 'G': -0.5, 'L': 0.0, 'D': -1.0, 'R': -0.5}
ROLE = json.load(open(D + '/roles.json'))   # {line key: crew role}, from the L table in tools/build_crew_voice.py
CALM = ('ack', 'ready', 'repaired', 'restock', 'radio', 'low', 'sel_', 'med', 'back', 'loading', 'repair', 'upA')
EXAG = 2.0; FORM = 0.93; FAST = 1.1
rng = random.Random(5)
AF = ("silenceremove=stop_periods=-1:stop_threshold=-40dB:stop_duration=0.07:start_periods=1:start_threshold=-45dB,highpass=f=140,equalizer=f=180:t=q:w=1.0:g=3,equalizer=f=2600:t=q:w=1.0:g=6,equalizer=f=700:t=q:w=1.2:g=-2,"
      "acompressor=threshold=-26dB:ratio=8:attack=12:release=70:makeup=8,volume=9dB,asoftclip=type=atan,volume=-6dB,"
      "highpass=f=170,lowpass=f=3900,apad=pad_dur=0.05,loudnorm=I=-14:TP=-1.2")
for f in sorted(glob.glob(WAV + '/*.wav')):
    name = os.path.basename(f)[:-4]
    if name.endswith('_p'): continue
    key = name.rsplit('_', 1)[0]; role = ROLE[key]
    x, sr = sf.read(f); x = x.astype(np.float64)
    f0, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=500, frame_period=5); f0 = pw.stonemask(x, f0, t, sr)
    sp = pw.cheaptrick(x, f0, t, sr); ap = pw.d4c(x, f0, t, sr)
    v = f0 > 0; lf = np.log(np.where(v, f0, 1))
    if v.sum() > 5:
        m = np.median(lf[v]); lfs = lf.copy()
        lfs[v] = gaussian_filter1d(median_filter(lf[v], 5), 1.5)
        urgent = not key.startswith(CALM)
        lift = (SEMI[role] + (4.0 if urgent else 1.0) + rng.uniform(-0.4, 0.4)) / 12 * np.log(2)
        ex = EXAG if urgent else 1.5
        new = m + ex * (lfs - m) + lift
        # end-of-line fall softened into a clipped bark on urgent lines
        f0n = np.where(v, np.exp(np.clip(new, np.log(65), np.log(420))), 0)
    else: f0n = f0
    n = sp.shape[1]; idx = np.clip(np.arange(n) / FORM, 0, n - 1)
    sp2 = np.stack([np.interp(idx, np.arange(n), r) for r in sp])
    fr = np.linspace(0, sr / 2, n); ap2 = np.clip(ap + np.where(fr > 1500, 0.18 if not key.startswith(CALM) else 0.1, 0.0)[None, :], 0, 1)   # rasp up top
    # battle tempo: urgent lines 10% quicker (frames resampled in time; pitch and timbre kept)
    if not key.startswith(CALM):
        nf = len(f0n); src = np.clip(np.arange(int(nf / FAST)) * FAST, 0, nf - 1).astype(int)
        f0n, sp2, ap2 = f0n[src], sp2[src], ap2[src]
    y = pw.synthesize(f0n, sp2, ap2, sr, frame_period=5); y = y / (np.abs(y).max() + 1e-9) * 0.9
    tmp = f'{TMP}/{name}.wav'; sf.write(tmp, y, sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', AF, '-ar', '44100', '-ac', '1', tmp[:-4] + '_p.wav'], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp[:-4] + '_p.wav', '-f', 'lavfi', '-i', 'anoisesrc=c=pink:a=0.005:r=44100',
                    '-filter_complex', '[1:a]highpass=f=300,lowpass=f=4000[n];[0:a][n]amix=inputs=2:duration=first:weights=1 0.6:normalize=0,alimiter=limit=0.95',
                    '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '4', f'{OUT}/{name}.ogg'], check=True)
print(len(glob.glob(OUT + '/*.ogg')))
