"""Check the stories and write what the site loads. Run it, then tools/voice.py lamplight 4, then run it again."""
import json, sys, shutil, pathlib
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / 'tools'))
from stress import marks

def two(s): a, b = s.split(' = ', 1); return a.strip(), b.strip()
def parse(lang):
    out = []
    for n, s in enumerate((HERE / 'course' / f'{lang}.txt').read_text().splitlines(), 1):
        s = s.strip()
        if not s or s[0] == '%': continue
        try:
            if s[0] == '#':
                i, lv, v, t, blurb = [x.strip() for x in s[1:].split('|')]; t, en = two(t); v, sp = v.split()
                out.append(dict(id=i, lv=lv, t=t, en=en.replace("'", '’'), blurb=blurb.replace("'", '’'), pages=[], ask=[], v=v, sp=float(sp)))
            elif s[:3] == '===': assert int(s[3:]) == len(out[-1]['pages']) + 1; out[-1]['pages'].append([])
            elif s[0] == '>': assert 'en' not in out[-1]['pages'][-1][-1]; out[-1]['pages'][-1][-1]['en'] = s[1:].strip().replace("'", '’')
            elif s[0] == '?': q, *o = [x.strip() for x in s[1:].split('|')]; q, en = two(q); assert len(o) == 3; out[-1]['ask'].append(dict(t=q, en=en.replace("'", '’'), o=o))
            else: out[-1]['pages'][-1].append(dict(c=[[x.replace("'", '’') if k else x for k, x in enumerate(two(c))] for c in s.split(' / ')]))
        except Exception as e: sys.exit(f'{lang}.txt line {n}: {e}: {s}')
    out.sort(key=lambda r: r['lv'])
    for r in out: assert len(r['pages']) == 6 and len(r['ask']) == 4 and all('en' in x for p in r['pages'] for x in p), r['id']
    return out

ALL = {l: parse(l) for l in ('es', 'ru')}; clips = {}; assert [r['id'] for r in ALL['es']] == [r['id'] for r in ALL['ru']]
(HERE / 'data').mkdir(exist_ok=True)
for lang, R in ALL.items():
    line = lambda x: ' '.join(c[0] for c in x['c'])
    S = marks([t for r in R for t in [r['t']] + [line(x) for p in r['pages'] for x in p] + [t for q in r['ask'] for t in [q['t'], *q['o']]]], HERE / 'course' / 'stress.json') if lang == 'ru' else {}
    g = lambda t: S.get(t, t)
    for r in R:
        r['t'] = g(r['t']); q = [(r, r['t'])]
        for x in (x for p in r['pages'] for x in p):
            t = g(line(x)); at = 0; w = t.split(' ')
            for c in x['c']: n = len(c[0].split(' ')); c[0] = ' '.join(w[at:at + n]); at += n
            q.append((x, t))
        for a in r['ask']: a['t'] = g(a['t']); a['o'] = [g(o) for o in a['o']]; q.append((a, a['t']))
        f = f"{lang}/{r['id']}"; v, sp = r.pop('v'), r.pop('sp'); clips[f] = [dict(v=v, sp=sp, t=t) for _, t in q]
        js = HERE / 'audio' / (f + '.json'); idx = json.loads(js.read_text()) if js.exists() else []
        if [x[4] for x in idx] == [t for _, t in q]:
            for (o, _), x in zip(q, idx): o['a'] = x[:2]
        else: print('not recorded yet:', f)
    (HERE / 'data' / f'{lang}.json').write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in R) + '\n]\n')
(HERE / 'clips.json').write_text(json.dumps(clips, ensure_ascii=False, indent=0)); shutil.copy(HERE.parent / 'tools' / 'kit.js', HERE / 'kit.js'); print(sum(map(len, clips.values())), 'clips')
