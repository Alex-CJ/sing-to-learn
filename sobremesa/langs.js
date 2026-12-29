'use strict';
/* Everything that differs between the courses, apart from the lessons (data/) and the pictures (art*.js). */
const up = t => t[0].toUpperCase() + t.slice(1);
const LANGS = {
  es: {
    name: 'Spanish', own: 'Español', locale: 'es-MX', persona: 'Mexican Spanish',
    head: 'Learn Spanish one conversation at a time',
    pitch: 'You rent a room above a small restaurant in Mexico City. Seventy-two lessons later you’re giving the toast.',
    pick: 'A room above Carmen’s restaurant in Mexico City',
    yes: ['Eso es.', 'Muy bien.', 'Perfecto.', 'Así es.', '¡Eso!'],
    names: /^(Mateo|Inés|Valeria|Carmen|Toño|Ramiro|Oaxaca|México)$/, alex: 'Alex',
    talk: "Speak Mexican Spanish unless your character is from elsewhere.",
    rules: { A2: 'Use simple everyday sentences, basic past and "ir a" future. Two short sentences at most.' },
    who: { Carmen: 'C', Mateo: 'M', Valeria: 'V', Ramiro: 'R', Inés: 'I' },
    cast: [['C', 'Carmen', 'your landlady, who runs the restaurant'], ['M', 'Mateo', 'the cook, who’d rather be on a bike'], ['V', 'Valeria', 'an architect with opinions'], ['R', 'Don Ramiro', 'retired, unbeaten at dominoes'], ['I', 'Inés', 'a singer on her way up']],
    light: ['a1', 'a2'], keys: ['áéíóúüñ¿¡'], best: 'concha',
    fine: 'The Spanish here is Mexican, with notes on where Spain, Colombia and Argentina differ. Voices are synthetic. The characters and their building are invented.',
    guess: 'Know some Spanish already?',
    party: ['#e5257c', '#ff8f1f', '#ffd23f', '#19a79b', '#ff8dbd'], drop: /^$/,
    eg: { pairs: 'pero or perro?', endings: 'Hablo, hablé, hablaba', glyph: '‑o ‑as', lead: 'In Spanish the end of the verb says who, when, and whether it’s real.' },
    forms: { lead: 'The 35 verbs you’ll use most, in the tenses people speak in.', T: [['pres', 'now'], ['pret', 'happened'], ['imp', 'used to'], ['perf', 'has'], ['fut', 'will'], ['cond', 'would'], ['subj', 'que…']], W: ['yo', 'tú', 'él, ella, usted', 'nosotros', 'ellos, ustedes'] },
    at: (t, z) => { const be = /^l[oa]s /.test(t) ? 'están' : 'está'; return [`${up(t)} ${be} ${z}.`, `${up(be)} ${z}.`]; },
  },
  ru: {
    name: 'Russian', own: 'Русский', locale: 'ru-RU', persona: 'standard modern Russian',
    head: 'Learn Russian one conversation at a time',
    pitch: 'You rent a room in a shared flat in St Petersburg. Seventy-two lessons later you’re giving the toast at a wedding.',
    pick: 'A room in Nina Pavlovna’s shared flat in St Petersburg',
    yes: ['Молодец!', 'Отлично!', 'Верно.', 'Точно!', 'Именно так.'],
    names: /^(Костя|Тимур|Лена|Тамара|Нина|Борис|Алекс|Маркиз|Петербург|Москва|Казань)$/, alex: 'Алекс',
    talk: 'Speak natural modern Russian. Write ё where it belongs and don’t add stress marks.',
    rules: { A2: 'Use simple everyday sentences, basic past and "буду" future. Two short sentences at most.' },
    who: { Nina: 'C', Kostya: 'M', Lena: 'V', Boris: 'R', Timur: 'I' },
    cast: [['C', 'Нина Павловна', 'your landlady, a retired theatre prompter'], ['M', 'Костя', 'drives the tram, fixes the taps'], ['V', 'Лена', 'restores old paper, says it dry'], ['R', 'Борис Аркадьевич', 'ship’s radio man, chess player'], ['I', 'Тимур', 'studies medicine, bakes at night']],
    light: ['a1'], keys: ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбюё'], best: 'bliny',
    fine: 'The Russian here is the standard spoken language, with notes on what people say at home and at the office. Voices are synthetic. The characters and their flat are invented.',
    guess: 'Know some Russian already?',
    party: ['#2447c6', '#8fb0ff', '#e03a2c', '#ffd23f', '#fffdf8'], drop: /^$/, loose: true, marks: ['Stress marks (до́ма)', 'English spelling of the sounds (dóma)'], lat: t => soundsLike(t),
    abc: { link: 'Alphabet', hint: 'Can’t read Cyrillic yet?', go: 'Start with the alphabet', glyph: 'Яж', title: 'New to Cyrillic? Read it first' },
    board: { name: 'Russian keyboard', tip: 'Or type with Latin letters: privet becomes привет.', space: 'пробел', marks: [',', '.', '?'], caps: true, from: t => toCyrillic(t) },
    eg: { pairs: 'был or бил?', endings: 'Кни́га, кни́гу, кни́ги', glyph: '‑а ‑у', lead: 'In Russian the ends of words do the work that word order and little words do in English.' },
    forms: { lead: 'The nouns and verbs you’ll use most, in every ending.', T: [['pres', 'now'], ['past', 'before'], ['fut', 'later']], W: ['я', 'ты', 'он', 'она́', 'мы', 'вы', 'они́'] },
    at: (t, z) => { const he = ['он', 'она', 'оно', 'они', '']; return [`${up(t)} ${z}.`, z, ...he.flatMap(p => ['', 'стоит', 'лежит'].map(v => `${p} ${v} ${z}`.replace(/\s+/g, ' ').trim()))]; },
  },
  fr: {
    name: 'French', own: 'Français', locale: 'fr-FR', persona: 'everyday French from France',
    head: 'Learn French one conversation at a time',
    pitch: 'You rent a room above a bookshop on the hill of the silk weavers in Lyon. Seventy-two lessons later you’re giving the toast.',
    pick: 'A room above Colette’s bookshop in Lyon',
    yes: ['C’est ça.', 'Très bien.', 'Parfait.', 'Exactement.', 'Bravo !'],
    names: /^(Colette|Malik|Nour|Armand|Juliette|Simone|Mathieu|Blanchet|Rey|Bernard|Ferrand|Daumier|Castellane|Keller|Morel|Ayumi|Zélie|Lyon|Croix-Rousse|Marseille|Paris|Prague|Bruxelles|Navette)$/, alex: 'Alex',
    talk: 'Speak natural everyday French from France. Use « vous » or « tu » as the relationship asks for.',
    rules: { A2: 'Use simple everyday sentences, the passé composé and "aller" future. Two short sentences at most.' },
    who: { Colette: 'C', Malik: 'M', Nour: 'V', Armand: 'R', Juliette: 'I' },
    cast: [['C', 'Colette', 'your landlady, who runs the bookshop'], ['M', 'Malik', 'the baker next door, with bees on his roof'], ['V', 'Nour', 'a night nurse from Marseille'], ['R', 'Monsieur Armand', 'a retired silk weaver on the second floor'], ['I', 'Juliette', 'makes puppets, wolves mostly']],
    light: ['a1', 'b1'], keys: ['éèêëàâùû', 'îïôçœ«»’'], best: 'croissant',
    fine: 'The French here is the everyday language of France, with notes on “tu” and “vous” and on what people really say. Voices are synthetic. The characters and their building are invented.',
    guess: 'Know some French already?',
    party: ['#c21f32', '#fffdf8', '#2f6fb3', '#ffc531', '#8fc4e8'], drop: /^(ne|n)$/,
    eg: { pairs: 'vous or vu?', endings: 'Je parle, j’ai parlé, je parlais', glyph: '‑e ‑ons', lead: 'In French the end of the verb says when and whether it’s real. Half the endings are silent, so your eyes learn them before your ears do.' },
    forms: { lead: 'The 35 verbs you’ll use most, in the tenses people speak in.', T: [['pres', 'now'], ['perf', 'happened'], ['imp', 'used to'], ['fut', 'will'], ['cond', 'would'], ['subj', 'que…']], W: ['je', 'tu', 'il, elle, on', 'nous', 'vous', 'ils, elles'] },
    at: (t, z) => { const many = /^les /.test(t), be = many ? 'sont' : 'est'; return [`${up(t)} ${be} ${z}.`, `${many ? 'Ils sont' : 'Il est'} ${z}.`, `${many ? 'Elles sont' : 'Elle est'} ${z}.`]; },
  },
  pt: {
    name: 'Portuguese', own: 'Português', locale: 'pt-PT', persona: 'everyday European Portuguese as spoken in Lisbon',
    head: 'Learn Portuguese one conversation at a time',
    pitch: 'You rent a room above a tile workshop on one of Lisbon’s hills. Seventy-two lessons later you’re giving the toast.',
    pick: 'A room above Dona Amélia’s tile workshop in Lisbon. European Portuguese',
    yes: ['Isso mesmo.', 'Muito bem.', 'Perfeito.', 'Exatamente.', 'Boa!'],
    names: /^(Amélia|Tiago|Inês|Joaquim|Leonor|Graça|Matilde|Thaís|Ren|Pacheco|Teles|Falcão|Rui|Marta|Alberto|Fernanda|Lisboa|Porto|Coimbra|Setúbal|Alfama|Açores|Algarve|Portugal|Tejo)$/, alex: 'Alex',
    talk: 'Speak European Portuguese from Lisbon, never Brazilian: “estou a fazer”, “autocarro”, “pequeno-almoço”, pronouns after the verb. Use “tu” with friends and “o senhor” or “a senhora” politely.',
    rules: { A2: 'Use simple everyday sentences, the pretérito perfeito and "ir" future. Two short sentences at most.' },
    who: { 'Dona Amélia': 'C', Tiago: 'M', Inês: 'V', Joaquim: 'R', Leonor: 'I' },
    cast: [['C', 'Dona Amélia', 'your landlady, who paints tiles'], ['M', 'Tiago', 'runs the tasca round the corner'], ['V', 'Inês', 'a biologist who studies the dolphins in the Tagus'], ['R', 'Senhor Joaquim', 'mended radios all his life'], ['I', 'Leonor', 'sings fado in the stairwell']],
    light: ['a1', 'c1'], keys: ['áàâãéêíóôõúç'], best: 'nata',
    fine: 'The Portuguese here is the everyday language of Lisbon, with notes on where Porto and Brazil differ. Voices are synthetic. The characters and their building are invented.',
    guess: 'Know some Portuguese already?',
    party: ['#174a96', '#fffdf8', '#f2b632', '#c24a1d', '#8fc4e8'], drop: /^(eu|tu|nós)$/,
    eg: { pairs: 'avó or avô?', endings: 'Falo, falei, falava', glyph: '‑o ‑mos', lead: 'In Portuguese the end of the verb says who, when and whether it’s real. That’s why people leave out “eu” and “tu”.' },
    forms: { lead: 'The 35 verbs you’ll use most, in the tenses people speak in.', T: [['pres', 'now'], ['past', 'happened'], ['imp', 'used to'], ['fut', 'will'], ['subj', 'que…'], ['if', 'se, quando…']], W: ['eu', 'tu', 'ele, ela, você', 'nós', 'eles, elas, vocês'] },
    at: (t, z) => { const many = /^[oa]s /.test(t), be = many ? 'estão' : 'está'; return [`${up(t)} ${be} ${z}.`, `${up(be)} ${z}.`, `${many ? 'Eles estão' : 'Ele está'} ${z}.`, `${many ? 'Elas estão' : 'Ela está'} ${z}.`]; },
  },
  ar: {
    name: 'Arabic', own: 'العربية', locale: 'ar-SA', persona: 'Modern Standard Arabic, the formal language of news, books and speeches',
    head: 'Learn Arabic one conversation at a time',
    pitch: 'You rent a room on the roof of an old stone house in Amman, from a retired newsreader who only speaks formal Arabic at her table. Seventy-two lessons later you’re giving the toast.',
    pick: 'A room on Salma’s roof in Amman. Formal standard Arabic',
    yes: ['أَحْسَنْتَ!', 'مُمْتاز!', 'صَحيح.', 'بِالضَّبْط.', 'رائِع!'],
    names: /^$/, alex: 'أَلِيكْس',
    talk: 'Speak Modern Standard Arabic (fuṣḥā), never dialect, in natural and friendly sentences. Write every word with its full short vowel marks (tashkīl).',
    rules: { A2: 'Use simple everyday sentences, the basic past and the future with سَ. Two short sentences at most.' },
    who: { Salma: 'C', Yusuf: 'M', Layla: 'V', Hamdan: 'R', Maryam: 'I' },
    cast: [['C', 'سَلْمى', 'your landlady, forty years a newsreader'], ['M', 'يوسُف', 'the cook from Aleppo, with bees on his roof'], ['V', 'لَيْلى', 'a doctor from Tunis'], ['R', 'الأُسْتاذ حَمْدان', 'a calligrapher from Baghdad'], ['I', 'مَرْيَم', 'plays the oud, comes from Cairo']],
    light: ['a1', 'b1'], keys: ['ضصثقفغعهخحجد', 'شسيبلاتنمكط', 'ئءؤرىةوزظذ', 'أإآ'], best: 'dalla',
    fine: 'This is formal Modern Standard Arabic, the Arabic of news, books and speeches, understood in every Arab country. At home people speak dialects, which this course doesn’t teach. Voices are synthetic. The characters and their house are invented.',
    guess: 'Know some Arabic already?',
    party: ['#4a2a7a', '#e2b33c', '#fffdf8', '#c4486a', '#5fb0a5'], drop: /^$/, loose: true, marks: ['Short vowels (بَيْت)', 'English spelling of the sounds (bayt)'], lat: t => arabicSounds(t).replace(/alīks/g, 'Alex'),
    abc: { n: 8, link: 'Alphabet', hint: 'Can’t read Arabic script yet?', go: 'Start with the alphabet', glyph: 'أب', title: 'New to Arabic script? Read it first' },
    board: { name: 'Arabic keyboard', tip: 'You never need to type the small vowel marks.', space: 'مسافة', marks: ['،', '.', '؟'], from: t => t },
    eg: { pairs: 'قَلْب or كَلْب?', endings: 'أَكْتُبُ، تَكْتُبُ، كَتَبْتُ', glyph: 'ـي ـها', lead: 'In Arabic the front of a verb, its end, or both say who’s doing it, and “my”, “her” and “it” are little endings too.' },
    forms: { lead: 'The verbs you’ll use most, in the forms people speak in.', T: [['pres', 'now'], ['past', 'before'], ['lan', 'after أَنْ, لَنْ'], ['lam', 'after لَمْ'], ['imp', 'do it!']], W: ['أَنا', 'أَنْتَ', 'أَنْتِ', 'هُوَ', 'هِيَ', 'نَحْنُ', 'أَنْتُمْ', 'هُمْ'] },
    at: (t, z) => ['', 'هو ', 'هي ', 'إنه ', 'إنها '].map((p, i) => i ? p + z : `${t} ${z}.`),
  },
  zh: {
    soon: true, name: 'Mandarin', own: '中文', locale: 'zh-CN', persona: 'standard Mandarin as spoken in everyday life in mainland China',
    head: 'Learn Mandarin one conversation at a time',
    pitch: 'You rent a room above a teahouse on the Grand Canal in Hangzhou. Seventy-two lessons later you’re giving the toast.',
    pick: 'A room above Chen Ayi’s teahouse in Hangzhou. Standard Mandarin, simplified characters with pinyin',
    yes: ['对！', '很好！', '没错！', '真棒！', '就是这样！'],
    names: /^$/, alex: '艾力',
    talk: 'Speak standard Mandarin in simplified characters, never pinyin. Put one ordinary space between words and attach punctuation to the word before it, like this: 你 今天 想 吃 什么？ Use 您 only with elders and strangers.',
    rules: { A2: 'Use simple everyday sentences, 了 and 过, and time words for the future. Two short sentences at most.' },
    who: { 'Chen Ayi': 'C', 'Xiao Ma': 'M', 'Lin Yue': 'V', 'Uncle Luo': 'R', Xiaoyu: 'I' },
    cast: [['C', '陈阿姨', 'Chen Ayi, your landlady, who runs the teahouse'], ['M', '小马', 'Xiao Ma, makes dumplings, comes from Lanzhou'], ['V', '林月', 'Lin Yue, captain of a canal boat'], ['R', '罗大爷', 'Uncle Luo, mends porcelain and has a rude bird'], ['I', '小雨', 'Xiaoyu, sings the young heroes in Yue opera']],
    light: ['a2', 'b1'], keys: ['，。？！'], best: 'longjing',
    fine: 'This is standard Mandarin in simplified characters, with notes on where people in the north, the south and Taiwan differ. Pinyin and the rarer word meanings come from <a href="https://cc-cedict.org">CC-CEDICT</a> (CC BY-SA 4.0). Voices are synthetic. The characters and their teahouse are invented.',
    guess: 'Know some Mandarin already?',
    party: ['#1f6b52', '#fffdf8', '#f2b632', '#c8402f', '#a9d2bd'], drop: /^$/, script: 'In characters', marks: [null, 'Pinyin'], latLong: true, lat: t => pinyin(t), learn: py => { HANZI = py; }, sound: c => (HANZI[c] || c).normalize('NFD').replace(/[\u0300-\u036f’]/g, ''),
    abc: { n: 8, link: 'Characters', h1: 'First sounds and characters', hint: 'Never seen a character before?', go: 'Start with the first ones', glyph: '你好', title: 'New to Chinese? Take these first', finish: 'Finish the first characters', done: 'You’ve met your first characters', tap: 'Tap each one to hear it in a word.', more: 'Next characters', all: 'All eight sittings' },
    eg: { pairs: '买 or 卖?', endings: '了，过，得，把', name: 'Patterns', some: 'some patterns', glyph: '了过', lead: 'Chinese words never change their form. Small words and the order of the sentence do the work instead: when, how, how many, and what was done to what.' },
    forms: { lead: 'Chinese verbs have no endings, only little helpers. Here are forty everyday verbs with theirs: a habit, something done, something you’ve ever done, and whether it can be managed.', T: [['now', 'do'], ['did', 'did'], ['ever', 'ever did'], ['can', 'manage to']], W: ['yes', 'no', '?'] },
    at: (t, z) => ['', '它 ', '他 ', '她 '].map((p, i) => i ? p + z : `${t} ${z}。`),
  },
};

/* ---------- Russian helpers ---------- */
/* The marks a learner can switch off: Russian stress, Arabic short vowels. */
const STRESS = /[\u0301\u064b-\u0652\u0670]/g;

/* A rough English spelling of how a stressed Russian sentence sounds: "Меня́ зову́т" gives "minyá zavút". */
const soundsLike = (() => {
  const C = { б: 'b', в: 'v', г: 'g', д: 'd', ж: 'zh', з: 'z', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', п: 'p', р: 'r', с: 's', т: 't', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ъ: '' };
  const V = 'аеёиоуыэюя', ACC = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý' };
  const ODD = { алекс: 'ályeks', что: 'shto', чтобы: 'shtóby', 'что-то': 'shtó-ta', 'что-нибудь': 'shtó-nibut', конечно: 'kanyéshna', скучно: 'skúshna', здравствуйте: 'zdrástvuyte', здравствуй: 'zdrástvuy', пожалуйста: 'pazhálsta', мягкий: 'myákhkiy', мягко: 'myákhka', легко: 'likhkó', сердце: 'syértse', чувство: 'chústva', чувствую: 'chústvuyu', чувствуешь: 'chústvuyesh', чувствуете: 'chústvuyetye', счастливо: 'shchislíva', счастливый: 'shchislívyy', подъезд: 'padyést', 'из-за': 'iz-za', сегодня: 'sivódnya', его: 'yivó', сейчас: 'sichás', солнце: 'sóntse', помощник: 'pamóshnik', нарочно: 'naróshna', ничего: 'nichivó', счастье: 'shchástye', счастлив: 'shcháslif', поздно: 'pózna', праздник: 'práznik', лёгкий: 'lyókhkiy', тебя: 'tibyá', себя: 'sibyá', дождь: 'dosht', мужчина: 'mushchína', мужчины: 'mushchíny', много: 'mnóga', дорого: 'dóraga', строго: 'stróga', немного: 'nimnóga', надолго: 'nadólga' };
  const WEAK = new Set(['по', 'до', 'от', 'со', 'ко', 'во', 'об', 'обо', 'под', 'подо', 'из', 'без', 'не', 'ни']);
  function word(w) {
    const bare = w.replace(STRESS, ''), odd = ODD[bare]; if (odd) return odd;
    const ch = []; for (const c of w) { if (c === '\u0301') ch.at(-1).s = true; else ch.push({ c, s: c === 'ё' }); }
    const vs = ch.filter(x => V.includes(x.c)); if (vs.length === 1 && !WEAK.has(bare)) vs[0].s = 1;
    if (/[^н]ого$|[^и]его$|нного$|его$|ого$/.test(bare) && bare.length > 3) ch.at(-2).c = 'в';
    /* Neighbouring consonants pull each other: завтра is said "zaftra", сделать "zdyelat". */
    const HUSH = { б: 'п', в: 'ф', г: 'к', д: 'т', ж: 'ш', з: 'с' }, BUZZ = { п: 'б', к: 'г', т: 'д', ш: 'ж', с: 'з' };
    for (let i = ch.length - 1; i >= 0; i--) {
      let j = i + 1; while (ch[j]?.c === 'ь') j++;
      const y = ch[j]?.c; if (!y ? !/^(в|из|без|под|над|об|перед)$/.test(bare) && HUSH[ch[i].c] : HUSH[ch[i].c] && 'пфктшсхцчщ'.includes(y)) ch[i].c = HUSH[ch[i].c]; else if (y && BUZZ[ch[i].c] && 'бгджз'.includes(y)) ch[i].c = BUZZ[ch[i].c];
    }
    let out = '';
    ch.forEach((x, i) => {
      const p = ch[i - 1]?.c, last = i === ch.length - 1, after = p && !V.includes(p) && p !== 'ь' && p !== 'ъ' && p !== 'й', hard = 'жшц'.includes(p);
      if (!V.includes(x.c)) {
        if (/^т$/.test(x.c) && /^ть?ся$/.test(bare.slice(i))) { x.c = 'т'; out += 'ts'; ch.slice(i + 1).forEach(y => { if (y.c === 'с' || y.c === 'ь') y.skip = 1; if (y.c === 'я') y.c = 'а'; }); return; }
        if (x.skip) return;
        out += C[x.c] ?? x.c; return;
      }
      let v = { а: 'a', о: x.s ? 'o' : 'a', у: 'u', э: 'e', ы: 'y', и: 'i', ё: 'yo', ю: 'yu', я: 'ya', е: 'ye' }[x.c];
      if (x.c === 'е') v = hard ? (x.s || last ? 'e' : 'y') : x.s ? 'ye' : last || !after && i ? 'ye' : after ? 'i' : 'yi';
      if (x.c === 'я' && !x.s && !last) v = after ? 'i' : i ? v : 'yi';
      if (x.c === 'а' && !x.s && !last && 'чщ'.includes(p)) v = 'i';
      if (x.c === 'ё' && 'жшчщ'.includes(p)) v = 'o';
      if (x.c === 'и' && hard) v = 'y';
      if (x.s && vs.length > 1) { const k = v.length - 1; v = v.slice(0, k) + ACC[v[k]]; }
      out += v;
    });
    return out;
  }
  return s => s.replace(/[а-яё][а-яё\u0301-]*/gi, w => { const r = word(w.toLowerCase()), up = w[0] !== w[0].toLowerCase(); return up ? r[0].toUpperCase() + r.slice(1) : r; }).replace(/[«»]/g, '');
})();

/* Lets people type Russian with Latin letters: "privet" becomes "привет", "khorosho" becomes "хорошо". */
const toCyrillic = (() => {
  const ONE = { a: 'а', b: 'б', c: 'ц', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'й', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'я', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'ш', x: 'кс', z: 'з', "'": 'ь', '’': 'ь', '`': 'ь' };
  const TWO = { сх: 'ш', зх: 'ж', цх: 'ч', кх: 'х', йа: 'я', йу: 'ю', йо: 'ё', йе: 'е', ыа: 'я', ыу: 'ю', ыо: 'ё', ые: 'е', тс: 'ц', ьь: 'ъ' };
  return s => {
    if (!/[a-z'’`]/i.test(s)) return s;
    let o = '';
    for (const ch of s) {
      const low = ch.toLowerCase(), up = ch !== low; let c = ONE[low];
      if (low === 'y') c = /[бвгджзклмнпрстфхцчшщ]$/i.test(o) ? 'ы' : 'й';
      if (!c) { o += ch; continue; }
      const prev = o.at(-1) || '', j = TWO[prev.toLowerCase() + c];
      if (!j || low === 's' && /[а-яё]т$/i.test(o)) { o += up ? c.toUpperCase() : c; continue; }
      const shch = j === 'ч' && /ш.$/i.test(o);
      const first = shch ? o.at(-2) : prev, caps = first !== first.toLowerCase();
      o = o.slice(0, shch ? -2 : -1) + (caps ? (shch ? 'Щ' : j.toUpperCase()) : shch ? 'щ' : j);
    }
    return o;
  };
})();

/* ---------- Arabic helpers ---------- */
/* A rough English spelling of fully vowelled Arabic: "كَيْفَ حالُكَ" gives "kayfa ḥāluka". A letter with no mark before ا, و or ي makes a long vowel. */
const arabicSounds = (() => {
  const C = { ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'ḥ', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 'ṣ', ض: 'ḍ', ط: 'ṭ', ظ: 'ẓ', ع: 'ʿ', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ء: 'ʾ', أ: 'ʾ', إ: 'ʾ', ؤ: 'ʾ', ئ: 'ʾ' };
  const A = '\u064e', U = '\u064f', I = '\u0650', TW = '\u0651', O = '\u0652', DAG = '\u0670', AN = { '\u064b': 'an', '\u064c': 'un', '\u064d': 'in' };
  function word(w, after) {
    const ch = []; for (const c of w) { if (/[\u064b-\u0652\u0670]/.test(c)) ch.at(-1) && (ch.at(-1).m += c); else ch.push({ c, m: '' }); }
    const vowel = m => m.includes(DAG) ? 'ā' : m.includes(A) ? 'a' : m.includes(U) ? 'u' : m.includes(I) ? 'i' : Object.entries(AN).find(([k]) => m.includes(k))?.[1] || '';
    let out = '';
    for (let i = 0; i < ch.length; i++) {
      const { c, m } = ch[i], p = ch[i - 1], n = ch[i + 1], v = vowel(m), open = p && !m && p.m.replace(TW, '') === '' && C[p.c] && !(p.c === 'و' && !p.m && ch[i - 2] && !ch[i - 2].m && c === 'ا');
      if (c === 'ا' || c === 'ٱ') {
        if (v === 'an') { out += 'an'; continue; }
        if (v) { out += v; continue; }                                                       /* اِسْم, اُنْظُر */
        const art = n?.c === 'ل' && /^[\u0652]?$/.test(n.m) && ch[i + 2] && (!p || /^[\u064e\u0650]$/.test(p.m) && i <= 2);
        if (art) { const x = ch[i + 2], sun = x.m.includes(TW) && C[x.c] && x.c !== 'ل' ? C[x.c] : 'l'; out += (p || after ? '' : 'a') + sun + '-'; if (x.m.includes(TW)) x.m = x.m.replace(TW, ''); i++; continue; }
        if (open) { out += 'ā'; continue; }
        if (p && p.m.includes(A) && !(n && n.m.includes(O))) { out = out.replace(/a$/, 'ā'); continue; }
        if (!p && !after) out += n?.c === 'ل' ? 'a' : 'i';
        continue;                                                                            /* silent: after ـوا, or run together with the word before */
      }
      if (c === 'آ') { out += (i ? 'ʾ' : '') + 'ā'; continue; }
      if (c === 'ى') { out += v === 'an' ? 'an' : 'ā'; continue; }
      if (c === 'ة') { out += v ? 't' + v : p && /[اآ]/.test(p.c) ? 'h' : ''; continue; }
      if ((c === 'و' || c === 'ي') && !m) {
        const long = c === 'و' ? 'ū' : 'ī', own = c === 'و' ? U : I;
        if (open) { out += long; continue; }
        if (p && p.m.includes(own)) { out = out.slice(0, -1) + long; continue; }
      }
      if (c === 'ل' && !i && m === I && n?.c === 'ل' && /^[\u0652]?$/.test(n.m) && ch[2] && ch.length > 3) { const x = ch[2], sun = x.m.includes(TW) && x.c !== 'ل' ? C[x.c] : 'l'; out += 'li' + sun + '-'; x.m = x.m.replace(TW, ''); i++; continue; }
      const k = C[c]; if (!k) { out += c; continue; }
      if (c === 'ي' && m.includes(TW) && !v && !n && out.endsWith('i')) { out = out.slice(0, -1) + 'ī'; continue; }
      out += (i || !'أإ'.includes(c) ? (m.includes(TW) ? k + k : k) : '') + v;
    }
    return out;
  }
  const ALLAH = /ا?للّ?ٰ?ه/;
  return s => { let last = ''; return s.replace(/[\u0621-\u0652\u0670\u0671]+|[^\u0621-\u0652\u0670\u0671]+/g, w => {
    if (!/[\u0621-\u064a]/.test(w)) { if (/[^\s«»]/.test(w)) last = ''; return w.replace(/[«»]/g, '').replace(/،/g, ',').replace(/؟/g, '?').replace(/؛/g, ';'); }
    const bareW = w.replace(STRESS, ''), end = w.match(/[\u064e-\u0650]$/)?.[0]; let r;
    if (ALLAH.test(bareW) && /^(و|ب|ل)?ا?لله$/.test(bareW)) r = { و: 'wa-llāh', ب: 'bi-llāh' }[bareW[0]] || (bareW[0] === 'ل' ? 'li-llāh' : last ? 'llāh' : 'allāh'); else { r = word(w, last); end; }
    if (ALLAH.test(bareW) && /llāh$/.test(r) && end) r += { [A]: 'a', [U]: 'u', [I]: 'i' }[end];
    last = /[aiuāīū]$/.test(r) ? 1 : ''; return r; }); };
})();

/* ---------- Mandarin helpers ---------- */
/* Characters to pinyin, word by word, from data/zh/pinyin.json: "你 叫 什么 名字？" gives "Nǐ jiào shénme míngzi?". 不 and 一 bend to the tone after them. */
let HANZI = {};
const pinyin = t => {
  const falls = /^[^āáǎēéěīíǐōóǒūúǔǖǘǚaeiouü]*[aeiouü]?[àèìòùǜ]/, flatTone = /^[^aeiouüàèìòùǜ]*[aeiouü]?[āáǎēéěīíǐōóǒūúǔǖǘǚ]/;
  const PIN = HANZI, cut = w => { if (PIN[w]) return w; const o = []; for (let i = 0; i < w.length;) { let n = Math.min(5, w.length - i); while (n > 1 && !PIN[w.slice(i, i + n)]) n--; o.push(w.slice(i, i + n)); i += n; } return o.join(' '); }, ws = t.replace(/([，。？！：；、…》”）])(?=[\p{L}\p{N}“《（])/gu, '$1 ').replace(/\p{Script=Han}{2,}/gu, cut).replace(/(\p{Script=Han})(?=[^\p{Script=Han}\s\p{P}])/gu, '$1 ').split(/\s+/).map(w => { const m = w.match(/^(\P{Script=Han}*)(\p{Script=Han}+)(.*)$/su); return m ? [m[1], PIN[m[2]] || [...m[2]].map(c => PIN[c] || c).join(''), m[3], m[2]] : ['', w, '', '']; });
  ws.forEach((w, i) => { const p = ws[i - 1]; w[4] = !w[3] ? '' : PIN[`[${w[3]}] ${!w[2] && ws[i + 1]?.[3] || ''}`] || PIN[`${p?.[3] && !p[2] && !w[0] ? p[3] : p?.[1] || p?.[2] ? '^' : ''} [${w[3]}]`]; }); ws.forEach(w => { if (w[4]) w[1] = w[4]; });
  ws.forEach((w, i) => { const next = !w[2] && ws[i + 1]?.[1]; if (!next) return; if (w[3] === '不' && falls.test(next)) w[1] = 'bú'; if (w[3] === '一' && !/^[月号楼]/.test(ws[i + 1][3])) w[1] = falls.test(next) || ws[i + 1][3] === '个' ? 'yí' : flatTone.test(next) ? 'yì' : 'yī'; });
  return ws.map(w => w[0] + w[1] + w[2]).join(' ').replace(/[，。？！：；、（）《》]/g, c => ({ '，': ',', '。': '.', '？': '?', '！': '!', '：': ':', '；': ';', '、': ',', '（': '(', '）': ')', '《': '“', '》': '”' })[c]).replace(/([,;:.?!])(?=[\p{L}“])/gu, '$1 ').replace(/(^|[.?!…:]["”]? +|[“"])(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase()).trim();
};
