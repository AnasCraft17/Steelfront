# Crew voices with Kokoro-82M (Apache-2.0, kokoro-onnx): a natural neural voice per crew member, urgent shouted
# delivery from the text itself, a small formant-preserving pitch lift (rubberband) and a light tank-intercom chain.
import os, re, sys, json, random, subprocess
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
# usage: python3 tools/build_crew_voice_kokoro.py <dir with kokoro-v1.0.onnx + voices-v1.0.bin> <out dir>
# (model files: github.com/thewh1teagle/kokoro-onnx releases, model-files-v1.0; pip install kokoro-onnx==0.4.9)
D = sys.argv[1]; OUT = sys.argv[2]; WAV = OUT + '/_wav'; os.makedirs(WAV, exist_ok=True)
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_crew_voice.py')).read()
ns = {}; exec(src[src.index('CLOCK'):src.index('jobs = []')], ns)   # the line list (L) and clock words, shared with gen2
L = ns['L']
VOICE = {'C': 'am_onyx', 'G': 'am_fenrir', 'L': 'am_michael', 'D': 'am_eric', 'R': 'am_puck'}
SEMI = {'C': 2.5, 'G': 2.0, 'L': 3.0, 'D': 2.0, 'R': 1.0}     # shouting raises the voice a little, not an octave
k = Kokoro(D + '/kokoro-v1.0.onnx', D + '/voices-v1.0.bin'); rng = random.Random(11)
AF = ("silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB:stop_duration=0.15,"
      "rubberband=pitch={p}:formant=preserved,"
      "highpass=f=120,lowpass=f=4500,equalizer=f=1800:t=q:w=1.2:g=3,equalizer=f=300:t=q:w=1.0:g=-2,"
      "acompressor=threshold=-20dB:ratio=3:attack=6:release=120:makeup=3,"
      "apad=pad_dur=0.05,loudnorm=I=-16:TP=-1.5")
counts = {}
for key, (role, lines) in L.items():
    for i, text in enumerate(lines, 1):
        wav, outp = f'{WAV}/{key}_{i}.wav', f'{OUT}/{key}_{i}.ogg'
        if not os.path.exists(wav):  # raw takes; the shipped files come from tools/crew_voice_expressive.py <roles.json dir> <this _wav dir> <out>
            a, sr = k.create(text, voice=VOICE[role], speed=1.22 + rng.uniform(0, 0.1), lang='en-us'); sf.write(wav, a, sr)
        mid = f'{WAV}/{key}_{i}_p.wav'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', AF.format(p=round(2 ** ((SEMI[role] + rng.uniform(-0.5, 0.5)) / 12), 4)), '-ar', '44100', '-ac', '1', mid], check=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mid, '-f', 'lavfi', '-i', 'anoisesrc=c=pink:a=0.0025:r=44100',
                        '-filter_complex', '[1:a]highpass=f=300,lowpass=f=4000[n];[0:a][n]amix=inputs=2:duration=first:weights=1 0.6:normalize=0,alimiter=limit=0.95',
                        '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '4', outp], check=True)
        counts[key] = counts.get(key, 0) + 1
print(json.dumps(counts))
