"""Turn course/<lang>/*.txt into the JSON the site loads.

  python3 tools/build.py es

Lesson format (one item per line):
  % LEVEL | English name | Local name | blurb          level header
  # id | title | subtitle | picture                    lesson (id ending -cp is a checkpoint)
  can  what you can do afterwards ("/" separates several)
  scene  the situation
  X: line = translation                                before the first ? it is the dialogue,
                                                       after the s lines it is the role play
  ^X: ...                                              also used as a build-the-sentence drill
  ? question = right / wrong / wrong
  + phrase = meaning | note
  ! tip title | tip
  g text with {right|wrong|wrong} = translation | why
  s prompt = answer / other answers
  > (hint) best reply ~ why / other ~ why / other ~ why
  t who Claude plays | goal / goal / goal
"""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
NAMES = {'C': 'Carmen', 'T': 'Alex', 'M': 'Mateo', 'V': 'Valeria', 'R': 'Ramiro', 'I': 'Inés'}
LINE = re.compile(r'^(\^?)([CTMVRIXY])(?:\(([^)]+)\))?: (.*)$')

def two(s, sep=' = '):
    a, b = s.split(sep, 1)
    return a.strip(), b.strip()

def parse(path):
    level, cur = None, None
    errs = []
    for n, raw in enumerate(path.read_text().splitlines(), 1):
        s = raw.strip()
        if not s: continue
        def bad(m): errs.append(f'{path.name}:{n} {m}: {s[:90]}')
        try:
            if s[0] == '%':
                a = [x.strip() for x in s[1:].split(' | ')]
                level = dict(id=a[0].lower(), code=a[0], name=a[1], local=a[2], blurb=a[3], lessons=[])
            elif s[0] == '#':
                a = [x.strip() for x in s[1:].split(' | ')]
                cur = dict(id=a[0], title=a[1], sub=a[2], art=a[3], can=[], scene='', dlg=[], q=[], ph=[], tip=None, gap=[], say=[], role=[], talk=None)
                level['lessons'].append(cur)
            elif s.startswith('can '): cur['can'] = [x.strip() for x in s[4:].split(' / ')]
            elif s.startswith('scene '): cur['scene'] = s[6:]
            elif s[0] == '?':
                q, o = two(s[1:]); o = [x.strip() for x in o.split(' / ')]
                if len(o) != 3: bad('needs 3 options')
                cur['q'].append(dict(q=q, o=o))
            elif s[0] == '+':
                es, r = two(s[1:]); en, note = two(r, ' | ')
                cur['ph'].append(dict(es=es, en=en, note=note))
            elif s[0] == '!':
                t, x = two(s[1:], ' | '); cur['tip'] = dict(t=t, x=x)
            elif s.startswith('g '):
                es, r = two(s[2:]); en, why = two(r, ' | ')
                m = re.search(r'\{([^}]+)\}', es); o = m.group(1).split('|')
                if len(o) != 3 or len(set(o)) != 3: bad('needs 3 different gap options')
                cur['gap'].append(dict(pre=es[:m.start()], post=es[m.end():], o=o, en=en, why=why))
            elif s.startswith('s '):
                p, r = two(s[2:]); cur['say'].append(dict(p=p, ans=[x.strip() for x in r.split(' / ')]))
            elif s[0] == '>':
                m = re.match(r'> \((.+?)\) (.*)$', s)
                o = [dict(zip(('es', 'fb'), two(x, ' ~ '))) for x in m.group(2).split(' / ')]
                if len(o) != 3: bad('needs 3 replies')
                cur['role'].append(dict(hint=m.group(1), o=o))
            elif s.startswith('t '):
                b, g = two(s[2:], ' | '); cur['talk'] = dict(brief=b, goals=[x.strip() for x in g.split(' / ')])
            else:
                m = LINE.match(s)
                if not m: bad('unknown line'); continue
                es, en = two(m.group(4))
                d = dict(w=m.group(2), n=m.group(3) or NAMES[m.group(2)], es=es, en=en)
                if m.group(1): d['build'] = 1
                (cur['role'] if cur['q'] else cur['dlg']).append(d)
        except Exception as e:
            bad(f'cannot parse ({e})')
    for l in level['lessons']:
        cp = l['id'].endswith('-cp')
        l['cp'] = cp
        need = dict(dlg=6, q=3, role=8) if cp else dict(dlg=10, q=2, ph=5, gap=3, say=2, role=8)
        for k, v in need.items():
            if len(l[k]) < v: errs.append(f"{l['id']}: only {len(l[k])} {k}")
        if not cp and sum('build' in d for d in l['dlg']) < 2: errs.append(f"{l['id']}: fewer than 2 build lines")
        if not l['talk'] or not l['scene'] or not l['can']: errs.append(f"{l['id']}: missing talk/scene/can")
    return level, errs

def curly(x):
    """Typographic quotes everywhere a reader sees text."""
    if isinstance(x, dict): return {k: curly(v) for k, v in x.items()}
    if isinstance(x, list): return [curly(v) for v in x]
    if not isinstance(x, str): return x
    x = re.sub(r'(^|[\s(¿¡—:])"', r'\1“', x); x = x.replace('"', '”')
    x = re.sub(r"(^|[\s(])'(?=\w)", r'\1‘', x); return x.replace("'", '’')

SPEAK = re.compile(r'[A-Za-zÁÉÍÓÚÑáéíóúñü]')
def clips(l):
    """Every sound a lesson needs, in order. Sets item['a'] to its clip number."""
    out, seen = [], {}
    def add(item, who, name, text):
        if not SPEAK.search(text): return
        k = (who, name, text)
        if k not in seen: seen[k] = len(out); out.append(dict(w=who, n=name, t=text))
        item['a'] = seen[k]
    for d in l['dlg']: add(d, d['w'], d['n'], d['es'])
    for p in l['ph']: add(p, 'N', '', p['es'])
    for g in l['gap']: add(g, 'N', '', g['pre'] + g['o'][0] + g['post'])
    for s in l['say']: add(s, 'T', 'Alex', s['ans'][0])
    for r in l['role']:
        if 'o' in r: add(r, 'T', 'Alex', r['o'][0]['es'])
        else: add(r, r['w'], r['n'], r['es'])
    return out

def load(lang):
    levels, errs = [], []
    for p in sorted((ROOT / 'course' / lang).glob('*.txt')):
        lv, e = parse(p); levels.append(lv); errs += e
    return levels, errs

if __name__ == '__main__':
    lang = sys.argv[1] if len(sys.argv) > 1 else 'es'
    levels, errs = load(lang)
    if errs: print('\n'.join(errs)); sys.exit(1)
    out = ROOT / 'data' / lang; out.mkdir(parents=True, exist_ok=True)
    outline, total = [], 0
    for lv in levels:
        for l in lv['lessons']:
            total += len(clips(l))
            idx = ROOT / 'audio' / lang / (l['id'] + '.json')
            l['clips'] = json.loads(idx.read_text()) if idx.exists() else []
        (out / (lv['id'] + '.json')).write_text('[\n' + ',\n'.join(json.dumps(curly(l), ensure_ascii=False, separators=(',', ':')) for l in lv['lessons']) + '\n]\n')
        outline.append({**{k: lv[k] for k in ('id', 'code', 'name', 'local', 'blurb')},
                        'lessons': [{k: l[k] for k in ('id', 'title', 'sub', 'art', 'can', 'cp')} for l in lv['lessons']]})
    (out / 'outline.json').write_text('[\n' + ',\n'.join(json.dumps(curly(l), ensure_ascii=False, separators=(',', ':')) for l in outline) + '\n]\n')
    print(f"{len(levels)} levels, {sum(len(l['lessons']) for l in levels)} lessons, {total} clips")
