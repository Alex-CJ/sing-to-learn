"""Check the lines and write what the site loads. Run it, then tools/voice.py terminus 4, then run it again.
The big board's forms come from forms.py."""
import re, json, sys, shutil, pathlib
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / 'tools'))
from stress import marks

def parse(lang):
    out = []
    for n, s in enumerate((HERE / 'course' / f'{lang}.txt').read_text().splitlines(), 1):
        s = s.strip()
        if not s or s[0] == '%': continue
        try:
            if s[0] == '#':
                id, lv, t, tip = [x.strip() for x in s[1:].split('|')]; t, en = t.split(' = '); out.append(dict(id=id, lv=lv, t=t, en=en, tip=tip, q=[]))
            else:
                m = re.match(r'- (.*?)\[(.+?)\](.*?) = (.*?) \| (.*?) \| (.*)$', s); o = m[2].split('|'); assert len(set(o)) == len(o) >= 2, 'options'
                out[-1]['q'].append(dict(a=m[1], o=o, z=m[3], en=m[4], base=m[5], why=m[6]))
        except Exception as e: sys.exit(f'{lang}.txt line {n}: {e}: {s}')
    assert all(len(l['q']) == 8 for l in out); return out

def speaker(t, lang, i):
    if lang == 'ru':
        if re.search(r'\bЯ (?:\w+ )*\w+ла\b', t): return 'F'
        if re.search(r'\b[Яя] (?:\w+ )*(?:\w+л|ехал|понял|пришёл|отказался)\b', t): return 'M'
    elif re.search(r'cansada|niña', t): return 'F'
    return 'FM'[i % 2]

V = dict(F=['F1', 'F4', 'F2'], M=['M1', 'M4', 'M2']); PACE = dict(A1=.88, A2=.92, B1=.96, B2=1, C1=1)
clips = {}; (HERE / 'data').mkdir(exist_ok=True)
for lang in ('es', 'ru'):
    L = parse(lang); full = lambda q: q['a'] + q['o'][0] + q['z']
    S = marks([full(q) for l in L for q in l['q']] + [l['t'] for l in L], HERE / 'course' / 'stress.json') if lang == 'ru' else {}
    for l in L:
        f = f"{lang}/{l['id']}"; clips[f] = []; l['t'] = S.get(l['t'], l['t'])
        for i, q in enumerate(l['q']):
            q['full'] = S.get(full(q), full(q)); clips[f].append(dict(v=V[speaker(full(q), lang, i)][i % 3], sp=PACE[l['lv']], t=q['full']))
        js = HERE / 'audio' / (f + '.json'); idx = json.loads(js.read_text()) if js.exists() else []
        if [x[4] for x in idx] == [x['t'] for x in clips[f]]:
            for q, x in zip(l['q'], idx): q['c'] = x[:2]
        else: print('not recorded yet:', f)
    (HERE / 'data' / f'{lang}.json').write_text('[\n' + ',\n'.join(json.dumps(l, ensure_ascii=False) for l in L) + '\n]\n')
    d = json.loads((HERE / 'course' / 'dials.json').read_text())[lang]
    (HERE / 'data' / f'dials-{lang}.json').write_text(json.dumps(d, ensure_ascii=False))
(HERE / 'clips.json').write_text(json.dumps(clips, ensure_ascii=False, indent=0))
shutil.copy(HERE.parent / 'tools' / 'kit.js', HERE / 'kit.js'); print(sum(map(len, clips.values())), 'clips')
