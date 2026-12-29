"""The practice material beside the lessons: themed words, verb and noun endings, and things to read.

  course/<lang>/sets.txt      % id | title | subtitle | level      then  word = meaning | sentence with {word} = translation
  course/<lang>/endings.txt   % id | title | subtitle | level      ~ explanation   | row | of | a table
                              then  base word | sentence with {form} = translation | why
  course/<lang>/letters.txt   % id | title | subtitle | look | voice   then  paragraph = translation
                              ? question | right | wrong | wrong    ! what to write    = a model answer    + a | b | what a good answer has

  course/<lang>/talk.txt      % id | title | English title | level | who asks   ? question = translation   + opener = meaning   = a model answer = translation
  course/<lang>/rescue.txt    % id | title | subtitle   then  phrase = meaning | note | when you need it
  course/<lang>/around.txt    level | word = meaning | how to say it without the word = translation
  course/<lang>/stories.txt, cases.txt, rooms.txt    described at the top of each file
  course/<lang>/forms.json    every form of the commonest words (verbecc for Spanish, OpenCorpora for Russian, checked by hand)

Every section gets its own sound file. build.py writes the JSON, record.py the voices, stress.py the stress marks.
"""
import re, json
from build import ROOT, two, CYR, CAST

FILES = dict(sets='words', endings='end', letters='letter', rescue='rescue')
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
ALOUD |= {'fr': [('4 mars', 'quatre mars'), ('30 juin', 'trente juin')], 'pt': [], 'ar': [], 'zh': []}
def aloud(t, lang):
    """How a line is read out: no stage directions, digits as words, no shouting."""
    t = re.sub(r'\([^)]*:\)\s*', '', t)
    for a, b in ALOUD[lang]: t = t.replace(a, b)
    return re.sub(r'[A-ZÀ-ÖØ-ÞŒА-ЯЁ\u0301]{2,}', lambda m: m.group().lower(), t)

def load_talk(lang):
    out = []
    for s in rows(lang, 'talk'):
        if s[0] == '%': a = bar(s[1:]); out.append(dict(id=a[0], title=a[1], sub=a[2], lv=a[3], who=a[4], file='talk-' + a[0], q=[], start=[])); continue
        es, en = two(s[1:]); x = dict(es=es, en=en)
        if s[0] == '?': out[-1]['q'].append(x)
        elif s[0] == '+': out[-1]['start'].append(x)
        else: out[-1]['mine'] = x
    return out

def load_rescue(lang):
    out = []
    for s in rows(lang, 'rescue'):
        if s[0] == '%': out.append(head(s, 'rescue') | dict(lv='A1', ph=[], dlg=[])); continue
        a, note, when = bar(s); es, en = two(a); out[-1]['ph'].append(dict(es=es, en=en, note=note, when=when))
    return out

def load_around(lang):
    items = []
    for s in rows(lang, 'around'):
        lv, w, d = bar(s); (w, en), (es, ten) = two(w), two(d); items.append(dict(lv=lv, w=w, en=en, es=es, ten=ten))
    return [dict(id='around', lv='A2', file='around', items=items)] if items else []

GUIDE = {'kitchen': ('F1', .86), 'living': ('F5', .93), 'bedroom': ('F2', .93), 'patio': ('M2', .97)}  # who talks you through each room
def load_stories(lang):
    out = []
    for s in rows(lang, 'stories'):
        if s[0] == '%': continue
        if s[0] == '#':
            i, lv, v, t, blurb = bar(s[1:]); t, en = two(t); v, sp = v.split(); out.append(dict(id=i, lv=lv, title=t, en=en, blurb=blurb, file='story-' + i, v=(v, str(float(sp))), pages=[], ask=[]))
        elif s[:3] == '===': out[-1]['pages'].append([])
        elif s[0] == '>': out[-1]['pages'][-1][-1]['en'] = s[1:].strip()
        elif s[0] == '?': q, *o = bar(s[1:]); q, en = two(q); out[-1]['ask'].append(dict(q=q, en=en, o=o))
        else: out[-1]['pages'][-1].append(dict(c=[list(two(c)) for c in s.split(' / ')]))
    for r in out: assert len(r['pages']) == 6 and len(r['ask']) == 4 and all('en' in x for p in r['pages'] for x in p), r['id']
    return sorted(out, key=lambda r: r['lv'])

def load_cases(lang):
    out = []
    for s in rows(lang, 'cases'):
        if s[0] == '%': continue
        if s[0] == '#': i, lv, t = bar(s[1:]); t, en = two(t); c = dict(id=i, lv=lv, title=t, en=en, file='case-' + i, cols=[], who=[], near=[]); out.append(c)
        elif s.startswith('col '): k, q, o = bar(s[4:]); q, qe = two(q); c['cols'].append(dict(q=q, en=qe, opts=[list(two(x)) for x in o.split(' / ')]))
        elif s[0] == '@':
            a, role, v, face, ans = bar(s[1:]); i, name = a.split(' ', 1); r, re_ = two(role); v, sp = v.split()
            c['who'].append(dict(id=i, name=name, role=r, ren=re_, v=(v, str(float(sp))), face=face, ans=[int(x) - 1 for x in ans.split()], lines=[]))
        elif s[0] in '->?': m = re.match(r'(.)(?:\{(\w+)\})?\s*(.*)', s); es, en = two(m[3]); c['who'][-1]['lines'].append(dict(k=m[1], id=m[2], es=es, en=en))
        elif s.startswith('proof:'): c['proof'] = [x.strip().split('+') for x in s[6:].split(',')]
        elif s.startswith('near:'): a, b = bar(s[5:]); c['near'].append([a.split('+'), b])
        elif s.startswith('end:'): es, en = two(s[4:]); c['end'] = dict(es=es, en=en)
        else: k, v = s.split(':', 1); c[k] = v.strip()
    for c in out:
        ids = {l['id']: (p['id'], l) for p in c['who'] for l in p['lines'] if l['id']}
        for pr in c['proof']: assert any(ids[x][0] == c['culprit'] for x in pr) and len({ids[x][0] for x in pr}) == 2, (c['id'], pr)
        for pr, _ in c['near']: assert all(x in ids for x in pr), (c['id'], pr)
        for p in c['who']: assert [l['k'] for l in p['lines']] == list('--?>?>'), (c['id'], p['name'])
    return out

PUT = dict(es='Pon {} {}.', ru='{} {}.', fr='Mets {} {}.', pt='Põe {} {}.', ar='ضَعِ {} {}.', zh='把 {} 放 {}。')
WHERE = dict(es=lambda t: f"¿Dónde {'están' if t.startswith('los ') else 'está'} {t}?", ru=lambda t: f'Где {t}?', fr=lambda t: f"Où {'sont' if t.startswith('les ') else 'est'} {t} ?",
             pt=lambda t: f"Onde {'estão' if re.match('[oa]s ', t) else 'está'} {t}?", ar=lambda t: f'أَيْنَ {t}؟', zh=lambda t: f'{t} 在 哪儿？')
def load_rooms(lang):
    import random
    out = []
    for s in rows(lang, 'rooms'):
        if s[0] == '%': continue
        p = bar(s[1:])
        if s[0] == '#': t, en = two(p[2]); out.append(dict(id=p[0], lv=p[1], title=t, en=en, intro=p[3], file='room-' + p[0], items=[], zones=[], tasks=[], more=[]))
        elif s[:2] == 'o ': out[-1]['items'].append(dict(id=p[0], t=p[1], put=p[2], en=p[3], ask=WHERE[lang](p[1])))
        elif s[:2] == 'z ': at, en = two(p[-1]); out[-1]['zones'].append(dict(id=p[0], to=p[1] if len(p) > 2 else at, at=at, en=en))
        elif s[0] == '-': i, z = p[0].split(); t, en = two(p[1]); out[-1]['tasks'].append(dict(i=i, z=z, t=t, en=en))
    for r in out:
        rnd = random.Random(r['id'])
        for x in r['items']:
            done = next(t['z'] for t in r['tasks'] if t['i'] == x['id'])
            for z in rnd.sample([z for z in r['zones'] if z['id'] != done], 5): r['more'].append(dict(i=x['id'], z=z['id'], t=PUT[lang].format(x['put'], z['to']), en=f"Put the {x['en']} {z['en']}."))
            del x['put']
        assert sorted(t['i'] for t in r['tasks']) == sorted(x['id'] for x in r['items']) and sorted(t['z'] for t in r['tasks']) == sorted(z['id'] for z in r['zones']), r['id']
    return out

def story_line(x): return ' '.join(c[0] for c in x['c'])
def told(lang):
    """Texts from the parts above that need stress marks, whole."""
    out = [t for v in load_talk(lang) for t in [v['title'], v['mine']['es']] + [x['es'] for x in v['q'] + v['start']]]
    out += [t for v in load_rescue(lang) for p in v['ph'] for t in [p['es'], *CYR.findall(p['note'] + ' | ' + p['when'])]] + [t for v in load_around(lang) for x in v['items'] for t in (x['w'], x['es'])]
    for r in load_stories(lang): out += [r['title']] + [story_line(x) for p in r['pages'] for x in p] + [t for q in r['ask'] for t in [q['q'], *q['o']]]
    for c in load_cases(lang): out += [c['title'], c['end']['es']] + [t for x in c['cols'] for t in [x['q'], *[o[0] for o in x['opts']]]] + [t for p in c['who'] for t in [p['name'], p['role'], *[l['es'] for l in p['lines']]]]
    for r in load_rooms(lang): out += [r['title']] + [t for x in r['items'] for t in (x['t'], x['ask'])] + [t for z in r['zones'] for t in (z['to'], z['at'])] + [t['t'] for t in r['tasks'] + r['more']]
    return [t for t in out if CYR.search(t)]

def tell(lang, S):
    """The parts above with stress marks and clip numbers."""
    get = lambda t: S.get(t, t); mix = lambda t: CYR.sub(lambda m: get(m.group()), t); out = dict(talk=load_talk(lang), rescue=load_rescue(lang), around=load_around(lang), stories=load_stories(lang), cases=load_cases(lang), rooms=load_rooms(lang))
    for k, all_ in out.items():
        for v in all_:
            c = v['clips'] = []; own = v.pop('v', None)
            def add(who, t, n=''): c.append(dict(w=who, n=n, t=t)); return len(c) - 1
            if 'title' in v and k != 'rescue': v['title'] = get(v['title'])
            if k == 'talk':
                for x in v['q']: x['es'] = get(x['es']); x['a'] = add(v['who'], x['es'])
                for x in v['start']: x['es'] = get(x['es']); x['a'] = add('N', x['es'])
                v['mine']['es'] = get(v['mine']['es']); v['mine']['a'] = add('T', v['mine']['es'])
            elif k == 'rescue':
                for i, x in enumerate(v['ph']): x['es'], x['note'], x['when'] = get(x['es']), mix(x['note']), mix(x['when']); x['a'] = add(TURN[i % 4], re.sub('“scarf”', 'scarf', x['es']))
            elif k == 'around':
                for i, x in enumerate(v['items']): x['w'], x['es'] = get(x['w']), get(x['es']); x['aw'] = add(TURN[i % 4], x['w']); c[-1]['short'] = 1; x['a'] = add(TURN[i % 4], x['es'])
            elif k == 'stories':
                v['a'] = add(own[0], v['title'], own[1])
                for x in (x for p in v['pages'] for x in p):
                    t = get(story_line(x)); w = t.split(' '); at = 0
                    for q in x['c']: n = len(q[0].split(' ')); q[0] = ' '.join(w[at:at + n]); at += n
                    x['a'] = add(own[0], t, own[1])
                for q in v['ask']: q['q'] = get(q['q']); q['o'] = [get(o) for o in q['o']]; q['a'] = add(own[0], q['q'], own[1])
            elif k == 'cases':
                for x in v['cols']: x['q'] = get(x['q']); x['opts'] = [[get(a), b] for a, b in x['opts']]
                for p in v['who']:
                    p['name'], p['role'] = get(p['name']), get(p['role']); q = p.pop('v')
                    if p['id'] == v['culprit']: boss = q
                    for l in p['lines']:
                        l['es'] = get(l['es'])
                        if l['k'] != '?': l['a'] = add(q[0], re.sub(r'[\[\]]', '', l['es']), q[1])
                v['end']['es'] = get(v['end']['es']); v['end']['a'] = add(boss[0], v['end']['es'], boss[1])
            else:
                b, sp = GUIDE[v['id']]; sp = str(sp)
                for x in v['items']: x['t'], x['ask'] = get(x['t']), get(x['ask']); x['a'] = add(b, x['t'], sp); x['qa'] = add(b, x['ask'], sp)
                for z in v['zones']: z['to'], z['at'] = get(z['to']), get(z['at']); z['a'] = add(b, z['at'], sp)
                for t in v['tasks'] + v['more']: t['t'] = get(t['t']); t['a'] = add(b, t['t'], sp)
    return out

def texts(lang):
    """Everything that needs stress marks."""
    out = [x for v in load_sets(lang) for i in v['items'] for x in (i['w'], plain(i['t']))]
    for v in load_endings(lang):
        out += [v['title'], v['sub'], v['tip']] + [c for r in v['table'] for c in r] + [x for i in v['items'] for x in (i['base'], plain(i['t']), i['why'])]
    for v in load_letters(lang): out += [v['title'], v['model'], *v['good']] + [p['es'] for p in v['p']] + [x for q in v['q'] for x in (q['q'], *q['o'])]
    done = []
    for t in out: done += [t] if t and not re.search(r'[A-Za-z]{2}', t) and CYR.search(t) or len(t) > 120 and CYR.match(t) else CYR.findall(t)
    return done + told(lang)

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
    return data | tell(lang, S)
