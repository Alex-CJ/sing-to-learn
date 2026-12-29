"""Makes older recordings smaller: 40 kbit/s became 32 when six languages had to fit into one artifact (256 MiB).

  pip install av
  python3 tools/shrink.py es ru        # clip by clip; files that are already small are left alone
"""
import io, json, sys
import av
from build import ROOT

def smaller(mp3):
    out = io.BytesIO()
    with av.open(io.BytesIO(mp3), format='mp3') as a, av.open(out, 'w', format='mp3', options={'write_xing': '0', 'id3v2_version': '0'}) as b:
        s = b.add_stream('libmp3lame', rate=24000); s.bit_rate = 32000; s.layout = 'mono'
        fifo = av.AudioFifo(); to = av.AudioResampler(format=s.codec_context.format, layout='mono', rate=24000)
        for f in a.decode(audio=0):
            for g in to.resample(f): g.pts = None; fifo.write(g)
        while f := fifo.read(576, partial=True): f.pts = None; b.mux(s.encode(f))
        b.mux(s.encode(None))
    return out.getvalue()

for lang in sys.argv[1:]:
    was = now = 0
    for js in sorted((ROOT / 'audio' / lang).glob('*.json')):
        p = js.with_suffix('.mp3'); old = p.read_bytes(); idx = json.loads(js.read_text()); blob = b''; was += len(old)
        if av.open(io.BytesIO(old), format='mp3').streams[0].bit_rate <= 32000: now += len(old); continue
        for x in idx: mp3 = smaller(old[x[0]:x[0] + x[1]]); x[0] = len(blob); x[1] = len(mp3); blob += mp3
        p.write_bytes(blob); js.write_text(json.dumps(idx, ensure_ascii=False)); now += len(blob)
    print(lang, f'{was / 1e6:.0f} MB -> {now / 1e6:.0f} MB', flush=True)
