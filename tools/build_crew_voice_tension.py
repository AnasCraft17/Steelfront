#!/usr/bin/env python3
# The crew lines heard most often in three moods: c = calm, t = tense, p = panic (the game picks one from what is
# going on, see Game.tension in js/main.js). Same Chatterbox voices, Whisper check and cabin chain as
# build_crew_voice_chatterbox.py; the mood is emotion exaggeration, wording, mic drive and loudness.
# usage: python3 tools/build_crew_voice_tension.py <chatterbox-onnx dir> <out dir> [shard/shards]  -> <mood>_<kind>_<n>.ogg
import os, sys, re, random, subprocess, zlib, numpy as np, soundfile as sf, librosa, pyworld as pw
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[2]; k0, kn = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/'))
src = open(HERE + '/build_crew_voice_chatterbox.py').read(); ns = {'__file__': HERE + '/build_crew_voice_chatterbox.py', '__name__': 'base'}
exec(src[:src.index('for key, (role, lines) in L.items():')].replace('intra_op_num_threads = 4', 'intra_op_num_threads = 2'), ns)
tts, say, hear, wer, REF, VOICE = (ns[k] for k in ('tts', 'say', 'hear', 'wer', 'REF', 'VOICE'))
MOOD = {'c': (0.4, 0.6, 0, -15), 't': (0.9, 0.8, 4, -12.5), 'p': (1.5, 0.9, 6, -11)}  # exaggeration, temperature, mic drive dB, LUFS
T = {  # kind: (role, calm, tense, panic)
 'thit':   ('C', ["Target hit.", "Good hit. Target hit."], ["Target hit!", "Good shot! Target hit!"], ["Target hit! Target hit! Hit him again!", "Target hit! Keep shooting!"]),
 'enemy':  ('C', ["Enemy tank. Close by."], ["Enemy tank! Close!"], ["Tank! Tank! Right there! Shoot him!", "He's right on us! Shoot! Shoot!"]),
 'fire':   ('G', ["On the way.", "Firing."], ["On the way!", "Firing!"], ["Firing! Firing!", "On the way! On the way!"]),
 'up':     ('L', ["Loaded. Gun is ready.", "Round loaded."], ["Loaded! Gun ready!", "Loaded! Up!"], ["It's loaded! Shoot! Shoot!", "Loaded! Go! Go! Shoot!"]),
 'hit':    ('D', ["We took a hit. Still moving."], ["We're hit! Still moving!"], ["We're hit! We're hit! Get us out of here!", "They got us! We're hit bad!", "We're hit again! We have to move!"]),
 'bounce': ('D', ["That one bounced off."], ["Bounced off! Armor held!"], ["That was close! Get us out of here!", "They're shooting at us! Move! Move!"]),
 'kill':   ('C', ["Target destroyed. Good shooting."], ["Target destroyed! Good shot!"], ["He's dead! He's dead! Find the next one!", "We got him! We got him!"]),
 'nopen':  ('C', ["No effect. Fire again."], ["No effect! Fire again!"], ["It didn't go through! Shoot him again!"]),
 'ric':    ('C', ["Ricochet. Fire again."], ["Ricochet! Fire again!"], ["It bounced! Shoot him again! Hurry!"]),
 'relocate': ('C', ["Driver, back up. They have seen us."], ["Driver! Back up! They see us!"], ["Back up! Back up! Get us out of here!"]),
 'drv_move': ('D', ["Roger. Moving."], ["Moving! Moving!"], ["I'm trying! I'm moving!"]),
 'dir_on': ('C', ["On target."], ["You're on target!"], ["You're on him! Shoot! Shoot!"]),
}
CLOCK = ['Twelve', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven']
for i, w in enumerate(CLOCK): T[f'clk{i}'] = ('C', [f"Enemy tank, {w.lower()} o'clock."], [f"Enemy tank! {w} o'clock!"], [f"Tank! Tank! {w} o'clock! Shoot him!"])
# calm versions only: when it gets hot these are shouted (the lines of build_crew_voice_chatterbox.py)
for k, r, ls in [('dir_l', 'C', ["Traverse left."]), ('dir_r', 'C', ["Traverse right."]), ('dir_u', 'C', ["Aim higher."]), ('dir_d', 'C', ["Aim lower."]), ('dir_l2', 'C', ["A little left."]), ('dir_r2', 'C', ["A little right."]),
                 ('dir_u2', 'C', ["A little up."]), ('dir_d2', 'C', ["A little down."]), ('dir_st', 'C', ["Stop. Too far."]), ('ident', 'G', ["I see him."]), ('loading', 'L', ["Loading."]), ('ready', 'C', ["All right, crew. Let's go."]),
                 ('rng_200', 'C', ["Range, two hundred."]), ('rng_400', 'C', ["Range, four hundred."]), ('rng_600', 'C', ["Range, six hundred."]), ('rng_800', 'C', ["Range, eight hundred."]), ('rng_1000', 'C', ["Range, one thousand."]),
                 ('rng_1500', 'C', ["Range, fifteen hundred."]), ('rng_2000', 'C', ["Range, two thousand."])]: T[k] = (r, ls, [], [])
num = lambda h: re.sub(r'\b(\d+)(?::00)?\b', lambda m: CLOCK[int(m[1]) % 12].lower() if 0 < int(m[1]) <= 12 else m[0], h)
WORDS = {200: 'two hundred', 400: 'four hundred', 600: 'six hundred', 800: 'eight hundred', 1000: 'one thousand', 1500: 'fifteen hundred', 2000: 'two thousand'}
_num = num; num = lambda h: _num(re.sub(r'\b\d{3,4}\b', lambda m: WORDS.get(int(m[0]), m[0]), h.replace(',', '') if re.search(r'\d,\d', h) else h))
jobs = [(m, k, i, r, t) for k, (r, *sets) in T.items() for m, ls in zip('ctp', sets) for i, t in enumerate(ls, 1)][k0::kn]
os.makedirs(OUT + '/_raw', exist_ok=True)
for m, k, i, role, text in jobs:
    name = f'{m}_{k}_{i}'; o = f'{OUT}/{name}.ogg'
    if os.path.exists(o): continue
    ex, temp, drive, lufs = MOOD[m]; best = None
    for take in range(7):
        y = tts(say(text), REF[role], ex, temp=temp, seed=zlib.crc32(f'{name}/{take}'.encode()) % (1 << 30)); y, _ = librosa.effects.trim(y, top_db=38)
        p = f'{OUT}/_raw/{name}_{take}.wav'; sf.write(p, y, 24000); h = hear(p); w = wer(text, num(h)); d = len(y) / 24000; n = len(text.split())
        f0, _t = pw.harvest(y.astype(np.float64), 24000, f0_floor=70, f0_ceil=600); v = f0[f0 > 0]; med = float(np.median(v)) if len(v) > 10 else 0
        ok = 0.15 * n < d < 0.62 * n + 0.7; s = (w == 0) * 3 + (w <= 0.2) + ok - w + {'c': -med, 't': 0, 'p': med}[m] / 150
        if best is None or s > best[0]: best = (s, p, h, w, d, med, ok)
        if take >= 1 and best[3] == 0 and best[6]: break
    _, p, h, w, d, med, ok = best; sh = 330 / med if med > 340 else 1
    V = VOICE.replace('volume=6dB', f'volume={drive}dB'); pre = f'rubberband=pitch={sh:.4f}:formant=preserved,' if sh < 1 else ''
    fc = (f"[0:a]aresample=44100,{pre}{V},loudnorm=I={lufs}:TP=-0.8,aresample=44100[v];anoisesrc=c=brown:a=0.5:r=44100,lowpass=f=140,tremolo=f=23:d=0.5,volume=0.2[e];"
          "anoisesrc=c=pink:a=0.004:r=44100,highpass=f=800,lowpass=f=3500[q];[v][e][q]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.95:level=disabled,afade=t=in:d=0.03[o]")
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-filter_complex', fc, '-map', '[o]', '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '4', o], check=True)
    print(name, 'wer', round(w, 2), 'dur', round(d, 2), 'f0', round(med), 'OK' if w == 0 and ok else 'CHECK', '|', text, '->', h, flush=True)
print('DONE', flush=True)
