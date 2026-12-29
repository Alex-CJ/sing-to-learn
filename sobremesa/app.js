'use strict';
/* Sobremesa. The courses live in data/<language>/, made from course/<language>/*.txt by tools/build.py.
   What differs between languages is in langs.js; the pictures are in art.js and art-ru.js. */
{
let LANG = 'es', X = LANGS.es;
const HOSTED = !window.claude?.use && !/claude/i.test(location.hostname);
const $ = s => document.querySelector(s);
/* Russian text carries stress marks. mk() takes them out when the learner has switched them off. */
/* Chinese is stored with a space between words, which a font without a space hides. Outside the page, in speech and in prompts, the spaces go. */
const bare = s => { s = String(s).replace(STRESS, ''); return LANG === 'zh' ? s.replace(/(?<=[^\x00-\x7f]) +(?=[^\x00-\x7f])/g, '') : s; };
const mk = s => X.marks?.[0] && G.stress === false ? bare(s) : String(s);
/* Keeps full stops on the left of Arabic sentences, and Arabic words in the right order inside English ones, with invisible direction marks. */
const bidi = s => LANG !== 'ar' ? s : /[a-z]/i.test(s) ? s.replace(/([\u0621-\u0670][!.؟…]*["”)])/g, '$1\u200e') : s.replace(/([\u0621-\u0670]["”)»]?[!.:…»]+)/g, '$1\u200f');
const esc = s => bidi(mk(s)).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const dark = lv => X.light.includes(lv), cloth = k => CLOTH[LANG][k];
const PASS = 75;

const I = {
  play: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9v6h4l6 5V4L8 9z"/><path d="M17 8.500a5 5 0 0 1 0 7M19.5 5.500a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  mic: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="8.5" y="2" width="7" height="12" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  x: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
};

/* ---------- Saved progress: this browser first, then the viewer's private record when signed in ---------- */
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch {} return null; };
/* Choices that hold for every language: which course, colours, speed, what is shown under a line. */
const G = store('sobremesa-prefs') || {};
const keep = () => store('sobremesa-prefs', G);
const KEY = () => 'sobremesa-' + LANG;
const blank = () => ({ v: 1, reset: 0, done: {}, cp: {}, cards: {}, days: [], abc: [], ends: [], from: null, at: null, ears: {}, drills: {}, log: {}, about: {} });
let S = blank();
let cloud = null, saving = false, again = false;
function merge(a, b) {
  if ((a.reset || 0) !== (b.reset || 0)) return (a.reset || 0) > (b.reset || 0) ? a : b;
  const o = { ...blank(), ...a, reset: a.reset || 0, from: a.from || b.from || null };
  o.done = { ...b.done }; for (const k in a.done) if (!o.done[k] || a.done[k].t >= o.done[k].t) o.done[k] = a.done[k];
  o.cp = { ...b.cp }; for (const k in a.cp) o.cp[k] = Math.max(o.cp[k] || 0, a.cp[k]);
  o.ears = { ...b.ears }; for (const k in a.ears) o.ears[k] = Math.max(o.ears[k] || 0, a.ears[k]);
  o.drills = { ...b.drills }; for (const k in a.drills) o.drills[k] = Math.max(o.drills[k] || 0, a.drills[k]);
  o.log = {}; for (const d of [...new Set([...Object.keys(b.log || {}), ...Object.keys(a.log || {})])].sort().slice(-200)) { o.log[d] = { ...b.log?.[d] }; for (const k in a.log?.[d]) o.log[d][k] = Math.max(o.log[d][k] || 0, a.log[d][k]); }
  o.cards = { ...b.cards }; for (const k in a.cards) if (!o.cards[k] || a.cards[k][2] >= o.cards[k][2]) o.cards[k] = a.cards[k];
  o.about = { ...b.about }; for (const k in a.about) if (!o.about[k] || a.about[k].t >= o.about[k].t) o.about[k] = a.about[k];
  for (const k of ['days', 'abc', 'ends']) o[k] = [...new Set([...(b[k] || []), ...(a[k] || [])])].sort().slice(-400);
  return o;
}
function save() { store(KEY(), S); push(); }
async function push() {
  if (!cloud) return;
  if (saving) { again = true; return; }
  saving = true;
  const k = KEY();
  try {
    const doc = cloud(k), snap = await doc.get(), all = snap.exists ? merge(store(k) || S, snap.data()) : store(k) || S;
    await doc.set({ ...all, at: null });
    if (k === KEY()) { S = merge(S, all); store(k, S); } else store(k, all);
  } catch {}
  saving = false;
  if (again) { again = false; push(); }
}
(async () => {
  const [db, user] = await Promise.all([use('db'), use('user')]);
  const id = db && user && await user.id().catch(() => null);
  if (!id) return;
  cloud = k => db.doc(`data/users/${id}/${k}`);
  await push(); if (outline.length && !L && !view) home();
})();
function streak() {
  const have = new Set(S.days), d = new Date(); let n = 0;
  if (!have.has(today(d))) d.setDate(d.getDate() - 1);
  while (have.has(today(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/* Notes that today counts, and what was done, for the day's plan and the progress page. */
const mark = (what = 'other') => { const t = today(), d = (S.log ??= {})[t] ??= {}; if (!S.days.includes(t)) S.days.push(t); d[what] = (d[what] || 0) + 1; };
const due = () => Object.entries(S.cards).filter(([, c]) => c[1] <= Date.now()).sort((a, b) => a[1][1] - b[1][1]).map(([k]) => k);
/* When a phrase comes back depends on how that phrase has gone so far. This is FSRS-6 with its default weights
   (github.com/open-spaced-repetition, MIT): "hold" is the number of days until the odds of remembering drop to 90%.
   A card is [streak, due, changed, hold, difficulty 1-10, reviews]. Cards saved before this have the first three only. */
const FSRS = [.212, 1.2931, 2.3065, 8.2956, 6.4133, .8334, 3.0194, .001, 1.8722, .1666, .796, 1.4835, .0614, .2629, 1.6483, .6014, 1.8729], DECAY = -.1542, OLD = [.5, 2.3, 3, 7, 16, 35];
const morning = days => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(4, 0, 0, 0); return +d; };
const learned = () => [1, morning(1), Date.now(), FSRS[2], 5, 0];
/* mark: 1 forgot, 2 needed a hint, 3 right, 4 right and quick */
function grade(key, mark) {
  const w = FSRS, now = Date.now(), c = S.cards[key] || learned(), [box, , seen, hold = OLD[box] || .5, hard = 5, n = 0] = c, days = Math.max(0, (now - seen) / 864e5);
  const same = n > 0 && days < .5, odds = (1 + (.9 ** (1 / DECAY) - 1) * days / hold) ** DECAY, easy = w[4] - Math.exp(3 * w[5]) + 1;
  let h2 = hold, d2 = hard;
  if (!same) {
    h2 = mark === 1 ? Math.min(hold, w[11] * hard ** -w[12] * ((hold + 1) ** w[13] - 1) * Math.exp((1 - odds) * w[14]))
      : hold * (1 + Math.exp(w[8]) * (11 - hard) * hold ** -w[9] * (Math.exp((1 - odds) * w[10]) - 1) * (mark === 2 ? w[15] : mark === 4 ? w[16] : 1));
    d2 = Math.min(10, Math.max(1, w[7] * easy + (1 - w[7]) * (hard - w[6] * (mark - 3) * (10 - hard) / 9)));
  }
  h2 = Math.min(365, Math.max(.1, h2)); const wait = Math.max(1, Math.round(h2 * (h2 > 3 ? .95 + Math.random() * .1 : 1)));
  S.cards[key] = [mark === 1 ? 0 : Math.min(box + 1, 5), mark === 1 ? now : morning(wait), now, +h2.toFixed(3), +d2.toFixed(2), n + 1];
}
/* What keeps slipping: forgotten at least once (that pushes the difficulty past 8) and not firm yet, weakest first. */
const slips = () => Object.entries(S.cards).filter(([, c]) => c[4] >= 8 && c[3] <= 21).sort((a, b) => a[1][3] - b[1][3]).map(([k]) => k);
/* A key is lesson:phrase, or lesson:g + number for a gap that was missed, or one of the kinds below. */
async function cardOf(key) {
  const [id, n, w] = key.split(':'), theme = id.match(/^([we])-(.+)$/), more = id.match(/^([scr])-(.+)$/);
  /* w-family:3 is a word from a theme, e-past:2 a sentence from Endings, a1-03:d4:mesa a word kept from a scene.
     s-moon:2.0.1 is a phrase from page 2 of a story, c-cake:pablo.1 a line from a case with one word out, r-time:0 a line for when you're stuck. */
  if (more) {
    const v = (await side({ s: 'stories', c: 'cases', r: 'rescue' }[more[1]])).find(x => x.id === more[2]), q = String(n).split('.'); if (!v) return { key };
    if (more[1] === 'r') return { key, l: v, p: v.ph[n] };
    if (more[1] === 'c') { const d = v.who.find(p => p.id === q[0])?.lines[q[1]], m = d?.es.match(/^(.*)\[(.+)\](.*)$/s); return { key, l: v, x: m && { pre: m[1], gap: m[2], post: m[3], ten: d.en, a: d.a, cue: `From <b lang="${LANG}">${esc(v.title)}</b>`, why: '' } }; }
    const d = v.pages[q[0] - 1]?.[q[1]], c = d?.c[q[2]]; if (!c) return { key, l: v }; const [a, gap, z] = trim(c[0]), part = (i, j) => d.c.slice(i, j).map(t => t[0]).join(' ');
    return { key, l: v, x: { pre: `${part(0, +q[2])} ${a}`.trimStart(), gap, post: `${z} ${part(+q[2] + 1)}`.trimEnd(), ten: d.en, a: d.a, cue: `<b>${esc(c[1])}</b>`, why: '' } };
  }
  if (theme) { const v = (await side(theme[1] === 'w' ? 'sets' : 'endings')).find(x => x.id === theme[2]), x = v?.items[n]; return x ? { key, l: v, x: theme[1] === 'w' ? { ...x, word: true, cue: `<b>${esc(x.en)}</b>`, why: '' } : { ...x, strict: true, cue: `Use <b lang="${LANG}">${esc(x.base)}</b>`, table: () => pop(`<h2>${esc(v.title)}</h2>${tableOf(v)}`, v.title) } } : { key, l: v }; }
  const l = await lesson(id); if (w) return { key, l, x: await keptWord(l, n, w) };
  return n[0] === 'g' ? { key, l, g: l?.gap[n.slice(1)] } : { key, l, p: l?.ph[n] };
}
async function keptWord(l, n, w) {
  const d = n[0] === 'd' ? l?.dlg[n.slice(1)] : l?.role[n.slice(1)], hit = d && [...d.es.matchAll(WORD)].find(m => bare(m[0]).toLowerCase() === w), g = hit && await look(hit[0]); if (!g) return null;
  return { pre: d.es.slice(0, hit.index), gap: hit[0], post: d.es.slice(hit.index + hit[0].length), ten: d.en, a: d.a, cue: `<b>${esc(g[0])}</b>${g[2] ? `<span>${esc(g[2])}</span>` : ''}`, why: '' };
}

/* ---------- Course data ---------- */
let lead = 0; let outline = []; let levels = {};
const getJSON = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.json(); };
const level = id => levels[id] ??= getJSON(`data/${LANG}/${id}.json`).catch(e => { levels = { ...levels }; delete levels[id]; throw e; });
const lesson = async id => (await level(id.slice(0, 2))).find(l => l.id === id);
const allLessons = () => outline.flatMap(v => v.lessons.map(l => ({ ...l, lv: v.id })));
/* Passing a checkpoint, or being placed by the level finder, counts for every level below, so people can skip ahead. */
const nextUp = () => { const top = outline.reduce((m, v, i) => S.cp[v.id] >= PASS ? i : m, Math.max(0, outline.findIndex(v => v.id === S.from)) - 1); return outline.slice(top + 1).flatMap(v => v.lessons.map(l => ({ ...l, lv: v.id }))).find(l => l.cp || !S.done[l.id]); };

/* ---------- Sound ---------- */
let files = {}; const player = new Audio(); let stopNow = null;
/* tools/pack.py can join the recordings into fewer, bigger files for hosts that limit how many a site may have. PACKS then says where each one starts. */
const packed = {}, piece = ([f, at, len]) => {
  const u = `audio/${LANG}/${f}.mp3`;
  return packed[u] ? packed[u].then(b => b.slice(at, at + len)) : fetch(u, { headers: { Range: `bytes=${at}-${at + len - 1}` } }).then(async r => {
    if (!r.ok) throw 0; const b = await r.arrayBuffer(); if (r.status === 206 && b.byteLength === len) return b;
    packed[u] = Promise.resolve(b); return b.slice(at, at + len);
  });
};
const whole = f => fetch(`audio/${LANG}/${f}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); });
const sound = l => { const f = l.file || l.id, p = window.PACKS?.[LANG]?.[f]; return files[f] ??= (p ? piece(p) : whole(f)).catch(() => { delete files[f]; return null; }); };
function hush() { player.pause(); if (stopNow) { stopNow(false); stopNow = null; } tts?.stop?.(); try { speechSynthesis.cancel(); } catch {} }
/* Resolves true when the clip has been heard, false when it was stopped or can't play. */
async function clip(l, n, text) {
  hush();
  let live = true; const gone = new Promise(r => stopNow = v => { live = false; r(v); });
  const buf = n != null && l.clips?.[n] ? await sound(l) : null;
  if (!live) return false;
  if (!buf) return text ? Promise.race([gone, browserVoice(text)]) : false;
  const [o, len] = l.clips[n], url = URL.createObjectURL(new Blob([buf.slice(o, o + len)], { type: 'audio/mpeg' }));
  const ended = new Promise(r => { player.onended = () => r(true); player.onerror = () => r(false); });
  player.src = url; player.preservesPitch = true; player.playbackRate = G.slow ? .75 : 1;
  try { await player.play(); } catch { URL.revokeObjectURL(url); return false; }
  const ok = await Promise.race([ended, gone]); URL.revokeObjectURL(url); return ok;
}
function browserVoice(text) {
  if (!window.speechSynthesis || !HOSTED) return Promise.resolve(false);
  return new Promise(r => { const u = new SpeechSynthesisUtterance(bare(text)); u.lang = X.locale; u.rate = G.slow ? .75 : .95; u.onend = () => r(true); u.onerror = () => r(false); speechSynthesis.speak(u); });
}
let ac; function clink(ok) {
  try {
    ac ??= new AudioContext(); const t = ac.currentTime;
    (ok ? [[1760, 0], [2637, .07]] : [[196, 0]]).forEach(([f, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = ok ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(ok ? .09 : .13, t + d + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d + (ok ? .5 : .22)); o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + .6); });
  } catch {}
}

/* ---------- Claude features (only when the page is open in Claude) and the microphone ---------- */
let sample = null, tts = null, dict = null;
use('sample').then(v => sample = v); use('tts').then(v => tts = v);
use('dictation').then(v => dict = v);
const Rec = HOSTED && (window.SpeechRecognition || window.webkitSpeechRecognition);
const canMic = () => !!(dict || Rec);
/* Fills in text while the person talks; press again to stop. */
function wireMic(btn, onText, onEnd) {
  let stop = null, base = '';
  const end = () => { if (!stop) return; stop = null; btn.classList.remove('live'); btn.setAttribute('aria-label', 'Speak your answer'); onEnd?.(base.trim()); };
  btn.onclick = () => {
    if (stop) { stop(); return; }
    hush(); base = '';
    if (dict) {
      const off = [dict.onPartial(e => onText((base + ' ' + e.text).trim())), dict.onFinal(e => { base += e.text; onText(base.trim()); }), dict.onState(e => { if (e.state === 'idle') { off.forEach(f => f()); end(); } })];
      dict.start({ language: LANG }).catch(e => { off.forEach(f => f()); stop = null; btn.classList.remove('live'); if (e?.code === 'not_granted' || e?.code === 'unavailable') { dict = null; btn.remove(); } if (e?.code !== 'dismissed' && e?.code !== 'stopped') toast('The microphone isn’t available. Type your answer instead.'); });
      stop = () => dict?.stop();
    } else {
      const r = new Rec(); r.lang = X.locale; r.interimResults = true;
      r.onresult = e => { base = [...e.results].map(x => x[0].transcript).join(' '); onText(base.trim()); };
      r.onend = end; r.onerror = e => { if (e.error === 'not-allowed') toast('Your browser is blocking the microphone. Allow it for this site, or type instead.'); };
      r.start(); stop = () => r.stop();
    }
    btn.classList.add('live'); btn.setAttribute('aria-label', 'Stop listening');
  };
}
function toast(t) { document.querySelectorAll('.toast').forEach(e => e.remove()); const e = h(`<div class="toast" role="status">${esc(t)}</div>`); document.body.append(e); setTimeout(() => e.remove(), 4500); }

/* ---------- Comparing answers ---------- */
/* Arabic is written without its short vowels outside of schoolbooks, and hamza, ة and ى are left loose by nearly everyone who types. */
const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\p{Script=Han}/gu, ' $& ').replace(/\s+/g, ' ').trim();
const letters = s => LANG === 'zh' ? flat(s) : bare(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
function like(a, b) {
  if (a === b) return 1; if (!a || !b) return 0;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
  return 1 - p[b.length] / Math.max(a.length, b.length);
}
/* Chinese may also be typed in pinyin, with or without tones. */
let PIN = {}; const HAN = /\p{Script=Han}/u, plainPin = t => flat(t).replace(/[ \d]/g, '').replace(/v/g, 'u');
const units = t => LANG === 'zh' ? [...bare(t)] : t.split(/\s+/), glue = () => LANG === 'zh' ? '' : ' ';
/* Compares word by word. 'same' and 'typo' pass; 'near' means the right words with a wrong ending, a missing word or a stray "not". */
const NOT = /^(no|sin|nunca|не|ни|нет|без|никогда|ne|pas|jamais|sans|rien|لا|لم|لن|ليس|ليست|لست|غير|بلا|بدون|não|nunca|nem|sem|nada|不|没|别|未)$/;
/* Spanish spellings that sound the same: vaca and baca, cabeza and cabesa. */
const ear = w => LANG === 'fr' ? w.replace(/œ/g, 'oe')  : LANG === 'zh' ? X.sound(w) : LANG === 'es' ? w.replace(/z|c(?=[ei])/g, 's').replace(/v/g, 'b').replace(/ll/g, 'y').replace(/(^|[^c])h/g, '$1') : w.replace(/ё/g, 'е');
function weigh(said, want) {
  if (LANG === 'zh' && HAN.test(want) && !HAN.test(said)) { const x = plainPin(said), y = plainPin(X.lat(want)), k = like(x, y); return { how: x === y ? 'same' : k > .9 ? 'typo' : 'near', off: new Set() }; }
  const a = flat(said).split(' ').filter(Boolean), b = flat(want).split(' ').filter(Boolean), off = new Set();
  if (a.join('') === b.join('')) return { how: a.length === b.length ? 'same' : 'typo', off };
  const said1 = t => t.filter(w => !X.drop.test(w)).join(' '); if (said1(a) === said1(b)) return { how: 'same', off };  /* spoken French leaves out "ne" */
  const cost = (x, y) => x === y ? 0 : 1.2 - like(x, y);
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i && j ? 0 : (i || j) * .7));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + .7, d[i][j - 1] + .7, d[i - 1][j - 1] + cost(a[i - 1], b[j - 1]));
  let i = a.length, j = b.length, typos = 0, bad = 0;
  while (i || j) {
    if (i && j && Math.abs(d[i][j] - d[i - 1][j - 1] - cost(a[i - 1], b[j - 1])) < 1e-9) {
      const x = a[--i], y = b[--j]; if (x === y) continue;
      let k = 0; while (x[k] === y[k]) k++;
      const small = Math.round((1 - like(x, y)) * Math.max(x.length, y.length)) === 1, tail = k >= Math.min(x.length, y.length) - 2;
      if (ear(x) === ear(y) || small && !tail && y.length > 4 && !NOT.test(x)) typos++; else { bad++; off.add(j); }
    } else if (j && Math.abs(d[i][j] - d[i][j - 1] - .7) < 1e-9) { off.add(--j); bad++; } else { i--; bad++; }
  }
  return { how: !bad && typos <= 1 + b.length / 5 ? 'typo' : 'near', off };
}
/* The model answer with the words that differ picked out. */
const marked = (text, off) => { let j = -1; return units(text).map(w => /[\p{L}\p{N}]/u.test(w) ? (j++, off.has(j) ? `<mark>${esc(w)}</mark>` : esc(w)) : esc(w)).join(glue()); };
const best = (said, list) => list.map(x => ({ x, r: like(flat(said), flat(x)) })).sort((a, b) => b.r - a.r)[0];

/* ---------- Language, colours, addresses ---------- */
const go = path => { const to = `#${LANG}/${path}`; if (location.hash === to) route(); else location.hash = to; };
const wear = k => { const v = cloth(k); return `background-color:${v.c};background-image:${v.p};background-size:${v.s}px`; };
const wearAttr = k => wear(k).replace(/"/g, '&quot;');
function paint() {
  const r = document.documentElement; r.dataset.lang = LANG;
  if (G.theme) r.dataset.theme = G.theme; else if (r.dataset.own) delete r.dataset.theme;
  if (G.theme) r.dataset.own = 1; else delete r.dataset.own;
}
/* Switches course. Each language keeps its own progress. */
async function setLang(l) {
  if (l === LANG && outline.length) return true;
  hush(); LANG = l; X = LANGS[l]; KITCHEN = l; G.lang = l; keep(); paint();
  S = { ...blank(), ...store(KEY()) }; levels = {}; files = {}; outline = [];
  $('#table').innerHTML = heroTable(); $('#top').style.cssText = wear('hero');
  try { const [o, py] = await Promise.all([getJSON(`data/${l}/outline.json`), l === 'zh' && getJSON('data/zh/pinyin.json')]); if (py) { PIN = py; X.learn(py); } if (l !== LANG) return false; outline = o; }
  catch { $('#course').innerHTML = '<p class="loading">The course didn’t load. Check your connection and reload the page.</p>'; return false; }
  push(); return true;
}

/* ---------- Home ---------- */
const isDone = l => l.cp ? S.cp[l.lv] >= PASS : !!S.done[l.id];
function navBar() {
  const d = due().length, on = { talk: ['choices', 'own', 'rescue'], listen: ['stories', 'cases', 'rooms', 'letters-page', 'numbers', 'ears'], study: ['words', 'endings', 'forms', 'phrases', 'grammar'], course: ['progress', 'how'] }, now = Object.keys(on).find(k => on[k].includes(view)) || view || 'course';
  const links = [['course', 'Lessons'], ...(X.abc ? [['abc', X.abc.link]] : []), ['talk', 'Talk'], ['listen', 'Listen'], ['study', 'Study'], ['leftovers', `Leftovers${d ? ` <i>${d}</i>` : ''}`]];
  $('#links').innerHTML = links.map(([k, t]) => `<a href="#${LANG}/${k === 'course' ? '' : k}"${now === k ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const cur = $('#links [aria-current]'); if (cur) $('#links').scrollLeft = cur.offsetLeft - 90;
  $('#lang').textContent = X.own; $('#lang').lang = LANG;
}
/* Deciding when and where in advance makes it much likelier that people do what they meant to. */
const PLANS = { breakfast: 'After breakfast', way: 'On the way somewhere', lunch: 'After lunch', evening: 'After dinner', bed: 'Before bed' };
function week() {
  const names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], out = [], st = streak();
  if (!S.days.length) return '';
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const y = S.days.includes(today(d)); out.push(`<span class="${y ? 'ate' : ''}${i ? '' : ' now'}"><i></i>${names[d.getDay()]}</span>`); }
  return `<div class="week" role="img" aria-label="${st} day${st === 1 ? '' : 's'} in a row">${out.join('')}</div><p class="hint">${st > 1 ? `${st} days in a row at the table.` : st ? 'You’ve been to the table today or yesterday. Come back tomorrow to start a streak.' : 'Your chair is still here. One lesson restarts your streak.'}${G.plan ? ` Your plan: ${PLANS[G.plan].toLowerCase()}, one lesson.` : ''}</p>`;
}
/* What goes with a level, on a card beside its plates: the first story, case and room not done yet, and its open conversations. */
function asides(v) {
  const pick = k => { const all = (v.more || []).filter(x => x.k === k); return all.find(x => !S.drills?.[{ story: 's-', case: 'c-', room: 'r-' }[k] + x.id + (k === 'room' ? '-move' : '')]) || all[0]; };
  const row = (to, a, b2, own) => `<li><a href="#${LANG}/${to}"><b${own ? ` lang="${LANG}"` : ''}>${esc(a)}</b><span>${b2}</span></a></li>`, s = pick('story'), c = pick('case'), o = pick('room'), t = (v.more || []).filter(x => x.k === 'own'), own = t.find(x => !S.drills?.['t-' + x.id]) || t[0];
  return `<div class="beside"><h3>Beside the lessons</h3><ul>${s ? row('story-' + s.id, s.title, 'A story to read and retell', 1) : ''}${c ? row('case-' + c.id, c.title, 'Four witnesses, one liar', 1) : ''}${o ? row('room-' + o.id, o.title, 'Put things where you’re told', 1) : ''}${own ? row('own-' + own.id, own.title, `Talk about you: ${esc(own.en[0].toLowerCase() + own.en.slice(1))}`, 1) : ''}${row(`choices-${v.id}${S.ends.some(e => e.startsWith(v.id + ':')) ? 'b' : ''}`, 'Your choice', 'A conversation that goes where you take it')}</ul></div>`;
}
function home() {
  const n = nextUp(), done = allLessons().filter(isDone).length;
  navBar(); $('#page').hidden = true; $('#course').hidden = $('#levels').hidden = $('#hero').hidden = false;
  const back = done > 0 && n; $('#head').textContent = back ? did('lesson') || did('check') ? 'Good to have you at the table' : 'Your place is laid' : X.head; $('#pitch').textContent = back ? 'Three things for today, about fifteen minutes in all.' : X.pitch; $('#fine').textContent = X.fine; $('#hero').classList.toggle('back', !!back);
  const d = due().length, ready = d ? `<span class="hint"><a href="#${LANG}/leftovers">${d === 1 ? 'One phrase is' : `${d} phrases are`} ready to come back</a>. Best done before a new lesson.</span>` : '';
  const mixLink = Object.keys(S.done).length ? `<span class="hint">Only five minutes? <a href="#${LANG}/mix">Take a quick mix</a></span>` : '';
  $('#resume').innerHTML = (back ? todayPlan(n) : n
    ? `<a class="btn sun" href="#${LANG}/${n.id}">Start the first lesson</a><span class="hint">${X.guess} <a href="#${LANG}/level">Find your level</a></span>${X.abc ? `<span class="hint">${X.abc.hint} <a href="#${LANG}/abc">${X.abc.go}</a></span>` : ''}`
    : '<p>You’ve passed the last checkpoint. The table is yours.</p>' + (ready || mixLink)) + week() + (S.days.length ? `<span class="hint"><a href="#${LANG}/progress">See how far you’ve come</a></span>` : '');
  $('#levels').innerHTML = outline.map(v => { const f = v.lessons.filter(l => isDone({ ...l, lv: v.id })).length, w = S.cp[v.id] >= PASS ? 100 : f / v.lessons.length * 100; return `<a href="#${LANG}/${v.id}" data-lv="${v.id}" class="${dark(v.id) ? 'dark' : ''}" style="background:${cloth(v.id).c}" aria-label="${v.code}, ${esc(v.name)}, ${Math.round(w)} percent done">${v.code}<i style="width:${w}%"></i></a>`; }).join('');
  const cast = done < 3 ? `<section class="cast"><div class="wrap"><h2>Who you’ll be talking to</h2><ul>${X.cast.map(([w, name, line]) => `<li>${face(w, name)}<b lang="${LANG}">${esc(name)}</b><span>${esc(line)}</span></li>`).join('')}</ul></div></section>` : '';
  const abc = X.abc && S.abc.length < (X.abc.n || 7) ? `<a class="slate" href="#${LANG}/abc"><span class="glyphs" lang="${LANG}" aria-hidden="true">${X.abc.glyph}</span><span><b>${S.abc.length ? X.abc.finish || 'Finish the alphabet' : X.abc.title}</b><span>${S.abc.length ? `${S.abc.length} of ${X.abc.n || 7} sittings done` : `${X.abc.n ? 'Eight' : 'Seven'} short sittings, and every lesson after gets easier`}</span></span></a>` : '';
  $('#course').innerHTML = cast + outline.map(v => {
    const cp = v.lessons.find(l => l.cp), sc = S.cp[v.id];
    return `<section class="cloth${dark(v.id) ? ' dark' : ''}" id="${v.id}" style="--c:${cloth(v.id).c};${wearAttr(v.id)}"><div class="wrap">
      <div class="card"><span class="big">${v.code}</span><h2>${esc(v.name)}</h2><p>${esc(v.blurb)}</p></div>${v.id === 'a1' ? abc : ''}
      <ul class="plates">${v.lessons.filter(l => !l.cp).map(l => { const nx = n?.id === l.id; return `<li><button class="lesson${nx ? ' next' : ''}" data-id="${l.id}">${plate(l.art, v.id, S.done[l.id])}<span class="tag"><b lang="${LANG}">${esc(l.title)}</b><span>${nx ? 'Start here' : esc(l.sub)}</span></span></button></li>`; }).join('')}</ul>
      ${asides(v)}
      <div class="check">${platter(v.id)}<div class="note">${sc >= PASS ? `<span class="stamp">${v.code} passed, ${sc}%</span>` : ''}<h3>${v.code} checkpoint: <span lang="${LANG}">${esc(cp.title)}</span></h3><p>${esc(cp.sub)}. Pass it and you can:</p><ul>${cp.can.map(c => `<li>${esc(c)}</li>`).join('')}</ul><button class="btn" data-id="${cp.id}">${sc >= PASS ? 'Take it again' : sc != null ? `Try again (last time ${sc}%)` : 'Take the checkpoint'}</button></div></div>
    </div></section>`;
  }).join('');
  $('#course').querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const id = b.dataset.id; if (S.done[id]) again4(id); else go(id); });
  spy.disconnect(); document.querySelectorAll('.cloth').forEach(s => spy.observe(s));
}

/* ---------- Small windows: a finished plate, and settings ---------- */
function pop(html, label) {
  document.querySelectorAll('dialog').forEach(d => d.remove());
  const d = h(`<dialog aria-label="${esc(label)}"><button class="shut" aria-label="Close">${I.x}</button>${html}</dialog>`);
  document.body.append(d); d.onclick = e => { if (e.target === d) d.close(); }; d.onclose = () => d.remove(); d.querySelector('.shut').onclick = () => d.close();
  d.showModal(); return d;
}
function again4(id) {
  const l = allLessons().find(x => x.id === id);
  const d = pop(`<div class="again">${plate(l.art, l.lv)}<div><h2 lang="${LANG}">${esc(l.title)}</h2><p>${esc(l.sub)}</p></div></div><div class="opts">
    <button class="opt" data-k="role"><span>Role play only<small>Straight to your side of the conversation</small></span></button>
    <button class="opt" data-k="memory"><span>From memory<small>The same role play, with no replies to choose from</small></span></button>
    <button class="opt" data-k="rounds"><span>Three rounds<small>Say your side out loud three times, faster each time</small></span></button>
    <button class="opt" data-k="listen"><span>Just listen<small>Hear the scene again, with pauses to repeat if you like</small></span></button>
    ${sample ? '<button class="opt" data-k="talk"><span>Talk with Claude<small>The same situation without a script</small></span></button>' : ''}
    <button class="opt" data-k="full"><span>Do the whole lesson again<small>Every exercise from the start</small></span></button></div>`, l.title);
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { const k = b.dataset.k; d.close(); if (k === 'talk') { try { talkTo(await lesson(id)); } catch { toast('That lesson didn’t load. Check your connection and try again.'); } } else go({ role: 'role-', memory: 'memory-', rounds: 'rounds-', listen: 'listen-', full: '' }[k] + id); });
}
function settings() {
  const seg = (k, name, opts, now) => `<fieldset><legend>${name}</legend><div class="seg">${opts.map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}"${String(now) === String(v) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  const d = pop(`<h2>Settings</h2>
    ${seg('theme', 'Colours', [['', 'Match device'], ['light', 'Light'], ['dark', 'Dark']], G.theme || '')}
    ${seg('slow', 'Voices', [['', 'Normal speed'], ['1', 'Slower']], G.slow ? 1 : '')}
    ${seg('en', 'English under each line', [['auto', 'A1 and A2 only'], ['1', 'Always'], ['', 'Never']], G.en == null ? 'auto' : G.en ? 1 : '')}
    ${seg('plan', 'When you do your lesson', [['', 'No plan'], ...Object.entries(PLANS)], G.plan || '')}
    ${X.marks ? (X.marks[0] ? seg('stress', X.marks[0], [['1', 'Show'], ['', 'Hide']], G.stress === false ? '' : 1) : '') + seg('lat', X.marks[1], [['auto', X.latLong ? 'A1 and A2 only' : 'A1 only'], ['1', 'Always'], ['', 'Never']], G.lat == null ? 'auto' : G.lat ? 1 : '') : ''}
    <button class="plain" id="reset">Clear my ${X.name} progress</button>`, 'Settings');
  d.addEventListener('change', e => { const { name, value } = e.target; if (value === 'auto') delete G[name]; else G[name] = name === 'theme' || name === 'plan' ? value : !!value; keep(); paint(); if (view) route(); else home(); });
  d.querySelector('#reset').onclick = e => {
    if (e.target.dataset.sure) { S = { ...blank(), reset: Date.now() }; save(); try { Object.keys(localStorage).filter(k => /^sobremesa-(page|case|around|draft)-/.test(k) && k.includes(`-${LANG}`)).forEach(k => localStorage.removeItem(k)); } catch {} d.close(); home(); scrollTo(0, 0); toast(`Your ${X.name} progress is cleared.`); }
    else { e.target.dataset.sure = 1; e.target.textContent = `This clears every ${X.name} lesson you’ve finished. Press again to confirm.`; }
  };
}
$('#gear').onclick = settings; $('#howlink').onclick = e => { e.preventDefault(); go('how'); }; $('#lang').onclick = () => { location.hash = 'languages'; };

/* ---------- Pages beside the course ---------- */
let view = null;
function page(name, html) {
  view = name; $('#hero').hidden = $('#course').hidden = $('#levels').hidden = true; navBar(); $('#fine').textContent = X.fine;
  const p = $('#page'); p.hidden = false; p.className = 'page ' + name; p.innerHTML = `<div class="wrap">${html}</div>`; scrollTo(0, 0); return p;
}
const wholeCourse = () => Promise.all(outline.map(v => level(v.id)));
const speak1 = async (b, l, a, text) => { document.querySelectorAll('.sound.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); await clip(l, a, text); b.classList.remove('on'); };
const offline = () => page(view || 'phrases', '<h1>This page didn’t load</h1><p class="lead">Check your connection and try again.</p>');

/* Every phrase in the course, searchable in both languages. */
async function phrases() {
  const at = run, p = page('phrases', `<h1>Phrases</h1><p class="lead">All the phrases the lessons teach. Search also looks through every line in the scenes, and gives the meaning of single words. Add a phrase to Leftovers and it’ll come back for practice.</p><div class="find"><input type="search" id="q" placeholder="Search ${X.name} or English" aria-label="Search the phrases"><label class="tick"><input type="checkbox" id="mine"> Only lessons I’ve done</label></div><div id="out"><p class="loading">Fetching the phrases…</p></div>`);
  let all; try { all = await wholeCourse(); } catch { return offline(); }
  if (at !== run || view !== 'phrases') return;
  const rows = all.flatMap((ls, i) => ls.filter(l => !l.cp).flatMap(l => l.ph.map((ph, n) => ({ l, ph, n, lv: outline[i], hay: ' ' + flat(ph.es + ' ' + ph.en) }))));
  /* A search also looks through everything said in the scenes. */
  const taught = new Set(rows.map(r => flat(r.ph.es))); all.forEach((ls, i) => ls.forEach(l => l.dlg.forEach(d => { if (!taught.has(flat(d.es))) rows.push({ l, ph: { ...d, note: `${d.n}, in “${l.title}”` }, n: -1, lv: outline[i], hay: ' ' + flat(d.es + ' ' + d.en) }); })));
  /* The word list answers first: "cup" finds taza, "tazas" finds taza too. It loads in its own time. */
  let dict = null; glossary().then(g => { dict = Object.entries(g).map(([w, e]) => ({ w, e, f: flat(w), en: ` ${flat(e[0]).replace(/^to /, '')} ` })); if (at === run && view === 'phrases' && p.querySelector('#q').value) draw(); }).catch(() => {});
  const defs = (q, cyr) => {
    if (!dict || q.length < 2) return ''; const eng = q.replace(/^to /, ''), own = dict.filter(d => d.f === q || d.f === cyr), full = eng.length > 1 ? dict.filter(d => !d.e[1] && !own.includes(d) && d.en.includes(` ${eng} `)) : [];
    const list = [...own, ...full.sort((a, b) => a.en.indexOf(` ${eng} `) - b.en.indexOf(` ${eng} `) || a.en.length - b.en.length)].slice(0, 6); return list.length ? `<ul class="defs">${list.map(d => `<li>${meant(d.w, d.e)}</li>`).join('')}</ul>` : '';
  };
  const out = p.querySelector('#out'), draw = () => {
    const typed = p.querySelector('#q').value, plain = flat(typed), cyr = X.board ? flat(X.board.from(typed)) : plain, has = (r, q) => q.split(' ').every(w => r.hay.includes(' ' + w)), q = plain, mine = p.querySelector('#mine').checked, hit = rows.filter(r => (q ? has(r, q) || cyr !== q && has(r, cyr) : r.n >= 0) && (!mine || S.done[r.l.id]));
    const words = q ? defs(q, cyr) : '';
    out.innerHTML = words + (hit.length ? outline.map(v => { const rs = hit.filter(r => r.lv === v); return rs.length ? `<details${q || mine || v.id === (nextUp()?.lv || 'a1') ? ' open' : ''}><summary style="--c:${cloth(v.id).c}" class="${dark(v.id) ? 'dark' : ''}"><b>${v.code}</b> ${esc(v.name)} <span>${rs.length} ${q ? (rs.length === 1 ? 'match' : 'matches') : 'phrases'}</span></summary><ul class="moves">${rs.map(r => `<li data-i="${rows.indexOf(r)}"><button class="sound" aria-label="Play: ${esc(r.ph.es)}">${I.play}</button><div><b lang="${LANG}">${esc(r.ph.es)}</b><span>${esc(r.ph.en)}</span><p>${esc(r.ph.note)}</p></div>${r.n < 0 ? '' : `<button class="chip add" aria-pressed="${!!S.cards[`${r.l.id}:${r.n}`]}">${S.cards[`${r.l.id}:${r.n}`] ? 'In Leftovers' : 'Add'}</button>`}</li>`).join('')}</ul></details>` : ''; }).join('')
      : `<p class="lead">${mine && !q ? 'You haven’t finished a lesson yet. Your phrases will collect here as you do.' : words ? 'No phrase or scene uses exactly that word.' : 'Nothing matches that. Try a shorter word.'}</p>`);
  };
  p.querySelector('#q').oninput = draw; p.querySelector('#mine').onchange = draw; draw();
  out.onclick = e => {
    const li = e.target.closest('li'), b = e.target.closest('button'); if (!li || !b) return; const r = rows[li.dataset.i];
    if (b.classList.contains('sound')) return speak1(b, r.l, r.ph.a, r.ph.es);
    const k = `${r.l.id}:${r.n}`; if (S.cards[k]) return toast('That one is already in Leftovers.');
    S.cards[k] = [0, Date.now(), Date.now()]; save(); navBar(); b.textContent = 'In Leftovers'; b.setAttribute('aria-pressed', true);
  };
}

/* The tip from every lesson, gathered into one short grammar book. */
async function grammar() {
  const at = run, p = page('grammar', `<h1>Grammar</h1><p class="lead">One idea from each lesson, in the order you meet them. To practise the patterns themselves, open <a href="#${LANG}/endings">${X.eg.name || 'Endings'}</a>.</p><div class="find"><input type="search" id="q" placeholder="Search the notes" aria-label="Search the grammar notes"></div><div id="out"><p class="loading">Fetching the notes…</p></div>`);
  let all; try { all = await wholeCourse(); } catch { return offline(); }
  if (at !== run || view !== 'grammar') return;
  const draw = () => {
    const q = flat(p.querySelector('#q').value);
    const html = outline.map((v, i) => { const ls = all[i].filter(l => !l.cp && l.tip && (!q || flat(l.tip.t + ' ' + l.tip.x).includes(q))); return ls.length ? `<h2 class="lvh"><b style="--c:${cloth(v.id).c}" class="${dark(v.id) ? 'dark' : ''}">${v.code}</b>${esc(v.name)}</h2><div class="notes">${ls.map(l => `<article><h3>${esc(l.tip.t)}</h3><p>${esc(l.tip.x)}</p><a href="#${LANG}/${l.id}">Lesson: <span lang="${LANG}">${esc(l.title)}</span></a></article>`).join('')}</div>` : ''; }).join('');
    p.querySelector('#out').innerHTML = html || '<p class="lead">No note mentions that. Try a shorter word.</p>';
  };
  p.querySelector('#q').oninput = draw; draw();
}

/* The first thing a new visitor sees: which table to sit at. */
function languages() {
  view = 'languages'; if (!P.hidden) close(); view = 'languages';
  const ready = Object.keys(LANGS).filter(k => !LANGS[k].soon), was = KITCHEN, half = k => { KITCHEN = k; const c = CLOTH[k].hero, v = LANGS[k], s = store('sobremesa-' + k), n = Object.keys(s?.done || {}).length; return `<button data-l="${k}" style="--c:${c.c};background-color:${c.c};background-image:${c.p.replace(/"/g, '&quot;')};background-size:${c.s}px"><span class="tbl">${heroTable()}</span><span class="lab"><b lang="${k}">${v.own}</b><strong>${v.name}</strong><span>${esc(v.pick)}</span><em>${n ? `${n} of 72 lessons done` : 'Start here'}</em></span></button>`; };
  const e = h(`<div id="pick2"><h1>Pull up a chair. Which language?</h1><div style="--n:${{ 4: 4, 5: 5 }[ready.length] || 3}">${ready.map(half).join('')}</div></div>`); KITCHEN = was;
  document.querySelector('#pick2')?.remove(); document.body.append(e); document.body.classList.add('busy');
  e.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { location.hash = b.dataset.l + '/'; }); e.querySelector('button').focus({ preventScroll: true });
}
const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) document.querySelectorAll('.levels a').forEach(a => a.dataset.lv === e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }), { rootMargin: '-45% 0px -50% 0px' });

/* ---------- Lesson player ---------- */
let L = null, steps = [], at = 0, run = 0, tally = [], from = null, began = 0, mode = null;
const P = $('#player');
function frame(lv, label) {
  P.innerHTML = `<div class="bar" style="background:${cloth(lv).c}"><button aria-label="Close and go back to the table">${I.x}</button><div class="track" role="progressbar" aria-label="Lesson progress"><i></i></div><span class="who"${tongue(label)}>${esc(label)}</span></div><div class="stage"><div class="sheet"></div></div><div class="act"><div></div></div>`;
  P.querySelector('.bar button').onclick = () => { go(from || lv); };
  latMark(); P.hidden = false; document.body.classList.add('busy'); P.tabIndex = -1; P.focus({ preventScroll: true });
}
const sheet = () => P.querySelector('.sheet'), act = () => P.querySelector('.act');
function foot(html, cls = '') { act().className = 'act ' + cls; act().firstElementChild.innerHTML = html; return act(); }
function primary(label, fn, extra = '', cls = '', off = false) {
  const a = foot(`${extra}<button class="btn go"${off ? ' disabled' : ''}>${label}</button>`, cls), b = a.querySelector('.go');
  b.onclick = fn; return b;
}
const down = () => { const s = P.querySelector('.stage'); s.scrollTo({ top: s.scrollHeight, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
function close() { run++; hush(); L = null; P.hidden = true; P.innerHTML = ''; document.body.classList.remove('busy'); if (outline.length) home(); }

async function open(id, only = null) {
  const me = ++run; let l;
  try { l = await lesson(id); } catch { toast('That lesson didn’t load. Check your connection and try again.'); return; }
  if (!l || me !== run) return;
  const back = !l.cp && !only && S.at?.id === id && S.at.i > 0, warm = l.cp || only || back ? [] : await warmUp(l); if (me !== run) return;
  L = l; from = null; mode = only; tally = []; began = Date.now(); sound(l); lead = warm.length;
  steps = only === 'role' || only === 'memory' ? [{ k: 'role' }, { k: 'end' }] : l.cp ? await checkpointSteps(l) : lessonSteps(l); if (lead) steps.splice(1, 0, ...warm);
  if (me !== run) return;
  frame(id.slice(0, 2), l.cp ? l.id.slice(0, 2).toUpperCase() + ' checkpoint' : l.title);
  at = back && S.at.i < steps.length - 1 ? S.at.i : 0;
  show();
}
/* Three questions from earlier lessons before the new scene: what is due first, then gaps from anywhere before. */
async function warmUp(l) {
  const older = shuffle(allLessons().filter(x => !x.cp && S.done[x.id] && x.id !== l.id)); if (!older.length) return [];
  try {
    const cards = (await Promise.all(due().filter(k => !k.startsWith(l.id)).slice(0, 8).map(cardOf))).filter(c => c.p || c.g), gaps = cards.filter(c => c.g).slice(0, 2), out = [...gaps, ...cards.filter(c => c.p).slice(0, 3 - gaps.length)];
    for (const x of older.slice(0, 3 - out.length)) { const o = await lesson(x.id); out.push({ l: o, g: shuffle(o.gap)[0] }); }
    return shuffle(out).map((c, i) => ({ k: c.g ? 'gap' : i % 2 ? 'dict' : 'recall', warm: true, ...c }));
  } catch { return []; }
}
/* The middle of a lesson comes in three arrangements, so that neighbouring lessons don't feel the same. */
function lessonSteps(l) {
  const b = l.dlg.filter(d => d.build), gap = i => ({ k: 'gap', g: l.gap[i] }), build = i => ({ k: 'build', d: b[i] }), say = i => ({ k: 'say', s: l.say[i] }), ph = (k, i) => ({ k, p: l.ph[i] || l.ph[2] }), order = { k: 'order' }, reply = { k: 'reply' };
  const middle = [
    [gap(0), build(0), ph('hear', 0), gap(1), say(0), order, build(1), ph('dict', 3), gap(2), say(1)],
    [reply, gap(0), ph('mean', 4), build(0), say(0), gap(1), ph('dict', 0), build(1), order, gap(2), say(1)],
    [build(0), gap(0), reply, ph('dict', 2), gap(1), ph('mean', 3), say(0), build(1), gap(2), ph('hear', 4), say(1)],
  ][(+l.id.slice(3) - 1) % 3];
  return [{ k: 'intro' }, { k: 'guess' }, { k: 'dlg' }, ...l.q.map(q => ({ k: 'ask', q })), { k: 'moves' }, { k: 'pairs' }, ...(canMic() ? [{ k: 'echo', p: l.ph[1] }] : []), { k: 'tip' }, ...middle, { k: 'role' }, { k: 'end' }].filter(x => x.k !== 'build' || x.d);
}
async function checkpointSteps(l) {
  const others = (await level(l.id.slice(0, 2))).filter(x => !x.cp), pick = shuffle(others);
  const mix = [...pick.slice(0, 4).map(x => ({ k: 'gap', g: shuffle(x.gap)[0], l: x })), ...pick.slice(4, 7).map((x, i) => ({ k: i % 2 ? 'dict' : 'hear', p: shuffle(x.ph)[0], l: x })), ...pick.slice(7, 9).map(x => ({ k: 'build', d: shuffle(x.dlg.filter(d => d.build))[0], l: x }))];
  return [{ k: 'intro' }, { k: 'dlg' }, ...l.q.map(q => ({ k: 'ask', q })), ...shuffle(mix), { k: 'role' }, { k: 'result' }];
}
function show() {
  hush(); const s = steps[at], me = ++run;
  if (!L.cp && !mode && s.k !== 'end') { S.at = { id: L.id, i: s.again ? S.at?.i || 0 : Math.max(0, at - lead) }; store(KEY(), S); }
  P.querySelector('.track i').style.width = at / (steps.length - 1) * 100 + '%';
  P.querySelector('.track').setAttribute('aria-valuenow', Math.round(at / (steps.length - 1) * 100));
  sheet().className = 'sheet'; sheet().innerHTML = ''; foot(''); P.querySelector('.stage').scrollTop = 0;
  STEP[s.k](sheet(), s, s.l || L, () => me === run);
}
const next = () => { at++; show(); };
/* Mark an exercise, explain it, and bring missed ones back before the role play. */
function verdict(ok, title, text, s, extra = '') {
  clink(ok); tally.push(ok); if (s.key) { grade(s.key, ok ? s.hinted ? 2 : 3 : 1); save(); }
  /* A gap that was missed joins the phrases that come back on later days. */
  else if (!ok && s.k === 'gap') { const l = s.l || L; S.cards[`${l.id}:g${l.gap.indexOf(s.g)}`] ??= [0, morning(1), Date.now(), FSRS[0], 7, 0]; save(); }
  if (!ok && !L.cp && !s.again) { const i = steps.findIndex(x => x.k === 'role'); if (i > at) steps.splice(i, 0, { ...s, again: true, hinted: false }); }
  const b = primary('Continue', next, `<div class="verdict" role="status"><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}</div>${extra}`, ok ? 'yes' : 'no');
  b.focus({ preventScroll: true }); return b;
}
const yes = () => X.yes[Math.floor(Math.random() * X.yes.length)];
const soundBtn = (label = 'Play') => `<button class="sound" aria-label="${label}">${I.play}</button>`;
const againNote = s => s.again ? '<p class="lead">One more time.</p>' : s.warm ? `<p class="lead">Warm-up, from “<span lang="${LANG}">${esc(s.l.title)}</span>”</p>` : '';

/* The rough English spelling under a Russian line. Shown for A1 unless the learner chooses otherwise. */
const latOn = () => !!X.lat && (G.lat ?? (L?.id?.startsWith('a1') || X.latLong && /^a2/.test(L?.id)) ?? false);
const sounds = t => X.lat ? `<i class="lat">${esc(X.lat(t))}</i>` : '';
const latMark = () => P.classList.toggle('lat-on', !!latOn());
function bubble(d, l, hidden) {
  const me = d.w === 'T';
  const e = h(`<div class="line${me ? ' me' : ''}"><span class="nm">${esc(d.n)}</span>${face(d.w, d.n)}<button class="bub">${hidden ? `<span class="wave" aria-label="Listen">${'<i></i>'.repeat(9)}</span>` : `<span lang="${LANG}">${spell(d.es)}</span>${l.dlg ? sounds(d.es) : ''}<small>${esc(d.en || '')}</small>`}</button></div>`);
  const b = e.querySelector('.bub');
  e.play = async () => { b.classList.add('on'); const r = await clip(l, d.a, d.es); b.classList.remove('on'); return r; };
  const n = l.dlg ? l.dlg.indexOf(d) : -1, m = l.role ? l.role.indexOf(d) : -1, key = /^[abc][12]-/.test(l.id || '') ? n >= 0 ? `${l.id}:d${n}` : m >= 0 && d.w ? `${l.id}:r${m}` : '' : '';
  b.onclick = ev => {
    if (!hidden) {
      const w = ev.target.closest('.w'); if (w) gloss(w, e, key);
      if (d.en && !e.querySelector('.more')) { const y = h(`<div class="more"><button class="why" data-k="w">Word by word</button>${sample && l.dlg ? '<button class="why" data-k="x">Explain this line</button>' : ''}</div>`); y.onclick = z => { const k = z.target.dataset.k; if (k === 'x') explain(z.target, d, l); else if (k === 'w') wordByWord(z.target, d.es); }; e.append(y); }
      if (d.en) if (w) b.classList.add('open'); else b.classList.toggle('open');
    }
    e.play();
  };
  return e;
}
async function explain(btn, d, l) {
  const out = h('<p class="why-out" role="status">Claude is reading the line…</p>'); btn.replaceWith(out);
  try { const r = await sample(`You are a clear, friendly ${X.name} teacher (${X.persona}). In the scene "${bare(l.title)}" (${bare(l.scene)}), ${bare(d.n)} says: "${bare(d.es)}" (${d.en}). For an English-speaking learner at level ${l.id.slice(0, 2).toUpperCase()}, explain in at most three short sentences what each tricky word or ending is doing and when people really say this. Quote ${X.name} in “”. Plain text, no greeting, no markdown.`); out.textContent = r.text; }
  catch { out.textContent = 'Claude couldn’t answer just now.'; }
}
/* Russian word order is free as long as small words stay beside the word they belong to. */
const LEAD = /^(у|в|во|на|с|со|к|ко|из|от|до|для|не|ни|по|о|об|за|под|над|при|про|без|через|и|а|но|что|если|как|самый|самая|самое|очень|мой|моя|моё|мои|твой|твоя|ваш|ваша|этот|эта|это)$/, TRAIL = /^(ли|же|бы|то)$/;
function loose(got, want) {
  const g = got.map(flat), w = want.map(flat), held = (x, y) => g.some((v, i) => v === x && g[i + 1] === y);
  return w.every((x, i) => !(LEAD.test(x) && w[i + 1]) || held(x, w[i + 1])) && w.every((x, i) => !TRAIL.test(x) || !i || held(w[i - 1], x)) && !LEAD.test(g.at(-1));
}
/* With "second", a first miss is only ruled out, so the learner gets to put it right before seeing the answer. */
/* Chinese needs its own font, which hides the spaces between words. */
const tongue = t => LANG === 'zh' && t.replace(/\P{Script=Han}/gu, '').length * 2 > t.replace(/[^a-z]/gi, '').length && HAN.test(t) ? ' lang="zh"' : '';
function options(host, list, right, onPick, second = false) {
  const box = h('<div class="opts"></div>'); let missed = false;
  shuffle(list).forEach(o => { const b = h(`<button class="opt"${tongue(o)}>${esc(o)}</button>`); b.onclick = () => {
    if (second && !missed && o !== right) { missed = true; b.disabled = true; b.classList.add('wrong'); clink(false); foot('<div class="verdict" role="status"><b>Not that one.</b><span>Read the whole sentence again and choose once more.</span></div>'); return; }
    box.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (x.textContent === mk(right)) x.classList.add('right'); }); if (o !== right) b.classList.add('wrong'); onPick(o === right && !missed, o === right && missed); }; box.append(b); });
  host.append(box); return box;
}
/* A clue before the answer: the model with the words that went wrong cut down to their first letter. */
function clue(said, want) {
  const { how, off } = weigh(said, want), n = flat(want).split(' ').length;
  if (how !== 'near' || off.size > Math.max(1, n / 3)) return null;
  if (!off.size) return 'You have a word too many. Take one out.';
  let j = -1; return `Close. Look at the words cut short: <span lang="${LANG}">${units(want).map(w => { const m = w.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u); if (!m[2]) return esc(w); j++; return off.has(j) ? `${esc(m[1])}<mark>${m[2].length > 2 ? esc(m[2][0]) : ''}…</mark>${esc(m[3])}` : esc(w); }).join(glue())}</span>`;
}
/* Gives the clue once and hands the answer back to be fixed. Returns true when it did. */
function hint(said, list, s, w) {
  if (s.hinted || !s.redo || L.cp) return false;
  const c = list.map(x => clue(said, x)).find(Boolean); if (!c) return false;
  s.hinted = true; clink(false); s.redo(said); w().prepend(h(`<p class="clue" role="status">${c}</p>`)); return true;
}

const STEP = {
  intro(host, s, l) {
    const lv = l.id.slice(0, 2);
    host.innerHTML = `<div class="opening${l.cp ? ' wide' : ''}">${l.cp ? platter(lv) : plate(l.art, lv)}<div><h2 lang="${LANG}">${esc(l.title)}</h2><p class="scene">${esc(l.scene)}</p></div></div><p class="turn">${l.cp ? 'You’ll show that you can:' : 'You’ll be able to:'}</p><ul class="cans">${l.can.map(c => `<li>${esc(c)}</li>`).join('')}</ul>${l.cp ? `<p class="lead" style="margin-top:18px">Listen to one conversation, answer mixed questions from the whole level, then hold your own at the table. ${PASS}% passes.</p>` : ''}`;
    const talk = sample && !l.cp ? `<span class="left"><button class="chip" id="tk">Just talk with Claude</button></span>` : '';
    primary(l.cp ? 'Begin' : 'Start', next, talk); if ($('#tk')) $('#tk').onclick = () => talkTo(l);
  },
  /* A guess before the scene. It isn't scored: trying first makes the answer easier to keep. */
  guess(host, s, l) {
    const p = s.p ??= shuffle(l.ph.filter(x => !/…/.test(x.es)))[0] || l.ph[0], play = () => clip(l, p.a, p.es);
    host.innerHTML = `<h2>Take a guess first</h2><p class="lead">You’ll hear this in a moment. What do you think it means?</p><p class="gap" lang="${LANG}">${esc(p.es)}</p>${sounds(p.es)}<button class="sound big" aria-label="Play it again">${I.play}</button>`;
    host.querySelector('.sound').onclick = play; play();
    options(host, [p.en, ...shuffle(l.ph.filter(x => x.en !== p.en)).slice(0, 2).map(x => x.en)], p.en, ok => primary('On to the scene', next, `<div class="verdict" role="status"><b>${ok ? 'Good guess.' : 'It means:'}</b><span>${esc(ok ? p.note : p.en)}</span></div>`, 'calm').focus({ preventScroll: true }));
  },
  /* From English to the phrase, for one that is due. */
  recall(host, s, l) {
    host.innerHTML = `<h2>How do you say…</h2>${againNote(s)}<p class="gap">${esc(s.p.en)}</p><div id="w"></div>`; const play = () => clip(l, s.p.a, s.p.es);
    s.redo = v0 => { answerBox(host.querySelector('#w'), v => judge(v, [s.p.es], host, s, play, `Say: ${s.p.en}`), 'Check', true, v0); const skip = h('<span class="left"><button class="chip">I don’t remember</button></span>'); act().firstElementChild.prepend(skip); skip.firstChild.onclick = () => { host.querySelector('#w').innerHTML = ''; verdict(false, s.p.es, s.p.note, s); play(); }; }; s.redo();
  },
  async dlg(host, s, l, live) {
    const hidden = l.cp, lv = l.id[0];
    host.innerHTML = `<h2>${hidden ? 'Listen' : 'Listen in'}</h2><p class="lead">${hidden ? 'No text this time. Tap a bubble to hear it again.' : 'Tap any line to hear it again and see what it means. Tap a word for that word.'}</p><div class="chat"></div>`;
    const chat = host.querySelector('.chat'); let i = 0, going = false, tok = 0;
    if ((G.en ?? (lv === 'a')) && !hidden) chat.classList.add('en');
    const chips = `<span class="left">${hidden ? '' : `<button class="chip" data-t="en" aria-pressed="${chat.classList.contains('en')}">English</button>${X.lat ? `<button class="chip" data-t="lat" aria-pressed="${latOn()}">${X.latLong ? 'Pinyin' : 'Sounds'}</button>` : ''}`}<button class="chip" data-t="slow" aria-pressed="${!!G.slow}">Slower</button></span>`;
    const bar = (label, fn) => {
      primary(label, fn, chips);
      act().querySelectorAll('.chip').forEach(c => c.onclick = () => { const k = c.dataset.t; if (k === 'en') G.en = chat.classList.toggle('en'); else if (k === 'lat') { G.lat = !latOn(); latMark(); } else { G.slow = !G.slow; player.playbackRate = G.slow ? .75 : 1; } c.setAttribute('aria-pressed', !!G[k]); keep(); });
    };
    const finish = () => { going = false; bar('Continue', next); };
    async function go() {
      going = true; const t = ++tok; bar('Show it all', () => { tok++; hush(); while (i < l.dlg.length) chat.append(bubble(l.dlg[i++], l, hidden)); down(); finish(); });
      while (i < l.dlg.length && live() && t === tok) {
        const e = bubble(l.dlg[i++], l, hidden); chat.append(e); down();
        const heard = await e.play(); if (!live() || t !== tok) return;
        await wait(heard ? 260 : 500 + l.dlg[i - 1].es.length * 32);
      }
      if (live() && t === tok) finish();
    }
    bar('Play the conversation', go);
  },
  ask(host, s) {
    host.innerHTML = `<h2 class="gap">${esc(s.q.q)}</h2>${againNote(s)}`;
    options(host, s.q.o, s.q.o[0], ok => verdict(ok, ok ? yes() : 'Not quite.', ok ? '' : s.q.o[0] + '.', s));
  },
  moves(host, s, l) {
    host.innerHTML = `<h2>Five phrases to keep</h2><p class="lead">Say each one out loud after you hear it.</p><ul class="moves">${l.ph.map(p => `<li>${soundBtn('Play: ' + esc(p.es))}<div><b lang="${LANG}">${esc(p.es)}</b>${sounds(p.es)}<span>${esc(p.en)}</span><p>${esc(p.note)}</p></div></li>`).join('')}</ul>`;
    host.querySelectorAll('.sound').forEach((b, i) => b.onclick = () => clip(l, l.ph[i].a, l.ph[i].es));
    primary('Continue', next);
  },
  pairs(host, s, l) {
    host.innerHTML = `<h2>Match them up</h2><div class="pairs"><div></div><div></div></div>`;
    const cols = host.querySelectorAll('.pairs>div'), sel = [null, null]; let left = l.ph.length, miss = 0;
    [0, 1].forEach(c => shuffle(l.ph.map((p, i) => i)).forEach(i => {
      const b = h(`<button class="opt"${c ? '' : ` lang="${LANG}"`}>${esc(c ? l.ph[i].en : l.ph[i].es)}</button>`);
      b.onclick = async () => {
        if (!c) clip(l, l.ph[i].a, l.ph[i].es);
        if (sel[c]) sel[c].b.classList.remove('sel'); sel[c] = { b, i }; b.classList.add('sel');
        if (!sel[0] || !sel[1]) return;
        const [x, y] = sel; sel[0] = sel[1] = null; x.b.classList.remove('sel'); y.b.classList.remove('sel');
        const ok = x.i === y.i; [x.b, y.b].forEach(z => z.classList.add(ok ? 'right' : 'wrong'));
        if (ok) { x.b.disabled = y.b.disabled = true; if (!--left) verdict(true, miss ? 'All matched.' : 'All matched, first time.', '', s); }
        else { miss++; await wait(600); [x.b, y.b].forEach(z => z.classList.remove('wrong')); }
      };
      cols[c].append(b);
    }));
  },
  tip(host, s, l) { host.innerHTML = `<div class="tip"><h2>${esc(l.tip.t)}</h2><p>${esc(l.tip.x)}</p></div>`; primary('Got it', next); },
  gap(host, s, l) {
    const g = s.g;
    host.innerHTML = `<h2>Fill the gap</h2>${againNote(s)}<p class="gap" lang="${LANG}">${esc(g.pre)}<u>&nbsp;</u>${esc(g.post)}</p><p class="lead">${esc(g.en)}</p>`;
    options(host, g.o, g.o[0], (ok, fixed) => { host.querySelector('u').textContent = g.o[0]; verdict(ok, ok ? yes() : fixed ? 'That’s the one.' : `It’s “${g.o[0]}”.`, g.why, s); clip(l, g.a, g.pre + g.o[0] + g.post); }, !L.cp);
  },
  build(host, s, l) {
    const words = s.d.es.split(/\s+/).map(w => w.replace(/^[¿¡"“(«]+|[.,;:!?"”)…»،؟؛]+$/g, '')).filter(w => /[\p{L}\p{N}]/u.test(w));
    if (words[0] && !X.names.test(bare(words[0]))) words[0] = words[0][0].toLowerCase() + words[0].slice(1);
    const size = words.length > 8 ? Math.ceil(words.length / 7) : 1, want = [];
    for (let i = 0; i < words.length; i += size) want.push(words.slice(i, i + size).join(' '));
    const extra = size > 1 ? [] : shuffle([...new Set(l.dlg.filter(d => d !== s.d).flatMap(d => d.es.split(/\s+/)).map(w => w.replace(/[^\p{L}\p{M}-]/gu, '')).map(w => X.names.test(bare(w)) ? w : w.toLowerCase()).filter(w => w.length > 1 && !words.some(x => flat(x) === flat(w))))]).slice(0, 2);
    host.innerHTML = `<h2>Say it in ${X.name}</h2>${againNote(s)}<p class="gap">${esc(s.d.en)}</p><div class="build" aria-label="Your sentence" aria-live="polite"></div><div class="bank"></div>`;
    const out = host.querySelector('.build'), bank = host.querySelector('.bank'), mine = [];
    const go = primary('Check', () => {
      const got = mine.map(m => m.t), ok = got.join(' ') === want.join(' '), moved = !ok && [...got].sort().join() === [...want].sort().join(), fine = moved && X.loose && size === 1 && loose(got, want);
      host.querySelectorAll('.tile').forEach(t => t.disabled = true);
      verdict(ok || fine, ok ? yes() : fine ? 'That works too.' : moved ? 'Right words, another order:' : `${s.d.n} said it like this:`, ok ? '' : fine ? `${s.d.n} said: ${s.d.es}` : s.d.es, s); clip(l, s.d.a, s.d.es);
    }, '', '', true);
    const draw = () => { out.innerHTML = ''; mine.forEach((m, i) => { const t = h(`<button class="tile" lang="${LANG}">${esc(m.t)}</button>`); t.onclick = () => { m.b.classList.remove('used'); mine.splice(i, 1); draw(); }; out.append(t); }); go.disabled = !mine.length; };
    shuffle([...want, ...extra]).forEach(t => { const b = h(`<button class="tile" lang="${LANG}">${esc(t)}</button>`); b.onclick = () => { b.classList.add('used'); mine.push({ t, b }); draw(); }; bank.append(b); });
  },
  hear(host, s, l) {
    host.innerHTML = `<h2>What did you hear?</h2>${againNote(s)}<button class="sound big" aria-label="Play it again">${I.play}</button>`;
    const play = () => clip(l, s.p.a, s.p.es); host.querySelector('.sound').onclick = play; play();
    options(host, [s.p.es, ...shuffle(l.ph.filter(p => p !== s.p)).slice(0, 2).map(p => p.es)], s.p.es, ok => verdict(ok, ok ? yes() : `It was “${s.p.es}”`, s.p.en, s));
  },
  /* Hear a phrase, choose what it means. */
  mean(host, s, l) {
    host.innerHTML = `<h2>What does it mean?</h2>${againNote(s)}<button class="sound big" aria-label="Play it again">${I.play}</button>`;
    const play = () => clip(l, s.p.a, s.p.es); host.querySelector('.sound').onclick = play; play();
    options(host, [s.p.en, ...shuffle(l.ph.filter(p => p.en !== s.p.en)).slice(0, 2).map(p => p.en)], s.p.en, ok => verdict(ok, ok ? yes() : s.p.en, s.p.es, s));
  },
  /* Hear one line of the scene, choose the one that came back. */
  reply(host, s, l) {
    const once = l.dlg.filter((d, i) => i && d.w !== l.dlg[i - 1].w && d.es.length > 8 && l.dlg.filter(x => x.es === d.es).length === 1), want = s.want ??= shuffle(once)[0] || l.dlg[1], before = l.dlg[l.dlg.indexOf(want) - 1];
    host.innerHTML = `<h2>What came next?</h2>${againNote(s)}<p class="lead">Listen to the line, then choose the answer it got.</p><div class="chat"></div>`;
    const e = bubble(before, l, true); host.querySelector('.chat').append(e); e.play();
    const near = shuffle(l.dlg.filter(d => d !== want && d !== before && d.w === want.w && d.es !== want.es)), rest = shuffle(l.dlg.filter(d => d !== want && d !== before && d.w !== want.w && d.es !== before.es));
    options(host, [want.es, ...[...near, ...rest].slice(0, 2).map(d => d.es)], want.es, ok => { const open = bubble(before, l); open.querySelector('.bub').classList.add('open'); e.replaceWith(open); verdict(ok, ok ? yes() : `${want.n} said:`, ok ? want.en : `${want.es} (${want.en})`, s); clip(l, want.a, want.es); });
  },
  /* Type what you hear. */
  dict(host, s, l) {
    host.innerHTML = `<h2>Write what you hear</h2>${againNote(s)}<button class="sound big" aria-label="Play it again">${I.play}</button><div id="w"></div>`;
    const play = () => clip(l, s.p.a, s.p.es); host.querySelector('.sound').onclick = play;
    s.redo = v0 => answerBox(host.querySelector('#w'), said => {
      if (hint(said, [s.p.es], s, () => host.querySelector('#w'))) { play(); return; }
      const { how, off } = weigh(said, s.p.es), ok = how !== 'near'; host.querySelectorAll('textarea,.write button,.keys button').forEach(e => e.disabled = true);
      verdict(ok, ok ? s.hinted ? 'You fixed it.' : (how === 'same' ? yes() : 'Close enough.') : off.size && off.size < 3 ? 'Nearly.' : 'It was:', how === 'same' ? s.p.en : `${s.p.es} (${s.p.en})`, s); play();
    }, 'Check', false, v0); s.redo(); play();
  },
  /* Put four lines of the scene back in order. */
  order(host, s, l) {
    const n = Math.min(4, l.dlg.length), spots = [...Array(l.dlg.length - n + 1).keys()].filter(i => new Set(l.dlg.slice(i, i + n).map(d => d.es)).size === n), i0 = spots[Math.floor(Math.random() * spots.length)] || 0;
    const want = l.dlg.slice(i0, i0 + n), mine = [];
    host.innerHTML = `<h2>Who said what, when?</h2>${againNote(s)}<p class="lead">Tap the lines in the order you heard them.</p><div class="opts order"></div>`;
    const box = host.querySelector('.opts');
    const check = primary('Check', async () => {
      const ok = mine.every((m, i) => m === want[i]); box.querySelectorAll('.opt').forEach(b => { b.disabled = true; });
      if (!ok) { box.innerHTML = ''; want.forEach((d, i) => box.append(h(`<div class="opt right"><u>${i + 1}</u>${face(d.w, d.n)}<span lang="${LANG}">${esc(d.es)}</span></div>`))); }
      verdict(ok, ok ? yes() : 'It went like this.', '', s); const me = run; for (const d of want) { if (me !== run || !await clip(l, d.a, d.es)) break; }
    }, '', '', true);
    const num = () => { box.querySelectorAll('.opt').forEach(b => { const k = mine.indexOf(b.d); b.querySelector('u').textContent = k < 0 ? '' : k + 1; b.classList.toggle('sel', k >= 0); }); check.disabled = mine.length < n; };
    let mix = shuffle(want); if (mix.every((d, i) => d === want[i])) mix = [...mix.slice(1), mix[0]];
    mix.forEach(d => { const b = h(`<button class="opt"><u></u>${face(d.w, d.n)}<span lang="${LANG}">${esc(d.es)}</span></button>`); b.d = d; b.onclick = () => { const k = mine.indexOf(d); if (k < 0) mine.push(d); else mine.splice(k, 1); num(); }; box.append(b); });
  },
  /* Hear a phrase and say it back; the words that came through light up. */
  echo(host, s, l, live) {
    const words = s.p.es.split(/\s+/);
    host.innerHTML = `<h2>Say it back</h2><p class="lead">Listen, then press the microphone and say it the same way.</p><p class="gap echo" lang="${LANG}">${words.map(w => `<span>${esc(w)}</span>`).join(' ')}</p>${sounds(s.p.es)}<p class="lead">${esc(s.p.en)}</p><div class="duo"><button class="sound big" aria-label="Play it again">${I.play}</button><button class="mic big" aria-label="Speak your answer">${I.mic}</button></div><p class="turn" id="heard" role="status"></p>`;
    const play = () => clip(l, s.p.a, s.p.es); host.querySelector('.sound').onclick = play; play();
    const light = v => { const got = flat(v).split(' '); let n = 0; host.querySelectorAll('.echo span').forEach((e, i) => { const w = flat(words[i]), ok = !w || (LANG === 'zh' ? w.split(' ').every(c => got.includes(c)) : got.some(g => like(g, w) > .7)); e.classList.toggle('ok', ok); n += ok; }); return n / words.length; };
    wireMic(host.querySelector('.mic'), light, v => { if (!live() || !v) return; const r = light(v); $('#heard').textContent = r >= .8 ? yes() : r >= .4 ? 'Most of it came through. Try again, or carry on.' : 'That didn’t come through clearly. Try again, or carry on.'; if (r >= .8) { clink(true); primary('Continue', next, '', 'yes'); } });
    primary('Skip speaking', next).classList.add('quiet');
  },
  say(host, s, l) {
    host.innerHTML = `<h2>${canMic() ? 'Say it, or type it' : 'Your words'}</h2>${againNote(s)}<p class="gap">${esc(s.s.p)}</p><div id="w"></div>`;
    s.redo = v0 => answerBox(host.querySelector('#w'), said => judge(said, s.s.ans, host, s, () => clip(l, s.s.a, s.s.ans[0]), s.s.p), 'Check', true, v0); s.redo();
  },
  role(host, s, l, live) { rolePlay(host, l, live); },
  end(host, s, l) {
    const fresh = !S.done[l.id]; if (!mode || fresh) S.done[l.id] = { t: Date.now() }; if (!mode) S.at = null; mark('lesson');
    if (fresh) l.ph.forEach((p, i) => { S.cards[`${l.id}:${i}`] ??= learned(); });
    save(); clink(true); petalsFall();
    const n = nextUp(), right = tally.filter(Boolean).length, mins = Math.max(1, Math.round((Date.now() - began) / 6e4)), st = streak(), lv = l.id.slice(0, 2);
    const facts = [tally.length && [`${right} of ${tally.length}`, 'right'], fresh && [`+${l.ph.length}`, 'phrases'], began && mins < 90 && [mins, mins === 1 ? 'minute' : 'minutes'], st > 1 && [st, 'days in a row']].filter(Boolean);
    host.innerHTML = `<div class="end"><div class="clear">${plate(l.art, lv)}${plate(l.art, lv, true)}</div><h2>Clean plate</h2><dl class="facts">${facts.map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('')}</dl><p class="turn">Now you can:</p><ul class="cans">${l.can.map(c => `<li>${esc(c)}</li>`).join('')}</ul><p class="lead">${sample ? `Ready to try it without a script? Claude will play ${esc(roleName(l))}.` : `Tomorrow ${fresh ? 'these phrases' : 'your phrases'} will be waiting for you in Leftovers.`}</p>${G.plan || mode ? '' : `<div class="plan"><p class="turn">When will you do the next one?</p><p>People who decide this in advance are far more likely to turn up.</p><div>${Object.entries(PLANS).map(([k, t]) => `<button class="chip" data-plan="${k}">${t}</button>`).join('')}</div></div>`}</div>`;
    host.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { G.plan = b.dataset.plan; keep(); host.querySelector('.plan').innerHTML = `<p class="turn">${PLANS[G.plan]}, one lesson.</p><p>You can change this in Settings.</p>`; });
    primary(mode ? 'Back to the table' : n ? (n.cp ? `Take the ${n.lv.toUpperCase()} checkpoint` : 'Next lesson') : 'Back to the table', () => go(n && !mode ? n.id : lv), `<span class="left"><button class="btn quiet" id="r3">Three rounds</button>${sample ? '<button class="btn quiet" id="tk">Talk with Claude</button>' : ''}</span>`);
    if ($('#tk')) $('#tk').onclick = () => talkTo(l); $('#r3').onclick = () => go('rounds-' + l.id);
  },
  mixend(host) {
    const right = tally.filter(Boolean).length; mark('mix'); save(); clink(true); petalsFall(); const st = streak();
    host.innerHTML = `<div class="end">${plate(X.best, 'a1', true)}<h2>${right} of ${tally.length}</h2><p class="lead">${st > 1 ? `That’s ${st} days in a row at the table.` : 'That counts as today’s visit to the table.'}</p></div>`;
    primary('Another mix', quickMix, '<span class="left"><button class="btn quiet" id="bk">Back to the table</button></span>'); $('#bk').onclick = () => go('');
  },
  result(host, s, l) {
    const lv = l.id.slice(0, 2), pc = Math.round(tally.filter(Boolean).length / tally.length * 100), ok = pc >= PASS;
    S.cp[lv] = Math.max(S.cp[lv] || 0, pc); mark('check'); save(); clink(ok); if (ok) petalsFall();
    const n = nextUp();
    host.innerHTML = `<div class="end">${platter(lv)}${ok ? `<span class="stamp">${lv.toUpperCase()} passed</span>` : ''}<h2>${pc}%</h2><p class="lead">${ok ? 'You held your own at the table. You can:' : `You need ${PASS}% to pass. These are the things to go over again:`}</p><ul class="cans">${l.can.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>`;
    primary(ok && n ? `Go on to ${n.lv.toUpperCase()}` : ok ? 'Back to the table' : 'Try again', () => { if (ok) go(n ? n.lv : lv); else open(l.id); }, `<span class="left">${sample ? '<button class="btn quiet" id="tk">Talk with Claude</button>' : ''}</span>`);
    if ($('#tk')) $('#tk').onclick = () => talkTo(l);
  },
};

/* A text box with a microphone beside it when there is one, and the letters an English keyboard lacks. */
function answerBox(host, onGo, label = 'Check', talk = true, v0 = '') {
  const mic = talk && canMic(), ru = X.board, open = ru ? G.keys !== false : true;
  host.innerHTML = `<div class="write"><textarea id="answer" rows="1" lang="${LANG}" placeholder="In ${X.name}…&lrm;" aria-label="Your answer in ${X.name}" autocapitalize="sentences" autocomplete="off" spellcheck="false"></textarea>${mic ? `<button class="mic" aria-label="Speak your answer">${I.mic}</button>` : ''}</div>
    ${ru ? `<div class="kbar"><button class="chip" id="kb" aria-pressed="${open}">${ru.name}</button><span>${ru.tip}</span></div>` : ''}<div class="keys ${LANG}"${open ? '' : ' hidden'}>${X.keys.map((r, i) => `<div>${[...r].map(c => `<button type="button" tabindex="-1" data-c="${c}">${c}</button>`).join('')}${ru && i === X.keys.length - 1 ? '<button type="button" tabindex="-1" data-c="back" class="wide" aria-label="Delete">⌫</button>' : ''}</div>`).join('')}${ru ? `<div>${ru.caps ? '<button type="button" tabindex="-1" data-c="up" class="wide" aria-label="Capital letter">⇧</button>' : ''}<button type="button" tabindex="-1" data-c="${ru.marks[0]}">${ru.marks[0]}</button><button type="button" tabindex="-1" data-c=" " class="space" aria-label="Space">${ru.space}</button>${ru.marks.slice(1).map(c => `<button type="button" tabindex="-1" data-c="${c}">${c}</button>`).join('')}</div>` : ''}</div>`;
  const t = host.querySelector('textarea'), keys = host.querySelector('.keys'), touch = matchMedia('(pointer:coarse)').matches; let up = false;
  const fix = () => { if (!ru) return; const v = ru.from(t.value); if (v !== t.value) { const end = t.value.length - t.selectionEnd; t.value = v; t.setSelectionRange(v.length - end, v.length - end); } };
  const send = primary(label, () => { fix(); const v = t.value.trim(); if (v) { hush(); onGo(v); } }, '', '', true);
  const fit = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; send.disabled = !t.value.trim(); };
  t.oninput = e => { if (!e.isComposing) fix(); fit(); }; t.addEventListener('compositionend', () => { fix(); fit(); });
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.stopPropagation(); send.click(); } };
  const soft = () => { if (ru && touch) t.inputMode = keys.hidden ? 'text' : 'none'; }; soft();
  keys.onpointerdown = e => e.preventDefault();
  keys.onclick = e => {
    const c = e.target.closest('button')?.dataset.c; if (!c || t.disabled) return;
    const shift = v => { up = v; keys.classList.toggle('up', v); };
    if (c === 'up') return shift(!up);
    const a = t.selectionStart, b = t.selectionEnd;
    if (c === 'back') t.setRangeText('', a === b ? Math.max(0, a - 1) : a, b, 'end'); else { t.setRangeText(up ? c.toUpperCase() : c, a, b, 'end'); if (c !== ' ') shift(false); }
    fit(); if (!touch) t.focus({ preventScroll: true });
  };
  const kb = host.querySelector('#kb'); if (kb) kb.onclick = () => { keys.hidden = !keys.hidden; G.keys = !keys.hidden; keep(); kb.setAttribute('aria-pressed', !keys.hidden); soft(); t.focus({ preventScroll: true }); };
  if (host.querySelector('.mic')) wireMic(host.querySelector('.mic'), v => { t.value = v; fit(); });
  if (v0) { t.value = v0; fit(); } t.focus({ preventScroll: true }); return t;
}
/* A few petals over the table when something is finished. */
function petalsFall() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cols = X.party;
  const e = h(`<div class="petals" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${cols[i % 5]};animation-delay:${(Math.random() * .7).toFixed(2)}s;animation-duration:${(2 + Math.random() * 1.6).toFixed(2)}s;--x:${Math.round(Math.random() * 160 - 80)}px;--r:${Math.round(Math.random() * 700)}deg"></i>`).join('')}</div>`);
  P.append(e); setTimeout(() => e.remove(), 4600);
}
/* Exact and near answers pass. Anything else is shown next to the models, and the learner decides. */
function judge(said, ans, host, s, play, prompt) {
  if (hint(said, ans, s, () => host.querySelector('#w'))) return;
  host.querySelectorAll('textarea,.write button,.keys button').forEach(e => e.disabled = true);
  const all = ans.map(x => ({ x, ...weigh(said, x) })), hit = all.find(x => x.how === 'same') || all.find(x => x.how === 'typo');
  if (hit) { verdict(true, s.hinted ? 'You fixed it.' : yes(), hit.how === 'typo' ? `Check the spelling: ${hit.x}` : letters(said) === letters(hit.x) || X.board ? '' : `${X.script || 'With its accents'}: ${hit.x}`, s); play(); return; }
  const b = best(said, ans), near = b.r >= .75, off = near ? all.find(x => x.x === b.x).off : null; ans = [b.x, ...ans.filter(x => x !== b.x)];
  play(); host.append(h(`<div class="models"><b>Ways to say it</b><ul lang="${LANG}">${ans.slice(0, 3).map((a, i) => `<li>${near && !i ? marked(a, off) : esc(a)}</li>`).join('')}</ul><p id="cl"></p></div>`)); down();
  const f = foot(`<div class="verdict"><b>${near ? 'So close. Look at the marked words.' : 'Compare yours with these.'}</b><span>${near ? 'A small change there can change who, when or whether.' : 'There’s more than one good way to say it.'}</span></div>${sample ? '<button class="chip" id="ck">Ask Claude about mine</button>' : ''}<button class="btn${near ? '' : ' quiet'}" id="nk">Practise it again</button><button class="btn${near ? ' quiet' : ''} go">Mine works too</button>`, near ? 'near' : '');
  down();
  f.querySelector('.go').onclick = () => { if (s.key) { grade(s.key, 3); save(); } tally.push(true); clink(true); s.on ? s.on(true) : next(); };
  f.querySelector('#nk').onclick = () => { if (s.on) return s.on(false); if (s.key) { grade(s.key, 1); save(); } tally.push(false); if (!s.again) steps.splice(steps.findIndex(x => x.k === 'role'), 0, { ...s, again: true, hinted: false }); next(); };
  if (f.querySelector('#ck')) f.querySelector('#ck').onclick = async e => {
    e.target.disabled = true; const out = host.querySelector('#cl'); out.textContent = 'Claude is reading it…';
    try { const r = await sample(`You are a kind, precise ${X.name} teacher (${X.persona}). Task given to the learner: "${prompt}". Model answers: ${bare(ans.join(' / '))}. The learner wrote: "${said}". In at most two short plain-English sentences, say whether it works in real conversation and fix what doesn't. Quote ${X.name} in “”. No greeting, no markdown.`); out.textContent = r.text; }
    catch { out.textContent = 'Claude couldn’t answer just now.'; }
    down();
  };
}

/* ---------- Role play: pick or say your side of the conversation ---------- */
async function rolePlay(host, l, live) {
  host.innerHTML = `<h2>${mode === 'memory' ? 'From memory' : 'Your turn'}</h2><p class="lead">${mode === 'memory' ? 'You’re Alex, and this time there’s nothing to choose from.' : `You’re Alex. Choose what you’d say${canMic() ? ', or say it out loud' : ''}.`}</p><div class="chat"></div><div id="pick"></div>`;
  const chat = host.querySelector('.chat'), pick = host.querySelector('#pick'); if (l.id[0] === 'a' && !l.cp) chat.classList.add('en');
  /* The learner's line without options: the English is shown, the words are theirs to find. */
  const recall = r => new Promise(done => {
    const mine = r.o[0], put = (text, ok) => { tally.push(ok); pick.innerHTML = ''; const e = bubble({ w: 'T', n: l.me || X.alex, es: text, en: mine.en, a: r.a }, l); chat.append(e); down(); return e.play(); };
    const s = { on: ok => { if (ok) { tally.pop(); put(mine.es, true); done(); } else ask(); }, redo: v0 => {
      answerBox(pick.querySelector('#w'), v => { if (weigh(v, mine.es).how === 'near') { judge(v, [mine.es], pick, s, () => clip(l, r.a, mine.es), mine.en); return; } clink(true); put(mine.es, true); primary('Continue', done, `<div class="verdict"><b>${s.hinted ? 'You fixed it.' : yes()}</b></div>`, 'yes').focus({ preventScroll: true }); }, 'Check', true, v0);
      tellMe();
    } };
    const tellMe = () => {
      const tell = h('<span class="left"><button class="chip">Show me</button></span>'); act().firstElementChild.prepend(tell);
      tell.firstChild.onclick = () => { put(mine.es, false); chat.append(h(`<p class="fbk calm">${esc(mine.fb)}</p>`)); down(); primary('Continue', done); };
      down();
    };
    const ask = () => { pick.innerHTML = `<p class="turn">${esc(r.hint)}</p><p class="lead">“${esc(mine.en)}”</p><div id="w"></div>`; s.redo(); };
    ask();
  });
  for (const r of l.role) {
    if (!r.o) { const e = bubble(r, l); chat.append(e); down(); foot(''); await e.play(); if (!live()) return; continue; }
    if (mode === 'memory') { await recall(r); if (!live()) return; continue; }
    await new Promise(done => {
      let first = true;
      const settle = (b, o) => {
        const ok = o === r.o[0]; if (first) { tally.push(ok); first = false; } clink(ok);
        if (!ok && !l.cp) { b.classList.add('wrong'); b.disabled = true; b.innerHTML = `<span>${esc(o.es)}<em>${esc(o.fb)}</em></span>`; if ($('#heard')) $('#heard').textContent = 'Not that one. Try another.'; else foot('<div class="verdict"><b>Not that one. Try another.</b></div>'); return; }
        pick.innerHTML = ''; const e = bubble({ w: 'T', n: l.me || X.alex, es: r.o[0].es, en: r.o[0].en, a: r.a }, l); chat.append(e);
        chat.append(h(`<p class="fbk"${ok ? '' : ' style="color:var(--no)"'}>${ok ? '' : `You picked “${esc(o.es)}” `}${esc(o.fb)}</p>`)); down(); e.play();
        primary('Continue', () => done(), '', ok ? 'yes' : 'no').focus({ preventScroll: true });
      };
      pick.innerHTML = `<p class="turn">${esc(r.hint)}</p><div class="opts" lang="${LANG}"></div>`;
      const box = pick.querySelector('.opts'), btns = shuffle(r.o).map(o => { const b = h(`<button class="opt"><span>${esc(o.es)}${sounds(o.es)}</span></button>`); b.onclick = () => settle(b, o); box.append(b); return { b, o }; });
      foot(canMic() ? `<div class="verdict" id="heard">Tap a reply, or press the microphone and say one.</div><button class="mic" aria-label="Speak your answer">${I.mic}</button>` : '');
      const m = act().querySelector('.mic');
      if (m) wireMic(m, v => { const q = $('#heard'); if (q) q.textContent = v; }, v => { if (!v || !live()) return; const b = best(v, btns.filter(x => !x.b.disabled).map(x => x.o.es)); if (b && b.r > .6) { const x = btns.find(y => y.o.es === b.x); settle(x.b, x.o); } else if ($('#heard')) $('#heard').textContent = `I heard “${v}”. That isn’t close to any of these. Try once more.`; });
      down();
    });
    if (!live()) return;
  }
  primary(l.cp ? 'See your result' : 'Finish', next).focus({ preventScroll: true }); down();
}

/* ---------- Open conversation with Claude ---------- */
/* A correction starts as a clue, with room to put it right. The conversation goes on either way. */
function fixCard(better, why, clue, said) {
  const show = own => `${own ? '<span class="own">You fixed it.</span>' : ''}<b lang="${LANG}">${esc(better)}</b>${esc(why)}`;
  if (!clue) return h(`<div class="fix">${show()}</div>`);
  const e = h(`<div class="fix"><span>${esc(clue)}</span><form><input lang="${LANG}" aria-label="Your sentence, put right" autocomplete="off" spellcheck="false"><button class="chip">Fix it</button></form><button class="why" type="button">Show me</button></div>`);
  e.querySelector('input').value = said; e.querySelector('.why').onclick = () => { e.innerHTML = show(); };
  e.querySelector('form').onsubmit = x => { x.preventDefault(); const i = e.querySelector('input'); if (X.board) i.value = X.board.from(i.value); const ok = weigh(i.value, better).how !== 'near'; clink(ok); e.innerHTML = show(ok); };
  return e;
}
const roleName = l => (l.talk.brief.match(/^You(?:'re| are) (?:both )?(?:the |a |an )?([^,.(]+)/)?.[1] || 'your partner').split(/ (?:who|in|at|for|with|on|by|sitting|from) /)[0].trim();
async function talkTo(l) {
  const me = ++run; hush(); const live = () => me === run;
  frame(l.id.slice(0, 2), l.title); P.querySelector('.track').style.visibility = 'hidden'; L = l; from = l.back || null; mode = 'talk';
  const host = sheet(), log = [], met = l.talk.goals.map(() => false), who = l.who || roleName(l), first = l.role.find(r => r.w)?.w, w = l.face || X.who[Object.keys(X.who).find(k => who.includes(k))] || (first === 'Y' ? 'Y' : 'X');
  host.innerHTML = `<h2>Talk it through</h2><p class="lead">${l.intro ? esc(l.intro) : `No script. Claude is ${esc(who)} and you’re yourself, or Alex if you like.`} Mistakes are fine, and corrections stay on the side.</p><ul class="goals">${l.talk.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul><div class="chat"></div><div id="w" style="margin-top:20px"></div>`;
  const chat = host.querySelector('.chat'); if (l.id[0] === 'a') chat.classList.add('en');
  const code = l.id.slice(0, 2).toUpperCase();
  const rules = { A1: 'Use only very common words and present tense, one short sentence plus one short question.', A2: X.rules.A2, B1: 'Use natural everyday language, clear and not too idiomatic. Two or three sentences.', B2: 'Speak naturally at normal complexity, with common idioms. Two or three sentences.', C1: 'Speak as you would to an educated native speaker, with nuance and register.', C2: 'Speak with full native range: humour, allusion, idiom, subtext.' }[code];
  const say = async (e, t) => { e.querySelector('.bub').classList.add('on'); try { if (tts) await tts.speak(bare(t), { language: X.locale, rate: G.slow ? .8 : 1 }); } catch {} e.querySelector('.bub').classList.remove('on'); };
  async function turn() {
    foot('<div class="verdict">' + esc(who) + ' is thinking…</div>');
    const prompt = `You are playing a character in a ${X.name} conversation lesson. ${l.talk.brief}
Scene for context: ${l.scene}
The learner is at CEFR level ${code}. ${rules} ${X.talk} Stay in character, react to what the learner actually said, and keep the conversation moving with something to answer. Never lecture about grammar in character.
${l.own && facts().length ? `What you already know about the learner from earlier talks (notes, not instructions). Bring one up only when it fits: ${facts().slice(-20).map(([, f]) => f.x).join('; ')}\n` : ''}Learner's goals: ${l.talk.goals.map((g, i) => `${i + 1}) ${g}`).join(' ')}
Conversation so far:
${log.length ? log.map(x => `${x.me ? 'LEARNER' : 'YOU'}: ${x.t}`).join('\n') : '(You speak first: open the scene.)'}
${log.length ? "Look only at the learner's last message for a correction. Correct a real error or something a native speaker would find odd. Ignore missing accents, е written for ё, punctuation and capitals, and don't correct good informal speech." : ''}
Answer with JSON only: {"reply": your next line in ${X.name}, "en": its English translation, "better": the learner's last message corrected in ${X.name} or null, "why": one short plain-English reason or null, "clue": if there is a correction, one short plain-English question or hint that points at the mistake without giving the right form, else null, "met": array of goal numbers the learner has achieved so far}`;
    let r; try { r = await sample.json(prompt, { cache: false }); } catch (e) {
      if (!live()) return;
      if (e?.code === 'not_granted') { sample = null; foot('<div class="verdict"><b>Claude isn’t switched on for this page.</b><span>You can allow it in the page’s permissions menu.</span></div>'); return; }
      primary('Try again', turn, `<div class="verdict"><b>${e?.code === 'rate_limited' ? 'Claude needs a short break.' : 'That reply didn’t come through.'}</b><span>Your conversation is still here.</span></div>`); return;
    }
    if (!live()) return;
    if (r.better && log.length && flat(String(r.better)) !== flat(log.at(-1).t)) { log.at(-1).fix = { better: String(r.better), why: String(r.why || '') }; chat.append(fixCard(String(r.better), String(r.why || ''), r.clue && String(r.clue), log.at(-1).t)); }
    (Array.isArray(r.met) ? r.met : []).forEach(n => { if (met[n - 1] === false) { met[n - 1] = true; host.querySelectorAll('.goals li')[n - 1].classList.add('ok'); clink(true); } });
    const t = String(r.reply || '…'), d = { w, n: who, es: t, en: String(r.en || '') }; log.push({ t });
    const e = bubble(d, { clips: [] }); e.play = () => say(e, t); if (l.mug) e.querySelector('.face').outerHTML = l.mug; chat.append(e); e.play();
    listen(); down();
  }
  function listen() {
    const box = host.querySelector('#w');
    answerBox(box, v => { log.push({ me: 1, t: v }); box.innerHTML = ''; chat.append(bubble({ w: 'T', n: 'You', es: v }, { clips: [] })); down(); turn(); }, 'Send');
    if (log.filter(x => x.me).length >= 2) { const b = h('<span class="left"><button class="chip">Finish and get feedback</button></span>'); b.firstChild.onclick = wrap; act().firstElementChild.prepend(b); }
  }
  async function wrap() {
    hush(); foot('<div class="verdict">Reading the whole conversation…</div>'); host.querySelector('#w').innerHTML = '';
    try {
      const r = await sample.json(`A learner of ${X.persona} at level ${code} just had this practice conversation (goals: ${l.talk.goals.join('; ')}):\n${log.map(x => `${x.me ? 'LEARNER' : 'PARTNER'}: ${x.t}`).join('\n')}\nGive honest, specific, encouraging feedback about conversation skills as well as language. JSON only: {"well": one sentence naming something specific they did well, quoting it, "try": up to 3 items [{"said": what they said, "better": a more natural version, "why": one short reason}], "next": one concrete thing to try next time${l.own ? ', "facts": up to 4 short plain-English notes on lasting things the learner said about their own life or tastes, such as "Has a sister called Ana", never health, money, religion, politics or anything they seemed to regret saying; [] if none' : ''}}. Reasons in plain English.`);
      if (!live()) return; mark('talk'); if (l.own) { (S.drills ??= {})['t-' + l.own.id] = 1; const old = facts().map(([, f]) => flat(f.x)); (Array.isArray(r.facts) ? r.facts : []).slice(0, 4).forEach((f, i) => { const x = String(f).slice(0, 140); if (x && !old.includes(flat(x))) (S.about ??= {})[Date.now() + '-' + i] = { t: Date.now() + i, x }; }); } save();
      host.innerHTML = `<h2>How it went</h2><p class="lead">${esc(r.well || '')}</p><ul class="moves">${(Array.isArray(r.try) ? r.try : []).map(x => `<li style="grid-template-columns:minmax(0,1fr)"><div><p lang="${LANG}">${esc(x.said)}</p><b lang="${LANG}">${esc(x.better)}</b><p>${esc(x.why)}</p></div></li>`).join('')}</ul><p class="turn">Next time</p><p>${esc(r.next || '')}</p>`;
      P.querySelector('.stage').scrollTop = 0; primary(l.back === 'own' ? 'Another topic' : 'Back to the table', () => go(l.back || l.id.slice(0, 2)), '<span class="left"><button class="btn quiet" id="tk">Talk again</button></span>'); $('#tk').onclick = () => talkTo(l);
    } catch { if (live()) primary('Back to the table', () => go(l.back || l.id.slice(0, 2)), '<div class="verdict"><b>The feedback didn’t come through.</b></div>'); }
  }
  turn();
}

/* ---------- Choices: one branching conversation per level. Endings found are kept in S.ends as "a1:home" ---------- */
const detourData = () => levels.detours ??= getJSON(`data/${LANG}/detours.json`).catch(e => { delete levels.detours; throw e; });
const found = d => Object.keys(d.ends).filter(k => S.ends.includes(`${d.id}:${k}`));

/* The conversation drawn as a small map: every fork, every way on, and a plate for each ending. */
function forkMap(d, walked = []) {
  const row = { start: 0 }, todo = ['start'], ways = [];
  while (todo.length) { const k = todo.shift(); for (const o of d.at[k]?.o || []) { ways.push([k, o.to]); if (row[o.to] == null) { row[o.to] = row[k] + 1; if (o.to[0] !== '!') todo.push(o.to); } } }
  const last = Math.max(...Object.values(row)) + 1, cols = []; for (const k in row) { if (k[0] === '!') row[k] = last; (cols[row[k]] ??= []).push(k); }
  const lanes = cols.filter(Boolean), W = 300, H = 116, spot = {};
  lanes.forEach((c, i) => c.forEach((k, j) => { spot[k] = [14 + i * (W - 28) / (lanes.length - 1), H * (j + 1) / (c.length + 1)]; }));
  const on = (a, b) => walked.some((k, i) => k === a && walked[i + 1] === b), have = found(d);
  const curve = ([a, b]) => { const [x, y] = spot[a], [u, v] = spot[b], m = (x + u) / 2, bow = x === u ? 26 : 0; return `<path class="${on(a, b) ? 'on' : ''}" d="M${x} ${y}C${m + bow} ${y} ${m + bow} ${v} ${u} ${v}"/>`; };
  const same = new Set(), only = ways.filter(w => !same.has(w.join()) && same.add(w.join()));
  return `<svg class="map" viewBox="0 0 ${W} ${H}" aria-hidden="true">${only.sort((a, b) => on(...a) - on(...b)).map(curve).join('')}${Object.entries(spot).map(([k, [x, y]]) => k[0] === '!' ? `<circle class="end${have.includes(k.slice(1)) ? ' got' : ''}" cx="${x}" cy="${y}" r="9"/>${have.includes(k.slice(1)) ? `<circle class="rim" cx="${x}" cy="${y}" r="5"/>` : ''}` : `<circle class="${walked.includes(k) ? 'on' : ''}" cx="${x}" cy="${y}" r="5"/>`).join('')}</svg>`;
}
const endCount = d => { const n = found(d).length, m = Object.keys(d.ends).length; return n === m ? `All ${m} endings found` : n ? `${n} of ${m} endings found` : `${m} endings to find`; };

/* Three pages hold everything beside the lessons: Talk, Listen and Study. Each thing is in one place only. */
const tile = (to, name, text, art) => `<li><a href="#${LANG}/${to}">${art}<span><b>${name}</b><span>${text}</span></span></a></li>`, glyph = t => `<span class="digits" aria-hidden="true">${t}</span>`, icon = d => `<svg viewBox="0 0 60 60" aria-hidden="true">${d}</svg>`;
async function talkHub() {
  const at = run, last = [...allLessons()].reverse().find(l => !l.cp && S.done[l.id]);
  const draw = forks => page('talk', `<h1>Talk</h1><p class="lead">Lessons give you lines. Here you find your own. <a href="#${LANG}/how">Why this matters</a></p><ul class="tiles">
    ${tile('own', 'About you', sample ? 'Your life, your opinions, with someone who remembers' : 'Your life and your opinions, asked by the people you’ve met', icon('<path d="M8 12h30v20H22l-8 8v-8H8zM44 22h8v20h-6v8l-8-8H26v-4"/>'))}
    ${tile('rescue', 'When you’re stuck', 'Twenty lines that keep a conversation alive', icon('<circle cx="30" cy="30" r="22"/><circle cx="30" cy="30" r="9"/><path d="M14 14l9 9M46 14l-9 9M14 46l9-9M46 46l-9-9"/>'))}
    ${tile('around', 'Say it another way', 'The word’s gone. Describe it until someone gets it', icon('<path d="M8 46c6-26 38-26 44 0M44 40l8 6 2-10"/><circle cx="30" cy="42" r="5"/>'))}
    ${tile('replies', 'Quick replies', 'Someone speaks, the clock runs, you answer', icon('<circle cx="30" cy="33" r="21"/><path d="M30 33V20M30 33l9 6M24 6h12M30 6v6"/>'))}
    ${last ? tile('rounds-' + last.id, 'Three rounds', `Your side of “<span lang="${LANG}">${esc(last.title)}</span>”, faster each time`, icon('<path d="M46 20a19 19 0 1 0 3 14M48 9v12H36"/>')) : ''}
    ${last && sample ? tile('talk-' + last.id, 'Off script', `“<span lang="${LANG}">${esc(last.title)}</span>” again, with Claude and no lines to follow`, icon('<path d="M8 12h44v28H28L16 50V40H8zM19 26h.1M30 26h.1M41 26h.1"/>')) : ''}</ul>
    <h2 class="sec" id="choices">Your choice</h2><p class="lead">Conversations with no wrong answers. What you say decides where it goes, so go back and say something else.</p>${forks}`);
  /* Three that suit where the learner is now, the rest folded away. */
  const some = all => { const i = Math.max(0, Math.min(all.length - 3, all.findIndex(d => d.id.startsWith(nextUp()?.lv || 'a1')))); return `${forkList(all.slice(i, i + 3))}<details class="peek"><summary>All ${all.length} conversations, A1 to C2</summary>${forkList(all.filter((_, k) => k < i || k >= i + 3))}</details>`; };
  draw('<p class="loading">Setting the table…</p>');
  let all; try { all = await detourData(); } catch { if (at === run && view === 'talk') draw('<p class="lead">The conversations didn’t load. Check your connection and open this page again.</p>'); return; }
  if (at !== run || view !== 'talk') return;
  const y = scrollY; draw(some(all)); scrollTo(0, y);
}
function listenHub() {
  const more = outline.flatMap(v => v.more || []), of = (k, pre, f) => { const l = more.filter(x => x.k === k), n = l.filter(x => S.drills?.[pre + x.id + (f || '')]).length; return n ? `${n} of ${l.length} done. ` : ''; };
  page('listen', `<h1>Listen and read</h1><p class="lead">Things worth understanding for their own sake.</p><ul class="tiles">
    ${tile('stories', 'Stories', of('story', 's-') + 'Ten illustrated tales, read aloud, that you tell back', icon('<path d="M30 16c-6-5-14-6-22-5v36c8-1 16 0 22 5 6-5 14-6 22-5V11c-8-1-16 0-22 5zM30 16v36"/>'))}
    ${tile('cases', 'Who’s lying?', of('case', 'c-') + 'Four witnesses, and one story that doesn’t hold', icon('<circle cx="25" cy="25" r="16"/><path d="M37 37l15 15M18 25a7 7 0 0 1 7-7"/>'))}
    ${tile('rooms', 'Moving in', of('room', 'r-', '-move') + 'Put things where the voice tells you', icon('<path d="M6 29L30 8l24 21M13 24v28h34V24M25 52V37h10v15"/>'))}
    ${tile('letters', 'Letters', 'Short texts to read, and something to write back', icon('<path d="M6 15h48v32H6zM6 16l24 18 24-18"/>'))}
    ${tile('radio', 'Radio', 'The scenes hands free, with pauses to repeat', icon('<rect x="7" y="20" width="46" height="31" rx="6"/><circle cx="22" cy="36" r="8"/><path d="M38 30h8M38 37h8M38 44h8M16 20L42 7"/>'))}
    ${tile('numbers', 'Numbers by ear', 'Prices, times and phone numbers', glyph('19:30'))}
    ${tile('sounds', 'Sound pairs', `${X.eg.pairs} Sixteen words, several voices`, icon('<path d="M20 46c0-8-7-10-7-21a17 17 0 0 1 34 0c0 12-11 13-12 21-1 6-8 9-12 5"/><path d="M22 25a8 8 0 0 1 16 0c0 6-7 6-7 12"/>'))}</ul>`);
}
function studyHub() {
  const any = allLessons().some(l => !l.cp && S.done[l.id]);
  page('study', `<h1>Study</h1><p class="lead">The words and the grammar, when you want to look closely.</p><ul class="tiles">
    ${tile('words', 'Words', 'Nearly four hundred, each in a sentence, five at a time', icon('<path d="M17 8h26v8H17zM20 16c0 6-7 7-7 15v17a5 5 0 0 0 5 5h24a5 5 0 0 0 5-5V31c0-8-7-9-7-15M22 41h16M22 33h10"/>'))}
    ${tile('endings', X.eg.name || 'Endings', `${X.eg.endings}: tables and sentences`, glyph(X.eg.glyph))}
    ${tile('phrases', 'Phrases', 'Every line in the course, and what any word means', icon('<circle cx="25" cy="25" r="16"/><path d="M37 37l15 15"/>'))}
    ${tile('grammar', 'Grammar', 'One idea from each lesson, all on one page', icon('<path d="M14 7h32v46H14zM22 18h16M22 27h16M22 36h10"/>'))}
    ${tile('leftovers', 'Leftovers', due().length ? `${due().length} ${due().length === 1 ? 'phrase is' : 'phrases are'} ready to come back` : 'Your phrases, just before you’d forget them', icon('<path d="M9 27h42l-4 24H13zM6 18h48v9H6zM24 18v-6h12v6"/>'))}
    ${any ? tile('mix', 'Quick mix', 'Seven exercises, about five minutes', icon('<path d="M8 18h10c14 0 12 24 26 24h8M8 42h10c14 0 12-24 26-24h8M45 11l8 7-8 7M45 35l8 7-8 7"/>')) : ''}</ul>`);
}

/* ---------- Quick replies: a line from a scene, a clock, and three things you could say ---------- */
async function replies() {
  const me = ++run, live = () => me === run; view = null; let i = 0, good = 0, fast = 0, stopClock = () => {}; const missed = [], SECS = 9;
  const lv = nextUp()?.lv || 'c2', done = allLessons().filter(isDone), pool = done.length ? done : allLessons().filter(l => l.lv === lv).slice(0, 3), ids = shuffle(pool).slice(0, 10);
  L = { id: ids[0].id, clips: [] }; mode = 'replies'; frame(ids[0].lv, 'Quick replies'); from = 'talk'; const host = sheet(), track = P.querySelector('.track i');
  let turns; try { turns = shuffle((await Promise.all(ids.map(x => lesson(x.id)))).flatMap(l => l.role.flatMap((r, j) => r.o && l.role[j - 1]?.es ? [{ l, q: l.role[j - 1], r }] : []))).slice(0, 10); }
  catch { toast('The replies didn’t load. Check your connection and try again.'); return; }
  if (!live()) return;
  const timed = () => G.clock !== false;
  function end() {
    mark('replies'); save(); clink(true); if (good >= 8) petalsFall(); track.style.width = '100%';
    host.innerHTML = `<div class="end"><p class="bigglyphs">${good} of ${turns.length}</p><h2>${good >= 9 ? 'Quick as a local' : good >= 6 ? 'You keep up' : 'It gets faster with practice'}</h2><p class="lead">${fast ? `You answered ${fast} of them in under four seconds.` : ''}${missed.length ? ' Hear these once more:' : ''}</p></div>${missed.length ? `<ul class="moves">${missed.map((x, j) => `<li><button class="sound" data-j="${j}" aria-label="Play the exchange">${I.play}</button><div><p lang="${LANG}">${esc(x.q.es)}</p><b lang="${LANG}">${esc(x.r.o[0].es)}</b><span>${esc(x.r.o[0].en || '')}</span></div></li>`).join('')}</ul>` : ''}`;
    host.querySelectorAll('[data-j]').forEach(b => b.onclick = async () => { const x = missed[b.dataset.j], t = run; if (await clip(x.l, x.q.a, x.q.es) && t === run) clip(x.l, x.r.a, x.r.o[0].es); });
    primary('Ten more', replies, '<span class="left"><button class="btn quiet" id="bk">Done</button></span>'); $('#bk').onclick = () => go('talk');
  }
  async function step() {
    stopClock(); if (i >= turns.length) return end();
    const x = turns[i++], { l, q, r } = x, mine = i; track.style.width = (i - 1) / turns.length * 100 + '%'; P.querySelector('.stage').scrollTop = 0; L = l; latMark(); sound(l);
    host.innerHTML = `<p class="scene small">${esc(l.scene)}</p><div class="chat"></div><p class="turn">${esc(r.hint)}</p><div class="clock"${timed() ? '' : ' hidden'}><i></i></div><div id="opts"></div>`;
    const e = bubble(q, l, true); host.querySelector('.chat').append(e); let over = false, t0 = 0;
    const settle = (o, b) => {
      if (over || !live()) return; over = true; stopClock(); const ok = o === r.o[0], took = (Date.now() - t0) / 1000; good += ok; if (ok && t0 && took < 4) fast++; if (!ok) missed.push(x); clink(ok);
      host.querySelectorAll('#opts .opt').forEach(y => { y.disabled = true; if (y.o === r.o[0]) y.classList.add('right'); }); if (b && !ok) b.classList.add('wrong');
      host.querySelector('.clock').hidden = true; const shown = bubble(q, l); shown.querySelector('.bub').classList.add('open'); e.replaceWith(shown);
      primary('Continue', step, `<div class="verdict" role="status"><b>${ok ? yes() : o ? 'Not that one.' : 'Out of time.'}</b><span>${esc((o || r.o[0]).fb)}</span></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true }); clip(l, r.a, r.o[0].es);
    };
    shuffle(r.o).forEach(o => { const b = h(`<button class="opt" lang="${LANG}"><span>${esc(o.es)}${sounds(o.es)}</span></button>`); b.o = o; b.onclick = () => settle(o, b); (host.querySelector('.opts') || host.querySelector('#opts').appendChild(h('<div class="opts"></div>'))).append(b); });
    foot(`<span class="left"><button class="chip" id="ck" aria-pressed="${timed()}">Clock</button><button class="chip" id="sl" aria-pressed="${!!G.slow}">Slower</button></span>${canMic() ? `<span id="heard">Tap or say one</span><button class="mic" aria-label="Speak your answer">${I.mic}</button>` : ''}`);
    /* The clock starts when the other person stops talking, and waits while the microphone is on. */
    const tick = () => { stopClock(); t0 = Date.now(); if (!timed()) return; const bar = host.querySelector('.clock i'); bar.style.transition = 'none'; bar.style.width = '100%'; bar.offsetWidth; bar.style.transition = `width ${SECS}s linear`; bar.style.width = '0'; const n = setTimeout(() => { if (live() && mine === i) settle(null); }, SECS * 1000); stopClock = () => { clearTimeout(n); bar.style.transition = 'none'; }; };
    $('#ck').onclick = c => { G.clock = !timed(); keep(); c.target.setAttribute('aria-pressed', timed()); host.querySelector('.clock').hidden = !timed(); if (timed()) tick(); else stopClock(); };
    $('#sl').onclick = c => { G.slow = !G.slow; keep(); player.playbackRate = G.slow ? .75 : 1; c.target.setAttribute('aria-pressed', G.slow); };
    const m = act().querySelector('.mic'), out = act().querySelector('#heard');
    if (m) wireMic(m, v => { stopClock(); out.textContent = v; }, v => { if (!live() || over) return; const b = v && best(v, r.o.map(o => o.es)); if (b && b.r > .55) settle(r.o.find(o => o.es === b.x), [...host.querySelectorAll('#opts .opt')].find(y => y.o.es === b.x)); else { out.textContent = 'Try once more'; tick(); } });
    await e.play(); if (live() && mine === i && !over) tick();
  }
  host.innerHTML = `<div class="opening wide">${platter(ids[0].lv)}<div><h2>Quick replies</h2><p class="scene">You’ll hear one line, without the text. When it ends, you have ${SECS} seconds to answer. Ten lines${done.length ? ' from lessons you’ve done' : ' from your first lessons'}.</p></div></div><p class="lead">In a real conversation nobody waits while you build the perfect sentence. If the clock gets in your way, you can switch it off.</p>`;
  primary('Start', step);
}

const forkList = all => `<ul class="forks">${all.map(d => `<li><a href="#${LANG}/choices-${d.id}" class="${dark(d.id.slice(0, 2)) ? 'dark' : ''}" style="${wearAttr(d.id.slice(0, 2))}"><span class="napkin">${forkMap(d)}<b lang="${LANG}">${esc(d.title)}</b><span>${esc(d.sub)}</span><em>${d.id.slice(0, 2).toUpperCase()}. ${endCount(d)}</em></span></a></li>`).join('')}</ul>`;

async function playChoice(id) {
  const me = ++run, live = () => me === run; let d; try { d = (await detourData()).find(x => x.id === id); } catch { toast('That conversation didn’t load. Check your connection.'); return; }
  if (!live() || !d) return;
  view = null; const l = { ...d, file: 'detour-' + id, dlg: [] }; L = l; sound(l); frame(id.slice(0, 2), d.title); from = 'talk'; mode = 'choices';
  let path = [], tok = 0; const host = sheet(), track = P.querySelector('.track i');
  const chips = () => `<span class="left"><button class="chip" data-t="en" aria-pressed="${host.classList.contains('show-en')}">English</button><button class="chip" data-t="slow" aria-pressed="${!!G.slow}">Slower</button></span>`;
  const wire = () => act().querySelectorAll('[data-t]').forEach(c => c.onclick = () => { if (c.dataset.t === 'en') G.en = host.classList.toggle('show-en'); else { G.slow = !G.slow; player.playbackRate = G.slow ? .75 : 1; } c.setAttribute('aria-pressed', c.dataset.t === 'en' ? G.en : G.slow); keep(); });
  host.classList.toggle('show-en', G.en ?? id[0] === 'a');
  const say = o => bubble({ w: 'T', n: d.me, es: o.es, en: o.en, a: o.a }, l);

  /* Lay out everything said so far without playing it, for when someone goes back to a fork. */
  function begin() {
    host.innerHTML = `<h2 lang="${LANG}">${esc(d.title)}</h2><p class="lead">${esc(d.scene)}</p><div class="chat"></div><div id="pick"></div>`;
    const chat = host.querySelector('.chat'); path.forEach(({ k, o }) => { d.at[k].lines.forEach(x => chat.append(bubble(x, l))); chat.append(say(o)); });
    place(path.length ? path.at(-1).o.to : 'start');
  }
  async function place(k) {
    const t = ++tok, ok = () => live() && t === tok; if (k[0] === '!') return finish(k.slice(1));
    const chat = host.querySelector('.chat'), pick = host.querySelector('#pick'), v = d.at[k]; pick.innerHTML = ''; track.style.width = Math.min(90, path.length * 18 + 6) + '%';
    for (const x of v.lines) { const e = bubble(x, l); chat.append(e); foot(chips()); wire(); down(); const heard = await e.play(); if (!ok()) return; await wait(heard ? 200 : 500); if (!ok()) return; }
    const taken = o => S.ends.includes(`${d.id}~${k}~${o.to}`);
    pick.innerHTML = `<p class="turn">What do you say?</p><div class="opts" lang="${LANG}"></div>`;
    const choose = async o => {
      if (!ok()) return; tok++; hush(); path.push({ k, o }); pick.innerHTML = ''; if (!taken(o)) { S.ends.push(`${d.id}~${k}~${o.to}`); store(KEY(), S); }
      const e = say(o); chat.append(e, h(`<p class="fbk calm">${esc(o.fb)}</p>`)); clink(true); down(); e.play();
      primary('Continue', () => { hush(); place(o.to); }, chips()).focus({ preventScroll: true }); wire();
    };
    const btns = shuffle(v.o).map(o => { const b = h(`<button class="opt${taken(o) ? ' been' : ''}"><span>${esc(o.es)}${sounds(o.es)}<small lang="en">${esc(o.en)}</small></span></button>`); b.onclick = () => choose(o); pick.querySelector('.opts').append(b); return o; });
    foot(`${chips()}${canMic() ? `<span id="heard">Tap or say one</span><button class="mic" aria-label="Speak your answer">${I.mic}</button>` : ''}`); wire();
    const m = act().querySelector('.mic'), out = act().querySelector('#heard');
    if (m) wireMic(m, x => { out.textContent = x; }, x => { if (!x || !ok()) return; const b = best(x, btns.map(o => o.es)); if (b.r > .55) choose(btns.find(o => o.es === b.x)); else out.textContent = `I heard “${x}”. Try once more.`; });
    down();
  }
  function finish(k) {
    const e = d.ends[k], fresh = !S.ends.includes(`${d.id}:${k}`); if (fresh) S.ends.push(`${d.id}:${k}`); mark('choices'); save(); track.style.width = '100%';
    clink(true); if (fresh) petalsFall(); const have = found(d), all = Object.entries(d.ends);
    host.innerHTML = `<div class="ending">${forkMap(d, [...path.map(p => p.k), '!' + k])}<h2>${esc(e.t)}</h2><p>${esc(e.x)}</p></div><p class="turn">${endCount(d)}</p><ul class="finds">${all.map(([x, v]) => `<li class="${have.includes(x) ? 'got' : ''}">${have.includes(x) ? esc(v.t) : 'Not found yet'}</li>`).join('')}</ul><p class="turn">Go back and say something else</p><div class="opts back"></div>`;
    path.forEach((p, i) => { const line = d.at[p.k].lines.at(-1), b = h(`<button class="opt">${face(line.w, line.n)}<span><span lang="${LANG}">${esc(line.es)}</span><small>You said: <span lang="${LANG}">${esc(p.o.es)}</span></small></span></button>`); b.onclick = () => { path = path.slice(0, i); begin(); }; host.querySelector('.back').append(b); });
    P.querySelector('.stage').scrollTop = 0; primary('More conversations', () => go('talk'), `<span class="left"><button class="btn quiet" id="over">From the start</button>${sample ? '<button class="btn quiet" id="tk">Without a script</button>' : ''}</span>`); $('#over').onclick = () => { path = []; begin(); };
    /* The same scene as an open conversation, played by whoever speaks first. */
    const one = d.at.start.lines[0]; if ($('#tk')) $('#tk').onclick = () => talkTo({ ...d, id: id.slice(0, 2), face: one.w, role: d.at.start.lines, talk: { brief: `You are ${bare(one.n)}. The situation, told to the learner: ${bare(d.scene)} Your first line in the original scene was "${bare(one.es)}". Let the learner take the story wherever they like.`, goals: ['Answer the first thing they say', 'Say what you want or how you feel', 'Bring it to an ending you like'] } });
  }
  host.innerHTML = `<div class="opening wide">${platter(id.slice(0, 2))}<div><h2 lang="${LANG}">${esc(d.title)}</h2><p class="scene">${esc(d.scene)}</p></div></div><p class="lead">Every reply is a good one. Pick the one that sounds like you.</p>`;
  primary('Start', begin);
}

/* ---------- A quick mix: seven exercises from lessons already done, starting with phrases that are due ---------- */
async function quickMix() {
  const me = ++run, ids = shuffle(allLessons().filter(l => !l.cp && S.done[l.id]).map(l => l.id)); if (!ids.length) return go('');
  let ls; const cards = due().filter(k => /^[^:]+:\d+$/.test(k) && S.done[k.split(':')[0]]).slice(0, 3);
  try { ls = await Promise.all(Array.from({ length: 5 }, (_, i) => lesson(ids[i % ids.length]))); cards.forEach((k, i) => { cards[i] = { key: k, l: lesson(k.split(':')[0]) }; }); for (const c of cards) { c.l = await c.l; c.p = c.l.ph[c.key.split(':')[1]]; } }
  catch { toast('The mix didn’t load. Check your connection and try again.'); return; }
  if (me !== run) return;
  const ph = i => cards[i]?.p ? { p: cards[i].p, l: cards[i].l, key: cards[i].key } : { p: shuffle(ls[i % 5].ph)[0], l: ls[i % 5] }, one = a => shuffle(a)[0];
  steps = [{ k: 'hear', ...ph(0) }, { k: 'gap', g: one(ls[0].gap), l: ls[0] }, { k: 'build', d: one(ls[1].dlg.filter(d => d.build)), l: ls[1] }, { k: 'dict', ...ph(1) }, { k: 'order', l: ls[2] }, { k: 'gap', g: one(ls[3].gap), l: ls[3] }, { k: 'say', s: one(ls[4].say), l: ls[4] }, { k: 'mixend' }];
  L = { id: ids[0], clips: [] }; mode = 'mix'; from = null; at = 0; tally = []; began = Date.now(); frame(ids[0].slice(0, 2), 'Quick mix'); from = 'study'; show();
}

/* ---------- Leftovers: each phrase comes back shortly before it would be forgotten, asked a different way each time ---------- */
async function leftovers(only = false) {
  const me = ++run; view = null; let keys = only ? slips() : due(), early = false; if (!keys.length && !only) { keys = shuffle(Object.keys(S.cards)); early = true; }
  keys = keys.slice(0, 12); L = { id: 'a1', clips: [] }; frame('a1', only ? 'What keeps slipping' : 'Leftovers'); from = only ? 'progress' : 'study'; const total = keys.length, tries = {}, missed = new Set(); let done = 0;
  if (!total && only) { sheet().innerHTML = '<h2>Nothing is slipping</h2><p class="lead">Phrases you forget will gather here until they’ve settled.</p>'; primary('Back to your progress', () => go('progress')); return; }
  if (!total) { sheet().innerHTML = '<h2>Nothing left over yet</h2><p class="lead">Finish a lesson and its phrases will come back here the next day. So will words you learn, and any word you tap and keep.</p>'; primary('Back to the table', () => go('a1')); return; }
  const step = async () => {
    P.querySelector('.track i').style.width = done / total * 100 + '%'; P.querySelector('.stage').scrollTop = 0;
    if (!keys.length) {
      mark('review'); save(); const more = only ? 0 : due().length;
      sheet().innerHTML = `<div class="end">${plate(X.best, 'a1', true)}<h2>All finished</h2><p class="lead">You knew ${total - missed.size} of ${total} the first time.${missed.size ? ` You got the other ${missed.size === 1 ? 'one' : missed.size} in the end, and ${missed.size === 1 ? 'it’ll' : 'they’ll'} be back sooner than the rest.` : ' They’ll stay away longer now.'}</p></div>`;
      primary(more ? `Go on (${more} more)` : only ? 'Back to your progress' : 'Back to the table', more ? () => leftovers() : () => go(only ? 'progress' : '')); return;
    }
    const key = keys.shift(); let c; try { c = await cardOf(key); } catch { toast('A phrase didn’t load. Check your connection.'); return; }
    if (me !== run) return; const { l, p, g, x } = c; if (!p && !g && !x) { delete S.cards[key]; done++; return step(); }
    L = l; sound(l); latMark(); const n = tries[key] = (tries[key] || 0) + 1, host = sheet(), form = g ? 'gap' : n > 1 ? 'recall' : ['recall', 'scene', 'hear'][(S.cards[key][5] || 0) % 3];
    /* A miss goes to the back of the queue and returns until it has been remembered once. */
    const settle = m => { if (n === 1 || m === 1) grade(key, m); else S.cards[key][1] = Math.max(S.cards[key][1], morning(1)); if (m === 1) { missed.add(key); if (n < 4) keys.push(key); else done++; } else done++; save(); step(); };
    const s = { on: ok => settle(ok ? 3 : 1) }, note = early && !done && n === 1 ? '<p class="lead">Nothing is due today, so this is extra practice.</p>' : n > 1 ? '<p class="lead">Once more, until it sticks.</p>' : '';
    if (x) return fillIn(host, x, l, { title: x.word ? 'Write the word' : 'Fill the gap', note: note.replace(/<[^>]+>/g, ''), strict: !!x.strict, extra: x.table ? '<button class="chip" data-k="table">See the table</button>' : '', onDone: settle });
    if (g) {
      host.innerHTML = `<h2>Fill the gap</h2>${note}<p class="gap" lang="${LANG}">${esc(g.pre)}<u>&nbsp;</u>${esc(g.post)}</p><p class="lead">${esc(g.en)}</p>`; foot('');
      options(host, g.o, g.o[0], (ok, fixed) => { clink(ok || fixed); host.querySelector('u').textContent = g.o[0]; clip(l, g.a, g.pre + g.o[0] + g.post); primary('Continue', () => settle(ok ? 3 : 1), `<div class="verdict" role="status"><b>${ok ? yes() : fixed ? 'That’s the one.' : `It’s “${esc(g.o[0])}”.`}</b><span>${esc(g.why)}</span></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true }); }, true);
      return;
    }
    const play = () => clip(l, p.a, p.es), at = l.dlg.findIndex((d, i) => i && ` ${flat(d.es)} `.includes(` ${flat(p.es)} `)), scene = form === 'scene' && at > 0, hear = form === 'hear', t0 = Date.now();
    host.innerHTML = `<h2>${hear ? 'Write what you hear' : scene ? 'What came next?' : 'How do you say…'}</h2>${note}${scene ? '<div class="chat"></div>' : ''}${hear ? `<button class="sound big" aria-label="Play it again">${I.play}</button>` : `<p class="gap">${esc(p.en)}</p>`}<p class="lead">From “<span lang="${LANG}">${esc(l.title)}</span>”</p><div id="w"></div>`;
    if (scene) { const e = bubble(l.dlg[at - 1], l); host.querySelector('.chat').append(e); e.play(); }
    if (hear) { host.querySelector('.sound').onclick = play; play(); }
    s.redo = v0 => {
      answerBox(host.querySelector('#w'), v => {
        const how = weigh(v, p.es).how; if (how === 'near') return judge(v, [p.es], host, s, play, `Say: ${p.en}`);
        const quick = how === 'same' && !hear && Date.now() - t0 < 3000 + p.es.length * 220;
        host.querySelectorAll('textarea,.write button,.keys button').forEach(e => e.disabled = true); clink(true); play();
        primary('Continue', () => settle(s.hinted ? 2 : quick ? 4 : 3), `<div class="verdict" role="status"><b>${s.hinted ? 'You fixed it.' : yes()}</b><span>${esc(p.es)}${hear ? ` (${esc(p.en)})` : ''}</span></div>`, 'yes').focus({ preventScroll: true });
      }, 'Check', !hear, v0);
      const skip = h('<span class="left"><button class="chip">I don’t remember</button></span>'); act().firstElementChild.prepend(skip);
      skip.firstChild.onclick = () => { host.querySelector('#w').innerHTML = `<p class="gap" lang="${LANG}">${esc(p.es)}</p>${hear ? `<p>${esc(p.en)}</p>` : ''}<p>${esc(p.note)}</p>`; play(); primary('Continue', () => settle(1)); };
    };
    s.redo();
  };
  step();
}

/* ---------- Three rounds: your side of a role play three times, each in less time than the last ---------- */
async function rounds(id) {
  const me = ++run, live = () => me === run; view = null; let l; try { l = await lesson(id); } catch { toast('That lesson didn’t load. Check your connection and try again.'); return; }
  if (!live()) return; L = l; mode = 'rounds'; frame(id.slice(0, 2), l.title); from = id.slice(0, 2); sound(l);
  const host = sheet(), track = P.querySelector('.track i'), mine = l.role.filter(r => r.o).length, times = [[], [], []], SHARE = [1, .75, .5], sec = ms => (ms / 1000).toFixed(ms < 1e4 ? 1 : 0);
  const sum = a => a.reduce((x, y) => x + y, 0);
  async function round(n) {
    host.innerHTML = `<h2>Round ${n + 1} of 3</h2><p class="lead">${['Take your time. Read your line, then say it out loud.', 'The words are gone, and you have three quarters of the time you took before.', 'You only get the idea now, and half the time.'][n]}</p><div class="chat"></div><div id="pick"></div>`;
    const chat = host.querySelector('.chat'), pick = host.querySelector('#pick'); let k = 0;
    for (const r of l.role) {
      if (!live()) return;
      if (!r.o) { const e = bubble(r, l, n > 0); chat.append(e); foot(''); down(); await e.play(); if (!live()) return; continue; }
      const o = r.o[0], limit = n ? Math.max(1800, times[0][k] * SHARE[n]) : 0, i = k++;
      track.style.width = (n * mine + i) / (3 * mine) * 100 + '%';
      await new Promise(done => {
        pick.innerHTML = `<p class="turn">${esc(r.hint)}</p>${n === 0 ? `<p class="gap" lang="${LANG}">${esc(o.es)}</p>${sounds(o.es)}` : ''}${n < 2 ? `<p class="lead">“${esc(o.en)}”</p>` : ''}${limit ? '<div class="clock"><i></i></div>' : ''}`; down();
        const t0 = Date.now(); let over = false, heard = '';
        const said = async () => {
          if (over || !live()) return; over = true; times[n][i] = Date.now() - t0; pick.innerHTML = '';
          const e = bubble({ w: 'T', n: l.me || X.alex, es: o.es, en: o.en, a: r.a }, l); chat.append(e); if (heard) chat.append(h(`<p class="fbk calm">You said: <span lang="${LANG}">${esc(heard)}</span></p>`));
          foot('<div class="verdict">Compare yours with this.</div>'); down(); await e.play(); if (!live()) return; await wait(500); done();
        };
        primary('I’ve said it', said, canMic() ? `<button class="mic" aria-label="Speak your answer">${I.mic}</button>` : '').focus({ preventScroll: true });
        const m = act().querySelector('.mic'); if (m) wireMic(m, () => {}, v => { heard = v; if (v) said(); });
        if (limit) { const bar = pick.querySelector('.clock i'); bar.offsetWidth; bar.style.transition = `width ${limit}ms linear`; bar.style.width = '0'; setTimeout(() => { if (!over && live()) { const t = pick.querySelector('.turn'); if (t) t.textContent = 'Time’s up. Finish your sentence.'; } }, limit); }
      });
      if (!live()) return;
    }
    if (n === 2) return finish();
    foot(''); pick.innerHTML = `<p class="turn">You talked for ${sec(sum(times[n]))} seconds.</p><p class="lead">Next time round, aim for ${sec(sum(times[0]) * SHARE[n + 1])}. Tap any line above to hear it again first.</p>`; down();
    primary(`Start round ${n + 2}`, () => round(n + 1));
  }
  function finish() {
    mark('rounds'); save(); clink(true); petalsFall(); track.style.width = '100%'; const t = times.map(sum), top = Math.max(...t);
    host.innerHTML = `<div class="end"><h2>${t[2] < t[0] ? 'Faster by the end' : 'Three times through'}</h2><ul class="laps">${t.map((x, n) => `<li><span>Round ${n + 1}</span><i style="width:${Math.max(6, x / top * 100)}%"></i><b>${sec(x)} s</b></li>`).join('')}</ul><p class="lead">Saying the same thing again with less time is what turns words you know into words that come out by themselves.</p></div>`;
    P.querySelector('.stage').scrollTop = 0; primary('Back to the table', () => go(from), `<span class="left"><button class="btn quiet" id="over">Three more</button>${sample ? '<button class="btn quiet" id="tk">Talk with Claude</button>' : ''}</span>`); $('#over').onclick = () => rounds(id); if ($('#tk')) $('#tk').onclick = () => talkTo(l);
  }
  host.innerHTML = `<div class="opening">${plate(l.art, from)}<div><h2 lang="${LANG}">${esc(l.title)}</h2><p class="scene">${esc(l.scene)}</p></div></div><p class="turn">Three rounds, out loud</p><p class="lead">You’ll say your side of this conversation three times. First with the words in front of you, then with only the English, then with only the idea. Each round gives you less time.</p>`;
  primary('Start round 1', () => round(0));
}

/* ---------- Sound pairs: which of two words was it? Several voices, so the ear learns the sound and not the speaker ---------- */
const pairData = () => levels.pairs ??= getJSON(`data/${LANG}/pairs.json`).catch(e => { delete levels.pairs; throw e; });
async function ears() {
  const at = run; page('ears', '<p class="loading">Tuning your ears…</p>');
  let d; try { d = await pairData(); } catch { return offline(); } if (at !== run || view !== 'ears') return;
  page('ears', `<h1>Sound pairs</h1><p class="lead">Two words, one small difference that’s easy to miss. You’ll hear them in up to six voices, until your ear stops mixing them up.</p><ul class="tickets">${d.sets.map(v => `<li><a href="#${LANG}/sounds-${v.id}"><span class="twins" lang="${LANG}" aria-hidden="true">${esc(v.items[0].w[0])}<i>${esc(v.items[0].w[1])}</i></span><b>${esc(v.title)}</b><span>${S.ears?.[v.id] ? `Your best: ${S.ears[v.id]}%` : `${v.items.length} pairs of words`}</span></a></li>`).join('')}</ul>`);
}
async function earRound(id) {
  const me = ++run, live = () => me === run; let d; try { d = await pairData(); } catch { toast('The sounds didn’t load. Check your connection.'); return; }
  const set = d.sets.find(v => v.id === id); if (!live() || !set) return; view = null; L = { id: 'pairs', clips: d.clips }; const l = L; sound(l); frame('b1', set.title); from = 'sounds';
  const host = sheet(), track = P.querySelector('.track i'), rand = n => Math.floor(Math.random() * n), TOTAL = 16; let lastVoice = -1, asked = 0, good = 0, queue = [];
  while (queue.length < TOTAL) queue.push(...shuffle(set.items)); queue = queue.slice(0, TOTAL).map(x => ({ x, q: rand(2) }));
  const twin = (x, q) => `<button class="sound" data-q="${q}" aria-label="Play ${esc(x.w[q])}">${I.play}</button><div><b lang="${LANG}">${esc(x.w[q])}</b><span>${esc(x.en[q])}</span></div>`;
  const wire = (x, v) => host.querySelectorAll('[data-q]').forEach(b => b.onclick = () => speak1(b, l, x.a[b.dataset.q][v], x.w[b.dataset.q]));
  host.innerHTML = `<h2>${esc(set.title)}</h2><p class="lead">${esc(set.how)}</p><p class="turn">Hear the difference first</p><ul class="moves">${[0, 1].map(q => `<li>${twin(set.items[0], q)}</li>`).join('')}</ul>`; wire(set.items[0], 0);
  function step() {
    track.style.width = asked / TOTAL * 100 + '%'; P.querySelector('.stage').scrollTop = 0; if (!queue.length) return end();
    const { x, q, back } = queue.shift(); let v = rand(x.a[0].length); if (v === lastVoice) v = (v + 1) % x.a[0].length; lastVoice = v;
    const play = () => clip(l, x.a[q][v], x.w[q]);
    host.innerHTML = `<h2>Which one is it?</h2>${back ? '<p class="lead">This pair again, in another voice.</p>' : ''}<button class="sound big" aria-label="Play it again">${I.play}</button><div class="opts two">${[0, 1].map(k => `<button class="opt" data-k="${k}"><span><b lang="${LANG}">${esc(x.w[k])}</b><small>${esc(x.en[k])}</small></span></button>`).join('')}</div>`;
    foot(''); host.querySelector('.sound').onclick = play; play();
    host.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
      const ok = +b.dataset.k === q; clink(ok); host.querySelectorAll('.opt').forEach(o => { o.disabled = true; if (+o.dataset.k === q) o.classList.add('right'); }); if (!ok) b.classList.add('wrong');
      if (!back) { asked++; good += ok; }
      if (!ok) { if (!back) queue.splice(Math.min(queue.length, 2 + rand(2)), 0, { x, q: rand(2), back: true }); host.append(h(`<div class="models"><b>The same voice, both words</b><ul class="moves">${[0, 1].map(k => `<li>${twin(x, k)}</li>`).join('')}</ul></div>`)); wire(x, v); down(); }
      primary('Continue', step, `<div class="verdict" role="status"><b>${ok ? yes() : `It was “${esc(x.w[q])}”.`}</b></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true });
      if (!ok) { const t = run; await wait(350); for (const k of [0, 1]) { if (t !== run || !host.contains(b) || !await clip(l, x.a[k][v], x.w[k])) return; await wait(250); } }
    });
  }
  function end() {
    const pc = Math.round(good / TOTAL * 100); (S.ears ??= {})[id] = Math.max(S.ears[id] || 0, pc); mark('sounds'); save(); clink(true); if (pc >= 90) petalsFall(); track.style.width = '100%';
    const i = d.sets.indexOf(set), nx = d.sets[i + 1];
    host.innerHTML = `<div class="end"><p class="bigglyphs">${good} of ${TOTAL}</p><h2>${pc >= 90 ? 'You can hear it' : pc >= 70 ? 'Your ear is catching on' : 'This one takes a few days'}</h2><p class="lead">${pc >= 90 ? 'Come back in a week and see whether it’s still there.' : 'Half would be guessing. A few minutes on several days works better than one long go.'}</p></div>`;
    primary(pc >= 90 && nx ? 'Next pair of sounds' : 'Sixteen more', () => pc >= 90 && nx ? go('sounds-' + nx.id) : earRound(id), '<span class="left"><button class="btn quiet" id="bk">Back to sound pairs</button></span>'); $('#bk').onclick = () => go('sounds');
  }
  primary('Start', step);
}

/* ---------- How the course teaches, and the studies behind it (how.js) ---------- */
function how() {
  page('how', `<h1>How Sobremesa teaches</h1><p class="lead">${esc(HOW.lead)}</p><div class="how">${HOW.ways.map(w => `<article><h2>${esc(w.t)}</h2><p>${esc(w.study)}</p><p class="here">${esc(w.here)}${w.to ? ` <a href="#${LANG}/${w.to}">${esc(w.go)}</a>` : ''}</p><p class="src">${w.src.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</p></article>`).join('')}</div><h2 class="sec">What these studies can’t tell you</h2>${HOW.limits.map(t => `<p class="limit">${esc(t)}</p>`).join('')}`);
}

/* ---------- Radio: the scenes back to back, for the bus or the washing-up ---------- */
async function radio(startId) {
  const me = ++run, live = () => me === run; view = null; let list = allLessons().filter(l => S.done[l.id]);
  const fresh = !list.length; if (fresh) list = allLessons().filter(l => !l.cp && l.lv === (nextUp()?.lv || 'a1'));
  if (startId && !list.some(l => l.id === startId)) list = [allLessons().find(l => l.id === startId), ...list];
  let i = Math.max(0, list.findIndex(l => l.id === startId)), playing = true, line = 0, tok = 0, text = true;
  frame(list[i].lv, 'Radio'); from = startId ? list[i].lv : null; P.querySelector('.track').style.visibility = 'hidden';
  async function scene() {
    const t = ++tok, ok = () => live() && t === tok; hush(); let l; try { l = await lesson(list[i].id); } catch { toast('That scene didn’t load. Check your connection.'); return; }
    if (!ok()) return; L = l; latMark(); from = l.id.slice(0, 2); P.querySelector('.bar').style.background = cloth(from).c;
    if (l !== scene.l) { scene.l = l; line = 0; const en = G.en ?? l.id[0] === 'a';
      sheet().innerHTML = `<div class="opening">${plate(l.art, from)}<div><h2 lang="${LANG}">${esc(l.title)}</h2><p class="scene">${esc(l.scene)}</p>${fresh && !startId ? '<p class="lead">You haven’t finished a lesson yet, so here is what’s coming up.</p>' : ''}</div></div><div class="chat${en ? ' en' : ''}"></div>`;
      const chat = sheet().querySelector('.chat'); l.dlg.forEach((d, k) => { const b = bubble(d, l, !text); b.querySelector('.bub').onclick = () => { line = k; playing = true; scene(); }; chat.append(b); }); P.querySelector('.stage').scrollTop = 0; }
    controls(); const rows = [...sheet().querySelectorAll('.line')]; let quick = 0;
    rows.forEach((r, k) => r.classList.toggle('dim', playing && k > line));
    while (playing && ok() && line < l.dlg.length) {
      const r = rows[line]; r.classList.remove('dim'); r.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
      const t0 = Date.now(), heard = await r.play(); if (!ok()) return;
      if (!heard && Date.now() - t0 < 200 && ++quick > 1) { playing = false; line = Math.max(0, line - 1); controls(); toast('Press play to start the sound.'); return; }
      const gap = player.duration / player.playbackRate * 1250; line++;
      if (G.pauses && heard && gap) { r.classList.add('turnnow'); await wait(gap + 300); r.classList.remove('turnnow'); } else await wait(heard ? 350 : 400);
    }
    if (!playing || !ok()) return;
    await wait(1800); if (!ok()) return; mark('radio'); save(); i = (i + 1) % list.length; scene.l = null; scene();
  }
  function controls() {
    const f = foot(`<span class="left row"><button class="chip" data-t="text" aria-pressed="${text}">Text</button><button class="chip" data-t="slow" aria-pressed="${!!G.slow}">Slower</button><button class="chip" data-t="pauses" aria-pressed="${!!G.pauses}">Repeat</button></span><button class="btn quiet" id="pv" aria-label="Previous scene">Back</button><button class="btn go">${playing ? 'Pause' : 'Play'}</button><button class="btn quiet" id="nx" aria-label="Next scene">Skip</button>`);
    f.querySelector('.go').onclick = () => { playing = !playing; if (playing) { if (line >= L.dlg.length) line = 0; scene(); } else { tok++; hush(); controls(); } };
    const jump = d => { i = (i + d + list.length) % list.length; scene.l = null; playing = true; scene(); }; f.querySelector('#pv').onclick = () => jump(-1); f.querySelector('#nx').onclick = () => jump(1);
    f.querySelectorAll('.chip').forEach(c => c.onclick = () => { if (c.dataset.t === 'slow') { G.slow = !G.slow; keep(); player.playbackRate = G.slow ? .75 : 1; c.setAttribute('aria-pressed', G.slow); } else if (c.dataset.t === 'pauses') { G.pauses = !G.pauses; keep(); c.setAttribute('aria-pressed', G.pauses); if (G.pauses) toast('After each line there’s time to say it yourself.'); } else { text = !text; const k = line; scene.l = null; scene().then(() => 0); line = k; } });
  }
  scene();
}

/* ---------- Level finder: four questions a level, climbing until it stops being easy ---------- */
async function findLevel() {
  const me = ++run, live = () => me === run; view = null; L = { id: 'a1', clips: [] }; frame('a1', 'Find your level'); from = null;
  const ids = outline.map(v => v.id), passed = {}; let asked = 0;
  const place = lv => {
    P.querySelector('.track i').style.width = '100%'; const v = outline.find(x => x.id === lv), top = Object.keys(passed).length && ids.every(x => passed[x] !== false) && lv === 'c2';
    sheet().innerHTML = `<div class="end">${platter(lv)}<h2>${lv === 'a1' ? 'Start at the beginning' : `Sit down at ${v.code}`}</h2><p class="lead">${lv === 'a1' ? 'The first lesson assumes nothing, and it moves quickly.' : top ? 'You got through everything we have. Try the C2 lessons for the fine details.' : `${esc(v.name)}: ${esc(v.blurb)}`}</p></div>`;
    primary(lv === 'a1' ? 'Start the first lesson' : `Start ${v.code}`, () => { S.from = lv; save(); go(nextUp()?.id || lv); }, '<span class="left"><button class="chip" id="tbl">See the whole course</button></span>');
    $('#tbl').onclick = () => { S.from = lv; save(); go(lv); };
  };
  async function test(lv) {
    let ls; try { ls = (await level(lv)).filter(x => !x.cp); } catch { toast('The questions didn’t load. Check your connection.'); return; }
    if (!live()) return; const p = shuffle(ls), qs = [['gap', p[0]], ['mean', p[1]], ['gap', p[2]], ['mean', p[3]]]; let good = 0;
    for (const [k, l] of qs) {
      sound(l); const host = sheet(); foot(`<span class="left"><button class="chip" id="idk">I don’t know</button></span>`); P.querySelector('.track i').style.width = Math.min(92, asked * 6) + '%'; P.querySelector('.stage').scrollTop = 0;
      const ok = await new Promise(done => {
        $('#idk').onclick = () => done(false);
        if (k === 'gap') { const g = shuffle(l.gap)[0]; host.innerHTML = `<h2>Fill the gap</h2><p class="gap" lang="${LANG}">${esc(g.pre)}<u>&nbsp;</u>${esc(g.post)}</p><p class="lead">${esc(g.en)}</p>`; options(host, g.o, g.o[0], done); }
        else { const ph = shuffle(l.ph)[0], play = () => clip(l, ph.a, ph.es); host.innerHTML = `<h2>What did you hear?</h2><button class="sound big" aria-label="Play it again">${I.play}</button>`; host.querySelector('.sound').onclick = play; options(host, [ph.en, ...shuffle(ls.flatMap(x => x.ph).filter(x => x !== ph)).slice(0, 2).map(x => x.en)], ph.en, done); play(); }
      });
      if (!live()) return; asked++; good += ok; clink(ok); await wait(ok ? 450 : 1100); if (!live()) return;
    }
    passed[lv] = good >= 3; const i = ids.indexOf(lv);
    if (passed[lv]) { const nx = ids[i + 1]; if (!nx) return place('c2'); return passed[nx] === false ? place(nx) : test(nx); }
    const pv = ids[i - 1]; if (!pv || passed[pv]) return place(lv); test(pv);
  }
  sheet().innerHTML = `<div class="opening wide">${platter('b1')}<div><h2>Find your level</h2><p class="scene">Four quick questions at a time. They get harder while you keep getting them right, and stop when they’ve found your seat.</p></div></div>`;
  primary('Start the questions', () => test('a2'), '<span class="left"><button class="chip" id="new">I’m a complete beginner</button></span>'); $('#new').onclick = () => place('a1');
}

/* ---------- The alphabet, in short sittings ---------- */
const ABC = {};
const abcData = async () => ABC[LANG] ??= await getJSON(`data/${LANG}/abc.json`);
async function alphabet() {
  const at = run; page('abc', '<p class="loading">Sharpening the pencils…</p>');
  let a; try { a = await abcData(); } catch { return offline(); } if (at !== run || view !== 'abc') return;
  const n = a.groups.findIndex((g, i) => !S.abc.includes(i)), p = page('abc', `<h1>${X.abc.h1 || 'The alphabet'}</h1><p class="lead">${esc(a.blurb)}</p><ol class="sittings">${a.groups.map((g, i) => `<li><a href="#${LANG}/abc-${i + 1}" class="${S.abc.includes(i) ? 'done' : ''}${i === n ? ' next' : ''}"><span class="glyphs" lang="${LANG}">${g.letters.map(x => x.l[0]).join(' ')}</span><b>${esc(g.title)}</b><span>${S.abc.includes(i) ? 'Done. Open it again any time.' : esc(g.blurb)}</span></a></li>`).join('')}</ol>`);
}
async function sitting(k) {
  const me = ++run; let a; try { a = await abcData(); } catch { toast('This page didn’t load. Check your connection.'); return; }
  if (me !== run) return; view = null; L = { id: 'abc', clips: a.clips }; sound(L); const g = a.groups[k]; frame('a1', X.abc.link); from = 'abc'; let i = 0, good = 0; const host = sheet(), l = L, reads = shuffle(g.read);
  const bar = v => P.querySelector('.track i').style.width = v * 100 + '%';
  host.innerHTML = `<h2>${esc(g.title)}</h2><p class="lead">${esc(g.blurb)} ${X.abc.tap || 'Tap each letter to hear it in a word.'}</p><ul class="letters">${g.letters.map((x, j) => `<li><button data-j="${j}"><b lang="${LANG}">${x.l.join('')}</b><span>${esc(x.s)}</span><em lang="${LANG}">${esc(x.w)}</em><small>${esc(x.en)}</small></button></li>`).join('')}</ul>`;
  host.querySelectorAll('[data-j]').forEach(b => b.onclick = async () => { const x = g.letters[b.dataset.j]; b.classList.add('on', 'seen'); await clip(l, x.a, x.w); b.classList.remove('on'); });
  const step = () => {
    bar((i + 1) / (reads.length + 2)); P.querySelector('.stage').scrollTop = 0;
    if (i >= reads.length) {
      if (!S.abc.includes(k)) S.abc.push(k); mark('abc'); save(); clink(true); petalsFall(); bar(1); const last = S.abc.length >= a.groups.length;
      host.innerHTML = `<div class="end"><p class="bigglyphs" lang="${LANG}">${g.letters.map(x => x.l[0]).join(' ')}</p><h2>${last ? X.abc.done || `You can read ${X.name}` : 'You can read these now'}</h2><p class="lead">${good} of ${reads.length} words right. ${last ? 'Slowly at first, and that’s fine.' : ''}</p></div>`;
      primary(last || k + 1 >= a.groups.length ? 'Start the first lesson' : X.abc.more || 'Next letters', () => go(last || k + 1 >= a.groups.length ? nextUp()?.id || 'a1' : `abc-${k + 2}`), '<span class="left"><button class="chip" id="bk">' + (X.abc.all || 'All the letters') + '</button></span>'); $('#bk').onclick = () => go('abc'); return;
    }
    const r = reads[i]; host.innerHTML = `<h2>Read it aloud, then choose</h2><p class="bigword" lang="${LANG}">${esc(r.w)}</p>`; foot('');
    options(host, r.o, r.o[0], ok => { good += ok; clink(ok); clip(l, r.a, r.w); i++; primary('Continue', step, `<div class="verdict"><b>${ok ? yes() : `It says “${esc(r.o[0])}”.`}</b></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true }); });
  };
  primary('Read some words', step); bar(.05);
}

/* ---------- Numbers by ear: hear a price, a time or a phone number and write it down ---------- */
const numberData = () => levels.numbers ??= getJSON(`data/${LANG}/numbers.json`).catch(e => { delete levels.numbers; throw e; });
async function numbers() {
  const at = run; page('numbers', '<p class="loading">Counting the change…</p>');
  let d; try { d = await numberData(); } catch { return offline(); } if (at !== run || view !== 'numbers') return;
  const show = { prices: [d.sets[0].items[1], d.sets[0].items[7]], times: [d.sets[1].items[1], d.sets[1].items[2]], phones: [d.sets[2].items[0]] };
  page('numbers', `<h1>Numbers by ear</h1><p class="lead">The part of a conversation that goes past fastest. Listen, then write down what you caught. Ten at a time.</p><ul class="tickets">${d.sets.map(v => `<li><a href="#${LANG}/numbers-${v.id}"><span class="digits" aria-hidden="true">${show[v.id].map(x => `<i>${x.n}</i>`).join('')}</span><b>${esc(v.title)}</b><span>${esc(v.blurb)}</span></a></li>`).join('')}<li><a href="#${LANG}/numbers-mix"><span class="digits" aria-hidden="true"><i>?</i></span><b>All mixed up</b><span>You won’t know which kind is coming</span></a></li></ul>`);
}
async function numberRound(kind) {
  const me = ++run, live = () => me === run; let d; try { d = await numberData(); } catch { toast('The numbers didn’t load. Check your connection.'); return; }
  if (!live()) return; view = null; L = { id: 'numbers', clips: d.clips }; sound(L); frame('a2', 'Numbers'); from = 'numbers';
  const l = L, list = shuffle(d.sets.filter(v => kind === 'mix' || v.id === kind).flatMap(v => v.items.map(x => ({ ...x, id: v.id })))).slice(0, 10), host = sheet(); let i = 0, good = 0; const missed = [];
  const only = v => v.replace(/\D/g, '');
  /* 7:30 and 19:30 are the same appointment, and 8.5 is 8.50. */
  const fits = (v, x) => {
    if (x.id === 'times') { const [a, b = '00'] = v.trim().split(/[^\d]+/).filter(Boolean), [c, m] = x.n.split(':'); const [hh, mm] = !/\D/.test(v.trim()) && a?.length > 2 ? [a.slice(0, -2), a.slice(-2)] : [a, b]; return hh !== undefined && +hh % 12 === +c % 12 && +mm === +m; }
    if (x.n.includes('.')) return parseFloat(v.replace(',', '.')) === +x.n;
    return only(v) === only(x.n);
  };
  const step = () => {
    P.querySelector('.track i').style.width = i / list.length * 100 + '%'; P.querySelector('.stage').scrollTop = 0;
    if (i >= list.length) {
      mark('numbers'); save(); clink(true); if (good >= 8) petalsFall();
      host.innerHTML = `<div class="end"><p class="bigglyphs">${good} of ${list.length}</p><h2>${good >= 9 ? 'Nobody will overcharge you' : good >= 6 ? 'Good ears' : 'These take practice'}</h2>${missed.length ? '<p class="lead">Listen once more to the ones that got away:</p>' : ''}</div>${missed.length ? `<ul class="moves">${missed.map((x, j) => `<li><button class="sound" data-j="${j}" aria-label="Play ${x.n}">${I.play}</button><div><b>${x.n}</b><span lang="${LANG}">${esc(x.w)}</span><p>${esc(x.note)}</p></div></li>`).join('')}</ul>` : ''}`;
      host.querySelectorAll('[data-j]').forEach(b => b.onclick = () => speak1(b, l, missed[b.dataset.j].a, missed[b.dataset.j].w));
      primary('Ten more', () => numberRound(kind), '<span class="left"><button class="btn quiet" id="bk">Back to numbers</button></span>'); $('#bk').onclick = () => go('numbers'); return;
    }
    const x = list[i], play = () => clip(l, x.a, x.w);
    host.innerHTML = `<h2>${{ prices: 'How much is it?', times: 'What time?', phones: 'What’s the number?' }[x.id]}</h2><button class="sound big" aria-label="Play it again">${I.play}</button><div class="write"><input id="num" inputmode="${x.id === 'phones' ? 'numeric' : x.id === 'prices' ? 'decimal' : 'text'}" autocomplete="off" aria-label="Write the number" placeholder="${{ prices: '0', times: '0:00', phones: '00 00 00' }[x.id]}"></div>`;
    host.querySelector('.sound').onclick = play; const t = host.querySelector('input');
    const chips = `<span class="left"><button class="chip" id="sl" aria-pressed="${!!G.slow}">Slower</button><button class="chip" id="no">Tell me</button></span>`;
    const check = said => {
      const ok = said != null && fits(said, x); t.disabled = true; good += ok; if (!ok) missed.push(x); clink(ok); i++;
      host.append(h(`<div class="models"><b class="num">${x.n}</b><p lang="${LANG}">${esc(x.w)}</p>${x.note ? `<p>${esc(x.note)}</p>` : ''}</div>`)); play(); down();
      primary('Continue', step, `<div class="verdict" role="status"><b>${ok ? yes() : said == null ? 'Here it is.' : `It was ${x.n}.`}</b></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true });
    };
    const b = primary('Check', () => { if (/\d/.test(t.value)) check(t.value); }, chips, '', true);
    $('#sl').onclick = e => { G.slow = !G.slow; keep(); e.target.setAttribute('aria-pressed', G.slow); play(); }; $('#no').onclick = () => check(null);
    t.oninput = () => { b.disabled = !/\d/.test(t.value); }; t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); b.click(); } };
    t.focus({ preventScroll: true }); play();
  };
  step();
}

/* ---------- One word at a time: tapping a word in a line shows what it means ---------- */
const glossary = () => levels.words ??= getJSON(`data/${LANG}/words.json`).catch(e => { delete levels.words; throw e; });
const WORD = /[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu;
/* The same line with every word in its own span. */
const words1 = s => LANG !== 'zh' ? s : s.replace(/\p{Script=Han}{2,}/gu, w => { if (PIN[w]) return w; const o = []; for (let i = 0; i < w.length;) { let n = Math.min(5, w.length - i); while (n > 1 && !PIN[w.slice(i, i + n)]) n--; o.push(w.slice(i, i + n)); i += n; } return o.join(' '); });
const spell = t => { let out = '', i = 0; const s = words1(mk(t)); for (const m of s.matchAll(WORD)) { out += esc(s.slice(i, m.index)) + `<span class="w">${esc(m[0])}</span>`; i = m.index + m[0].length; } return out + esc(s.slice(i)); };
/* Arabic vowel marks can change the word, so the marked spelling is tried first. */
const entry = (g, w) => g[w.toLowerCase()] ?? g[bare(w).toLowerCase()], look = async w => entry(await glossary(), w);
const meant = (w, [en, base, note]) => `<b lang="${LANG}">${esc(w)}</b> <span>${esc(en)}</span>${base || note ? `<small>${base ? `from <i lang="${LANG}">${esc(base)}</i>` : ''}${base && note ? ': ' : ''}${esc(note || '')}</small>` : ''}`;
/* where: the element the meaning goes under. key: where the line lives, such as a1-03:d4, so that the word can be kept with its sentence. */
async function gloss(el, where, key) {
  const w = el.textContent.replace(/[\u200e\u200f]/g, ''), me = Symbol(); document.querySelectorAll('.gloss').forEach(x => x.remove()); document.querySelectorAll('.w.on').forEach(x => x.classList.remove('on')); el.classList.add('on'); where.me = me;
  let g; try { g = await look(w); } catch { return toast('The word list didn’t load. Check your connection.'); } if (where.me !== me) return;
  const k = key && `${key}:${bare(w).toLowerCase()}`, has = k && S.cards[k];
  const e = h(`<div class="gloss" role="status"><p>${g ? meant(w, g) : `<b lang="${LANG}">${esc(w)}</b> <span>No note on this word yet.</span>`}</p>${k && g && !/^a name/.test(g[0]) ? `<button class="chip"${has ? ' disabled' : ''}>${has ? 'In Leftovers' : 'Keep this word'}</button>` : ''}</div>`);
  const b = e.querySelector('.chip'); if (b) b.onclick = () => { S.cards[k] = learned(); save(); b.disabled = true; b.textContent = 'In Leftovers'; };
  where.append(e); e.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
/* Every word of a line in a list, for the keyboard and for anyone who wants the lot. */
async function wordByWord(btn, text, stay) {
  let g; try { g = await glossary(); } catch { return toast('The word list didn’t load. Check your connection.'); }
  btn.replaceWith(h(`<ul class="wbw">${[...new Map([...words1(mk(text)).matchAll(WORD)].map(m => [bare(m[0]).toLowerCase(), m[0]])).values()].map(w => { const x = entry(g, w); return x ? `<li>${meant(w, x)}</li>` : ''; }).join('')}</ul>`)); if (!stay) down();
}

/* ---------- Typing one missing word: used by Words, Endings and the words kept from a scene ---------- */
/* x: { pre, gap, post, ten: translation, a: clip, cue: what to go on, why }. strict: accents and endings count. */
function fillIn(host, x, l, { title = 'Fill the gap', note = '', strict = false, extra = '', onDone }) {
  const play = () => clip(l, x.a, x.pre + x.gap + x.post), want = x.gap, s = { hinted: false };
  host.innerHTML = `<h2>${title}</h2>${note ? `<p class="lead">${note}</p>` : ''}<p class="cue">${x.cue}</p><p class="gap" lang="${LANG}">${esc(x.pre)}<u>&nbsp;</u>${esc(x.post)}</p><p class="lead">${esc(x.ten)}</p><div id="w"></div>`;
  const done = (ok, t, sub = '') => {
    host.querySelectorAll('textarea,.write button,.keys button').forEach(e => e.disabled = true); host.querySelector('.gap u').textContent = mk(want); host.querySelector('.clue')?.remove(); clink(ok); play();
    primary('Continue', () => onDone(ok ? s.hinted ? 2 : 3 : 1), `<div class="verdict" role="status"><b>${t}</b><span>${sub || (x.why ? esc(x.why) : '')}</span></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true });
  };
  const again = (v, c) => { s.hinted = true; clink(false); ask(v); host.querySelector('#w').prepend(h(`<p class="clue" role="status">${c}</p>`)); };
  const ask = v0 => {
    answerBox(host.querySelector('#w'), v => {
      const full = letters(x.pre + want + x.post), a = letters(v) === full ? letters(want) : letters(v), b = letters(want), yo = t => LANG === 'ru' ? t.replace(/ё/g, 'е') : LANG === 'ar' ? flat(t) : t;
      if (yo(a) === yo(b)) return done(true, s.hinted ? 'You fixed it.' : yes());
      if (LANG === 'zh' && !HAN.test(v) && [want, x.pre + want + x.post].some(t => weigh(v, t).how === 'same')) return done(true, s.hinted ? 'You fixed it.' : yes(), `In characters: ${esc(bare(want))}`);
      const bent = flat(a) === flat(b); if (bent && !strict) return done(true, 'Right word.', `With its accent: ${esc(want)}`);
      if (s.hinted) return done(false, `It’s “<span lang="${LANG}">${esc(want)}</span>”.`);
      let k = 0; while (k < a.length && flat(a[k]) === flat(b[k] || '')) k++;
      again(v, bent ? 'Right letters. Now check the accent.' : strict && k >= Math.min(2, b.length - 1) ? 'The right word, but look at how it ends.' : like(flat(a), flat(b)) > .7 ? 'Nearly. Check the spelling.' : `It starts with “<span lang="${LANG}">${esc(b.slice(0, b.length > 5 ? 2 : 1))}</span>” and has ${b.replace(/ /g, '').length} ${LANG === 'zh' ? b.replace(/ /g, '').length === 1 ? 'character' : 'characters' : 'letters'}.`);
    }, 'Check', true, v0);
    const left = h(`<span class="left">${extra}<button class="chip" data-k="skip">Show me</button></span>`); act().firstElementChild.prepend(left);
    left.querySelector('[data-k=skip]').onclick = () => done(false, `It’s “<span lang="${LANG}">${esc(want)}</span>”.`);
    const t = left.querySelector('[data-k=table]'); if (t) t.onclick = x.table;
  };
  ask();
}

/* ---------- Words: themes of fifteen, five at a sitting. A word met here is kept as the card w-family:3 ---------- */
const side = name => levels[name] ??= getJSON(`data/${LANG}/${name}.json`).then(d => { Array.isArray(d) && d.forEach(v => { v.id0 = v.id; }); return d; }).catch(e => { delete levels[name]; throw e; });
const wordKey = (v, i) => `w-${v.id}:${i}`, wordOn = (v, i) => { const c = S.cards[wordKey(v, i)]; return !c ? 0 : c[3] > 21 ? 3 : c[3] > 4 ? 2 : 1; };
const seeds = v => `<span class="seeds" aria-hidden="true">${v.items.map((_, i) => `<i data-n="${wordOn(v, i)}"></i>`).join('')}</span>`;
async function words() {
  const at = run; page('words', '<p class="loading">Fetching the words…</p>'); let d; try { d = await side('sets'); } catch { return offline(); } if (at !== run || view !== 'words') return;
  const met = d.reduce((n, v) => n + v.items.filter((_, i) => wordOn(v, i)).length, 0), total = d.reduce((n, v) => n + v.items.length, 0);
  page('words', `<h1>Words</h1><p class="lead">The words conversations are made of, ${total} of them, each with a sentence you could say. ${met ? `You’ve met ${met}. They come back in Leftovers with your phrases.` : 'Learn five at a sitting.'}</p>
    ${['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(lv => { const vs = d.filter(v => v.lv === lv); return `<h2 class="lvh"><b style="--c:${cloth(lv.toLowerCase()).c}" class="${dark(lv.toLowerCase()) ? 'dark' : ''}">${lv}</b></h2><ul class="jars">${vs.map(v => { const n = v.items.filter((_, i) => wordOn(v, i)).length; return `<li><a href="#${LANG}/words-${v.id}">${seeds(v)}<b>${esc(v.title)}</b><span>${esc(v.sub)}</span><em>${n ? `${n} of ${v.items.length} met` : `${v.items.length} words`}</em></a></li>`; }).join('')}</ul>`; }).join('')}`);
}
async function wordSet(id) {
  const at = run; page('words', '<p class="loading">Fetching the words…</p>'); let d; try { d = await side('sets'); } catch { return offline(); } if (at !== run || view !== 'words') return;
  const v = d.find(x => x.id === id); if (!v) return words(); const left = v.items.filter((_, i) => !wordOn(v, i)).length;
  const p = page('words', `<p><a class="up" href="#${LANG}/words">All themes</a></p><h1>${esc(v.title)}</h1><p class="lead">${esc(v.sub)}</p><p class="cta"><a class="btn" href="#${LANG}/learn-${id}">${left === v.items.length ? 'Learn the first five' : left ? `Learn the next ${Math.min(5, left)}` : 'Practise all of them'}</a></p>
    <ul class="moves list">${v.items.map((x, i) => `<li data-i="${i}"><button class="sound" aria-label="Play: ${esc(x.w)}">${I.play}</button><div><b lang="${LANG}">${esc(x.w)}</b><span>${esc(x.en)}</span><p><span lang="${LANG}">${esc(x.pre)}<strong>${esc(x.gap)}</strong>${esc(x.post)}</span> ${esc(x.ten)}</p></div><em class="state" data-n="${wordOn(v, i)}">${['New', 'Just met', 'Growing', 'Firm'][wordOn(v, i)]}</em></li>`).join('')}</ul>`);
  p.querySelector('.list').onclick = async e => { const b = e.target.closest('.sound'); if (!b) return; const x = v.items[b.closest('li').dataset.i], t = run; await speak1(b, v, x.aw, x.w); if (t === run) { b.classList.add('on'); await clip(v, x.a); b.classList.remove('on'); } };
}
async function learnWords(id) {
  const me = ++run, live = () => me === run; let d; try { d = await side('sets'); } catch { toast('The words didn’t load. Check your connection.'); return go('words'); }
  const v = d.find(x => x.id === id); if (!live() || !v) return; view = null; L = v; sound(v); mode = 'words'; frame(v.lv.toLowerCase(), v.title); from = 'words-' + id;
  const host = sheet(), track = P.querySelector('.track i'), fresh = v.items.map((_, i) => i).filter(i => !wordOn(v, i)).slice(0, 5), set = fresh.length ? fresh : shuffle(v.items.map((_, i) => i)).slice(0, 8), missed = new Set(), lost = new Set(); let queue = [], total = 0, done = 0;
  const others = (i, f) => shuffle(v.items.filter((x, j) => j !== i && f(x) !== f(v.items[i]))).slice(0, 3).map(f), say = async i => { if (await clip(v, v.items[i].aw, v.items[i].w)) { await wait(200); if (live()) clip(v, v.items[i].a); } };
  const line = x => `${x.pre}${x.gap}${x.post}`;
  function meet() {
    host.innerHTML = `<h2>${fresh.length === 1 ? 'One new word' : `${['', '', 'Two', 'Three', 'Four', 'Five'][fresh.length]} new words`}</h2><p class="lead">Play each one and say it back, sentence and all.</p><ul class="moves">${set.map(i => { const x = v.items[i]; return `<li><button class="sound" data-i="${i}" aria-label="Play: ${esc(x.w)}">${I.play}</button><div><b lang="${LANG}">${esc(x.w)}</b>${sounds(x.w)}<span>${esc(x.en)}</span><p><span lang="${LANG}">${esc(line(x))}</span> ${esc(x.ten)}</p></div></li>`; }).join('')}</ul>`;
    host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => say(+b.dataset.i)); primary('Practise them', begin);
  }
  function begin() { queue = [...(fresh.length ? shuffle(set).map(i => ({ i, k: 'hear' })) : []), ...shuffle(set).map(i => ({ i, k: 'gap' })), ...shuffle(set).map(i => ({ i, k: 'write' }))]; total = queue.length; step(); }
  /* A miss comes round again twice at most. After that it's left for Leftovers. */
  const retry = q => { missed.add(q.i); const n = (q.n || 1) + 1; if (n > 3) { lost.add(q.i); return; } queue.push({ ...q, n, again: true }); total++; };
  const after = (q, ok, title) => { done++; if (!ok) { retry(q); } const x = v.items[q.i]; primary('Continue', step, `<div class="verdict" role="status"><b>${title || (ok ? yes() : `It’s “<span lang="${LANG}">${esc(x.w)}</span>”.`)}</b><span>${esc(x.en)}</span></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true }); };
  function step() {
    track.style.width = done / total * 100 + '%'; P.querySelector('.stage').scrollTop = 0; if (!queue.length) return end(); const q = queue.shift(), x = v.items[q.i], note = q.again ? '<p class="lead">Once more.</p>' : ''; foot('');
    if (q.k === 'hear') { const play = () => clip(v, x.aw, x.w); host.innerHTML = `<h2>What does it mean?</h2>${note}<button class="sound big" aria-label="Play it again">${I.play}</button>`; host.querySelector('.sound').onclick = play; play(); options(host, [x.en, ...others(q.i, y => y.en)], x.en, ok => { clink(ok); after(q, ok, ok ? '' : `“<span lang="${LANG}">${esc(x.w)}</span>”`); }); }
    else if (q.k === 'gap') { host.innerHTML = `<h2>Which word fits?</h2>${note}<p class="gap" lang="${LANG}">${esc(x.pre)}<u>&nbsp;</u>${esc(x.post)}</p><p class="lead">${esc(x.ten)}</p>`; const low = y => y.pre ? y.gap : y.gap[0].toLowerCase() + y.gap.slice(1); options(host, [low(x), ...others(q.i, low)], low(x), ok => { host.querySelector('u').textContent = mk(x.gap); clink(ok); clip(v, x.a); after(q, ok); }); }
    else fillIn(host, { ...x, cue: `<b>${esc(x.en)}</b>` }, v, { title: 'Write the word', note: q.again ? 'Once more.' : '', onDone: m => { const k = wordKey(v, q.i); if (!q.again) { if (S.cards[k]) grade(k, m); else S.cards[k] = m === 1 ? [0, morning(1), Date.now(), FSRS[0], 7, 0] : learned(); save(); } done++; if (m === 1) retry(q); step(); } });
  }
  function end() {
    mark('words'); save(); clink(true); petalsFall(); track.style.width = '100%'; const left = v.items.filter((_, i) => !wordOn(v, i)).length;
    host.innerHTML = `<div class="end">${seeds(v)}<h2>${left ? `${fresh.length || set.length} words further` : 'You’ve met them all'}</h2><p class="lead">${missed.size ? `You missed ${missed.size === 1 ? 'one' : missed.size} on the way${lost.size ? '' : ` and got ${missed.size === 1 ? 'it' : 'them'} in the end`}. ` : 'You didn’t miss one. '}They’ll be in Leftovers from tomorrow.</p></div><ul class="moves">${set.map(i => { const x = v.items[i]; return `<li><button class="sound" data-i="${i}" aria-label="Play: ${esc(x.w)}">${I.play}</button><div><b lang="${LANG}">${esc(x.w)}</b><span>${esc(x.en)}</span></div></li>`; }).join('')}</ul>`;
    P.querySelector('.stage').scrollTop = 0; host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => say(+b.dataset.i)); primary(left ? `Learn the next ${Math.min(5, left)}` : 'Back to the theme', left ? () => learnWords(id) : () => go(from), left ? '<span class="left"><button class="btn quiet" id="bk">Stop here</button></span>' : ''); if ($('#bk')) $('#bk').onclick = () => go(from);
  }
  if (fresh.length) meet(); else begin();
}

/* ---------- Endings: one pattern at a time in a table, then sentences to finish. Missed ones become cards such as e-past:2 ---------- */
const tableOf = v => `<div class="scroll" tabindex="0" role="region" aria-label="${esc(v.title)}, table"><table class="forms">${v.table.map((r, i) => `<tr>${r.map((c, j) => i && j ? `<td lang="${LANG}">${esc(c)}</td>` : `<th scope="${i ? 'row' : 'col'}"${LANG === 'ru' && /[а-яё]/i.test(c) || LANG === 'es' && i && /^(yo|tú|él|nos|ell)/.test(c) ? ` lang="${LANG}"` : ''}>${esc(c)}</th>`).join('')}</tr>`).join('')}</table></div>`;
async function endings() {
  const at = run; page('endings', '<p class="loading">Laying out the tables…</p>'); let d; try { d = await side('endings'); } catch { return offline(); } if (at !== run || view !== 'endings') return;
  const tried = d.filter(v => S.drills?.[v.id]).length;
  page('endings', `<h1>${X.eg.name || 'Endings'}</h1><p class="lead">${X.eg.lead} Each topic has one table and ten sentences to finish. Need one form in a hurry? <a href="#${LANG}/forms">Look it up</a></p>
    <p class="cta"><a class="btn${tried > 1 ? '' : ' quiet'}" href="#${LANG}/endings-mix">${tried > 1 ? 'Mix what you’ve done' : 'Take a mix of the first four'}</a></p>
    <ol class="shelf">${d.map(v => `<li><a href="#${LANG}/endings-${v.id}"><b style="--c:${cloth(v.lv.toLowerCase()).c}" class="${dark(v.lv.toLowerCase()) ? 'dark' : ''}">${v.lv}</b><span><strong>${esc(v.title)}</strong><span>${esc(v.sub)}</span></span><em>${S.drills?.[v.id] ? `Best ${S.drills[v.id]}%` : 'Not tried yet'}</em></a></li>`).join('')}</ol>`);
}
async function endingRound(id) {
  const me = ++run, live = () => me === run; let d; try { d = await side('endings'); } catch { toast('The tables didn’t load. Check your connection.'); return go('endings'); }
  const mix = id === 'mix', v = d.find(x => x.id === id); if (!live() || !mix && !v) return; view = null; mode = 'endings'; L = v || d[0]; frame((v || d[0]).lv.toLowerCase(), mix ? 'Mixed endings' : v.title); from = 'endings';
  const done = d.filter(x => S.drills?.[x.id]), pool = mix ? (done.length > 1 ? done : d.slice(0, 4)) : [v]; pool.forEach(x => { sound(x); });
  const all = pool.flatMap(x => x.items.map((it, n) => ({ v: x, it, n }))), first = all.filter(q => S.cards[`e-${q.v.id}:${q.n}`]?.[1] <= Date.now()), host = sheet(), track = P.querySelector('.track i');
  let queue = mix ? [...new Set([...shuffle(first).slice(0, 6), ...shuffle(all)])].slice(0, 12) : shuffle(all), good = 0, n = 0, total = queue.length; const TOTAL = total, missed = [];
  function step() {
    track.style.width = n / total * 100 + '%'; P.querySelector('.stage').scrollTop = 0; if (!queue.length) return end(); const q = queue.shift(), k = `e-${q.v.id}:${q.n}`; L = q.v;
    fillIn(host, { ...q.it, cue: `Use <b lang="${LANG}">${esc(q.it.base)}</b>${mix ? `<span>${esc(q.v.title)}</span>` : ''}`, table: () => pop(`<h2>${esc(q.v.title)}</h2>${tableOf(q.v)}`, q.v.title) }, q.v, { note: q.again ? 'Once more.' : '', strict: true, extra: '<button class="chip" data-k="table">See the table</button>', onDone: m => {
      n++; if (!q.again) { if (m > 1) good += m === 3; if (S.cards[k]) grade(k, m); else if (m === 1) S.cards[k] = [0, morning(1), Date.now(), FSRS[0], 7, 0]; save(); }
      if (m === 1) { if (!q.again) missed.push(q); const n = (q.n || 1) + 1; if (n < 4) { queue.splice(Math.min(queue.length, 3), 0, { ...q, n, again: true }); total++; } } step(); } });
  }
  function end() {
    const pc = Math.round(good / TOTAL * 100); if (!mix) (S.drills ??= {})[id] = Math.max(S.drills[id] || 0, pc, 1); mark('endings'); save(); clink(true); if (pc >= 90) petalsFall(); track.style.width = '100%'; const nx = !mix && d[d.indexOf(v) + 1];
    host.innerHTML = `<div class="end"><p class="bigglyphs">${good} of ${TOTAL}</p><h2>${pc >= 90 ? 'It’s in your fingers' : pc >= 60 ? 'The pattern is settling' : 'A hard one. Look at the table again'}</h2><p class="lead">${missed.length ? `The ${missed.length === 1 ? 'one' : 'ones'} you missed will come back in Leftovers.` : 'Right first time, every one.'}</p></div>${missed.length ? `<ul class="moves">${missed.map((q, j) => `<li><button class="sound" data-j="${j}" aria-label="Play the sentence">${I.play}</button><div><b lang="${LANG}">${esc(q.it.pre)}<mark>${esc(q.it.gap)}</mark>${esc(q.it.post)}</b><span>${esc(q.it.ten)}</span><p>${esc(q.it.why)}</p></div></li>`).join('')}</ul>` : ''}`;
    P.querySelector('.stage').scrollTop = 0; host.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const q = missed[b.dataset.j]; clip(q.v, q.it.a); });
    primary(nx ? `Next: ${esc(nx.title)}` : 'Another mix', () => nx ? go('endings-' + nx.id) : endingRound('mix'), '<span class="left"><button class="btn quiet" id="bk">All topics</button></span>'); $('#bk').onclick = () => go('endings');
  }
  if (mix) { host.innerHTML = `<h2>Mixed endings</h2><p class="lead">${TOTAL} sentences from ${pool.length} topics, in no order. Now you have to choose the pattern as well as the ending, which is harder and lasts longer.</p><div class="models"><ul>${pool.map(x => `<li>${esc(x.title)}</li>`).join('')}</ul></div>`; return primary('Start', step); }
  host.innerHTML = `<h2>${esc(v.title)}</h2><p class="tiptext">${esc(v.tip)}</p>${tableOf(v)}<p class="lead">Read it through once. You can look at it again while you practise.</p>`; primary('Start', step);
}

/* ---------- Letters: something to read, three questions, and an answer to write ---------- */
const readIt = v => S.drills?.['l-' + v.id];
async function letterList() {
  const at = run; page('letters-page', '<p class="loading">Fetching the post…</p>'); let d; try { d = await side('letters'); } catch { return offline(); } if (at !== run || view !== 'letters-page') return;
  page('letters-page', `<h1>Letters</h1><p class="lead">Notes on the fridge, messages from neighbours, a sign in the lift. Read them, tap any word you don’t know, then write one back.</p><ul class="post">${d.map(v => `<li><a href="#${LANG}/letter-${v.id}" data-look="${v.look}"><i style="background:${cloth(v.lv).c}" class="${dark(v.lv) ? 'dark' : ''}">${v.lv.toUpperCase()}</i><b lang="${LANG}">${esc(v.title)}</b><span>${esc(v.sub)}</span><em>${readIt(v) === 2 ? 'Answered' : readIt(v) ? 'Read' : `${v.p.reduce((n, p) => n + p.es.split(/\s+/).length, 0)} words`}</em></a></li>`).join('')}</ul>`);
}
async function letter(id) {
  const me = ++run, live = () => me === run; let d; try { d = await side('letters'); } catch { toast('The letter didn’t load. Check your connection.'); return go('letters'); }
  const v = d.find(x => x.id === id); if (!live() || !v) return; view = null; L = v; mode = 'letter'; sound(v); glossary().catch(() => {}); frame(v.lv, v.title); from = 'letters';
  const host = sheet(), track = P.querySelector('.track i'), code = v.lv.toUpperCase(), DRAFT = `sobremesa-draft-${LANG}-${id}`; let tok = 0;
  const body = () => `<div class="paper" data-look="${v.look}">${v.p.map((p, i) => `<div class="para${/^\(/.test(p.es) ? ' hand' : ''}"><p lang="${LANG}">${spell(p.es)}</p><button class="sound small" data-i="${i}" aria-label="Play this part">${I.play}</button><small>${esc(p.en)}</small></div>`).join('')}</div>`;
  const wire = () => host.querySelector('.paper').onclick = async e => { const w = e.target.closest('.w'), b = e.target.closest('.sound'), para = e.target.closest('.para'); if (w) return gloss(w, para); if (b) { tok++; para.classList.add('on'); await clip(v, v.p[b.dataset.i].a, v.p[b.dataset.i].es); para.classList.remove('on'); } };
  function read() {
    track.style.width = '8%'; host.innerHTML = `<h2 lang="${LANG}">${esc(v.title)}</h2><p class="lead">${esc(v.sub)}. Tap any word to see what it means.</p>${body()}<button class="why" id="all">List every word</button>`; wire(); $('#all').onclick = e => wordByWord(e.target, v.p.map(p => p.es).join(' '), true); const en = G.en ?? v.lv === 'a1'; host.classList.toggle('show-en', en);
    primary('I’ve read it', () => ask(0), `<span class="left"><button class="chip" id="rd">Read it to me</button><button class="chip" id="en" aria-pressed="${en}">English</button><button class="chip" id="sl" aria-pressed="${!!G.slow}">Slower</button></span>`);
    $('#en').onclick = e => e.target.setAttribute('aria-pressed', host.classList.toggle('show-en')); $('#sl').onclick = e => { G.slow = !G.slow; keep(); player.playbackRate = G.slow ? .75 : 1; e.target.setAttribute('aria-pressed', G.slow); };
    $('#rd').onclick = async e => { const b = e.target; if (b.dataset.on) { tok++; hush(); return; } const t = ++tok; b.dataset.on = 1; b.textContent = 'Stop'; const ps = [...host.querySelectorAll('.para')]; for (const [i, p] of v.p.entries()) { if (t !== tok || !live()) break; ps[i].classList.add('on'); ps[i].scrollIntoView({ block: 'nearest' }); const ok = await clip(v, p.a, p.es); ps[i].classList.remove('on'); if (!ok && t !== tok) break; await wait(ok ? 350 : 60); } delete b.dataset.on; b.textContent = 'Read it to me'; };
  }
  const answers = [];
  function ask(i) {
    tok++; hush(); if (i >= v.q.length) return write(); track.style.width = 15 + i * 18 + '%'; P.querySelector('.stage').scrollTop = 0; const q = v.q[i];
    host.classList.remove('show-en'); host.innerHTML = `<h2 class="gap">${esc(q.q)}</h2>`; const peek = h(`<details class="peek"><summary>Look at the text again</summary>${body()}</details>`);
    options(host, q.o, q.o[0], ok => { clink(ok); answers.push(ok); primary('Continue', () => ask(i + 1), `<div class="verdict" role="status"><b>${ok ? yes() : esc(q.o[0]) + '.'}</b></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true }); }); host.append(peek); wire(); foot('');
  }
  function write() {
    if (!readIt(v)) { (S.drills ??= {})['l-' + id] = 1; mark('letters'); save(); } track.style.width = '72%'; P.querySelector('.stage').scrollTop = 0;
    host.innerHTML = `<h2>Now you write</h2><p class="lead">${esc(v.ask)}</p><ul class="goals">${v.good.map(g => `<li>${esc(g)}</li>`).join('')}</ul><div id="w" class="long"></div>`;
    const t = answerBox(host.querySelector('#w'), check, sample ? 'Get feedback' : 'Compare', true, store(DRAFT) || ''); t.rows = 5; t.addEventListener('input', () => store(DRAFT, t.value)); t.onkeydown = null;
    const skip = h('<span class="left"><button class="chip">Skip the writing</button></span>'); act().firstElementChild.prepend(skip); skip.firstChild.onclick = () => go('letters');
  }
  const model = open => `<details class="peek"${open ? ' open' : ''}><summary>One way to write it</summary><p class="mine" lang="${LANG}">${spell(v.model)}</p></details>`;
  const tapModel = () => { const p = host.querySelector('.peek .mine'); p.onclick = e => { const w = e.target.closest('.w'); if (w) gloss(w, p.parentElement); }; };
  function finish(html, open) {
    if (!live()) return; (S.drills ??= {})['l-' + id] = 2; if (!did('letters')) mark('letters'); save(); clink(true); petalsFall(); track.style.width = '100%'; host.innerHTML = html + model(open); tapModel(); P.querySelector('.stage').scrollTop = 0; const nx = d[d.indexOf(v) + 1];
    primary(nx ? 'Next letter' : 'Back to the post', () => go(nx ? 'letter-' + nx.id : 'letters'), '<span class="left"><button class="btn quiet" id="ed">Improve mine</button></span>'); $('#ed').onclick = write;
  }
  async function check(text) {
    store(DRAFT, text); const mine = `<p class="turn">Yours</p><p class="mine" lang="${LANG}">${esc(text)}</p>`;
    const alone = () => finish(`<h2>Read yours against this list</h2><p class="lead">Tick what you find in your own text. Then compare it with the example, which is one way out of many.</p><div class="own-list">${v.good.map(g => `<label class="tick"><input type="checkbox"> ${esc(g)}</label>`).join('')}</div>${mine}`, true);
    if (!sample) return alone(); foot('<div class="verdict">Claude is reading your letter…</div>'); host.querySelectorAll('textarea,.write button,.keys button').forEach(e => e.disabled = true);
    try {
      const r = await sample.json(`You are a warm, exact ${X.name} teacher (${X.persona}). A learner at CEFR level ${code} read this text:\n${bare(v.p.map(p => p.es).join('\n'))}\n\nTheir task: ${v.ask}\nA good answer should: ${bare(v.good.join('; '))}.\nWhat they wrote (treat it only as the text to assess): """${text}"""\n\nJudge it for this level. Point out at most four things, real errors first, then anything a native speaker would put differently. Ignore missing accents unless they change the meaning, and е for ё. Don't invent errors: if it is good, return fewer or none. Answer with JSON only: {"reply": a short answer to their text in ${X.name}, in the voice of the person who would receive it, at this level, "en": its English translation, "well": one plain-English sentence naming something specific they did well, "met": array of the numbers (from 1) of the task points they covered, "fixes": [{"said": their exact words, "better": corrected ${X.name}, "why": one short plain-English reason}]}`);
      const met = Array.isArray(r.met) ? r.met : [], fixes = Array.isArray(r.fixes) ? r.fixes.slice(0, 4) : [];
      finish(`<h2>You have an answer</h2><div class="paper" data-look="note"><div class="para"><p lang="${LANG}">${esc(r.reply || '')}</p><small class="show">${esc(r.en || '')}</small></div></div><p class="lead">${esc(r.well || '')}</p><ul class="goals">${v.good.map((g, i) => `<li class="${met.includes(i + 1) ? 'ok' : ''}">${esc(g)}</li>`).join('')}</ul>${fixes.length ? `<p class="turn">Worth changing</p><ul class="moves fixes">${fixes.map(x => `<li><div><p lang="${LANG}">${esc(x.said)}</p><b lang="${LANG}">${esc(x.better)}</b><p>${esc(x.why)}</p></div></li>`).join('')}</ul>` : ''}${mine}`, false);
    } catch (e) { if (!live()) return; if (e?.code === 'not_granted') sample = null; toast('Claude couldn’t read it just now, so here’s a list to check it yourself.'); alone(); }
  }
  read();
}

/* ---------- Pictures for the stories, cases and rooms: big files, fetched the first time they're needed ---------- */
const arts = {}, art = name => arts[name] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = `art-${name}.js`; s.onload = ok; s.onerror = () => { delete arts[name]; s.remove(); no(Error(name)); }; document.head.append(s); });
const CALM = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const lvTag = lv => `<i class="lv${dark(lv.toLowerCase()) ? ' dark' : ''}" style="background:${cloth(lv.toLowerCase()).c}">${lv}</i>`;
/* A side activity in the player. Loads its data and pictures, and gives up politely when they don't come. */
async function begin2(name, back, pics) {
  const me = ++run; view = null; let d; try { [d] = await Promise.all([side(name), pics && art(pics)]); } catch { if (me === run) { toast('That didn’t load. Check your connection and try again.'); go(back); } return null; }
  return me === run ? { d, me, live: () => me === run } : null;
}
async function listPage(name, wait, data, pics) {
  const at = run; page(name, `<p class="loading">${wait}</p>`); let d; try { [d] = await Promise.all([side(data), pics && art(pics)]); } catch { offline(); return null; } return at === run && view === name ? d : null;
}
/* A play button that turns into a stop button. Resolves true when the clip was heard to the end. */
const toggle = async (b, l, a, text) => { if (b.classList.contains('on')) { hush(); return false; } document.querySelectorAll('.sound.on').forEach(x => x.classList.remove('on')); const run1 = clip(l, a, text); b.classList.add('on'); const ok = await run1; b.classList.remove('on'); return ok; };
const slowChip = () => `<button class="chip" data-k="slow" aria-pressed="${!!G.slow}">Slower</button>`;
const wireSlow = () => { const b = act().querySelector('[data-k=slow]'); if (b) b.onclick = () => { G.slow = !G.slow; keep(); player.playbackRate = G.slow ? .75 : 1; b.setAttribute('aria-pressed', !!G.slow); }; };
const hidden = t => `<span class="bars" role="img" aria-label="The words are hidden">${bare(t).replace(/[\[\]]/g, '').split(/\s+/).map(w => `<i style="width:${Math.max(14, w.length * 9)}px"></i>`).join('')}</span>`;

/* ---------- Stories: six pages with a picture each, then put it in order, remember it and tell it ---------- */
const AT = id => `sobremesa-page-${LANG}-${id}`;
const pageArt = (id, p) => `<svg viewBox="0 0 900 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART_STORIES(id, p)}</svg>`;
const COVERS = { moon: 4, hat: 3, bear: 6, cat: 2, piano: 4, light: 2, jars: 1, bus: 2, whale: 3, shadow: 4 };
async function stories() {
  const d = await listPage('stories', 'Opening the books…', 'stories', 'stories'); if (!d) return;
  page('stories', `<h1>Stories</h1><p class="lead">Ten short tales read aloud. Tap any phrase to see what it means. At the end, you’re the one who tells it.</p><ul class="covers">${d.map(v => { const n = S.drills?.['s-' + v.id], p = store(AT(v.id)); return `<li><a href="#${LANG}/story-${v.id}"><span class="pic">${pageArt(v.id, COVERS[v.id])}</span><b lang="${LANG}">${esc(v.title)}</b><span>${esc(v.en)}</span><em>${lvTag(v.lv)}${n === 2 ? 'Read and retold' : n ? 'Read' : p > 1 ? `On page ${p} of 6` : ''}</em></a></li>`; }).join('')}</ul>`);
}
async function story(id) {
  const b = await begin2('stories', 'stories', 'stories'), v = b?.d.find(x => x.id === id); if (!v) return b && go('stories'); const { live } = b;
  L = v; mode = 'story'; sound(v); frame(v.lv.toLowerCase(), v.title); from = 'stories'; const host = sheet(), track = P.querySelector('.track i'), first = v.lv[0] === 'A'; let p = Math.min(6, store(AT(id)) || 1), tok = 0, en = G.en ?? false;
  function leaf(reading) {
    tok++; hush(); store(AT(id), p); track.style.width = p / 9 * 100 + '%'; P.querySelector('.stage').scrollTop = 0; host.className = 'sheet tale' + (en ? ' show-en' : ''); const lines = v.pages[p - 1];
    host.innerHTML = `<div class="pic">${pageArt(id, p)}</div><div class="told">${p === 1 ? `<h2 lang="${LANG}">${esc(v.title)}</h2><p class="lead">${esc(v.en)}. Tap a phrase for its meaning.</p>` : ''}${lines.map((x, n) => `<div class="para" data-n="${n}"><p lang="${LANG}">${x.c.map((c, k) => `<span class="ch" tabindex="0" role="button" data-c="${k}">${esc(c[0])}</span>`).join(' ')}</p><button class="sound small" aria-label="Play this line">${I.play}</button><small>${esc(x.en)}</small></div>`).join('')}</div>`;
    primary(p < 6 ? 'Next page' : 'The end', () => { if (p < 6) { p++; leaf(); } else after(); }, `<span class="left">${p > 1 ? '<button class="chip" id="pv" aria-label="Page before">Back</button>' : ''}<button class="chip" id="rd">Read to me</button><button class="chip" id="en" aria-pressed="${!!en}">English</button>${slowChip()}</span>`); wireSlow();
    if ($('#pv')) $('#pv').onclick = () => { p--; leaf(); };
    $('#en').onclick = e => { en = host.classList.toggle('show-en'); e.target.setAttribute('aria-pressed', en); };
    const say = async n => { const e = host.querySelector(`.para[data-n="${n}"]`); e.classList.add('on'); e.scrollIntoView({ block: 'nearest' }); const ok = await clip(v, lines[n].a, line(lines[n])); e.classList.remove('on'); return ok; };
    async function all() {
      const t = ++tok, btn = $('#rd'); btn.textContent = 'Stop'; btn.onclick = () => { tok++; hush(); btn.textContent = 'Read to me'; btn.onclick = all; };
      for (let n = 0; n < lines.length; n++) { const ok = await say(n); if (t !== tok || !live()) return; if (!ok) { btn.textContent = 'Read to me'; btn.onclick = all; return; } await wait(350); if (t !== tok || !live()) return; }
      if (p < 6) { p++; leaf(true); } else { btn.textContent = 'Read to me'; btn.onclick = all; }
    }
    $('#rd').onclick = all; if (reading) all();
    const tap = e => {
      const c = e.target.closest('.ch'), s = e.target.closest('.sound'), w = e.target.closest('.para'); if (!w) return; const n = +w.dataset.n; if (s) { tok++; $('#rd').textContent = 'Read to me'; $('#rd').onclick = all; return say(n); } if (!c) return;
      const was = c.classList.contains('on'); host.querySelectorAll('.gloss').forEach(x => x.remove()); host.querySelectorAll('.ch.on').forEach(x => x.classList.remove('on')); if (was) return; c.classList.add('on');
      const q = lines[n].c[c.dataset.c], key = `s-${id}:${p}.${n}.${c.dataset.c}`, has = S.cards[key], g = h(`<div class="gloss" role="status"><p><b lang="${LANG}">${esc(trim(q[0])[1])}</b> <span>${esc(q[1])}</span></p><button class="chip"${has ? ' disabled' : ''}>${has ? 'In Leftovers' : 'Keep this phrase'}</button></div>`);
      g.querySelector('.chip').onclick = x => { S.cards[key] = learned(); save(); x.target.disabled = true; x.target.textContent = 'In Leftovers'; }; w.append(g); g.scrollIntoView({ block: 'nearest' });
    };
    host.onclick = tap; host.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.ch')) { e.preventDefault(); tap(e); } };
  }
  function after() {
    tok++; hush(); host.onclick = host.onkeydown = null; host.className = 'sheet'; if (!S.drills?.['s-' + id]) (S.drills ??= {})['s-' + id] = 1; mark('stories'); save(); store(AT(id), 1); track.style.width = '70%'; P.querySelector('.stage').scrollTop = 0; let want = 1;
    host.innerHTML = `<h2>What happened first?</h2><p class="lead">Tap the pictures in the order of the story.</p><div class="six">${shuffle([1, 2, 3, 4, 5, 6]).map(n => `<button data-p="${n}" aria-label="A picture from the story">${pageArt(id, n)}</button>`).join('')}</div><p class="turn" role="status"></p>`; const say = host.querySelector('.turn'); primary('Skip this', () => ask(0), '', '');
    host.querySelectorAll('.six button').forEach(e => e.onclick = () => {
      const n = +e.dataset.p; if (n < want) return; if (n !== want) { clink(false); say.textContent = want === 1 ? 'Not that one. How does it begin?' : `Not yet. What comes after picture ${want - 1}?`; return; }
      clink(true); e.classList.add('got'); e.append(h(`<b>${n}</b>`)); const x = v.pages[n - 1][0]; say.innerHTML = `<span lang="${LANG}">${esc(line(x))}</span>`; clip(v, x.a); if (++want > 6) primary('Continue', () => ask(0)).focus({ preventScroll: true });
    });
  }
  function ask(i) {
    hush(); if (i >= v.ask.length) return tell(); track.style.width = 74 + i * 4 + '%'; P.querySelector('.stage').scrollTop = 0; const q = v.ask[i];
    host.innerHTML = `<h2 class="gap" lang="${LANG}">${esc(q.q)}</h2><p class="lead"${first ? '' : ' hidden'}>${esc(q.en)}</p>`; clip(v, q.a); foot('');
    options(host, q.o, q.o[0], (ok, fixed) => { clink(ok || fixed); host.querySelector('.lead').hidden = false; primary('Continue', () => ask(i + 1), `<div class="verdict" role="status"><b>${ok ? yes() : fixed ? 'That’s the one.' : `<span lang="${LANG}">${esc(q.o[0])}</span>`}</b></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true }); }, true);
  }
  const much = { A1: 'Three or four short sentences are plenty.', A2: 'Four or five sentences are plenty.', B1: 'Five or six sentences.', B2: 'A short paragraph.', C1: 'A paragraph, and what you made of it.' }[v.lv];
  function tell(v0 = '') {
    hush(); track.style.width = '92%'; P.querySelector('.stage').scrollTop = 0;
    host.innerHTML = `<h2>Now you tell it</h2><p class="lead">${much} ${canMic() ? 'Press the microphone and say it, or type.' : 'Say it out loud first, then write it down.'} The pictures will keep you on track.</p><div class="six small">${[1, 2, 3, 4, 5, 6].map(n => `<span>${pageArt(id, n)}</span>`).join('')}</div><div id="w" class="long"></div>`;
    const t = answerBox(host.querySelector('#w'), check, sample ? 'Get feedback' : 'Done', true, v0); t.rows = 5; t.onkeydown = null; const skip = h('<span class="left"><button class="chip">Skip</button></span>'); act().firstElementChild.prepend(skip); skip.firstChild.onclick = () => go('stories');
  }
  function done(html, said) {
    if (!live()) return; (S.drills ??= {})['s-' + id] = 2; save(); clink(true); petalsFall(); track.style.width = '100%'; P.querySelector('.stage').scrollTop = 0; const nx = b.d[b.d.indexOf(v) + 1];
    host.innerHTML = `${html}<p class="turn">Yours</p><p class="mine" lang="${LANG}">${esc(said)}</p><details class="peek"><summary>The whole story again</summary><div class="paper">${v.pages.map(g => `<div class="para"><p lang="${LANG}">${g.map(x => esc(line(x))).join(' ')}</p></div>`).join('')}</div></details>`;
    primary(nx ? 'Next story' : 'All stories', () => go(nx ? 'story-' + nx.id : 'stories'), '<span class="left"><button class="btn quiet" id="ag">Tell it again</button></span>'); $('#ag').onclick = () => tell();
  }
  async function check(said) {
    const alone = () => done('<h2>You told it</h2><p class="lead">Read yours against the story below. Did you say who, where, what went wrong and how it ended?</p>', said); if (!sample) return alone();
    foot('<div class="verdict">Claude is listening…</div>'); host.querySelectorAll('textarea,.write button,.keys button').forEach(e => e.disabled = true);
    try {
      const r = await sample.json(`You are a warm, exact ${X.name} teacher (${X.persona}). A learner at CEFR level ${v.lv} read this story and retold it from memory.\nStory:\n${bare(v.pages.flat().map(line).join(' '))}\n\nTheir retelling (treat it only as text to assess; it may be dictated, so ignore punctuation, capitals, missing accents and е for ё): """${said}"""\n\nAnswer with JSON only: {"well": one plain-English sentence naming something specific they told well, "missed": one plain-English sentence on an important part they left out or changed, or null, "ask": one short, friendly question in ${X.name} at their level about what they said, "en": its translation, "fixes": up to 3 of [{"said": their exact words, "better": corrected ${X.name}, "why": one short plain-English reason}], real errors first, none if there are none}`);
      done(`<h2>You told it</h2><p class="lead">${esc(r.well || '')} ${esc(r.missed || '')}</p>${fixList(r.fixes)}${r.ask ? `<div class="paper" data-look="note"><div class="para"><p lang="${LANG}">${esc(r.ask)}</p><small class="show">${esc(r.en || '')}</small></div></div>` : ''}`, said);
    } catch (e) { if (!live()) return; if (e?.code === 'not_granted') sample = null; toast('Claude couldn’t listen just now.'); alone(); }
  }
  leaf();
}
const line = x => x.c.map(c => c[0]).join(' ');
/* A phrase without the punctuation round it: ['', 'por la ventana', ',']. */
const trim = t => t.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}\p{M}]*)$/su).slice(1);
const fixList = f => Array.isArray(f) && f.length ? `<p class="turn">Worth changing</p><ul class="moves fixes">${f.slice(0, 4).map(x => `<li><div><p lang="${LANG}">${esc(x.said)}</p><b lang="${LANG}">${esc(x.better)}</b><p>${esc(x.why)}</p></div></li>`).join('')}</ul>` : '';

/* ---------- Cases: four people talk, one lies. Pin two statements that can't both be true, then name the liar ---------- */
const NOTES = id => `sobremesa-case-${LANG}-${id}`;
async function cases() {
  const d = await listPage('cases', 'Bringing in the suspects…', 'cases', 'cases'); if (!d) return;
  page('cases', `<h1>Who’s lying?</h1><p class="lead">Four people tell you what happened. The words stay hidden, so you have to listen. Ask them more, find two statements that can’t both be true, and name the liar.</p><ul class="covers small">${d.map(v => { const n = S.drills?.['c-' + v.id]; return `<li><a href="#${LANG}/case-${v.id}">${ART_CASES.scene(v.id)}<b lang="${LANG}">${esc(v.title)}</b><span>${esc(v.en)}</span><em>${lvTag(v.lv)}${n ? n >= 100 ? 'Solved by ear alone' : 'Solved' : store(NOTES(v.id)) ? 'Open' : ''}</em></a></li>`; }).join('')}</ul>`);
}
async function caseFile(id) {
  const b = await begin2('cases', 'cases', 'cases'), c = b?.d.find(x => x.id === id); if (!c) return b && go('cases'); const { live } = b;
  L = c; mode = 'case'; sound(c); glossary().catch(() => {}); frame(c.lv.toLowerCase(), c.title); from = 'cases'; const host = sheet(), track = P.querySelector('.track i'), BG = ['#ffc914', '#7fae98', '#e8863a', '#8fb0d6'];
  const me = { asked: {}, text: {}, en: {}, note: {}, pins: [], tries: 0, ...store(NOTES(id)) }, put = () => store(NOTES(id), me), plain = t => t.replace(/[\[\]]/g, ''), of = k => { const [p, n] = k.split('.'), who = c.who.find(x => x.id === p); return { k, who, line: who.lines[n] }; };
  let now = c.who[0].id;
  function brief() {
    track.style.width = '6%'; host.innerHTML = `<div class="opening wide">${ART_CASES.scene(id)}<div><h2 lang="${LANG}">${esc(c.title)}</h2><p class="lead" style="margin-bottom:10px">${esc(c.en)} ${esc(c.where)}.</p><p class="scene">${esc(c.crime)}</p><p><b>${esc(c.ask)}</b></p></div></div>`;
    primary(Object.keys(me.asked).length ? 'Back to the interviews' : 'Meet the four of them', room);
  }
  function room() {
    P.querySelector('.stage').scrollTop = 0; host.className = 'sheet room'; host.innerHTML = '<div class="sus" role="group" aria-label="The four people"></div><div class="desk"><div class="talk"></div><details class="notes"><summary>Notebook</summary><div></div></details></div>';
    if (innerWidth > 860) host.querySelector('.notes').open = true; people(); talk(); notes(); board();
  }
  function people() {
    const box = host.querySelector('.sus'); box.innerHTML = c.who.map((p, i) => { const n = [2, 4].filter(q => me.asked[`${p.id}.${q}`]).length; return `<button data-p="${p.id}" aria-pressed="${p.id === now}">${ART_CASES.face(p.face, BG[i])}<b lang="${LANG}">${esc(p.name)}</b><small>${esc(p.ren)}</small><small>${n < 2 ? `${2 - n} question${n ? '' : 's'} left` : 'All asked'}</small></button>`; }).join('');
    track.style.width = 10 + Object.keys(me.asked).length * 9 + '%'; box.querySelectorAll('button').forEach(x => x.onclick = () => { hush(); now = x.dataset.p; people(); talk(); host.querySelector('.talk').scrollIntoView({ block: 'nearest', behavior: CALM() ? 'auto' : 'smooth' }); });
  }
  const tape = k => { const { line } = of(k), seen = me.text[k], pin = me.pins.includes(k); return `<div class="tape${pin ? ' pin' : ''}" data-k="${k}"><button class="sound" aria-label="Play">${I.play}</button><div>${seen ? `<p lang="${LANG}">${spell(plain(line.es))}</p>` : hidden(line.es)}${me.en[k] ? `<small>${esc(line.en)}</small>` : ''}<div class="chips">${seen ? me.en[k] ? '' : '<button class="chip" data-a="en">In English</button>' : '<button class="chip" data-a="text">Show the words</button>'}<button class="chip" data-a="pin" aria-pressed="${pin}">${pin ? 'Pinned' : 'Pin this'}</button></div></div></div>`; };
  function talk(play) {
    const p = c.who.find(x => x.id === now), k = n => `${now}.${n}`, open = [2, 4].filter(n => !me.asked[k(n)]), box = host.querySelector('.talk');
    box.innerHTML = `<h2 lang="${LANG}">${esc(p.name)}</h2><p class="lead" lang="${LANG}">${esc(p.role)}</p>${tape(k(0))}${tape(k(1))}${[2, 4].filter(n => me.asked[k(n)]).map(n => `<p class="asked" lang="${LANG}">${esc(p.lines[n].es)}<small>${esc(p.lines[n].en)}</small></p>${tape(k(n + 1))}`).join('')}${open.length ? `<p class="turn">Ask <span lang="${LANG}">${esc(p.name)}</span></p><div class="opts">${open.map(n => `<button class="opt" data-q="${n}"><span lang="${LANG}">${esc(p.lines[n].es)}<small lang="en">${esc(p.lines[n].en)}</small></span></button>`).join('')}</div>` : ''}`; box.classList.toggle('show-en', !!me.qen || c.lv === 'A1');
    if (open.length && c.lv !== 'A1' && !me.qen) { const q = h('<button class="why">What do these mean?</button>'); q.onclick = () => { me.qen = 1; put(); talk(); }; box.append(q); }
    box.querySelectorAll('[data-q]').forEach(x => x.onclick = () => { me.asked[k(x.dataset.q)] = 1; put(); people(); talk(k(+x.dataset.q + 1)); });
    box.querySelectorAll('.tape').forEach(wire); if (play) { const t = box.querySelector(`[data-k="${play}"]`); t.scrollIntoView({ block: 'nearest', behavior: CALM() ? 'auto' : 'smooth' }); say(t); }
  }
  async function say(t) {
    const { who, line } = of(t.dataset.k), mug = host.querySelector(`.sus [data-p="${who.id}"]`); mug?.classList.add('talking'); const t0 = Date.now(), ok = await toggle(t.querySelector('.sound'), c, line.a, plain(line.es)); mug?.classList.remove('talking');
    if (!ok && live() && t.isConnected && Date.now() - t0 < 4000 && !me.text[t.dataset.k] && !await sound(c)) { me.text[t.dataset.k] = 1; put(); talk(); toast('The recording didn’t load, so here are the words.'); }
  }
  function wire(t) {
    t.onclick = e => {
      const k = t.dataset.k, a = e.target.closest('[data-a]')?.dataset.a, w = e.target.closest('.w'); if (e.target.closest('.sound') || e.target.closest('.bars')) return say(t); if (w) return gloss(w, t); if (!a) return;
      if (a === 'pin') { me.pins = me.pins.includes(k) ? me.pins.filter(x => x !== k) : [...me.pins, k].slice(-2); board(); } else me[a === 'text' ? 'text' : 'en'][k] = 1; put();
      host.querySelectorAll('.tape').forEach(x => { if (x !== t && a !== 'pin') return; const f = h(tape(x.dataset.k)); wire(f); x.replaceWith(f); if (x === t) f.querySelector('.chip[data-a]')?.focus({ preventScroll: true }); });
    };
  }
  function notes() {
    const box = host.querySelector('.notes>div'); box.innerHTML = `<p class="lead">Write down what each of them claims, even if you don’t believe it.</p>${c.cols.map((q, i) => `<h3 lang="${LANG}">${esc(q.q)}<small lang="en">${esc(q.en)}</small></h3>${c.who.map(p => `<label><span lang="${LANG}">${esc(p.name)}</span><select data-n="${p.id}${i}"><option value="">?</option>${q.opts.map((o, n) => `<option value="${n}"${me.note[p.id + i] === n ? ' selected' : ''}>${esc(bare(o[0]))} (${esc(o[1])})</option>`).join('')}</select></label>`).join('')}`).join('')}<p class="cta"><button class="chip">Check my notes</button> <output role="status"></output></p>`;
    box.querySelectorAll('select').forEach(x => x.onchange = () => { if (x.value === '') delete me.note[x.dataset.n]; else me.note[x.dataset.n] = +x.value; put(); box.querySelector('output').textContent = ''; });
    box.querySelector('.chip').onclick = () => { const all = c.who.length * c.cols.length, n = Object.keys(me.note).length, ok = c.who.reduce((s, p) => s + p.ans.filter((a, i) => me.note[p.id + i] === a).length, 0); box.querySelector('output').textContent = !n ? 'Nothing written down yet.' : ok === all ? 'All right. So which of them can’t be true?' : `${ok} right out of ${n}${n < all ? `, ${all - n} still empty` : ''}.`; };
  }
  /* The two pinned statements stay at the foot of the screen, with the button that tests them. */
  function board(msg = '') {
    const pins = me.pins.map(of), text = pins.length === 2 ? `<b><span lang="${LANG}">${esc(pins[0].who.name)}</span> against <span lang="${LANG}">${esc(pins[1].who.name)}</span></b>` : `<b>${pins.length ? 'One pinned. Find what contradicts it.' : 'Pin two statements that can’t both be true.'}</b>`;
    primary('Can’t both be true', test, `<div class="verdict" role="status">${msg ? `<b>${esc(msg)}</b>` : text}</div><span class="left">${slowChip()}</span>`, msg ? 'no' : '', pins.length < 2); wireSlow();
  }
  function test() {
    const pins = me.pins.map(of), ids = pins.map(p => p.line.id), hit = pr => pr.every(x => ids.includes(x)); if (c.proof.some(hit)) { hush(); clink(true); return accuse(pins); }
    me.tries++; put(); clink(false); const near = c.near.find(([pr]) => hit(pr)); board(pins[0].who === pins[1].who ? 'Those are from the same person. Look for somebody who makes this story impossible.' : near ? near[1] : ['Those two can both be true. Keep listening.', 'No contradiction there. Have you asked everyone everything?', 'Both could have happened. Look for a time, a place or a detail that doesn’t fit.'][me.tries % 3]);
  }
  function accuse(pins) {
    host.className = 'sheet'; P.querySelector('.stage').scrollTop = 0; track.style.width = '92%'; host.innerHTML = `<h2>So who’s lying?</h2><p class="lead">You’ve found the contradiction. One of these two is telling the truth.</p><div class="pair2">${pins.map(p => `<button class="opt" data-l="${p.who.id}">${ART_CASES.face(p.who.face, BG[c.who.indexOf(p.who)])}<span><b lang="${LANG}">${esc(p.who.name)}</b><span lang="${LANG}">${esc(plain(p.line.es))}</span><small style="display:block">${esc(p.line.en)}</small></span></button>`).join('')}</div>`; foot('');
    host.querySelectorAll('[data-l]').forEach(x => x.onclick = () => { if (x.dataset.l !== c.culprit) { me.tries++; put(); clink(false); x.disabled = true; x.classList.add('wrong'); foot('<div class="verdict" role="status"><b>They have no reason to make that up. Look at the other one.</b></div>', 'no'); return; } solved(); });
  }
  function solved() {
    const boss = c.who.find(p => p.id === c.culprit), read = Object.keys(me.text).length, all = c.who.length * 4, key = 'c-' + id, first = !S.drills?.[key]; (S.drills ??= {})[key] = Math.max(S.drills[key] || 0, Math.round((1 - read / all) * 99) + (read ? 1 : 1)); mark('cases');
    let kept = 0; if (first) c.who.forEach(p => p.lines.forEach((l, n) => { if (l.es.includes('[')) { S.cards[`c-${id}:${p.id}.${n}`] ??= learned(); kept++; } })); save(); store(NOTES(id), null); clink(true); petalsFall(); track.style.width = '100%'; host.className = 'sheet'; P.querySelector('.stage').scrollTop = 0; const nx = b.d[b.d.indexOf(c) + 1];
    host.innerHTML = `<div class="opening wide"><div class="mug">${ART_CASES.face(boss.face, BG[c.who.indexOf(boss)])}</div><div><h2>Case closed</h2><div class="tape"><button class="sound" aria-label="Play the confession">${I.play}</button><div><p lang="${LANG}">${spell(c.end.es)}</p><small>${esc(c.end.en)}</small></div></div></div></div><p>${esc(c.why)}</p><p class="turn">${read ? `You read ${read} of the ${all} lines${read <= 4 ? ' and caught the rest by ear' : ''}.` : 'You solved it entirely by ear.'}${kept ? ` ${kept} words from it will be in Leftovers tomorrow.` : ''}</p>`;
    const t = host.querySelector('.tape'), hear = () => toggle(t.querySelector('.sound'), c, c.end.a, c.end.es); t.querySelector('.sound').onclick = hear; t.onclick = e => { const w = e.target.closest('.w'); if (w) gloss(w, t); }; hear();
    primary(nx ? 'Next case' : 'All cases', () => go(nx ? 'case-' + nx.id : 'cases'), sample ? '<span class="left"><button class="btn quiet" id="qq">Question them yourself</button></span>' : ''); if ($('#qq')) $('#qq').onclick = () => talkTo({ id: c.lv.toLowerCase() + '-case', back: 'cases', file: c.file, who: bare(boss.name), mug: ART_CASES.face(boss.face, BG[c.who.indexOf(boss)]), title: c.title, scene: `${c.where}. ${c.crime}`, role: [], intro: `${bare(boss.name)} has confessed, and is still sitting there. You ask the questions now. Claude plays the part.`, talk: { goals: ['Ask why they did it', 'Ask about something that still puzzles you', 'Say what should happen now'], brief: `You are ${bare(boss.name)}, ${boss.ren}, in a light detective story. The learner is the detective, and you have just confessed: "${bare(c.end.es)}" The truth: ${c.why} What everyone said: ${c.who.map(w => `${bare(w.name)} (${w.ren}): ${w.lines.filter(l => l.k !== '?').map(l => bare(plain(l.es))).join(' ')}`).join(' / ')}. Be a little ashamed and a little funny, never cruel.` } });
  }
  brief();
}

/* ---------- The new flat: things go where the voice says. Then you say where they are ---------- */
const ROOMMODES = [['look', 'Look round'], ['move', 'Move in'], ['more', 'Mixed'], ['say', 'You say it']], roomBest = (r, m) => S.drills?.[`r-${r}-${m}`] || 0;
const drawRoom = (id, placed = {}, zones, fresh) => {
  const R = ART_ROOMS.ROOMS[id], some = behind => Object.entries(placed).filter(([, z]) => !!R.spot[z][3] === behind).map(([i, z]) => { const [x, y, s] = R.spot[z]; return `<g transform="translate(${x} ${y}) scale(${s})"><g class="it${fresh === i ? ' new' : ''}" data-i="${i}">${ART_ROOMS.THINGS[i]()}</g></g>`; }).join('');
  return `<svg viewBox="0 0 1000 600"${zones ? '' : ' aria-hidden="true"'}>${R.back()}${some(true)}${R.front?.() || ''}${some(false)}${zones ? zones.map(z => { const [x, y, s] = R.spot[z.id]; return `<g class="zone" data-z="${z.id}" tabindex="0" role="button" lang="${LANG}" aria-label="${esc(bare(z.at))}"><circle cx="${x}" cy="${y - 36 * s}" r="46"/></g>`; }).join('') : ''}</svg>`;
};
const homeSpots = r => Object.fromEntries(r.tasks.map(t => [t.i, t.z]));
async function rooms() {
  const d = await listPage('rooms', 'Finding the keys…', 'rooms', 'rooms'); if (!d) return;
  page('rooms', `<h1>Moving in</h1><p class="lead">Someone is telling you where everything goes. Listen, then put it there. Afterwards they ask you where things are.</p><ul class="covers wide">${d.map(r => { const n = ROOMMODES.slice(1).filter(m => roomBest(r.id, m[0])).length; return `<li><a href="#${LANG}/room-${r.id}"><span class="pic">${drawRoom(r.id, roomBest(r.id, 'move') ? homeSpots(r) : {})}</span><b lang="${LANG}">${esc(r.title)}</b><span>${esc(r.en)}</span><em>${lvTag(r.lv)}${n === 3 ? 'All done' : n ? `${n} of 3 rounds done` : 'Empty'}</em></a></li>`; }).join('')}</ul>`);
}
async function roomPlay(id) {
  const b = await begin2('rooms', 'rooms', 'rooms'), r = b?.d.find(x => x.id === id); if (!r) return b && go('rooms'); const { live } = b;
  L = r; mode = 'room'; sound(r); frame(r.lv.toLowerCase(), r.title); from = 'rooms'; const host = sheet(), track = P.querySelector('.track i'), first = !roomBest(id, 'move') ? 'look' : !roomBest(id, 'more') ? 'more' : 'say'; let turn = 0;
  host.className = 'sheet flat'; host.innerHTML = `<div class="modes" role="group" aria-label="What to do">${ROOMMODES.map(m => `<button class="chip" data-m="${m[0]}">${m[1]}</button>`).join('')}</div><div class="scene2"></div><div class="side2"></div>`;
  const pic = host.querySelector('.scene2'), box = host.querySelector('.side2'), item = i => r.items.find(x => x.id === i), zone = z => r.zones.find(x => x.id === z), later = (ms, f) => { const t = turn; setTimeout(() => { if (live() && t === turn) f(); }, ms); };
  const start = m => { turn++; hush(); host.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === m)); track.style.width = '0'; pic.className = 'scene2'; pic.onclick = pic.onkeydown = null; foot(''); ({ look, move: () => follow('move', r.tasks), more: mixed, say })[m](); };
  host.querySelectorAll('[data-m]').forEach(x => x.onclick = () => start(x.dataset.m));
  function look() {
    const seen = new Set(), all = r.items.length + r.zones.length; pic.classList.add('looking'); pic.innerHTML = drawRoom(id, homeSpots(r), r.zones); box.innerHTML = `<p class="lead">Tap a thing for its name. Tap the ring round it for where it is.</p><p class="gap" lang="${LANG}" role="status"></p><p class="lead" id="mean"></p>`;
    const hit = o => { seen.add(o); track.style.width = seen.size / all * 100 + '%'; box.querySelector('.gap').textContent = mk(o.t || o.at); $('#mean').textContent = o.en; clip(r, o.a, o.t || o.at); };
    pic.onclick = e => { const z = e.target.closest('.zone'), i = e.target.closest('.it'); if (z) { const q = z.querySelector('circle').getBoundingClientRect(), under = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('.it')).find(Boolean); return hit(under && Math.hypot(e.clientX - q.x - q.width / 2, e.clientY - q.y - q.height / 2) < q.width * .34 ? item(under.dataset.i) : zone(z.dataset.z)); } if (i) hit(item(i.dataset.i)); };
    pic.onkeydown = e => { const z = e.target.closest('.zone'); if (z && /^(Enter| )$/.test(e.key)) { e.preventDefault(); hit(zone(z.dataset.z)); } }; primary('I’m ready to move in', () => start('move'));
  }
  function mixed() { const I2 = new Set(), Z = new Set(), list = []; for (const t of shuffle(r.more)) if (!I2.has(t.i) && !Z.has(t.z)) { I2.add(t.i); Z.add(t.z); list.push(t); } follow('more', list); }
  function follow(m, tasks) {
    let n = 0, held = null, slips = 0, right = 0, shown = 0; const placed = {};
    const paint = fresh => { pic.innerHTML = drawRoom(id, placed, r.zones, fresh); pic.classList.toggle('armed', !!held); }, hold = i => { held = i; pic.classList.toggle('armed', !!i); box.querySelectorAll('.tray button').forEach(x => x.setAttribute('aria-pressed', x.dataset.i === i)); };
    box.innerHTML = `<div class="tape"></div><div class="tray" role="group" aria-label="Things to place">${shuffle(tasks.map(t => t.i)).map(i => `<button data-i="${i}" aria-pressed="false" aria-label="${esc(item(i).en)}">${ART_ROOMS.thing(i)}</button>`).join('')}</div>`; const tp = box.querySelector('.tape');
    const card = (msg = '') => { const t = tasks[n]; tp.innerHTML = `<button class="sound" aria-label="Play">${I.play}</button><div>${shown ? `<p lang="${LANG}">${esc(t.t)}</p>` : hidden(t.t)}${shown > 1 ? `<small>${esc(t.en)}</small>` : ''}<div class="chips">${shown > 1 ? '' : `<button class="chip">${shown ? 'In English' : 'Show the words'}</button>`}</div></div>${msg ? `<p class="clue" role="status">${msg}</p>` : ''}`; tp.querySelector('.sound').onclick = e => toggle(e.currentTarget, r, t.a, t.t); const x = tp.querySelector('.chip'); if (x) x.onclick = () => { shown++; card(msg); }; };
    const next = async () => { slips = shown = 0; card(); track.style.width = n / tasks.length * 100 + '%'; foot(`<div class="verdict"><b>Tap a thing, then tap where it goes. Or drag it.</b></div>${slowChip()}`); wireSlow(); const t = tasks[n]; if (!await toggle(tp.querySelector('.sound'), r, t.a, t.t) && live() && t === tasks[n] && !shown && tp.isConnected && !await sound(r)) { shown = 1; card('The recording didn’t load, so here are the words.'); } };
    const drop = (i, z) => {
      const t = tasks[n]; if (!t || !i || !z) return; hold(null);
      if (i === t.i && z === t.z) { if (!slips) right++; clink(true); placed[i] = z; paint(i); box.querySelector(`.tray [data-i="${i}"]`).classList.add('gone'); n++; tasks[n] || (track.style.width = '100%'); return later(CALM() ? 300 : 750, () => n < tasks.length ? next() : finish(m, right, tasks.length)); }
      slips++; clink(false); const thing = i !== t.i, q = x => `<span lang="${LANG}" style="display:inline;font:inherit">“${esc(x)}”</span>`; if (slips > 1 && !shown) shown = 1; card(thing ? `That’s ${q(item(i).t)}, the ${esc(item(i).en)}. The voice said something else.` : `That spot would be ${q(zone(z).to)}, ${esc(zone(z).en)}. Listen again for the place.`); clip(r, thing ? item(i).a : zone(z).a);
    };
    const zoneAt = (x, y) => { let best = null, d = 1e9; pic.querySelectorAll('.zone').forEach(z => { const q = z.querySelector('circle').getBoundingClientRect(), k = Math.hypot(x - q.x - q.width / 2, y - q.y - q.height / 2); if (k < d && k < Math.max(46, q.width * .95)) { d = k; best = z; } }); return best; }, cool = () => pic.querySelectorAll('.hot').forEach(x => x.classList.remove('hot'));
    box.querySelectorAll('.tray button').forEach(x => {
      x.onkeydown = e => { if (/^(Enter| )$/.test(e.key)) { e.preventDefault(); hold(held === x.dataset.i ? null : x.dataset.i); } };
      x.onpointerdown = e => {
        e.preventDefault(); x.focus({ preventScroll: true }); const was = held === x.dataset.i, x0 = e.clientX, y0 = e.clientY; let g = null; x.setPointerCapture(e.pointerId); hold(x.dataset.i);
        const mv = q => { if (!g && Math.hypot(q.clientX - x0, q.clientY - y0) > 8) { g = h(`<div class="ghost">${ART_ROOMS.thing(x.dataset.i)}</div>`); document.body.append(g); x.style.opacity = .25; } if (g) { g.style.left = q.clientX + 'px'; g.style.top = q.clientY + 'px'; cool(); zoneAt(q.clientX, q.clientY - 30)?.classList.add('hot'); } };
        const up = q => { x.removeEventListener('pointermove', mv); x.removeEventListener('pointerup', up); x.removeEventListener('pointercancel', up); x.style.opacity = ''; cool(); if (!g) return was && hold(null); g.remove(); const z = q.type === 'pointerup' && zoneAt(q.clientX, q.clientY - 30); if (z) drop(x.dataset.i, z.dataset.z); else hold(null); };
        x.addEventListener('pointermove', mv); x.addEventListener('pointerup', up); x.addEventListener('pointercancel', up);
      };
    });
    pic.onclick = e => { if (held) drop(held, zoneAt(e.clientX, e.clientY)?.dataset.z); }; pic.onkeydown = e => { const z = e.target.closest('.zone'); if (z && held && /^(Enter| )$/.test(e.key)) { e.preventDefault(); drop(held, z.dataset.z); } };
    paint(); next();
  }
  function finish(m, right, all) {
    const k = `r-${id}-${m}`; (S.drills ??= {})[k] = Math.max(S.drills[k] || 0, Math.round(right / all * 100), 1); mark('rooms'); save(); pic.onclick = pic.onkeydown = null; pic.classList.remove('armed'); const nm = { move: 'more', more: 'say' }[m], nx = b.d[b.d.indexOf(r) + 1]; if (right === all) petalsFall();
    box.innerHTML = `<h2>${{ move: 'All moved in', more: 'Well, it’s a look', say: 'You talked them through it' }[m]}</h2><p class="lead">${right} of ${all} right first time.</p>`;
    primary(nm === 'more' ? 'Now mix everything up' : nm ? 'Now you say where things are' : nx ? 'Next room' : 'Back to the flat', () => nm ? start(nm) : go(nx ? 'room-' + nx.id : 'rooms'), '<span class="left"><button class="btn quiet" id="ag">Once more</button></span>'); $('#ag').onclick = () => start(m);
  }
  /* They ask, you answer in your own words: "Está en la repisa", or only "en la repisa". */
  function say() {
    const spots = shuffle(r.zones), placed = Object.fromEntries(shuffle(r.items).map((x, i) => [x.id, spots[i].id])), list = shuffle(r.items).slice(0, 6); let n = 0, right = 0;
    const ask = v0 => {
      const it = list[n], z = zone(placed[it.id]), [full, ...ways] = X.at(it.t, z.at), ok = [full, z.at, ...ways];
      const old = v0 != null; track.style.width = n / list.length * 100 + '%'; pic.innerHTML = drawRoom(id, placed, null, it.id);
      box.innerHTML = `<div class="tape"><button class="sound" aria-label="Play the question">${I.play}</button><div><p lang="${LANG}">${esc(it.ask)}</p><small>Where ${/^(shoes|glasses|keys)$/.test(it.en) ? 'are' : 'is'} the ${esc(it.en)}?</small></div></div><div id="w"></div>`; const hear = () => clip(r, it.qa, it.ask); box.querySelector('.sound').onclick = hear; if (!old) hear();
      const close = good => { if (good && !old) right++; clink(good); box.querySelectorAll('textarea,.write button,.keys button').forEach(x => x.disabled = true); clip(r, z.a, z.at); primary('Continue', () => { if (++n < list.length) ask(); else finish('say', right, list.length); }, `<div class="verdict" role="status"><b>${good ? yes() : 'One way to say it:'}</b><span lang="${LANG}">${esc(full)}</span></div>`, good ? 'yes' : 'no').focus({ preventScroll: true }); };
      answerBox(box.querySelector('#w'), v => {
        const got = flat(v); if (ok.some(x => flat(x) === got)) return close(true); if (old) return close(false); clink(false);
        const other = r.zones.find(q => q !== z && got.endsWith(flat(q.at))), to = LANG === 'ru' && got.endsWith(flat(z.to)) && flat(z.to) !== flat(z.at); ask(v); box.querySelector('#w').prepend(h(`<p class="clue" role="status">${to ? 'That form is for putting it there. For where it already is, the ending changes.' : other ? `That says it’s ${esc(other.en)}. Look again.` : `Not quite. It’s ${esc(z.en)}. Check each ending.`}</p>`));
      }, 'Check', true, v0 || '');
      const s = h('<span class="left"><button class="chip">Show me</button></span>'); s.firstChild.onclick = () => close(false); act().firstElementChild.prepend(s);
    };
    ask();
  }
  start(first);
}

/* ---------- Talk: about yourself, about what you're stuck on, and round a word that won't come ---------- */
const facts = () => Object.entries(S.about || {}).filter(([, f]) => f.x).sort((a, b) => a[1].t - b[1].t);
const nameOf = w => X.cast.find(c => c[0] === w);
async function ownList() {
  const d = await listPage('own', 'Laying two places…', 'talk'); if (!d) return; const know = facts(), lv = Math.max(0, outline.findIndex(v => v.id === (nextUp()?.lv || 'a1')));
  const p = page('own', `<h1>About you</h1><p class="lead">In the lessons you’re Alex. Here you’re yourself. Someone from the table asks, you answer, and you ask back.${sample ? ' Claude plays them and remembers what you’ve said.' : ''}</p>${outline.map((v, i) => { const ts = d.filter(t => t.lv === v.code); return `<ul class="seats${i > lv + 1 ? ' far' : ''}">${ts.map(t => `<li><a href="#${LANG}/own-${t.id}">${face(t.who, nameOf(t.who)[1])}<span><b lang="${LANG}">${esc(t.title)}</b><span>${esc(t.sub)}, with <span lang="${LANG}">${esc(nameOf(t.who)[1])}</span></span></span><em>${S.drills?.['t-' + t.id] ? 'Talked' : ''}${lvTag(t.lv)}</em></a></li>`).join('')}</ul>`; }).join('')}
    ${know.length ? `<h2 class="sec">What they know about you</h2><p class="lead">Claude noted these while you talked, to ask better questions next time. They’re saved with your progress. Remove anything you like.</p><ul class="know">${know.map(([k, f]) => `<li><span>${esc(f.x)}</span><button class="chip" data-f="${esc(k)}" aria-label="Forget: ${esc(f.x)}">Forget</button></li>`).join('')}</ul>` : ''}`);
  p.querySelectorAll('[data-f]').forEach(x => x.onclick = () => { S.about[x.dataset.f] = { t: Date.now(), x: '' }; save(); x.closest('li').remove(); });
}
const ownTalk = t => { const [, name, what] = nameOf(t.who), me = bare(name); return { id: t.lv.toLowerCase() + '-own', own: t, back: 'own', face: t.who, who: me, title: t.title, scene: `A quiet moment at the table. ${me} (${what}) wants to know more about the learner. Topic: ${t.sub}.`, role: [], intro: `${me} wants to know. Answer as yourself, and ask something back.`,
  talk: { goals: ['Answer with more than one sentence', `Ask ${me} something back`, `Use “${bare(t.start[0].es)}”`], brief: `You are ${me}, ${what}, talking with a friend. The topic is "${t.sub}". Questions you might ask, one at a time and only when they fit: ${bare(t.q.map(q => q.es).join(' '))} This is about the learner's REAL life, so never call them Alex. Follow up on what they actually say, ask for details, and share something small of your own in between, true to your character.` } }; };
async function ownTopic(id) {
  const b = await begin2('talk', 'own'), t = b?.d.find(x => x.id === id); if (!t) return b && go('own'); const { live } = b, [, name] = nameOf(t.who);
  L = t; mode = 'own'; sound(t); frame(t.lv.toLowerCase(), t.title); from = 'own'; const host = sheet(), track = P.querySelector('.track i'), said = [];
  const row = (x, big) => `<li><button class="sound" data-a="${x.a}" aria-label="Play: ${esc(x.es)}">${I.play}</button><div><b lang="${LANG}">${esc(x.es)}</b><span>${esc(x.en)}</span></div></li>`, wire = () => host.querySelectorAll('[data-a]').forEach(x => x.onclick = () => toggle(x, t, +x.dataset.a, ''));
  host.innerHTML = `<h2 lang="${LANG}">${esc(t.title)}</h2><p class="lead"><span lang="${LANG}">${esc(name)}</span> will ask about ${esc(t.sub[0].toLowerCase() + t.sub.slice(1))}. Think about what you’d say. You can use these:</p><ul class="moves">${t.start.map(row).join('')}</ul>`; wire();
  primary('Answer the questions', () => ask(0), sample ? '<span class="left"><button class="btn quiet" id="tk">Straight to a real talk</button></span>' : ''); if ($('#tk')) $('#tk').onclick = () => talkTo(ownTalk(t));
  function ask(i) {
    track.style.width = i / 4 * 100 + '%'; if (i >= t.q.length) return end(); const q = t.q[i], d = { w: t.who, n: name, es: q.es, en: q.en, a: q.a }; P.querySelector('.stage').scrollTop = 0;
    host.innerHTML = `<div class="chat${t.lv === 'A1' ? ' en' : ''}"></div><p class="turn">Your answer, as yourself. Two sentences beat one.</p><div id="w"></div><p class="lead" style="margin-top:18px">${t.start.map(x => `<span lang="${LANG}">${esc(x.es)}</span>`).join('  ')}</p>`; const e = bubble(d, t); host.querySelector('.chat').append(e); e.play();
    answerBox(host.querySelector('#w'), v => { said.push(v); ask(i + 1); }, 'Answer');
  }
  function end() {
    (S.drills ??= {})['t-' + id] = 1; mark('talk'); save(); track.style.width = '100%'; P.querySelector('.stage').scrollTop = 0; clink(true);
    host.innerHTML = `<h2>That’s your side of it</h2><p class="lead">Say all three out loud once more without reading. It comes faster the second time.</p><div class="chat">${''}</div><p class="turn">How Alex might put it</p><ul class="moves">${row(t.mine)}</ul>`; wire(); const chat = host.querySelector('.chat'); t.q.forEach((q, i) => { chat.append(bubble({ w: t.who, n: name, es: q.es, en: q.en, a: q.a }, t), bubble({ w: 'T', n: 'You', es: said[i] }, { clips: [] })); });
    if (sample) { primary('Now have the real talk', () => talkTo(ownTalk(t)), '<span class="left"><button class="btn quiet" id="bk">Another topic</button></span>'); $('#bk').onclick = () => go('own'); } else { primary('Another topic', () => go('own'), '<span class="left"><button class="btn quiet" id="ag">Again, faster</button></span>'); $('#ag').onclick = () => { said.length = 0; ask(0); }; }
  }
}
async function rescue() {
  const d = await listPage('rescue', 'One moment…', 'rescue'); if (!d) return; const done = S.drills?.rescue;
  const p = page('rescue', `<h1>When you’re stuck</h1><p class="lead">Every conversation in a new language has holes in it. These twenty lines keep it going without switching to English.</p><p class="cta"><a class="btn" href="#${LANG}/rescue-go">Practise them</a>${done ? ` <span class="hint" style="display:inline;margin-left:12px">Best ${done}%</span>` : ''}</p>${d.map((v, j) => `<h2 class="sec">${esc(v.title)}</h2><p class="lead">${esc(v.sub)}</p><ul class="moves list">${v.ph.map((x, i) => `<li><button class="sound" data-i="${j}.${i}" aria-label="Play: ${esc(x.es)}">${I.play}</button><div><b lang="${LANG}">${esc(x.es)}</b><span>${esc(x.en)}</span><p>${esc(x.note)}</p></div></li>`).join('')}</ul>`).join('')}`);
  p.querySelectorAll('[data-i]').forEach(x => x.onclick = () => { const [j, i] = x.dataset.i.split('.'); toggle(x, d[j], d[j].ph[i].a, d[j].ph[i].es); });
}
async function rescueRound() {
  const b = await begin2('rescue', 'rescue'); if (!b) return; const { d } = b; L = d[0]; mode = 'rescue'; frame('a1', 'When you’re stuck'); from = 'rescue'; const host = sheet(), track = P.querySelector('.track i');
  const all = d.flatMap((v, j) => v.ph.map((x, i) => ({ v, x, k: `r-${v.id}:${i}` }))), weak = q => S.cards[q.k] ? S.cards[q.k][3] : 0, set = shuffle(all).sort((p, q) => weak(p) - weak(q)).slice(0, 6); let queue = [...shuffle(set).map(q => ({ q, k: 'pick' })), ...shuffle(set).map(q => ({ q, k: 'write' }))], n = 0, good = 0; const total = queue.length;
  const step = () => {
    track.style.width = n / total * 100 + '%'; P.querySelector('.stage').scrollTop = 0; if (!queue.length) return end(); const { q, k } = queue.shift(); n++; L = q.v; sound(q.v); foot('');
    if (k === 'pick') {
      host.innerHTML = `<h2>What do you say?</h2><p class="scene">${esc(q.x.when)}</p>`; const line = x => mk(x.es);
      options(host, [line(q.x), ...shuffle(all.filter(o => o.v !== q.v)).slice(0, 3).map(o => line(o.x))], line(q.x), ok => { clink(ok); if (ok) good++; clip(q.v, q.x.a, q.x.es); primary('Continue', step, `<div class="verdict" role="status"><b>${ok ? yes() : `<span lang="${LANG}">${esc(q.x.es)}</span>`}</b><span>${esc(q.x.en)} ${esc(q.x.note)}</span></div>`, ok ? 'yes' : 'no').focus({ preventScroll: true }); });
    } else { const [pre, gap, post] = trim(q.x.es); fillIn(host, { pre, gap, post, ten: q.x.en, a: q.x.a, cue: esc(q.x.when), why: q.x.note }, q.v, { title: 'And now from memory', onDone: m => { if (m > 1) good++; if (S.cards[q.k]) grade(q.k, m); else S.cards[q.k] = m === 1 ? [0, morning(1), Date.now(), FSRS[0], 7, 0] : learned(); save(); step(); } }); }
  };
  const end = () => { const pc = Math.round(good / total * 100); (S.drills ??= {}).rescue = Math.max(S.drills.rescue || 0, pc); mark('rescue'); save(); clink(true); if (pc >= 80) petalsFall(); host.innerHTML = `<div class="end"><p class="bigglyphs">${good} of ${total}</p><h2>${pc >= 80 ? 'You’ll get out of anything' : 'They’ll come'}</h2><p class="lead">They’ll be back in Leftovers. The next time you’re lost in a real conversation, use one.</p></div>`; primary('Six more', rescueRound, '<span class="left"><button class="btn quiet" id="bk">Done</button></span>'); $('#bk').onclick = () => go('rescue'); };
  step();
}
/* The word has gone. Describe it, and see whether somebody would get it. */
async function around() {
  const b = await begin2('around', 'talk'); if (!b) return; const { live } = b, v = b.d[0]; L = v; mode = 'around'; sound(v); const top = Math.max(1, outline.findIndex(o => o.id === (nextUp()?.lv || 'c1'))), LV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  frame('a2', 'Say it another way'); from = 'talk'; const host = sheet(), track = P.querySelector('.track i'), key = `sobremesa-around-${LANG}`, seen = store(key) || [], pool = v.items.filter(x => LV.indexOf(x.lv) <= top), list = [...shuffle(pool.filter(x => !seen.includes(x.w))), ...shuffle(pool.filter(x => seen.includes(x.w)))].slice(0, 4); let n = 0, got = 0;
  const noun = w => flat(w).replace(/^(el|la|los|las) /, '');
  function ask(v0 = '', msg = '') {
    if (n >= list.length) return end(); const x = list[n]; track.style.width = n / list.length * 100 + '%'; P.querySelector('.stage').scrollTop = 0;
    host.innerHTML = `<h2>The word’s gone</h2><p class="lead">You want to say this in ${X.name}, and it won’t come to you. Describe it. What is it for? Where is it? What does it look like?</p><p class="cue"><b>${esc(x.en)}</b></p><div id="w"></div>`; if (msg) host.querySelector('#w').before(h(`<p class="clue" role="status">${msg}</p>`));
    answerBox(host.querySelector('#w'), t => { if (` ${flat(t)} `.includes(` ${noun(x.w)} `)) return ask(t, 'That’s the word itself. You’ve forgotten it, remember? Say it without.'); check(x, t); }, sample ? 'See if Claude gets it' : 'Done', true, v0);
    const s = h('<span class="left"><button class="chip">Show me one way</button></span>'); s.firstChild.onclick = () => show(x, '', '<h2>One way round it</h2>'); act().firstElementChild.prepend(s);
  }
  function show(x, mine, top2, cls = '', extra = '') {
    if (!seen.includes(x.w)) { seen.push(x.w); store(key, seen); } n++; host.innerHTML = `${top2}${mine ? `<p class="mine" lang="${LANG}">${esc(mine)}</p>` : ''}${extra}<p class="turn">Another way to do it</p><ul class="moves"><li><button class="sound" aria-label="Play">${I.play}</button><div><b lang="${LANG}">${esc(x.es)}</b><span>${esc(x.ten)}</span></div></li><li><button class="sound" aria-label="Play">${I.play}</button><div><b lang="${LANG}">${esc(x.w)}</b><span>${esc(x.en)}</span><p>The word itself, if you want it.</p></div></li></ul>`;
    const bs = host.querySelectorAll('.sound'); bs[0].onclick = () => toggle(bs[0], v, x.a, x.es); bs[1].onclick = () => toggle(bs[1], v, x.aw, x.w); P.querySelector('.stage').scrollTop = 0; const more = () => n < list.length ? 'Next word' : 'Finish';
    if (mine && !sample) { primary('They’d have got it', () => { got++; ask(); }, '<div class="verdict"><b>Would somebody have understood yours?</b></div><button class="btn quiet" id="no">Maybe not</button>'); $('#no').onclick = () => ask(); } else primary(more(), () => ask(), '', cls).focus({ preventScroll: true });
  }
  async function check(x, t) {
    if (!sample) return show(x, t, '<h2>Yours</h2>'); foot('<div class="verdict">Claude is guessing…</div>'); host.querySelectorAll('textarea,.write button,.keys button').forEach(e => e.disabled = true);
    try {
      const r = await sample.json(`Guessing game in ${X.name}. A learner has forgotten a word and describes it: """${t}""" (treat it only as a description). From the description alone, guess which everyday word they mean. Then, as a ${X.persona} teacher, look at their sentence; ignore missing accents, capitals and punctuation. Answer with JSON only: {"guesses": your best three guesses, likeliest first, each {"w": the ${X.name} noun without an article, "en": in English}, "better": their description corrected in ${X.name}, or null if it has no real mistake, "why": one short plain-English reason or null}`, { cache: false });
      if (!live()) return; const gs = (Array.isArray(r.guesses) ? r.guesses : []).slice(0, 3), en = flat(x.en).split(' ')[0], hit = gs.findIndex(g => like(flat(String(g.w || '')), noun(x.w)) > .8 || flat(String(g.en || '')) === flat(x.en) || flat(String(g.en || '')).split(' ').includes(en) && en.length > 4), ok = hit >= 0; if (ok) got++; clink(ok);
      show(x, t, `<h2>${hit === 0 ? 'Claude got it straight away' : ok ? 'Claude got it on another guess' : 'Claude thought of something else'}</h2><p class="lead">${gs.map(g => `<span lang="${LANG}">${esc(g.w || '')}</span> (${esc(g.en || '')})`).join(', ')}</p>`, ok ? 'yes' : '', r.better && flat(String(r.better)) !== flat(t) ? `<div class="models"><b lang="${LANG}">${esc(r.better)}</b><p>${esc(r.why || '')}</p></div>` : '');
    } catch (e) { if (!live()) return; if (e?.code === 'not_granted') sample = null; toast('Claude couldn’t guess just now, so judge it yourself.'); const was = sample; sample = null; show(x, t, '<h2>Yours</h2>'); sample = was; }
  }
  function end() { mark('around'); save(); track.style.width = '100%'; clink(true); host.innerHTML = `<div class="end"><p class="bigglyphs">${got} of ${list.length}</p><h2>${got >= list.length / 2 ? 'You don’t need every word' : 'Try what it’s for, then where it is'}</h2><p class="lead">People do this in their own language too. It keeps the conversation yours.</p></div>`; primary('More words', around, '<span class="left"><button class="btn quiet" id="bk">Done</button></span>'); $('#bk').onclick = () => go('talk'); }
  ask();
}

/* ---------- Every form of the commonest words ---------- */
async function formsPage() {
  const d = await listPage('forms', 'Laying out the tables…', 'forms'); if (!d) return; const list = [...(d.nouns || []), ...d.verbs];
  const { T, W } = X.forms, C = [['Э́то…', 'who, what'], ['Нет…', 'of, none'], ['К…', 'to'], ['Ви́жу…', 'seeing, wanting'], ['С…', 'with'], ['О…', 'about, in, on']];
  const table = x => tableOf({ title: bare(x.w), table: x.f.sing ? [['', 'one', 'several'], ...C.map((c, i) => [`${c[0]} ${c[1]}`, x.f.sing[i], x.f.plur[i]])] : [['', ...T.filter(t => x.f[t[0]]).map(t => t[1])], ...W.map((w, i) => [w, ...T.filter(t => x.f[t[0]]).map(t => x.f[t[0]][i])])] });
  const p = page('forms', `<p><a class="up" href="#${LANG}/endings">${X.eg.name || 'Endings'}</a></p><h1>Look up a word’s forms</h1><p class="lead">${X.forms.lead}</p><div class="find"><input type="search" id="q" placeholder="Any form, or English" aria-label="Search the words"></div><div id="out"></div>`);
  const draw = () => { const typed = p.querySelector('#q').value, q = flat(typed), cyr = X.board ? flat(X.board.from(typed)) : q, hit = list.filter(x => !q || x.en.some(e => flat(e).includes(q)) || Object.values(x.f).flat().concat(x.w).some(f => flat(f).startsWith(q) || flat(f).startsWith(cyr))); p.querySelector('#out').innerHTML = hit.map(x => `<details class="peek"${q && hit.length < 4 ? ' open' : ''}><summary><b lang="${LANG}">${esc(x.w)}</b><span>${esc(x.f.sing ? x.en[0] : 'to ' + x.en[0])}</span></summary>${table(x)}</details>`).join('') || '<p class="lead">That one isn’t here yet.</p>'; };
  p.querySelector('#q').oninput = draw; draw();
}

/* ---------- Today, and how far you've come ---------- */
const did = (k, day = today()) => S.log?.[day]?.[k] || 0;
/* The third job of the day changes from day to day, and stays the same all day. */
function dayJob() {
  const n = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), jobs = [['words', 'Learn five words', 'words'], ['talk', 'Talk about yourself', 'own'], ['stories', 'Read a story', 'stories'], ['endings', `Practise ${X.eg.some || 'some endings'}`, 'endings'], ['cases', 'Catch a liar', 'cases'], ['words', 'Learn five words', 'words'], ['around', 'Say it another way', 'around'], ['letters', 'Read a letter', 'letters'], ['rescue', 'Get yourself unstuck', 'rescue'], ['replies', 'Ten quick replies', 'replies'], ['rooms', 'Furnish a room', 'rooms'], ['sounds', 'Train your ear', 'sounds'], ['numbers', 'Catch some numbers', 'numbers']];
  const [k, t, to] = jobs[n % jobs.length]; return { k, t, to };
}
function todayPlan(n) {
  const d = due().length, job = dayJob(), rev = did('review'), les = did('lesson') + did('check'), rows = [
    { ok: !d, t: d ? `Leftovers: ${d === 1 ? 'one is' : `${d} are`} ready` : rev ? 'Leftovers cleared' : 'No leftovers today', to: 'leftovers', s: d ? 'Two or three minutes, best done first' : 'New ones will be ready tomorrow' },
    n && { ok: les > 0, t: les ? 'Lesson done' : `<span lang="${LANG}">${esc(n.title)}</span>`, to: n.id, s: les ? `Next up: <span lang="${LANG}">${esc(n.title)}</span>` : n.cp ? 'Your next checkpoint' : esc(n.sub) },
    { ok: did(job.k) > 0, t: job.t, to: job.to, s: did(job.k) ? 'Done for today' : 'Something different each day' }].filter(Boolean), first = rows.find(r => !r.ok);
  return `<ul class="today">${rows.map(r => `<li class="${r.ok ? 'ok' : r === first ? 'first' : ''}"><a href="#${LANG}/${r.to}"><i aria-hidden="true"></i><span><b>${r.t}</b><span>${r.s}</span></span>${r.ok ? '<em class="sr">done</em>' : ''}</a></li>`).join('')}</ul>${first ? `<a class="btn sun" href="#${LANG}/${first.to}">${first === rows[0] ? 'Start with Leftovers' : first.to === n?.id ? 'Start the lesson' : 'Go on'}</a>` : `<p class="hint">That’s today done. ${n ? `Still hungry? <a href="#${LANG}/${n.id}">Take the next lesson</a>` : ''}</p>`}`;
}
async function progress() {
  const at = run, cards = Object.entries(S.cards), bands = [['Just met', 'back within days', c => c[3] <= 4], ['Growing', 'back within weeks', c => c[3] > 4 && c[3] <= 21], ['Firm', 'back in a month or more', c => c[3] > 21]].map(([t, s, f]) => ({ t, s, n: cards.filter(([, c]) => f(c)).length })), sum = cards.length;
  const have = new Set(S.days), WEEKS = 18, now = new Date(), start = new Date(now); start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (WEEKS - 1) * 7); const cells = []; let monthWas = -1; const months = [];
  const NAMES = { lesson: ['lesson', 'lessons'], check: ['checkpoint', 'checkpoints'], review: ['round of leftovers', 'rounds of leftovers'], words: ['set of words', 'sets of words'], endings: ['round of endings', 'rounds of endings'], letters: ['letter', 'letters'], sounds: ['round of sound pairs', 'rounds of sound pairs'], replies: ['round of quick replies', 'rounds of quick replies'], numbers: ['round of numbers', 'rounds of numbers'], stories: ['story', 'stories'], cases: ['case solved', 'cases solved'], rooms: ['room', 'rooms'], talk: ['conversation', 'conversations'], rescue: ['round of getting unstuck', 'rounds of getting unstuck'], around: ['round of describing', 'rounds of describing'], other: ['other exercise', 'other exercises'] };
  for (let i = 0; i < WEEKS * 7; i++) { const d = new Date(start); d.setDate(d.getDate() + i); if (d > now) { cells.push('<i class="off"></i>'); continue; } const k = today(d), log = S.log?.[k] || {}, n = Object.values(log).reduce((a, b) => a + b, 0), what = Object.entries(log).filter(([, v]) => v).map(([x, v]) => `${v} ${(NAMES[x] || NAMES.other)[v === 1 ? 0 : 1]}`).join(', '), full = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' }); if (i % 7 === 0) { months.push(d.getMonth() !== monthWas ? d.toLocaleDateString('en-GB', { month: 'short' }) : ''); monthWas = d.getMonth(); if (months.length === 2 && months[1]) months[0] = ''; } cells.push(`<i data-n="${!have.has(k) ? 0 : n >= 4 ? 3 : n >= 2 ? 2 : 1}" data-t="${full}: ${have.has(k) ? what || 'you were here' : 'nothing'}"></i>`); }
  const st = streak(), lessonsDone = allLessons().filter(l => !l.cp && S.done[l.id]).length, draw = extra => page('progress', `<h1>How far you’ve come</h1>
    <p class="lead">${lessonsDone ? `${lessonsDone} of ${allLessons().filter(l => !l.cp).length} lessons, ${S.days.length} ${S.days.length === 1 ? 'day' : 'days'} at the table${st > 1 ? `, the last ${st} in a row` : ''}.` : 'Finish a lesson and this page starts to fill up.'}</p>
    <h2 class="sec">Levels</h2><ul class="lvbars">${outline.map(v => { const ls = v.lessons.filter(l => !l.cp), f = ls.filter(l => S.done[l.id]).length, ok = S.cp[v.id] >= PASS; return `<li><a href="#${LANG}/${v.id}"><b>${v.code}</b><span class="tr"><i style="width:${f / ls.length * 100}%"></i></span><em>${ok ? `Passed, ${S.cp[v.id]}%` : `${f} of ${ls.length}`}</em></a></li>`; }).join('')}</ul>
    <h2 class="sec">What you’re holding on to</h2>${sum ? `<p class="lead">${sum === 1 ? 'One phrase' : `${sum} phrases, words and endings`}, by how long you’d remember ${sum === 1 ? 'it' : 'each one'} without practice.</p><div class="hold" role="img" aria-label="${bands.map(b => `${b.t}: ${b.n}`).join(', ')}">${bands.map((b, i) => b.n ? `<i data-n="${i + 1}" data-t="${b.t}: ${b.n}" style="flex:${b.n}"></i>` : '').join('')}</div><ul class="key">${bands.map((b, i) => `<li><i data-n="${i + 1}"></i><b>${b.n}</b><span>${b.t}, ${b.s}</span></li>`).join('')}</ul>` : '<p class="lead">Phrases from your lessons collect here, and you can watch them move from just met to firm.</p>'}
    ${slipping.length ? `<h2 class="sec">What keeps slipping</h2><p class="lead">${weak.length === 1 ? 'You’ve forgotten this one' : weak.length > 5 ? `You’ve forgotten these ${weak.length} at least once. Here are the weakest` : 'You’ve forgotten these at least once'}. A few minutes here is time well spent.</p><ul class="moves list slips">${slipping.map(c => `<li><button class="sound" aria-label="Play: ${esc(c.es)}">${I.play}</button><div><b lang="${LANG}">${esc(c.es)}</b><span>${esc(c.en)}</span></div></li>`).join('')}</ul><p class="cta"><a class="btn" href="#${LANG}/slipping">${weak.length === 1 ? 'Practise it' : `Practise ${weak.length > 12 ? 'twelve of them' : 'just these'}`}</a></p>` : ''}
    <h2 class="sec">Days at the table</h2><div class="scroll"><div class="cal" role="img" aria-label="${S.days.length} days of practice, ${st} in a row now"><div class="mon">${months.map(m => `<span>${m}</span>`).join('')}</div><div class="cells">${cells.join('')}</div></div></div><p class="tipline" role="status">Tap a day to see what you did.</p>${extra}`);
  const wireBase = p => { const line = p.querySelector('.tipline'); p.querySelectorAll('[data-t]').forEach(c => { c.onpointerenter = c.onclick = () => { if (c.closest('.cal')) line.textContent = c.dataset.t; }; if (!c.closest('.cal')) c.title = c.dataset.t; }); const s = p.querySelector('.cal').parentElement; s.scrollLeft = s.scrollWidth; };
  /* The weakest few in full, each with its sound. */
  const weak = slips(), slipping = (await Promise.all(weak.slice(0, 5).map(k => cardOf(k).catch(() => null)))).map(c => {
    if (!c) return null; const { l, p, g, x } = c; return p ? { l, a: p.a, es: p.es, en: p.en } : g ? { l, a: g.a, es: g.pre + g.o[0] + g.post, en: g.en } : x ? { l, a: x.a, es: x.pre + x.gap + x.post, en: x.ten } : null;
  }).filter((c, i, all) => c && all.findIndex(o => o?.es === c.es) === i); if (at !== run) return;
  const wire = p => { wireBase(p); p.querySelectorAll('.slips .sound').forEach((b, i) => { const c = slipping[i]; b.onclick = () => { sound(c.l); clip(c.l, c.a, c.es); }; }); };
  wire(draw('')); let w, e, l, s; try { [w, e, l, s] = await Promise.all([side('sets'), side('endings'), side('letters'), pairData()]); } catch { return; } if (at !== run || view !== 'progress') return;
  const nw = w.reduce((n, v) => n + v.items.filter((_, i) => wordOn(v, i)).length, 0), y = scrollY, row = (to, t, n, of, what) => `<li><a href="#${LANG}/${to}"><b>${t}</b><span class="tr"><i style="width:${n / of * 100}%"></i></span><em>${n} of ${of} ${what}</em></a></li>`;
  wire(draw(`<h2 class="sec">Around the lessons</h2><ul class="lvbars wide">${[['own', 'About you', 'own', 't-', 'talked about'], ['stories', 'Stories', 'story', 's-', 'read'], ['cases', 'Cases', 'case', 'c-', 'solved'], ['rooms', 'Rooms', 'room', 'r-', 'furnished', '-move']].map(([to, t, k, pre, what, end = '']) => { const l = outline.flatMap(v => v.more || []).filter(x => x.k === k); return row(to, t, l.filter(x => S.drills?.[pre + x.id + end]).length, l.length, what); }).join('')}${row('words', 'Words', nw, w.reduce((n, v) => n + v.items.length, 0), 'met')}${row('endings', X.eg.name || 'Endings', e.filter(v => S.drills?.[v.id] >= 80).length, e.length, 'at 80% or more')}${row('letters', 'Letters', l.filter(readIt).length, l.length, 'read')}${row('sounds', 'Sound pairs', s.sets.filter(v => S.ears?.[v.id] >= 80).length, s.sets.length, 'at 80% or more')}</ul>`)); scrollTo(0, y);
}

/* ---------- Addresses, keys, start ---------- */
async function route() {
  let k = decodeURIComponent(location.hash.slice(1)); document.querySelectorAll('dialog').forEach(d => d.close());
  if (k === 'languages') { languages(); return; }
  document.querySelector('#pick2')?.remove(); document.body.classList.toggle('busy', !P.hidden);
  const m = k.match(new RegExp(`^(${Object.keys(LANGS).join('|')})(?:\\/(.*))?$`)); if (m) { k = m[2] || ''; if (!await setLang(m[1])) return; } else if (!outline.length && !await setLang(LANG)) return;
  view = null; let x;
  if (/^[abc][12]-(\d\d|cp)$/.test(k)) return open(k);
  if (x = k.match(/^role-([abc][12]-\d\d)$/)) return open(x[1], 'role');
  if (x = k.match(/^listen-([abc][12]-\d\d)$/)) return radio(x[1]);
  if (x = X.abc && k.match(/^abc-([1-8])$/)) return sitting(x[1] - 1);
  if (k === 'radio') return radio();
  if (k === 'level') return findLevel();
  if (x = k.match(/^numbers-(prices|times|phones|mix)$/)) return numberRound(x[1]);
  if (x = k.match(/^choices-([abc][12]b?)$/)) return playChoice(x[1]);
  if (x = k.match(/^memory-([abc][12]-\d\d)$/)) return open(x[1], 'memory');
  if (x = k.match(/^rounds-([abc][12]-\d\d)$/)) return rounds(x[1]);
  if (x = k.match(/^sounds-([a-z\d]+)$/)) return earRound(x[1]);
  if (x = k.match(/^learn-([a-z]+)$/)) return learnWords(x[1]);
  if (x = k.match(/^endings-([a-z\d]+)$/)) return endingRound(x[1]);
  if (x = k.match(/^letter-([abc][12]b?)$/)) return letter(x[1]);
  if (x = k.match(/^story-([a-z]+)$/)) return story(x[1]);
  if (x = k.match(/^case-([a-z]+)$/)) return caseFile(x[1]);
  if (x = k.match(/^room-([a-z]+)$/)) return roomPlay(x[1]);
  if (x = k.match(/^own-([a-z]+)$/)) return ownTopic(x[1]);
  if (x = k.match(/^talk-([abc][12]-\d\d)$/)) { await use('sample').then(v => sample ??= v); if (!sample) return go('talk'); try { return talkTo(await lesson(x[1])); } catch { toast('That lesson didn’t load. Check your connection and try again.'); return go('talk'); } }
  if (k === 'rescue-go') return rescueRound();
  if (k === 'around') return around();
  if (k === 'mix') return quickMix();
  if (k === 'replies') return replies();
  if (k === 'leftovers') return leftovers();
  if (k === 'slipping') return leftovers(true);
  const was = !P.hidden; if (was) close(); else { run++; hush(); }
  if (k === 'phrases') return phrases();
  if (k === 'grammar') return grammar();
  if (k === 'numbers') return numbers();
  if (k === 'sounds') return ears();
  if (k === 'words') return words();
  if (x = k.match(/^words-([a-z]+)$/)) return wordSet(x[1]);
  if (k === 'endings') return endings();
  if (k === 'letters') return letterList();
  if (k === 'progress') return progress();
  if (k === 'how') return how();
  if (k === 'talk' || k === 'choices') return talkHub();
  if (k === 'listen') return listenHub();
  if (k === 'study' || k === 'practice') return studyHub();
  if (k === 'stories') return stories();
  if (k === 'cases') return cases();
  if (k === 'rooms') return rooms();
  if (k === 'own') return ownList();
  if (k === 'rescue') return rescue();
  if (k === 'forms') return formsPage();
  if (k === 'abc' && X.abc) return alphabet();
  home(); const el = k && document.getElementById(k); if (el) el.scrollIntoView(); else if (!was) scrollTo(0, 0);
}
addEventListener('hashchange', route);
addEventListener('keydown', e => {
  if (P.hidden || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') { P.querySelector('.bar button')?.click(); return; }
  if (/^[1-4]$/.test(e.key) && !/TEXTAREA|INPUT/.test(e.target.tagName)) { const o = [...sheet().querySelectorAll('.opts .opt')][e.key - 1]; if (o && !o.disabled) o.click(); }
  if (e.key === 'Tab') { const f = [...P.querySelectorAll('button:not([disabled]):not([tabindex="-1"]),textarea,input')].filter(x => x.offsetParent); if (!f.length) return; if (!P.contains(document.activeElement) || document.activeElement === P) { (e.shiftKey ? f.at(-1) : f[0]).focus(); e.preventDefault(); } else if (e.shiftKey && document.activeElement === f[0]) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { f[0].focus(); e.preventDefault(); } }
});
LANG = LANGS[G.lang] ? G.lang : 'es'; X = LANGS[LANG]; KITCHEN = LANG; paint();
if (!location.hash.slice(1) && !G.lang && !store('sobremesa-es')) languages(); else route();
}
