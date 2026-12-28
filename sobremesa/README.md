# Sobremesa

Spanish and Russian courses built around conversations. Each has sixty lessons and six checkpoints (A1 to C2) that follow one story. In Spanish, Alex rents a room above a small restaurant in Mexico City. In Russian, Alex rents a room in a shared flat in St Petersburg.

Every lesson runs the same way: a voiced scene, two questions about it, five phrases, short drills, then a role play where each reply gets a reason. Finished phrases return in Leftovers after 1, 3, 7, 16 and 35 days. A checkpoint needs 75%. Beside the lessons there is a phrasebook, a grammar book, branching conversations, quick replies against a clock, number practice by ear, a radio that plays the scenes back to back, a level finder and, for Russian, an alphabet primer.

## Files

- `course/<language>/*.txt` is the course. Edit these. The format is described at the top of `tools/build.py`. `role-en.txt` holds the English for the learner's own role-play lines, in order.
- `course/<language>/detours.txt` holds the branching conversations: places, replies and endings. The build stops if a reply leads nowhere.
- `course/<language>/numbers.txt` holds the prices, times and phone numbers.
- `tools/build.py ru` checks the lessons and writes `data/ru/*.json`, which the site loads.
- `tools/stress.py ru` marks the stress on every Russian word (`course/ru/stress.json`). It keeps lines it has already done. To correct one, put the accent in the course text by hand, or add the word to `stress-fixes.txt` and run it with `--all`.
- `tools/record.py ru 0 1` records the voices with Supertonic 3 and transcribes each clip to check it. It only records lines that are new or changed.
- `langs.js` is everything that differs between languages: names, prompts, keyboards, pronunciation. `art.js` and `art-ru.js` are the pictures and tablecloths. `app.js`, `app.css` and `index.html` are the site. There is no bundler.

After editing Russian lines run `stress.py`, `record.py`, then `build.py`. For Spanish, skip `stress.py`.

## Another language

Add `course/<code>/a1.txt` and so on plus `role-en.txt`, record, build, then add an entry to `LANGS` in `langs.js` and its plates, people and tablecloths next to `art-ru.js`.

## Where it runs

Any static host works. Opened as a Claude artifact it also offers open conversation with Claude, explanations of single lines, feedback on typed answers, dictation, and progress that follows the signed-in viewer. Each language keeps its own progress.
