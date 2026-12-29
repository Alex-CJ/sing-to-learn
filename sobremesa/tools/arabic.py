"""Arabic word forms, for words.py: which dictionary word a vowelled form belongs to, and what its ending does.

  pip install qalsadi        # brings libqutrub, which conjugates the verbs

`table` conjugates a verb, `explain` takes a form apart: little words joined on in front, pronouns joined on behind, case endings.
Every spelling is compared without the vowel marks the course leaves out (a before ا, i before a long ي, u before a long و).
"""
import re, warnings
warnings.filterwarnings('ignore')
A, U, I, SH, SK = '\u064e', '\u064f', '\u0650', '\u0651', '\u0652'
MARKS = '\u064b-\u0652'

# The vowel in the middle of the present tense, for verbs of three letters: u (يَكْتُبُ), i (يَجْلِسُ), a (يَفْهَمُ)
MID = {w: v for v, ws in {
    U: 'جازَ صَمَتَ أَخَذَ أَكَلَ أَمَرَ بَدا بَرَدَ بَلَغَ تَرَكَ جَرُؤَ حَدَثَ حَصَلَ حَكَمَ حَلَّ حَلَمَ حَلا خانَ خَرَجَ خَطَرَ خَلَصَ خَطَّ دامَ دَخَلَ دَرَسَ دَعا دَقَّ ذاقَ ذَكَرَ رَجا رَدَّ رَسَمَ رَفَضَ رَقَصَ رَكَضَ زارَ زَعَمَ سَرَّ سَقَطَ سَكَتَ سَكَنَ شَعَرَ شَكَّ شَكَرَ صَبَّ صَرَخَ صَعُبَ صَغُرَ ضَبَطَ طَبَخَ طَرَدَ طَرَقَ طَلَبَ ظَنَّ عادَ عَدَّ فاتَ فازَ قادَ قالَ قامَ كانَ كَتَبَ كَتَمَ لامَ لَفَّ ماتَ مَرَّ نَدَرَ نَظَرَ نَقَصَ نَقَلَ نَما هَمَّ حَسَبَ فَضَلَ بَذَلَ بَثَّ',
    I: 'حَجَزَ وَلَدَ أَتى باعَ بَكى بَنى جاءَ جَدَّ جَلَسَ حانَ حَبَسَ حَكى حَمَلَ حَنَّ خَبَزَ دَرى رَمى رَنَّ سارَ سَرَقَ شَوى صاحَ صارَ ضاعَ طارَ عاشَ عَرَضَ عَرَفَ عَزَفَ عَصَرَ عَطَسَ عَنى غابَ غَسَلَ غَفَرَ فَقَدَ قاسَ قَصَدَ قَلى كَذَبَ كَسَبَ كَسَرَ كَفى لَمَسَ مَشى مَلَكَ نَزَلَ هَدَمَ وَجَبَ وَجَدَ وَرَدَ وَزَنَ وَصَفَ وَصَلَ وَعَدَ وَقَفَ وَثِقَ حَرَصَ طَلى',
    A: 'رَحَلَ آلَمَ بَحَثَ بَدَأَ بَقِيَ جَرَحَ جَعَلَ جَمَعَ جَهِلَ حَزِنَ خافَ خَجِلَ خَسِرَ خَشِيَ خَفِيَ دَفَعَ ذَهَبَ رَأى رَحِمَ رَفَعَ زالَ سَأَلَ سَبَحَ سَخِرَ سَعِدَ سَمَحَ سَمِعَ سَهِرَ شاءَ شَرِبَ شَرَحَ شَبِعَ صَعِدَ صَنَعَ ضَحِكَ ضَغَطَ طَرَحَ طَغى عَمِلَ غَضِبَ فَتَحَ فَرِحَ فَشِلَ فَضَحَ فَعَلَ فَهِمَ قَبِلَ قَرَأَ قَطَعَ قَلِقَ كادَ لَبِسَ لَعِبَ مَزَحَ مَلَّ مَلَأَ مَنَعَ نامَ نَجَحَ نَدِمَ نَسِيَ نَفَعَ نَهَقَ وَدَّ وَسِعَ وَضَعَ وَقَعَ هَرَعَ'}.items() for w in ws.split()} | {'هَرَبَ': U}
MID |= {w: U for w in ('خَطَرَ',)}

def order(t):
    return re.sub(f'([{MARKS}]+)', lambda m: ''.join(sorted(m[1], key=lambda c: (c != SH, c))), t)
def thin(t):
    """One spelling for the course's habits and for a fully marked text."""
    t = order(t.replace('\u0670', '').replace('\u0671', 'ا'))
    t = re.sub(f'([\u0621-\u064a][{MARKS}]*)اً', '\\1\u064bا', t)
    t = re.sub(f'{A}(?=[اى])', '', t); t = re.sub(f'{I}(?=ي(?![{MARKS}]))', '', t); t = re.sub(f'{U}(?=و(?![{MARKS}]))', '', t)
    t = re.sub(f'اا', 'آ', t); t = re.sub(f'(?<![\u0621-\u064a{MARKS}])ا{A}?ل{SK}?(?=[\u0621-\u064a])', 'ال', t)
    return t
last = lambda t: re.sub('[\u064b-\u0650\u0652]+$', '', re.sub('\u064bا$', '', t))

TENSE = {'الماضي المعلوم': 'past', 'المضارع المعلوم': 'present', 'المضارع المجزوم': 'after لَمْ or لا', 'المضارع المنصوب': 'after أَنْ, لَنْ', 'الأمر': 'command', 'الماضي المجهول': 'passive, past', 'المضارع المجهول': 'passive, present', 'المضارع المجهول المجزوم': 'passive, after لَمْ', 'المضارع المجهول المنصوب': 'passive, after أَنْ'}
WHO = {'أنا': 'I', 'نحن': 'we', 'أنت': 'you (a man)', 'أنتِ': 'you (a woman)', 'أنتما': 'you two', 'أنتما مؤ': 'you two', 'أنتم': 'you (several)', 'أنتن': 'you (several women)', 'هو': 'he, it', 'هي': 'she, it', 'هما': 'the two of them', 'هما مؤ': 'the two of them', 'هم': 'they', 'هن': 'they (women)'}
def table(verb):
    """{tense: {who: form}} for a verb of the course."""
    from libqutrub import classverb, ar_verb
    v = re.sub(f'(?<!^)(?<!{A})(ا|ى)', A + '\\1', verb)
    mid = {U: 'ضمة', I: 'كسرة', A: 'فتحة'}[MID.get(verb, A)]
    c = classverb.VerbClass(v, True, ar_verb.get_future_type_by_name(mid)); c.set_display('HTML'); h = c.conjugate_all_tenses()
    if not isinstance(h, str): h = str(h)
    out = {}
    for t in re.findall(r'<table.*?</table>', h, re.S):
        head = [x.strip() for x in re.findall(r'<th>(.*?)</th>', t.split('</tr>')[0], re.S)][1:]
        for row in t.split('</tr>')[1:]:
            w = re.search(r'<th>(.*?)</th>', row)
            if not w: continue
            for k, f in zip(head, re.findall(r'<td>(.*?)</td>', row)):
                f = f.replace('&nbsp', '').strip()
                if k in TENSE and f: out.setdefault(TENSE[k], {})[w[1]] = f
    # what the conjugator gets wrong or leaves out
    if verb == 'رَأى': out.pop('command', None)
    if verb in ('نامَ', 'خافَ'): out['command']['أنت'] = verb[0] + A + verb[2] + SK   # نَمْ, خَفْ
    return out

PRON = {'ني': 'me', 'ي': 'my, me', 'نا': 'our, us', 'كَ': 'your, you (a man)', 'كِ': 'your, you (a woman)', 'ك': 'your, you', 'كُمْ': 'your, you (several)', 'كُم': 'your, you (several)', 'كُمُ': 'your, you (several)', 'كُما': 'of the two of you', 'هُ': 'his, him, it', 'هِ': 'his, him, it', 'ه': 'his, him, it', 'ها': 'her, it', 'هُمْ': 'their, them', 'هِمْ': 'their, them', 'هُم': 'their, them', 'هُمُ': 'their, them', 'هُما': 'of the two of them', 'يَ': 'my, me'}
MINE = {k: v.split(',')[0] for k, v in PRON.items()}
FRONT = [('وَ', 'and'), ('فَ', 'so'), ('أَ', 'a question')]
MIDDLE = [('سَ', 'will'), ('بِ', 'with, in'), ('لِ', 'for, to'), ('كَ', 'like'), ('لَ', 'certainly'), ('لْ', 'let’s, let')]
def fronts(w):
    """The word itself, then with one or two little words taken off."""
    yield w, []
    if w.startswith('لَلْ'): yield 'ال' + w[4:], [('لَ', 'what a…')]
    for a, en in FRONT:
        if w.startswith(a) and len(w) > 3: yield w[2:], [(a, en)]
    for f, en in [('', '')] + FRONT:
        if f and not w.startswith(f): continue
        r = w[len(f):]
        for a, e in MIDDLE:
            if r.startswith(a) and len(r) > 4: yield r[2:], ([(f, en)] if f else []) + [(a, e)]
            if a == 'لِ' and r.startswith('لِل'): yield 'ال' + r[3:].lstrip(SK), ([(f, en)] if f else []) + [(a, e)]
def index(verbs):
    """{thin form: [(verb, tense, [who])]}, likeliest first."""
    V = {}
    for v in verbs:
        for tense, d in table(v).items():
            for who, f in d.items():
                k = V.setdefault(thin(f), []); hit = next((x for x in k if x[:2] == (v, tense)), None)
                if hit: hit[2].append(WHO[who]) if WHO[who] not in hit[2] else None
                else: k.append((v, tense, [WHO[who]]))
    return V
def note(tense, who): return 'command' + (', to a woman' if who == ['you (a woman)'] else ', to several people' if who == ['you (several)'] else '') if tense == 'command' else f'{" or ".join(who[:2])}, {tense}'

def verb(w, V):
    """(verb, note) for a form, with or without a pronoun behind it."""
    t = thin(w)
    if t[:1] == 'ا' and t[1:2] not in (A, U, I) and t[:2] != 'ال': tries = ['ا' + I + t[1:], 'ا' + U + t[1:]]
    else: tries = [t]
    tries += [re.sub(f'({I}|{U})$', SK, t) for t in tries] + [re.sub('تُمُ$', 'تُمْ', t) for t in tries] + [re.sub('وُا$', 'وْا', t) for t in tries]   # the helping vowel before “the”
    for t in tries:
        if t in V: v, ten, who = V[t][0]; return v, note(ten, who)
        hits = [k for k in V.get('~' + last(t), [])]
        if t == last(t) and hits:
            v, ten, who = hits[0]; both = ten == 'past' and any(h[0] == v and h[1] == 'command' for h in hits)
            return v, note(ten, who) + (', or a command' if both else '')
        for p, en in PRON.items():
            if p in ('ي', 'يَ') or not t.endswith(p): continue
            s = t[:-len(p)]
            for q in (s, re.sub('ا$', 'ى', s), s + 'ا' if s.endswith('و') or s.endswith('وْ') else s, re.sub('تُمو$', 'تُمْ', s), re.sub('ؤُ$', 'أُ', s), re.sub('ئِ$', 'أِ', s), re.sub('َآ$', 'أى', s), re.sub('آ$', 'أى', s)):
                if q in V: v, ten, who = V[q][0]; return v, f'{note(ten, who)}, with {re.split(", ", en)[-1] if "you (" not in en else "you"}'

def noun(w, B):
    """(word, note) for a noun, adjective or little word."""
    t = thin(w); the = False
    forms = [(t, '')]
    if t.startswith('ال') and len(t) > 4 and t not in B:
        r = re.sub(f'^([\u0621-\u064a]){SH}', r'\1', t[2:]); forms = [(r, 'the'), ('ا' + I + r[1:] if r.startswith('ا') else r, 'the')]
    elif t.startswith('ا') and t[1:2] not in (A, U, I): forms.append(('ا' + I + t[1:], ''))
    forms += [(re.sub(f'^([\u0621-\u064a]){SH}', r'\1', f), n) for f, n in forms]
    def plain(s):
        for q in (s, last(s)):
            if q in B: return B[q], ''
        s = last(s)
        for a, b, n in ENDS:
            q = thin(re.sub(a, b, s))
            if q != s and q in B: return B[q], n
    for f, n in forms:
        h = plain(f)
        if h: return h[0], ', '.join(x for x in ('with “the”' if n else '', h[1]) if x)
    for f, n in forms:
        for p in sorted(PRON, key=len, reverse=True):
            if not f.endswith(p) or len(f) - len(p) < 2: continue
            s = f[:-len(p)]
            for q in (s, re.sub(f'ت[{A}{U}{I}]?$', 'ة', s), re.sub('[ؤئ][ُِ]?$', 'ء', s), re.sub('[ؤئ][ُِ]?$', 'أ', s), re.sub('ا$', 'ى', s), re.sub('[يو]$', '', s), re.sub(f'^([\u0621-\u064a]){SH}', r'\1', s)):
                h = plain(q)
                if h: return h[0], f'{h[1] + ", " if h[1] else ""}with “{MINE[p]}”'
ENDS = [(f'{I}ي{A}ة$', 'ي', 'with a feminine word'), (f'ي{SH}ين$', f'ي{SH}', 'several'), ('ة$', '', 'with a feminine word'), (f'{A}ة$', '', 'with a feminine word'), ('ات$', 'ة', 'several'), (f'ات$', '', 'several'), ('ون[َ]?$', '', 'several'), ('ين[َ]?$', '', 'several'), (f'ي{SK}ن[ِ]?$', '', 'two'), (f'{A}ي{SK}ن[ِ]?$', '', 'two'), ('ان[ِ]?$', '', 'two'), (f'ت{A}ي{SK}ن[ِ]?$', 'ة', 'two'), ('تان[ِ]?$', 'ة', 'two'), (f'ي{SH}$', 'يّ', ''), (f'ي{SH}ة$', f'ي{SH}', 'with a feminine word'), (f'ي{SH}{A}ة$', f'ي{SH}', 'with a feminine word'), (f'{A}ات$', 'ة', 'several'), (f'ي{A}ة$', 'ي', 'with a feminine word')]

def explain(words, base):
    vs = [w for w in base if base[w].startswith('to ') or w in ('تَفَضَّلَ',)]; vs = [w for w in vs if re.search(f'({A}|ى|ا)$', order(w)) and ' ' not in w]
    V = index(vs)
    for k in list(V):
        V.setdefault('~' + last(k), []).extend(V[k])
    B = {}
    for w in base:
        if w in vs: continue
        B.setdefault(thin(w), w)
    for w in list(B.values()): B.setdefault(last(thin(w)), w)
    out, bad = {}, []
    for w in words:
        hit = None
        if w in base: out[w] = [base[w]]; continue
        for i, (r, off) in enumerate(fronts(w)):
            kinds = {a for a, _ in off}
            h = None if 'سَ' in kinds else noun(r, B)
            v = None if kinds & {'بِ', 'كَ'} else verb(r, V)
            if off and off[0][0] == 'أَ' and not v and not (h and len(base[h[0]]) and h[0] in ('لَيْسَ', 'لا', 'لَمْ', 'أَنْتَ', 'أَنْتِ', 'هٰذا', 'هٰذِهِ')): continue
            if v and h and h[1] and not v[1].startswith('he, it, past'): h = None   # a plain verb form beats a noun with an ending
            h = h or v
            if h: hit = (h, off); break
        if not hit: bad.append(w); continue
        (b, n), off = hit; front = ' and '.join(f'“{a}” ({e})' for a, e in off)
        n = n if not front else f'{front}{", " if n else " "}{n}'.strip() if n else f'with {front}'
        out[w] = [base[b], b if thin(b) != thin(w) else '', n]
    return out, bad
