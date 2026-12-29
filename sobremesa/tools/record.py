"""Record every line of the course with Supertonic 3 (open neural voices).

  pip install supertonic faster-whisper numpy soxr
  python3 tools/record.py es SHARD SHARDS        # run several shards side by side

Writes audio/<lang>/<lesson>.mp3 (all clips back to back) and <lesson>.json
([byte offset, byte length] per clip). Each clip is transcribed again and
re-recorded if the words don't come back.
"""
import sys, re, json, subprocess, unicodedata, difflib, pathlib, hashlib
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build import load, clips, stressed, marks, load_abc, load_numbers, load_detours, detour_clips, ROOT
from extra import ready
from supertonic import TTS
from faster_whisper import WhisperModel

VOICE = {'C': ('F1', .93), 'T': ('M4', 1), 'M': ('M1', 1), 'V': ('F4', 1), 'R': ('M2', .93), 'I': ('F2', 1), 'N': ('F5', .92)}
EXTRA = {'X': ['M3', 'M5'], 'Y': ['F3', 'F5']}
PACE = dict(a1=.9, a2=.95, b1=1.0, b2=1.03, c1=1.05, c2=1.05)

SIGNS = {'مطعم': 'مَطْعَم', 'صيدلية': 'صَيْدَلِيَّة', 'مخرج': 'مَخْرَج', 'مدخل': 'مَدْخَل', 'مفتوح': 'مَفْتوح', 'مغلق': 'مُغْلَق', 'مطار': 'مَطار', 'فندق': 'فُنْدُق', 'متحف': 'مُتْحَف', 'شارع الزيتون': 'شارِعُ الزَّيْتون'}  # street signs are printed without vowel marks
def spoken(t, name, lang):
    """Spelling that makes the voice sound Mexican: s for c/z, Oaxaca and México with a j sound."""
    if lang == 'fr': t = re.sub(r"\b(M|Mme)(?:\.|\b) (?=[A-ZÉ])", lambda m: {'M': 'Monsieur ', 'Mme': 'Madame '}[m[1]], t.replace('____', '...').replace("’", "'"))
    if lang == 'ar': t = SIGNS.get(t, t).replace('scarf', 'سْكارْف').replace(':', '،').replace('؛', '،')
    if lang != 'es': return re.sub(r'\s+([,.])', r'\1', re.sub(r'["“”«»]', '', t).replace('…', '...').replace('—', ',')).strip(' ,')
    for a, b in {'Moreau': 'Moró', 'M, O, R, E, A, U': 'eme, o, erre, e, a, u', 'Oaxaca': 'Oajaca', 'México': 'Méjico', 'mexican': 'mejican',
                 'Lic.': 'Licenciada', '____': '...', '…': '...', '1940': 'mil novecientos cuarenta', 'Sam ': 'Sam '}.items(): t = t.replace(a, b)
    if name != 'Marta':
        t = re.sub(r'xc(?=[eiéí])', 'x', t); t = re.sub(r'sc(?=[eiéí])', 's', t)
        t = re.sub(r'c(?=[eiéí])', 's', t); t = re.sub(r'C(?=[eiéí])', 'S', t); t = t.replace('z', 's').replace('Z', 'S')
    return re.sub(r'["“”]', '', t).replace('—', ',').strip()

def norm(t, lang):
    if lang == 'ru': return re.sub(r'[^а-яa-z0-9]', '', t.lower().replace('ё', 'е').replace('\u0301', ''))
    if lang == 'ar':  # vowel marks, the seats of hamza and the like are spelling, not sound
        t = re.sub(r'[\u064b-\u0652\u0670\u0640]', '', t)
        for a, b in {'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي', 'ء': ''}.items(): t = t.replace(a, b)
        return re.sub(r'[^\u0621-\u064a0-9]', '', t)
    t = t.replace('œ', 'oe').replace('Œ', 'oe'); t = unicodedata.normalize('NFD', t.lower()); t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]', '', t).replace('z', 's').replace('ce', 'se').replace('ci', 'si').replace('h', '').replace('v', 'b').replace('ll', 'y')

def ff(args, data): return subprocess.run(['ffmpeg', '-v', 'error', *args], input=data, capture_output=True, check=True).stdout

def main(lang, k, n):
    tts = TTS(intra_op_num_threads=1, inter_op_num_threads=1); asr = WhisperModel('base', compute_type='int8', cpu_threads=1)
    styles = {}
    out = ROOT / 'audio' / lang; out.mkdir(parents=True, exist_ok=True)
    S = marks(lang); todo = [(lv['id'], l['id'], clips(stressed(l, S))) for lv in load(lang)[0] for l in lv['lessons']]
    abc = load_abc(lang)
    if abc: todo.append(('a1', 'abc', [dict(w='N', n='', t=S.get(t, t)) for g in abc['groups'] for t in [x['w'] for x in g['letters'] + g['read']]]))
    todo.append(('a2', 'numbers', [dict(w='FMX'[i % 3].replace('F', 'N'), n='', t=S.get(x['w'], x['w']), digits=re.sub(r'\D', '', x['n'])) for i, x in enumerate(x for v in load_numbers(lang) for x in v['items'])]))
    todo += [(d['id'][:2], 'detour-' + d['id'], detour_clips(d, S)) for d in load_detours(lang)]
    todo += [(v['lv'].lower(), v['file'], v['clips']) for all_ in ready(lang, S).values() for v in all_]
    for lv, id, want in todo[k::n]:
        # Clips whose speaker and words haven't changed are kept, so an edited lesson only re-records its edited lines.
        old, js = {}, out / (id + '.json')
        if js.exists():
            was = (out / (id + '.mp3')).read_bytes(); old = {tuple(x[2:]): was[x[0]:x[0] + x[1]] for x in json.loads(js.read_text())}
            if all((c['w'], c['n'], c['t']) in old for c in want) and len(json.loads(js.read_text())) == len(want): continue
        blob, idx, weak = b'', [], []
        for c in want:
            if (c['w'], c['n'], c['t']) in old:
                mp3 = old[c['w'], c['n'], c['t']]; idx.append([len(blob), len(mp3), c['w'], c['n'], c['t']]); blob += mp3; continue
            if re.fullmatch(r'[FM]\d', c['w']): v, sp = c['w'], float(c['n']) / PACE[lv]  # stories, cases and rooms name their voice and speed
            else: v, sp = VOICE.get(c['w']) or (EXTRA[c['w']][int(hashlib.md5(c['n'].encode()).hexdigest(), 16) % 2], 1)
            st = styles.setdefault(v, tts.get_voice_style(v)); best = None
            for go in range(4):
                np.random.seed(go + 7)
                w, _ = tts.synthesize(spoken(c['t'], c['n'], lang), voice_style=st, lang=lang, total_steps=10, speed=sp * PACE[lv])
                w = np.squeeze(w).astype(np.float32)
                on = np.where(abs(w) > .012 * abs(w).max())[0]
                w = w[max(0, on[0] - 2600):on[-1] + 5300]
                w = w * min(.09 / (np.sqrt((w ** 2).mean()) + 1e-6), .95 / abs(w).max())
                w16 = np.frombuffer(ff(['-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-ar', '16000', '-f', 'f32le', '-'], w.tobytes()), np.float32)
                got = ''.join(s.text for s in asr.transcribe(w16, language=lang, beam_size=1, without_timestamps=True)[0])
                r = difflib.SequenceMatcher(None, norm(c['t'], lang), norm(got, lang)).ratio()
                if id == 'abc' or c.get('short') and len(c['t']) < 12: r = max(r, .89 if w.size > 11000 else 0)  # single words are too short for the check to be fair
                if c.get('digits') and re.sub(r'\D', '', got) == c['digits']: r = 1  # Whisper writes numbers as digits
                if best is None or r > best[0]: best = (r, w, got)
                if r > (.8 if lang == 'ar' else .88): break  # the checker's own Arabic spelling is shakier
            if best[0] < .8: weak.append((round(best[0], 2), c['t'], best[2]))
            mp3 = ff(['-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-ar', '24000', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], best[1].tobytes())
            idx.append([len(blob), len(mp3), c['w'], c['n'], c['t']]); blob += mp3
        (out / (id + '.mp3')).write_bytes(blob); (out / (id + '.json')).write_text(json.dumps(idx, ensure_ascii=False))
        print(id, len(idx), f'{len(blob) / 1000:.0f}KB', 'WEAK', weak, flush=True)

if __name__ == '__main__': main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]))
