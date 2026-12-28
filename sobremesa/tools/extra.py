"""The practice material beside the lessons: themed words, verb and noun endings, and things to read.

  course/<lang>/sets.txt      % id | title | subtitle | level      then  word = meaning | sentence with {word} = translation
  course/<lang>/endings.txt   % id | title | subtitle | level      ~ explanation   | row | of | a table
                              then  base word | sentence with {form} = translation | why
  course/<lang>/letters.txt   % id | title | subtitle | look | voice   then  paragraph = translation
                              ? question | right | wrong | wrong    ! what to write    = a model answer    + a | b | what a good answer has

Every section gets its own sound file. build.py writes the JSON, record.py the voices, stress.py the stress marks.
"""
import re
from build import ROOT, two, CYR, CAST

FILES = dict(sets='words', endings='end', letters='letter')
TURN = ['N', 'M', 'V', 'T']  # sentences take turns between four voices

def rows(lang, name):
    p = ROOT / 'course' / lang / (name + '.txt')
    return [s.strip() for s in p.read_text().splitlines() if s.strip()] if p.exists() else []
def bar(s): return [x.strip() for x in s.split('|')]
def head(s, name, *keys): a = bar(s[1:]); return dict(zip(('id', 'title', 'sub', *keys), a), file=f'{FILES[name]}-{a[0]}')

def load_sets(lang):
    out = []
    for s in rows(lang, 'sets'):
        if s[0] == '%': out.append(head(s, 'sets', 'lv') | dict(items=[])); continue
        w, ex = s.split(' | '); (w, en), (t, ten) = two(w), two(ex)
        out[-1]['items'].append(dict(w=w, en=en, t=t, ten=ten))
    return out

def load_endings(lang):
    out = []
    for s in rows(lang, 'endings'):
        if s[0] == '%': out.append(head(s, 'endings', 'lv') | dict(tip='', table=[], items=[])); continue
        if s[0] == '~': out[-1]['tip'] = s[1:].strip()
        elif s[0] == '|': out[-1]['table'].append(bar(s[1:]))
        else: base, t, why = s.split(' | '); t, en = two(t); out[-1]['items'].append(dict(base=base, t=t, ten=en, why=why))
    return out

def load_letters(lang):
    out = []
    for s in rows(lang, 'letters'):
        if s[0] == '%': cur = head(s, 'letters', 'look', 'who') | dict(p=[], q=[]); cur['lv'] = cur['id'][:2]; out.append(cur)
        elif s[0] == '?': a = bar(s[1:]); cur['q'].append(dict(q=a[0], o=a[1:]))
        elif s[0] == '!': cur['ask'] = s[1:].strip()
        elif s[0] == '=': cur['model'] = s[1:].strip()
        elif s[0] == '+': cur['good'] = bar(s[1:])
        else: es, en = two(s); cur['p'].append(dict(es=es, en=en))
    return out

def cut(t, S):
    """The sentence with its gap taken out, after the stress marks have gone in."""
    a, b = t.index('{'), t.index('}') - 1; full = S.get(plain(t), plain(t)); n, parts = 0, ['', '', '']
    for c in full:
        if c != '\u0301': n += 1
        parts[0 if n <= a else 1 if n <= b else 2] += c
    return dict(zip(('pre', 'gap', 'post'), parts))
plain = lambda t: t.replace('{', '').replace('}', '')

ALOUD = {'es': [('19:00 horas', 'diecinueve horas'), ('19:25', 'siete y veinticinco')],
         'ru': [('19:00', 'девятна́дцать часо́в'), ('19:25', 'девятна́дцать два́дцать пять'), ('14 ме', 'четы́рнадцать ме'), ('«', ''), ('»', '')]}
def aloud(t, lang):
    """How a line is read out: no stage directions, digits as words, no shouting."""
    t = re.sub(r'\([^)]*:\)\s*', '', t)
    for a, b in ALOUD[lang]: t = t.replace(a, b)
    return re.sub(r'[A-ZÁÉÍÓÚÑА-ЯЁ\u0301]{2,}', lambda m: m.group().lower(), t)

def texts(lang):
    """Everything that needs stress marks."""
    out = [x for v in load_sets(lang) for i in v['items'] for x in (i['w'], plain(i['t']))]
    for v in load_endings(lang):
        out += [v['title'], v['sub'], v['tip']] + [c for r in v['table'] for c in r] + [x for i in v['items'] for x in (i['base'], plain(i['t']), i['why'])]
    for v in load_letters(lang): out += [v['title'], v['model'], *v['good']] + [p['es'] for p in v['p']] + [x for q in v['q'] for x in (q['q'], *q['o'])]
    done = []
    for t in out: done += [t] if t and not re.search(r'[A-Za-z]{2}', t) and CYR.search(t) or len(t) > 120 and CYR.match(t) else CYR.findall(t)
    return done

def ready(lang, S):
    """All sections with stress marks, clip numbers and the list of clips to record."""
    get = lambda t: S.get(t, t); mix = lambda t: get(t) if t in S else CYR.sub(lambda m: m.group() if t[max(0, m.start() - 1):m.start()] == '-' else get(m.group()), t)  # an ending such as -ая has no stress of its own
    data = dict(sets=load_sets(lang), endings=load_endings(lang), letters=load_letters(lang))
    for k, all_ in data.items():
        for n, v in enumerate(all_):
            c = v['clips'] = []
            def add(who, t, **more): c.append(dict(w=who, n='', t=t, **more)); return len(c) - 1
            if k == 'letters':
                me = v.pop('who'); other = 'M' if me in 'VCI' else 'V'
                v['title'], v['model'] = get(v['title']), get(v['model']); v['good'] = [mix(x) for x in v['good']]
                for q in v['q']: q['q'], q['o'] = mix(q['q']), [mix(x) for x in q['o']]
                for p in v['p']: p['es'] = get(p['es']); p['a'] = add(other if p['es'][0] == '(' else me, aloud(p['es'], lang))
                continue
            for i, x in enumerate(v['items']):
                who = TURN[(i + n) % 4]; full = S.get(plain(x['t']), plain(x['t']))
                if k == 'sets': x['w'] = get(x['w']); x['aw'] = add(who, x['w'], short=1)
                else: x['base'], x['why'] = mix(x['base']), mix(x['why'])
                x['a'] = add(who, full); x |= cut(x.pop('t'), S)
            if k == 'endings': v['title'], v['sub'], v['tip'], v['table'] = mix(v['title']), mix(v['sub']), mix(v['tip']), [[mix(c) for c in r] for r in v['table']]
    return data
