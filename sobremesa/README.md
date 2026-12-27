# Sobremesa

A Spanish course built around conversations. Sixty lessons and six checkpoints (A1 to C2) follow one story: Alex rents a room above a small restaurant in Mexico City.

Every lesson runs the same way: a voiced scene, two questions about it, five phrases, short drills, then a role play where each reply gets a reason. Finished phrases return in Leftovers after 1, 3, 7, 16 and 35 days. A checkpoint needs 75%.

## Files

- `course/es/*.txt` is the course. Edit these. The format is described at the top of `tools/build.py`.
- `tools/build.py es` checks the lessons and writes `data/es/*.json`, which the site loads.
- `tools/record.py es 0 1` records the voices with Supertonic 3 and transcribes each clip to check it. It skips lessons that already have audio, so delete `audio/es/<lesson>.*` after changing any Spanish line, then record and build again.
- `index.html`, `app.css`, `app.js` and `art.js` are the site. There is no bundler.

## Another language

Add `course/<code>/a1.txt` and so on, record, build, and set `LANG`, `LOCALE` and `LANG_NAME` at the top of `app.js`.

## Where it runs

Any static host works. Opened as a Claude artifact it also offers open conversation with Claude, feedback on typed answers, dictation, and progress that follows the signed-in viewer.
