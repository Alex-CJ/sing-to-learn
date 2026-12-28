"""Work out every form on the big board and write course/dials.json.

  pip install verbecc pymorphy3 pymorphy3-dicts-ru ruaccent transformers
  python3 terminus/forms.py

Spanish comes from verbecc, Russian from the OpenCorpora dictionary (pymorphy3), with stress from ruaccent.
"""
import json, re, pathlib, sys, logging
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / 'tools'))
from stress import marks
logging.disable(logging.CRITICAL)

# The dictionary's first variant isn't always the everyday one: {word: {(number, case index): form}}
FIX = {'учитель': {('plur', 0): 'учителя́'}, 'дверь': {('sing', i): 'две́ри' for i in (1, 2, 5)}}

def rows():
    sec = None; out = {}
    for s in (HERE / 'course' / 'dials.txt').read_text().splitlines():
        if not s or s[0] == '%': continue
        if s[0] == '[': sec = s[1:-1]; out[sec] = []
        else: out[sec].append([x.strip() for x in s.split('|')])
    return out

def spanish(list_):
    from verbecc import CompleteConjugator
    C = CompleteConjugator('es'); who = [('1', 's', 'yo'), ('2', 's', 'tú'), ('3', 's', 'ella'), ('1', 'p', 'nosotros'), ('3', 'p', 'ellos')]
    T = [('pres', 'indicativo', 'presente'), ('pret', 'indicativo', 'pretérito-perfecto-simple'), ('imp', 'indicativo', 'pretérito-imperfecto'), ('fut', 'indicativo', 'futuro'), ('cond', 'condicional', 'presente'), ('subj', 'subjuntivo', 'presente'), ('perf', 'indicativo', 'pretérito-perfecto-compuesto')]
    out = []
    for w, en in list_:
        m = json.loads(C.conjugate(w).to_json())['moods']; f = {}
        for k, mood, tense in T:
            f[k] = []
            for _, _, pr in who:
                c = next(x['c'][0] for x in m[mood][tense] if x.get('pr') == pr); f[k].append(re.sub(rf'^(que )?{pr} ', '', c))
        out.append(dict(w=w, en=en.split(', '), f=f))
    return out

def russian(nouns, verbs):
    import pymorphy3
    M = pymorphy3.MorphAnalyzer(); need = []; N, V = [], []
    CASES = [('nomn', 'Это {}.'), ('gent', 'Здесь нет {}.'), ('datv', 'Я иду к {}.'), ('accs', 'Я вижу {}.'), ('ablt', 'Я доволен {}.'), ('loct', 'Мы говорим о {}.')]
    for w, en in nouns:
        p = next(x for x in M.parse(w) if x.normal_form == w and 'NOUN' in x.tag and 'nomn' in x.tag and 'sing' in x.tag); f = {}
        for n in ('sing', 'plur'):
            f[n] = [p.inflect({c, n}).word for c, _ in CASES]
        N.append(dict(w=w, en=en.split(', '), g=str(p.tag.gender), live='anim' in p.tag, f=f)); need += [t.format(x) for n in f for (c, t), x in zip(CASES, f[n])]
    who = [('я', {'1per', 'sing'}), ('ты', {'2per', 'sing'}), ('он', {'3per', 'sing'}), ('она', {'3per', 'sing'}), ('мы', {'1per', 'plur'}), ('вы', {'2per', 'plur'}), ('они', {'3per', 'plur'})]
    BUD = ['буду', 'будешь', 'будет', 'будет', 'будем', 'будете', 'будут']; PAST = ['masc', 'masc', 'masc', 'femn', 'plur', 'plur', 'plur']
    for w, k, en in verbs:
        asp = 'impf' if k == 't' else 'perf'; p = next(x for x in M.parse(w) if 'INFN' in x.tag and asp in x.tag and x.normal_form == w)
        now = [p.inflect({'VERB', 'futr' if k == 'd' else 'pres', 'indc', *g}).word for _, g in who]
        past = [p.inflect({'VERB', 'past', 'indc', *([g, 'sing'] if g != 'plur' else ['plur'])}).word for g in PAST]
        f = dict(fut=now, past=past) if k == 'd' else dict(pres=now, past=past, fut=[f'{b} {w}' for b in BUD])
        V.append(dict(w=w, k=k, en=en.split(', '), f=f)); need += [f'{pr[0].upper() + pr[1:]} {x}.' for t in f for (pr, _), x in zip(who, f[t])] + [f'Надо {w}.']
    S = marks(need, HERE / 'course' / 'forms-stress.json'); low = lambda t: S.get(t, t)
    for n in N:
        for k in n['f']: n['f'][k] = [low(t.format(x)).rstrip('.').split(' ')[-1] for (c, t), x in zip(CASES, n['f'][k])]
        for (k, i), x in FIX.get(n['w'], {}).items(): n['f'][k][i] = x
        n['w'] = n['f']['sing'][0]
    for v in V:
        for t in v['f']: v['f'][t] = [low(f'{pr[0].upper() + pr[1:]} {x}.').rstrip('.').split(' ', 1)[1] for (pr, _), x in zip(who, v['f'][t])]
        v['w'] = low(f"Надо {v['w']}.").rstrip('.').split(' ')[1]
    return N, V

if __name__ == '__main__':
    r = rows(); n, v = russian(r['ru nouns'], r['ru verbs'])
    out = dict(es=dict(verbs=spanish(r['es verbs'])), ru=dict(nouns=n, verbs=v))
    (HERE / 'course' / 'dials.json').write_text('{"es":{"verbs":[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in out['es']['verbs']) + '\n]},"ru":{"nouns":[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in n) + '\n],"verbs":[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in v) + '\n]}}\n')
