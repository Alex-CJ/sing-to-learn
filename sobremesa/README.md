# Sobremesa

Spanish, Russian, French, Arabic, Portuguese and Mandarin courses built around conversations. Each has seventy-two lessons and six checkpoints (A1 to C2) that follow one story: Alex rents a room above a small restaurant in Mexico City, in a shared flat in St Petersburg, above a bookshop in Lyon, on a roof in Amman, above a tile workshop in Lisbon, or above a teahouse in Hangzhou. The Arabic is Modern Standard Arabic, the Portuguese European, the Mandarin standard, in simplified characters. `soon: true` in `langs.js` keeps an unfinished language out of the menu; `#xx` still opens it. No native speaker has checked French, Arabic, Portuguese or Mandarin yet.

Every lesson runs the same way: a voiced scene, two questions about it, five phrases, short drills, then a role play where each reply gets a reason. From the second lesson on it opens with three questions from older lessons, and a near miss gets a clue and a second try before the answer. Finished phrases return in Leftovers on a timetable of their own: `grade()` in `app.js` is FSRS-6 with its default weights, from [open-spaced-repetition](https://github.com/open-spaced-repetition) (MIT). A checkpoint needs 75%. Any word in a line can be tapped for its meaning and kept for later. Beside the lessons there are 390 words in 26 themes, endings to practise with a table for each topic, twelve texts to read and answer, a phrasebook whose search also gives word meanings, a grammar book, branching conversations, quick replies against a clock, number practice by ear, sound pairs in up to six voices, role plays in three rounds that get faster, a radio that plays the scenes back to back with pauses to repeat, a level finder and, for Russian, an alphabet primer.

## Files

- `course/<language>/*.txt` is the course. Edit these. The format is described at the top of `tools/build.py`. `role-en.txt` holds the English for the learner's own role-play lines, in order.
- `course/<language>/detours.txt` holds the branching conversations: places, replies and endings. The build stops if a reply leads nowhere.
- `course/<language>/numbers.txt` holds the prices, times and phone numbers.
- `course/<language>/pairs.txt` holds the sound pairs. `tools/pairs.py ru 0 1` records them and keeps only the voices that make the difference clear, `tools/pairs.py ru join` puts them together.
- `course/<language>/sets.txt` holds the words by theme, `endings.txt` the tables and gap sentences, `letters.txt` the texts to read. `tools/extra.py` describes the formats and `tools/build.py` turns them into `data/<language>/sets.json`, `endings.json` and `letters.json`.
- `talk.txt` (questions about the learner's own life), `rescue.txt` (lines for when you're stuck) and `around.txt` (words to describe) belong to Talk. `stories.txt`, `cases.txt` and `rooms.txt` belong to Listen, with their pictures in `art-stories.js`, `art-cases.js` and `art-rooms.js`, loaded only when opened. `forms.json` holds the tables for looking up a form. `tools/extra.py` describes these formats too.
- `course/<language>/words.txt` holds the meanings shown when a word is tapped: `word = meaning` for the dictionary form, `*form = meaning [base]` to say something about one form. `tools/words.py ru` works out the other forms (pymorphy3 for Russian, verbecc for Spanish, French and Portuguese, `tools/arabic.py` with qutrub for Arabic, `tools/chinese.py` with CC-CEDICT for Mandarin) and lists every word it can't explain. Run it after `build.py`.
- `how.js` is the page about the teaching methods, with a link to every study. Change a method and its entry together.
- `tools/build.py ru` checks the lessons and writes `data/ru/*.json`, which the site loads.
- `tools/stress.py ru` marks the stress on every Russian word (`course/ru/stress.json`). It keeps lines it has already done. To correct one, put the accent in the course text by hand, or add the word to `stress-fixes.txt` and run it with `--all`.
- `tools/record.py ru 0 1` records the voices and transcribes the clips to check them. `tools/voices.py` says which voices each language uses: Supertonic 3, or for Portuguese and Mandarin two Kokoro models (Apache 2.0). It only records lines that are new or changed.
- `langs.js` is everything that differs between languages: names, prompts, keyboards, pronunciation. `art.js` and `art-ru.js` are the pictures and tablecloths. `app.js`, `app.css` and `index.html` are the site. There is no bundler.

After editing Russian lines run `stress.py`, `record.py`, `shrink.py ru`, then `build.py` and `words.py`. For the other languages, skip `stress.py`. `shrink.py` makes new recordings small enough that all six languages fit in one artifact; it leaves recordings it has already done alone.

## Arabic and Mandarin

Arabic is written with all its short vowels, but with none before ا. Mandarin is written with a space between words, so that a word can be tapped; the font "Nospace" in `app.css`, made by `tools/nospace.py`, keeps the spaces out of sight. `data/zh/pinyin.json` holds the pinyin of every word, and the Mandarin voice reads from it too, so a wrong reading is fixed in one place: `course/zh/words.txt` for a word, `course/zh/readings.txt` for a word that sounds different next to certain others (一 只 is zhī, 只 有 is zhǐ). Pinyin and the rarer Mandarin meanings come from [CC-CEDICT](https://cc-cedict.org), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and so `data/zh/pinyin.json` and `data/zh/words.json` carry that licence too.

## Packing it as an artifact

An artifact holds at most 512 files and 256 MiB. `python3 tools/pack.py` writes `dist/`, with the recordings of each finished language joined into packs and `packs.js` to find them. Publish from there.

## Another language

Add `course/<code>/a1.txt` and so on plus `role-en.txt`, record, build, then add an entry to `LANGS` in `langs.js` and its plates, people and tablecloths next to `art-ru.js`.

## Where it runs

Any static host works. Opened as a Claude artifact it also offers open conversation with Claude, explanations of single lines, feedback on typed answers, dictation, and progress that follows the signed-in viewer. Each language keeps its own progress.
