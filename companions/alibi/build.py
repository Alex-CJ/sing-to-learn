"""Check the cases and write what the site loads.

  python3 alibi/build.py          # after editing course/*.txt: writes clips.json
  python3 tools/voice.py alibi 4  # records what's new
  python3 alibi/build.py          # writes data/es.json and data/ru.json, with the clips' places

The format is described at the top of course/es.txt.
"""
import re, json, sys, shutil, pathlib
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / 'tools'))
from stress import marks

def two(s):
    a, b = s.split(' = ', 1); return a.strip(), b.strip()

def parse(lang):
    cases, c, p = [], None, None
    for n, raw in enumerate((HERE / 'course' / f'{lang}.txt').read_text().splitlines(), 1):
        s = raw.strip()
        try:
            if not s or s[0] == '%': continue
            if s[0] == '#':
                id, lv, t = [x.strip() for x in s[1:].split('|')]; t, en = two(t); c = dict(id=id, lv=lv, t=t, en=en, cols=[], who=[], near=[]); cases.append(c)
            elif s.startswith('col '):
                k, q, o = [x.strip() for x in s[4:].split('|')]; q, qe = two(q); c['cols'].append(dict(k=k, q=q, en=qe, opts=[two(x) for x in o.split(' / ')]))
            elif s[0] == '@':
                a, role, v, face, ans = [x.strip() for x in s[1:].split('|')]; id, name = a.split(' ', 1); r, re_ = two(role); v = v.split()
                p = dict(id=id, name=name, role=r, ren=re_, v=v[0], sp=float(v[1]), face=face, ans=[int(x) - 1 for x in ans.split()], lines=[]); c['who'].append(p)
            elif s[0] in '->?':
                m = re.match(r'(.)(?:\{(\w+)\})?\s*(.*)', s); t, en = two(m[3]); p['lines'].append(dict(k=m[1], id=m[2], t=t, en=en))
            elif s.startswith('proof:'): c['proof'] = [x.strip().split('+') for x in s[6:].split(',')]
            elif s.startswith('near:'): a, b = s[5:].split('|'); c['near'].append([a.strip().split('+'), b.strip()])
            elif s.startswith('end:'): t, en = two(s[4:]); c['end'] = dict(t=t, en=en)
            else: k, v = s.split(':', 1); c[k] = v.strip()
        except Exception as e: sys.exit(f'{lang}.txt line {n}: {e}: {s}')
    for c in cases:
        ids = {l['id']: (p['id'], l) for p in c['who'] for l in p['lines'] if l['id']}; w = f"{lang} {c['id']}"
        assert c['culprit'] in [p['id'] for p in c['who']], w
        for pr in c['proof']: assert any(ids[x][0] == c['culprit'] for x in pr) and len({ids[x][0] for x in pr}) == 2, (w, pr)
        for pr, _ in c['near']: assert all(x in ids for x in pr), (w, pr)
        for i, col in enumerate(c['cols']):
            assert all(p['ans'][i] < len(col['opts']) for p in c['who']), (w, col)
            if len(col['opts']) == 4: assert len({p['ans'][i] for p in c['who']}) == 4, (w, col['k'])
        for p in c['who']:
            assert [l['k'] for l in p['lines']] == list('--?>?>'), (w, p['name'])
        gaps = [l for p in c['who'] for l in p['lines'] if '[' in l['t']]; assert 5 <= len(gaps) <= 9, (w, len(gaps))
    return cases

def main():
    clips, out = {}, {}
    for lang in ('es', 'ru'):
        cases = parse(lang); every = []
        for c in cases:
            for col in c['cols']: every += [col['q'], *[o[0] for o in col['opts']]]
            for p in c['who']: every += [p['name'], p['role'], *[l['t'] for l in p['lines']]]
            every += [c['t'], c['end']['t']]
        S = marks(every, HERE / 'course' / 'stress.json') if lang == 'ru' else {}
        g = lambda t: S.get(t, t)
        for c in cases:
            q = []
            c['t'] = g(c['t'])
            for col in c['cols']: col['q'] = g(col['q']); col['opts'] = [[g(a), b] for a, b in col['opts']]
            for p in c['who']:
                p['name'], p['role'] = g(p['name']), g(p['role'])
                for l in p['lines']:
                    l['t'] = g(l['t'])
                    if l['k'] != '?': q.append((l, dict(v=p['v'], sp=p['sp'], t=re.sub(r'[\[\]]', '', l['t']))))
            boss = next(p for p in c['who'] if p['id'] == c['culprit']); c['end']['t'] = g(c['end']['t']); q.append((c['end'], dict(v=boss['v'], sp=boss['sp'], t=c['end']['t'])))
            f = f"{lang}/{c['id']}"; clips[f] = [x for _, x in q]; js = HERE / 'audio' / (f + '.json')
            idx = json.loads(js.read_text()) if js.exists() else []
            if [x[4] for x in idx] == [x['t'] for _, x in q]:
                for (l, _), x in zip(q, idx): l['a'] = x[:2]
            else: print('not recorded yet:', f)
        out[lang] = cases
    (HERE / 'clips.json').write_text(json.dumps(clips, ensure_ascii=False, indent=0))
    (HERE / 'data').mkdir(exist_ok=True)
    for lang, cases in out.items():
        for c in cases:
            for p in c['who']: del p['v'], p['sp']
        (HERE / 'data' / f'{lang}.json').write_text('[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) for c in cases) + '\n]\n')
    shutil.copy(HERE.parent / 'tools' / 'kit.js', HERE / 'kit.js')
    print({l: len(c) for l, c in out.items()}, sum(map(len, clips.values())), 'clips')

main()
