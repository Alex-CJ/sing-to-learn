"""Mark the stress in Russian texts. marks(texts, cache) returns {text: text with accents} and keeps finished ones in the cache file.

Put a wrong word right in tools/stress-fixes.txt, or write the accent (U+0301) in the course text itself. After a change
to the fixes, delete the cache. Needs: pip install ruaccent transformers
"""
import json, re, pathlib
ACC, VOW = '\u0301', 'аеёиоуыэюяАЕЁИОУЫЭЮЯ'
WORD = re.compile(r'[А-Яа-яЁё\u0301]+')
FIX = {x.replace(ACC, '').lower(): x.lower() for x in (pathlib.Path(__file__).parent / 'stress-fixes.txt').read_text().split()}

def walk(s):
    i = -1
    for c in s:
        if c != ACC: i += 1
        yield i, c

def put(w, pattern): return ''.join(w[i] if c != ACC else c for i, c in walk(pattern))
def nvow(w): return sum(c in VOW for c in w)

def tidy(src, out):
    at, plain = set(), ''
    for ch in out:
        if ch == '+': at.add(len(plain))
        else: plain += ch
    if plain.lower().replace('ё', 'е') != src.lower().replace('ё', 'е'): raise ValueError(f'{src!r} became {plain!r}')
    def word(m):
        w, a, k = m.group(), m.start(), m.group().lower()
        if k in FIX: return put(w, FIX[k])
        if nvow(w) < 2 or 'ё' in k: return w
        return ''.join(c + (ACC if a + i in at else '') for i, c in enumerate(w))
    return re.sub(r'[А-Яа-яЁё]+', word, src)

def marks(texts, cache):
    cache = pathlib.Path(cache); old = json.loads(cache.read_text()) if cache.exists() else {}
    todo = sorted({t for t in texts if t not in old and WORD.search(t)})
    if todo:
        from ruaccent import RUAccent
        model = RUAccent(); model.load(omograph_model_size='turbo3.1', use_dictionary=True, tiny_mode=False)
        one = lambda w: w if ACC in w or 'ё' in w or nvow(w) != 1 else ''.join(c + ACC if c in VOW else c for c in w)
        for t in todo:
            src = t.replace(ACC, '').replace('[', '').replace(']', '')
            try: v = tidy(src, model.process_all(src))
            except ValueError as e: print('kept as written:', e); v = src
            hand = iter(WORD.findall(t.replace('[', '').replace(']', '')))
            v = WORD.sub(lambda m: (lambda h: h if ACC in h else m.group())(next(hand)), v)
            v = re.sub(r'\b([Нн])е бы́ло', '\\1е\u0301 было', v)  # "there wasn't" is said не́ было
            v = re.sub(r'([Пп]о-)(мо|тво|сво)ему́', r'\1\2́ему', v)
            v = re.sub(r'([А-Яа-яЁё\u0301]+)-(нибу\u0301?дь|либо|то)(?![А-Яа-яЁё\u0301])', lambda m: one(m[1]) + '-' + m[2].replace(ACC, ''), v)
            v = re.sub(r'([Кк])о\u0301?е-([А-Яа-яЁё\u0301]+)', lambda m: m[1] + 'ое-' + one(m[2]), v)
            if '[' in t:  # put the [gap] back round the same letters
                bare, a, b = t.replace(ACC, ''), t.replace(ACC, '').index('['), t.replace(ACC, '').index(']') - 1; out, i = '', 0
                for c in v:
                    if c != ACC:
                        if i == a: out += '['
                        if i == b: out += ']'
                        i += 1
                    out += c
                v = out if ']' in out else out + ']'
            old[t] = v
            for w in WORD.findall(v):
                if w.lower() not in ("перед", "нибудь", "было", "обо", "кое", "нибу\u0301дь") and ACC not in w and 'ё' not in w.lower() and nvow(w) > 1: print('no stress on', w, 'in', t)
        cache.write_text(json.dumps(old, ensure_ascii=False, indent=0))
    return old
