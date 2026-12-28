'use strict';
/* Moving In. Four ways through each room: look around, follow the instructions, follow mixed ones, and say where things are. */
const PAGE = $('#app'), data = {}, NAMES = { es: 'Spanish', ru: 'Russian' };
const MODES = [['look', 'Look around'], ['move', 'Move in'], ['more', 'Anything goes'], ['say', 'You say it']];
const blank = () => ({ lang: '', done: {}, miss: {} });
const merge = (a, b) => { const o = { lang: a.lang || b.lang, done: { ...a.done }, miss: { ...a.miss } }; for (const [k, v] of Object.entries(b.done || {})) if (!o.done[k] || v.best > o.done[k].best) o.done[k] = v; for (const [k, v] of Object.entries(b.miss || {})) if (!o.miss[k] || v.at > o.miss[k].at) o.miss[k] = v; return o; };
const S = () => Kit.state, L = () => S().lang || 'es', CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const load = async l => data[l] ??= await fetch(`data/${l}.json`).then(r => { if (!r.ok) throw Error('data'); return r.json(); });
const ICO = { play: '<svg width="20" height="22" viewBox="0 0 20 22" aria-hidden="true"><path fill="currentColor" d="M3 1.5v19L19 11Z"/></svg>', stop: '<svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true"><path fill="currentColor" d="M1 1h16v16H1Z"/></svg>' };
const at = (r, m) => S().done[`${L()}:${r}:${m}`];
const cap = s => s[0].toUpperCase() + s.slice(1);

/* Draw a room with things in it. placed is {thing: place}. */
function draw(id, placed = {}, opt = {}) {
  const R = ROOMS[id], put = behind => Object.entries(placed).filter(([, z]) => !!R.spot[z][3] === behind).map(([i, z]) => { const [x, y, s] = R.spot[z]; return `<g transform="translate(${x} ${y}) scale(${s})"><g class="it${opt.fresh === i ? ' new' : ''}" data-i="${i}">${THINGS[i]()}</g></g>`; }).join('');
  return `<svg viewBox="0 0 1000 600" ${opt.zones ? '' : 'aria-hidden="true"'}>${R.back()}${put(true)}${R.front?.() || ''}${put(false)}${opt.zones ? opt.zones.map(z => { const [x, y, s] = R.spot[z.id]; return `<g class="zone" data-z="${z.id}" tabindex="0" role="button" lang="${L()}" aria-label="${esc(bare(z.at))}"><circle cx="${x}" cy="${y - 36 * s}" r="46"/></g>`; }).join('') : ''}</svg>`;
}
const settled = r => Object.fromEntries(r.tasks.map(t => [t.i, t.z]));

async function home() {
  const rs = await load(L()), nx = rs.find(r => !at(r.id, 'move')) || rs.find(r => !at(r.id, 'say'));
  PAGE.innerHTML = `<section class="front"><div class="moon"></div><div class="in"><div class="say"><h1>Put the cat on the chair</h1><p>You’ve got the keys to a new place, and someone is telling you where everything goes. In ${NAMES[L()]}. Listen, then put it there.</p>${nx ? `<div><a class="btn" href="#${nx.id}">${at(nx.id, 'move') ? 'Go back to' : 'Start with'} the ${esc(nx.en.toLowerCase().replace('the ', ''))}</a></div>` : ''}</div>
<div class="house"><svg class="roof" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true"><path fill="#c23658" d="M770 0H850V70H770Z"/><path fill="#ff5d7d" d="M150 24H850L1000 120H0Z"/><path fill="#e0405f" d="M850 24L1000 120H760L690 24Z"/><path stroke="#c23658" stroke-width="3" fill="none" d="M112 48H888M75 72H925M38 96H962"/></svg><div class="rooms">${rs.map(r => `<a href="#${r.id}">${draw(r.id, at(r.id, 'move') ? settled(r) : {})}<span class="cap"><span><b lang="${L()}">${esc(bare(r.t))}</b><small>${esc(r.en)}, ${r.lv}</small></span><span class="keys" aria-label="${MODES.slice(1).filter(m => at(r.id, m[0])).length} of 3 done">${MODES.slice(1).map(m => `<i class="${at(r.id, m[0]) ? 'on' : ''}"></i>`).join('')}</span></span></a>`).join('')}</div></div></div></section>`;
}

let stage = null;
async function room(id, mode) {
  const r = (await load(L())).find(x => x.id === id); if (!r) { location.hash = ''; return; }
  mode ??= at(id, 'move') ? at(id, 'more') ? 'say' : 'more' : 'look'; Clips.stop(); Clips.load(`${L()}/${id}`);
  PAGE.innerHTML = `<section class="room"><div class="in"><a class="back" href="#">Back to the house</a><div class="hd"><h1 lang="${L()}">${esc(bare(r.t))}</h1><div class="modes" role="group" aria-label="What to do">${MODES.map(m => `<button data-m="${m[0]}" aria-pressed="${m[0] === mode}">${m[1]}</button>`).join('')}</div></div><div class="game"><div class="stage" id="stage"></div><div id="under"></div></div></div></section>`;
  $$('[data-m]').forEach(b => b.onclick = () => room(id, b.dataset.m)); ({ look, move: r => follow(r, 'move', r.tasks), more: mixed, say })[mode](r);
}
const talk = async (r, a, b, rate = 1) => { if (b?.classList.contains('on')) return Clips.stop(); const run = Clips.play(`${L()}/${r.id}`, a, rate); await null; if (b) { b.classList.add('on'); b.innerHTML = ICO.stop; } const ok = await run; if (b) { b.classList.remove('on'); b.innerHTML = ICO.play; } return ok; };

/* ---------- Look around ---------- */
function look(r) {
  const seen = new Set(), n = r.items.length + r.zones.length; $('#stage').className = 'stage looking'; $('#stage').innerHTML = draw(r.id, settled(r), { zones: r.zones });
  $('#under').innerHTML = `<div class="voice"><button class="play" aria-label="Play again">${ICO.play}</button><div class="txt" id="t">${esc(r.intro)}<small>Tap a thing for its name. Tap the dashed ring above it for where it is.</small></div><div class="acts"><button id="next">I’m ready to move in</button></div><p class="msg" id="n" role="status">0 of ${n} heard</p></div>`;
  let last = null;
  const hit = o => { last = o; seen.add(o); $('#t').innerHTML = `<span lang="${L()}">${esc(o.t || o.at)}</span><small>${esc(o.en)}</small>`; $('#n').textContent = seen.size === n ? 'You’ve heard everything in here.' : `${seen.size} of ${n} heard`; talk(r, o.a); };
  $('#stage').onclick = e => { const i = e.target.closest('.it'), z = e.target.closest('.zone'); if (z) { const c = $('circle', z).getBoundingClientRect(), under = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('.it')).find(Boolean); if (under && Math.hypot(e.clientX - c.x - c.width / 2, e.clientY - c.y - c.height / 2) < c.width * .34) return hit(r.items.find(x => x.id === under.dataset.i)); return hit(r.zones.find(x => x.id === z.dataset.z)); } if (i) hit(r.items.find(x => x.id === i.dataset.i)); };
  $('#stage').onkeydown = e => { const z = e.target.closest('.zone'); if (z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hit(r.zones.find(x => x.id === z.dataset.z)); } };
  $('.play').onclick = e => last && talk(r, last.a, e.currentTarget); $('#next').onclick = () => room(r.id, 'move');
}

/* ---------- Follow instructions ---------- */
function mixed(r) {
  const bad = t => S().miss[`${L()}:${r.id}:${t.i}|${t.z}`]?.n > 0, pool = shuffle(r.more).sort((a, b) => bad(b) - bad(a)), I = new Set(), Z = new Set(), run = [];
  for (const t of pool) if (!I.has(t.i) && !Z.has(t.z)) { I.add(t.i); Z.add(t.z); run.push(t); }
  follow(r, 'more', shuffle(run));
}
function follow(r, mode, tasks) {
  let n = 0, placed = {}, held = null, right = 0, slips = 0, read = false, eng = false; const marks = [], box = $('#stage');
  const paint = fresh => { box.className = 'stage' + (held ? ' armed' : ''); box.innerHTML = draw(r.id, placed, { zones: r.zones, fresh }); };
  const hold = i => { held = i; box.classList.toggle('armed', !!i); $$('.tray button').forEach(b => b.setAttribute('aria-pressed', b.dataset.i === i)); };
  const words = t => read ? `<span lang="${L()}">${esc(t.t)}</span>${eng ? `<small>${esc(t.en)}</small>` : ''}` : `<span class="dots" role="img" aria-label="Words hidden">${bare(t.t).split(' ').map(w => `<i style="width:${Math.max(12, w.length * 10)}px"></i>`).join('')}</span>`;
  const bubble = (msg = '') => { const t = tasks[n]; $('.voice').innerHTML = `<button class="play" aria-label="Play">${ICO.play}</button><div class="txt">${words(t)}</div><div class="acts"><button data-a="slow">Slowly</button>${read ? eng ? '' : '<button data-a="en">In English</button>' : '<button data-a="read">Show the words</button>'}</div>${msg ? `<p class="msg" role="status">${msg}</p>` : ''}`;
    $('.voice .play').onclick = e => talk(r, t.a, e.currentTarget); $$('.voice [data-a]').forEach(b => b.onclick = () => { if (b.dataset.a === 'slow') return talk(r, t.a, $('.voice .play'), .72); if (b.dataset.a === 'read') read = true; else eng = true; bubble(msg); }); };
  const pips = () => tasks.map((_, i) => `<i class="${marks[i] || ''}"></i>`).join('');
  const next = async () => { slips = 0; read = eng = false; bubble(); const t = tasks[n], ok = await talk(r, t.a, $('.voice .play')); if (!ok && !Clips.files[`${L()}/${r.id}`] && t === tasks[n] && !read && $('.tray')) { read = true; bubble('The recording didn’t load, so here are the words.'); } };
  const drop = (i, z) => {
    const t = tasks[n]; if (!t || !i || !z) return; hold(null);
    const it = r.items.find(x => x.id === i), zo = r.zones.find(x => x.id === z), key = `${L()}:${r.id}:${t.i}|${t.z}`;
    if (i === t.i && z === t.z) {
      const clean = !slips; if (clean) right++; marks[n] = clean ? 'ok' : 'no'; S().miss[key] = { n: clean ? 0 : 1, at: Date.now() }; Kit.save(); placed[i] = z; paint(i); $(`.tray [data-i="${i}"]`).classList.add('gone'); $('.pips').innerHTML = pips(); n++;
      return setTimeout(() => { if (!box.isConnected) return; n < tasks.length ? next() : finish(r, mode, right, tasks.length); }, CALM ? 300 : 750);
    }
    slips++; const both = i !== t.i, l = x => `<span lang="${L()}">“${esc(x)}”</span>`;
    bubble(both ? `That’s ${l(it.t)}, the ${esc(it.en)}. The instruction is about something else.` : `You put it ${esc(zo.en)}. That would be ${l(zo.to)}. Listen again for the place.`); talk(r, both ? it.a : zo.a);
    if (slips > 1 && !read) { read = true; bubble($('.voice .msg').innerHTML); }
  };
  $('#under').innerHTML = `<div class="voice"></div><div class="tray" role="group" aria-label="Things to place">${shuffle(tasks.map(t => t.i)).map(i => `<button data-i="${i}" aria-pressed="false" aria-label="${esc(r.items.find(x => x.id === i).en)}">${thing(i)}</button>`).join('')}</div><div class="pips" aria-hidden="true">${pips()}</div>`;
  paint(); next();
  const zoneAt = (x, y) => { let best = null, d = 1e9; $$('.zone', box).forEach(z => { const c = $('circle', z).getBoundingClientRect(), q = Math.hypot(x - c.x - c.width / 2, y - c.y - c.height / 2); if (q < d && q < Math.max(46, c.width * .95)) { d = q; best = z; } }); return best; };
  $$('.tray button').forEach(b => {
    b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hold(held === b.dataset.i ? null : b.dataset.i); } };
    b.onpointerdown = e => {
      e.preventDefault(); b.focus({ preventScroll: true }); const was = held === b.dataset.i, x0 = e.clientX, y0 = e.clientY; let g = null; b.setPointerCapture(e.pointerId); hold(b.dataset.i);
      const mv = m => { if (!g && Math.hypot(m.clientX - x0, m.clientY - y0) > 8) { g = document.createElement('div'); g.className = 'ghost'; g.innerHTML = thing(b.dataset.i); document.body.append(g); b.style.opacity = .25; } if (g) { g.style.left = m.clientX + 'px'; g.style.top = m.clientY + 'px'; const z = zoneAt(m.clientX, m.clientY - 30); $$('.zone.hot', box).forEach(q => q !== z && q.classList.remove('hot')); z?.classList.add('hot'); } };
      const up = m => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); b.style.opacity = ''; $$('.zone.hot', box).forEach(q => q.classList.remove('hot')); if (!g) return was && hold(null); g.remove(); const z = m.type === 'pointerup' && zoneAt(m.clientX, m.clientY - 30); z ? drop(b.dataset.i, z.dataset.z) : hold(null); };
      b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    };
  });
  box.onclick = e => { if (held) drop(held, zoneAt(e.clientX, e.clientY)?.dataset.z); };
  box.onkeydown = e => { const z = e.target.closest('.zone'); if (z && held && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); drop(held, z.dataset.z); } };
}
function finish(r, mode, right, all) {
  const k = `${L()}:${r.id}:${mode}`; if (!S().done[k] || S().done[k].best < right) S().done[k] = { best: right, at: Date.now() }; Kit.save();
  const nm = { move: 'more', more: 'say' }[mode], rs = data[L()], nr = rs[rs.findIndex(x => x.id === r.id) + 1]; $('#stage').onclick = $('#stage').onkeydown = null; $('#stage').className = 'stage';
  $('#under').innerHTML = `<div class="end"><h2>${mode === 'move' ? 'All moved in' : mode === 'more' ? 'Well, it’s a look' : 'You talked them through it'}</h2><p>${right} of ${all} right first time.${mode === 'move' ? ' The room stays furnished on the start page.' : right < all ? ' The ones you missed come up first next time.' : ''}</p><div>${nm ? `<button class="btn" id="nm">${nm === 'more' ? 'Now mix everything up' : 'Now you say where things are'}</button>` : nr ? `<a class="btn" href="#${nr.id}">On to the ${esc(nr.en.toLowerCase().replace('the ', ''))}</a>` : '<a class="btn" href="#">Back to the house</a>'}<button class="btn calm" id="re">Once more</button></div></div>`;
  $$('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode)); if (nm) $('#nm').onclick = () => room(r.id, nm); $('#re').onclick = () => room(r.id, mode);
}

/* ---------- Say where it is ---------- */
function say(r) {
  const zs = shuffle(r.zones), placed = Object.fromEntries(shuffle(r.items).map((x, i) => [x.id, zs[i].id])), run = shuffle(r.items).slice(0, 6), marks = []; let n = 0, right = 0;
  const box = $('#stage'); box.className = 'stage'; box.onclick = box.onkeydown = null;
  const ask = () => {
    const it = run[n], z = r.zones.find(q => q.id === placed[it.id]), want = z.at.split(' '), pick = []; let slips = 0;
    const extra = shuffle([...new Set(shuffle(r.zones.filter(q => q !== z)).slice(0, 3).flatMap(q => [...q.at.split(' '), ...(L() === 'ru' ? z.to.split(' ') : [])]))].filter(w => !want.includes(w))).slice(0, 4), bank = shuffle([...want, ...extra]);
    const verb = L() === 'es' ? (bare(it.t).startsWith('los ') ? 'están' : 'está') : '';
    box.innerHTML = draw(r.id, placed, { fresh: it.id });
    $('#under').innerHTML = `<div class="voice"><button class="play" aria-label="Play the question">${ICO.play}</button><div class="txt"><span lang="${L()}">${esc(it.ask.t)}</span><small>Where ${/s$/.test(it.en) && it.en !== 'glass' && /shoes|glasses/.test(it.en) ? 'are' : 'is'} the ${esc(it.en)}? Build the answer.</small></div><div class="build" lang="${L()}" id="b"></div><div class="bank" lang="${L()}">${bank.map((w, i) => `<button class="word" data-w="${i}">${esc(w)}</button>`).join('')}</div><div class="acts" style="grid-column:1/-1;margin-top:8px"><button class="btn" id="ck" style="border:0;min-height:50px;font-size:18px;border-radius:16px">Check</button></div><p class="msg" id="m" role="status" hidden></p></div><div class="pips" aria-hidden="true">${run.map((_, i) => `<i class="${marks[i] || ''}"></i>`).join('')}</div>`;
    const show = () => { $('#b').innerHTML = `<b style="font-size:20px">${esc(cap(it.t))}${verb ? ' ' + verb : L() === 'ru' ? '' : ''}</b>${pick.map((i, k) => `<button class="word" data-k="${k}">${esc(bank[i])}</button>`).join('')}`; $$('.bank .word').forEach((b, i) => b.disabled = pick.includes(i)); $$('#b .word').forEach(b => b.onclick = () => { pick.splice(+b.dataset.k, 1); show(); }); };
    $$('.bank .word').forEach((b, i) => b.onclick = () => { pick.push(i); show(); }); show();
    $('.play').onclick = e => talk(r, it.ask.a, e.currentTarget); talk(r, it.ask.a, $('.play'));
    $('#ck').onclick = () => {
      const got = pick.map(i => bare(bank[i])).join(' '), m = $('#m'); if (!got) return; m.hidden = false;
      const full = `${cap(it.t)}${verb ? ' ' + verb : ''} ${z.at}.`, close = ok => { marks[n] = ok && !slips ? 'ok' : 'no'; if (ok && !slips) right++; $('.pips').innerHTML = run.map((_, i) => `<i class="${marks[i] || ''}"></i>`).join(''); $('.bank').remove(); $('#b').innerHTML = `<b lang="${L()}" style="font-size:22px">${esc(full)}</b>`; m.textContent = `${ok ? 'Yes. ' : 'Here’s one way to say it. '}It’s ${z.en}.`; $('#ck').textContent = n + 1 < run.length ? 'Next' : 'Finish'; $('#ck').onclick = () => { Clips.stop(); ++n < run.length ? ask() : finish(r, 'say', right, run.length); }; talk(r, z.a); };
      if (got === bare(z.at)) return close(true); slips++; if (slips > 1) return close(false);
      const other = r.zones.find(q => q !== z && bare(q.at) === got), motion = L() === 'ru' && bare(z.to) === got;
      m.textContent = motion ? 'That form is for putting it there. For where it already is, the ending changes.' : other ? `That says it’s ${other.en}. Look again.` : 'Not quite. Check the first word and the order.';
    };
  };
  ask();
}

let going = 0;
async function go() {
  const h = location.hash.slice(1), me = ++going; Clips.stop(); $$('.langs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === L())); scrollTo(0, 0);
  try { await load(L()); if (me !== going) return; await (h ? room(h) : home()); } catch (e) { console.error(e); PAGE.innerHTML = '<p class="wait">The house didn’t load. Check your connection, then <a href="" style="color:inherit">try again</a>.</p>'; }
}
$$('.langs button').forEach(b => b.onclick = () => { if (b.dataset.lang === L()) return; S().lang = b.dataset.lang; Kit.save(); go(); });
addEventListener('hashchange', go);
Kit.open('moving', blank(), merge, () => { if (!location.hash) go(); }).then(go);
