"""Record clips with Supertonic 3 (open neural voices) and check each one by transcribing it.

  pip install supertonic faster-whisper numpy
  HF_HUB_DISABLE_XET=1 python3 tools/voice.py alibi 4      # site, number of parallel workers

Reads <site>/clips.json, {"es/case1": [{"v": "F1", "t": "text", "sp": 0.95}, ...]}, which each site's build.py writes.
Writes <site>/audio/es/case1.mp3 (all clips back to back) and case1.json ([offset, length, voice, speed, text] per clip).
Clips that haven't changed are kept.
"""
import sys, re, json, subprocess, unicodedata, difflib, pathlib
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parent.parent

def spoken(t, lang):
    t = re.sub(r'[\[\]]', '', t)
    if lang != 'es': return re.sub(r'\s+([,.])', r'\1', re.sub(r'["“”«»]', '', t).replace('…', '...').replace('—', ',')).strip(' ,')
    # Spelling that makes the voice sound Mexican: s for c and z, a j sound in Oaxaca and México.
    for a, b in {'Oaxaca': 'Oajaca', 'México': 'Méjico', 'mexican': 'mejican', '…': '...', '1940': 'mil novecientos cuarenta'}.items(): t = t.replace(a, b)
    t = re.sub(r'xc(?=[eiéí])', 'x', t); t = re.sub(r'sc(?=[eiéí])', 's', t)
    t = re.sub(r'c(?=[eiéí])', 's', t); t = re.sub(r'C(?=[eiéí])', 'S', t); t = t.replace('z', 's').replace('Z', 'S')
    return re.sub(r'([.,?!¿¡])\s*,', r'\1', re.sub(r'["“”«»]', '', t).replace('—', ',')).strip(' ,')

def norm(t, lang):
    if lang == 'ru': return re.sub(r'[^а-яa-z0-9]', '', t.lower().replace('ё', 'е').replace('\u0301', ''))
    t = unicodedata.normalize('NFD', t.lower()); t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]', '', t).replace('z', 's').replace('ce', 'se').replace('ci', 'si').replace('h', '').replace('v', 'b').replace('ll', 'y')

def ff(args, data): return subprocess.run(['ffmpeg', '-v', 'error', *args], input=data, capture_output=True, check=True).stdout

def work(site, k, n):
    want = json.loads((ROOT / site / 'clips.json').read_text()); jobs = []
    for f, clips in sorted(want.items()):
        out = ROOT / site / 'audio' / f; js, mp = out.with_suffix('.json'), out.with_suffix('.mp3'); old = {}; have = []
        if js.exists():
            have = json.loads(js.read_text()); was = mp.read_bytes(); old = {tuple(x[2:]): was[x[0]:x[0] + x[1]] for x in have}
        if [x[2:] for x in have] != [[c['v'], c.get('sp', 1), c['t']] for c in clips]: jobs.append((f, clips, old, js, mp))
    jobs.sort(key=lambda j: -len(j[1])); jobs = jobs[k::n]
    if not jobs: return
    from supertonic import TTS
    from faster_whisper import WhisperModel
    tts = TTS(intra_op_num_threads=1, inter_op_num_threads=1); asr = WhisperModel('base', compute_type='int8', cpu_threads=1); styles = {}
    for f, clips, old, js, mp in jobs:
        lang = f.split('/')[0]; blob, idx, weak = b'', [], []
        for c in clips:
            key = (c['v'], c.get('sp', 1), c['t'])
            if key not in old:
                st = styles.setdefault(c['v'], tts.get_voice_style(c['v'])); best = None; short = len(norm(c['t'], lang)) < 9
                for go in range(4):
                    np.random.seed(go + 7)
                    w, _ = tts.synthesize(spoken(c['t'], lang), voice_style=st, lang=lang, total_steps=10, speed=key[1])
                    w = np.squeeze(w).astype(np.float32); on = np.where(abs(w) > .012 * abs(w).max())[0]
                    w = w[max(0, on[0] - 2600):on[-1] + 5300]; w = w * min(.09 / (np.sqrt((w ** 2).mean()) + 1e-6), .95 / abs(w).max())
                    w16 = np.frombuffer(ff(['-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-ar', '16000', '-f', 'f32le', '-'], w.tobytes()), np.float32)
                    got = ''.join(s.text for s in asr.transcribe(w16, language=lang, beam_size=1, without_timestamps=True)[0])
                    r = difflib.SequenceMatcher(None, norm(c['t'], lang), norm(got, lang)).ratio()
                    if best is None or r > best[0]: best = (r, w, got)
                    if r > (.7 if short else .88): break
                if best[0] < (.6 if short else .8): weak.append((round(best[0], 2), c['t'], best[2]))
                old[key] = ff(['-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-ar', '24000', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], best[1].tobytes())
            idx.append([len(blob), len(old[key]), *key]); blob += old[key]
        mp.parent.mkdir(parents=True, exist_ok=True); mp.write_bytes(blob); js.write_text(json.dumps(idx, ensure_ascii=False))
        print(f, len(idx), f'{len(blob) / 1000:.0f}KB', 'WEAK ' + str(weak) if weak else '', flush=True)

if __name__ == '__main__':
    site, n = sys.argv[1], int(sys.argv[2])
    if len(sys.argv) > 3: work(site, int(sys.argv[3]), n)
    else:
        ps = [subprocess.Popen([sys.executable, __file__, site, str(n), str(k)]) for k in range(n)]
        sys.exit(max(p.wait() for p in ps))
