'use strict';
var ART_CASES = (() => {
/* Portraits and covers. Light always falls from the left, so every head has the same shadow side. */
const SKIN = ['#f3c9a5', '#e0a878', '#c98a5b', '#a86a43', '#f0d2bd'];
const FACES = {
  // s skin, h hair colour, k hair style, c clothes, w what they wear, j jaw width, g glasses, m moustache or beard, x extra
  girl: { kid: 1, s: 1, h: '#3a2218', k: 'plaits', c: '#e8483f', w: 'tee', j: 44 }, dad: { s: 1, h: '#2c1c16', k: 'short', c: '#2f6f8f', w: 'shirt', j: 47, m: 'stubble' },
  mum: { s: 0, h: '#5b2f1c', k: 'bob', c: '#f4f1ea', w: 'coat', j: 42 }, uncle: { s: 2, h: '#1d1512', k: 'quiff', c: '#e08a1e', w: 'open', j: 48, m: 'tache' },
  clerk: { s: 1, h: '#6d6a68', k: 'side', c: '#7a1f2b', w: 'tie', j: 45, m: 'thin' }, tourist: { s: 3, h: '#1d1512', k: 'curly', c: '#ef6f9a', w: 'strap', j: 41, x: 'hat' },
  musician: { s: 0, h: '#2a1a14', k: 'long', c: '#202a44', w: 'turtle', j: 43, m: 'goatee' }, owner: { s: 2, h: '#3b2a26', k: 'bun', c: '#3f7d58', w: 'apron', j: 44 },
  president: { s: 4, h: '#b9b3ab', k: 'bob', c: '#5a3f7d', w: 'blazer', j: 42, x: 'pearls' }, teacher: { s: 0, h: '#dcd8d2', k: 'bald', c: '#7b5b36', w: 'knit', j: 46, g: 1, m: 'beard' },
  student: { s: 1, h: '#22140f', k: 'pony', c: '#f0b51f', w: 'tee', j: 40 }, champion: { s: 0, h: '#7c4a22', k: 'side', c: '#28343f', w: 'tie', j: 47 },
  driver: { s: 2, h: '#3a3532', k: 'cap', c: '#2d5c88', w: 'shirt', j: 49, m: 'tache' }, attendant: { s: 4, h: '#a3431f', k: 'bun', c: '#22496e', w: 'blazer', j: 45, x: 'pin' },
  student2: { s: 0, h: '#c9853b', k: 'fringe', c: '#4b8f8c', w: 'turtle', j: 40, g: 2 }, cook: { s: 2, h: '#2a1b16', k: 'scarf', c: '#f4f1ea', w: 'coat', j: 46 },
  salesman: { s: 0, h: '#201a18', k: 'slick', c: '#8a8f3c', w: 'tie', j: 45, m: 'thin' }, amparo: { s: 2, h: '#c9c4bc', k: 'bun', c: '#b3263a', w: 'shawl', j: 45, x: 'hoops' },
  chef: { s: 1, h: '#1f1713', k: 'chef', c: '#f4f1ea', w: 'coat', j: 47, m: 'stubble' }, waiter: { s: 0, h: '#b5702c', k: 'quiff', c: '#1c1c22', w: 'bow', j: 42 },
  supplier: { s: 1, h: '#4a2417', k: 'long', c: '#5d8a3a', w: 'open', j: 42, x: 'hoops' }, caretaker: { s: 1, h: '#7d5a4a', k: 'curly', c: '#6fa3a8', w: 'apron', j: 46, g: 1 },
  neighbour: { s: 3, h: '#1b1311', k: 'bob', c: '#f0b51f', w: 'blazer', j: 41 }, oldman: { s: 4, h: '#e9e6e1', k: 'side', c: '#4c5a7a', w: 'knit', j: 45, m: 'white' },
  fan: { s: 1, h: '#2a1d18', k: 'short', c: '#c4242e', w: 'stripes', j: 49, m: 'beard' }, nephew: { s: 0, h: '#a7a19a', k: 'slick', c: '#3a2740', w: 'bow', j: 44 },
  daughter: { s: 1, h: '#2b201d', k: 'bob', c: '#17161b', w: 'turtle', j: 42, x: 'pearls' }, elder: { s: 2, h: '#efece7', k: 'cap', c: '#8b6d49', w: 'knit', j: 44, m: 'white' },
  notary: { s: 0, h: '#1f1a1a', k: 'bun', c: '#35506b', w: 'blazer', j: 41, g: 2 }, director: { s: 4, h: '#d8d3cb', k: 'crop', c: '#a51d34', w: 'blazer', j: 43, x: 'hoops' },
  press: { s: 1, h: '#8c3219', k: 'long', c: '#1f6e6a', w: 'blazer', j: 41 }, engineer: { s: 3, h: '#1c1512', k: 'short', c: '#e2761b', w: 'shirt', j: 48, m: 'beard' },
  finance: { s: 0, h: '#4a3a2e', k: 'side', c: '#4d5560', w: 'tie', j: 44, g: 1 },
};
const dark = (hex, f = .72) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
let uid = 0;
function face(k, bg = '#ffc914', full = false) {
  const f = FACES[k], id = 'f' + ++uid, S = SKIN[f.s], SD = dark(S, .74), H = f.h, HD = dark(H, .7), C = f.c, CD = dark(C, .7), j = f.j, L = 100 - j, R = 100 + j;
  const head = `M${L} 92C${L - 2} 52 ${R + 2} 52 ${R} 92C${R + 1} 124 ${R - 8} 146 ${100 + j * .42} 158Q100 168 ${100 - j * .42} 158C${L + 8} 146 ${L - 1} 124 ${L} 92Z`;
  const back = {
    bob: `<path d="M${L - 9} 92C${L - 12} 34 ${R + 12} 34 ${R + 9} 92L${R + 13} 148Q${R} 158 ${R - 10} 150H${L + 10}Q${L} 158 ${L - 13} 148Z"/>`,
    long: `<path d="M${L - 8} 92C${L - 14} 30 ${R + 14} 30 ${R + 8} 92C${R + 10} 140 ${R + 22} 160 ${R + 16} 196H${L - 16}C${L - 22} 160 ${L - 10} 140 ${L - 8} 92Z"/>`,
    fringe: `<path d="M${L - 8} 92C${L - 14} 30 ${R + 14} 30 ${R + 8} 92L${R + 12} 176H${L - 12}Z"/>`,
    bun: `<circle cx="104" cy="36" r="21"/>`, pony: `<path d="M${R - 6} 58C${R + 34} 50 ${R + 36} 110 ${R + 20} 150C${R + 14} 120 ${R + 8} 100 ${R - 4} 90Z"/>`,
    plaits: `<path d="M${L - 4} 104q-14 10-8 24-8 12 0 26-4 14 6 26 10-10 8-26 8-12 2-26 4-14-2-24ZM${R + 4} 104q14 10 8 24 8 12 0 26 4 14-6 26-10-10-8-26-8-12-2-26-4-14 2-24Z"/>`,
    curly: [[-46, 84, 22], [-44, 112, 19], [-32, 56, 24], [0, 44, 27], [32, 56, 24], [46, 84, 22], [44, 112, 19]].map(([x, y, r]) => `<circle cx="${100 + x}" cy="${y}" r="${r}"/>`).join(''),
  }[f.k] || '';
  const top = {
    short: `<path d="M${L - 2} 92C${L - 8} 44 ${R + 8} 40 ${R + 2} 92L${R - 5} 78Q${R - 10} 66 100 67T${L + 6} 78Z"/>`,
    side: `<path d="M${L - 3} 94C${L - 8} 40 ${R + 10} 36 ${R + 3} 94L${R - 6} 76Q100 80 ${L + 24} 60Q${L + 12} 76 ${L + 5} 80Z"/>`,
    quiff: `<path d="M${L - 2} 92C${L - 8} 60 ${L + 6} 50 ${L + 14} 48C${L + 24} 22 ${R + 6} 28 ${R} 54Q${R + 6} 74 ${R + 2} 92L${R - 6} 74Q100 58 ${L + 6} 78Z"/>`,
    slick: `<path d="M${L - 2} 90C${L - 6} 38 ${R + 6} 38 ${R + 2} 90L${R - 8} 66Q100 54 ${L + 8} 66Z"/>`,
    bald: `<path d="M${L - 5} 112C${L - 9} 90 ${L - 2} 80 ${L + 3} 78L${L + 5} 104ZM${R + 5} 112C${R + 9} 90 ${R + 2} 80 ${R - 3} 78L${R - 5} 104Z"/>`,
    crop: `<path d="M${L - 3} 100C${L - 10} 40 ${R + 10} 36 ${R + 3} 100L${R - 6} 84Q${R - 14} 62 ${L + 30} 66Q${L + 12} 74 ${L + 5} 90Z"/>`,
    bob: `<path d="M${L - 3} 100C${L - 6} 44 ${R + 6} 44 ${R + 3} 100L${R - 6} 84Q${R - 16} 66 ${L + 34} 60Q${L + 18} 80 ${L + 4} 92Z"/>`,
    long: `<path d="M${L - 3} 104C${L - 6} 44 ${R + 6} 44 ${R + 3} 104Q${R - 6} 74 100 58Q${L + 6} 74 ${L - 3} 104Z"/>`,
    fringe: `<path d="M${L - 3} 104C${L - 6} 42 ${R + 6} 42 ${R + 3} 104L${R - 4} 86Q100 78 ${L + 4} 86Z"/>`,
    bun: `<path d="M${L - 2} 94C${L - 6} 44 ${R + 6} 44 ${R + 2} 94Q${R - 12} 66 100 64T${L - 2} 94Z"/>`,
    curly: `<path d="M${L} 88C${L} 50 ${R} 50 ${R} 88Q${R - 10} 72 ${R - 24} 78Q100 62 ${L + 24} 78Q${L + 10} 72 ${L} 88Z"/>`,
    cap: `<path fill="${CD}" d="M${L - 5} 80C${L - 6} 36 ${R + 6} 36 ${R + 5} 80Z"/><path fill="#17130f" d="M${L - 8} 78Q100 66 ${R + 8} 78L${R + 5} 89Q100 78 ${L - 5} 89Z"/>`,
    chef: `<path fill="#f4f1ea" d="M${L} 74L${L - 2} 46C${L - 22} 30 ${L + 4} 6 ${L + 22} 18C${L + 32} -2 ${R - 28} 0 ${R - 20} 18C${R} 6 ${R + 20} 32 ${R + 2} 46L${R} 74Q100 64 ${L} 74Z"/><path fill="#cfc9bd" d="M112 66V20Q124 4 ${R - 20} 18C${R} 6 ${R + 20} 32 ${R + 2} 46L${R} 74Q${R - 16} 67 112 66Z"/>`,
    scarf: `<path fill="#d7263d" d="M${L - 6} 92C${L - 8} 38 ${R + 8} 38 ${R + 6} 92Q100 56 ${L - 6} 92Z"/><path fill="#8f1626" d="M116 48C${R + 4} 52 ${R + 8} 70 ${R + 6} 92Q${R - 8} 74 116 69Z"/><path fill="#d7263d" d="M${R} 88q22 4 20 24q-14 0-22-14Z"/>`,
  }[{ pony: 'bun', plaits: 'fringe' }[f.k] || f.k] || '';
  const wear = {
    tee: `<path fill="${SD}" d="M80 186Q100 204 120 186L118 180H82Z"/>`,
    shirt: `<path fill="${dark(C, 1.0)}" d="M74 184L100 214L126 184L138 190L112 222L100 214L88 222L62 190Z" stroke="${CD}" stroke-width="3"/><path stroke="${CD}" stroke-width="3" d="M100 214V260"/>`,
    open: `<path fill="${SD}" d="M80 184L100 226L120 184Z"/><path fill="${CD}" d="M72 184L100 230L92 200ZM128 184L100 230L108 200Z"/>`,
    tie: `<path fill="#f6f2e8" d="M76 184L100 232L124 184Z"/><path fill="#d7263d" d="M93 196H107L104 208L110 240L100 252L90 240L96 208Z"/><path fill="${CD}" d="M70 186L98 250L76 222ZM130 186L102 250L124 222Z"/>`,
    bow: `<path fill="#f6f2e8" d="M74 184L100 250L126 184Z"/><path fill="#d7263d" d="M100 200L82 190V212ZM100 200L118 190V212Z"/>`,
    blazer: `<path fill="#f6f2e8" d="M80 184L100 238L120 184Z"/><path fill="${CD}" d="M74 182L100 244L84 214L70 204ZM126 182L100 244L116 214L130 204Z"/>`,
    coat: `<path fill="#2f6f8f" d="M82 184L100 214L118 184Z"/><path fill="none" stroke="${CD}" stroke-width="3" d="M80 184L100 218L120 184M100 218V260"/>`,
    turtle: `<path fill="${C}" d="M76 168Q100 180 124 168L128 194Q100 206 72 194Z"/><path fill="${CD}" d="M106 176Q118 174 124 168L128 194Q118 200 106 201Z"/>`,
    knit: `<path fill="#f6f2e8" d="M80 184L100 206L120 184Z"/><path fill="none" stroke="${CD}" stroke-width="5" d="M76 184L100 212L124 184"/>`,
    apron: `<path fill="#f6f2e8" d="M74 212H126V260H74Z"/><path stroke="#f6f2e8" stroke-width="7" d="M77 214L70 184M123 214L130 184"/>`,
    strap: `<path fill="${S}" d="M60 192Q100 184 140 192L132 216Q100 224 68 216Z"/><path fill="${C}" d="M66 190h9l2 30h-9ZM125 190h9l-2 30h-9Z"/>`,
    shawl: `<path fill="${CD}" d="M66 188L104 240L88 250L44 206ZM134 188L104 240L118 252L158 208Z"/><path fill="#ffc914" d="M99 236l6-6 6 6-6 6Z"/>`,
    stripes: `<path fill="#f6f2e8" d="M62 194H76V260H62ZM93 206H107V260H93ZM124 194H138V260H124Z"/><path fill="${SD}" d="M80 184L100 202L120 184Z"/>`,
  }[f.w] || '';
  const brow = f.k === 'bald' || f.m === 'white' ? '#cfcac2' : dark(H, .85), ey = f.kid ? 114 : 108, lash = '#17130f';
  const eye = x => f.kid ? `<ellipse cx="${x}" cy="${ey - 1}" rx="10" ry="9.5" fill="#fffaf0"/><circle class="pupil" cx="${x}" cy="${ey - 1}" r="6" fill="${lash}"/><circle cx="${x - 2}" cy="${ey - 4}" r="2" fill="#fff"/>` : `<path fill="#fffaf0" d="M${x - 11} ${ey}Q${x} ${ey - 9} ${x + 11} ${ey}Q${x} ${ey + 7} ${x - 11} ${ey}Z"/><circle class="pupil" cx="${x}" cy="${ey - 1}" r="4.6" fill="${lash}"/><path fill="none" stroke="${lash}" stroke-width="3" stroke-linecap="round" d="M${x - 12} ${ey + 1}Q${x} ${ey - 10} ${x + 12} ${ey}"/>`;
  const hairM = { tache: `<path fill="${H}" d="M100 136Q86 130 76 143Q90 146 100 141Q110 146 124 143Q114 130 100 136Z"/>`, thin: `<path fill="none" stroke="${H}" stroke-width="3" d="M84 139Q100 132 116 139"/>`,
    goatee: `<path fill="${H}" d="M90 152Q100 148 110 152Q108 168 100 170Q92 168 90 152Z"/>`, beard: `<path fill="${H}" d="M${L + 2} 116Q${L + 8} 134 80 136Q100 128 120 136Q${R - 8} 134 ${R - 2} 116Q${R - 2} 150 ${100 + j * .5} 164Q100 178 ${100 - j * .5} 164Q${L + 2} 150 ${L + 2} 116Z"/>`,
    white: `<path fill="#f2efe9" d="M100 135Q84 128 72 146Q90 150 100 142Q110 150 128 146Q116 128 100 135Z"/>`, stubble: `<path fill="${H}" opacity=".22" d="M${L + 2} 118Q${L + 14} 136 100 132Q${R - 14} 136 ${R - 2} 118Q${R - 2} 148 ${100 + j * .42} 158Q100 168 ${100 - j * .42} 158Q${L + 2} 148 ${L + 2} 118Z"/>` }[f.m] || '';
  const spec = f.g === 1 ? `<g fill="none" stroke="#17130f" stroke-width="3.5"><circle cx="79" cy="${ey}" r="16"/><circle cx="121" cy="${ey}" r="16"/><path d="M95 ${ey - 3}Q100 ${ey - 8} 105 ${ey - 3}"/></g>` : f.g === 2 ? `<g fill="none" stroke="#d7263d" stroke-width="4"><rect x="62" y="${ey - 12}" width="33" height="24" rx="5"/><rect x="105" y="${ey - 12}" width="33" height="24" rx="5"/><path d="M95 ${ey - 3}H105"/></g>` : '';
  const extra = { hat: `<path fill="#f7e3a1" d="M${L - 34} 74Q100 38 ${R + 34} 74Q100 92 ${L - 34} 74Z"/><path fill="#f7e3a1" d="M${L + 2} 66C${L + 4} 22 ${R - 4} 22 ${R - 2} 66Q100 76 ${L + 2} 66Z"/><path fill="#d7263d" d="M${L + 2} 66L${L + 4} 54Q100 66 ${R - 4} 54L${R - 2} 66Q100 77 ${L + 2} 66Z"/><path fill="#c9ae62" d="M112 34Q${R - 6} 34 ${R - 4} 54Q126 60 112 61ZM112 72Q${R - 8} 70 ${R - 2} 64L${R + 34} 74Q${R} 84 112 83Z"/>`,
    pearls: [-22, -13, -4, 5, 14, 22].map((x, i) => `<circle cx="${100 + x}" cy="${187 + [0, 5, 8, 8, 5, 0][i]}" r="5" fill="#fffaf0"/>`).join(''), hoops: `<g fill="none" stroke="#ffc914" stroke-width="3.5"><circle cx="${L - 2}" cy="134" r="8"/><circle cx="${R + 2}" cy="134" r="8"/></g>`, pin: `<path fill="#ffc914" d="M136 214l12-5 0 12Z"/>` }[f.x] || '';
  return `<svg class="face" viewBox="${full ? '0 -8 200 268' : '14 18 172 206'}" preserveAspectRatio="${full ? 'xMidYMax' : 'xMidYMid'} slice" aria-hidden="true"><defs><clipPath id="${id}"><path d="${head}"/></clipPath><clipPath id="${id}b"><path d="M20 262C20 206 50 190 78 182H122C150 190 180 206 180 262Z"/></clipPath></defs>
${bg ? `<rect x="-20" y="-20" width="240" height="300" fill="${bg}"/>` : ''}
<g fill="${HD}">${back}</g>
<path fill="${C}" d="M20 262C20 206 50 190 78 182H122C150 190 180 206 180 262Z"/><path clip-path="url(#${id}b)" fill="${CD}" d="M126 170H200V270H146Z"/>
<path fill="${SD}" d="M80 146H120V186Q100 200 80 186Z"/><path fill="${S}" d="M80 164V186Q86 191 94 193Q88 178 80 164Z"/>${wear}
<ellipse cx="${L - 1}" cy="112" rx="8" ry="13" fill="${S}"/><ellipse cx="${R + 1}" cy="112" rx="8" ry="13" fill="${SD}"/>
<path d="${head}" fill="${S}"/><path clip-path="url(#${id})" fill="${SD}" d="M124 40Q132 84 122 104Q134 128 116 150L104 172H170V40Z"/>
<path fill="${SD}" d="M98 104Q108 124 107 129Q100 134 93 129Q100 128 98 104Z"/>${eye(79)}${eye(121)}
<g fill="none" stroke="${brow}" stroke-width="${f.kid ? 3.4 : 5}" stroke-linecap="round"><path d="M66 ${ey - 18}Q78 ${ey - 25} 91 ${ey - 19}M109 ${ey - 19}Q122 ${ey - 25} 134 ${ey - 18}"/></g>
${f.m === 'beard' ? hairM : ''}<ellipse class="mouth" cx="100" cy="147" rx="13" ry="3.2" fill="#8e2c2c"/>${f.m === 'beard' ? '' : hairM}
<g fill="${H}">${top}</g>${spec}${extra}</svg>`;
}

/* One picture per case, for a 300 by 300 circle. */
const SCENES = {
  cake: `<path fill="#2f6f8f" d="M0 0H300V300H0Z"/><path fill="#f4f1ea" d="M0 170H300V300H0Z"/><g fill="#d7263d">${[0, 1, 2, 3].flatMap(r => [0, 1, 2, 3, 4, 5].filter(c => (r + c) % 2).map(c => `<path d="M${c * 56 - 20 + r * 3} ${170 + r * 34}h56l4 34h-56Z"/>`)).join('')}</g>
<ellipse cx="136" cy="226" rx="104" ry="38" fill="#17130f" opacity=".28"/><ellipse cx="130" cy="216" rx="104" ry="38" fill="#fffaf0"/><ellipse cx="130" cy="214" rx="76" ry="26" fill="#dcd6c8"/><path fill="#fffaf0" d="M58 210Q70 190 130 188Q80 200 66 222Z"/>
<path fill="#d7263d" d="M108 194q26-12 38 6q-2 26-24 32q-20-12-14-38Z"/><path fill="#8f1626" d="M134 192q8 2 12 8q-2 26-24 32q14-16 12-40Z"/><path fill="#3f8f4f" d="M104 196l12-12 8 6 8-8 6 10 10 2-14 8-10-3-10 5Z"/><g fill="#c98a5b"><circle cx="172" cy="214" r="5"/><circle cx="160" cy="226" r="4"/><circle cx="84" cy="220" r="4"/><circle cx="184" cy="222" r="3"/></g>
<path fill="#fffaf0" d="M186 104H262Q262 168 236 172H210Q186 168 186 104Z"/><path fill="#cfc8b8" d="M236 104H262Q262 168 236 172H224Q240 150 236 104Z"/><ellipse cx="224" cy="104" rx="38" ry="10" fill="#dcd6c8"/><ellipse cx="224" cy="105" rx="31" ry="7" fill="#20130c"/><path fill="none" stroke="#cfc8b8" stroke-width="9" d="M260 118q28-2 20 20q-6 14-28 16"/><path fill="none" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" opacity=".75" d="M212 84q-12-14 0-28t0-28M236 84q-12-14 0-28t0-28"/>`,
  suitcase: `<path fill="#1f6e6a" d="M0 0H300V300H0Z"/><path fill="#17514e" d="M0 226H300V300H0Z"/><path fill="#ffc914" d="M62 44H238V226H62Z"/><path fill="#c99b0c" d="M74 56H148V226H74Z"/><path fill="#b58a08" d="M152 56H226V226H152Z"/><path fill="#fffaf0" d="M112 36a38 30 0 0 1 76 0Z"/><path stroke="#d7263d" stroke-width="5" stroke-linecap="round" d="M150 35L170 16"/><circle cx="254" cy="140" r="9" fill="#fffaf0"/><circle cx="254" cy="140" r="4" fill="#d7263d"/>
<path fill="#0f3937" d="M84 262L262 262L300 290H110Z"/><path fill="none" stroke="#17130f" stroke-width="10" d="M124 150V132Q124 124 132 124H166Q174 124 174 132V150"/><rect x="76" y="148" width="146" height="116" rx="14" fill="#d7263d"/><path fill="#8f1626" d="M182 148H208Q222 148 222 162V250Q222 264 208 264H182Z"/><path fill="#ffc914" d="M98 148H112V264H98ZM186 148H200V264H186Z"/><rect x="126" y="176" width="46" height="30" rx="3" fill="#fffaf0"/><path stroke="#17130f" stroke-width="3" d="M133 186H164M133 196H154"/>`,
  rain: `<path fill="#33476b" d="M0 0H300V300H0Z"/><path fill="#24344f" d="M0 210Q60 180 110 206T220 196T300 210V300H0Z"/><g stroke="#8fb0d6" stroke-width="3.5" stroke-linecap="round">${Array.from({ length: 34 }, (_, i) => `<path d="M${i * 53 % 300} ${i * 37 % 260}l-9 26"/>`).join('')}</g>
<path fill="#f4f1ea" fill-rule="evenodd" d="M0 0H300V300H0ZM34 30V262H266V30Z" /><path fill="#d8d0bf" d="M34 252H266V272H20Z"/><path stroke="#f4f1ea" stroke-width="13" d="M150 30V84M150 214V262M34 146H72M224 146H266"/><path fill="#c7dbf0" opacity=".55" d="M34 30H266V262H34ZM150 78L118 104L74 96L96 136L62 158L104 176L98 226L142 198L176 230L186 186L236 178L204 146L228 100L176 108Z" fill-rule="evenodd"/>
<path fill="#e4e8ec" d="M116 108H186Q186 172 160 180V208H176V222H126V208H142V180Q116 172 116 108Z"/><path fill="#98a3ad" d="M160 108H186Q186 172 160 180V208H176V222H152Q160 160 160 108Z"/><path fill="none" stroke="#e4e8ec" stroke-width="8" d="M117 120q-26-2-20 18q6 16 28 18M185 120q26-2 20 18q-6 16-28 18"/><path fill="#d7263d" d="M151 126l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1Z"/>`,
  violin: `<path fill="#1f2f56" d="M0 0H300V300H0Z"/><circle cx="222" cy="74" r="36" fill="#f7e3a1"/><path fill="#2c4274" d="M0 176Q70 128 130 164T300 146V300H0Z"/><path fill="#16223f" d="M0 212Q90 182 180 206T300 198V300H0Z"/><g fill="#f7e3a1"><circle cx="52" cy="44" r="3"/><circle cx="104" cy="76" r="2.5"/><circle cx="150" cy="34" r="3"/><circle cx="32" cy="104" r="2"/></g>
<g transform="rotate(-32 150 170)"><path fill="#17130f" d="M96 96Q96 74 116 70L130 20H170L184 70Q204 74 204 96Q204 128 196 146Q212 170 212 204Q212 266 150 266T88 204Q88 170 104 146Q96 128 96 96Z"/><path fill="#d7263d" d="M106 98Q106 82 122 79L137 28H163L178 79Q194 82 194 98Q194 126 184 146Q202 170 202 204Q202 256 150 256T98 204Q98 170 116 146Q106 126 106 98Z"/>
<path fill="#c26a24" d="M118 116Q118 92 150 92T182 116Q182 132 172 144Q168 156 176 166Q190 180 190 204Q190 242 150 242T110 204Q110 180 124 166Q132 156 128 144Q118 132 118 116Z"/><path fill="#8a4514" d="M150 92Q182 92 182 116Q182 132 172 144Q168 156 176 166Q190 180 190 204Q190 242 150 242Q170 170 150 92Z"/><path fill="#17130f" d="M145 36H155V176H145ZM138 208H162L158 232H142Z"/><path stroke="#f7e3a1" stroke-width="1.6" d="M147 40V212M150 40V212M153 40V212"/><path fill="none" stroke="#17130f" stroke-width="4" stroke-linecap="round" d="M128 168q8 12 0 28M172 168q-8 12 0 28"/><path fill="#f7e3a1" d="M136 194H164V199H136Z"/></g>`,
  recipe: `<path fill="#e8863a" d="M0 0H300V300H0Z"/><path fill="#7a3a17" d="M0 128H300V300H0Z"/><path fill="#5a280e" d="M18 150H282V300H18Z"/><path fill="#3a1807" d="M34 164H266V240H34Z"/><g transform="rotate(-9 150 150)"><path fill="#17130f" opacity=".35" d="M72 74H236V218H72Z"/><path fill="#1d4f96" d="M62 66H126L138 80H226V210H62Z"/><path fill="#fffaf0" d="M78 72H206V190H78Z" transform="rotate(5 140 130)"/><path fill="#2f74cf" d="M62 96H226V212H62Z"/><path fill="#1d4f96" d="M186 96H226V212H196Z"/><path fill="#fffaf0" d="M92 122H164V152H92Z"/><path stroke="#17130f" stroke-width="3.5" stroke-linecap="round" d="M101 133q6-6 11 0t11 0 11 0 11 0M101 143h34"/></g>
<path fill="#8f4a20" d="M18 224H282V300H18Z"/><path fill="#6d3410" d="M196 224H282V300H196Z"/><circle cx="150" cy="258" r="14" fill="#ffc914"/><path fill="#b58a08" d="M150 244a14 14 0 0 1 0 28q8-14 0-28Z"/>`,
  blackout: `<path fill="#2a2140" d="M0 0H300V300H0Z"/><path fill="#3c2f5a" d="M0 90L70 66V300H0ZM230 80L300 104V300H230Z"/><path fill="#5a4680" d="M58 36H242V300H58Z"/><path fill="#46366a" d="M190 36H242V300H190Z"/><g fill="#1a1329">${[0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c => r === 1 && c === 2 ? '' : `<path d="M${76 + c * 40} ${56 + r * 50}h26v32h-26Z"/>`)).join('')}</g><path fill="#ffc914" d="M156 106h26v32h-26Z"/><path fill="#17130f" d="M164 138a6 8 0 0 1 12 0ZM166 124a4 4 0 1 1 8 0a4 4 0 0 1-8 0"/>
<path fill="#1a1329" d="M0 252H300V300H0Z"/><g fill="none" stroke="#f05a4a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M98 244L128 200H176L146 244ZM128 200L146 244M176 200L204 244M122 188H138M170 184L178 200M160 182H176"/></g><g fill="none" stroke="#f4f1ea" stroke-width="6"><circle cx="98" cy="244" r="30"/><circle cx="204" cy="244" r="30"/></g><circle cx="146" cy="244" r="6" fill="#ffc914"/>`,
  letter: `<path fill="#7d1d3f" d="M0 0H300V300H0Z"/><path fill="#5c132d" d="M0 206L300 150V300H0Z"/><g transform="rotate(-8 150 150)"><path fill="#17130f" opacity=".3" d="M46 88H266V240H46Z"/><path fill="#f3e6c4" d="M36 78H256V228H36Z"/><path fill="#dcc99a" d="M36 228L126 146H166L256 228Z"/><path fill="#e9d8ac" d="M36 78L146 168L256 78Z"/><path fill="none" stroke="#c0a869" stroke-width="3" d="M36 78L146 168L256 78"/><circle cx="146" cy="162" r="25" fill="#d7263d"/><path fill="#8f1626" d="M146 137a25 25 0 0 1 0 50q16-24 0-50Z"/><circle cx="146" cy="162" r="14" fill="none" stroke="#ffb3a8" stroke-width="3"/><path fill="#1f6e6a" d="M214 88H246V126H214Z"/><path fill="#ffc914" d="M220 94H240V120H220Z"/></g>
<g transform="rotate(38 220 210)"><path fill="#17130f" d="M210 118H232V212H210Z"/><path fill="#3a3340" d="M210 118H217V212H210Z"/><path fill="#ffc914" d="M208 206H234V216H208Z"/><path fill="#e4e8ec" d="M211 216H231L221 256Z"/><path stroke="#17130f" stroke-width="2" d="M221 226V250"/></g>`,
  leak: `<path fill="#17706c" d="M0 0H300V300H0Z"/><path fill="#0f4f4c" d="M0 216H300V300H0Z"/><g transform="rotate(-6 150 150)"><path fill="#0a3432" d="M62 62H256V254H62Z"/><path fill="#f6f2e8" d="M50 50H246V242H50Z"/><path fill="#d9d2c1" d="M206 50H246V242H222Z"/><path fill="#17130f" d="M64 64H232V92H64ZM64 102H232V106H64Z"/><path fill="#d7263d" d="M64 116H150V136H64ZM64 142H132V162H64Z"/><path fill="#17130f" d="M162 116H232V190H162Z"/><circle cx="197" cy="142" r="12" fill="#f6f2e8"/><path fill="#f6f2e8" d="M176 190Q176 160 197 160T218 190Z"/><g stroke="#8b8577" stroke-width="4"><path d="M64 176H150M64 188H150M64 200H150M64 212H130M162 202H232M162 214H232"/></g></g>
<path fill="#17130f" d="M70 230q8 0 8 12v20a8 8 0 0 1-16 0v-20q0-12 8-12ZM112 226q7 0 7 10v36a7 7 0 0 1-14 0v-36q0-10 7-10ZM150 222q6 0 6 8v12a6 6 0 0 1-12 0v-12q0-8 6-8Z"/>`,
};
const scene = id => `<svg viewBox="0 0 300 300" aria-hidden="true"><defs><clipPath id="s${++uid}"><circle cx="150" cy="150" r="150"/></clipPath></defs><g clip-path="url(#s${uid})">${SCENES[id]}</g></svg>`;
return { face, scene };
})();
