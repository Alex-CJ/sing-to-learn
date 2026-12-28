"""Mark the stress on every Russian word: замок -> замо́к or за́мок, depending on the sentence.

  pip install ruaccent transformers
  python3 tools/stress.py ru

Writes course/ru/stress.json, {text as written: text with stress marks}. build.py and
record.py read it, so learners see the stress and the voices follow it. A word marked by
hand in the course text (with the U+0301 accent) or in FIX below is left as it is.
"""
import json, re, sys
from extra import texts as more
from build import load, texts, load_abc, load_numbers, load_detours, detour_texts, ROOT
ACC, VOW = '\u0301', 'аеёиоуыэюяАЕЁИОУЫЭЮЯ'
WORD = re.compile(r'[А-Яа-яЁё\u0301]+')
FIX = {}
fix = ROOT / 'course' / 'ru' / 'stress-fixes.txt'
if fix.exists():
    for x in fix.read_text().split():
        FIX[x.replace(ACC, '').lower()] = x.lower()

def tidy(src, out):
    """Turn 'з+амок' into 'за́мок', keep the author's spelling, drop marks on one-syllable words."""
    marks, plain = set(), ''
    for ch in out:
        if ch == '+': marks.add(len(plain))
        else: plain += ch
    if plain.lower().replace('ё', 'е') != src.lower().replace('ё', 'е'): raise ValueError(f'{src!r} became {plain!r}')
    def word(m):
        w, a = m.group(), m.start()
        k = w.lower()
        if k in FIX: return ''.join(w[i] if c != ACC else c for i, c in _walk(FIX[k]))
        if sum(c in VOW for c in w) < 2 or 'ё' in k: return w
        return ''.join(c + (ACC if a + i in marks else '') for i, c in enumerate(w))
    return re.sub(r'[А-Яа-яЁё]+', word, src)

def _walk(s):
    i = -1
    for c in s:
        if c != ACC: i += 1
        yield i, c

if __name__ == '__main__':
    lang = sys.argv[1]
    path = ROOT / 'course' / lang / 'stress.json'
    old = json.loads(path.read_text()) if path.exists() and '--all' not in sys.argv else {}
    want = sorted({t for lv in load(lang)[0] for l in lv['lessons'] for t in texts(l)} | {t for g in load_abc(lang)['groups'] for t in g['texts']} | {x['w'] for v in load_numbers(lang) for x in v['items']} | {t for d in load_detours(lang) for t in detour_texts(d) if WORD.search(t)} | {t for t in more(lang) if WORD.search(t)})
    from ruaccent import RUAccent
    model = RUAccent(); model.load(omograph_model_size='turbo3.1', use_dictionary=True, tiny_mode=False)
    out = {}
    for t in want:
        if t in old: out[t] = old[t]; continue
        src = t.replace(ACC, '')
        try: out[t] = tidy(src, model.process_all(src))
        except ValueError as e: print('kept as written:', e); out[t] = src
        by_hand = iter(WORD.findall(t))
        if ACC in t: out[t] = WORD.sub(lambda m: (lambda h: h if ACC in h else m.group())(next(by_hand)), out[t])
    # The model skips the odd small word. Where it always marks a word the same way elsewhere, use that.
    seen = {}
    for v in out.values():
        for w in WORD.findall(v):
            if ACC in w: seen.setdefault(w.replace(ACC, '').lower(), {}).setdefault(w.lower(), 0); seen[w.replace(ACC, '').lower()][w.lower()] += 1
    def fill(m):
        w = m.group(); k = w.lower()
        if ACC in w or k in FIX or sum(c in VOW for c in w) < 2 or 'ё' in k or len(seen.get(k, {})) != 1: return w
        return ''.join(w[i] if c != ACC else c for i, c in _walk(next(iter(seen[k]))))
    out = {t: WORD.sub(fill, v) for t, v in out.items()}
    # "In my opinion" is по-мо́ему, although "to my" is моему́.
    out = {t: re.sub(r'([Пп]о-)(мо|тво|сво)ему́', r'\1\2́ему', v) for t, v in out.items()}
    # A question about someone getting off is выхо́дите; the order is выходи́те.
    out = {t: re.sub(r'(ы)ходи́те(?=[^.!?]*\?)', r'\1хо́дите', v) for t, v in out.items()}
    # что́-нибудь, что́-то, ке́м-то keep the stress on the first part, and кое-что́ on the second.
    one = lambda w: w if ACC in w or 'ё' in w or sum(c in VOW for c in w) != 1 else ''.join(c + ACC if c in VOW else c for c in w)
    def pair(v):
        v = re.sub(r'([А-Яа-яЁё\u0301]+)-(нибу\u0301?дь|либо|то)(?![А-Яа-яЁё\u0301])', lambda m: one(m[1]) + '-' + m[2].replace(ACC, ''), v)
        return re.sub(r'([Кк])о\u0301?е-([А-Яа-яЁё\u0301]+)', lambda m: m[1] + 'ое-' + one(m[2]), v)
    out = {t: pair(v) for t, v in out.items()}
    # "There wasn't" is said as one word: не́ было. And перед, "in front of", leans on the word after it.
    out = {t: re.sub(r'пе́ред(?= [а-яё])', 'перед', re.sub(r'([Нн])е́? бы́ло(?![А-Яа-яЁё])', lambda m: m[1] + 'е́ было' if 'е́' in m.group() else m.group(), v)) for t, v in out.items()}
    path.write_text(json.dumps(out, ensure_ascii=False, indent=0))
    print(len(out), 'texts')
