"""Makes recordings smaller, so that six languages fit into one artifact (256 MiB). Run it after record.py and pairs.py.

  pip install av
  python3 tools/shrink.py es ru        # clip by clip; what is already small is left alone

40 kbit/s becomes 28 on average (Spanish, Russian, French, Arabic). Clips at 32 only lose the silence at their end, by
dropping whole MP3 frames, which costs no quality.
"""
import io, json, sys
import av, numpy as np
from build import ROOT

FRAME, SAMPLES = 96, 576  # bytes and samples per frame at 32 kbit/s, 24 kHz
def sound(mp3):
    with av.open(io.BytesIO(mp3), format='mp3') as a: w = np.concatenate([f.to_ndarray().reshape(-1) for f in a.decode(audio=0)]).astype(np.float32)
    return w, np.where(abs(w) > .012 * abs(w).max())[0][-1] + 1200  # and where it ends, plus 50 ms

def smaller(mp3):
    w, end = sound(mp3); w, out = w[:end], io.BytesIO()
    with av.open(out, 'w', format='mp3', options={'write_xing': '1', 'id3v2_version': '0'}) as b:  # the Xing frame holds the length
        s = b.add_stream('libmp3lame', rate=24000, options={'abr': '1'}); s.bit_rate = 28000; s.layout = 'mono'; s.codec_context.format = 'fltp'
        for i in range(0, len(w), SAMPLES):
            f = av.AudioFrame.from_ndarray(w[None, i:i + SAMPLES].copy(), format='fltp', layout='mono'); f.rate = 24000; f.pts = i; b.mux(s.encode(f))
        b.mux(s.encode(None))
    return out.getvalue()

def trimmed(mp3):
    w, end = sound(mp3); return mp3[:FRAME * int(np.ceil((end + len(mp3) // FRAME * SAMPLES - len(w)) / SAMPLES))]

if __name__ == '__main__':
    for lang in sys.argv[1:]:
        was = now = 0
        for js in sorted((ROOT / 'audio' / lang).glob('*.json')):
            p = js.with_suffix('.mp3'); old = p.read_bytes(); idx = json.loads(js.read_text()); blob = b''; was += len(old)
            for x in idx:
                mp3 = old[x[0]:x[0] + x[1]]; rate = mp3[2] >> 4  # 4 is 32 kbit/s, 5 is 40
                if b'Xing' not in mp3[:64]: mp3 = trimmed(mp3) if rate == 4 else smaller(mp3)
                x[0] = len(blob); x[1] = len(mp3); blob += mp3
            p.write_bytes(blob); js.write_text(json.dumps(idx, ensure_ascii=False)); now += len(blob)
        print(lang, f'{was / 1e6:.0f} MB -> {now / 1e6:.0f} MB', flush=True)
