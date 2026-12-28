"""Record the sound pairs (pero/perro, был/бил), each word in six voices.

  python3 tools/pairs.py es SHARD SHARDS      # then once more with "join" to write the files
  python3 tools/pairs.py es join

Synthetic voices blur some of these contrasts, so a word is recorded up to four times per voice
and the pair with the clearest difference is kept. The judge is Whisper: how much likelier it finds
"perro" than "pero" must differ between the two recordings. Pairs that differ only in stress and are
spelled the same (Russian) are judged by how the length and loudness of the word are spread instead.
Voices that don't make the difference are left out, and pairs with fewer than four voices are dropped.
"""
import sys, json, re, pathlib, hashlib
import numpy as np
from build import ROOT, load_pairs
from record import spoken, ff

VOICES = ['F1', 'M4', 'F2', 'M1', 'F4', 'M2']
TMP = pathlib.Path('/tmp/pairs'); CLEAR, TILT = 2.0, .02
plain = lambda t: t.replace('\u0301', '')

def tidy(w):
    w = np.squeeze(w).astype(np.float32); on = np.where(abs(w) > .02 * abs(w).max())[0]
    w = w[max(0, on[0] - 2600):on[-1] + 5300]
    return w * min(.09 / (np.sqrt((w ** 2).mean()) + 1e-6), .95 / abs(w).max())

def tilt(w):
    """Where the weight of the word lies, from 0 (start) to 1 (end)."""
    e = np.convolve(w ** 2, np.ones(1100) / 1100, 'same'); on = np.where(e > .02 * e.max())[0]; e = e[on[0]:on[-1]]
    return float((np.linspace(0, 1, len(e)) * e).sum() / e.sum())

def main(lang, k, n):
    from supertonic import TTS
    from faster_whisper import WhisperModel
    from faster_whisper.tokenizer import Tokenizer
    tts = TTS(intra_op_num_threads=1, inter_op_num_threads=1); asr = WhisperModel('small', compute_type='int8', cpu_threads=1)
    tok = Tokenizer(asr.hf_tokenizer, True, task='transcribe', language=lang); style = {v: tts.get_voice_style(v) for v in VOICES}
    def lean(w, a, b):
        x = np.frombuffer(ff(['-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-ar', '16000', '-f', 'f32le', '-'], w.tobytes()), np.float32)
        f = asr.feature_extractor(x)[:, :600]; f = np.pad(f, ((0, 0), (0, 600 - f.shape[1]))); enc = asr.encode(f)
        def p(t):
            forms = [' ' + t.capitalize() + '.', ' ' + t]
            r = [asr.model.align(enc, tok.sot_sequence, [tok.encode(s)], [max(50, len(x) // 160)])[0] for s in forms]
            return max(float(np.log(np.array(y.text_token_probs[:len(tok.encode(s))]) + 1e-9).sum()) for y, s in zip(r, forms))
        return p(a) - p(b)
    TMP.mkdir(exist_ok=True)
    jobs = [(s, i, x) for s in load_pairs(lang) for i, x in enumerate(s['items'])]
    for s, i, x in jobs[k::n]:
        a, b = x['w']; same = plain(a) == plain(b); out = []
        for v in VOICES:
            if all((TMP / f"{lang}-{s['id']}-{i}-{v}-{q}.mp3").exists() for q in (0, 1)): out.append((v, 'kept', True)); continue
            takes = [[], []]
            for seed in range(4):
                for t, row in zip((a, b), takes):
                    np.random.seed(seed + 3); w, _ = tts.synthesize(spoken(t, '', lang) + '.', voice_style=style[v], lang=lang, total_steps=10, speed=.88); w = tidy(w)
                    row.append((-tilt(w) if same else lean(w, plain(a), plain(b)), w))
                A, B = max(takes[0], key=lambda r: r[0]), min(takes[1], key=lambda r: r[0]); gap = A[0] - B[0]; ok = gap > (TILT if same else CLEAR)
                if gap > (3 * TILT if same else 2 * CLEAR): break
            out.append((v, round(gap, 3), ok))
            if ok:
                for side, w in ((0, A[1]), (1, B[1])):
                    (TMP / f"{lang}-{s['id']}-{i}-{v}-{side}.mp3").write_bytes(ff(['-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-ar', '24000', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], w.tobytes()))
        print(s['id'], a, b, *[f'{v}:{g}{"" if ok else "✗"}' for v, g, ok in out], flush=True)

def join(lang):
    blob, idx = b'', []
    for s in load_pairs(lang):
        for i, x in enumerate(s['items']):
            have = [v for v in VOICES if all((TMP / f"{lang}-{s['id']}-{i}-{v}-{q}.mp3").exists() for q in (0, 1))]
            if s['id'] == 'stress':  # the weight must also sit later in the second word (hablo, habló)
                lie = lambda v, q: tilt(np.frombuffer(ff(['-i', str(TMP / f"{lang}-{s['id']}-{i}-{v}-{q}.mp3"), '-ar', '44100', '-f', 'f32le', '-'], None), np.float32))
                have = [v for v in have if lie(v, 1) - lie(v, 0) > 2 * TILT]
            if len(have) < 4: print('dropped', *x['w'], len(have)); continue
            for v in have:
                for q in (0, 1): mp3 = (TMP / f"{lang}-{s['id']}-{i}-{v}-{q}.mp3").read_bytes(); idx.append([len(blob), len(mp3), v, q, x['w'][q], s['id']]); blob += mp3
    out = ROOT / 'audio' / lang; (out / 'pairs.mp3').write_bytes(blob); (out / 'pairs.json').write_text(json.dumps(idx, ensure_ascii=False)); print(len(idx), 'clips', len(blob) // 1000, 'KB')

if __name__ == '__main__': join(sys.argv[1]) if sys.argv[2] == 'join' else main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]))
