// Maler: små, ferdige rom som hver lærer bort én idé. Verkstedet viser dem, og Claude får to av dem som eksempel.
// Kodene er vanlig tekst (String.raw), akkurat slik en besøkende ser dem i kodefanen.
const forste = String.raw`// Et rom er én fil som kaller room({...}) én gang. Alt du bygger, går gjennom w.
let vase, lampe, lys, tent = true;

room({
  id: 'stille-rom',                 // små bokstaver og bindestrek, ulikt alle andre rom
  name: 'Det stille rommet',        // står på døra
  about: 'Et bord, en vase og en lampe du kan slukke.',
  size: [9, 4, 10],                 // bredde, høyde og dybde i meter
  accent: '#b5533c',                // fargen på døra

  setup(w) {
    // 1. Stemningen: himmel, lys, gulv, vegger og tak.
    w.env({
      sky: ['#cfdde2', '#f3e7d3'], ambient: ['#ffeeda', 0.7],
      sun: { dir: [-0.5, 1, 0.6], color: '#ffe2b8', intensity: 1.3 },
      floor: { kind: 'wood', color: '#a87d52' }, walls: { kind: 'plaster', color: '#dfe3da' }, ceiling: { color: '#f2f0e8' },
    });

    // 2. Et rundt teppe og et lavt bord midt i det første blikket fra døra.
    //    Plass er [x, y, z]: x mot høyre, y opp, og −z er innover i rommet.
    w.disc({ r: 2.1, pos: [0, 0.01, -1.5], rot: [-Math.PI / 2, 0, 0], color: '#7d8f84' });
    w.cyl({ r1: 0.95, r2: 0.9, h: 0.07, seg: 40, pos: [0, 0.5, -1.5], color: '#6b4630', rough: 0.5 });
    w.cyl({ r1: 0.18, r2: 0.42, h: 0.47, pos: [0, 0.235, -1.5], color: '#59392a' });
    w.block({ x: 0, z: -1.5, r: 1.1 });   // så ingen går gjennom bordet

    // 3. En dreid vase: punktene er [radius, høyde] fra bunnen og opp.
    vase = w.lathe({
      points: [[0.01, 0], [0.13, 0], [0.2, 0.12], [0.19, 0.25], [0.08, 0.4], [0.07, 0.47], [0.1, 0.52]],
      seg: 32, pos: [-0.2, 0.535, -1.5], color: '#b5533c', rough: 0.35, double: true,
    });
    // En gren er et rør gjennom noen punkter. Bladene er mange like ting, altså instances.
    w.tube({ points: [[-0.2, 0.7, -1.5], [-0.16, 1.2, -1.5], [0, 1.55, -1.56], [0.28, 1.8, -1.6]], r: 0.012, color: '#4a3b2c' });
    const blader = w.instances({ shape: 'sphere', count: 26 });
    for (let i = 0; i < 26; i++) {
      const k = i / 25;
      blader.at(i, {
        pos: [-0.17 + 0.46 * k * k + (w.random() - 0.5) * 0.22, 1.15 + 0.68 * k + (w.random() - 0.5) * 0.14, -1.53 + (w.random() - 0.5) * 0.24],
        size: [0.1, 0.028, 0.06], rot: [w.random(), w.random() * 6, w.random()], color: mixGrønn(w.random()),
      });
    }

    // 4. En lampe du kan klikke på. Lyset er en egen ting, og det kan være høyst fire av dem.
    w.cyl({ r: 0.008, h: 1.3, pos: [0.55, 3.35, -1.7], color: '#3a332c' });
    lampe = w.sphere({ r: 0.34, seg: 28, pos: [0.55, 2.4, -1.7], scale: [1, 0.8, 1], color: '#ffe3b0', glow: 1.4 });
    lys = w.light({ pos: [0.55, 2.2, -1.5], color: '#ffd9a0', intensity: 12, range: 9 });
    lampe.onClick(() => {
      tent = !tent;
      lampe.glow(tent ? 1.4 : 0.05);
      lys.set({ intensity: tent ? 12 : 0 });
    });
  },

  // Når noen legger fra seg en ting, får vasen fargen dens. thing.as('color') svarer alltid.
  receive(w, thing) {
    vase.color(thing.as('color'));
    w.say('Vasen tok fargen fra «' + thing.name + '».');
  },
});

function mixGrønn(k) { return hsl(85 + 40 * k, 0.28, 0.34 + 0.2 * k); }
`;

const bolge = String.raw`// Noe som beveger seg: update kjører rundt 60 ganger i sekundet mens noen er i rommet.
const N = 26, AVSTAND = 0.3;        // 26 × 26 pinner med 30 cm mellom
let pinner, ro = 0.35, mål = 0.35;

room({
  id: 'bolgen',
  name: 'Bølgen',
  about: 'Et gulv av trepinner som svarer når du kommer nær.',
  size: [12, 5, 14],
  accent: '#2f7f86',

  setup(w) {
    w.env({
      sky: ['#b9d3d6', '#f0eadb'], ambient: ['#f4f1e6', 0.75], sun: { dir: [0.7, 1, 0.3], color: '#ffe9c9', intensity: 1.5 },
      floor: { kind: 'stone', color: '#8b9593' }, walls: { kind: 'plaster', color: '#e6e4da' }, ceiling: { color: '#f3f1ea' },
    });
    // 676 pinner er ett objekt med instances. Det er mye raskere enn 676 bokser.
    pinner = w.instances({ shape: 'box', count: N * N, rough: 0.6, pos: [0, 0, -1.5] });
    w.box({ size: [N * AVSTAND + 0.5, 0.16, N * AVSTAND + 0.5], pos: [0, 0.08, -1.5], color: '#4d3b2d' });
    const halv = N * AVSTAND / 2 + 0.35;
    w.block({ min: [-halv, -1.5 - halv], max: [halv, -1.5 + halv] });
    w.slider({ label: 'Uro', min: 0.05, max: 1, value: ro, step: 0.05, width: 1.4, pos: [-4.9, 1.2, 4.2], rot: [0, 0.7, 0], onChange: v => { mål = v; } });
  },

  // t er tiden i sekunder, dt er tiden siden forrige bilde. Bruk t, så går alt like fort på alle maskiner.
  update(w, t, dt) {
    ro = mix(ro, mål, clamp(dt * 2, 0, 1));                    // glir mykt mot det nye målet
    const px = w.player.x, pz = w.player.z + 1.5;              // hvor du står, sett fra midten av bølgen
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      const x = (a - (N - 1) / 2) * AVSTAND, z = (b - (N - 1) / 2) * AVSTAND;
      const nær = Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / 5);      // 1 rett ved deg, 0 langt unna
      const bølge = Math.sin(x * 1.1 + t * 1.3) * Math.cos(z * 0.9 - t);
      const h = 0.75 + ro * 0.6 * bølge + 0.7 * nær;
      const k = clamp((h - 0.3) / 1.5, 0, 1);
      pinner.at(a * N + b, { pos: [x, 0.16 + h / 2, z], size: [0.11, h, 0.11], color: FARGER[Math.round(k * 20)] });
    }
  },

  receive(w, thing) {
    // Hvor urolig er tallrekken i tingen? Snittet av hoppene mellom naboer, fra 0 til 1.
    const s = norm(thing.as('series'));
    let hopp = 0;
    for (let i = 1; i < s.length; i++) hopp += Math.abs(s[i] - s[i - 1]);
    mål = clamp(0.1 + 2.5 * hopp / (s.length - 1), 0.05, 1);
    w.say('«' + thing.name + '» gir ' + Math.round(mål * 100) + ' % uro.');
  },
});

// Fargene regnes ut én gang, ikke 676 ganger per bilde.
const FARGER = Array.from({ length: 21 }, (_, i) => hsl(186 - i * 7.4, 0.42, 0.3 + i * 0.022));
`;

const ringen = String.raw`// Ta imot en ting: receive kalles når noen legger noe fra seg her.
// Tingen kan være et tall, en tekst, et bilde, hva som helst. as('series') gir alltid en tallrekke.
const N = 48;
let søyler, skilt, nå = new Array(N).fill(0), mål = [], farge = '#d08a3e';

room({
  id: 'ringen',
  name: 'Ringen',
  about: 'Legg fra deg en ting og se formen på tallene i den.',
  size: [14, 6, 14],
  accent: '#d08a3e',

  setup(w) {
    w.env({
      sky: ['#9db7c9', '#f2dfc4'], ambient: ['#fbefdf', 0.7], sun: { dir: [-0.6, 0.8, 0.5], color: '#ffd9a8', intensity: 1.6 },
      floor: { kind: 'sand', color: '#d9c4a0' }, walls: { kind: 'brick', color: '#c2a37e' }, ceiling: null,
    });
    w.disc({ r: 4.6, pos: [0, 0.012, -1], rot: [-Math.PI / 2, 0, 0], color: '#efe3cb' });
    søyler = w.instances({ shape: 'cyl', count: N, rough: 0.55 });
    w.cyl({ r1: 0.5, r2: 0.62, h: 0.8, pos: [0, 0.4, -1], color: '#8a6a4b' });      // her legger du tingen
    w.torus({ r: 0.5, tube: 0.035, pos: [0, 0.81, -1], rot: [Math.PI / 2, 0, 0], color: '#d08a3e', glow: 0.6 });
    w.block({ x: 0, z: -1, r: 0.8 });
    skilt = w.text({ text: 'Eksempel: et døgn med temperatur', size: 0.2, align: 'center', max: 6, font: 'serif', pos: [0, 3.5, -6.9], color: '#4a3524' });
    // Rommet skal leve før noen gjør noe, så vi starter med tall som er merket som eksempel.
    vis(Array.from({ length: 24 }, (_, i) => 11 - 6 * Math.cos((i - 3) / 24 * 2 * Math.PI)), farge);
  },

  update(w, t, dt) {
    const k = 1 - Math.exp(-dt * 3), lys = toHsl(farge);
    for (let i = 0; i < N; i++) {
      nå[i] = mix(nå[i], mål[i], k);                           // vokser mykt mot det nye målet
      const v = i / N * 2 * Math.PI, h = 0.25 + 2.6 * nå[i] + 0.04 * Math.sin(t * 1.5 + i * 0.5);
      søyler.at(i, { pos: [Math.sin(v) * 3.7, h / 2, -1 - Math.cos(v) * 3.7], size: [0.3, h, 0.3], color: hsl(lys[0], lys[1] * 0.8, 0.32 + 0.36 * nå[i]) });
    }
  },

  receive(w, thing) {
    const s = thing.as('series');
    farge = thing.as('color');
    vis(s, farge);
    skilt.text(thing.name + ', ' + s.length + ' tall');
    // Gi noe tilbake: den samme rekken, glattet. from: thing husker reisen tingen har hatt.
    const glatt = s.map((v, i) => (v + s[Math.max(0, i - 1)] + s[Math.min(s.length - 1, i + 1)]) / 3);
    w.thing({ name: 'Rolig ' + thing.name.slice(0, 40), facets: { series: glatt, color: farge }, pos: [1.2, 1.1, 0.6], from: thing });
  },
});

function vis(serie) { mål = resample(norm(serie), N); }
`;

const dreie = String.raw`// Lage en ting: w.thing({...}) lager noe du kan bære med deg til alle andre rom.
let krukke, laget = [];
const valg = { mage: 0.75, hals: 0.3, bølge: 0.15 };
const FARGE = '#3f7d6b';               // samme farge som døra

room({
  id: 'dreieskiva',
  name: 'Dreieskiva',
  about: 'Form en krukke og ta den med deg ut.',
  size: [10, 4.5, 11],
  accent: '#3f7d6b',

  setup(w) {
    w.env({
      sky: ['#c5d6d0', '#efe6d6'], ambient: ['#f6f2e8', 0.8], sun: { dir: [0.5, 1, 0.7], color: '#fff0d6', intensity: 1.3 },
      floor: { kind: 'tile', color: '#b9b2a2' }, walls: { kind: 'plaster', color: '#e9e4d8' }, ceiling: { color: '#f5f2ea' },
    });
    // Skiva og foten.
    w.cyl({ r1: 0.75, r2: 0.75, h: 0.08, seg: 40, pos: [0, 0.86, -1.6], color: '#6f5642', rough: 0.4 });
    w.cyl({ r1: 0.22, r2: 0.4, h: 0.82, pos: [0, 0.41, -1.6], color: '#54412f' });
    w.block({ x: 0, z: -1.6, r: 0.95 });

    // lathe(profil) gir en form {p, i}: punkter og trekanter. Den kan både tegnes og bæres.
    const f = lathe(profil());
    krukke = w.mesh({ positions: f.p, indices: f.i, pos: [0, 1.5, -1.6], scale: 1.15, color: FARGE, rough: 0.4 });

    // Tre skyvere. Hver endrer én verdi og former krukka på nytt.
    const skyver = (label, felt, x) => w.slider({
      label, min: 0, max: 1, value: valg[felt], step: 0.01, width: 0.9, pos: [x, 0.95, -0.3], rot: [-0.5, 0, 0],
      onChange: v => { valg[felt] = v; form(); },
    });
    skyver('Mage', 'mage', -1.1); skyver('Hals', 'hals', 0); skyver('Bølger', 'bølge', 1.1);
    w.button({ label: 'Ta den med', pos: [0, 0.62, -0.2], rot: [-0.3, 0, 0], color: FARGE, onClick: () => lag(w) });
  },

  update(w, t) { krukke.rot(0, t * 0.8, 0); },

  // En ting som legges her, gir profilen sin til krukka.
  receive(w, thing) {
    const s = resample(norm(thing.as('series')), 3);
    valg.mage = s[0]; valg.hals = s[1]; valg.bølge = s[2] * 0.6;
    form();
    lag(w, thing);
  },
});

// Radien fra bunn til topp, 24 tall mellom 0 og 1.
function profil() {
  return Array.from({ length: 24 }, (_, i) => {
    const y = i / 23, mage = Math.sin(Math.PI * Math.min(1, y * 1.35)) * valg.mage;
    const hals = 0.12 + 0.5 * valg.hals * Math.max(0, y - 0.6) * 2.5;
    return clamp(0.18 * (1 - y) + mage * 0.8 + hals + 0.12 * valg.bølge * Math.sin(y * 28), 0.03, 1);
  });
}
function form() { krukke.positions.set(lathe(profil()).p); krukke.touch('positions'); }

function lag(w, fra) {
  const p = profil();
  // Flere sider samtidig gjør tingen rikere: form for skulptur, rekke for musikk, farge for maling.
  laget.push(w.thing({ name: fra ? 'Krukke av ' + fra.name.slice(0, 40) : 'Krukke', facets: { shape: lathe(p), series: p, color: FARGE }, pos: [1.5, 1.2, 0.8], from: fra }));
  if (laget.length > 6) w.unthing(laget.shift());              // rydd, så rommet ikke fylles opp
  w.say('Krukka er din. Bær den med deg ut.');
}
`;

const klokker = String.raw`// Lyd: w.play spiller en melodi. En melodi er en liste med toner: [{ n: midi-tone, b: taktslag }].
// Tonen 60 er C midt på pianoet, og ett tall opp er én tangent. n: null er en pause.
const TONER = [60, 62, 64, 67, 69, 72, 74, 76, 79];        // fem toner per oktav, så alt klinger sammen
let rør = [], spilt = [], kø = [], neste = 0;

room({
  id: 'klokkespillet',
  name: 'Klokkespillet',
  about: 'Klikk på rørene, og ta med melodien du lager.',
  size: [11, 5, 12],
  accent: '#8a6fb0',

  setup(w) {
    w.env({
      sky: ['#c9c3dc', '#f6e6da'], ambient: ['#f5ecf2', 0.75], sun: { dir: [-0.4, 1, 0.5], color: '#ffe6cf', intensity: 1.4 },
      floor: { kind: 'wood', color: '#c3a784' }, walls: { kind: 'plaster', color: '#ddd6e2' }, ceiling: { color: '#efeaf0' },
    });
    // En buet bjelke med rør som henger i hver sin tråd.
    w.tube({ points: TONER.map((_, i) => sted(i, 3.15)), r: 0.05, color: '#6d5238' });
    for (const side of [0, TONER.length - 1]) { const p = sted(side, 1.6); w.cyl({ r: 0.05, h: 3.2, pos: p, color: '#6d5238' }); w.block({ x: p[0], z: p[2], r: 0.25 }); }
    TONER.forEach((n, i) => {
      const lengde = 1.7 - i * 0.11, heng = w.group({ pos: sted(i, 3.1), rot: [0, vinkel(i), 0] });
      w.cyl({ r: 0.006, h: 0.35, pos: [0, -0.17, 0], color: '#4a4048', parent: heng });
      const farge = hsl(262 + i * 16, 0.34, 0.6);
      const kropp = w.cyl({ r: 0.07, h: lengde, seg: 20, pos: [0, -0.34 - lengde / 2, 0], color: farge, metal: 0.55, rough: 0.28, parent: heng });
      rør.push({ n, heng, kropp, utslag: 0 });
      kropp.onClick(() => slå(w, i));
    });
    w.button({ label: 'Ta med melodien', pos: [0, 0.95, 0.6], rot: [-0.4, 0, 0], color: '#8a6fb0', onClick: () => taMed(w) });
  },

  update(w, t, dt) {
    // Melodien til en ting spilles tone for tone, så rørene svinger i takt.
    if (kø.length && t >= neste) { const tone = kø.shift(); neste = t + tone.b * 0.45; if (tone.n !== null) slå(w, nærmest(tone.n), true); }
    rør.forEach((r, i) => {
      r.utslag *= Math.exp(-dt * 0.9);                         // svinget dør ut av seg selv
      r.heng.rot(Math.sin(t * 5 + i) * (r.utslag * 0.16 + 0.008), vinkel(i), 0);
      r.kropp.glow(r.utslag * 0.8);
    });
  },

  receive(w, thing) {
    kø = thing.as('melody').slice(0, 32); neste = 0;
    w.say('Rørene spiller «' + thing.name + '».');
  },
});

function vinkel(i) { return (0.5 - i / (TONER.length - 1)) * 1.5; }
function sted(i, y) { const v = vinkel(i); return [-Math.sin(v) * 4, y, 1.6 - Math.cos(v) * 4]; }
// Fold tonen inn i de to oktavene vi har, og finn røret som ligger nærmest.
function nærmest(n) {
  const m = 60 + n % 12 + (n >= 72 ? 12 : 0);
  return TONER.reduce((best, x, i) => Math.abs(x - m) < Math.abs(TONER[best] - m) ? i : best, 0);
}

function slå(w, i, auto) {
  rør[i].utslag = 1;
  w.play([{ n: TONER[i], b: 1.5 }], { wave: 'bell', gain: 0.5, pos: sted(i, 2) });    // pos gjør at lyden kommer fra røret
  if (!auto) { spilt.push({ n: TONER[i], b: 0.5 }); if (spilt.length > 32) spilt.shift(); }
}
function taMed(w) {
  if (!spilt.length) return w.say('Klikk på noen rør først.');
  w.thing({ name: 'Melodi på ' + spilt.length + ' toner', facets: { melody: spilt, color: '#8a6fb0' }, pos: [1.2, 1.1, 1] });
  spilt = [];
}
`;

const ildfluer = String.raw`// Et lite spill: tilstand (hva som skjer nå), en klokke og en rekord som huskes til neste besøk.
const ANTALL = 9, TID = 30;
let fluer = [], tavle, knapp, spill = null, rekord = 0;     // spill er null når ingen spiller

room({
  id: 'ildfluene',
  name: 'Ildfluene',
  about: 'Fang så mange lys du klarer på et halvt minutt.',
  size: [16, 6, 16],
  accent: '#c9a13b',

  setup(w) {
    rekord = (w.saved && w.saved.rekord) || 0;                 // w.saved er det vi lagret sist
    w.env({
      sky: ['#33506b', '#e8a878'], stars: 120, fog: ['#a88a86', 12, 40], ambient: ['#a9b4c8', 0.7],
      sun: { dir: [-0.8, 0.35, -0.6], color: '#ffb98a', intensity: 1.2 }, floor: { kind: 'grass', color: '#5f7a4c' }, walls: null, ceiling: null,
    });
    // Høyt gress langs kantene: mange like strå.
    const gress = w.instances({ shape: 'blade', count: 900 });
    for (let i = 0; i < 900; i++) {
      const v = w.random() * 6.283, r = 5.6 + w.random() * 2.4, x = Math.cos(v) * r, z = Math.sin(v) * r;
      const vei = Math.min(Math.abs(x), Math.abs(z)) < 1.4;    // fri vei til dørene
      gress.at(i, { pos: [x, 0, z], size: vei ? 0 : [0.07, 0.5 + w.random() * 0.8, 0.07], rot: [0, w.random() * 6.283, 0], color: hsl(78 + w.random() * 30, 0.33, 0.27 + w.random() * 0.14) });
    }
    // Fluene er små, men treffes lett: et usynlig skall rundt hver tar imot klikket.
    for (let i = 0; i < ANTALL; i++) {
      const g = w.group({ pos: [0, 1.4, -2] });
      const lys = w.sphere({ r: 0.07, color: '#ffe08a', glow: 3, parent: g });
      const skall = w.sphere({ r: 0.32, color: '#ffe08a', opacity: 0.1, glow: 0.8, parent: g });
      const f = { g, lys, fart: 0.35 + w.random() * 0.4, a: w.random() * 100, borte: 0 };
      skall.onClick(() => fang(w, f)); lys.onClick(() => fang(w, f));
      fluer.push(f);
    }
    w.box({ size: [2.6, 1.1, 0.08], pos: [-4.4, 1.7, -4.4], rot: [0, 0.75, 0], color: '#5a4632' });
    tavle = w.text({ text: 'Fang lysene', size: 0.2, align: 'center', max: 2.3, pos: [-4.36, 1.7, -4.35], rot: [0, 0.75, 0], color: '#ffeec4', font: 'serif' });
    knapp = w.button({ label: 'Start', pos: [-3.9, 0.95, -3.9], rot: [0, 0.75, 0], color: '#c9a13b', onClick: () => start(w) });
    skriv();
  },

  update(w, t, dt) {
    for (const f of fluer) {
      f.a += dt * f.fart * (spill ? 1.7 : 1);
      f.borte = Math.max(0, f.borte - dt);
      const x = Math.sin(f.a * 1.3) * 3.4 + Math.sin(f.a * 0.37) * 1.4, z = -1.8 + Math.cos(f.a * 0.9) * 2.9;
      f.g.pos(x, 1.5 + Math.sin(f.a * 2.1) * 0.6, z).visible(f.borte === 0);
      f.lys.glow(2.2 + 1.3 * Math.sin(t * 5 + f.a));
    }
    if (!spill) return;
    const før = Math.ceil(spill.tid);
    spill.tid -= dt;
    if (spill.tid <= 0) slutt(w); else if (Math.ceil(spill.tid) !== før) skriv();     // skriv bare når sekundet skifter
  },

  // En ting gir fluene farge.
  receive(w, thing) { for (const f of fluer) f.lys.color(thing.as('color')); w.say('Fluene lyser som «' + thing.name + '».'); },
});

function start(w) { if (spill) return; spill = { poeng: 0, tid: TID }; knapp.visible(false); skriv(); }
function fang(w, f) {
  if (!spill || f.borte > 0) return;
  spill.poeng++; f.borte = 0.8; f.a += 20;                     // borte et øyeblikk, så et nytt sted
  w.play([{ n: 67 + (spill.poeng % 5) * 2, b: 0.25 }], { wave: 'pluck', gain: 0.4 });
  skriv();
}
function slutt(w) {
  const poeng = spill.poeng;
  spill = null; knapp.visible(true);
  if (poeng > rekord) { rekord = poeng; w.save({ rekord }); w.say('Ny rekord: ' + poeng); }
  // Resultatet er en ting: et tall du kan bære videre.
  w.thing({ name: poeng + ' ildfluer', facets: { number: poeng, color: '#ffd76a' }, pos: [-2.6, 1.1, -2.6] });
  skriv();
}
function skriv() { tavle.text(spill ? spill.poeng + ' fanget\n' + Math.ceil(spill.tid) + ' sekunder igjen' : 'Rekord: ' + rekord + '\nFang lysene'); }
`;

export const TEMPLATES = [
  { id: 'stille-rom', name: 'Første rom', teaches: 'Lys, gulv, vegger, noen former og noe å klikke på.', code: forste },
  { id: 'bolgen', name: 'Noe som beveger seg', teaches: 'Hvordan update flytter hundrevis av deler mykt, og merker hvor du står.', code: bolge },
  { id: 'ringen', name: 'Ta imot en ting', teaches: 'Hvordan rommet leser tall og farge ut av hva som helst.', code: ringen },
  { id: 'dreieskiva', name: 'Lage en ting', teaches: 'Skyvere, en form du endrer, og en ting du bærer med deg ut.', code: dreie },
  { id: 'klokkespillet', name: 'Lyd', teaches: 'Toner, svingninger og en melodi du kan ta med.', code: klokker },
  { id: 'ildfluene', name: 'Et lite spill', teaches: 'Poeng, en klokke og en rekord som huskes.', code: ildfluer },
];

// --- planer: laget av node test/templates.mjs --plan. [x, z, bredde, dybde, vinkel] i 1/20 meter, farge, form.
const PLANS = {
  'stille-rom': {"c":["#7d8f84","#6b4630","#ffe3b0","#b5533c","#59392a","#ffd9a0","#608d50","#619151","#5f7f48","#60a15a","#609855","#5b703f","#609d58","#60844a","#619353","#62a762","#60a45d","#67aa6c","#5f834a","#609956","#619453","#609a57","#619554","#5e7b45","#5b713f","#609051","#619252","#5c7441","#64a866","#68aa6d","#3a332c","#4a3b2c"],"d":[[0,-30,84,84,0,0,1],[0,-30,38,38,0,1,1],[11,-34,14,14,0,2,1],[-4,-30,8,8,0,3,1],[0,-30,7,7,0,4,1],[11,-30,6,6,0,5,2],[-6,-28,2,1,63,6,1],[-5,-29,2,1,19,7,1],[-5,-32,2,1,36,8,1],[-2,-32,2,1,35,9,1],[-5,-30,2,1,82,10,1],[-1,-33,2,1,43,11,1],[-5,-31,2,1,56,12,1],[-2,-31,2,1,16,13,1],[-4,-31,2,1,82,14,1],[-1,-29,2,1,64,15,1],[0,-30,2,1,116,16,1],[-4,-31,2,1,66,17,1],[-1,-31,2,1,89,18,1],[-2,-33,2,1,100,11,1],[0,-30,2,1,33,19,1],[1,-29,2,1,119,20,1],[-1,-32,2,1,103,21,1],[3,-29,2,1,59,22,1],[3,-32,2,1,57,23,1],[1,-31,2,1,0,24,1],[1,-28,2,1,21,25,1],[4,-31,2,1,85,26,1],[5,-30,2,1,63,27,1],[3,-29,2,1,52,28,1],[4,-31,2,1,48,14,1],[6,-30,2,1,106,29,1],[11,-34,1,1,0,30,1],[0,0,1,1,0,31,3,[[-4,-30],[-3,-30],[0,-31],[6,-32]]]]},
  'bolgen': {"c":["#4d3b2d","#8a8f98","#398c6c","#409c61","#46ac52","#4bb44a","#43a45a","#3d9467","#36856f"],"d":[[0,-30,166,166,0,0,0],[-98,84,28,2,14,1,0],[-75,-105,2,2,0,2,0],[-75,-87,2,2,0,3,0],[-75,-69,2,2,0,4,0],[-75,-51,2,2,0,5,0],[-75,-33,2,2,0,6,0],[-75,-15,2,2,0,7,0],[-75,3,2,2,0,2,0],[-75,21,2,2,0,8,0],[-75,39,2,2,0,7,0],[-69,-99,2,2,0,7,0],[-69,-81,2,2,0,6,0],[-69,-63,2,2,0,4,0],[-69,-45,2,2,0,4,0],[-69,-27,2,2,0,6,0],[-69,-9,2,2,0,7,0],[-69,9,2,2,0,8,0],[-69,27,2,2,0,2,0],[-69,45,2,2,0,3,0],[-63,-93,2,2,0,3,0],[-63,-75,2,2,0,6,0],[-63,-57,2,2,0,4,0],[-63,-39,2,2,0,4,0],[-63,-21,2,2,0,3,0],[-63,-3,2,2,0,2,0],[-63,15,2,2,0,2,0],[-63,33,2,2,0,7,0],[-57,-105,2,2,0,7,0],[-57,-87,2,2,0,3,0],[-57,-69,2,2,0,6,0],[-57,-51,2,2,0,6,0],[-57,-33,2,2,0,6,0],[-57,-15,2,2,0,3,0],[-57,3,2,2,0,7,0],[-57,21,2,2,0,7,0],[-57,39,2,2,0,3,0],[-51,-99,2,2,0,3,0],[-51,-81,2,2,0,3,0],[-51,-63,2,2,0,6,0],[-51,-45,2,2,0,6,0],[-51,-27,2,2,0,3,0],[-51,-9,2,2,0,3,0],[-51,9,2,2,0,7,0],[-51,27,2,2,0,3,0],[-51,45,2,2,0,3,0],[-45,-93,2,2,0,3,0],[-45,-75,2,2,0,3,0],[-45,-57,2,2,0,3,0],[-45,-39,2,2,0,3,0],[-45,-21,2,2,0,3,0],[-45,-3,2,2,0,3,0],[-45,15,2,2,0,3,0],[-45,33,2,2,0,6,0],[-39,-105,2,2,0,6,0],[-39,-87,2,2,0,3,0],[-39,-69,2,2,0,7,0],[-39,-51,2,2,0,7,0],[-39,-33,2,2,0,7,0],[-39,-15,2,2,0,3,0],[-39,3,2,2,0,6,0],[-39,21,2,2,0,6,0],[-39,39,2,2,0,6,0],[-33,-99,2,2,0,6,0],[-33,-81,2,2,0,7,0],[-33,-63,2,2,0,2,0],[-33,-45,2,2,0,2,0],[-33,-27,2,2,0,7,0],[-33,-9,2,2,0,6,0],[-33,9,2,2,0,4,0],[-33,27,2,2,0,4,0],[-33,45,2,2,0,4,0],[-27,-93,2,2,0,3,0],[-27,-75,2,2,0,2,0],[-27,-57,2,2,0,2,0],[-27,-39,2,2,0,2,0],[-27,-21,2,2,0,3,0],[-27,-3,2,2,0,4,0],[-27,15,2,2,0,5,0],[-27,33,2,2,0,4,0],[-21,-105,2,2,0,4,0],[-21,-87,2,2,0,3,0],[-21,-69,2,2,0,2,0],[-21,-51,2,2,0,8,0],[-21,-33,2,2,0,7,0],[-21,-15,2,2,0,6,0],[-21,3,2,2,0,5,0],[-21,21,2,2,0,5,0],[-21,39,2,2,0,4,0],[-15,-99,2,2,0,6,0],[-15,-81,2,2,0,7,0],[-15,-63,2,2,0,8,0],[-15,-45,2,2,0,2,0],[-15,-27,2,2,0,7,0],[-15,-9,2,2,0,6,0],[-15,9,2,2,0,5,0],[-15,27,2,2,0,5,0],[-15,45,2,2,0,4,0],[-9,-93,2,2,0,3,0],[-9,-75,2,2,0,2,0],[-9,-57,2,2,0,2,0],[-9,-39,2,2,0,2,0],[-9,-21,2,2,0,3,0],[-9,-3,2,2,0,4,0],[-9,15,2,2,0,5,0],[-9,33,2,2,0,5,0],[-3,-105,2,2,0,6,0],[-3,-87,2,2,0,3,0],[-3,-69,2,2,0,2,0],[-3,-51,2,2,0,2,0],[-3,-33,2,2,0,7,0],[-3,-15,2,2,0,3,0],[-3,3,2,2,0,4,0],[-3,21,2,2,0,4,0],[-3,39,2,2,0,4,0],[3,-99,2,2,0,3,0],[3,-81,2,2,0,3,0],[3,-63,2,2,0,7,0],[3,-45,2,2,0,7,0],[3,-27,2,2,0,3,0],[3,-9,2,2,0,6,0],[3,9,2,2,0,6,0],[3,27,2,2,0,4,0],[3,45,2,2,0,4,0],[9,-93,2,2,0,3,0],[9,-75,2,2,0,3,0],[9,-57,2,2,0,3,0],[9,-39,2,2,0,3,0],[9,-21,2,2,0,3,0],[9,-3,2,2,0,3,0],[9,15,2,2,0,3,0],[9,33,2,2,0,6,0],[15,-105,2,2,0,3,0],[15,-87,2,2,0,3,0],[15,-69,2,2,0,6,0],[15,-51,2,2,0,6,0],[15,-33,2,2,0,3,0],[15,-15,2,2,0,3,0],[15,3,2,2,0,7,0],[15,21,2,2,0,3,0],[15,39,2,2,0,6,0],[21,-99,2,2,0,7,0],[21,-81,2,2,0,6,0],[21,-63,2,2,0,6,0],[21,-45,2,2,0,6,0],[21,-27,2,2,0,3,0],[21,-9,2,2,0,7,0],[21,9,2,2,0,7,0],[21,27,2,2,0,7,0],[21,45,2,2,0,6,0],[27,-93,2,2,0,3,0],[27,-75,2,2,0,6,0],[27,-57,2,2,0,4,0],[27,-39,2,2,0,4,0],[27,-21,2,2,0,3,0],[27,-3,2,2,0,2,0],[27,15,2,2,0,2,0],[27,33,2,2,0,7,0],[33,-105,2,2,0,2,0],[33,-87,2,2,0,3,0],[33,-69,2,2,0,4,0],[33,-51,2,2,0,5,0],[33,-33,2,2,0,6,0],[33,-15,2,2,0,7,0],[33,3,2,2,0,2,0],[33,21,2,2,0,2,0],[33,39,2,2,0,3,0],[39,-99,2,2,0,7,0],[39,-81,2,2,0,6,0],[39,-63,2,2,0,5,0],[39,-45,2,2,0,4,0],[39,-27,2,2,0,6,0],[39,-9,2,2,0,7,0],[39,9,2,2,0,8,0],[39,27,2,2,0,2,0],[39,45,2,2,0,3,0],[45,-93,2,2,0,3,0],[45,-75,2,2,0,4,0],[45,-57,2,2,0,5,0],[45,-39,2,2,0,4,0],[45,-21,2,2,0,3,0],[45,-3,2,2,0,2,0],[45,15,2,2,0,8,0],[45,33,2,2,0,7,0],[51,-105,2,2,0,7,0],[51,-87,2,2,0,3,0],[51,-69,2,2,0,4,0],[51,-51,2,2,0,4,0],[51,-33,2,2,0,6,0],[51,-15,2,2,0,7,0],[51,3,2,2,0,2,0],[51,21,2,2,0,2,0],[51,39,2,2,0,7,0],[57,-99,2,2,0,7,0],[57,-81,2,2,0,6,0],[57,-63,2,2,0,6,0],[57,-45,2,2,0,6,0],[57,-27,2,2,0,3,0],[57,-9,2,2,0,7,0],[57,9,2,2,0,7,0],[57,27,2,2,0,7,0],[57,45,2,2,0,3,0],[63,-93,2,2,0,3,0],[63,-75,2,2,0,3,0],[63,-57,2,2,0,6,0],[63,-39,2,2,0,3,0],[63,-21,2,2,0,3,0],[63,-3,2,2,0,3,0],[63,15,2,2,0,7,0],[63,33,2,2,0,3,0],[69,-105,2,2,0,3,0],[69,-87,2,2,0,3,0],[69,-69,2,2,0,3,0],[69,-51,2,2,0,3,0],[69,-33,2,2,0,3,0],[69,-15,2,2,0,3,0],[69,3,2,2,0,3,0],[69,21,2,2,0,3,0],[69,39,2,2,0,3,0],[75,-99,2,2,0,3,0],[75,-81,2,2,0,3,0],[75,-63,2,2,0,7,0],[75,-45,2,2,0,7,0],[75,-27,2,2,0,3,0],[75,-9,2,2,0,6,0],[75,9,2,2,0,6,0],[75,27,2,2,0,6,0],[75,45,2,2,0,3,0]]},
  'ringen': {"c":["#efe3cb","#8a6a4b","#d08a3e","#8d6131","#885d2f","#835a2d","#7f572c","#7c552b","#7b542a","#79532a","#7a542a","#7b552b","#7e572c","#82592d","#875c2e","#8c6030","#926433","#996935","#a16e38","#a9743a","#b17a3d","#ba8040","#bf8547","#c28b4f","#c59157","#c8965f","#ca9b67","#cd9f6e","#cfa374","#d1a779","#d2aa7e","#d3ac81","#d4ae83","#d5ae85","#d5af85","#d4ae84","#d4ad82","#d3aa7f","#d1a87b","#d0a476","#cea170","#cb9c69","#c99762","#c6925a","#c38d52","#c08749","#bd8141","#b47b3e","#ab763b","#a37038","#9b6b36"],"d":[[0,-20,184,184,0,0,1],[0,-20,20,20,0,1,1],[0,-20,20,20,0,2,1],[0,-94,6,6,0,3,1],[10,-93,6,6,0,4,1],[19,-91,6,6,0,5,1],[28,-88,6,6,0,6,1],[37,-84,6,6,0,7,1],[45,-79,6,6,0,8,1],[52,-72,6,6,0,9,1],[59,-65,6,6,0,10,1],[64,-57,6,6,0,11,1],[68,-48,6,6,0,12,1],[71,-39,6,6,0,13,1],[73,-30,6,6,0,14,1],[74,-20,6,6,0,15,1],[73,-10,6,6,0,16,1],[71,-1,6,6,0,17,1],[68,8,6,6,0,18,1],[64,17,6,6,0,19,1],[59,25,6,6,0,20,1],[52,32,6,6,0,21,1],[45,39,6,6,0,22,1],[37,44,6,6,0,23,1],[28,48,6,6,0,24,1],[19,51,6,6,0,25,1],[10,53,6,6,0,26,1],[0,54,6,6,0,27,1],[-10,53,6,6,0,28,1],[-19,51,6,6,0,29,1],[-28,48,6,6,0,30,1],[-37,44,6,6,0,31,1],[-45,39,6,6,0,32,1],[-52,32,6,6,0,33,1],[-59,25,6,6,0,34,1],[-64,17,6,6,0,35,1],[-68,8,6,6,0,36,1],[-71,-1,6,6,0,37,1],[-73,-10,6,6,0,38,1],[-74,-20,6,6,0,39,1],[-73,-30,6,6,0,40,1],[-71,-39,6,6,0,41,1],[-68,-48,6,6,0,42,1],[-64,-57,6,6,0,43,1],[-59,-65,6,6,0,44,1],[-52,-72,6,6,0,45,1],[-45,-79,6,6,0,46,1],[-37,-84,6,6,0,47,1],[-28,-88,6,6,0,48,1],[-19,-91,6,6,0,49,1],[-10,-93,6,6,0,50,1]]},
  'dreieskiva': {"c":["#6f5642","#3f7d6b","#54412f","#8a8f98"],"d":[[0,-32,30,30,0,0,1],[0,-32,20,19,32,1,1],[0,-32,9,9,0,2,1],[-22,-6,18,2,0,3,0],[0,-6,18,2,0,3,0],[22,-6,18,2,0,3,0],[0,-4,10,2,0,1,0]]},
  'klokkespillet': {"c":["#8a6fb0","#9076bc","#a276bc","#b576bc","#bc76b0","#bc769e","#bc768b","#bc7679","#bc8776","#bc9976","#6d5238","#4a4048"],"d":[[0,12,10,2,0,0,0],[-55,-27,3,3,15,1,1],[-43,-36,3,3,11,2,1],[-29,-42,3,3,8,3,1],[-15,-47,3,3,4,4,1],[0,-48,3,3,0,5,1],[15,-47,3,3,-4,6,1],[29,-42,3,3,-7,7,1],[43,-36,3,3,-11,8,1],[55,-27,3,3,-15,9,1],[-55,-27,2,2,0,10,1],[55,-27,2,2,0,10,1],[0,0,2,1,0,10,3,[[-55,-27],[-43,-36],[-29,-42],[-15,-47],[0,-48],[15,-47],[29,-42],[43,-36],[55,-27]]],[-55,-27,1,1,15,11,1],[-43,-36,1,1,11,11,1],[-29,-42,1,1,8,11,1],[-15,-47,1,1,4,11,1],[0,-48,1,1,0,11,1],[15,-47,1,1,-4,11,1],[29,-42,1,1,-7,11,1],[43,-36,1,1,-11,11,1],[55,-27,1,1,-15,11,1]]},
  'ildfluene': {"c":["#ffe08a","#5a4632","#ffeec4","#c9a13b","#586d37","#627a3d","#48763b","#495c2e","#718b46","#395e30","#566834","#506a35","#3d6332","#3b5c2e","#63773c","#566f38","#587b3e","#597d3f","#4f6433","#465c2e","#598845","#65773c","#436c36","#52783d","#65793d","#5d8945","#537b3e","#546d37","#5f8141","#496e38","#5e8041","#466835","#4f773c","#5a7f40","#4e5f30","#497038","#58783d","#496332","#53743a","#628342","#54743b","#55763b","#558543","#4e743b","#56783c","#56733a","#446633","#486433","#506935","#4b6a35","#5e8b46","#516231","#456e37","#57753b","#3d5c2e","#3e5f30","#4f7139","#5f7e3f","#466834","#627e3f","#598543","#405d2f","#617d3f","#5b8342","#546734","#6b8040","#4a6f38","#54793d","#537239","#52753b","#5c6d37","#475f30","#5c7b3e","#486231","#5a8141","#518543","#64783c","#568644","#5a8241","#3e6633","#5b7d3f","#527e3f","#435e30","#547a3e","#506834","#48723a","#416935","#495f30","#406332","#627e40","#4f5d2f","#546834","#618844","#4f7b3e","#637d3f","#638443","#4c753b","#476131","#4b6b36","#61733a","#537039","#6e8241","#5f7f40","#4a6030","#466533","#5f7d3f","#476834","#59753b","#4c7c3e","#426633","#5e7d3f","#526231","#62743a","#698a46","#6b7f40","#406432","#3e6433","#6b7d3f","#4e6231","#415c2e","#506e38","#47753b","#4e7c3f","#5c7139","#63743a","#436e37","#628443","#617a3e","#566734","#3d5f30","#587e40","#4f6131","#617f40","#55743a","#5e8845","#425e2f","#5f7a3e","#4e6c37","#4d7d3f","#547239","#6e8945","#628543","#3f6432","#5f763c","#4a763c","#475d2f","#5e7b3e","#3e6131","#658945","#5f8342","#6d8342","#598141","#495d2f","#5b7a3d","#4e753b","#416734","#668040","#456734","#6e8644","#6f8342","#658342","#395e2f","#576e37","#4e6131","#5b723a","#658643","#465d2f","#506734","#476e37","#557d3f","#425c2e","#538644","#48743a","#5c7d3f","#50793d","#556a35","#578241","#416031","#536834","#546634","#4b6030","#416030","#4a6834","#658543","#4e5d2f","#546533","#466734","#4f7038","#567239","#476332","#578a46"],"d":[[-26,22,13,13,0,0,1],[-80,19,13,13,0,0,1],[80,-12,13,13,0,0,1],[-13,-61,13,13,0,0,1],[34,-59,13,13,0,0,1],[-63,13,13,13,0,0,1],[35,-77,13,13,0,0,1],[-83,-67,13,13,0,0,1],[-62,-41,13,13,0,0,1],[-88,-88,52,2,15,1,0],[-87,-87,10,2,15,2,0],[-78,-78,10,2,15,3,0],[-26,22,3,3,0,0,1],[-80,19,3,3,0,0,1],[80,-12,3,3,0,0,1],[-13,-61,3,3,0,0,1],[34,-59,3,3,0,0,1],[-63,13,3,3,0,0,1],[35,-77,3,3,0,0,1],[-83,-67,3,3,0,0,1],[-62,-41,3,3,0,0,1],[-111,-110,1,1,5,4,1],[76,91,1,1,41,5,1],[148,-37,1,1,121,6,1],[-92,-115,1,1,39,7,1],[-89,-122,1,1,104,8,1],[53,100,1,1,110,9,1],[-116,-48,1,1,98,10,1],[-46,-123,1,1,108,11,1],[-135,31,1,1,112,12,1],[36,-123,1,1,122,13,1],[125,63,1,1,106,14,1],[94,-107,1,1,86,15,1],[-117,95,1,1,70,16,1],[-52,127,1,1,37,17,1],[144,35,1,1,104,18,1],[-115,70,1,1,57,19,1],[124,-31,1,1,103,20,1],[-139,37,1,1,38,21,1],[141,-67,1,1,119,22,1],[-122,-57,1,1,51,23,1],[-138,29,1,1,122,24,1],[-110,48,1,1,60,25,1],[-58,-118,1,1,98,26,1],[74,-140,1,1,57,27,1],[136,-68,1,1,110,28,1],[90,-101,1,1,89,29,1],[106,-98,1,1,107,30,1],[-109,-43,1,1,5,31,1],[-81,-131,1,1,40,32,1],[155,32,1,1,47,33,1],[90,-77,1,1,45,34,1],[81,137,1,1,91,35,1],[114,-70,1,1,54,36,1],[-48,-125,1,1,111,37,1],[-88,88,1,1,111,38,1],[47,-137,1,1,29,39,1],[47,110,1,1,86,40,1],[70,93,1,1,94,41,1],[108,103,1,1,42,42,1],[-65,138,1,1,115,43,1],[-135,74,1,1,117,44,1],[-125,45,1,1,20,45,1],[-30,-142,1,1,72,46,1],[120,56,1,1,24,47,1],[128,-90,1,1,54,48,1],[106,91,1,1,12,49,1],[121,-35,1,1,71,50,1],[-101,-64,1,1,103,51,1],[92,-77,1,1,4,52,1],[128,-53,1,1,40,53,1],[-132,-79,1,1,41,54,1],[-155,-36,1,1,6,55,1],[65,93,1,1,90,56,1],[146,-51,1,1,82,57,1],[-116,93,1,1,101,42,1],[62,120,1,1,50,58,1],[-126,-42,1,1,76,59,1],[146,44,1,1,5,60,1],[-38,-111,1,1,83,61,1],[-41,-116,1,1,13,62,1],[132,30,1,1,9,63,1],[-106,-78,1,1,53,64,1],[49,124,1,1,49,65,1],[-99,-54,1,1,8,66,1],[79,118,1,1,109,67,1],[-133,29,1,1,40,68,1],[-72,111,1,1,31,69,1],[112,78,1,1,84,70,1],[70,-95,1,1,19,71,1],[-86,133,1,1,14,72,1],[-32,143,1,1,42,73,1],[77,-90,1,1,38,74,1],[-151,-35,1,1,52,75,1],[-34,117,1,1,105,76,1],[-94,-95,1,1,45,77,1],[-84,-132,1,1,30,78,1],[-98,-64,1,1,103,79,1],[128,36,1,1,123,80,1],[-31,136,1,1,60,81,1],[-33,-148,1,1,123,82,1],[-66,-146,1,1,24,83,1],[139,58,1,1,107,84,1],[-42,-106,1,1,5,85,1],[-52,102,1,1,74,86,1],[-46,-130,1,1,48,87,1],[-102,80,1,1,28,38,1],[-112,-60,1,1,118,88,1],[113,-57,1,1,54,89,1],[-55,-105,1,1,80,90,1],[-134,-86,1,1,96,91,1],[-107,-73,1,1,93,92,1],[147,42,1,1,103,93,1],[-142,28,1,1,21,94,1],[-124,-73,1,1,54,95,1],[-124,29,1,1,81,96,1],[-77,-83,1,1,66,97,1],[-110,45,1,1,12,98,1],[-108,-69,1,1,89,99,1],[124,-91,1,1,83,100,1],[-143,31,1,1,58,101,1],[-115,42,1,1,62,102,1],[-52,-131,1,1,25,103,1],[78,-88,1,1,114,104,1],[-131,44,1,1,94,105,1],[-64,-145,1,1,73,106,1],[-146,53,1,1,51,107,1],[-48,-139,1,1,36,108,1],[39,112,1,1,111,109,1],[-121,82,1,1,80,110,1],[-102,-102,1,1,14,111,1],[-153,-33,1,1,4,112,1],[99,86,1,1,50,113,1],[103,45,1,1,73,95,1],[91,100,1,1,75,114,1],[105,73,1,1,13,115,1],[-126,77,1,1,36,116,1],[-30,134,1,1,115,117,1],[44,145,1,1,59,118,1],[-88,117,1,1,15,119,1],[-64,-123,1,1,66,120,1],[103,-91,1,1,5,121,1],[61,-100,1,1,12,122,1],[152,30,1,1,14,123,1],[-103,104,1,1,11,124,1],[-81,94,1,1,78,125,1],[-94,61,1,1,19,126,1],[117,-37,1,1,100,127,1],[-100,61,1,1,71,128,1],[88,87,1,1,123,129,1],[-66,-109,1,1,72,130,1],[95,-91,1,1,13,16,1],[-126,52,1,1,98,131,1],[-88,130,1,1,14,132,1],[83,125,1,1,105,133,1],[55,102,1,1,106,134,1],[-140,41,1,1,5,135,1],[150,-30,1,1,19,136,1],[-37,-118,1,1,91,137,1],[-43,121,1,1,52,73,1],[-128,43,1,1,102,138,1],[130,65,1,1,74,139,1],[-137,-45,1,1,31,140,1],[61,-95,1,1,32,141,1],[123,79,1,1,108,142,1],[30,138,1,1,16,143,1],[109,54,1,1,108,144,1],[-88,-122,1,1,28,145,1],[-68,127,1,1,101,146,1],[-103,-71,1,1,42,147,1],[-85,135,1,1,66,148,1],[-116,-55,1,1,76,149,1],[52,142,1,1,19,106,1],[39,107,1,1,118,150,1],[-51,102,1,1,78,34,1],[113,-40,1,1,4,151,1],[63,-129,1,1,94,152,1],[107,45,1,1,23,153,1],[-106,68,1,1,28,154,1],[39,-146,1,1,58,155,1],[-123,52,1,1,63,156,1],[-150,-35,1,1,67,157,1],[-137,71,1,1,37,158,1],[-108,108,1,1,76,159,1],[109,75,1,1,55,160,1],[112,-99,1,1,53,161,1],[-40,-131,1,1,102,162,1],[-99,122,1,1,86,163,1],[64,131,1,1,59,164,1],[90,-108,1,1,36,165,1],[-131,82,1,1,22,166,1],[-97,85,1,1,19,167,1],[-38,147,1,1,92,168,1],[67,-145,1,1,31,169,1],[124,70,1,1,55,170,1],[-72,-138,1,1,121,171,1],[99,-82,1,1,93,172,1],[-111,-82,1,1,119,173,1],[66,111,1,1,64,174,1],[83,-115,1,1,28,175,1],[-136,49,1,1,57,176,1],[89,82,1,1,66,177,1],[-127,-62,1,1,3,178,1],[74,-122,1,1,47,179,1],[-142,56,1,1,22,180,1],[-63,-136,1,1,54,181,1],[-127,47,1,1,98,182,1],[-111,-88,1,1,74,183,1],[66,-121,1,1,46,184,1],[-152,44,1,1,35,185,1],[-98,105,1,1,57,186,1],[-135,51,1,1,30,187,1],[77,88,1,1,89,188,1],[85,93,1,1,22,189,1],[-80,-133,1,1,54,190,1]]},
};
for (const t of TEMPLATES) t.plan = PLANS[t.id];
