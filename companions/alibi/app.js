'use strict';
/* Alibi. A case is solved by pinning two statements that can't both be true, then naming the liar. The words stay blacked out until asked for. */
const NAMES = { es: 'Spanish', ru: 'Russian' }, PAGE = $('#app'), data = {};
const BOX = [1, 3, 7, 16, 35, 80]; // days until a word from a solved case comes back
const blank = () => ({ lang: '', cases: {}, gaps: {} });
/* Joining two devices: a solved case stays solved, everything else goes with whichever copy was touched last. */
const merge = (a, b) => {
  const out = { lang: a.lang || b.lang, cases: { ...a.cases }, gaps: { ...a.gaps } };
  for (const [k, v] of Object.entries(b.cases || {})) { const o = out.cases[k]; if (!o) { out.cases[k] = v; continue; } const n = (v.at || 0) > (o.at || 0) ? v : o; out.cases[k] = { ...n, done: o.done || v.done || null }; }
  for (const [k, v] of Object.entries(b.gaps || {})) if (!out.gaps[k] || (v.at || 0) > (out.gaps[k].at || 0)) out.gaps[k] = v;
  return out;
};
const S = () => Kit.state, L = () => S().lang || 'es';
const load = async l => data[l] ??= await fetch(`data/${l}.json`).then(r => { if (!r.ok) throw Error('data'); return r.json(); });
const own = c => S().cases[L() + ':' + c.id] ??= { asked: {}, text: {}, en: {}, note: {}, pins: [], tries: 0 };
const touch = me => { me.at = Date.now(); Kit.save(); };
const ico = { play: '<svg width="20" height="22" viewBox="0 0 20 22" aria-hidden="true"><path fill="currentColor" d="M2 1.5v19L19 11Z"/></svg>', stop: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="currentColor" d="M1 1h16v16H1Z"/></svg>' };
const wide = w => Math.max(16, bare(w).length * 10.5);
const today = () => day(), later = n => { const d = new Date(); d.setDate(d.getDate() + n); return day(d); };
const lineOf = (c, key) => { const [p, n] = key.split('.'); const who = c.who.find(x => x.id === p); return { who, line: who.lines[n] }; };
let view = '', person = {}, sample = null;

/* ---------- Start page ---------- */
const CAST = ['uncle', 'press', 'elder', 'supplier', 'finance'];
const due = () => Object.entries(S().gaps).filter(([k, v]) => k.startsWith(L() + ':') && v.due <= today()).map(([k]) => k);
async function home() {
  const cs = await load(L()), st = c => S().cases[L() + ':' + c.id], next = cs.find(c => !st(c)?.done), n = cs.filter(c => st(c)?.done).length, d = due().length;
  PAGE.innerHTML = `<section class="lineup"><div class="in"><div class="say"><h1>Alibi</h1><p>Four people tell you where they were. One of them is lying, and they’re doing it in ${NAMES[L()]}. Listen closely.</p>
${next ? `<a class="btn red" href="#${next.id}">${st(next)?.at ? 'Go back to' : 'Open'} “${esc(bare(next.t))}”</a>` : `<a class="btn red" href="#shelf">All ${cs.length} cases closed. Pick one to replay</a>`}</div>
<div class="row" aria-hidden="true">${CAST.map(k => `<div>${face(k, '', true)}</div>`).join('')}</div></div></section>
${d ? `<section class="cold"><div class="in"><div><h2>${d === 1 ? 'One word has gone cold' : `${d} words have gone cold`}</h2><p>They’re from cases you’ve solved. Hear each line again and fill in what was blacked out.</p></div><a class="btn pale" href="#words">Go through them</a></div></section>` : ''}
<section class="shelf" id="shelf"><div class="in"><h2>${n ? `${n} of ${cs.length} cases closed` : 'Eight cases, easiest first'}</h2><p>Every case is spoken in full. Later ones are longer, faster and better at hiding the lie. Start wherever suits you.</p><div class="books">${cs.map(c => { const o = st(c); return `<a class="book" href="#${c.id}"><span class="lv"><span>${c.lv}</span><span>${o?.done ? '' : o?.at ? 'In progress' : ''}</span></span>${scene(c.id)}<h3 lang="${L()}">${esc(bare(c.t))}</h3><small>${esc(c.en)}</small>${o?.done ? '<span class="stamp">Closed</span>' : ''}</a>`; }).join('')}</div></div></section>
<section class="how"><div class="in"><h2>How to crack one</h2><ol>
<li><div class="demo">${[52, 30, 78, 44].map(w => `<i style="height:20px;width:${w}px;background:var(--ink);border-radius:2px"></i>`).join('')}</div><b>Listen first</b>What people say is blacked out. Play it as often as you like, or slowly. Reveal a line only when you’re stuck.</li>
<li><div class="demo"><span class="mini" lang="${L()}">${L() === 'es' ? '¿Dónde estuvo usted?' : 'Где вы бы́ли?'}</span></div><b>Ask questions</b>Each suspect will answer two more. The best clues are usually in there.</li>
<li><div class="demo"><svg width="150" height="44" viewBox="0 0 150 44"><path fill="none" stroke="#d7263d" stroke-width="3" d="M14 14Q75 52 136 14"/><circle cx="14" cy="14" r="9" fill="#d7263d"/><circle cx="136" cy="14" r="9" fill="#d7263d"/></svg></div><b>Pin the contradiction</b>Find two statements that can’t both be true. Then decide which of the two people is lying.</li></ol></div></section>`;
}

/* ---------- A case ---------- */
async function openCase(id) {
  const c = (await load(L())).find(x => x.id === id); if (!c) { location.hash = ''; return; }
  const me = own(c); person[c.id] ??= c.who[0].id; Clips.load(`${L()}/${c.id}`);
  if (me.done && !me.again) return solved(c);
  PAGE.innerHTML = `<section class="brief"><div class="in"><div><a class="back" href="#">All cases</a><h1 lang="${L()}">${esc(bare(c.t))}</h1><p class="en">${esc(c.en)}</p><p>${esc(c.where)}, level ${c.lv}</p><p class="crime">${esc(c.crime)}</p><p class="ask">${esc(c.ask)}</p></div>${scene(c.id)}</div></section>
<section class="room"><div class="in"><div class="sus" id="sus" role="group" aria-label="Suspects"></div><div class="desk"><div class="talk" id="talk"></div><div class="notes" id="notes"></div></div></div></section>
<section class="board" id="board"></section>`;
  suspects(c); talk(c); notes(c); board(c);
}
const BG = ['#ffc914', '#7fae98', '#e8863a', '#8fb0d6'];
function suspects(c) {
  const me = own(c);
  $('#sus').innerHTML = c.who.map((p, i) => { const n = [2, 4].filter(q => me.asked[`${p.id}.${q}`]).length; return `<button data-p="${p.id}" aria-pressed="${person[c.id] === p.id}">${face(p.face, BG[i])}<span lang="${L()}">${esc(p.name)}<small lang="en">${esc(p.ren)}</small></span><span class="n">${n < 2 ? `${2 - n} question${n ? '' : 's'} left` : 'All asked'}</span></button>`; }).join('');
  $$('#sus button').forEach(b => b.onclick = () => { Clips.stop(); person[c.id] = b.dataset.p; $$('#sus button').forEach(x => x.setAttribute('aria-pressed', x === b)); talk(c); if (innerWidth < 821) $('#talk').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
}
function tape(c, key) {
  const me = own(c), { line } = lineOf(c, key), seen = me.text[key], pin = me.pins.includes(key);
  return `<div class="tape${pin ? ' pin' : ''}" data-k="${key}"><button class="play" data-a="play" aria-label="Play">${ico.play}</button><div class="words" lang="${L()}">${seen ? esc(line.t.replace(/[\[\]]/g, '')) : `<button class="bars" data-a="play" aria-label="Hidden line. Play it">${bare(line.t).split(/\s+/).map(w => `<i style="width:${wide(w)}px"></i>`).join('')}</button>`}${me.en[key] ? `<div class="trans" lang="en">${esc(line.en)}</div>` : ''}</div>
<div class="acts"><button data-a="slow">Slowly</button>${seen ? me.en[key] ? '' : '<button data-a="en">In English</button>' : '<button data-a="text">Show the words</button>'}<button data-a="pin" aria-pressed="${pin}">${pin ? 'Pinned' : 'Pin as evidence'}</button></div></div>`;
}
function talk(c, then) {
  const me = own(c), p = c.who.find(x => x.id === person[c.id]), k = n => `${p.id}.${n}`, en = me.qen;
  $('#talk').innerHTML = `<h2 lang="${L()}">${esc(bare(p.name))}</h2><p class="role"><span lang="${L()}">${esc(p.role)}</span> (${esc(p.ren)})</p>${[0, 1].map(n => tape(c, k(n))).join('')}
${[2, 4].filter(n => me.asked[k(n)]).map(n => `<div class="you" lang="${L()}">${esc(p.lines[n].t)}<small lang="en">${esc(p.lines[n].en)}</small></div>${tape(c, k(n + 1))}`).join('')}
${[2, 4].some(n => !me.asked[k(n)]) ? `<div class="qs"><h3>Ask ${esc(bare(p.name))}</h3>${[2, 4].filter(n => !me.asked[k(n)]).map(n => `<button data-q="${n}" lang="${L()}">${esc(p.lines[n].t)}${en ? `<small lang="en">${esc(p.lines[n].en)}</small>` : ''}</button>`).join('')}<div><button class="mini" id="qen" style="background:none;font-size:15px;min-height:40px;border-width:2px;border-radius:99px;padding:5px 14px">${en ? 'Hide the English' : 'What do these mean?'}</button></div></div>` : ''}`;
  $$('#talk [data-q]').forEach(b => b.onclick = () => { me.asked[k(b.dataset.q)] = 1; touch(me); talk(c, k(+b.dataset.q + 1)); suspects(c); });
  if ($('#qen')) $('#qen').onclick = () => { me.qen = !me.qen; touch(me); talk(c); };
  $$('#talk .tape').forEach(t => t.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a, key = t.dataset.k; if (!a) return;
    if (a === 'play' || a === 'slow') return say(c, key, t, a === 'slow' ? .72 : 1);
    if (a === 'pin') { me.pins = me.pins.includes(key) ? me.pins.filter(x => x !== key) : [...me.pins, key].slice(-2); me.who = null; board(c); }
    if (a === 'text') me.text[key] = 1; if (a === 'en') me.en[key] = 1;
    touch(me); const on = $$('.tape'); on.forEach(x => { if (x.dataset.k === key || a === 'pin') { const d = document.createElement('div'); d.innerHTML = tape(c, x.dataset.k); const f = d.firstElementChild; f.onclick = x.onclick; x.replaceWith(f); if (x.dataset.k === key) $(a === 'pin' ? '[data-a=pin]' : '[data-a=slow]', f).focus({ preventScroll: true }); } }); });
  if (then) { const t = $(`#talk [data-k="${then}"]`); say(c, then, t, 1); t.scrollIntoView({ block: 'nearest' }); }
}
async function say(c, key, t, rate) {
  const b = $('.play', t); if (b.classList.contains('on')) return Clips.stop();
  const { who, line } = lineOf(c, key), mug = $(`#sus [data-p="${who.id}"]`);
  const run = Clips.play(`${L()}/${c.id}`, line.a, rate); // stops whatever was playing, which also clears its marks
  await null; b.classList.add('on'); b.innerHTML = ico.stop; $('.bars', t)?.classList.add('on'); mug?.classList.add('talking');
  const ok = await run, live = $(`#talk [data-k="${key}"]`) || t;
  for (const x of [t, live]) { $('.play', x).classList.remove('on'); $('.play', x).innerHTML = ico.play; $('.bars', x)?.classList.remove('on'); }
  mug?.classList.remove('talking');
  if (!ok && !Clips.files[`${L()}/${c.id}`] && !own(c).text[key]) { own(c).text[key] = 1; talk(c); $('#talk').insertAdjacentHTML('afterbegin', '<p class="role" role="status">The recording didn’t load, so here are the words instead.</p>'); }
}
function notes(c) {
  const me = own(c), en = me.nen;
  $('#notes').innerHTML = `<h2>Notebook</h2><p class="role" style="margin:4px 0 0">Write down what each of them claims, even if you don’t believe it.</p>${c.cols.map((col, i) => `<h3 lang="${L()}">${esc(col.q)}<small lang="en">${esc(col.en)}</small></h3>${c.who.map(p => `<label><span lang="${L()}">${esc(bare(p.name))}</span><select id="n-${p.id}-${i}" data-p="${p.id}" data-i="${i}" lang="${L()}"><option value="">?</option>${col.opts.map((o, n) => `<option value="${n}"${me.note[p.id + i] === n ? ' selected' : ''}>${esc(bare(o[0]))}${en ? ` (${esc(o[1])})` : ''}</option>`).join('')}</select></label>`).join('')}`).join('')}<div class="foot"><button class="btn" id="check" style="min-height:44px;padding:8px 18px">Check my notes</button><button class="mini" id="nen">${en ? 'Hide the English' : 'Add English'}</button><output id="count" role="status"></output></div>`;
  $$('#notes select').forEach(s => s.onchange = () => { me.note[s.dataset.p + s.dataset.i] = s.value === '' ? undefined : +s.value; if (s.value === '') delete me.note[s.dataset.p + s.dataset.i]; touch(me); $('#count').textContent = ''; });
  $('#nen').onclick = () => { me.nen = !me.nen; touch(me); notes(c); $('#nen').focus(); };
  $('#check').onclick = () => { const all = c.who.length * c.cols.length, done = Object.keys(me.note).length, ok = c.who.reduce((s, p) => s + p.ans.filter((a, i) => me.note[p.id + i] === a).length, 0);
    $('#count').textContent = !done ? 'Nothing written down yet.' : ok === all ? 'All right. Now, which of them can’t be true?' : `${ok} right out of ${done}${done < all ? `, ${all - done} still empty` : ''}.`; };
}
function board(c, msg = '') {
  const me = own(c), pins = me.pins.map(k => ({ k, ...lineOf(c, k) })), B = $('#board');
  const slot = p => p ? `<div class="slot"><b lang="${L()}">${esc(bare(p.who.name))}</b><span lang="${L()}">${me.text[p.k] ? esc(p.line.t.replace(/[\[\]]/g, '')) : `<span class="bars" style="cursor:default">${bare(p.line.t).split(/\s+/).map(w => `<i style="width:${wide(w) * .8}px;height:15px"></i>`).join('')}</span>`}</span><button data-un="${p.k}" aria-label="Unpin">×</button></div>` : '<div class="slot empty">Pin a line from the interviews</div>';
  B.innerHTML = `<div class="in"><h2>${me.who ? 'So who’s lying?' : 'Which two can’t both be true?'}</h2><p>${me.who ? 'You’ve found the contradiction. One of these two is telling the truth.' : 'Pin two statements from different people.'}</p><div class="slots">${slot(pins[0])}${slot(pins[1])}${pins.length === 2 ? '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M22 9Q50 52 78 9" fill="none" stroke="#17130f" stroke-width="4" vector-effect="non-scaling-stroke"/></svg>' : ''}</div><p class="msg" role="status">${esc(msg)}</p>
${me.who ? `<div class="pair">${pins.map(p => `<button data-l="${p.who.id}">${face(p.who.face)}<span lang="${L()}">${esc(bare(p.who.name))}</span></button>`).join('')}</div>` : `<button class="btn pale" id="try"${pins.length < 2 ? ' disabled' : ''}>These can’t both be true</button>`}</div>`;
  $$('[data-un]', B).forEach(b => b.onclick = () => { me.pins = me.pins.filter(x => x !== b.dataset.un); me.who = null; touch(me); board(c); talk(c); });
  if ($('#try')) $('#try').onclick = () => {
    const ids = pins.map(p => p.line.id), hit = pr => pr.every(x => ids.includes(x));
    if (c.proof.some(hit)) { me.who = 1; touch(me); return board(c, ''); }
    me.tries++; touch(me); const near = c.near.find(([pr]) => hit(pr));
    board(c, pins[0].who === pins[1].who ? 'Those are from the same person. Look for somebody else who makes this story impossible.' : near ? near[1] : ['Those two can both be true. Keep listening.', 'No contradiction there. Have you asked everyone everything?', 'Both of those could have happened. Look for a time, a place or a detail that doesn’t fit.'][me.tries % 3]);
  };
  $$('[data-l]', B).forEach(b => b.onclick = () => {
    if (b.dataset.l !== c.culprit) { me.tries++; touch(me); return board(c, `${bare(c.who.find(p => p.id === b.dataset.l).name)} has no reason to make that up. Look at the other one.`); }
    const first = !me.done, read = Object.keys(me.text).length; me.done = me.done && me.done.read <= read ? me.done : { read, tries: me.tries, day: today() }; me.again = false; me.who = null; me.pins = [];
    if (first) c.who.forEach(p => p.lines.forEach((l, n) => { if (l.t.includes('[')) S().gaps[`${L()}:${c.id}:${p.id}.${n}`] ??= { b: 0, due: later(1), at: Date.now() }; }));
    touch(me); solved(c, true);
  });
}
const heard = c => c.who.length * 4;
function solved(c, now) {
  const me = own(c), p = c.who.find(x => x.id === c.culprit), r = me.done.read, cs = data[L()], nx = cs.slice(cs.indexOf(c) + 1).find(x => !S().cases[L() + ':' + x.id]?.done);
  PAGE.innerHTML = `<section class="done"><div class="in"><div class="mug" id="mug">${face(p.face, '#d7263d')}<b lang="${L()}">${esc(bare(p.name))}</b></div><div><a class="back" href="#">All cases</a><h1 tabindex="-1">Case closed</h1><div class="tape" id="conf"><button class="play" aria-label="Play the confession">${ico.play}</button><div class="words" lang="${L()}">${esc(c.end.t)}<div class="trans" lang="en">${esc(c.end.en)}</div></div></div><p class="why">${esc(c.why)}</p><p class="rate">${r === 0 ? 'You solved it entirely by ear.' : `You read ${r} of the ${heard(c)} lines. ${r <= 4 ? 'The rest you caught by ear.' : 'Replay it another day and try to need fewer.'}`}</p><div class="go"><a class="btn red" href="#words-${c.id}">Practise its key words</a>${nx ? `<a class="btn" href="#${nx.id}">Next case</a>` : ''}<button class="btn pale" id="again">Replay</button></div></div></div></section><section class="chat" id="chat" hidden></section>`;
  const conf = async () => { const b = $('#conf .play'); if (b.classList.contains('on')) return Clips.stop(); const run = Clips.play(`${L()}/${c.id}`, c.end.a); await null; b.classList.add('on'); b.innerHTML = ico.stop; $('#mug')?.classList.add('talking'); await run; b.classList.remove('on'); b.innerHTML = ico.play; $('#mug')?.classList.remove('talking'); };
  $('#conf .play').onclick = conf; $('#again').onclick = () => { Object.assign(me, { again: true, asked: {}, text: {}, en: {}, note: {}, pins: [], tries: 0, who: null }); touch(me); openCase(c.id); scrollTo(0, 0); };
  if (now) { scrollTo(0, 0); $('h1').focus({ preventScroll: true }); conf(); }
  chat(c, p);
}

/* ---------- Ask the liar anything, with Claude playing them ---------- */
async function chat(c, p) {
  sample ??= await use('sample'); const host = $('#chat'); if (!sample || !host) return;
  const log = [], X = NAMES[L()], story = c.who.map(w => `${bare(w.name)} (${w.ren}): ${w.lines.filter(l => l.k !== '?').map(l => bare(l.t)).join(' ')}`).join('\n');
  host.hidden = false; host.innerHTML = `<div class="in"><h2>Now ask your own questions</h2><p>${esc(bare(p.name))} is still in the interview room. Ask anything, in ${X}. Claude plays the part and points out mistakes worth fixing.</p><div class="log" id="log" aria-live="polite"></div><form id="ask"><input id="q" aria-label="Your question" autocomplete="off" lang="${L()}" placeholder="${L() === 'es' ? '¿Por qué lo hizo?' : 'Почему вы это сделали?'}"><button class="btn red">Ask</button></form></div>`;
  $('#ask').onsubmit = async e => {
    e.preventDefault(); const q = $('#q').value.trim(), btn = $('#ask button'); if (!q || btn.disabled) return; btn.disabled = true; $('#q').value = '';
    const add = (cls, t) => { const x = document.createElement('p'); x.className = cls; x.textContent = t; $('#log')?.append(x); return x; };
    add('me', q); const out = add('', '…');
    try {
      const r = await sample.json(`You are playing ${bare(p.name)} (${p.ren}) in a light detective story used to practise ${X}. Setting: ${c.where}. Crime: ${c.crime}\nWhat everyone said:\n${story}\nThe truth: ${c.why} You confessed: "${bare(c.end.t)}"\n\nThe learner is the detective, level ${c.lv}. Stay in character: a little ashamed, a little funny, never cruel. Answer in ${X} that a ${c.lv} learner can follow, one to three short sentences, sometimes ending with a question back.\n\nConversation so far:\n${log.map(x => `${x[0]}: ${x[1]}`).join('\n') || '(nothing yet)'}\nDetective: ${q}\n\nReturn JSON {"reply": "...", "tip": "..."}. "tip" is one short English sentence giving the corrected version of the detective's last message if it had a real mistake, otherwise an empty string.`, { cache: false });
      out.textContent = String(r?.reply || '…'); if (r?.tip) add('tip', String(r.tip)); log.push(['Detective', q], [bare(p.name), String(r?.reply || '')]); if (log.length > 16) log.splice(0, 2);
    } catch (err) { out.remove(); add('tip', err?.code === 'rate_limited' ? 'Too many questions at once. Wait a minute and ask again.' : 'No answer came back. Try asking again.'); $('#q').value = q; }
    btn.disabled = false; $('#q')?.focus({ preventScroll: true });
  };
}

/* ---------- Words that come back ---------- */
async function words(id) {
  const cs = await load(L()), keys = id ? cs.filter(c => c.id === id).flatMap(c => c.who.flatMap(p => p.lines.map((l, n) => l.t.includes('[') ? `${L()}:${c.id}:${p.id}.${n}` : 0).filter(Boolean))) : shuffle(due()).slice(0, 12);
  let left = keys.filter(k => cs.some(c => c.id === k.split(':')[1])); const all = left.length, missed = new Set(); let right = 0;
  const step = () => {
    Clips.stop();
    if (!left.length) { PAGE.innerHTML = `<section class="gap"><div class="in"><h1 style="font-size:clamp(34px,6vw,58px);margin:30px 0 14px">${all ? `${right} of ${all} first time` : 'Nothing has gone cold'}</h1><p style="margin-bottom:22px">${all ? 'The ones you missed come back tomorrow. The rest stay away longer each time.' : 'Words from the cases you solve turn up here a day later, then after longer and longer gaps.'}</p><a class="btn" href="#">Back to the cases</a></div></section>`; return; }
    const k = left[0], [, cid, key] = k.split(':'), c = cs.find(x => x.id === cid), { who, line } = lineOf(c, key), m = line.t.match(/^(.*)\[(.+)\](.*)$/), want = m[2], letters = shuffle([...bare(want).toLowerCase()]);
    PAGE.innerHTML = `<section class="gap"><div class="in"><a class="back" href="#${id || ''}">Stop here</a><div class="bar2"><i style="width:${(all - new Set(left).size) / all * 100}%"></i></div><div class="card"><div style="display:flex;gap:14px;align-items:center"><button class="play" id="p" aria-label="Play the line">${ico.play}</button><div><b lang="${L()}">${esc(bare(who.name))}</b><br><span lang="${L()}">${esc(bare(c.t))}</span></div></div><p class="line" lang="${L()}">${esc(m[1])}<i style="width:${wide(want) * 1.2}px"></i>${esc(m[3])}</p><p class="trans">${esc(line.en)}</p><div class="tiles" id="tiles">${letters.map(x => `<button type="button" lang="${L()}">${esc(x)}</button>`).join('')}</div><form id="f"><input id="w" lang="${L()}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="The missing word" placeholder="Type or tap the letters"><button class="btn red">Check</button></form><div class="verdict" id="v" role="status"></div></div></div></section>`;
    const play = async () => { const b = $('#p'); if (b.classList.contains('on')) return Clips.stop(); const run = Clips.play(`${L()}/${cid}`, line.a); await null; b.classList.add('on'); b.innerHTML = ico.stop; await run; b.classList.remove('on'); b.innerHTML = ico.play; };
    $('#p').onclick = play; play();
    const w = $('#w'), sync = () => { const have = [...w.value.toLowerCase()]; $$('#tiles button').forEach(b => { const i = have.indexOf(b.textContent); b.disabled = i >= 0; if (i >= 0) have.splice(i, 1); }); };
    w.oninput = sync; $$('#tiles button').forEach(b => b.onclick = () => { w.value += b.textContent; sync(); });
    $('#f').onsubmit = e => {
      e.preventDefault(); if (!w.value.trim()) return; const ok = flat(w.value) === flat(want), g = S().gaps[k];
      if (!missed.has(k)) { if (ok) right++; const b = ok ? Math.min((g?.b ?? -1) + 1, BOX.length - 1) : 0; S().gaps[k] = { b, due: later(BOX[b]), at: Date.now() }; Kit.save(); }
      if (!ok) { missed.add(k); left.push(k); } left.shift();
      $('.line').innerHTML = `${esc(m[1])}<mark>${esc(want)}</mark>${esc(m[3])}`; $('#tiles').remove();
      $('#f').outerHTML = ''; $('#v').innerHTML = `<p style="margin-bottom:14px">${ok ? 'That’s it.' : `You wrote “${esc(w.value)}”. This one comes round again.`}</p><button class="btn" id="n">Continue</button>`; $('#n').onclick = step; $('#n').focus({ preventScroll: true }); if (!ok) play();
    };
  };
  step();
}

/* ---------- Moving around ---------- */
let going = 0;
async function go() {
  const h = location.hash.slice(1); if (h === 'shelf') { if (view !== '') { view = ''; await home(); } $('#shelf')?.scrollIntoView(); return; }
  const me = ++going; Clips.stop(); view = h; $$('.langs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === L())); scrollTo(0, 0);
  try { await load(L()); if (me !== going) return; await (h.startsWith('words') ? words(h.slice(6)) : h ? openCase(h) : home()); }
  catch { PAGE.innerHTML = '<p class="wait">The case files didn’t load. Check your connection, then <a href="" style="color:inherit">try again</a>.</p>'; }
}
$$('.langs button').forEach(b => b.onclick = () => { if (b.dataset.lang === L()) return; S().lang = b.dataset.lang; Kit.save(); person = {}; go(); });
addEventListener('hashchange', go);
Kit.open('alibi', blank(), merge, () => { if (!location.hash) go(); }).then(go);
