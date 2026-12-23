#!/usr/bin/env python3
# Crew voices with Chatterbox TTS (Resemble AI, MIT licence; ONNX export onnx-community/chatterbox-ONNX) on
# onnxruntime, no PyTorch. Each crew member keeps the timbre of his earlier Kokoro voice (a ~9 s reference clip of
# his own Kokoro lines, ref/<role>.wav), the delivery comes from Chatterbox's emotion exaggeration. Every take is
# checked with Whisper (faster-whisper small.en): the best of 2-3 takes that is heard correctly is kept.
# usage: python3 tools/build_crew_voice_chatterbox.py <model dir: tokenizer.json, onnx/*.onnx(+_data), ref/C,G,L,D,R.wav> <out dir>
#   pip install onnxruntime librosa soundfile transformers faster-whisper   (HF_HUB_DISABLE_XET=1 for the Whisper download)
import os, sys
D = os.path.abspath(sys.argv[1])
# Chatterbox (MIT, onnx-community/chatterbox-ONNX) on onnxruntime: voice from a reference clip + emotion exaggeration
import os, sys, numpy as np, onnxruntime as ort, librosa, soundfile as sf
from transformers import AutoTokenizer
SR = 24000; START, STOP = 6561, 6562
o = ort.SessionOptions(); o.intra_op_num_threads = 4
S = {n: ort.InferenceSession(f'{D}/onnx/{n}.onnx', o) for n in ('speech_encoder', 'embed_tokens', 'language_model', 'conditional_decoder')}
tok = AutoTokenizer.from_pretrained(D)
_refc = {}
def ref(path):
    if path not in _refc:
        a, _ = librosa.load(path, sr=SR); _refc[path] = S['speech_encoder'].run(None, {'audio_values': a[None].astype(np.float32)})
    return _refc[path]
def tts(text, refwav, exag=0.5, temp=0.8, top_p=0.95, min_p=0.05, rep=1.2, seed=0, max_new=400):
    rng = np.random.default_rng(seed)
    ids = tok(text, return_tensors='np')['input_ids'].astype(np.int64)
    pos = np.where(ids >= START, 0, np.arange(ids.shape[1])[None] - 1)
    inp = {'input_ids': ids, 'position_ids': pos, 'exaggeration': np.array([exag], np.float32)}
    cond, ptok, xvec, pfeat = ref(refwav)
    gen = [START]; past = None
    for i in range(max_new):
        emb = S['embed_tokens'].run(None, inp)[0]
        if i == 0:
            emb = np.concatenate((cond, emb), 1); B, L, _ = emb.shape
            past = {f'past_key_values.{l}.{k}': np.zeros([1, 16, 0, 64], np.float32) for l in range(30) for k in ('key', 'value')}
            mask = np.ones((1, L), np.int64)
        logits, *pres = S['language_model'].run(None, dict(inputs_embeds=emb, attention_mask=mask, **past))
        lg = logits[0, -1].astype(np.float64)
        g = np.array(gen); sc = lg[g]; lg[g] = np.where(sc < 0, sc * rep, sc / rep)
        lg /= temp; p = np.exp(lg - lg.max()); p /= p.sum()
        p[p < min_p * p.max()] = 0
        srt = np.argsort(-p); cs = np.cumsum(p[srt]); cut = srt[cs > top_p * cs[-1]][1:]; p[cut] = 0; p /= p.sum()
        nt = int(rng.choice(len(p), p=p)); gen.append(nt)
        if nt == STOP: break
        inp['input_ids'] = np.array([[nt]], np.int64); inp['position_ids'] = np.array([[i + 1]], np.int64)
        mask = np.concatenate([mask, np.ones((1, 1), np.int64)], 1)
        for j, k in enumerate(past): past[k] = pres[j]
    st = np.array(gen[1:-1] if gen[-1] == STOP else gen[1:], np.int64)[None]
    st = np.concatenate([ptok, st], 1)
    wav = S['conditional_decoder'].run(None, {'speech_tokens': st, 'speaker_embeddings': xvec, 'speaker_features': pfeat})[0]
    return np.squeeze(wav, 0)

import sys, os, re, numpy as np, librosa
os.environ['HF_HUB_DISABLE_XET'] = '1'
from faster_whisper import WhisperModel
M = WhisperModel('small.en', device='cpu', compute_type='int8', download_root=D + '/whisper')
def hear(path):
    a, _ = librosa.load(path, sr=16000)
    s, _ = M.transcribe(a.astype(np.float32), beam_size=5, language='en'); return ' '.join(x.text for x in s).strip()
norm = lambda t: re.sub(r'[^a-z0-9 ]', '', t.lower().replace('-', ' ')).split()
def wer(ref, hyp):
    r, h = norm(ref), norm(hyp); d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(h) + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (r[i - 1] != h[j - 1]))
    return d[len(h)] / max(1, len(r))

# Crew voices with Chatterbox (MIT) via onnxruntime: each crew member keeps his Kokoro voice (reference clip), the
# delivery comes from Chatterbox's emotion exaggeration (urgent lines ~0.95, calm ~0.55). 2-3 takes per line,
# the take Whisper hears correctly and with the most pitch movement wins; then a light tank-intercom chain.
import os, sys, json, random, subprocess, numpy as np, soundfile as sf, librosa
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[2]; RAW = OUT + '/_raw'; os.makedirs(RAW, exist_ok=True)
src = open(REPO + '/tools/build_crew_voice.py').read(); ns = {}; exec(src[src.index('CLOCK'):src.index('jobs = []')], ns); L = ns['L']
REF = {r: f'{D}/ref/{r}.wav' for r in 'CGLDR'}
CALM = ('ack', 'ready', 'repaired', 'restock', 'radio', 'low', 'sel_', 'med', 'back', 'loading', 'repair', 'upA', 'clk')
AF = ("highpass=f=180,lowpass=f=4300,equalizer=f=2400:t=q:w=1.0:g=3,equalizer=f=250:t=q:w=1.0:g=-2,"
      "acompressor=threshold=-22dB:ratio=4:attack=8:release=90:makeup=4,asoftclip=type=tanh,"
      "apad=pad_dur=0.05,loudnorm=I=-15:TP=-1.2")
rng = random.Random(7); log = {}
def expr(y):
    f0, v, _ = librosa.pyin(y, fmin=60, fmax=500, sr=SR, frame_length=1024); f0 = f0[v & ~np.isnan(f0)]
    return float((12 * np.log2(f0 / np.median(f0))).std()) if len(f0) > 5 else 0.0
for key, (role, lines) in L.items():
    calm = key.startswith(CALM)
    for i, text in enumerate(lines, 1):
        name = f'{key}_{i}'; outp = f'{OUT}/{name}.ogg'
        if os.path.exists(outp): continue
        t = text if calm or text.rstrip().endswith(('!', '?')) else text.rstrip('.') + '!'
        best = None
        for take in range(3):
            ex = (0.55 if calm else 0.95) + rng.uniform(-0.08, 0.08)
            y = tts(t, REF[role], ex, seed=rng.randrange(1 << 30)); y, _ = librosa.effects.trim(y, top_db=38)
            p = f'{RAW}/{name}_t{take}.wav'; sf.write(p, y, SR)
            heard = hear(p); w = wer(text, heard); dur = len(y) / SR; words = len(text.split())
            ok_len = 0.25 * words < dur < 0.75 * words + 1.0
            score = (w <= 0.2) * 2 + ok_len + expr(y) / 10 - w
            if best is None or score > best[0]: best = (score, p, heard, w, ex, dur)
            if take >= 1 and best[3] <= 0.2 and 0.25 * words < best[5] < 0.75 * words + 1.0: break
        _, p, heard, w, ex, dur = best
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-af', AF, '-ar', '44100', '-ac', '1', f'{RAW}/{name}_p.wav'], check=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{RAW}/{name}_p.wav', '-f', 'lavfi', '-i', 'anoisesrc=c=pink:a=0.002:r=44100',
                        '-filter_complex', '[1:a]highpass=f=300,lowpass=f=4000[n];[0:a][n]amix=inputs=2:duration=first:weights=1 0.6:normalize=0,alimiter=limit=0.95',
                        '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '4', outp], check=True)
        log[name] = {'text': text, 'heard': heard, 'wer': round(w, 2), 'exag': round(ex, 2), 'dur': round(dur, 2)}
        print(name, round(w, 2), '|', text, '->', heard, flush=True)
        json.dump(log, open(OUT + '/log.json', 'w'), indent=1)
