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
CAST = {'es': {'C': 'Carmen', 'T': 'Alex', 'M': 'Mateo', 'V': 'Valeria', 'R': 'Ramiro', 'I': 'Inés'},
        'ru': {'C': 'Нина Павловна', 'T': 'Алекс', 'M': 'Костя', 'V': 'Лена', 'R': 'Борис Аркадьевич', 'I': 'Тимур'},
        'fr': {'C': 'Colette', 'T': 'Alex', 'M': 'Malik', 'V': 'Nour', 'R': 'Monsieur Armand', 'I': 'Juliette'},
        'ar': {'C': 'السيدة سلمى', 'T': 'أليكس', 'M': 'يوسف', 'V': 'ليلى', 'R': 'الأستاذ حمدان', 'I': 'مريم'},
        'pt': {'C': 'Dona Amélia', 'T': 'Alex', 'M': 'Tiago', 'V': 'Inês', 'R': 'Senhor Joaquim', 'I': 'Leonor'},
        'zh': {'C': '陈阿姨', 'T': '艾力', 'M': '小马', 'V': '林月', 'R': '罗大爷', 'I': '小雨'}}
LINE = re.compile(r'^(\^?)([CTMVRIXY])(?:\(([^)]+)\))?: (.*)$')

def two(s, sep=' = '):
    a, b = s.split(sep, 1)
    return a.strip(), b.strip()

def both(x):
    """Работал(а) stands for two right answers, one for a man and one for a woman."""
    return [x.replace('(а)', ''), x.replace('(а)', 'а').replace('шёла', 'шла')] if '(а)' in x else [x]

def parse(path):
    NAMES = CAST[path.parent.name]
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
                cur = dict(id=a[0], me=NAMES['T'], title=a[1], sub=a[2], art=a[3], can=[], scene='', dlg=[], q=[], ph=[], tip=None, gap=[], say=[], role=[], talk=None)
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
                p, r = two(s[2:]); cur['say'].append(dict(p=p, ans=[y for x in r.split(' / ') for y in both(x.strip())]))
            elif s[0] == '>':
                m = re.match(r'> \((.+?)\) (.*)$', s)
                o = [dict(zip(('es', 'fb'), two(x, ' ~ '))) for x in m.group(2).split(' / ')]
                if len(o) != 3: bad('needs 3 replies')
                if ' = ' in o[0]['es']: o[0]['es'], o[0]['en'] = two(o[0]['es'])  # the meaning can also stand right here instead of in role-en.txt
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

CYR = re.compile(r'[А-Яа-яЁё\u0301]+(?:[-, ]+[А-Яа-яЁё\u0301]+)*')
def whole(g, o=None): return g['pre'] + (g['o'][0] if o is None else o) + g['post']
def texts(l):
    """Every stretch of Russian in a lesson: its own lines whole, and the words quoted inside English."""
    own = [d['es'] for d in l['dlg']] + [p['es'] for p in l['ph']] + [whole(g, o) for g in l['gap'] for o in g['o']] + [a for s in l['say'] for a in s['ans']]
    own += [r['es'] for r in l['role'] if 'es' in r] + [o['es'] for r in l['role'] for o in r.get('o', [])] + [l['title']]
    rest = [l['scene'], l['sub'], *l['can'], *[p['note'] for p in l['ph']], *[g['why'] for g in l['gap']], *[o['fb'] for r in l['role'] for o in r.get('o', [])], *[s['p'] for s in l['say']]]
    rest += [x for q in l['q'] for x in [q['q'], *q['o']]] + ([l['tip']['t'], l['tip']['x']] if l['tip'] else [])
    return [t for t in own if CYR.search(t)] + [m for x in rest for m in CYR.findall(x)]

def stressed(l, S):
    """Swap in the texts that carry stress marks. Gaps are marked as whole sentences, then cut apart again."""
    if not S: return l
    get = lambda t: S.get(t, t)
    mix = lambda t: CYR.sub(lambda m: get(m.group()), t)
    def cut(t, a, b):
        n, i, out = 0, 0, []
        for c in t:
            if c != '\u0301': n += 1
            out.append((n - 1, c))
        return [''.join(c for k, c in out if lo <= k < hi) for lo, hi in ((0, a), (a, b), (b, 9999))]
    for d in l['dlg'] + [r for r in l['role'] if 'es' in r]: d['es'] = get(d['es'])
    for p in l['ph']: p['es'], p['note'] = get(p['es']), mix(p['note'])
    for g in l['gap']:
        parts = [cut(get(whole(g, o)), len(g['pre']), len(g['pre']) + len(o)) for o in g['o']]
        g['pre'], g['post'], g['o'], g['why'] = parts[0][0], parts[0][2], [p[1] for p in parts], mix(g['why'])
    for s in l['say']: s['p'], s['ans'] = mix(s['p']), [get(a) for a in s['ans']]
    for r in l['role']:
        for o in r.get('o', []): o['es'], o['fb'] = get(o['es']), mix(o['fb'])
    if l['tip']: l['tip'] = {k: mix(v) for k, v in l['tip'].items()}
    for q in l['q']: q['q'], q['o'] = mix(q['q']), [mix(x) for x in q['o']]
    l['title'], l['sub'], l['scene'] = get(l['title']), mix(l['sub']), mix(l['scene'])
    return l

def load_abc(lang):
    """The alphabet primer, for languages that need one: letters with a sound and a word, then words to read."""
    p = ROOT / 'course' / lang / 'abc.txt'
    if not p.exists(): return None
    out = None
    for raw in p.read_text().splitlines():
        s = raw.strip()
        if not s: continue
        a = [x.strip() for x in s[1:].split(' | ')]
        if s[0] == '%': out = dict(title=a[0], local=a[1], blurb=a[2], groups=[])
        elif s[0] == '#': out['groups'].append(dict(title=a[1], blurb=a[2], letters=[], read=[], texts=[]))
        elif s.startswith('r ') and s[2] != '|':  # Mandarin has a sound r
            w, o = two(s[2:]); out['groups'][-1]['read'].append(dict(w=w, o=[x.strip() for x in o.split(' / ')])); out['groups'][-1]['texts'].append(w)
        else:
            l, snd, w = s.split(' | '); w, en = two(w)
            out['groups'][-1]['letters'].append(dict(l=l.split(), s=snd, w=w, en=en)); out['groups'][-1]['texts'].append(w)
    return out

def load_numbers(lang):
    """Prices, times and phone numbers to catch by ear: `45 = Son cuarenta y cinco pesos. | note`."""
    p, sets = ROOT / 'course' / lang / 'numbers.txt', []
    for s in p.read_text().splitlines() if p.exists() else []:
        a = [x.strip() for x in s.lstrip('% ').split(' | ')]
        if s.startswith('%'): sets.append(dict(id=a[0], title=a[1], blurb=a[2], items=[]))
        elif s.strip(): n, w = two(a[0]); sets[-1]['items'].append(dict(n=n, w=w, note=a[1] if len(a) > 1 else ''))
    return sets

def load_pairs(lang):
    """Words that differ in one sound: `@ id | title | how to make it`, then `word | meaning | word | meaning`."""
    p, sets = ROOT / 'course' / lang / 'pairs.txt', []
    for s in p.read_text().splitlines() if p.exists() else []:
        a = [x.strip() for x in s.lstrip('@ ').split(' | ')]
        if s.startswith('@'): sets.append(dict(id=a[0], title=a[1], how=a[2], items=[]))
        elif s.strip(): sets[-1]['items'].append(dict(w=[a[0], a[2]], en=[a[1], a[3]]))
    return sets

def load_detours(lang):
    """Branching conversations, one per level, from detours.txt:
      % level, with a letter after the first one (a1, a1b) | title | English title | the situation
      @ place                                 a moment in the talk; it opens at "start"
      X: line = translation
      > reply = translation ~ what it does -> next place, or !ending
      ! ending | title | what happened
    """
    p, out, errs = ROOT / 'course' / lang / 'detours.txt', [], []
    for n, raw in enumerate(p.read_text().splitlines() if p.exists() else [], 1):
        s = raw.strip()
        if not s: continue
        a = [x.strip() for x in s[1:].split(' | ')]
        if s[0] == '%': out.append(dict(id=a[0], me=CAST[lang]['T'], title=a[1], sub=a[2], scene=a[3], at={}, ends={}))
        elif s[0] == '@': cur = out[-1]['at'][a[0]] = dict(lines=[], o=[])
        elif s[0] == '!': out[-1]['ends'][a[0]] = dict(t=a[1], x=a[2])
        elif s[0] == '>':
            m = re.match(r'> (.+?) = (.+) ~ (.+) -> (!?\w+)$', s)
            if m: cur['o'].append(dict(zip(('es', 'en', 'fb', 'to'), m.groups())))
            else: errs.append(f'detours.txt:{n} cannot parse: {s[:90]}')
        else:
            m = LINE.match(s); es, en = two(m.group(4)); cur['lines'].append(dict(w=m.group(2), n=m.group(3) or CAST[lang][m.group(2)], es=es, en=en))
    for d in out:
        seen, todo = set(), ['start']
        while todo:
            k = todo.pop()
            if k in seen: continue
            seen.add(k)
            if k[0] == '!':
                if k[1:] not in d['ends']: errs.append(f"{d['id']}: no ending {k}")
            elif k not in d['at'] or len(d['at'][k]['o']) < 2 or not d['at'][k]['lines']: errs.append(f"{d['id']}: {k} is missing or too short")
            else: todo += [o['to'] for o in d['at'][k]['o']]
        for k in [*d['at'], *('!' + e for e in d['ends'])]:
            if k not in seen: errs.append(f"{d['id']}: nothing leads to {k}")
    if errs: sys.exit('\n'.join(errs))
    return sorted(out, key=lambda d: d['id'])

def detour_texts(d):
    own = [d['title']] + [x['es'] for v in d['at'].values() for x in v['lines'] + v['o']]
    return own + [m for x in [d['scene'], d['sub'], *[o['fb'] for v in d['at'].values() for o in v['o']], *[e['x'] for e in d['ends'].values()]] for m in CYR.findall(x)]

def detour_clips(d, S):
    """Stress marks and clip numbers for one branching conversation. Returns the clips to record, in order."""
    out, get, mix = [], lambda t: S.get(t, t), lambda t: CYR.sub(lambda m: S.get(m.group(), m.group()), t)
    d['title'], d['scene'] = get(d['title']), mix(d['scene'])
    for e in d['ends'].values(): e['x'] = mix(e['x'])
    for v in d['at'].values():
        for x in v['lines']: x['es'] = get(x['es']); x['a'] = len(out); out.append(dict(w=x['w'], n=x['n'], t=x['es']))
        for x in v['o']: x['es'], x['fb'] = get(x['es']), mix(x['fb']); x['a'] = len(out); out.append(dict(w='T', n=d['me'], t=x['es']))
    return out

def marks(lang):
    p = ROOT / 'course' / lang / 'stress.json'
    return json.loads(p.read_text()) if p.exists() else {}

def curly(x):
    """Typographic quotes everywhere a reader sees text."""
    if isinstance(x, dict): return {k: curly(v) for k, v in x.items()}
    if isinstance(x, list): return [curly(v) for v in x]
    if not isinstance(x, str): return x
    x = re.sub(r'(^|[\s(¿¡—:/])"', r'\1“', x); x = x.replace('"', '”')
    x = re.sub(r"(^|[\s(])'(?=\w)", r'\1‘', x); return x.replace("'", '’')

SPEAK = re.compile(r'[^\W\d_]')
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
    for s in l['say']: add(s, 'T', l['me'], s['ans'][0])
    for r in l['role']:
        if 'o' in r: add(r, 'T', l['me'], r['o'][0]['es'])
        else: add(r, r['w'], r['n'], r['es'])
    return out

def load(lang):
    levels, errs = [], []
    for p in sorted((ROOT / 'course' / lang).glob('[abc][12].txt')):
        lv, e = parse(p); levels.append(lv); errs += e
    return levels, errs

if __name__ == '__main__':
    lang = sys.argv[1] if len(sys.argv) > 1 else 'es'
    levels, errs = load(lang)
    if errs: print('\n'.join(errs)); sys.exit(1)
    out = ROOT / 'data' / lang; out.mkdir(parents=True, exist_ok=True)
    outline, total, S = [], 0, marks(lang)
    said = {}  # what the learner's own role-play lines mean, from role-en.txt
    said_in = ROOT / 'course' / lang / 'role-en.txt'
    for x in said_in.read_text().splitlines() if said_in.exists() else []:
        if re.fullmatch(r'[abc][12]-(\d\d|cp)', x): said[x] = cur = []
        elif x.strip(): cur.append(x.strip())
    for lv in levels:
        for l in lv['lessons']:
            mine = [r for r in l['role'] if 'o' in r and 'en' not in r['o'][0]]
            if len(mine) != len(said.get(l['id'], [])): sys.exit(f"role-en.txt: {l['id']} has {len(said.get(l['id'], []))} lines, the lesson has {len(mine)}")
            for r, en in zip(mine, said.get(l['id'], [])): r['o'][0]['en'] = en
            stressed(l, S); total += len(clips(l))
            idx = ROOT / 'audio' / lang / (l['id'] + '.json')
            l['clips'] = [x[:2] for x in json.loads(idx.read_text())] if idx.exists() else []
        (out / (lv['id'] + '.json')).write_text('[\n' + ',\n'.join(json.dumps(curly(l), ensure_ascii=False, separators=(',', ':')) for l in lv['lessons']) + '\n]\n')
        outline.append({**{k: lv[k] for k in ('id', 'code', 'name', 'local', 'blurb')},
                        'lessons': [{k: l[k] for k in ('id', 'title', 'sub', 'art', 'can', 'cp')} for l in lv['lessons']]})
    abc = load_abc(lang)
    if abc:
        idx, n = ROOT / 'audio' / lang / 'abc.json', 0
        for g in abc['groups']:
            del g['texts']
            for x in g['letters'] + g['read']: x['w'] = S.get(x['w'], x['w']); x['a'] = n; n += 1
        abc['clips'] = [x[:2] for x in json.loads(idx.read_text())] if idx.exists() else []
        (out / 'abc.json').write_text(json.dumps(curly(abc), ensure_ascii=False, separators=(',', ':')) + '\n')
    sets, idx = load_numbers(lang), ROOT / 'audio' / lang / 'numbers.json'
    for a, x in enumerate(x for v in sets for x in v['items']): x['w'] = S.get(x['w'], x['w']); x['a'] = a
    (out / 'numbers.json').write_text(json.dumps(curly(dict(sets=sets, clips=[x[:2] for x in json.loads(idx.read_text())] if idx.exists() else [])), ensure_ascii=False, separators=(',', ':')) + '\n')
    pairs, idx, rows = load_pairs(lang), ROOT / 'audio' / lang / 'pairs.json', []
    if pairs and idx.exists():
        rows = json.loads(idx.read_text())
        for v in pairs:
            for x in v['items']: x['a'] = [[n for n, r in enumerate(rows) if r[5] == v['id'] and r[3] == q and r[4] == x['w'][q]] for q in (0, 1)]  # one clip per voice, same order on both sides
            v['items'] = [x for x in v['items'] if x['a'][0]]
        (out / 'pairs.json').write_text(json.dumps(curly(dict(sets=[v for v in pairs if v['items']], clips=[r[:2] for r in rows])), ensure_ascii=False, separators=(',', ':')) + '\n')
    detours = load_detours(lang)
    for d in detours:
        detour_clips(d, S); idx = ROOT / 'audio' / lang / f"detour-{d['id']}.json"
        d['clips'] = [x[:2] for x in json.loads(idx.read_text())] if idx.exists() else []
    (out / 'detours.json').write_text(json.dumps(curly(detours), ensure_ascii=False, separators=(',', ':')) + '\n')
    from extra import ready
    extra = ready(lang, S)
    for name, all_ in extra.items():
        for v in all_:
            idx = ROOT / 'audio' / lang / (v['file'] + '.json'); v['clips'] = [x[:2] for x in json.loads(idx.read_text())] if idx.exists() else []
        if all_: (out / (name + '.json')).write_text(json.dumps(curly(all_), ensure_ascii=False, separators=(',', ':')) + '\n')
    # What goes with each level beside its lessons, for the front page.
    for lv in outline: lv['more'] = [dict(k=kind, id=v['id'], title=v['title'], en=v.get('sub') or v['en']) for kind, name in (('story', 'stories'), ('case', 'cases'), ('room', 'rooms'), ('own', 'talk')) for v in extra[name] if v['lv'] == lv['code']]
    (out / 'outline.json').write_text('[\n' + ',\n'.join(json.dumps(curly(l), ensure_ascii=False, separators=(',', ':')) for l in outline) + '\n]\n')
    forms = ROOT / 'course' / lang / 'forms.json'
    if forms.exists(): (out / 'forms.json').write_text(json.dumps(json.loads(forms.read_text()), ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f"{len(levels)} levels, {sum(len(l['lessons']) for l in levels)} lessons, {total} clips")
