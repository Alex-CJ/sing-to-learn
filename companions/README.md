# Companion sites

Four small sites for Spanish and Russian. Each one trains something the [Sobremesa](../sobremesa/) conversation course doesn't.

| Folder | Site | What you do |
| --- | --- | --- |
| `alibi` | Alibi | Listen to suspects, pin down their stories and accuse the one who lied. 8 cases per language, A1 to C1. |
| `terminus` | Terminus | Flip words through their endings on a split-flap board, then ride 12 lines of practice sentences per language. |
| `moving` | Moving In | Furnish a drawn house by following spoken instructions, then say where everything is. 4 rooms, A1 to B1. |
| `lamplight` | Lamplight | Read or listen to 10 illustrated stories, look up any phrase, then tell the story back. A1 to C1. |

They are plain HTML, CSS and JavaScript, with no build tools in the browser. Serve this folder with any web server to try them.

## Changing the content

1. Edit `<site>/course/es.txt` or `ru.txt`. The format is explained at the top of each file or in that site's `build.py`.
2. Run `python3 <site>/build.py`. It checks the text, adds Russian stress marks and writes `data/`.
3. Run `HF_HUB_DISABLE_XET=1 python3 tools/voice.py <site> 4` to record the lines that changed. Each clip is checked by transcribing it.
4. Run `build.py` again, so the data points at the new recordings.

Python packages: `supertonic faster-whisper numpy ruaccent transformers`, and for Terminus also `verbecc pymorphy3`. `ffmpeg` is needed too.

## Shared files

- `tools/kit.js`: saved progress, audio and the links between the sites. Edit it here; each `build.py` copies it.
- `tools/voice.py`: records with Supertonic 3. Spanish is respelled to sound Mexican.
- `tools/stress.py` and `stress-fixes.txt`: Russian stress. Put corrections in the fixes file and delete that site's `course/stress.json`.

Progress is kept in the browser. When a site runs as a Claude artifact it is also saved to the viewer's own private store. Two features need the artifact version, because they ask Claude: questioning the culprit in Alibi, and feedback on your retelling in Lamplight.
