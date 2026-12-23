// Verkstedet: her bygger den besøkende nye rom. Midt i rommet står tegnebordet, og en blyant tegner av seg selv.
// Klikk på bordet åpner tegnebordet på skjermen (w.go('!verksted')). Hyllene viser de seks malene som miniatyrer.
const TRE = '#a67c50', TRE2 = '#74502f', PAPIR = '#fbfaf4', BLEKK = '#26394a', RØD = '#cf3f2b', BLÅ = '#3b6ea5', GUL = '#e2ad3b', GRØNN = '#5f8f6b', GIPS = '#dbe2dd';
const HYLLE = 1.12;                                       // høyden på hyllene
const bord = {}, liv = [];
let vent = 0, strek, blyant, plan = 0, gått = 0, laget = [], seddel, modell = null, skygge;

// Tre plantegninger som blyanten tegner etter tur. Hver er en liste med streker på arket, i meter.
const PLANER = [
  [[[-.62, -.4], [.1, -.4]], [[.34, -.4], [.62, -.4]], [[.62, -.4], [.62, .4]], [[.62, .4], [-.62, .4]], [[-.62, .4], [-.62, -.4]], bue(.1, -.4, .24, 0, 1.57), [[.1, -.4], [.1, -.16]], bue(-.18, .06, .17, 0, 6.29), [[.3, .4], [.3, .12], [.62, .12]]],
  [bue(0, 0, .43, -1.25, 4.4), [[-.14, -.41], [-.14, -.62]], [[.14, -.41], [.14, -.62]], bue(0, 0, .2, 0, 6.29), bue(0, 0, .3, .2, 1.2), bue(0, 0, .3, 2.2, 3.2), [[-.75, .47], [.75, .47]], [[-.75, .43], [-.75, .51]], [[.75, .43], [.75, .51]]],
  [[[-.7, -.3], [-.1, -.3]], [[.14, -.3], [.3, -.3], [.3, .05], [.7, .05], [.7, .42], [-.7, .42], [-.7, -.3]], ...Array.from({ length: 7 }, (_, i) => [[-.62 + i * .1, .12], [-.62 + i * .1, .36]]), [[-.62, .12], [-.02, .12]], bue(-.1, -.3, .24, 0, 1.57), bue(.5, .24, .1, 0, 6.29)],
];
const BITER = 150;                                        // så mange små streker en tegning deles i
const STREKER = PLANER.map(del);

room({
  id: 'verksted', name: 'Verkstedet', about: 'Tegn et rom, så får huset en ny dør.', size: [15, 5.4, 13], accent: '#cf3f2b',

  setup(w) {
    w.env({
      sky: ['#bcd6e6', '#f4f1e6'], ambient: ['#f1f5f6', .5], sun: { dir: [.45, 1, .55], color: '#fff1da', intensity: 1.15 },
      floor: { kind: 'wood', color: '#a98c66' }, walls: { kind: 'plaster', color: GIPS }, ceiling: { color: '#eceee8' },
    });
    takvinduer(w); tegnebord(w); hyller(w); verktøytavle(w); arbeidsbenk(w); papirtønne(w);
    tape(w);
    w.light({ pos: [0, 3.4, 1.4], color: '#fff3df', intensity: 4, range: 8 });
  },

  update(w, t, dt) {
    tegn(dt);
    for (const f of liv) f(t, dt);
    if (modell) modell.rot(0, t * .5, 0);
    skygge.glow(.12 + .12 * Math.sin(t * 2.2));
    if (vent > 0) { vent -= dt; if (vent <= 0) { vent = 0; w.go('!verksted'); } }     // la beskjeden bli lest først
  },

  receive(w, thing) {
    const farge = thing.as('color'), navn = thing.name.slice(0, 40);
    // Tingen står igjen som en liten modell på bordet, og arket får navnet.
    if (modell) modell.remove();
    const f = thing.as('shape');
    if (f.p.length <= 30000) modell = w.mesh({ positions: f.p, indices: f.i, pos: [1.52, 1.3, .35], scale: .3, color: farge, rough: .5, double: true });
    seddel.text('Et rom rundt «' + navn + '»');
    // Tilbake får du en ekte plantegning, der veggene følger tallrekken i tingen.
    laget.push(w.thing({ name: 'Tegning: ' + navn, facets: { image: arbeidstegning(thing), text: 'Et rom bygget rundt «' + navn + '»', color: farge }, pos: [-1.9, 1.25, 1.5], from: thing }));
    if (laget.length > 5) w.unthing(laget.shift());
    w.say('Du kan bygge et rom rundt «' + navn + '». Tegnebordet åpnes.');
    vent = 1.6;
  },
});

const åpne = w => () => { if (vent <= 0) w.go('!verksted'); };

// ---------- lys ----------
function takvinduer(w) {
  for (const x of [-3.6, 3.6]) {
    w.box({ size: [2.5, .1, 7.2], pos: [x, 5.36, -.6], color: '#dcedf7', glow: .8 });
    for (const dx of [-1.28, 1.28]) w.box({ size: [.09, .2, 7.36], pos: [x + dx, 5.3, -.6], color: TRE });
    const sprosser = w.instances({ shape: 'box', count: 6, color: TRE });
    for (let i = 0; i < 6; i++) sprosser.at(i, { pos: [x, 5.3, -4.24 + i * 1.456], size: [2.6, .16, .07] });
  }
}

// ---------- tegnebordet ----------
function tegnebord(w) {
  const klikk = åpne(w), z = .6;
  // Bukkene: to A-er i tre med en stang mellom.
  const bein = w.instances({ shape: 'box', count: 8, color: TRE2 });
  let n = 0;
  for (const x of [-1.05, 1.05]) {
    bein.at(n++, { pos: [x, .37, z + .36], size: [.07, .76, .09], rot: [-.16, 0, 0] }); bein.at(n++, { pos: [x, .63, z - .36], size: [.07, 1.28, .09], rot: [.16, 0, 0] });
    bein.at(n++, { pos: [x, .3, z], size: [.05, .06, .8] }); bein.at(n++, { pos: [x, 1.04, z - .04], size: [.08, .08, .98], rot: [.66, 0, 0] });
  }
  w.cyl({ r: .028, h: 2.1, pos: [0, .3, z], rot: [0, 0, Math.PI / 2], color: TRE });
  // Platen er skrå. Alt som ligger på arket, er barn av den samme gruppa: x mot høyre, y oppover arket, z ut fra det.
  const g = bord.g = w.group({ pos: [0, 1.1, z], rot: [-.91, 0, 0] });
  w.box({ size: [2.7, 1.72, .06], pos: [0, 0, 0], color: TRE, rough: .55, parent: g, onClick: klikk });
  w.box({ size: [2.7, .07, .1], pos: [0, -.88, .03], color: TRE2, parent: g });
  skygge = w.box({ size: [2.16, 1.4, .008], pos: [0, .02, .034], color: RØD, glow: .1, parent: g });         // rød kant som puster: her skal du trykke
  w.box({ size: [2.1, 1.34, .012], pos: [0, .02, .037], color: PAPIR, glow: .06, parent: g, onClick: klikk });
  // Rutenettet på millimeterpapiret.
  const rute = w.instances({ shape: 'box', count: 34, color: '#b4ccd6', parent: g });
  for (let i = 0; i < 21; i++) rute.at(i, { pos: [-1 + i * .1, .02, .0445], size: [i % 5 ? .0025 : .005, 1.3, .001] });
  for (let i = 0; i < 13; i++) rute.at(21 + i, { pos: [0, -.58 + i * .1, .0445], size: [2.06, i % 5 ? .0025 : .005, .001] });
  seddel = w.text({ text: 'Klikk på bordet', size: .12, align: 'left', max: 1.9, font: 'hand', pos: [-.97, .575, .05], color: RØD, parent: g, onClick: klikk });
  w.text({ text: 'Tegn et rom', size: .4, max: 6, weight: 650, pos: [0, 4.3, -6.46], color: BLEKK });           // den ene teksten på veggen
  strek = w.instances({ shape: 'box', count: BITER, color: BLEKK, parent: g });
  // Blyanten: kropp, spiss og viskelær, med spissen i origo.
  blyant = w.group({ pos: [0, 0, .05], rot: [.95, 0, -.5], parent: g });
  w.cone({ r: .017, h: .055, seg: 6, pos: [0, .0275, 0], rot: [Math.PI, 0, 0], color: '#e9cfa3', parent: blyant });
  w.cyl({ r: .017, h: .3, seg: 6, pos: [0, .205, 0], color: RØD, rough: .4, parent: blyant });
  w.cyl({ r: .018, h: .03, seg: 12, pos: [0, .37, 0], color: '#c9ccd0', metal: .7, rough: .3, parent: blyant });
  w.cyl({ r: .016, h: .03, seg: 12, pos: [0, .4, 0], color: '#e79a8f', parent: blyant });
  // Hovedlinjal på snorer, og en vinkelhake.
  w.box({ size: [2.5, .075, .014], pos: [0, -.74, .045], color: '#f0d9a8', rough: .4, parent: g });
  const mål = w.instances({ shape: 'box', count: 49, color: '#6d5433', parent: g });
  for (let i = 0; i < 49; i++) mål.at(i, { pos: [-1.2 + i * .05, -.715, .053], size: [.003, i % 5 ? .018 : .034, .001] });
  vinkelhake(w, { pos: [1.2, .56, .048], rot: [0, 0, .12], scale: .42, color: '#8fc0b8', parent: g });
  for (const x of [-1.27, 1.27]) w.box({ size: [.008, 1.68, .004], pos: [x, 0, .036], color: '#5b6a72', parent: g });
  // Arkitektlampe: fot, to armer og en skjerm som peker mot arket.
  const L = { color: BLÅ, rough: .35, metal: .2 };
  w.cyl({ r: .06, h: .1, pos: [-1.22, 1.68, z - .72], ...L });
  w.tube({ points: [[-1.22, 1.66, z - .72], [-1.5, 2.3, z - .55]], r: .016, ...L }); w.tube({ points: [[-1.5, 2.3, z - .55], [-.78, 2.5, z - .16]], r: .016, ...L });
  w.sphere({ r: .036, pos: [-1.5, 2.3, z - .55], color: GUL }); w.sphere({ r: .036, pos: [-.78, 2.5, z - .16], color: GUL });
  w.lathe({ points: [[.05, .2], [.07, .2], [.2, 0], [.19, 0]], seg: 28, pos: [-.72, 2.3, z - .1], rot: [.12, 0, .16], double: true, ...L });
  w.sphere({ r: .07, pos: [-.71, 2.33, z - .1], color: '#fff0cc', glow: 2.4 });
  w.light({ pos: [-.6, 2.05, z + .05], color: '#ffe9c4', intensity: 5, range: 4 });
  w.box({ size: [.6, .03, .5], pos: [1.52, 1.13, z - .25], color: TRE, rough: .5 }); w.cyl({ r: .03, h: 1.12, pos: [1.52, .56, z - .25], color: TRE2 }); w.cyl({ r1: .1, r2: .24, h: .05, pos: [1.52, .025, z - .25], color: TRE2 });    // bordet til modellen
  w.block({ min: [-1.4, z - .8], max: [1.85, z + .62] });
  // En krakk som er skjøvet litt til siden.
  w.cyl({ r1: .21, r2: .2, h: .05, seg: 28, pos: [1.0, .66, 1.95], color: RØD, rough: .5 });
  const k = w.instances({ shape: 'cyl', count: 4, color: TRE2 });
  for (let i = 0; i < 4; i++) { const v = i * 1.571 + .6; k.at(i, { pos: [1 + Math.cos(v) * .17, .32, 1.95 + Math.sin(v) * .17], size: [.035, .66, .035], rot: [Math.sin(v) * .14, 0, -Math.cos(v) * .14] }); }
  w.block({ x: 1, z: 1.95, r: .3 });
}

function tape(w) {                                        // et rom i full størrelse, merket opp med teip på gulvet
  const s = [[-3.3, -1.1, 3.3, -1.1], [-3.3, -1.1, -3.3, 3.1], [3.3, -1.1, 3.3, 3.1], [-3.3, 3.1, -.6, 3.1], [.6, 3.1, 3.3, 3.1], [-3.3, 1.2, -2.2, 1.2]], b = bue(-.6, 3.1, 1.2, -1.571, 0), h = [];
  for (let i = 1; i < b.length; i += 2) h.push([...b[i - 1], ...b[i]]);
  const t = w.instances({ shape: 'box', count: s.length + h.length + 1, color: RØD });
  [...s, ...h, [-.6, 3.1, -.6, 1.9]].forEach(([a, b, c, d], i) => t.at(i, { pos: [(a + c) / 2, .004, (b + d) / 2], size: [Math.hypot(c - a, d - b) + (i < s.length ? .06 : 0), .006, .055], rot: [0, -Math.atan2(d - b, c - a), 0] }));
}

function vinkelhake(w, o) {                                // en rettvinklet trekant med hull, tegnet som et bånd
  const y = [[0, 0], [1, 0], [0, .6]], i = [[.14, .1], [.68, .1], [.14, .42]], p = [], f = [];
  for (const z of [0, .02]) for (const r of [y, i]) for (const [a, b] of r) p.push(a - .4, b - .25, z);
  for (let k = 0; k < 3; k++) { const n = (k + 1) % 3; f.push(6 + k, 6 + n, 9 + k, 6 + n, 9 + n, 9 + k, k, n, 6 + k, n, 6 + n, 6 + k); }
  return w.mesh({ positions: p, indices: f, double: true, flat: true, rough: .25, ...o });
}

// ---------- blyanten som tegner ----------
function bue(x, y, r, a, b) { const n = 14; return Array.from({ length: n + 1 }, (_, i) => { const v = a + (b - a) * i / n; return [x + Math.cos(v) * r, y + Math.sin(v) * r]; }); }
function del(plan) {                                      // del en tegning i BITER like lange streker
  const seg = []; let sum = 0;
  for (const s of plan) for (let i = 1; i < s.length; i++) { const [a, b] = s[i - 1], [c, d] = s[i], l = Math.hypot(c - a, d - b); if (l > 1e-6) { seg.push([a, b, c, d, l]); sum += l; } }
  const ut = []; let igjen = BITER;
  seg.forEach((s, i) => { const n = Math.max(1, Math.min(igjen - (seg.length - 1 - i), Math.round(s[4] / sum * BITER))); for (let k = 0; k < n && ut.length < BITER; k++) { const p = k / n, q = (k + 1) / n; ut.push([mix(s[0], s[2], p), mix(s[1], s[3], p), mix(s[0], s[2], q), mix(s[1], s[3], q)]); } igjen = BITER - ut.length; });
  return ut;
}
function tegn(dt) {
  const s = STREKER[plan], før = Math.floor(gått); gått += dt * 13;
  const nå = Math.floor(gått), slutt = s.length + 60;     // en pause når tegningen er ferdig
  for (let i = før; i < Math.min(nå, s.length); i++) { const [a, b, c, d] = s[i], l = Math.hypot(c - a, d - b); strek.at(i, { pos: [(a + c) / 2, (b + d) / 2 - .03, .0455], size: [l + .01, .013, .003], rot: [0, 0, Math.atan2(d - b, c - a)] }); }
  if (gått < s.length) { const [a, b, c, d] = s[Math.floor(gått)], f = gått % 1; blyant.pos(mix(a, c, f), mix(b, d, f) - .03, .05); blyant.rot(.95 + .05 * Math.sin(gått * 1.7), 0, -.5 + .06 * Math.sin(gått * 1.1)); }
  else blyant.pos(mix(blyant.p[0], .84, Math.min(1, dt * 4)), mix(blyant.p[1], -.36, Math.min(1, dt * 4)), .06);
  if (gått > slutt) { for (let i = 0; i < BITER; i++) strek.at(i, { size: 0 }); gått = 0; plan = (plan + 1) % STREKER.length; }
}

// ---------- hyllene med de seks malene i miniatyr ----------
function hyller(w) {
  const lag = [stille, bølgen, ringen, skiva, klokkene, fluene], navn = ['Det stille rommet', 'Bølgen', 'Ringen', 'Dreieskiva', 'Klokkespillet', 'Ildfluene'];
  let n = 0;
  for (const side of [-1, 1]) {
    const x = side * 7.05;
    // Midten av veggen er fri, for der kan det komme en dør. Hyllene står på hver side av den.
    for (const [z, b] of [[-3.55, 3.6], [3.05, 2.2]]) {
      const bredde = b, midt = z;
      w.box({ size: [.78, .06, bredde], pos: [x, HYLLE - .03, midt], color: TRE, rough: .55 });
      w.box({ size: [.05, .12, bredde - .2], pos: [side * 7.44, HYLLE - .12, midt], color: TRE2 });
      for (const dz of [-bredde / 2 + .25, bredde / 2 - .25]) w.box({ size: [.6, .06, .06], pos: [x + side * .06, HYLLE - .22, midt + dz], rot: [0, 0, side * -.45], color: TRE2 });
      w.block({ min: [Math.min(x - .42, x + .42), midt - bredde / 2], max: [Math.max(x - .42, x + .42), midt + bredde / 2] });
      for (const dz of bredde > 3 ? [-.86, .86] : [0]) {
        // En miniatyr: gulv og to vegger, åpen mot den som ser. Lokalt ser modellen mot +z.
        const g = w.group({ pos: [x - side * .02, HYLLE, midt + dz], rot: [0, -side * Math.PI / 2, 0] }), i = n++;
        const P = o => ({ ...o, parent: g });
        lag[i](w, P);
        w.box(P({ size: [1.24, 1, .72], pos: [0, .5, 0], opacity: 0.001, color: GIPS, onClick: () => { w.say('«' + navn[i] + '» er en mal. Du finner den under Maler.'); if (vent <= 0) vent = 1.4; } }));
        w.box(P({ size: [.62, .1, .012], pos: [0, -.035, .378], color: PAPIR })); w.text(P({ text: navn[i], size: .06, align: 'center', max: .6, font: 'hand', pos: [0, -.035, .388], color: BLEKK }));
      }
    }
  }
  // To rom som bare er begynt på: reisverk uten vegger, over den lange hylla.
  for (const side of [-1, 1]) {
    const x = side * 7.12, y = 2.55, z = -3.55;
    w.box({ size: [.62, .05, 3.6], pos: [x, y - .025, z], color: TRE, rough: .55 });
    for (const dz of [-1.5, 1.5]) w.box({ size: [.45, .05, .05], pos: [x + side * .08, y - .18, z + dz], rot: [0, 0, side * -.45], color: TRE2 });
    reisverk(w, x, y, z + (side < 0 ? -.8 : .7), side < 0 ? 0 : 1);
    const b = w.instances({ shape: 'box', count: 9 }), f = [RØD, BLÅ, GUL, GRØNN, '#e8e2d2', BLEKK];           // bøker og mapper
    for (let i = 0, p = 0; i < 9; i++) { const t = .05 + (i * 7 % 4) * .018, h = .3 + (i * 5 % 3) * .05; b.at(i, { pos: [x, y + h / 2, z + (side < 0 ? .5 : -1.4) + p], size: [.26, h, t], color: f[(i * 5) % 6], rot: [i === 8 ? -.2 : 0, 0, 0] }); p += t + .008; }
  }
}
function skall(w, P, gulv, vegg) { w.box(P({ size: [1.2, .04, .66], pos: [0, .02, 0], color: gulv })); w.box(P({ size: [1.2, .66, .025], pos: [0, .37, -.32], color: vegg })); w.box(P({ size: [.025, .66, .64], pos: [-.588, .37, 0], color: vegg })); }
function stille(w, P) {
  skall(w, P, '#a87d52', '#b9cbb6');
  w.cyl(P({ r: .17, h: .02, seg: 24, pos: [0, .17, .02], color: '#6b4630' })); w.cyl(P({ r1: .03, r2: .08, h: .13, pos: [0, .1, .02], color: '#59392a' }));
  w.lathe(P({ points: [[.005, 0], [.03, 0], [.045, .03], [.02, .09], [.025, .11]], seg: 16, pos: [-.03, .18, .02], color: '#b5533c', double: true }));
  const l = w.sphere(P({ r: .07, pos: [.13, .5, -.02], scale: [1, .8, 1], color: '#ffe3b0', glow: 1.4 })); w.cyl(P({ r: .002, h: .15, pos: [.13, .62, -.02], color: BLEKK }));
  liv.push(t => l.glow(1.3 + .25 * Math.sin(t * .8)));
}
function bølgen(w, P) {
  skall(w, P, '#5d7a7c', '#a3c9ca'); const n = 11, h = w.instances(P({ shape: 'box', count: n * n }));
  liv.push(t => { for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = (a - 5) * .045, z = (b - 5) * .045, y = .12 + .06 * Math.sin(x * 9 + t * 1.3) * Math.cos(z * 8 - t); h.at(a * n + b, { pos: [x + .04, .04 + y / 2, z], size: [.017, y, .017], color: y > .135 ? '#d3a869' : y > .1 ? '#6fa3a0' : '#2f7f86' }); } });
}
function ringen(w, P) {
  skall(w, P, '#d2b27c', '#cb8f56'); const n = 20, h = w.instances(P({ shape: 'cyl', count: n }));
  for (let i = 0; i < n; i++) { const v = i / n * 6.283, y = .1 + .13 * (1 + Math.sin(v * 2 + 1)); h.at(i, { pos: [Math.sin(v) * .22 + .03, .04 + y / 2, Math.cos(v) * .22], size: [.036, y, .036], color: hsl(28 + y * 40, .6, .4 + y * .7) }); }
  w.cyl(P({ r: .04, h: .07, pos: [.03, .075, 0], color: '#8a6a4b' }));
}
function skiva(w, P) {
  skall(w, P, '#8e8a7d', '#d8c48f'); w.cyl(P({ r1: .11, r2: .11, h: .014, seg: 24, pos: [0, .16, 0], color: '#6f5642' })); w.cyl(P({ r1: .035, r2: .07, h: .12, pos: [0, .1, 0], color: '#54412f' }));
  const k = w.lathe(P({ points: [[.005, 0], [.045, 0], [.085, .07], [.08, .13], [.035, .2], [.03, .23], [.05, .26]], seg: 20, pos: [0, .167, 0], color: '#3f7d6b', rough: .4, double: true, flat: true }));
  liv.push(t => k.rot(0, t * .9, 0));
}
function klokkene(w, P) {
  skall(w, P, '#a98a66', '#b7a3d4'); const s = i => { const v = (.5 - i / 8) * 1.5; return [-Math.sin(v) * .42, .5, .2 - Math.cos(v) * .42]; }; w.tube(P({ points: Array.from({ length: 9 }, (_, i) => s(i)), r: .008, color: '#6d5238' }));
  for (const i of [0, 8]) { const p = s(i); w.cyl(P({ r: .008, h: .47, pos: [p[0], .27, p[2]], color: '#6d5238' })); }
  const r = w.instances(P({ shape: 'cyl', count: 9, metal: .5, rough: .3 })); for (let i = 0; i < 9; i++) r.at(i, { color: hsl(262 + i * 16, .34, .6) });
  liv.push(t => { for (let i = 0; i < 9; i++) { const p = s(i), l = .3 - i * .018, a = .09 * Math.sin(t * 1.6 + i * .7); r.at(i, { pos: [p[0], .47 - l / 2, p[2] + a * l / 2], size: [.022, l, .022], rot: [-a, 0, 0] }); } });
}
function fluene(w, P) {
  w.box(P({ size: [1.2, .04, .66], pos: [0, .02, 0], color: '#5f7a4c' })); w.box(P({ size: [1.2, .66, .025], pos: [0, .37, -.32], color: '#e0a582' })); w.box(P({ size: [1.2, .3, .02], pos: [0, .56, -.305], color: '#5a7490' }));
  const s = w.instances(P({ shape: 'blade', count: 90 })); for (let i = 0; i < 90; i++) s.at(i, { pos: [(w.random() - .5) * 1.1, .04, -.28 + w.random() * .56], size: [.014, .07 + w.random() * .1, .014], rot: [0, w.random() * 6, 0], color: hsl(80 + w.random() * 30, .33, .3 + w.random() * .14) });
  const l = w.instances(P({ shape: 'sphere', count: 7, color: '#ffe08a', glow: 2.6 }));
  liv.push(t => { for (let i = 0; i < 7; i++) l.at(i, { pos: [.46 * Math.sin(t * .31 * (1 + i * .13) + i * 2), .26 + .1 * Math.sin(t * .8 + i), .2 * Math.cos(t * .4 + i * 1.7)], size: .022 + .008 * Math.sin(t * 4 + i) }); });
}
function reisverk(w, x, y, z, slag) {                      // stolper og sperrer i lekter, uten vegger
  const biter = [], L = 1.1, B = .44, H = .46, s = .022;
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) biter.push([[x + k * B / 2, y + H / 2, z - L / 2 + i * L / 4], [s, H, s], [0, 0, 0]]);
  for (const k of [-1, 1]) for (const h of [s / 2, H]) biter.push([[x + k * B / 2, y + h, z], [s, s, L + s], [0, 0, 0]]);
  if (slag) for (let i = 0; i < 5; i++) for (const k of [-1, 1]) biter.push([[x + k * B / 4, y + H + .1, z - L / 2 + i * L / 4], [B / 2 + .07, s, s], [0, 0, -k * .74]]);
  else for (let i = 0; i < 3; i++) biter.push([[x, y + H, z - L / 2 + i * L / 4], [B, s, s], [0, 0, 0]]);
  if (slag) biter.push([[x, y + H + .205, z], [s, s, L + .1], [0, 0, 0]]);
  const h = w.instances({ shape: 'box', count: biter.length, color: '#dcb988' }); biter.forEach(([pos, size, rot], i) => h.at(i, { pos, size, rot }));
}

// ---------- verktøy ----------
function verktøytavle(w) {                                 // på nordveggen, til høyre for midten
  const X = 4.35, Z = -6.44, Y = 2.2;
  w.box({ size: [4.4, 1.9, .05], pos: [X, Y, Z], color: '#dcc7a2', rough: .9 });
  const hull = w.instances({ shape: 'disc', count: 21 * 9, color: '#a98f67' }); for (let i = 0; i < 189; i++) hull.at(i, { pos: [X - 2 + (i % 21) * .2, Y - .8 + Math.floor(i / 21) * .2, Z + .027], size: [.022, .022, 1] });
  const z = Z + .08, T = (dx, dy, o) => ({ ...o, pos: [X + dx, Y + dy, z + (o.dz || 0)] });
  for (const [dx, l] of [[-1.85, .62], [-1.5, .5]]) { w.box(T(dx, -.12, { size: [.045, l, .035], color: TRE2 })); w.box(T(dx, -.12 + l / 2, { size: [.24, .085, .07], color: '#59646c', metal: .6, rough: .4 })); w.box(T(dx + .1, -.12 + l / 2, { size: [.07, .11, .09], color: '#3e484f', metal: .6, rough: .4 })); }       // hammere
  const sag = [[-.35, .1], [.55, .02], [.55, -.1], [-.35, -.2]], sp = []; for (const d of [0, .012]) for (const [a, b] of sag) sp.push(a, b, d);
  w.mesh({ positions: sp, indices: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6], double: true, flat: true, pos: [X - .55, Y + .48, z], rot: [0, 0, -.06], color: '#b9c3c8', metal: .55, rough: .35 });
  w.torus({ r: .1, tube: .035, pos: [X - 1.02, Y + .47, z], scale: [.8, 1.15, 1], color: RØD, rough: .45 });
  [.34, .29, .38, .25, .31].forEach((l, i) => { const x = -.95 + i * .19; w.cyl(T(x, -.12 + .06, { r1: .026, r2: .02, h: .16, color: [RØD, GUL, BLÅ, GRØNN, RØD][i], rough: .4 })); w.cyl(T(x, -.14 - l / 2 + .04, { r: .009, h: l, color: '#aab4ba', metal: .7, rough: .3 })); });      // skrujern
  for (const [dx, r] of [[.42, .2], [.98, .15]]) { w.torus({ r, tube: .02, pos: [X + dx, Y - .1, z], color: BLÅ, rough: .4 }); w.cyl(T(dx, -.1 - r, { r: .035, h: .06, color: '#3e484f' })); }          // tvinger
  vinkelhake(w, { pos: [X + 1.55, Y + .3, z], scale: .95, color: '#e9b44a' });
  w.box(T(1.02, .72, { size: [1.9, .07, .018], color: '#f0d9a8' })); w.box(T(1.6, -.42, { size: [.5, .075, .05], color: GUL })); w.capsule({ r: .02, h: .07, pos: [X + 1.6, Y - .42, z + .02], rot: [0, 0, Math.PI / 2], color: '#c9f0a8', glow: .5 });                 // målestav og vater
  for (let i = 0; i < 3; i++) w.torus({ r: .085 - i * .008, tube: .022, pos: [X - 1.7 + i * .3, Y - .66, z], color: [GRØNN, '#e8e2d2', RØD][i] });     // teip
}
function arbeidsbenk(w) {                                  // under tavla
  const X = 4.35, Z = -5.95;
  w.box({ size: [4.4, .09, .86], pos: [X, .92, Z], color: TRE, rough: .5 }); w.box({ size: [4.2, .05, .7], pos: [X, .3, Z], color: TRE2 });
  for (const x of [-2.05, 2.05]) for (const z of [-.33, .33]) w.box({ size: [.1, .9, .1], pos: [X + x, .45, Z + z], color: TRE2 });
  w.block({ min: [X - 2.25, Z - .5], max: [X + 2.25, Z + .48] });
  // Malingsbokser med farge på lokket, og et glass med pensler.
  [RØD, GUL, BLÅ, GRØNN, '#8a6fb0', '#e7895f'].forEach((c, i) => { const x = X - 1.85 + (i % 3) * .3 + (i > 2 ? .12 : 0), y = .965 + (i > 2 ? .22 : 0) + .1; if (i < 5) { w.cyl({ r: .12, h: .2, seg: 24, pos: [x, y, Z - .1], color: '#c9ced1', metal: .5, rough: .4 }); w.cyl({ r: .123, h: .075, seg: 24, pos: [x, y, Z - .1], color: c }); w.cyl({ r: .105, h: .012, seg: 24, pos: [x, y + .102, Z - .1], color: c, rough: .3 }); } });
  w.cyl({ r: .09, h: .2, seg: 20, pos: [X - .75, 1.065, Z - .05], color: '#a9c7cc', opacity: .6, rough: .1 });
  const p = w.instances({ shape: 'cyl', count: 12 }); for (let i = 0; i < 6; i++) { const a = i * 1.05, rx = Math.cos(a) * .16, rz = Math.sin(a) * .16, b = [X - .75 + Math.cos(a) * .035, 1.2, Z - .05 + Math.sin(a) * .035]; p.at(i * 2, { pos: b, size: [.013, .36, .013], rot: [rz, 0, -rx], color: [TRE2, RØD, BLÅ][i % 3] }); p.at(i * 2 + 1, { pos: [b[0] + rx * .2, 1.4, b[2] + rz * .2], size: [.026, .07, .026], rot: [rz, 0, -rx], color: [GUL, GRØNN, '#e7895f'][i % 3] }); }
  // En hustype under arbeid: vegger i papp og et tak på vei ned.
  const g = w.group({ pos: [X + .55, .965, Z], rot: [0, -.35, 0] }), P = o => ({ ...o, parent: g, color: o.color || '#e4d6bb' });
  w.box(P({ size: [.9, .02, .6], pos: [0, .01, 0], color: GRØNN })); w.box(P({ size: [.6, .3, .015], pos: [0, .17, -.18] })); w.box(P({ size: [.015, .3, .36], pos: [-.3, .17, 0] })); w.box(P({ size: [.015, .3, .36], pos: [.3, .17, 0] }));
  w.box(P({ size: [.21, .3, .015], pos: [-.195, .17, .18] })); w.box(P({ size: [.21, .3, .015], pos: [.195, .17, .18] })); w.box(P({ size: [.18, .08, .015], pos: [0, .28, .18] }));
  const dør = w.group(P({ pos: [-.09, .02, .185] })); w.box({ size: [.17, .21, .012], pos: [.085, .105, 0], color: RØD, parent: dør });
  const tak = w.group(P({ pos: [0, .34, 0] })); for (const k of [-1, 1]) w.box({ size: [.7, .015, .27], pos: [0, .075, k * .11], rot: [k * .62, 0, 0], color: BLÅ, parent: tak });
  liv.push(t => { dør.rot(0, -.7 - .6 * Math.sin(t * .7), 0); tak.pos(0, .37 + .05 * (1 + Math.sin(t * .9)), 0); });
  // Skrustikke og spon.
  w.box({ size: [.3, .12, .16], pos: [X + 1.75, 1.03, Z + .2], color: BLÅ, rough: .4 }); w.box({ size: [.07, .2, .22], pos: [X + 1.66, 1.12, Z + .2], color: '#59646c', metal: .5 }); w.box({ size: [.07, .2, .22], pos: [X + 1.84, 1.12, Z + .2], color: '#59646c', metal: .5 }); w.cyl({ r: .012, h: .3, pos: [X + 1.98, 1.06, Z + .2], rot: [0, 0, .25], color: '#aab4ba', metal: .7 });
  const spon = w.instances({ shape: 'box', count: 40 }); for (let i = 0; i < 40; i++) spon.at(i, { pos: [X - 2 + w.random() * 4, .004, Z + .55 + w.random() * .9], size: [.02 + w.random() * .05, .006, .012], rot: [0, w.random() * 6, 0], color: i % 2 ? '#ead0a2' : '#d9b27c' });
}
function papirtønne(w) {                                   // nordvest: tegneskap, ruller og en oppslagstavle
  const X = -4.5, Z = -5.95;
  w.box({ size: [2.7, .8, .8], pos: [X, .42, Z], color: '#7f9aa3', rough: .5 }); w.box({ size: [2.8, .05, .88], pos: [X, .845, Z], color: TRE, rough: .5 });
  for (let i = 0; i < 6; i++) { w.box({ size: [2.56, .105, .02], pos: [X, .115 + i * .125, Z + .405], color: '#90abb3', rough: .5 }); for (const k of [-.7, .7]) w.box({ size: [.2, .025, .02], pos: [X + k, .125 + i * .125, Z + .425], color: '#eef0ea', metal: .3 }); }
  w.block({ min: [X - 1.45, Z - .5], max: [X + 1.45, Z + .48] });
  const stabel = w.instances({ shape: 'box', count: 7 }); for (let i = 0; i < 7; i++) stabel.at(i, { pos: [X - .55 + (i % 3) * .02, .876 + i * .007, Z + (i % 2) * .02], size: [1, .005, .66], rot: [0, (i * 37 % 11 - 5) * .02, 0], color: i % 3 ? PAPIR : '#dfe9ea' });
  const ruller = w.instances({ shape: 'cyl', count: 9 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .035 * Math.sqrt(i); ruller.at(i, { pos: [X - 2.15 + Math.cos(a) * r * 1.3, .72 + (i % 3) * .06, Z + .1 + Math.sin(a) * r * 1.3], size: [.075, 1.1 + (i % 4) * .1, .075], rot: [Math.sin(a) * .1, 0, -Math.cos(a) * .1], color: [PAPIR, '#cfe0e6', '#f0e4c8', PAPIR][i % 4] }); }
  w.cyl({ r1: .27, r2: .24, h: .6, seg: 24, pos: [X - 2.15, .3, Z + .1], color: TRE2, open: true, double: true }); for (const y of [.12, .5]) w.torus({ r: .262, tube: .014, pos: [X - 2.15, y, Z + .1], rot: [Math.PI / 2, 0, 0], color: '#59646c' }); w.block({ x: X - 2.15, z: Z + .1, r: .4 });
  // Oppslagstavla viser de tre tegningene ferdige, på blåpapir.
  w.box({ size: [3, 1.5, .05], pos: [X + .1, 2.3, -6.44], color: '#c39a69', rough: .95 });
  STREKER.forEach((s, i) => {
    const g = w.group({ pos: [X - .85 + i * .95, 2.3 + (i % 2 ? .1 : -.06), -6.4], rot: [0, 0, [.04, -.03, .025][i]] });
    w.box({ size: [.86, .66, .006], color: ['#2f5f92', PAPIR, '#2f5f92'][i], parent: g }); w.sphere({ r: .02, pos: [0, .29, .015], color: RØD, parent: g });
    const h = w.instances({ shape: 'box', count: s.length, color: i % 2 ? BLEKK : '#eaf2f8', parent: g }); s.forEach(([a, b, c, d], k) => h.at(k, { pos: [(a + c) * .26, (b + d) * .26 - .01, .005], size: [Math.hypot(c - a, d - b) * .52 + .003, .0055, .002], rot: [0, 0, Math.atan2(d - b, c - a)] }));
  });
}

// En plantegning som bilde, 96 × 96 punkter. Avstanden fra midten til veggen følger tallrekken i tingen.
function arbeidstegning(thing) {
  const N = 96, d = new Uint8Array(N * N * 3), r = resample(norm(thing.as('series')), 32), ink = rgb(thing.as('color')).map(v => v * .7);
  const mål = Array.from({ length: 129 }, (_, i) => { const k = i / 4, a = Math.floor(k) % 32, f = k - Math.floor(k); return 20 + 20 * mix(r[a], r[(a + 1) % 32], f); });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let c = x % 8 === 0 || y % 8 === 0 ? [216, 228, 232] : [250, 249, 243];
    const dx = x - 47.5, dy = y - 47.5, q = Math.hypot(dx, dy), v = (Math.atan2(dx, -dy) / 6.2832 + 1) % 1, vegg = mål[Math.floor(v * 128)], dør = Math.abs(dx) < 6 && dy > 0;
    if (Math.abs(q - vegg) < 1.6 && !dør) c = ink; else if (q < vegg - 1.6 && c[0] > 240) c = [255, 255, 255];
    if (Math.abs(q - 6) < .8) c = [207, 63, 43];
    d.set(c.map(Math.round), (y * N + x) * 3);
  }
  return { w: N, h: N, d };
}
