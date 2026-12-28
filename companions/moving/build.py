"""Check the rooms and write what the site loads. Run it, then tools/voice.py moving 4, then run it again."""
import re, json, sys, shutil, pathlib, random
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / 'tools'))
from stress import marks
VOICE = dict(kitchen=('F1', .86), living=('F5', .93), bedroom=('F2', .93), patio=('M2', .97))

def two(s): a, b = s.split(' = ', 1); return a.strip(), b.strip()
def parse(lang):
    out = []
    for n, s in enumerate((HERE / 'course' / f'{lang}.txt').read_text().splitlines(), 1):
        s = s.strip()
        if not s or s[0] == '%': continue
        try:
            p = [x.strip() for x in s[1:].split('|')]
            if s[0] == '#': t, en = two(p[2]); out.append(dict(id=p[0], lv=p[1], t=t, en=en, intro=p[3], items=[], zones=[], tasks=[]))
            elif s[:2] == 'o ': out[-1]['items'].append(dict(id=p[0], t=p[1], put=p[2] if lang == 'ru' else 'Pon ' + p[2], en=p[3]))
            elif s[:2] == 'z ': a, en = two(p[-1]); out[-1]['zones'].append(dict(id=p[0], to=p[1] if lang == 'ru' else a, at=a, en=en))
            elif s[0] == '-': i, z = p[0].split(); t, en = two(p[1]); out[-1]['tasks'].append(dict(i=i, z=z, t=t, en=en))
        except Exception as e: sys.exit(f'{lang}.txt line {n}: {e}: {s}')
    for r in out:
        I, Z = [x['id'] for x in r['items']], [x['id'] for x in r['zones']]; assert len(set(I)) == len(set(Z)) == 8, r['id']
        assert sorted(t['i'] for t in r['tasks']) == sorted(I) and sorted(t['z'] for t in r['tasks']) == sorted(Z), (lang, r['id'])
    return out

ES = parse('es'); RU = parse('ru'); clips = {}
for a, b in zip(ES, RU): assert [(t['i'], t['z']) for t in a['tasks']] == [(t['i'], t['z']) for t in b['tasks']] and [z['id'] for z in a['zones']] == [z['id'] for z in b['zones']], a['id']
(HERE / 'data').mkdir(exist_ok=True)
for lang, R in (('es', ES), ('ru', RU)):
    def ask(x): return f"¿Dónde {'están' if x['t'].startswith('los ') else 'está'} {x['t']}?" if lang == 'es' else f"Где {x['t']}?"
    for r in R:
        rnd = random.Random(r['id']); r['more'] = []
        for k, x in enumerate(r['items']):
            done = next(t['z'] for t in r['tasks'] if t['i'] == x['id'])
            for z in rnd.sample([z for z in r['zones'] if z['id'] != done], 5): r['more'].append(dict(i=x['id'], z=z['id'], t=f"{x['put']} {z['to']}.", en=f"Put the {x['en']} {z['en']}."))
    S = marks([t for r in R for t in [r['t']] + [y for x in r['items'] for y in (x['t'], ask(x))] + [y for z in r['zones'] for y in (z['to'], z['at'])] + [t['t'] for t in r['tasks'] + r['more']]], HERE / 'course' / 'stress.json') if lang == 'ru' else {}
    g = lambda t: S.get(t, t)
    for r in R:
        r['t'] = g(r['t']); q = []
        for x in r['items']: a = ask(x); x['ask'] = dict(t=g(a)); x['t'] = g(x['t']); q += [(x, x['t']), (x['ask'], x['ask']['t'])]; del x['put']
        for z in r['zones']: z['to'], z['at'] = g(z['to']), g(z['at']); q.append((z, z['at']))
        for t in r['tasks'] + r['more']: t['t'] = g(t['t']); q.append((t, t['t']))
        v, sp = VOICE[r['id']]; f = f"{lang}/{r['id']}"; clips[f] = [dict(v=v, sp=sp, t=t) for _, t in q]
        js = HERE / 'audio' / (f + '.json'); idx = json.loads(js.read_text()) if js.exists() else []
        if [x[4] for x in idx] == [t for _, t in q]:
            for (o, _), x in zip(q, idx): o['a'] = x[:2]
        else: print('not recorded yet:', f)
    (HERE / 'data' / f'{lang}.json').write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in R) + '\n]\n')
(HERE / 'clips.json').write_text(json.dumps(clips, ensure_ascii=False, indent=0)); shutil.copy(HERE.parent / 'tools' / 'kit.js', HERE / 'kit.js'); print(sum(map(len, clips.values())), 'clips')
