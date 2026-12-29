"""Copies the finished site to dist/ with the recordings joined into packs of about 1.4 MB,
for hosts that limit the number of files (a Claude artifact holds 512). Languages marked `soon` in langs.js are left out.

python3 tools/pack.py"""
import json, pathlib, re, shutil
top = pathlib.Path(__file__).parent.parent; out = top / 'dist'; SIZE = 1_400_000
shutil.rmtree(out, ignore_errors=True); out.mkdir()
code = (top / 'langs.js').read_text()
langs = [l for l, rest in re.findall(r"^  (\w\w): \{\n(.*)", code, re.M) if 'soon: true' not in rest]
index = {}
for l in langs:
    shutil.copytree(top / 'data' / l, out / 'data' / l); (out / 'audio' / l).mkdir(parents=True)
    files = {p.stem: p.read_bytes() for p in sorted((top / 'audio' / l).glob('*.mp3'))}
    order = [k for k in files if re.match(r'[abc][12]-', k)]; order += [k for k in files if k not in order]
    index[l] = {}; pack = b''; n = 1
    def close():
        global pack, n
        if pack: (out / 'audio' / l / f'pack-{n:02}.mp3').write_bytes(pack); n += 1; pack = b''
    for k in order:
        if pack and len(pack) + len(files[k]) > SIZE: close()
        index[l][k] = [f'pack-{n:02}', len(pack), len(files[k])]; pack += files[k]
    close(); print(l, len(files), 'recordings in', n - 1, 'packs')
for f in top.glob('*'):
    if f.suffix in ('.js', '.css', '.woff2'): shutil.copy(f, out)
(out / 'packs.js').write_text('window.PACKS = ' + json.dumps(index, separators=(',', ':')) + ';\n')
(out / 'index.html').write_text((top / 'index.html').read_text().replace('<script src="langs.js">', '<script src="packs.js"></script>\n<script src="langs.js">'))
print(sum(1 for f in out.rglob('*') if f.is_file()), 'files')
