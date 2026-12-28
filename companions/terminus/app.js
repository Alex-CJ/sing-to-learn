'use strict';
/* Terminus. The big board shows any form of a word; the lines below practise the endings in sentences. */
const PAGE = $('#app'), NAMES = { es: 'Spanish', ru: 'Russian' }, data = {}, dials = {};
const BOX = [1, 3, 7, 16, 35, 80], CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const blank = () => ({ lang: '', q: {} });
const merge = (a, b) => { const q = { ...a.q }; for (const [k, v] of Object.entries(b.q || {})) if (!q[k] || (v.at || 0) > (q[k].at || 0)) q[k] = v; return { lang: a.lang || b.lang, q }; };
const S = () => Kit.state, L = () => S().lang || 'es';
const get = async f => { const r = await fetch(`data/${f}.json`); if (!r.ok) throw Error(f); return r.json(); };
const load = async l => { [data[l], dials[l]] = [data[l] ?? await get(l), dials[l] ?? await get('dials-' + l)]; return data[l]; };
const later = n => { const d = new Date(); d.setDate(d.getDate() + n); return day(d); };
/* This typeface draws Cyrillic the Bulgarian way unless it's told the text is Russian. */
const mix = s => esc(s).replace(/[\u0400-\u04ff\u0301-]*[\u0400-\u04ff][\u0400-\u04ff\u0301-]*/g, '<span lang="ru">$&</span>');
const letters = s => [...s.matchAll(/.[\u0300-\u036f]?/gu)].map(m => m[0]);

/* ---------- Flaps ---------- */
const POOL = { es: 'ABCDEFGHIJLMNÑOPQRSTUVYZ', ru: 'АБВГДЕЖЗИКЛМНОПРСТУЧШЫЬЭЮЯ' };
function flaps(host, text, from = 99, width = 16) {
  const want = letters(text.toUpperCase()).slice(0, width);
  while (host.children.length < width) { const d = document.createElement('div'); d.className = 'fl'; d.innerHTML = '<span></span>'; host.append(d); }
  [...host.children].forEach((d, i) => {
    const ch = want[i] ?? '', sp = d.firstChild, set = () => { sp.textContent = ch === ' ' ? '' : ch; d.classList.toggle('end', i >= from && !!ch && ch !== ' '); };
    clearInterval(d.t); d.classList.remove('go'); if (CALM || (sp.textContent === ch && d.classList.contains('end') === (i >= from && !!ch))) return set();
    let n = 3 + (i * 7 + ch.length * 3) % 5 + (i >> 2);
    d.t = setInterval(() => { d.classList.remove('go'); void d.offsetWidth; if (!--n) { clearInterval(d.t); d.classList.add('go'); return set(); } d.classList.remove('end'); d.classList.add('go'); sp.textContent = POOL[L()][Math.random() * POOL[L()].length | 0]; }, 62);
  });
}
/* Where a form stops looking like the dictionary word: everything after that is its ending. */
const split = (w, f) => { const a = letters(bare(w)), b = letters(bare(f)); let i = 0; while (i < a.length && a[i] === b[i]) i++; return Math.min(i, Math.max(0, b.length - 1)); };

/* ---------- What the dials offer ---------- */
const T_ES = [['pres', 'Presente', 'now, usually'], ['pret', 'Pretérito', 'it happened'], ['imp', 'Imperfecto', 'it used to'], ['perf', 'Perfecto', 'it has'], ['fut', 'Futuro', 'it will'], ['cond', 'Condicional', 'it would'], ['subj', 'Subjuntivo', 'wishes, doubts']];
const T_RU = [['pres', 'Настоя́щее', 'now, usually'], ['past', 'Проше́дшее', 'before'], ['fut', 'Бу́дущее', 'later']];
const P_ES = [['yo', 'I'], ['tú', 'you'], ['ella', 'she, he, you formal'], ['nosotros', 'we'], ['ellos', 'they, you all']], P_RU = [['я', 'I'], ['ты', 'you'], ['он', 'he'], ['она́', 'she'], ['мы', 'we'], ['вы', 'you formal, you all'], ['они́', 'they']];
const CASES = [['Э́то', 'who or what', 'This is', 'These are'], ['Нет', 'of, none', 'There’s no', 'There are no'], ['К', 'to, towards', 'Towards the', 'Towards the'], ['Ви́жу', 'seeing, wanting', 'I see the', 'I see the'], ['С', 'with, by', 'With the', 'With the'], ['О', 'about, in, on', 'About the', 'About the']];
const D = { es: { kind: 'verbs', w: 'hablar', t: 'pret', p: 0 }, ru: { kind: 'nouns', w: 'город', t: 'pres', p: 0, c: 1, n: 'sing' } };
let cover = false, shown = true;
const word = () => { const d = D[L()], list = dials[L()][d.kind]; return list.find(x => bare(x.w) === d.w) || list[0]; };
const third = v => ({ be: 'is', have: 'has', do: 'does', go: 'goes' }[v.split(' ')[0]] || (/(s|sh|ch|x|o)$/.test(v.split(' ')[0]) ? v.split(' ')[0] + 'es' : /[^aeiou]y$/.test(v.split(' ')[0]) ? v.split(' ')[0].slice(0, -1) + 'ies' : v.split(' ')[0] + 's')) + v.slice(v.split(' ')[0].length);
function english(x, d) {
  const cap = s => s[0].toUpperCase() + s.slice(1);
  if (d.kind === 'nouns') { const [one, many] = x.en, i = d.c, n = d.n === 'plur', a = CASES[i][n ? 3 : 2]; return i === 0 && !n ? `${a} ${/^(tea|time|sea)$/.test(one) ? '' : /^[aeiou]/.test(one) ? 'an ' : 'a '}${one}`.replace('  ', ' ') : `${a} ${n ? many : one}`; }
  const s = L() === 'es' ? ['I', 'you', 'she', 'we', 'they'][d.p] : ['I', 'you', 'he', 'she', 'we', 'you', 'they'][d.p], sg = s === 'she' || s === 'he', [v, past, part] = x.en;
  const be = { I: 'am', you: 'are', we: 'are', they: 'are' }[s] || 'is', was = s === 'I' || sg ? 'was' : 'were', now = v.startsWith('be') ? be + v.slice(2) : sg ? third(v) : v, then = past.startsWith('was') ? was + past.slice(3) : past;
  if (L() === 'ru') return cap(d.t === 'pres' ? `${s} ${now}` : d.t === 'fut' ? `${s} will ${v}` : `${s} ${then}`);
  return { pres: cap(`${s} ${now}`), pret: cap(`${s} ${then}`), imp: cap(`${s} used to ${v}`), perf: cap(`${s} ${sg ? 'has' : 'have'} ${part}`), fut: cap(`${s} will ${v}`), cond: cap(`${s} would ${v}`), subj: `…that ${s} ${now}` }[d.t];
}
function turn() {
  const d = D[L()], x = word(), noun = d.kind === 'nouns'; if (!noun && !x.f[d.t]) d.t = 'fut';
  let form, lead, note = '';
  if (noun) { form = x.f[d.n][d.c]; lead = CASES[d.c][0]; if (d.c === 5 && d.n === 'sing' && /^[аеоуиэ]/i.test(bare(form)) || d.c === 5 && d.n === 'plur' && /^[аоуиэ]/i.test(bare(form))) lead = 'Об'; if (d.c === 4 && /^вре/.test(bare(form))) lead = 'Со'; if (d.c === 2 && /^дн/.test(bare(form))) lead = 'Ко'; }
  else { form = x.f[d.t][d.p]; lead = (L() === 'es' ? P_ES : P_RU)[d.p][0]; if (d.t === 'subj') lead = 'que ' + lead; if (L() === 'ru' && d.t === 'past' && d.p < 2) note = ` A woman says or hears ${x.f.past[3]}.`; }
  const comp = !noun && (d.t === 'perf' || L() === 'ru' && d.t === 'fut' && x.k === 't');
  flaps($('#r1'), lead); shown = !cover; if (cover) flaps($('#r2'), ''); else flaps($('#r2'), form, comp ? 0 : split(x.w, form));
  if (comp && !cover) { const sp = letters(form).indexOf(' '); setTimeout(() => $$('#r2 .fl').forEach((f, i) => { if (i > sp && L() === 'ru') f.classList.remove('end'); }), CALM ? 0 : 900); }
  $('#mean').innerHTML = mix(cover ? `${english(x, d)}. Say it, then flip it.` : `${english(x, d)}.${note}`); $('#show').hidden = !cover;
  $('#live').textContent = cover ? '' : `${bare(lead)} ${bare(form)}`;
}
function dialsHTML() {
  const d = D[L()], noun = d.kind === 'nouns', x = word(), list = dials[L()][d.kind], btn = (k, v, a, b, on) => `<button data-d="${k}" data-v="${v}" aria-pressed="${on}"><span lang="${L()}">${esc(a)}</span>${b ? `<small>${esc(b)}</small>` : ''}</button>`;
  const pick = `<div class="dial"><b>Word</b><div>${L() === 'ru' ? btn('kind', 'nouns', 'Nouns', '', noun) + btn('kind', 'verbs', 'Verbs', '', !noun) : ''}<select id="word" lang="${L()}" aria-label="Word">${list.map(w => `<option value="${esc(bare(w.w))}"${w === x ? ' selected' : ''}>${esc(bare(w.w))} – ${esc(w.en[0])}</option>`).join('')}</select>${btn('spin', 1, 'Surprise me', '', false)}</div></div>`;
  if (noun) return pick + `<div class="dial"><b>How many</b><div>${btn('n', 'sing', 'One', '', d.n === 'sing')}${btn('n', 'plur', 'Several', '', d.n === 'plur')}</div></div><div class="dial"><b>Case</b><div>${CASES.map((c, i) => btn('c', i, c[0] + '…', c[1], d.c === i)).join('')}</div></div>`;
  const T = L() === 'es' ? T_ES : T_RU.filter(t => x.f[t[0]]), P = L() === 'es' ? P_ES : P_RU;
  return pick + `<div class="dial"><b>Who</b><div>${P.map((p, i) => btn('p', i, p[0], p[1], d.p === i)).join('')}</div></div><div class="dial"><b>When</b><div>${T.map(t => btn('t', t[0], t[1], t[2], d.t === t[0])).join('')}</div></div>`;
}
function wire() {
  const d = D[L()], redo = sel => { $('#dials').innerHTML = dialsHTML(); wire(); turn(); $(sel)?.focus({ preventScroll: true }); };
  $('#word').onchange = e => { d.w = e.target.value; redo('#word'); };
  $$('#dials [data-d]').forEach(b => b.onclick = () => { const k = b.dataset.d, v = b.dataset.v, any = a => a[Math.random() * a.length | 0];
    if (k === 'spin') { d.w = bare(any(dials[L()][d.kind]).w); d.p = Math.random() * (L() === 'es' ? 5 : 7) | 0; d.c = Math.random() * 6 | 0; d.n = any(['sing', 'plur']); d.t = any(Object.keys(word().f)); if (d.kind === 'nouns') d.t = 'pres'; }
    else if (k === 'kind') { d.kind = v; d.w = v === 'nouns' ? 'город' : 'говорить'; d.t = 'pres'; } else d[k] = k === 'p' || k === 'c' ? +v : v;
    redo(`#dials [data-d="${k}"][data-v="${v}"]`); });
}

/* ---------- Station ---------- */
const arch = (x, w) => `<path fill="#ffc9ae" d="M${x} 640V${90 + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V640Z"/><path fill="#ffe0cb" d="M${x + 14} 640V${90 + w / 2}a${w / 2 - 14} ${w / 2 - 14} 0 0 1 ${w - 28} 0V640Z"/><path fill="#ffd0a8" d="M${x + 14} 640V430Q${x + w / 2} 390 ${x + w - 14} 430V640Z"/><path stroke="#e07f68" stroke-width="7" fill="none" d="M${x + w / 2} 92V640M${x + 14} ${90 + w / 2}H${x + w - 14}M${x + 14} 440H${x + w - 14}M${x + w / 2} ${90 + w / 2}L${x + w * .2} ${90 + w * .22}M${x + w / 2} ${90 + w / 2}L${x + w * .8} ${90 + w * .22}"/>`;
const HALL = `<svg viewBox="0 0 1400 620" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path fill="#e88770" d="M0 60H1400V760H0Z"/><path fill="#ffe0cb" d="M0 38H1400V60H0Z"/><path fill="#d9705c" d="M0 60H1400V68H0Z"/>${arch(-60, 300)}${arch(330, 300)}${arch(770, 300)}${arch(1160, 300)}<path fill="#d9705c" d="M260 60H310V760H260ZM1090 60H1140V760H1090ZM676 60H724V760H676Z"/><path fill="#b9503f" d="M292 60H310V760H292ZM1122 60H1140V760H1122ZM706 60H724V760H706Z"/><path fill="#ffe0cb" d="M244 56H326V80H244ZM1074 56H1156V80H1074ZM660 56H740V80H660Z"/></svg>`;
const CLOCK = `<svg class="clock" viewBox="0 0 120 120" role="img" aria-label="Station clock"><circle cx="60" cy="60" r="58" fill="#6e222d"/><circle cx="60" cy="60" r="50" fill="#fff4e2"/>${Array.from({ length: 12 }, (_, i) => `<path stroke="#2b1712" stroke-width="${i % 3 ? 3 : 6}" d="M60 16V${i % 3 ? 23 : 28}" transform="rotate(${i * 30} 60 60)"/>`).join('')}<path id="hh" stroke="#2b1712" stroke-width="7" stroke-linecap="round" d="M60 64V36"/><path id="mm" stroke="#2b1712" stroke-width="4.5" stroke-linecap="round" d="M60 66V22"/><circle cx="60" cy="60" r="6" fill="#8d2f3c"/></svg>`;
const tick = () => { const n = new Date(), m = n.getMinutes(); $('#hh')?.setAttribute('transform', `rotate(${(n.getHours() % 12) * 30 + m / 2} 60 60)`); $('#mm')?.setAttribute('transform', `rotate(${m * 6} 60 60)`); };
setInterval(tick, 5000);
const st = (l, i) => S().q[`${L()}:${l.id}.${i}`], due = () => data[L()].flatMap(l => l.q.map((q, i) => [l, i])).filter(([l, i]) => st(l, i)?.due <= day());
const opened = () => data[L()].filter(l => l.q.some((q, i) => st(l, i)));
async function home() {
  const ls = await load(L()), n = due().length, op = opened().length;
  PAGE.innerHTML = `<section class="hall">${HALL}<div class="in"><div class="top"><div><h1>Every ending, one flip away</h1><p>${L() === 'es' ? 'Pick a verb, a person and a time. The board does the rest.' : 'Pick a word and where it stands in the sentence. The board does the rest.'}</p></div>${CLOCK}</div>
<div class="bd"><div class="flaps" id="r1"></div><div class="flaps" id="r2"></div><div class="info"><span id="mean"></span><span style="display:flex;gap:8px;flex-wrap:wrap"><button id="show" hidden>Flip it</button><button id="cover" aria-pressed="${cover}">Let me guess first</button></span></div><span id="live" lang="${L()}" aria-live="polite" style="position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden"></span></div></div></section>
<section class="dials"><div class="in" id="dials">${dialsHTML()}</div></section>
<section class="lines" id="lines"><div class="in"><div class="head"><div><h2>Twelve lines to ride</h2><p>Eight sentences each, with the ending missing. The express mixes the lines you’ve opened, which feels harder and tends to stick better.</p></div><a class="btn" href="#express">${n ? `Take the express, ${n} waiting` : 'Take the express'}</a></div>
<div class="dep">${ls.map(l => { const s = l.q.map((q, i) => st(l, i)), k = s.filter(x => x?.b >= 1).length, w = s.filter(x => x && x.due <= day()).length; return `<a href="#${l.id}"><span class="lv">${l.lv}</span><span class="t" lang="${L()}">${esc(bare(l.t))}</span><span class="e">${esc(l.en)}</span><span class="lamp" aria-label="${k} of 8 learnt">${s.map(x => `<i class="${x ? x.b >= 1 && x.due > day() ? 'on' : 'mid' : ''}"></i>`).join('')}${w ? `<span>${w} due</span>` : ''}</span></a>`; }).join('')}</div></div></section>`;
  tick(); wire(); turn();
  $('#cover').onclick = e => { cover = !cover; e.currentTarget.setAttribute('aria-pressed', cover); turn(); };
  $('#show').onclick = () => { const c = cover; cover = false; turn(); cover = c; };
}

/* ---------- Rides ---------- */
async function ride(id) {
  const ls = await load(L()); let run;
  if (id === 'express') {
    const from = opened().length > 1 ? opened() : ls.slice(0, 3), d = shuffle(due()), rest = shuffle(from.flatMap(l => l.q.map((q, i) => [l, i]))).filter(([l, i]) => !d.some(x => x[0] === l && x[1] === i));
    run = shuffle([...d, ...rest].slice(0, 12)); return drive(run, 'express');
  }
  const l = ls.find(x => x.id === id); if (!l) { location.hash = ''; return; }
  PAGE.innerHTML = `<section class="ride"><div class="in"><a class="back" href="#">Back to the station</a><div class="ticket"><h1 lang="${L()}">${esc(bare(l.t))}</h1><p class="sub">${esc(l.en)}, ${l.lv}</p><p class="tip">${mix(l.tip)}</p><button class="btn" id="go">All aboard</button></div></div></section>`;
  $('#go').onclick = () => drive(shuffle(l.q.map((q, i) => [l, i])), id);
}
function drive(run, id) {
  const all = run.length, missed = new Set(); let left = [...run], first = 0;
  const step = () => {
    Clips.stop();
    if (!left.length) { const nx = data[L()][data[L()].findIndex(l => l.id === id) + 1]; PAGE.innerHTML = `<section class="ride"><div class="in"><div class="ticket" style="margin-top:24px"><h1>End of the line</h1><p class="tip" style="margin-top:14px">${first} of ${all} right first time. ${first === all ? 'They’ll come back in a few days, once they’ve had time to fade a little.' : 'The ones you missed will be waiting tomorrow.'}</p><div style="display:flex;flex-wrap:wrap;gap:12px"><a class="btn" href="#">Back to the station</a>${id !== 'express' && nx ? `<a class="btn light" style="background:var(--light)" href="#${nx.id}">Next line</a>` : ''}</div></div></div></section>`; scrollTo(0, 0); return; }
    const [l, i] = left[0], q = l.q[i], key = `${L()}:${l.id}.${i}`, want = q.o[0], typed = (S().q[key]?.b ?? 0) >= 2 && q.o.length > 2; let tries = 0;
    const cells = t => `<span class="gap">${letters(t).map(c => `<span class="fl${t.trim() ? ' end go' : ''}"><span>${esc(c.trim()) || '&nbsp;'}</span></span>`).join('')}</span>`;
    PAGE.innerHTML = `<section class="ride"><div class="in"><a class="back" href="#">Get off here</a><div class="track"><i style="width:${(all - new Set(left).size) / all * 100}%"></i></div><div class="bd"><p class="sent" lang="${L()}"><span>${esc(q.a)}${cells(' '.repeat(Math.max(3, ...q.o.map(o => o.length))))}${esc(q.z)}</span></p><p class="eng">${esc(q.en)}</p></div>
${typed ? `<div class="tiles">${shuffle(letters(want.toLowerCase())).map(c => `<button type="button">${esc(c)}</button>`).join('')}</div><form class="type"><input id="w" lang="${L()}" aria-label="The missing word" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="From memory: ${esc(bare(q.base))}"><button class="btn">Check</button></form>` : `<div class="opts" lang="${L()}">${shuffle(q.o).map(o => `<button data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`}<div id="out" role="status"></div></div></section>`;
    const file = `${L()}/${l.id}`; Clips.load(file);
    const end = () => {
      const ok = !tries; if (!missed.has(key)) { if (ok) first++; const b = ok ? Math.min((S().q[key]?.b ?? 0) + 1, BOX.length - 1) : 0; S().q[key] = { b, due: later(BOX[b]), at: Date.now() }; Kit.save(); }
      left.shift(); if (!ok) { missed.add(key); left.splice(Math.min(3, left.length), 0, [l, i]); }
      const line = q.full, g = letters(bare(q.a)).length, full = letters(line), w = full.slice(g, g + letters(bare(want)).length).join('');
      $('.sent').innerHTML = `<span>${esc(full.slice(0, g).join(''))}${cells(w)}${esc(full.slice(g + letters(bare(want)).length).join(''))}</span>`;
      $$('.opts button').forEach(b => { b.disabled = true; b.classList.toggle('ok', b.dataset.o === want); }); $('.tiles')?.remove(); $('.type')?.remove();
      $('#out').innerHTML = `<div class="say"><b>${ok ? ['Right on time.', 'That’s it.', 'Clear signal.'][i % 3] : `It’s “${mix(w)}”.`}</b><p>${mix(q.why)}</p><button class="play">Hear it again</button><button class="btn" id="n">Continue</button></div>`;
      const play = () => Clips.play(file, q.c); play(); $('.play').onclick = play; $('#n').onclick = step; $('#n').focus({ preventScroll: true }); $('#out').scrollIntoView({ block: 'nearest', behavior: CALM ? 'auto' : 'smooth' });
    };
    const near = () => `<div class="say"><b>Not that one. Have another look.</b><p>It comes from “${mix(bare(q.base))}”. ${mix(l.tip)}</p></div>`;
    $$('.opts button').forEach(b => b.onclick = () => { if (b.dataset.o === want) return end(); tries++; b.disabled = true; if (tries > 1 || q.o.length === 2) return end(); $('#out').innerHTML = near(); });
    if (typed) { const w = $('#w'), sync = () => { const h = letters(w.value.toLowerCase()); $$('.tiles button').forEach(b => { const j = h.indexOf(b.textContent); b.disabled = j >= 0; if (j >= 0) h.splice(j, 1); }); };
      w.oninput = sync; $$('.tiles button').forEach(b => b.onclick = () => { w.value += b.textContent; sync(); });
      $('.type').onsubmit = e => { e.preventDefault(); const v = w.value.trim().toLowerCase(); if (!v) return; if (v.replace(/ё/g, 'е') === want.toLowerCase().replace(/ё/g, 'е')) return end(); if (++tries > 1) return end(); $('#out').innerHTML = flat(v) === flat(want) ? '<div class="say"><b>Nearly. Check the accent.</b></div>' : near(); }; }
  };
  step(); scrollTo(0, 0);
}

let going = 0;
async function go() {
  const h = location.hash.slice(1), me = ++going; Clips.stop(); $$('.langs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === L())); scrollTo(0, 0);
  try { await load(L()); if (me !== going) return; await (h ? ride(h) : home()); } catch (e) { console.error(e); PAGE.innerHTML = '<p class="wait">The timetable didn’t load. Check your connection, then <a href="" style="color:inherit">try again</a>.</p>'; }
}
$$('.langs button').forEach(b => b.onclick = () => { if (b.dataset.lang === L()) return; S().lang = b.dataset.lang; Kit.save(); if (location.hash) location.hash = ''; else go(); });
addEventListener('hashchange', go);
Kit.open('terminus', blank(), merge, () => { if (!location.hash) go(); }).then(go);
