"""Pinyin and meanings for the Mandarin course.

Pinyin and the rarer meanings come from CC-CEDICT (https://cc-cedict.org, CC BY-SA 4.0), read from the npm package
cedict-json: npm pack cedict-json, unpack it, and put the path of cedict.json in CEDICT. course/zh/words.txt has our own
meanings for the common words; `word = meaning`, with ` @ pin1 yin1` at the end where the dictionary has several readings.
"""
import json, os, re
from build import ROOT
HAN = re.compile('[〇\u3400-\u9fff]+')
ROW = {}
for e in json.load(open(os.environ.get('CEDICT', '/tmp/ced/x/package/cedict.json'))): ROW.setdefault(e['simplified'], []).append((e['pinyin'], e['english']))
PLACES = '杭州 上海 北京 苏州 深圳 兰州 四川 西湖 加拿大 多伦多 墨尔本 乌镇 龙井 龙井村 拱宸桥 宜宾 曹操 诸葛亮 小王 小李 小刘 老欧'.split()
NUM = dict(zip('〇一二两三四五六七八九', [0, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9]))
MARKS = dict(a='āáǎàa', e='ēéěèe', i='īíǐìi', o='ōóǒòo', u='ūúǔùu', ü='ǖǘǚǜü')

def mark(p):
    """ni3 hao3 -> nǐhǎo, with the ’ that keeps xī’ān from being xiān."""
    out = ''
    for s in p.replace('u:', 'ü').replace('v', 'ü').split():
        m = re.fullmatch(r"([A-Za-zü]+)([1-5])", s)
        if not m: out += s; continue
        s, t = m[1].lower(), int(m[2]) - 1
        if s == 'r': out += 'r'; continue
        k = next((s.index(v) for v in 'ae' if v in s), s.index('ou') if 'ou' in s else max((i for i, c in enumerate(s) if c in MARKS), default=0))
        s = s[:k] + MARKS.get(s[k], s[k] * 5)[t] + s[k + 1:]
        out += ('’' if out and s[0] in 'aeo' + ''.join(MARKS['a'] + MARKS['e'] + MARKS['o']) else '') + s
    return out

def number(w):
    """二十四 -> 24, 一九八六 -> 1986"""
    if w and all(c in NUM for c in w) and len(w) > 1: return ''.join(str(NUM[c]) for c in w)
    if not re.fullmatch('[〇零一二两三四五六七八九十百千万]{2,}', w): return None
    n = part = 0; d = None
    for c in w:
        if c in NUM: d = NUM[c]
        elif c == '零': d = None
        else:
            u = dict(十=10, 百=100, 千=1000, 万=10000)[c]
            if u == 10000: n = (n + part + (d or 0)) * u; part = 0
            else: part += (1 if d is None else d) * u
            d = None
    if d is not None: part += d * (10 if w[-2] == '百' else 1)
    return f'{n + part:,}'

def gloss(w):
    """The first plain meanings the dictionary gives, without its bookkeeping."""
    out = []
    for p, en in sorted(ROW.get(w, []), key=lambda r: r[0][0].isupper()):
        for g in en:
            if re.match(r'(old |erhua |archaic )?variant|surname|see |CL:|abbr|used in|\(bound|also written|Japanese|\(old\)|Taiwan pr|also pr|.*(prostitut|hickey|penis|cheat on|seemingly innocent|porno)', g, re.I): continue
            g = re.sub(r'\s*\([^)]*\)|\s*\[[^\]]*\]|[㐀-鿿]+\|?', '', g).strip()
            if g and g not in out: out.append(g)
    return ', '.join(out[:2])

class Book:
    def __init__(self, base):
        self.en, self.py = {}, {}
        for w, g in base.items():
            g, _, p = g.partition(' @ '); self.en[w] = g
            if p: self.py[w] = p
    def pin(self, w):
        if w in self.py: return self.py[w]
        rows = [p for p, _ in ROW.get(w, [])]
        if rows: return next((p for p in rows if p[0].islower()), rows[0])
        if len(w) == 1: return '?'
        return ' '.join(self.pin(x) for x in self.split(w))
    def known(self, w): return w in self.en or w in ROW
    def split(self, w, whole=False):
        out, i = [], 0
        while i < len(w):
            n = min(5 - (whole and len(w) <= 5), len(w) - i)
            while n > 1 and (not self.known(w[i:i + n]) or n == len(w)): n -= 1
            out.append(w[i:i + n]); i += n
        return out
    def mean(self, w):
        if w in self.en: return [self.en[w]]
        n = number(w)
        if n: return [n]
        if w in ROW and (g := gloss(w)): return [g]
        if len(w) == 1: return None
        if len(w) == 2 and w[0] == w[1]:
            m = self.mean(w[0]); return m and [m[0] + (', a little' if m[0].startswith('to ') else ', very'), w[0]]
        if w[0] == '第' and (n := number(w[1:]) or NUM.get(w[1:]) or w[1:] == '十' and 10): return [f'number {n} in order']
        parts = [(x, self.mean(x)) for x in self.split(w)]
        if all(m for _, m in parts): return [' + '.join(re.split(r'[,;(]', m[0])[0].strip() for _, m in parts), ' + '.join(x for x, _ in parts)]

def explain(words, base):
    b, out, bad = Book(base), {}, []
    for w in words:
        if not HAN.search(w): continue
        m = b.mean(w)
        if m: out[w] = m
        else: bad.append(w)
    pin = {}
    for p in (ROOT / 'course/zh').glob('*.txt'):
        if p.stem in ('words', 'readings'): continue
        for w in HAN.findall(p.read_text()):
            for x in [w] if b.known(w) or number(w) else b.split(w): pin[x] = mark(b.pin(x))
    for w in words:
        if HAN.fullmatch(w): pin[w] = mark(b.pin(w))
    for w, p in pin.items():  # 一 and 不 change their tone before the next syllable, and names get a capital
        t = b.pin(w).split()
        if len(t) == len(w) and (not number(w) or w == '一起' or re.search('一[百千万]', w)):
            for i, c in enumerate(w[:-1]):
                if c == '一' and (not number(w) or w == '一起' or w[i + 1] in '百千万') and (i == 0 or w[i - 1] not in '第十期周') and w[i + 1] not in '月九': t[i] = 'yi2' if t[i + 1][-1] == '4' or w[i + 1] == '个' else 'yi4' if t[i + 1][-1] in '123' else t[i]
                if c == '不' and t[i] == 'bu4' and t[i + 1][-1] == '4': t[i] = 'bu2'
            pin[w] = mark(' '.join(t))
        if re.match('a (sur)?name|Teacher|Uncle|Chen Ayi|Mr Zhou', b.en.get(w, '')) or w in PLACES: pin[w] = pin[w][0].upper() + pin[w][1:]
    for c in {c for w in pin for c in w}: pin.setdefault(c, mark(b.pin(c)))  # for comparing characters that sound alike
    if q := [w for w, p in pin.items() if '?' in p]: print('no pinyin:', ' '.join(q))
    around = {k: mark(p) for k, _, p in (s.partition(' = ') for s in (ROOT / 'course/zh/readings.txt').read_text().splitlines() if s[0] != '%')}  # the same word read differently, by its neighbours
    (ROOT / 'data/zh/pinyin.json').write_text(json.dumps(dict(sorted(pin.items())) | around, ensure_ascii=False, separators=(',', ':')) + '\n')
    for w, m in out.items(): out[w] = [m[0], m[1] if len(m) > 1 else '', pin.get(w, '')]
    return out, bad
