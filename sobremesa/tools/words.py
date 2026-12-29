"""The little dictionary behind tapping a word: data/<lang>/words.json, one meaning for every form in the course.

  pip install pymorphy3 pymorphy3-dicts-ru verbecc
  python3 tools/words.py es            # prints the forms it has no meaning for

course/<lang>/words.txt has `word = meaning` for dictionary forms. A line starting with * gives one exact form its own
meaning, with the dictionary form in [brackets]. This script finds the dictionary form of everything else and says
what the ending does: Spanish verbs by conjugating them, Russian words with pymorphy3.
"""
import json, re, sys, unicodedata
from build import ROOT, curly
from collections import OrderedDict
bare = lambda t: t.replace('\u0301', '')
flat = lambda t: ''.join(c for c in unicodedata.normalize('NFD', t) if c != '\u0301').replace('n\u0303', 'ñ').replace('u\u0308', 'ü')

def forms(lang):
    """Every word a learner can tap, with its stress marks."""
    out, D = OrderedDict(), ROOT / 'data' / lang
    def add(t):
        for w in re.findall(r"[^\W\d_](?:[^\W\d_]|[\u0301\u064b-\u0652\u0670]|-(?=[^\W\d_]))*", t): out[w.lower()] = 1
    def walk(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if k in ('es', 'text', 'model') and isinstance(v, str): add(v)
                else: walk(v)
        elif isinstance(x, list): [walk(v) for v in x]
    for p in sorted(D.glob('*.json')):
        if p.stem in ('outline', 'words', 'pairs', 'numbers', 'abc', 'sets', 'endings', 'forms'): continue
        walk(json.loads(p.read_text()))
    return list(out)

def read(lang):
    base, own = {}, {}
    for s in (ROOT / 'course' / lang / 'words.txt').read_text().splitlines():
        if ' = ' not in s: continue
        w, g = s.split(' = ', 1)
        if w[0] == '*': m = re.fullmatch(r'(.*?)(?: \[(.*)\])?', g); own[w[1:]] = [m[1], m[2] or '']
        else: base.setdefault(w, g)
    return base, own

TENSES = [('indicativo', 'presente', 'present'), ('indicativo', 'pretérito-perfecto-simple', 'past'), ('indicativo', 'pretérito-imperfecto', 'past, ongoing or usual'), ('indicativo', 'futuro', 'future'), ('condicional', 'presente', 'would'),
          ('gerundio', 'gerundio', '-ing form'), ('participo', 'participo', 'past participle'), ('imperativo', 'afirmativo', 'command'), ('subjuntivo', 'presente', 'subjunctive'), ('subjuntivo', 'pretérito-imperfecto-1', 'past subjunctive'), ('subjuntivo', 'pretérito-imperfecto-2', 'past subjunctive')]
WHO = {'yo': 'I', 'tú': 'you', 'él': 'he, she, it, you (polite)', 'usted': 'you (polite)', 'nosotros': 'we', 'ellos': 'they, you all', 'ustedes': 'you all'}
ALIKE = {'pasar': ('casar', 'pas'), 'resultar': ('consultar', 'result')}  # verbecc stumbles over these, so they borrow the forms of a verb with the same pattern

def verbs(base):
    """{form: {verb: {tense: [who, who]}}}, with the likeliest tense first."""
    from verbecc import CompleteConjugator
    cg, out = CompleteConjugator('es'), {}
    for v in base:
        stem = v[:-2] if re.search(r'[aeií]rse$', v) else v
        if not re.search(r'[aeií]r$', stem) or not base[v].startswith(('to ', 'must')): continue
        out.setdefault(stem, {}).setdefault(v, {})
        twin, ours = ALIKE.get(stem, ('', ''))
        moods = json.loads(cg.conjugate(twin or stem).to_json())['moods']
        for mood, tense, name in TENSES:
            for r in moods[mood].get(tense, []):
                pr = r.get('pr')
                if pr and (pr not in WHO or pr in ('usted', 'ustedes') and mood != 'imperativo' or pr in ('él', 'ellos') and mood == 'imperativo'): continue
                for c in r['c']:
                    if len(c.split()) > 2: continue
                    f = c.split()[-1]
                    if twin: f = f.replace(twin[:-2], ours, 1)
                    who = out.setdefault(f, {}).setdefault(v, {}).setdefault(name, [])
                    if pr and pr not in who: who.append(pr)
    return out

def says(tenses):
    """What one form can mean, in a few words."""
    if not tenses: return ''
    name, who = next(iter(tenses.items())); order = tenses.get('command', [])
    if name == 'present' and 'tú' in order: return 'he, she, it, or a command to a friend'
    if 'command' in tenses and name == 'command': return {'usted': 'a polite command, or subjunctive', 'ustedes': 'a command to several people, or subjunctive', 'nosotros': '“let’s”, or subjunctive', 'tú': 'a command to a friend'}[order[0]]
    if not who: return name
    return ('I, he, she or it' if {'yo', 'él'} <= set(who) else ', '.join(WHO[w] for w in who)) + ', ' + name

def spanish(words, base):
    V, out, bad = verbs(base), {}, []
    PRON = ['nos', 'les', 'los', 'las', 'me', 'te', 'se', 'le', 'lo', 'la']
    PM = dict(me='me', te='you', se='himself, herself, you, them', le='him, her, you', lo='it, him', la='it, her', nos='us', les='them, you all', los='them', las='them')
    BEND = [(r's$', ''), (r'es$', ''), (r'as?$', 'o'), (r'os$', 'o'), (r'ces$', 'z'), (r'ísim[oa]s?$', 'o'), (r'ones$', 'ón'), (r'anes$', 'án'), (r'eses$', 'és'), (r'as?$', ''), (r'as?$', 'e')]
    def verb(w):
        if w not in V: return None
        v = next(iter(V[w])); return [base[v], v, says(V[w][v])]
    def noun(w, rules):
        for a, b in rules:
            s = re.sub(a, b, w)
            if s != w and s in base and not base[s].startswith('to '): return [base[s], s]
    for w in words:
        if w in base: out[w] = [base[w]]; continue
        hit = noun(w, BEND[:2]) or verb(w)
        if not hit:
            for cut in [(p,) for p in PRON] + [(a, b) for a in PRON for b in PRON]:
                tail = ''.join(cut)
                if not w.endswith(tail) or len(w) - len(tail) < 2: continue
                stem = w[:-len(tail)]
                for s in [stem, stem + 's'] if cut[0] in ('nos', 'se') else [stem]:
                    f = next((x for x in [s, *(x for x in V if flat(x) == flat(s))] if any(not t or {'command', '-ing form'} & set(t) for t in V.get(x, {}).values())), None)
                    if f: v = next(iter(V[f])); hit = [base[v], v, 'with ' + ' and '.join(f'“{p}” ({PM[p]})' for p in cut)]; break
                if hit: break
        if not hit: hit = noun(w, BEND[2:])
        if not hit and re.search(r'[aei]d[oa]s?$|t[oa]s?$', w): hit = verb(re.sub(r'[oa]s?$', 'o', w))
        if hit: out[w] = hit
        else: bad.append(w)
    return out, bad

F_TENSES = [('indicatif', 'présent', 'present'), ('imperatif', 'imperatif-présent', 'command'), ('participe', 'participe-passé', 'past form'), ('indicatif', 'imparfait', 'past, ongoing or usual'), ('indicatif', 'futur-simple', 'future'), ('conditionnel', 'présent', 'would'),
            ('subjonctif', 'présent', 'after “que”'), ('participe', 'participe-présent', '-ing form'), ('indicatif', 'passé-simple', 'past, in books'), ('subjonctif', 'imparfait', 'after “que”, in old books')]
F_WHO = {'je': 'I', "j'": 'I', 'tu': 'you', 'il': 'he, she, it, we', 'nous': 'we', 'vous': 'you (polite or several)', 'ils': 'they'}
def french(words, base):
    from verbecc import CompleteConjugator
    cg, V, out, bad = CompleteConjugator('fr'), {}, {}, []
    for v in base:
        if not re.search(r'(er|ir|re|ïr)$', v) or not base[v].startswith(('to ', 'must')): continue
        V.setdefault(v, {}).setdefault(v, {})
        moods = json.loads(cg.conjugate(v).to_json())['moods']
        for mood, tense, name in F_TENSES:
            for r in moods.get(mood, {}).get(tense, []):
                pr = r.get('pr')
                if pr and pr not in F_WHO: continue
                for c in r['c']:
                    f = re.split(r"[ ']", c)[-1]; who = V.setdefault(f, {}).setdefault(v, {}).setdefault(name, [])
                    if pr and F_WHO[pr] not in who: who.append(F_WHO[pr])
    BEND = [(r'[sx]$', ''), (r'e$', ''), (r'es$', ''), (r'aux$', 'al'), (r'aux$', 'ail'), (r'elles?$', 'eau'), (r'(.)\1es?$', r'\1'), (r'euses?$', 'eur'), (r'euses?$', 'eux'), (r'ives?$', 'if'), (r'èr?es?$', 'er'), (r'ères?$', 'er'), (r'ètes?$', 'et'), (r'trices?$', 'teur'), (r'ches?$', 'c'), (r'ouces?$', 'oux'), (r'gues?$', 'g'), (r'ales?$', 'al')]
    def noun(w):
        for a, b in BEND:
            s = re.sub(a, b, w)
            if s != w and s in base and not base[s].startswith('to '): return [base[s], s]
    def verb(w):
        if w not in V: return None
        v = min(V[w], key=lambda v: [n for *_, n in F_TENSES].index(next(iter(V[w][v]), 'command'))); name, who = next(iter(V[w][v].items()), ('', []))
        return [base[v], v, ', '.join([*who, name]) if name != 'command' else 'command']
    for w in words:
        hit = [base[w]] if w in base else noun(w) if noun(w) and w not in V else verb(w) or noun(w)
        if not hit and '-' in w:  # donne-moi, est-ce, vas-y: the first part carries the meaning, the rest are little words
            a, *rest = w.split('-'); h = [base[a]] if a in base else verb(a) or noun(a)
            if h and all(r in base for r in rest): hit = [h[0], h[1] if len(h) > 1 else a, 'with ' + ' and '.join(f'“{r}”' for r in rest)]
        if hit: out[w] = hit
        else: bad.append(w)
    return out, bad

P_TENSES = [('indicativo', 'presente', 'present'), ('indicativo', 'pretérito-perfeito', 'past'), ('particípio', 'particípio', 'past form'), ('indicativo', 'pretérito-imperfeito', 'past, ongoing or usual'), ('gerúndio', 'gerúndio', '-ing form'), ('indicativo', 'futuro-do-presente', 'future'), ('condicional', 'futuro-do-pretérito', 'would'),
            ('subjuntivo', 'presente', 'after “que”, or a polite command'), ('subjuntivo', 'pretérito-imperfeito', 'after “se”, imagined'), ('infinitivo', 'infinitivo-pessoal-presente', 'plain form with a person'), ('subjuntivo', 'futuro', 'after “se” or “quando”, still to come')]
P_WHO = {'eu': 'I', 'tu': 'you', 'ele': 'he, she, it, you (polite)', 'nós': 'we', 'eles': 'they, you all'}
def portuguese(words, base):
    from verbecc import CompleteConjugator
    cg, V, out, bad = CompleteConjugator('pt'), {}, {}, []
    for v in base:
        if not re.search(r'([aei]r|ôr|por|air)$', v) or not base[v].startswith(('to ', 'there is', 'not to')): continue
        V.setdefault(v, {}).setdefault(v, {})
        try: moods = json.loads(cg.conjugate(v).to_json())['moods']
        except Exception: print('no forms for', v); continue
        for mood, tense, name in P_TENSES:
            for r in moods.get(mood, {}).get(tense, []):
                pr = r.get('pr')
                if pr and pr not in P_WHO: continue
                for c in r['c']:
                    f = re.sub(r'^(por|que|se|quando) ', '', c); f = re.sub(r' ?\b(eu|tu|ele|nós|eles)\b ?', '', f)
                    if ' ' in f or not f: continue
                    for f in [v[:-2] + 'ámos' if pr == 'nós' and name == 'past' and v.endswith('ar') and v != 'dar' else f]:  # verbecc has a typo here, and Portugal writes the accent
                        who = V.setdefault(f, {}).setdefault(v, {}).setdefault(name, [])
                        if pr and P_WHO[pr] not in who: who.append(P_WHO[pr])
    PM = dict(me='me', te='you', se='himself, herself, you, them', lhe='him, her, you', o='it, him', a='it, her', os='them', **{'as': 'them'}, lo='it, him', la='it, her', los='them', las='them', no='it, him', na='it, her', nos='us', vos='you all', lhes='them, you all', mo='it, me', ma='it, me', to='it, you', lho='it, him or her', lha='it, him or her')
    BEND = [(r's$', ''), (r'es$', ''), (r'a$', 'o'), (r'as$', 'o'), (r'ões$', 'ão'), (r'ães$', 'ão'), (r'ns$', 'm'), (r'ais$', 'al'), (r'éis$', 'el'), (r'eis$', 'el'), (r'eis$', 'il'), (r'óis$', 'ol'), (r'ora$', 'or'), (r'oras$', 'or'), (r'esas?$', 'ês'), (r'eses$', 'ês'), (r'ã$', 'ão'), (r'as?$', 'e')]
    def noun(w):
        for a, b in BEND:
            s = re.sub(a, b, w)
            if s != w and s in base and not base[s].startswith('to '): return [base[s], s]
    order = [n for *_, n in P_TENSES]
    def verb(w):
        if w not in V: return None
        v = min(V[w], key=lambda v: order.index(next(iter(V[w][v]), 'present'))); name, who = next(iter(V[w][v].items()), ('', []))
        return [base[v], v, ', '.join([*who, name]).strip(', ')]
    def pronoun(w):  # dou-lhe, comprá-lo, fê-la, faz-se
        a, *rest = w.split('-')
        if any(r not in PM for r in rest): return None
        tries = [a, a + 's'] if rest[0][0] != 'l' or rest[0].startswith('lh') else [a.translate(str.maketrans('áêéíô', 'aeeio')) + 'r', a + 'r', a + 's', a + 'z', a.replace('á', 'a') + 'z', a.replace('ê', 'e') + 'z']
        h = next((verb(t) for t in tries if t in V), None)
        return h and [h[0], h[1], 'with ' + ' and '.join(f'“{r}” ({PM[r]})' for r in rest)]
    for w in words:
        hit = [base[w]] if w in base else pronoun(w) if '-' in w else noun(w) if noun(w) and w not in V else verb(w) or noun(w)
        if not hit and re.search(r'd[oa]s?$', w): hit = verb(re.sub(r'd[oa]s?$', 'do', w))
        if hit: out[w] = hit
        else: bad.append(w)
    return out, bad

def russian(words, base):
    import pymorphy3
    M, out, bad = pymorphy3.MorphAnalyzer(), {}, []
    for f in words:
        w = bare(f)
        if w in out: continue
        ps = M.parse(w); p = next((q for q in ps if q.normal_form in base), None)
        if w in base and (not p or p.normal_form == w or ps[0].normal_form not in base or base.get(ps[0].normal_form) == base[w]): out[w] = [base[w]] + (['', 'done once, completed' if p.tag.aspect == 'perf' else 'ongoing or repeated'] if p and p.tag.POS == 'INFN' else []); continue
        if w in base and ps[0].tag.POS not in ('VERB',): out[w] = [base[w]]; continue
        if not p and re.search(r'-(то|ка)$', w): p = next((q for q in M.parse(re.sub(r'-(то|ка)$', '', w)) if q.normal_form in base), None)  # я-то, крючок-то
        if not p: bad.append(w); continue
        g, note = p.tag, ''
        if g.POS in ('VERB', 'GRND', 'PRTS', 'PRTF'):
            who = {('1per', 'sing'): 'I', ('2per', 'sing'): 'you', ('3per', 'sing'): 'he, she, it', ('1per', 'plur'): 'we', ('2per', 'plur'): 'you (polite or plural)', ('3per', 'plur'): 'they'}.get((g.person, g.number))
            if g.POS == 'VERB': note = 'command' if g.mood == 'impr' else ('past' if g.tense == 'past' else f'{who}, ' + ('future' if g.aspect == 'perf' else 'present'))
            if g.POS == 'GRND': note = 'while doing it' if g.aspect == 'impf' else 'having done it'
        out[w] = [base[p.normal_form], p.normal_form if p.normal_form != w else '', note]
    return out, bad

def arabic(words, base):
    from arabic import explain
    return explain(words, base)

def mandarin(words, base):
    from chinese import explain
    return explain(words, base)

if __name__ == '__main__':
    lang = sys.argv[1]; base, own = read(lang); words = forms(lang)
    out, bad = globals()[{'es': 'spanish', 'ru': 'russian', 'fr': 'french', 'pt': 'portuguese', 'ar': 'arabic', 'zh': 'mandarin'}[lang]](words, base)
    have = set(words) | {bare(w) for w in words}
    for w, g in own.items():
        if w in have: out[w] = g if g[1] else g[:1]
    if lang == 'ar':  # and without its vowel marks, for text that has none
        for w in list(out): out.setdefault(re.sub('[\u064b-\u0652\u0670]', '', w), out[w])
    for w in out:
        while out[w] and not out[w][-1]: out[w] = out[w][:-1]
    bad = [b for b in bad if b not in out]
    (ROOT / 'data' / lang / 'words.json').write_text(json.dumps(curly(dict(sorted(out.items()))), ensure_ascii=False, separators=(',', ':')) + '\n')
    print(len(words), 'forms,', len(out), 'explained; missing:', ' '.join(bad))
