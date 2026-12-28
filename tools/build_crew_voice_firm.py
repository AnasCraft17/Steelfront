#!/usr/bin/env python3
# Every crew line in a commanding delivery: short orders, voice pushed from the chest, pitch falling at the end instead of
# rising, little pause between the words. Same Chatterbox voices, Whisper check and cabin chain as
# build_crew_voice_chatterbox.py, but the reference clips are the crew's own synthetic voices barking orders (firm/<role>.wav,
# made with REFTEXT below). Moods: c = steady order, t = loud order, p = shouted order; b = the lines without a mood.
# usage: python3 tools/build_crew_voice_firm.py <chatterbox-onnx dir> <out dir> [shard/shards]  -> [<mood>_]<kind>_<n>.ogg
import os, sys, re, subprocess, zlib, numpy as np, soundfile as sf, librosa, pyworld as pw
HERE = os.path.dirname(os.path.abspath(__file__)); D, OUT = sys.argv[1], sys.argv[2]; k0, kn = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/'))
src = open(HERE + '/build_crew_voice_chatterbox.py').read(); ns = {'__file__': HERE + '/build_crew_voice_chatterbox.py', '__name__': 'base'}
exec(src[:src.index('for key, (role, lines) in L.items():')].replace('intra_op_num_threads = 4', 'intra_op_num_threads = ' + os.environ.get('THREADS', '2'))
     .replace("compute_type='int8',", "compute_type='int8', cpu_threads=int(os.environ.get('THREADS', '2')),")
     .replace('lg /= temp;', 'lg[START] = -1e9; lg[STOP + 1:] = -1e9; lg /= temp;'), ns)  # (only sound tokens and the stop)
tts, say, hear, wer, VOICE, L = (ns[k] for k in ('tts', 'say', 'hear', 'wer', 'VOICE', 'L'))
REFTEXT = 'Listen up! Hold the line! Gunner, target front! Fire! Driver, halt! Hold your position! Load! Now! Move out!'
REF = {r: f'{D}/firm/{r}.wav' for r in 'CGLDR'}
# exaggeration, temperature, mic drive dB, LUFS, pitch wanted (times the reference's), highest pitch allowed
MOOD = {'c': (0.65, 0.6, 4, -12.5, 1.0, 200), 't': (0.85, 0.65, 6, -11.5, 1.2, 250), 'p': (1.1, 0.7, 7, -10.5, 1.45, 290), 'b': (0.85, 0.65, 6, -11.5, 1.2, 250)}
T = {  # kind: (role, steady, loud, shouted)
 'thit':   ('C', ["Target hit!", "Good hit! Target hit!"], ["Target hit!", "Good shot! Target hit!"], ["Target hit! Hit him again!", "Target hit! Keep firing!"]),
 'enemy':  ('C', ["Enemy tank! Close!"], ["Enemy tank! Close!"], ["Tank! Right there! Fire!", "He's on us! Fire! Fire!"]),
 # (the installed "Fire!" calls were picked by hand from 24 takes of "Fire! Fire!" and 24 of "FIRE!" at exaggeration 1-1.6, the
 # single ones partly cut out of a double one: alone the word is often misheard; mic drive 8 dB, -10 LUFS)
 'fire':   ('G', ["Fire!", "Fire!"], ["Fire!", "Fire!"], ["Fire! Fire!", "Fire! Fire!"]),
 'up':     ('L', ["Loaded! Gun ready!", "Round loaded!"], ["Loaded! Gun ready!", "Loaded! Up!"], ["Loaded! Shoot!", "Loaded! Go! Go!"]),
 'hit':    ('D', ["We're hit! Still moving!"], ["We're hit! Still moving!"], ["We're hit! Hold on!", "We're hit bad! Keep fighting!", "Hit again! Moving now!"]),
 'bounce': ('D', ["Bounced off! Armor held!"], ["Bounced off! Armor held!"], ["Armor held! Hit him back!", "They're on us! Moving!"]),
 'kill':   ('C', ["Target destroyed! Good shooting!"], ["Target destroyed! Good shot!"], ["He's dead! Find the next one!", "We got him! Next target!"]),
 'nopen':  ('C', ["No effect! Fire again!"], ["No effect! Fire again!"], ["Didn't go through! Hit him again!"]),
 'ric':    ('C', ["Ricochet! Fire again!"], ["Ricochet! Fire again!"], ["It bounced! Hit him again!"]),
 'relocate': ('C', ["Driver! Back up! They see us!"], ["Driver! Back up! They see us!"], ["Back up! Back up! Move it!"]),
 'drv_move': ('D', ["Roger! Moving!"], ["Moving! Moving!"], ["Moving now! Hold on!"]),
 'now':    ('C', ["Fire now!", "Fire! Now!"], ["Fire now!", "Fire! Fire now!"], ["Fire now! Fire now!", "Fire! Fire! Fire now!"]), # laid and loaded
 'dir_on': ('C', ["On target!"], ["You're on target!"], ["You're on him! Fire!"]),
}
CLOCK = ['Twelve', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven']
for i, w in enumerate(CLOCK): T[f'clk{i}'] = ('C', [f"Enemy tank! {w} o'clock!"], [f"Enemy tank! {w} o'clock!"], [f"Tank! {w} o'clock! Fire!"])
for k, r, t in [('dir_l', 'C', "Traverse left!"), ('dir_r', 'C', "Traverse right!"), ('dir_u', 'C', "Aim higher!"), ('dir_d', 'C', "Aim lower!"), ('dir_l2', 'C', "A little left!"), ('dir_r2', 'C', "A little right!"),
                ('dir_u2', 'C', "A little up!"), ('dir_d2', 'C', "A little down!"), ('dir_st', 'C', "Stop! Too far!"), ('ident', 'G', "I see him!"), ('loading', 'L', "Loading!"), ('ready', 'C', "All right, crew! Let's go!"),
                ('rng_200', 'C', "Range, two hundred!"), ('rng_400', 'C', "Range, four hundred!"), ('rng_600', 'C', "Range, six hundred!"), ('rng_800', 'C', "Range, eight hundred!"), ('rng_1000', 'C', "Range, one thousand!"),
                ('rng_1500', 'C', "Range, fifteen hundred!"), ('rng_2000', 'C', "Range, two thousand!")]: T[k] = (r, [t], [], [])
WORDS = {200: 'two hundred', 400: 'four hundred', 600: 'six hundred', 800: 'eight hundred', 1000: 'one thousand', 1500: 'fifteen hundred', 2000: 'two thousand'}
def num(h):
    h = re.sub(r'(\d),(\d{3})', r'\1\2', h); h = re.sub(r'\b\d{3,4}\b', lambda m: WORDS.get(int(m[0]), m[0]), h)
    return re.sub(r'\b(\d+)(?::00)?\b', lambda m: CLOCK[int(m[1]) % 12].lower() if 0 < int(m[1]) <= 12 else m[0], h)
def shape(y, cap):  # the pitch falls at least 3 semitones over the last third (an order, not a question) and stays under the cap
    x = y.astype(np.float64); f0, t = pw.harvest(x, 24000, f0_floor=65, f0_ceil=600); v = np.where(f0 > 0)[0]
    if len(v) < 14: return y, 0, 0
    f, med = f0[v], float(np.median(f0[v])); e = max(5, len(v) // 6); end = 12 * np.log2(np.median(f[-e:]) / med); fall = min(0, -3 - end); down = min(0, 12 * np.log2(cap / med))
    if fall > -0.5 and down > -0.3: return y, med, end
    g = np.zeros(len(f0)); a = v[int(len(v) * 0.66)]; b = v[-1]; g[a:] = fall * np.clip((np.arange(a, len(f0)) - a) / max(1, b - a), 0, 1)
    sp = pw.cheaptrick(x, f0, t, 24000); ap = pw.d4c(x, f0, t, 24000)
    z = pw.synthesize(f0 * 2 ** ((g + down) / 12), sp, ap, 24000)[:len(y)]; return z.astype(np.float32), med * 2 ** (down / 12), end + fall
def push(y):  # share of the voice's energy at 1-4 kHz: a pushed voice has more of it than a relaxed one
    S = np.abs(librosa.stft(y, n_fft=1024)) ** 2; f = librosa.fft_frequencies(sr=24000, n_fft=1024); return 10 * np.log10(S[(f > 1000) & (f < 4000)].sum() / S[(f > 80) & (f < 1000)].sum())
# lines the voices mumble as letters or in one breath, said in other words
for k, i, t in [('sel_HE', 0, 'High explosive!'), ('sel_AP', 0, 'Armor piercing!'), ('fc_HE', 0, 'Gunner! High explosive! Troops!'), ('fc_HE', 1, 'Gunner! High explosive! Fire!'), ('fc_AP', 0, 'Gunner! Armor piercing! Tank!'),
                ('ack', 2, 'Understood!'), ('dir_d2', 1, 'A bit lower!'), ('loading', 1, 'Loading now!'), ('sel_APFSDS', 0, 'Armor piercing round!'),
                ('ack', 1, 'Copy that!'), ('sel_HEAT', 1, 'Heat is loaded!'), ('radio', 0, 'Contact reported!'), ('ready', 0, "Crew, report! Let's go!")]: L[k][1][i] = t
moods = {(k, m) for k, (r, *s) in T.items() for m, l in zip('ctp', s) if l}
jobs = [(m + '_', k, i, r, t) for k, (r, *sets) in T.items() for m, ls in zip('ctp', sets) for i, t in enumerate(ls, 1)]
jobs += [('', k, i, r, t if t.endswith(('!', '?')) else t + '!') for k, (r, ls) in L.items() if not all((k, m) in moods for m in 'ctp') for i, t in enumerate(ls, 1)]
if __name__ == '__main__':
    only = os.environ.get('ONLY'); jobs = [j for j in jobs if not only or re.fullmatch(only, f'{j[0]}{j[1]}_{j[2]}')][k0::kn]
    os.makedirs(OUT + '/_raw', exist_ok=True); base = {}
    for m, k, i, role, text in jobs:
        name = f'{m}{k}_{i}'; o = f'{OUT}/{name}.ogg'
        if os.path.exists(o): continue
        if role not in base: a, _ = librosa.load(REF[role], sr=24000); f, _t = pw.harvest(a.astype(np.float64), 24000, f0_floor=65, f0_ceil=600); base[role] = float(np.median(f[f > 0]))
        ex, temp, drive, lufs, hi, cap = MOOD[m[:1] or 'b']; best = None; n = len(text.split())
        for take in range(6):
            y = tts(say(text), REF[role], ex, temp=temp, seed=zlib.crc32(f'firm/{name}/{take}'.encode()) % (1 << 30), max_new=30 + 22 * n); y, _ = librosa.effects.trim(np.concatenate([np.zeros(240, np.float32), y]), top_db=32)
            if len(y) < 6000: continue
            y, med, end = shape(y, cap); p = f'{OUT}/_raw/{name}_{take}.wav'; sf.write(p, y, 24000); h = hear(p); w = wer(text, num(h)); d = len(y) / 24000
            ok = 0.13 * n < d < 0.42 * n + 0.75; s = (w == 0) * 3 + (w <= 0.2) + ok - w + push(y) / 10 - abs(np.log2(max(med, 60) / (base[role] * hi))) - d / n
            if best is None or s > best[0]: best = (s, p, h, w, d, med, end, ok)
            if best[3] == 0 and best[7] and (take >= 1 or (push(y) > -6.5 and end < -2.5 and med > 0.85 * base[role] * min(hi, cap / base[role]))): break  # understood and firm: done
        if best is None: print(name, 'CHECK no usable take', flush=True); continue
        s, p, h, w, d, med, end, ok = best; V = VOICE.replace('volume=6dB', f'volume={drive}dB')
        # tightened to an order's pace, attacks sharpened, then the cabin chain
        fc = (f"[0:a]aresample=44100,rubberband=tempo={1.1 if d > 0.3 * n else 1.03}:formant=preserved,acompressor=threshold=-22dB:ratio=4:attack=12:release=90:makeup=4,{V},loudnorm=I={lufs}:TP=-0.8,aresample=44100[v];"
              "anoisesrc=c=brown:a=0.5:r=44100,lowpass=f=140,tremolo=f=23:d=0.5,volume=0.2[e];anoisesrc=c=pink:a=0.004:r=44100,highpass=f=800,lowpass=f=3500[q];"
              "[v][e][q]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.95:level=disabled,afade=t=in:d=0.012[o]")
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-filter_complex', fc, '-map', '[o]', '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '4', o], check=True)
        print(name, 'take', take + 1, 'wer', round(w, 2), 'dur', round(d, 2), 'f0', round(med), 'end', round(end, 1), 'push', round(push(librosa.load(p, sr=24000)[0]), 1), 'OK' if w == 0 and ok else 'CHECK', '|', text, '->', h, flush=True)
    print('DONE', len(jobs), flush=True)
