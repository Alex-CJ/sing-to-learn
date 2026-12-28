'use strict';
/* Everything that differs between the courses, apart from the lessons (data/) and the pictures (art*.js). */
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
  },
};

/* ---------- Russian helpers ---------- */
const STRESS = /\u0301/g;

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
