# Usage: put this file next to a Piper install (bin/piper/piper) and the en-us-libritts-high model (libritts/),
# pip install pyworld soundfile scipy numpy, then: python3 build_crew_voice.py  (writes crew2/*.ogg)
# Expressive crew voice (GHPC-like): Piper LibriTTS (CC BY 4.0) -> WORLD vocoder re-pitch (shouted: higher pitch,
# wider pitch contour, a touch of formant tension) -> intercom chain -> ogg. Several takes per line.
import json, subprocess, os, sys, random
import numpy as np, soundfile as sf, pyworld as pw
from scipy.ndimage import median_filter, gaussian_filter1d
D = os.path.dirname(os.path.abspath(__file__)); OUT = D + '/crew2'; WAV = D + '/wav2'; os.makedirs(WAV, exist_ok=True); os.makedirs(OUT, exist_ok=True)
SPK = {'C': 380, 'G': 512, 'L': 788, 'D': 132, 'R': 248}
# target shouting pitch (Hz) and contour expansion per crew member
# measured on the GHPC clip: shouted crew F0 ~340-390 Hz, held high with a small arch per word (pyin)
TGT = {'C': (365, 0.55), 'G': (345, 0.5), 'L': (385, 0.6), 'D': (335, 0.5), 'R': (305, 0.5)}
CLOCK = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven']
L = {
 'enemy':   ('C', ["Contact! Tank! Close!", "Tank! Right there! Right there!", "Enemy armor! Close!"]),
 'fc_APFSDS': ('C', ["Gunner! Sabot! Tank!", "Gunner, sabot, tank!"]),
 'fc_HEAT': ('C', ["Gunner! Heat! Tank!", "Gunner, heat, tank!"]),
 'fc_HE':   ('C', ["Gunner! H E! Troops!", "Gunner, H E, target!"]),
 'fc_AP':   ('C', ["Gunner! A P! Tank!"]),
 # commander laying the gunner onto the target (the direction the gun still has to go)
 'dir_l':   ('C', ["Left! Traverse left!", "Left! Left!", "More left!"]),
 'dir_r':   ('C', ["Right! Traverse right!", "Right! Right!", "More right!"]),
 'dir_u':   ('C', ["Higher! Up a bit!", "Elevate! Higher!"]),
 'dir_d':   ('C', ["Lower! Down a bit!", "Drop it! Lower!"]),
 # the enemy has us: commander moves the driver, the driver answers
 'relocate': ('C', ["Driver, back up! They've spotted us!", "Driver, move! Move! We're spotted!", "Driver, reverse! Get us into cover!"]),
 'drv_move': ('D', ["Moving!", "Roger, backing up!"]),
 # range in a position report ("Tank! Eight o'clock!" + "Eight hundred!")
 'rng_200': ('C', ["Two hundred! Close!"]), 'rng_400': ('C', ["Four hundred!"]), 'rng_600': ('C', ["Six hundred!"]),
 'rng_800': ('C', ["Range, eight hundred!"]), 'rng_1000': ('C', ["One thousand!"]), 'rng_1500': ('C', ["Fifteen hundred!"]),
 'rng_2000': ('C', ["Two thousand! Far!"]),
 'dir_back': ('C', ["Behind us! Enemy behind!", "Contact rear! Traverse rear!", "Six o'clock! Behind us!"]),
 'dir_on':  ('C', ["On! On target!", "That's it! On him!", "Steady! You're on!"]),
 # fine laying (the commander's corrections get smaller as the gun closes in) and the overshoot call
 'dir_l2':  ('C', ["A little left!", "Touch left!"]),
 'dir_r2':  ('C', ["A little right!", "Right, a touch!"]),
 'dir_u2':  ('C', ["A little up!", "Touch up!"]),
 'dir_d2':  ('C', ["A little down!", "Touch down!"]),
 'dir_st':  ('C', ["Stop! You're past him!", "Too far! Come back!"]),
 'ident':   ('G', ["Identified!", "Identified! Target!", "Got him! Identified!"]),
 'fire':    ('G', ["On the way!", "On the way!", "Firing! On the way!"]),
 'loading': ('L', ["Loading!", "Loading sabot!"]),
 'up':      ('L', ["Gun up!", "Up! Up!", "Loaded! Up!"]),
 'upA':     ('G', ["Gun ready!", "Ready!"]),
 'target':  ('C', ["Target!", "Good hit! Target!", "Hit! It went in!"]),
 'thit':    ('C', ["Target hit!", "Good shot! Target hit!", "Target hit! Hit him again!"]),
 'nopen':   ('C', ["No effect! Re-engage!", "Didn't go through! Hit him again!", "Re-engage! Re-engage!"]),
 'ric':     ('C', ["Bounced! Re-engage!", "Ricochet! Hit him again!"]),
 'kill':    ('C', ["Target! Cease fire!", "He's burning! Cease fire!", "Target destroyed! Good shot, gunner!"]),
 'hit':     ('C', ["We're hit! We're hit!", "Penetration! We've been hit!"]),
 'bounce':  ('D', ["That one bounced!", "Holy, that was close!", "Armor held! Armor held!"]),
 'engine':  ('D', ["Engine's hit! Losing power!", "Engine damaged!"]),
 'engineX': ('D', ["Engine's dead! We're not moving!"]),
 'trans':   ('D', ["Transmission's hit!"]),
 'trackL':  ('D', ["Left track! We lost the left track!"]),
 'trackR':  ('D', ["Right track! We lost the right track!"]),
 'wheel':   ('D', ["Wheels are shot!"]),
 'barrel':  ('G', ["Gun tube's damaged!"]),
 'breech':  ('L', ["Breech is jammed!"]),
 'optics':  ('G', ["My sight's gone! I can't see!"]),
 'tdrive':  ('G', ["Turret drive's out! Going manual!"]),
 'fuel':    ('D', ["Fuel tank's hit!"]),
 'ammo':    ('L', ["Ammo rack's hit!"]),
 'blowoff': ('L', ["Ready rack cooked off! Blow-off panels!"]),
 'fireon':  ('C', ["Fire! Fire! Fire!", "We're on fire! Get it out!"]),
 'fireout': ('D', ["Fire's out! Fire's out!"]),
 'd_driver':    ('C', ["Driver's down! Driver!"]),
 'd_gunner':    ('C', ["Gunner's down! Gunner!"]),
 'd_commander': ('G', ["T C's down! Commander's hit!"]),
 'd_loader':    ('C', ["Loader's down!"]),
 'd_radio':     ('C', ["Radio operator's down!"]),
 'repair':  ('D', ["Fixing it! Hold position!"]),
 'repaired':('D', ["Good to go! Repairs done!"]),
 'med':     ('C', ["Hang on! I got you!"]),
 'back':    ('C', ["He's back up! He's good!"]),
 'low':     ('L', ["Running low on rounds!"]),
 'out':     ('L', ["We're out! No more rounds!"]),
 'restock': ('L', ["Ready rack restocked!"]),
 'sel_APFSDS': ('L', ["Sabot round!", "Sabot loaded!"]),
 'sel_AP':  ('L', ["A P!"]),
 'sel_HEAT':('L', ["Heat round!", "Heat loaded!"]),
 'sel_HE':  ('L', ["H E!"]),
 'sel_SMOKE':('L', ["Smoke!"]),
 'ready':   ('C', ["Crew, report! All right, let's go!", "Everybody up? Let's roll!"]),
 'ack':     ('C', ["Roger!", "Copy!", "Wilco!", "Got it!"]),
 'radio':   ('R', ["Contact report sent!", "Red one, contact, wait out!"]),
}
for i, w in enumerate(CLOCK): L['clk' + str(i)] = ('C', [f"Tank! {w} o'clock!" if i else "Tank! Twelve o'clock! Dead ahead!", f"Contact! {w} o'clock!" if i else "Contact! Front!"])
jobs = []
for k, (r, lines) in L.items():
    for i, t in enumerate(lines, 1): jobs.append({'text': t, 'speaker_id': SPK[r], 'output_file': f'{WAV}/{k}_{i}.wav', 'r': r})
def synth(js, ls, ns):
    if not js: return
    open(D + '/jobs2.jsonl', 'w').write('\n'.join(json.dumps({k: v for k, v in j.items() if k != 'r'}) for j in js) + '\n')
    subprocess.run(f'{D}/bin/piper/piper -m {D}/libritts/en-us-libritts-high.onnx --json-input --length_scale {ls} --noise_scale {ns} --noise_w 1.0 --sentence_silence 0.05 < {D}/jobs2.jsonl > /dev/null 2>&1', shell=True, check=True)
# fast, urgent delivery; more prosodic noise for life
if not all(os.path.exists(j['output_file']) for j in jobs): synth(jobs, 0.76, 0.85)
rng = random.Random(7)
def shout(src, dst, role):
    x, sr = sf.read(src); x = x.astype(np.float64)
    if x.ndim > 1: x = x.mean(1)
    f0, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=400, frame_period=5)
    sp = pw.cheaptrick(x, f0, t, sr); ap = pw.d4c(x, f0, t, sr)
    v = f0 > 0
    if v.sum() < 5: sf.write(dst, x, sr); return
    lf = np.log(f0[v]); med = np.median(lf); tgt, ex = TGT[role]
    ex *= rng.uniform(0.85, 1.15); tg = np.log(tgt * rng.uniform(0.95, 1.05))
    # each voiced run (a word) gets an arch: up into the stressed syllable, falling off at the end (shouted command)
    nf = np.zeros_like(f0); idx = np.where(v)[0]
    runs = np.split(idx, np.where(np.diff(idx) > 8)[0] + 1)
    for run in runs:
        n = len(run); u = np.linspace(0, 1, n)
        # smooth WORLD's pitch track (octave slips, jitter) so each word is one clean shouted arc
        lr = median_filter(np.log(f0[run]), size=min(9, n | 1), mode='nearest'); lr = gaussian_filter1d(lr, 3, mode='nearest')
        # GHPC: ~8% up over the first fifth of the word, held, ~7% down over the last fifth
        arch = 0.10 * (np.sin(np.pi * np.clip(u * 1.1, 0, 1)) ** 0.7 - 1) if n > 12 else -0.04 * u
        nf[run] = np.exp(tg + (lr - med) * ex + arch)
    # vocal effort: formants ~5% up (spectral envelope stretched), more energy 1.5-3.5 kHz
    fr = np.arange(sp.shape[1]) * sr / (2 * (sp.shape[1] - 1)); k = 1.10
    sp2 = np.array([np.interp(fr / k, fr, row) for row in sp])
    # GHPC band: energy centred 600-1200 Hz, -3 dB at 1.2-2.4 kHz, steep fall above ~2.4 kHz
    tilt = (1 + 1.0 * np.exp(-((fr - 1200) / 700) ** 2)) / (1 + (fr / 2900) ** 4); sp2 *= tilt[None, :] ** 2
    ap2 = np.clip(ap * 0.45, 0, 1)  # a little less breathy: pressed, strained phonation
    y = pw.synthesize(nf, sp2, ap2, sr, 5)
    y /= max(1e-6, np.abs(y).max()) / 0.9
    sf.write(dst, y, sr)
# CVC intercom: trim, band-limit, hard compression and drive (keyed throat mic), a bit of hiss
AF = ("silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_threshold=-42dB:stop_duration=0.12,"
      "atempo=1.04,highpass=f=300,lowpass=f=3400,equalizer=f=1300:t=q:w=1.0:g=4,equalizer=f=450:t=q:w=1.0:g=-4,"
      "acompressor=threshold=-24dB:ratio=6:attack=3:release=60:makeup=6,volume=1.6,asoftclip=type=tanh,"
      "highpass=f=380,lowpass=f=2900,lowpass=f=3100,apad=pad_dur=0.06,loudnorm=I=-15:TP=-1.2")
cnt = {}
for j in jobs:
    src = j['output_file']; base = os.path.basename(src)[:-4]; mid = WAV + '/' + base + '_s.wav'
    shout(src, mid, j['r'])
    mid2 = WAV + '/' + base + '_i.wav'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mid, '-af', AF, '-ar', '44100', '-ac', '1', mid2], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mid2, '-f', 'lavfi', '-i', 'anoisesrc=c=pink:a=0.006:r=44100',
                    '-filter_complex', '[1:a]highpass=f=400,lowpass=f=3000[n];[0:a][n]amix=inputs=2:duration=first:weights=1 0.6:normalize=0,alimiter=limit=0.95',
                    '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '3', f'{OUT}/{base}.ogg'], check=True)
    k = base.rsplit('_', 1)[0]; cnt[k] = cnt.get(k, 0) + 1
print(json.dumps(cnt))
