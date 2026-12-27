'use strict';
/* Sobremesa. The course itself lives in data/<language>/, made from course/<language>/*.txt by tools/build.py. */
{
const LANG = 'es', LOCALE = 'es-MX', LANG_NAME = 'Spanish';
const HOSTED = !window.claude?.use && !/claude/i.test(location.hostname);
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const DARKTEXT = { a1: 1, a2: 1 };
const PASS = 75;

const I = {
  play: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9v6h4l6 5V4L8 9z"/><path d="M17 8.500a5 5 0 0 1 0 7M19.5 5.500a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  mic: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="8.5" y="2" width="7" height="12" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  x: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
};

/* ---------- Saved progress: this browser first, then the viewer's private record when signed in ---------- */
const KEY = 'sobremesa-' + LANG;
const blank = () => ({ v: 1, reset: 0, done: {}, cp: {}, cards: {}, days: [], at: null, prefs: {} });
let S = blank();
try { S = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
let remote = null, saving = false, again = false;
function merge(a, b) {
  if ((a.reset || 0) !== (b.reset || 0)) return (a.reset || 0) > (b.reset || 0) ? a : b;
  const o = { ...blank(), ...a, reset: a.reset || 0 };
  o.done = { ...b.done }; for (const k in a.done) if (!o.done[k] || a.done[k].t >= o.done[k].t) o.done[k] = a.done[k];
  o.cp = { ...b.cp }; for (const k in a.cp) o.cp[k] = Math.max(o.cp[k] || 0, a.cp[k]);
  o.cards = { ...b.cards }; for (const k in a.cards) if (!o.cards[k] || a.cards[k][2] >= o.cards[k][2]) o.cards[k] = a.cards[k];
  o.days = [...new Set([...(b.days || []), ...(a.days || [])])].sort().slice(-400);
  return o;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} push(); }
async function push() {
  if (!remote) return;
  if (saving) { again = true; return; }
  saving = true;
  try {
    const snap = await remote.get();
    if (snap.exists) S = merge(S, snap.data());
    await remote.set({ ...S, at: null });
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  } catch {}
  saving = false;
  if (again) { again = false; push(); }
}
(async () => {
  const [db, user] = await Promise.all([use('db'), use('user')]);
  const id = db && user && await user.id().catch(() => null);
  if (!id) return;
  remote = db.doc(`data/users/${id}/${KEY}`);
  await push(); if (outline.length && !L) home();
})();
function streak() {
  const have = new Set(S.days), d = new Date(); let n = 0;
  if (!have.has(today(d))) d.setDate(d.getDate() - 1);
  while (have.has(today(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const mark = () => { const t = today(); if (!S.days.includes(t)) S.days.push(t); };
const GAPS = [0, 1, 3, 7, 16, 35];
const due = () => Object.entries(S.cards).filter(([, c]) => c[1] <= Date.now()).sort((a, b) => a[1][1] - b[1][1]).map(([k]) => k);
function grade(key, ok) {
  const [box] = S.cards[key] || [0], b = ok ? Math.min(box + 1, 5) : 0, d = new Date();
  d.setDate(d.getDate() + GAPS[b]); if (b) d.setHours(4, 0, 0, 0);
  S.cards[key] = [b, +d, Date.now()];
}

/* ---------- Course data ---------- */
let outline = []; const levels = {};
const getJSON = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.json(); };
const level = id => levels[id] ??= getJSON(`data/${LANG}/${id}.json`).catch(e => { delete levels[id]; throw e; });
const lesson = async id => (await level(id.slice(0, 2))).find(l => l.id === id);
const allLessons = () => outline.flatMap(v => v.lessons.map(l => ({ ...l, lv: v.id })));
/* Passing a checkpoint counts for every level below it, so people can skip ahead. */
const nextUp = () => { const top = outline.reduce((m, v, i) => S.cp[v.id] >= PASS ? i : m, -1); return outline.slice(top + 1).flatMap(v => v.lessons.map(l => ({ ...l, lv: v.id }))).find(l => l.cp || !S.done[l.id]); };

/* ---------- Sound ---------- */
const files = {}, player = new Audio(); let stopNow = null;
const sound = l => files[l.id] ??= fetch(`audio/${LANG}/${l.id}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { delete files[l.id]; return null; });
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
  player.src = url; player.preservesPitch = true; player.playbackRate = S.prefs.slow ? .75 : 1;
  try { await player.play(); } catch { URL.revokeObjectURL(url); return false; }
  const ok = await Promise.race([ended, gone]); URL.revokeObjectURL(url); return ok;
}
function browserVoice(text) {
  if (!window.speechSynthesis || !HOSTED) return Promise.resolve(false);
  return new Promise(r => { const u = new SpeechSynthesisUtterance(text); u.lang = LOCALE; u.rate = S.prefs.slow ? .75 : .95; u.onend = () => r(true); u.onerror = () => r(false); speechSynthesis.speak(u); });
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
      const r = new Rec(); r.lang = LOCALE; r.interimResults = true;
      r.onresult = e => { base = [...e.results].map(x => x[0].transcript).join(' '); onText(base.trim()); };
      r.onend = end; r.onerror = e => { if (e.error === 'not-allowed') toast('Your browser is blocking the microphone. Allow it for this site, or type instead.'); };
      r.start(); stop = () => r.stop();
    }
    btn.classList.add('live'); btn.setAttribute('aria-label', 'Stop listening');
  };
}
function toast(t) { document.querySelectorAll('.toast').forEach(e => e.remove()); const e = h(`<div class="toast" role="status">${esc(t)}</div>`); document.body.append(e); setTimeout(() => e.remove(), 4500); }

/* ---------- Comparing answers ---------- */
const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const letters = s => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
function like(a, b) {
  if (a === b) return 1; if (!a || !b) return 0;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
  return 1 - p[b.length] / Math.max(a.length, b.length);
}
const best = (said, list) => list.map(x => ({ x, r: like(flat(said), flat(x)) })).sort((a, b) => b.r - a.r)[0];

/* ---------- Home ---------- */
const clothCSS = k => `background-color:${CLOTH[k].c};background-image:${CLOTH[k].p};background-size:${CLOTH[k].s}px`;
function home() {
  const n = nextUp(), list = allLessons(), done = list.filter(l => l.cp ? S.cp[l.lv] >= PASS : S.done[l.id]).length, d = due().length, st = streak();
  $('#top').style.cssText = clothCSS('hero');
  if (!$('#table').firstChild) $('#table').innerHTML = heroTable();
  $('#stats').innerHTML = (st ? `<span>${st} day${st > 1 ? 's' : ''} in a row</span>` : '') + (Object.keys(S.cards).length ? `<button id="review">Leftovers${d ? ` (${d})` : ''}</button>` : '');
  if ($('#review')) $('#review').onclick = () => location.hash = 'leftovers';
  $('#resume').innerHTML = n
    ? `<a class="btn sun" href="#${n.id}">${done ? 'Continue' : 'Start the first lesson'}</a><span class="hint">${done ? `Next: ${esc(n.title)}` : 'Know some Spanish already? Take a checkpoint and skip ahead.'}</span>`
    : `<p>You’ve passed the last checkpoint. The table is yours.</p>`;
  $('#levels').innerHTML = outline.map(v => { const f = v.lessons.filter(l => l.cp ? S.cp[v.id] >= PASS : S.done[l.id]).length, w = S.cp[v.id] >= PASS ? 100 : f / v.lessons.length * 100; return `<a href="#${v.id}" class="${DARKTEXT[v.id] ? 'dark' : ''}" style="background:${CLOTH[v.id].c}" aria-label="${v.code}, ${esc(v.name)}, ${Math.round(w)} percent done">${v.code}<i style="width:${w}%"></i></a>`; }).join('');
  $('#course').innerHTML = outline.map(v => {
    const cp = v.lessons.find(l => l.cp), sc = S.cp[v.id];
    return `<section class="cloth" id="${v.id}" style="--c:${CLOTH[v.id].c};${clothCSS(v.id).replace(/"/g, '&quot;')}"><div class="wrap">
      <div class="card"><span class="big">${v.code}</span><h2>${esc(v.name)}</h2><p>${esc(v.blurb)}</p></div>
      <ul class="plates">${v.lessons.filter(l => !l.cp).map(l => { const nx = n?.id === l.id; return `<li><button class="lesson${nx ? ' next' : ''}" data-id="${l.id}">${plate(l.art, v.id, S.done[l.id])}<span class="tag"><b lang="${LANG}">${esc(l.title)}</b><span>${nx ? 'Start here' : esc(l.sub)}</span></span></button></li>`; }).join('')}</ul>
      <div class="check">${platter(v.id)}<div class="note">${sc >= PASS ? `<span class="stamp">${v.code} passed, ${sc}%</span>` : ''}<h3>${v.code} checkpoint: <span lang="${LANG}">${esc(cp.title)}</span></h3><p>${esc(cp.sub)}. Pass it and you can:</p><ul>${cp.can.map(c => `<li>${esc(c)}</li>`).join('')}</ul><button class="btn" data-id="${cp.id}">${sc >= PASS ? 'Take it again' : sc != null ? `Try again (last time ${sc}%)` : 'Take the checkpoint'}</button></div></div>
    </div></section>`;
  }).join('');
  $('#course').querySelectorAll('[data-id]').forEach(b => b.onclick = () => location.hash = b.dataset.id);
  spy.disconnect(); document.querySelectorAll('.cloth').forEach(s => spy.observe(s));
}
const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) document.querySelectorAll('.levels a').forEach(a => a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }), { rootMargin: '-45% 0px -50% 0px' });
$('#reset').onclick = e => {
  if (e.target.dataset.sure) { S = { ...blank(), reset: Date.now() }; save(); home(); e.target.textContent = 'Start the course over'; delete e.target.dataset.sure; scrollTo(0, 0); }
  else { e.target.dataset.sure = 1; e.target.textContent = 'This clears all your progress. Press again to confirm.'; }
};

/* ---------- Lesson player ---------- */
let L = null, steps = [], at = 0, run = 0, tally = [], from = null;
const P = $('#player');
function frame(lv, label) {
  P.innerHTML = `<div class="bar" style="background:${CLOTH[lv].c}"><button aria-label="Close and go back to the table">${I.x}</button><div class="track" role="progressbar" aria-label="Lesson progress"><i></i></div><span class="who">${esc(label)}</span></div><div class="stage"><div class="sheet"></div></div><div class="act"><div></div></div>`;
  P.querySelector('.bar button').onclick = () => { location.hash = lv; };
  P.hidden = false; document.body.classList.add('busy');
}
const sheet = () => P.querySelector('.sheet'), act = () => P.querySelector('.act');
function foot(html, cls = '') { act().className = 'act ' + cls; act().firstElementChild.innerHTML = html; return act(); }
function primary(label, fn, extra = '', cls = '', off = false) {
  const a = foot(`${extra}<button class="btn go"${off ? ' disabled' : ''}>${label}</button>`, cls), b = a.querySelector('.go');
  b.onclick = fn; return b;
}
const down = () => { const s = P.querySelector('.stage'); s.scrollTo({ top: s.scrollHeight, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
function close() { run++; hush(); L = null; P.hidden = true; P.innerHTML = ''; document.body.classList.remove('busy'); home(); }

async function open(id) {
  const me = ++run; let l;
  try { l = await lesson(id); } catch { toast('That lesson didn’t load. Check your connection and try again.'); return; }
  if (!l || me !== run) return;
  L = l; from = null; tally = []; sound(l);
  steps = l.cp ? await checkpointSteps(l) : lessonSteps(l);
  if (me !== run) return;
  frame(id.slice(0, 2), l.cp ? l.id.slice(0, 2).toUpperCase() + ' checkpoint' : l.title);
  at = !l.cp && S.at?.id === id && S.at.i < steps.length - 1 ? S.at.i : 0;
  show();
}
function lessonSteps(l) {
  const b = l.dlg.filter(d => d.build);
  return [{ k: 'intro' }, { k: 'dlg' }, ...l.q.map(q => ({ k: 'ask', q })), { k: 'moves' }, { k: 'pairs' }, { k: 'tip' },
    { k: 'gap', g: l.gap[0] }, { k: 'build', d: b[0] }, { k: 'hear', p: l.ph[0] }, { k: 'gap', g: l.gap[1] }, { k: 'say', s: l.say[0] },
    { k: 'build', d: b[1] }, { k: 'hear', p: l.ph[3] }, { k: 'gap', g: l.gap[2] }, { k: 'say', s: l.say[1] }, { k: 'role' }, { k: 'end' }];
}
async function checkpointSteps(l) {
  const others = (await level(l.id.slice(0, 2))).filter(x => !x.cp), pick = shuffle(others);
  const mix = [...pick.slice(0, 4).map(x => ({ k: 'gap', g: shuffle(x.gap)[0], l: x })), ...pick.slice(4, 7).map(x => ({ k: 'hear', p: shuffle(x.ph)[0], l: x })), ...pick.slice(7, 9).map(x => ({ k: 'build', d: shuffle(x.dlg.filter(d => d.build))[0], l: x }))];
  return [{ k: 'intro' }, { k: 'dlg' }, ...l.q.map(q => ({ k: 'ask', q })), ...shuffle(mix), { k: 'role' }, { k: 'result' }];
}
function show() {
  hush(); const s = steps[at], me = ++run;
  if (!L.cp && s.k !== 'end') { S.at = { id: L.id, i: s.again ? S.at?.i || 0 : at }; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
  P.querySelector('.track i').style.width = at / (steps.length - 1) * 100 + '%';
  P.querySelector('.track').setAttribute('aria-valuenow', Math.round(at / (steps.length - 1) * 100));
  sheet().className = 'sheet'; sheet().innerHTML = ''; foot(''); P.querySelector('.stage').scrollTop = 0;
  STEP[s.k](sheet(), s, s.l || L, () => me === run);
}
const next = () => { at++; show(); };
/* Mark an exercise, explain it, and bring missed ones back before the role play. */
function verdict(ok, title, text, s, extra = '') {
  clink(ok); tally.push(ok);
  if (!ok && !L.cp && !s.again) { const i = steps.findIndex(x => x.k === 'role'); if (i > at) steps.splice(i, 0, { ...s, again: true }); }
  const b = primary('Continue', next, `<div class="verdict" role="status"><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}</div>${extra}`, ok ? 'yes' : 'no');
  b.focus({ preventScroll: true }); return b;
}
const yes = () => ['Eso es.', 'Muy bien.', 'Perfecto.', 'Así es.', '¡Eso!'][Math.floor(Math.random() * 5)];
const soundBtn = (label = 'Play') => `<button class="sound" aria-label="${label}">${I.play}</button>`;
const againNote = s => s.again ? '<p class="lead">One more time.</p>' : '';

function bubble(d, l, hidden) {
  const me = d.w === 'T';
  const e = h(`<div class="line${me ? ' me' : ''}"><span class="nm">${esc(d.n)}</span>${face(d.w, d.n)}<button class="bub">${hidden ? `<span class="wave" aria-label="Listen">${'<i></i>'.repeat(9)}</span>` : `<span lang="${LANG}">${esc(d.es)}</span><small>${esc(d.en || '')}</small>`}</button></div>`);
  const b = e.querySelector('.bub');
  e.play = async () => { b.classList.add('on'); const r = await clip(l, d.a, d.es); b.classList.remove('on'); return r; };
  b.onclick = () => { if (!hidden && d.en) b.classList.toggle('open'); e.play(); };
  return e;
}
function options(host, list, right, onPick) {
  const box = h('<div class="opts"></div>');
  shuffle(list).forEach(o => { const b = h(`<button class="opt">${esc(o)}</button>`); b.onclick = () => { box.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (x.textContent === right) x.classList.add('right'); }); if (o !== right) b.classList.add('wrong'); onPick(o === right); }; box.append(b); });
  host.append(box); return box;
}

const STEP = {
  intro(host, s, l) {
    const lv = l.id.slice(0, 2);
    host.innerHTML = `<div class="opening${l.cp ? ' wide' : ''}">${l.cp ? platter(lv) : plate(l.art, lv)}<div><h2 lang="${LANG}">${esc(l.title)}</h2><p class="scene">${esc(l.scene)}</p></div></div><p class="turn">${l.cp ? 'You’ll show that you can:' : 'You’ll be able to:'}</p><ul class="cans">${l.can.map(c => `<li>${esc(c)}</li>`).join('')}</ul>${l.cp ? `<p class="lead" style="margin-top:18px">Listen to one conversation, answer mixed questions from the whole level, then hold your own at the table. ${PASS}% passes.</p>` : ''}`;
    const talk = sample && !l.cp ? `<span class="left"><button class="chip" id="tk">Just talk with Claude</button></span>` : '';
    primary(l.cp ? 'Begin' : 'Start', next, talk); if ($('#tk')) $('#tk').onclick = () => talkTo(l);
  },
  async dlg(host, s, l, live) {
    const hidden = l.cp, lv = l.id[0];
    host.innerHTML = `<h2>${hidden ? 'Listen' : 'Listen in'}</h2><p class="lead">${hidden ? 'No text this time. Tap a bubble to hear it again.' : 'Tap any line to hear it again and see what it means.'}</p><div class="chat"></div>`;
    const chat = host.querySelector('.chat'); let i = 0, going = false, tok = 0;
    if ((S.prefs.en ?? (lv === 'a')) && !hidden) chat.classList.add('en');
    const chips = `<span class="left">${hidden ? '' : `<button class="chip" data-t="en" aria-pressed="${chat.classList.contains('en')}">English</button>`}<button class="chip" data-t="slow" aria-pressed="${!!S.prefs.slow}">Slower</button></span>`;
    const bar = (label, fn) => {
      primary(label, fn, chips);
      act().querySelectorAll('.chip').forEach(c => c.onclick = () => { const k = c.dataset.t; if (k === 'en') S.prefs.en = chat.classList.toggle('en'); else { S.prefs.slow = !S.prefs.slow; player.playbackRate = S.prefs.slow ? .75 : 1; } c.setAttribute('aria-pressed', !!S.prefs[k]); save(); });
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
    host.innerHTML = `<h2>Five things to steal</h2><p class="lead">Say each one out loud after you hear it.</p><ul class="moves">${l.ph.map(p => `<li>${soundBtn('Play: ' + esc(p.es))}<div><b lang="${LANG}">${esc(p.es)}</b><span>${esc(p.en)}</span><p>${esc(p.note)}</p></div></li>`).join('')}</ul>`;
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
    options(host, g.o, g.o[0], ok => { host.querySelector('u').textContent = g.o[0]; verdict(ok, ok ? yes() : `It’s “${g.o[0]}”.`, g.why, s); clip(l, g.a, g.pre + g.o[0] + g.post); });
  },
  build(host, s, l) {
    const words = s.d.es.split(/\s+/).map(w => w.replace(/^[¿¡"“(]+|[.,;:!?"”)…]+$/g, '')).filter(w => /[\p{L}\p{N}]/u.test(w));
    if (words[0] && !/^(Mateo|Inés|Valeria|Carmen|Toño|Oaxaca)$/.test(words[0])) words[0] = words[0][0].toLowerCase() + words[0].slice(1);
    const size = words.length > 8 ? Math.ceil(words.length / 7) : 1, want = [];
    for (let i = 0; i < words.length; i += size) want.push(words.slice(i, i + size).join(' '));
    const extra = size > 1 ? [] : shuffle(l.dlg.filter(d => d !== s.d).flatMap(d => d.es.split(/\s+/)).map(w => w.replace(/[^\p{L}]/gu, '').toLowerCase()).filter(w => w.length > 1 && !words.some(x => flat(x) === flat(w)))).slice(0, 2);
    host.innerHTML = `<h2>Say it in ${LANG_NAME}</h2>${againNote(s)}<p class="gap">${esc(s.d.en)}</p><div class="build" aria-label="Your sentence" aria-live="polite"></div><div class="bank"></div>`;
    const out = host.querySelector('.build'), bank = host.querySelector('.bank'), mine = [];
    const go = primary('Check', () => {
      const ok = mine.map(m => m.t).join(' ') === want.join(' ');
      host.querySelectorAll('.tile').forEach(t => t.disabled = true);
      verdict(ok, ok ? yes() : `${s.d.n} said it like this:`, ok ? '' : s.d.es, s); clip(l, s.d.a, s.d.es);
    }, '', '', true);
    const draw = () => { out.innerHTML = ''; mine.forEach((m, i) => { const t = h(`<button class="tile" lang="${LANG}">${esc(m.t)}</button>`); t.onclick = () => { m.b.classList.remove('used'); mine.splice(i, 1); draw(); }; out.append(t); }); go.disabled = !mine.length; };
    shuffle([...want, ...extra]).forEach(t => { const b = h(`<button class="tile" lang="${LANG}">${esc(t)}</button>`); b.onclick = () => { b.classList.add('used'); mine.push({ t, b }); draw(); }; bank.append(b); });
  },
  hear(host, s, l) {
    host.innerHTML = `<h2>What did you hear?</h2>${againNote(s)}<button class="sound big" aria-label="Play it again">${I.play}</button>`;
    const play = () => clip(l, s.p.a, s.p.es); host.querySelector('.sound').onclick = play; play();
    options(host, [s.p.es, ...shuffle(l.ph.filter(p => p !== s.p)).slice(0, 2).map(p => p.es)], s.p.es, ok => verdict(ok, ok ? yes() : `It was “${s.p.es}”`, s.p.en, s));
  },
  say(host, s, l) {
    host.innerHTML = `<h2>${canMic() ? 'Say it, or type it' : 'Your words'}</h2>${againNote(s)}<p class="gap">${esc(s.s.p)}</p><div id="w"></div>`;
    answerBox(host.querySelector('#w'), said => judge(said, s.s.ans, host, s, () => clip(l, s.s.a, s.s.ans[0]), s.s.p));
  },
  role(host, s, l, live) { rolePlay(host, l, live); },
  end(host, s, l) {
    const fresh = !S.done[l.id]; S.done[l.id] = { t: Date.now() }; S.at = null; mark();
    if (fresh) l.ph.forEach((p, i) => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(4, 0, 0, 0); S.cards[`${l.id}:${i}`] ??= [1, +d, Date.now()]; });
    save(); clink(true);
    const n = nextUp();
    host.innerHTML = `<div class="end">${plate(l.art, l.id.slice(0, 2), true)}<h2>Clean plate</h2><p class="lead">Now you can:</p><ul class="cans">${l.can.map(c => `<li>${esc(c)}</li>`).join('')}</ul>${sample ? `<p class="lead">Ready to try it without a script? Claude will play ${esc(roleName(l))}.</p>` : `<p class="lead">Tomorrow these five phrases will be waiting for you in Leftovers.</p>`}</div>`;
    primary(n ? (n.cp ? `Take the ${n.lv.toUpperCase()} checkpoint` : 'Next lesson') : 'Back to the table', () => location.hash = n ? n.id : l.id.slice(0, 2), `<span class="left">${sample ? '<button class="btn quiet" id="tk">Talk with Claude</button>' : ''}</span>`);
    if ($('#tk')) $('#tk').onclick = () => talkTo(l);
  },
  result(host, s, l) {
    const lv = l.id.slice(0, 2), pc = Math.round(tally.filter(Boolean).length / tally.length * 100), ok = pc >= PASS;
    S.cp[lv] = Math.max(S.cp[lv] || 0, pc); mark(); save(); clink(ok);
    const n = nextUp();
    host.innerHTML = `<div class="end">${platter(lv)}${ok ? `<span class="stamp">${lv.toUpperCase()} passed</span>` : ''}<h2>${pc}%</h2><p class="lead">${ok ? 'You held your own at the table. You can:' : `You need ${PASS}% to pass. These are the things to go over again:`}</p><ul class="cans">${l.can.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>`;
    primary(ok && n ? `Go on to ${n.lv.toUpperCase()}` : ok ? 'Back to the table' : 'Try again', () => { if (ok) location.hash = n ? n.lv : lv; else open(l.id); }, `<span class="left">${sample ? '<button class="btn quiet" id="tk">Talk with Claude</button>' : ''}</span>`);
    if ($('#tk')) $('#tk').onclick = () => talkTo(l);
  },
};

/* A text box with a microphone beside it when there is one. */
function answerBox(host, onGo, label = 'Check') {
  host.innerHTML = `<div class="write"><textarea id="answer" rows="1" lang="${LANG}" placeholder="In ${LANG_NAME}…" aria-label="Your answer in ${LANG_NAME}" autocapitalize="sentences" autocomplete="off" spellcheck="false"></textarea>${canMic() ? `<button class="mic" aria-label="Speak your answer">${I.mic}</button>` : ''}</div>`;
  const t = host.querySelector('textarea'), go = primary(label, () => { const v = t.value.trim(); if (v) { hush(); onGo(v); } }, '', '', true);
  const fit = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; go.disabled = !t.value.trim(); };
  t.oninput = fit; t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); go.click(); } };
  if (host.querySelector('.mic')) wireMic(host.querySelector('.mic'), v => { t.value = v; fit(); });
  t.focus({ preventScroll: true }); return t;
}
/* Exact and near answers pass. Anything else is shown next to the models, and the learner decides. */
function judge(said, ans, host, s, play, prompt) {
  const b = best(said, ans); host.querySelectorAll('textarea,.mic').forEach(e => e.disabled = true);
  if (b.r >= .88) { const exact = letters(said) === letters(b.x); verdict(true, yes(), b.r < 1 ? `Check the spelling: ${b.x}` : exact ? '' : `With its accents: ${b.x}`, s); play(); return; }
  play(); host.append(h(`<div class="models"><b>Ways to say it</b><ul lang="${LANG}">${ans.slice(0, 3).map(a => `<li>${esc(a)}</li>`).join('')}</ul><p id="cl"></p></div>`)); down();
  const f = foot(`<div class="verdict"><b>Compare yours with these.</b><span>There’s more than one good way to say it.</span></div>${sample ? '<button class="chip" id="ck">Ask Claude about mine</button>' : ''}<button class="btn quiet" id="nk">Practise it again</button><button class="btn go">Mine works too</button>`);
  f.querySelector('.go').onclick = () => { tally.push(true); clink(true); s.on ? s.on(true) : next(); };
  f.querySelector('#nk').onclick = () => { if (s.on) return s.on(false); tally.push(false); if (!s.again) steps.splice(steps.findIndex(x => x.k === 'role'), 0, { ...s, again: true }); next(); };
  if (f.querySelector('#ck')) f.querySelector('#ck').onclick = async e => {
    e.target.disabled = true; const out = host.querySelector('#cl'); out.textContent = 'Claude is reading it…';
    try { const r = await sample(`You are a kind, precise ${LANG_NAME} teacher (Mexican Spanish). Task given to the learner: "${prompt}". Model answers: ${ans.join(' / ')}. The learner wrote: "${said}". In at most two short plain-English sentences, say whether it works in real conversation and fix what doesn't. Quote Spanish in “”. No greeting, no markdown.`); out.textContent = r.text; }
    catch { out.textContent = 'Claude couldn’t answer just now.'; }
    down();
  };
}

/* ---------- Role play: pick or say your side of the conversation ---------- */
async function rolePlay(host, l, live) {
  host.innerHTML = `<h2>Your turn</h2><p class="lead">You’re Alex. Choose what you’d say${canMic() ? ', or say it out loud' : ''}.</p><div class="chat"></div><div id="pick"></div>`;
  const chat = host.querySelector('.chat'), pick = host.querySelector('#pick'); if (l.id[0] === 'a' && !l.cp) chat.classList.add('en');
  for (const r of l.role) {
    if (!r.o) { const e = bubble(r, l); chat.append(e); down(); foot(''); await e.play(); if (!live()) return; continue; }
    await new Promise(done => {
      let first = true;
      const settle = (b, o) => {
        const ok = o === r.o[0]; if (first) { tally.push(ok); first = false; } clink(ok);
        if (!ok && !l.cp) { b.classList.add('wrong'); b.disabled = true; b.innerHTML = `<span>${esc(o.es)}<em>${esc(o.fb)}</em></span>`; if ($('#heard')) $('#heard').textContent = 'Not that one. Try another.'; else foot('<div class="verdict"><b>Not that one. Try another.</b></div>'); return; }
        pick.innerHTML = ''; const e = bubble({ w: 'T', n: 'Alex', es: r.o[0].es, a: r.a }, l); chat.append(e);
        chat.append(h(`<p class="fbk"${ok ? '' : ' style="color:var(--no)"'}>${ok ? '' : `You picked “${esc(o.es)}” `}${esc(o.fb)}</p>`)); down(); e.play();
        primary('Continue', () => done(), '', ok ? 'yes' : 'no').focus({ preventScroll: true });
      };
      pick.innerHTML = `<p class="turn">${esc(r.hint)}</p><div class="opts" lang="${LANG}"></div>`;
      const box = pick.querySelector('.opts'), btns = shuffle(r.o).map(o => { const b = h(`<button class="opt"><span>${esc(o.es)}</span></button>`); b.onclick = () => settle(b, o); box.append(b); return { b, o }; });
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
const roleName = l => (l.talk.brief.match(/^You(?:'re| are) (?:both )?(?:the |a |an )?([^,.(]+)/)?.[1] || 'your partner').trim();
async function talkTo(l) {
  const me = ++run; hush(); const live = () => me === run;
  frame(l.id.slice(0, 2), l.title); P.querySelector('.track').style.visibility = 'hidden'; L = l;
  const host = sheet(), log = [], met = l.talk.goals.map(() => false), who = roleName(l), first = l.role.find(r => r.w)?.w, w = l.talk.brief.match(/Carmen/) ? 'C' : l.talk.brief.match(/^You are (?:Don )?Ramiro/i) ? 'R' : l.talk.brief.match(/^You are Mateo/) ? 'M' : l.talk.brief.match(/^You are Valeria/) ? 'V' : l.talk.brief.match(/^You are Inés/) ? 'I' : first === 'Y' ? 'Y' : 'X';
  host.innerHTML = `<h2>Talk it through</h2><p class="lead">No script. Claude is ${esc(who)} and you’re yourself, or Alex if you like. Mistakes are fine, and corrections stay on the side.</p><ul class="goals">${l.talk.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul><div class="chat"></div><div id="w" style="margin-top:20px"></div>`;
  const chat = host.querySelector('.chat'); if (l.id[0] === 'a') chat.classList.add('en');
  const code = l.id.slice(0, 2).toUpperCase();
  const rules = { A1: 'Use only very common words and present tense, one short sentence plus one short question.', A2: 'Use simple everyday sentences, basic past and "ir a" future. Two short sentences at most.', B1: 'Use natural everyday Spanish, clear and not too idiomatic. Two or three sentences.', B2: 'Speak naturally at normal complexity, with common idioms. Two or three sentences.', C1: 'Speak as you would to an educated native speaker, with nuance and register.', C2: 'Speak with full native range: humour, allusion, idiom, subtext.' }[code];
  const say = async (e, t) => { e.querySelector('.bub').classList.add('on'); try { if (tts) await tts.speak(t, { language: LOCALE, rate: S.prefs.slow ? .8 : 1 }); } catch {} e.querySelector('.bub').classList.remove('on'); };
  async function turn() {
    foot('<div class="verdict">' + esc(who) + ' is thinking…</div>');
    const prompt = `You are playing a character in a ${LANG_NAME} conversation lesson. ${l.talk.brief}
Scene for context: ${l.scene}
The learner is at CEFR level ${code}. ${rules} Speak Mexican Spanish unless your character is from elsewhere. Stay in character, react to what the learner actually said, and keep the conversation moving with something to answer. Never lecture about grammar in character.
Learner's goals: ${l.talk.goals.map((g, i) => `${i + 1}) ${g}`).join(' ')}
Conversation so far:
${log.length ? log.map(x => `${x.me ? 'LEARNER' : 'YOU'}: ${x.t}`).join('\n') : '(You speak first: open the scene.)'}
${log.length ? "Look only at the learner's last message for a correction. Correct a real error or something a native speaker would find odd. Ignore missing accents, punctuation and capitals, and don't correct good informal speech." : ''}
Answer with JSON only: {"reply": your next line in ${LANG_NAME}, "en": its English translation, "better": the learner's last message corrected in ${LANG_NAME} or null, "why": one short plain-English reason or null, "met": array of goal numbers the learner has achieved so far}`;
    let r; try { r = await sample.json(prompt, { cache: false }); } catch (e) {
      if (!live()) return;
      if (e?.code === 'not_granted') { sample = null; foot('<div class="verdict"><b>Claude isn’t switched on for this page.</b><span>You can allow it in the page’s permissions menu.</span></div>'); return; }
      primary('Try again', turn, `<div class="verdict"><b>${e?.code === 'rate_limited' ? 'Claude needs a short break.' : 'That reply didn’t come through.'}</b><span>Your conversation is still here.</span></div>`); return;
    }
    if (!live()) return;
    if (r.better && log.length && flat(String(r.better)) !== flat(log.at(-1).t)) { log.at(-1).fix = { better: String(r.better), why: String(r.why || '') }; chat.append(h(`<div class="fix"><b lang="${LANG}">${esc(r.better)}</b>${esc(r.why || '')}</div>`)); }
    (Array.isArray(r.met) ? r.met : []).forEach(n => { if (met[n - 1] === false) { met[n - 1] = true; host.querySelectorAll('.goals li')[n - 1].classList.add('ok'); clink(true); } });
    const t = String(r.reply || '…'), d = { w, n: who, es: t, en: String(r.en || '') }; log.push({ t });
    const e = bubble(d, { clips: [] }); e.play = () => say(e, t); chat.append(e); e.play();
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
      const r = await sample.json(`A learner of Mexican Spanish at level ${code} just had this practice conversation (goals: ${l.talk.goals.join('; ')}):\n${log.map(x => `${x.me ? 'LEARNER' : 'PARTNER'}: ${x.t}`).join('\n')}\nGive honest, specific, encouraging feedback about conversation skills as well as language. JSON only: {"well": one sentence naming something specific they did well, quoting it, "try": up to 3 items [{"said": what they said, "better": a more natural version, "why": one short reason}], "next": one concrete thing to try next time}. Reasons in plain English.`);
      if (!live()) return; mark(); save();
      host.innerHTML = `<h2>How it went</h2><p class="lead">${esc(r.well || '')}</p><ul class="moves">${(Array.isArray(r.try) ? r.try : []).map(x => `<li style="grid-template-columns:minmax(0,1fr)"><div><p lang="${LANG}">${esc(x.said)}</p><b lang="${LANG}">${esc(x.better)}</b><p>${esc(x.why)}</p></div></li>`).join('')}</ul><p class="turn">Next time</p><p>${esc(r.next || '')}</p>`;
      P.querySelector('.stage').scrollTop = 0; primary('Back to the table', () => location.hash = l.id.slice(0, 2), '<span class="left"><button class="btn quiet" id="tk">Talk again</button></span>'); $('#tk').onclick = () => talkTo(l);
    } catch { if (live()) primary('Back to the table', () => location.hash = l.id.slice(0, 2), '<div class="verdict"><b>The feedback didn’t come through.</b></div>'); }
  }
  turn();
}

/* ---------- Leftovers: phrases come back after 1, 3, 7, 16 and 35 days ---------- */
async function leftovers() {
  const me = ++run; let keys = due(), early = false; if (!keys.length) { keys = shuffle(Object.keys(S.cards)); early = true; }
  keys = keys.slice(0, 12); L = { id: 'a1', clips: [] }; frame('a1', 'Leftovers'); let i = 0, good = 0;
  if (!keys.length) { sheet().innerHTML = '<h2>Nothing left over yet</h2><p class="lead">Finish a lesson and its phrases will come back here the next day.</p>'; primary('Back to the table', () => location.hash = 'a1'); return; }
  const step = async () => {
    P.querySelector('.track i').style.width = i / keys.length * 100 + '%';
    if (i >= keys.length) { mark(); save(); sheet().innerHTML = `<div class="end">${plate('olla', 'a1', true)}<h2>All finished</h2><p class="lead">You remembered ${good} of ${keys.length}. The ones you missed come back first.</p></div>`; primary('Back to the table', () => location.hash = 'a1'); return; }
    const [id, n] = keys[i].split(':'); let l; try { l = await lesson(id); } catch { toast('A phrase didn’t load. Check your connection.'); return; }
    if (me !== run) return; const p = l?.ph[n]; if (!p) { delete S.cards[keys[i++]]; return step(); }
    const host = sheet(), s = { on: ok => { grade(keys[i], ok); good += ok; i++; save(); step(); } };
    host.innerHTML = `<h2>How do you say…</h2>${early && !i ? '<p class="lead">Nothing is due today, so this is extra practice.</p>' : ''}<p class="gap">${esc(p.en)}</p><p class="lead">From “${esc(l.title)}”</p><div id="w"></div>`;
    const play = () => clip(l, p.a, p.es);
    answerBox(host.querySelector('#w'), v => { const b = best(v, [p.es]); if (b.r >= .88) { host.querySelectorAll('textarea,.mic').forEach(e => e.disabled = true); clink(true); play(); primary('Continue', () => s.on(true), `<div class="verdict"><b>${yes()}</b><span>${esc(p.es)}</span></div>`, 'yes').focus({ preventScroll: true }); } else judge(v, [p.es], host, s, play, `Say: ${p.en}`); });
    const skip = h('<span class="left"><button class="chip">I don’t remember</button></span>'); act().firstElementChild.prepend(skip);
    skip.firstChild.onclick = () => { host.querySelector('#w').innerHTML = `<p class="gap" lang="${LANG}">${esc(p.es)}</p><p>${esc(p.note)}</p>`; play(); primary('Continue', () => s.on(false)); };
  };
  step();
}

/* ---------- Addresses, keys, start ---------- */
function route() {
  const k = location.hash.slice(1);
  if (/^[abc][12]-(\d\d|cp)$/.test(k)) { open(k); return; }
  if (k === 'leftovers') { leftovers(); return; }
  if (!P.hidden) close();
  const el = k && document.getElementById(k); if (el) el.scrollIntoView();
}
addEventListener('hashchange', route);
addEventListener('keydown', e => {
  if (P.hidden) return;
  if (e.key === 'Escape') { P.querySelector('.bar button')?.click(); return; }
  if (/^[1-3]$/.test(e.key) && !/TEXTAREA|INPUT/.test(e.target.tagName)) { const o = [...sheet().querySelectorAll('.opts .opt')][e.key - 1]; if (o && !o.disabled) o.click(); }
  if (e.key === 'Tab') { const f = [...P.querySelectorAll('button:not([disabled]),textarea')].filter(x => x.offsetParent); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { f[0].focus(); e.preventDefault(); } }
});
$('#top').style.cssText = clothCSS('hero'); $('#table').innerHTML = heroTable();
(async () => {
  try { outline = await getJSON(`data/${LANG}/outline.json`); } catch { $('#course').innerHTML = '<p class="loading">The course didn’t load. Check your connection and reload the page.</p>'; return; }
  home(); route();
})();
}
