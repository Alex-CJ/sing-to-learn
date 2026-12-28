'use strict';
/* Shared by all the companion sites: escaping, saved progress, clips, language. Edit tools/kit.js, then run each site's build.py, which copies it. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bare = s => s.replace(/\u0301/g, '').replace(/[\[\]]/g, '');
const flat = s => bare(s).toLowerCase().replace(/ё/g, 'е').normalize('NFD').replace(/n\u0303/g, 'ñ').replace(/и\u0306/g, 'й').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}ñ ]/gu, ' ').replace(/\s+/g, ' ').trim();
const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* Progress: kept in this browser, and in the artifact's private store for whoever is signed in, so it follows them. merge(a, b) joins two copies. */
const Kit = {
  key: '', state: {}, cloud: null, merge: null, busy: null, dirty: false,
  async open(key, blank, merge, changed) {
    this.key = key; this.merge = merge; this.state = blank;
    try { const s = JSON.parse(localStorage.getItem(key) || 'null'); if (s) this.state = merge(blank, s); } catch {}
    (async () => {
      const [db, user] = await Promise.all([use('db'), use('user')]); const id = await user?.id?.().catch(() => null); if (!db || !id) return;
      const doc = db.doc(`data/users/${id}/${key}`), snap = await doc.get(); if (snap.metadata?.fromCache && !snap.exists) return;
      this.cloud = doc; const before = JSON.stringify(this.state); if (snap.exists) this.state = merge(this.state, JSON.parse(JSON.stringify(snap.data())));
      this.save(); if (JSON.stringify(this.state) !== before) changed();
    })().catch(() => {});
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.state)); } catch {} this.dirty = true; this.push(); },
  push() { if (!this.cloud || this.busy) return; this.busy = setTimeout(async () => { this.dirty = false; await this.cloud.set(JSON.parse(JSON.stringify(this.state))).catch(() => {}); this.busy = null; if (this.dirty) this.push(); }, 800); },
};

/* Clips: one mp3 per file, cut by byte offsets from the data. play() resolves true when the clip ends and false if it was cut off or couldn't play. */
const Clips = {
  files: {}, el: new Audio(), stop: () => {},
  load(f) { return this.files[f] ??= fetch(`audio/${f}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { delete this.files[f]; return null; }); },
  async play(f, clip, rate = 1) {
    this.stop(); if (!clip) return false; const [o, n] = clip; let live = true, end; this.stop = () => { live = false; this.el.pause(); end?.(false); };
    const buf = await this.load(f); if (!buf || !live) return false;
    const url = URL.createObjectURL(new Blob([buf.slice(o, o + n)], { type: 'audio/mpeg' })), el = this.el;
    try { return await new Promise((ok, no) => { end = ok; el.onended = () => ok(true); el.onerror = no; el.src = url; el.preservesPitch = true; el.playbackRate = rate; el.play().catch(no); }); }
    catch { return false; } finally { URL.revokeObjectURL(url); }
  },
};

/* The other sites, listed in the footer. On claude.ai each site has its own address; anywhere else they sit in folders side by side. */
const SITES = [['Sobremesa', 'a conversation course', '5YhauBhTNi78MG153RzHtQ', '../../sobremesa/'], ['Alibi', 'detective interviews', 'LbJQZjoee922E6F7XzMAq9', '../alibi/'], ['Terminus', 'endings', 'DtA4Cs6e9TzhuWyMNc7x4k', '../terminus/'], ['Moving In', 'follow instructions', '3ZupgGKiVAPKaAETUW9QUZ', '../moving/'], ['Lamplight', 'short stories', '2WVThYzTncGdGSEkfwcKSs', '../lamplight/']];
$('footer')?.insertAdjacentHTML('afterbegin', `<p class="sites">Also here: ${SITES.filter(s => s[0] !== document.title).map(s => `<a href="${/github\.io$|^localhost$/.test(location.hostname) ? s[3] : 'https://claude.ai/artifact/' + s[2]}" target="_blank" rel="noopener">${s[0]}</a> (${s[1]})`).join(', ')}.</p>`);
