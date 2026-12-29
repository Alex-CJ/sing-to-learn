"""The voices behind record.py and pairs.py: say(text, voice, speed, seed) gives a 44.1 kHz recording.

Voices have the same names in every language: F1 older woman, F2 girl, F3 F4 women, F5 narrator, M1 young man, M2 older man, M3 M4 M5 men.

es ru fr ar   Supertonic 3 (pip install supertonic)
pt            logus2k/kokoro_tts_eu_pt, European Portuguese (pip install tts_eu_pt). It comes with one speaker; the other
              timbres are borrowed from the Mandarin model, the accent stays that of the Portuguese one.
zh            hexgrad/Kokoro-82M-v1.1-zh (pip install kokoro 'misaki[zh]' soxr), reading the pinyin the site shows.
"""
import glob, json, os, re, sys, types
import numpy as np
from build import ROOT

PT = dict(F1='zf_003', F2='zf_074', F3='zf_088', F4='zf_042', F5='', M1='zm_053', M2='zm_031', M3='zm_025', M4='zm_010', M5='zm_064')
ZH = dict(F1='zf_099', F2='zf_092', F3='zf_047', F4='zf_018', F5='zf_001', M1='zm_045', M2='zm_029', M3='zm_013', M4='zm_010', M5='zm_015')
ENGLISH = {'scarf': 'skˈɑɹf', 'lonely': 'lˈOnli', 'T': 'tˈi', 'A': 'ˈA', 'B': 'bˈi'}
PACES = [1, .93, 1.06, .87]  # these voices say a line the same way every time, so another take means another speed

def pack(name): return glob.glob(os.path.expanduser(f'~/.cache/huggingface/hub/models--hexgrad--Kokoro-82M-v1.1-zh/snapshots/*/voices/{name}.pt'))[0]
def kokoro():
    import torch, soxr
    from loguru import logger
    logger.remove(); torch.set_num_threads(1)
    return torch, lambda w: soxr.resample(np.asarray(w, np.float32), 24000, 44100)

def quick(m):
    """Half precision for the slow part, nearly twice as fast on processors with AMX and the same to the ear.
    MALLOC_MMAP_THRESHOLD_=4000000000 MALLOC_TRIM_THRESHOLD_=8000000000 OMP_NUM_THREADS=1 in the environment also help."""
    import torch
    if not torch.cpu._is_amx_tile_supported(): return m
    g, d = m.decoder.generator, m.decoder; stft, whole = g.stft.inverse, d.forward
    def inverse(a, b, *r, **k):
        with torch.autocast('cpu', enabled=False): return stft(a.float(), b.float(), *r, **k)
    def forward(*a):
        with torch.autocast('cpu', torch.bfloat16): return whole(*a).float()
    g.stft.inverse, d.forward = inverse, forward; return m

def supertonic(lang):
    from supertonic import TTS
    tts = TTS(intra_op_num_threads=1, inter_op_num_threads=1); style = {}
    def say(t, v, speed, seed):
        np.random.seed(seed); st = style.setdefault(v, tts.get_voice_style(v))
        return np.squeeze(tts.synthesize(t, voice_style=st, lang=lang, total_steps=10, speed=speed)[0]).astype(np.float32)
    return say

def portuguese():
    torch, up = kokoro()
    from tts_eu_pt import TTS, g2p
    g2p._drop_tens_units_e = lambda t: t  # it would say “vinte oito”; people say “vinte e oito”
    for w in ('for', 'metal', 'media', 'internet'): g2p._loanwords().pop(w, None)  # Portuguese words it takes for English ones
    read = g2p.phonemize; g2p.phonemize = lambda t: re.sub('bɛllɨˈvillɨ', 'bɛlˈvil', re.sub('ĩˈtɛɾnɨt', 'ĩtɛɾˈnɛt', re.sub('ɐˈlɐ[ʃʒz]', 'ˈalɛks', read(t))))  # it reads Alex as a Portuguese word
    tts = TTS(device='cpu'); quick(tts.km); own = tts.pack
    packs = {v: torch.load(pack(p), weights_only=True) if p else own for v, p in PT.items()}
    def say(t, v, speed, seed):
        tts.pack = packs[v]; return up(tts.say(t, speed * PACES[seed % 4]))
    return say

def syllables(word, py):
    """一会儿, yíhuìr -> [yí, huì, er], or None if the pinyin doesn't fit the characters."""
    from pypinyin import pinyin, Style
    from pypinyin.contrib.tone_convert import to_normal
    py = py.lower().replace('’', '')
    def fit(i, rest):
        if i == len(word): return [] if not rest else None
        if word[i] == '儿' and rest == 'r': return ['ér'] if i == len(word) - 1 else None
        for s in sorted({to_normal(x) for x in pinyin(word[i], style=Style.TONE, heteronym=True)[0]}, key=len, reverse=True):
            if to_normal(rest[:len(s)]) == s and (more := fit(i + 1, rest[len(s):])) is not None: return [rest[:len(s)], *more]
    return fit(0, py)

def chinese_g2p():
    from misaki import zh, zh_frontend as f
    import jieba.posseg as psg
    from pypinyin import load_phrases_dict, load_single_dict
    g = zh.ZHG2P(version='1.1', en_callable=lambda w: ENGLISH[w])
    many, one, odd = {}, {}, []
    special, spare = {}, iter(range(0x3400, 0x3500))  # readings that depend on the neighbours are lent to rare characters
    for w, p in json.loads((ROOT / 'data/zh/pinyin.json').read_text()).items():
        if '[' in w:
            s = syllables(re.search(r'\[(.+)\]', w)[1], p); assert s, (w, p); special[w] = ''.join(chr(next(spare)) for _ in s)
            one |= {ord(c): x for c, x in zip(special[w], s)}; continue
        s = syllables(w, p)
        if s is None: odd.append((w, p))
        elif len(w) == 1: one[ord(w)] = s[0]
        else: many[w] = [[x] for x in s]
    load_single_dict(one); load_phrases_dict(many)
    def cut(text):  # the course already has a space between words
        ws = re.findall(r'[〇\u3400-\u9fff]+|[^\s〇\u3400-\u9fff]', text); han = lambda i: 0 <= i < len(ws) and re.match('[〇\u3400-\u9fff]', ws[i]) and ws[i]
        ws = [special.get(f'[{x}] {han(i + 1)}') or special.get(f"{han(i - 1) or (i and '^')} [{x}]") or x for i, x in enumerate(ws)]
        return [(x, 'x' if not re.match('[〇\u3400-\u9fff]', x) else 'v' if x[0] < '\u4e00' else psg.lcut(x)[0].flag) for x in ws]
    f.psg = types.SimpleNamespace(lcut=cut)
    return g, odd

def chinese():
    torch, up = kokoro()
    from kokoro import KModel
    m = quick(KModel(repo_id='hexgrad/Kokoro-82M-v1.1-zh').eval()); g, _ = chinese_g2p(); packs = {v: torch.load(pack(p), weights_only=True) for v, p in ZH.items()}
    def say(t, v, speed, seed):
        out = []
        for s in re.findall(r'.{1,70}?(?:[。！？…]+["”]?|$)|.{70}', t):  # long texts lose their way
            if not re.search(r'\w', s): continue
            p = g(s)[0]; assert '❓' not in p and set(p) <= set(m.vocab), (s, p, set(p) - set(m.vocab))
            with torch.no_grad(): out.append(m(p, packs[v][len(p) - 1], speed * PACES[seed % 4]).numpy())
        return up(np.concatenate(out))
    return say

def load(lang): return portuguese() if lang == 'pt' else chinese() if lang == 'zh' else supertonic(lang)
