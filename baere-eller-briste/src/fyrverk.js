// Fyrverkeriet: alt som regnes. Skjermen ligger i fyrverkvis.js.
// Hver stjerne bremses av lufta og dras ned av tyngden. Med bremsing som følger farten finnes svaret som formel, så alt kan regnes ut for et
// hvilket som helst øyeblikk uten å gå veien dit. Alle stjernene i en bombe bremses likt, og derfor holder formen seg mens den vokser.
export const G = 9.81, TEMPO = 58, SLAG = 60 / TEMPO; // vintermusikken går i 58 slag i minuttet
export const lydfart = (T = -5) => 331.3 * Math.sqrt(1 + T / 273.15), LYD = lydfart();
export const PUBLIKUM = Math.round(LYD * SLAG); // så langt unna kommer smellet nøyaktig ett slag etter lyset
const klem = (v, a, b) => Math.max(a, Math.min(b, v));
export const terning = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- fargene ----------
// nm er bølgelengden lyset er sterkest på. De som gløder, har ingen egen farge: de er bare varme
export const STOFFER = {
  strontium: { navn: 'Strontium', farge: 'Rødt', c: [255, 52, 44], nm: 650, om: 'Rødt kommer fra strontium, og lyset er sterkest rundt 650 nanometer.' },
  kalsium: { navn: 'Kalsium', farge: 'Oransje', c: [255, 124, 30], nm: 610, om: 'Oransje kommer fra kalsium, det samme stoffet som i tennene dine.' },
  natrium: { navn: 'Natrium', farge: 'Gult', c: [255, 206, 40], nm: 589, om: 'Gult kommer fra natrium, på 589 nanometer. Det er det samme lyset som i gamle gatelykter.' },
  barium: { navn: 'Barium', farge: 'Grønt', c: [64, 246, 110], nm: 520, om: 'Grønt kommer fra barium, rundt 520 nanometer.' },
  kobber: { navn: 'Kobber', farge: 'Blått', c: [58, 122, 255], nm: 450, om: 'Blått kommer fra kobber. Det er den vanskeligste fargen, for blir flammen for varm, forsvinner den.' },
  lilla: { navn: 'Strontium og kobber', farge: 'Lilla', c: [190, 72, 255], om: 'Lilla er rødt fra strontium og blått fra kobber på én gang.' },
  titan: { navn: 'Titan', farge: 'Hvitt', c: [236, 242, 255], K: 3000, om: 'Hvitt er titan som brenner så varmt at det gløder i alle farger på én gang. Det knitrer også.' },
  jern: { navn: 'Kull og jern', farge: 'Gull', c: [255, 172, 74], K: 1500, om: 'Gull er glødende kull og jern. De er ikke varmere enn et bål, og derfor lyser de lengst.' },
};
export const KNITRER = new Set(['titan', 'jern']);

// ---------- skrift med én strek ----------
// Bokstavene på et rutenett, åtte bredt og tolv høyt. To og to tegn er ett punkt
const O = '2c6c8a826020020a2c', SKRIFT = { A: '004c80|1474', B: '000c|0c5c7a785606|5674725000', C: '8a6c2c0a02206082', D: '000c5c89835000', E: '80000c8c|0666', F: '000c8c|0666', G: '8a6c2c0a022060828646', H: '000c|808c|0686', I: '404c', J: '8c82602002', K: '000c|8c05|2780', L: '0c0080', M: '000c468c80', N: '000c808c', O, P: '000c6c8a886606', Q: `${O}|5480`, R: '000c6c8a886606|4680', S: '8a6c2c0a0826668482602002', T: '0c8c|4c40', U: '0c022060828c', V: '0c408c', W: '0c2048608c', X: '008c|0c80', Y: '0c468c|4640', Z: '0c8c0080', Æ: '005cbc|5c50b0|5696|2454', Ø: `${O}|008c`, Å: '004980|1373|3b4c5b4a3b',
  0: O, 1: '2a4c40', 2: '0a2c6c8a880080', 3: '0a2c6c8a886636|6684826020' + '02', 4: '606c0484', 5: '8c0c07678582602002', 6: '8a6c2c0a02206082856707', 7: '0c8c30', 8: '2c6c8a886626080a2c|2604022060828466', 9: '022060828a6c2c0a072585', '!': '4c44|4140', '?': '0a2c6c8a884644|4140', '-': '2666', '.': '4041', '+': '424a|0686', '♥': '40090b2c4a6c8b8940' };
export const TEGN = new Set(Object.keys(SKRIFT));
const tegn = c => SKRIFT[c].split('|').map(s => Array.from({ length: s.length / 2 }, (_, i) => [parseInt(s[2 * i], 36), parseInt(s[2 * i + 1], 36)]));
export const vask = t => [...String(t ?? '').toUpperCase().replace(/<3/g, '♥')].filter(c => c === ' ' || TEGN.has(c)).join('').replace(/ +/g, ' ').replace(/^ /, '').slice(0, 22);
// Teksten som streker, delt på linjer så den fyller himmelen best. Midt i null, og høyden på en bokstav er tolv
export function linjer(t) {
  const O_ = vask(t).trim().split(' ').filter(Boolean); if (!O_.length) return []; const bredde = s => [...s].reduce((w, c) => w + (c === ' ' ? 5 : Math.max(...tegn(c).flat().map(p => p[0])) + (c === 'I' || c === '1' ? 0 : 3)), -3); let best = null;
  for (let m = 0; m < 1 << O_.length - 1; m++) { const L = [O_[0]]; for (let i = 1; i < O_.length; i++) if (m >> i - 1 & 1) L.push(O_[i]); else L[L.length - 1] += ' ' + O_[i]; const v = Math.max(Math.max(...L.map(bredde)) / 1.5, L.length * 17 - 5); if (!best || v < best.v) best = { v, L }; }
  const { L } = best, S = [], h = L.length * 17 - 5; L.forEach((s, j) => { let x = -bredde(s) / 2; const y = h / 2 - 12 - j * 17; for (const c of s) { if (c === ' ') { x += 5; continue; } const T = tegn(c), x0 = Math.min(...T.flat().map(p => p[0])), w = Math.max(...T.flat().map(p => p[0])); for (const st of T) S.push(st.map(([a, b]) => [x + a - (c === 'I' ? 2 : 0), y + b])); x += w + (c === 'I' || c === '1' ? 0 : 3); } }); return S;
}
// n punkter jevnt fordelt langs strekene
export function langs(S, n) {
  const l = s => s.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0), L = S.map(l), sum = L.reduce((a, b) => a + b, 0) || 1, ut = [];
  S.forEach((s, j) => { const lukket = s.length > 3 && Math.hypot(s[0][0] - s.at(-1)[0], s[0][1] - s.at(-1)[1]) < 1e-6 * sum + 1e-9, m = Math.max(2, Math.round(n * L[j] / sum)); let i = 1, for_ = 0; for (let q = 0; q < m; q++) { const d = L[j] * q / (lukket ? m : m - 1); while (i < s.length - 1) { const e = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); if (for_ + e >= d - 1e-9) break; for_ += e; i++; } const e = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]) || 1, u = klem((d - for_) / e, 0, 1); ut.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * u, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * u]); } }); return ut;
}

// ---------- formene ----------
// Hver form gir retningene stjernene kastes i: [x, y, lag]. Lengden 1 er helt ut. Lag 1 er kjernen, som får den andre fargen
// k er bremsingen (per sekund), liv hvor lenge de lyser, hale hvor langt lys de drar etter seg (sekunder)
const kule = (n, r, lag = 0, f = 1) => Array.from({ length: n }, (_, i) => { const z = 1 - 2 * (i + .5) / n, v = i * 2.39996 + r() * .5, q = Math.sqrt(1 - z * z) * f * (.96 + .08 * r()); return [q * Math.cos(v), z * f * (.96 + .08 * r()), lag]; });
export const FORMER = {
  kule: { navn: 'Kule', k: 2.1, liv: 2.1, hale: .3, lag: r => [...kule(120, r), ...kule(34, r, 1, .42)] },
  ring: { navn: 'Ring', k: 2.2, liv: 2.1, hale: .22, lag: r => { const v = (r() - .5) * 1.5, a = .3 + .3 * r(); return [...Array.from({ length: 56 }, (_, i) => { const u = i / 56 * 2 * Math.PI, x = Math.cos(u), y = Math.sin(u) * a; return [x * Math.cos(v) - y * Math.sin(v), x * Math.sin(v) + y * Math.cos(v), 0]; }), ...kule(30, r, 1, .38)]; } },
  palme: { navn: 'Palme', k: 1.35, liv: 2.8, hale: .75, lag: r => Array.from({ length: 12 }, (_, i) => { const v = i / 12 * 2 * Math.PI + r() * .3, y = Math.sin(v), f = .8 + .25 * r(); return [.72, .8, .88, .95, 1].map(q => [Math.cos(v) * f * q, (y * .85 + .22) * f * q, q === 1 ? 1 : 0]); }).flat() },
  pil: { navn: 'Gulltre', k: 1.15, liv: 4.4, hale: 1.15, R: .86, lag: r => kule(96, r).map(([a, b]) => [a, b * .9 + .12, 0]) },
  hjerte: { navn: 'Hjerte', k: 3, liv: 2.7, hale: .12, lag: () => { const P = Array.from({ length: 121 }, (_, i) => { const t = i / 120 * 2 * Math.PI; return [Math.sin(t) ** 3 * .98, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.4) / 16.4]; }); return [...langs([P], 74).map(p => [...p, 0]), ...langs([P.map(([x, y]) => [x * .5, y * .5])], 34).map(p => [...p, 1])]; } },
  stjerne: { navn: 'Stjerne', k: 3, liv: 2.6, hale: .12, lag: r => { const P = Array.from({ length: 11 }, (_, i) => { const v = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .4 : 1; return [q * Math.cos(v), q * Math.sin(v)]; }); return [...langs([P], 80).map(p => [...p, 0]), ...kule(20, r, 1, .26)]; } },
  egen: { navn: 'Din', k: 3, liv: 3, hale: .1, lag: (r, o) => (o.egen || []).map(p => [p[0], p[1], 0]) },
  ord: { navn: 'Ord', k: 3.4, liv: 4.2, hale: .08, R: 1.45, lag: (r, o) => { const S = linjer(o.tekst || ''); if (!S.length) return []; const F = S.flat(), m = Math.max(...F.map(p => Math.abs(p[0])), ...F.map(p => Math.abs(p[1])) , 9), n = klem(Math.round(S.reduce((q, s) => q + s.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0), 0) / 1.5), 24, 330); return langs(S, n).map(([a, b]) => [a / m, b / m, 0]); } },
};
export const STORRELSER = { liten: 22, middels: 36, stor: 54 }; // hvor mange meter ut stjernene når

// Tegningen din blir til punkter rundt midten, der 1 er det lengste ut den går
export function fraTegning(S, n = 170) {
  const F = S.flat(); if (F.length < 2) return null; const X = F.map(p => p[0]), Y = F.map(p => p[1]), x = (Math.min(...X) + Math.max(...X)) / 2, y = (Math.min(...Y) + Math.max(...Y)) / 2, R = Math.max(...F.map(p => Math.hypot(p[0] - x, p[1] - y))); if (!(R > 0)) return null;
  const L = S.filter(s => s.length > 1).reduce((q, s) => q + s.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0), 0); return { x, y, R, P: langs(S.filter(s => s.length > 1), klem(Math.round(L / R * 26), 24, n)).map(([a, b]) => [+((a - x) / R).toFixed(3), +((b - y) / R).toFixed(3)]) };
}

// ---------- ei bombe ----------
export const VIND = 1.6; // m/s mot øst
// Hvor langt lufta har latt en stjerne komme etter tida a, når den startet med 1 m/s
export const ut = (k, a) => (1 - Math.exp(-k * a)) / k;
export const fall = (k, a) => G / k * (a - ut(k, a));
export function bombe(d, o = {}) {
  const F = FORMER[d.form] || FORMER.kule, r = terning(o.fro ?? 1), P = F.lag(r, d), R = (o.R ?? STORRELSER[d.str] ?? 36) * (F.R || 1) * (o.R && d.form === 'egen' ? 1 : 1), n = P.length, q = { form: d.form, k: F.k, hale: F.hale, liv: F.liv, R, n, vx: new Float32Array(n), vy: new Float32Array(n), lag: new Uint8Array(n), del: new Uint8Array(n), c: [STOFFER[d.f1] || STOFFER.jern, STOFFER[d.f2] || null], f1: d.f1, f2: d.f2, s: o.s ?? 1, x: o.x || 0, y: o.y || 90, x0: o.x0 ?? 0, t0: o.t0 || 0, T: o.T ?? 1.5 + (o.y || 90) / 160 };
  P.forEach(([a, b, l], i) => { q.vx[i] = a * R * F.k; q.vy[i] = b * R * F.k; q.lag[i] = l; q.del[i] = Math.floor(r() * 3); }); q.tb = q.t0 + q.T; q.slutt = q.tb + F.liv * 1.12 + F.hale; return q;
}
// Hvor stjerne i er, a sekunder etter smellet
export const plass = (q, i, a) => { const u = ut(q.k, a); return [q.x + q.s * (q.vx[i] * u + VIND * (a - u)), q.y + q.s * (q.vy[i] * u - fall(q.k, a))]; };
// Raketten på vei opp: motoren gir mest fart i begynnelsen
export const paaVei = (q, t) => { const s = klem((t - q.t0) / q.T, 0, 1), e = 1 - (1 - s) ** 1.7; return [q.x0 + (q.x - q.x0) * (e * .6 + .4 * s) + .5 * q.s * Math.sin(t * 11 + q.x) * (1 - s), q.y * e]; };

// ---------- showet ----------
// Sju takter. Før ordet til slutt er det stille i en takt, og smellet fra ordet kommer på det første slaget i den siste. kasse er det du har skutt opp, nyeste sist, og hilsen er ordet til slutt. t er når det skal lyse, i sekunder fra første slag
export function lagShow(kasse, hilsen, fro = 1) {
  const r = terning(fro), K = kasse.filter(d => FORMER[d.form] && d.form !== 'ord'), fast = [{ form: 'kule', f1: 'jern', f2: 'strontium' }, { form: 'ring', f1: 'barium', f2: 'titan' }, { form: 'palme', f1: 'jern', f2: 'titan' }, { form: 'hjerte', f1: 'strontium' }, { form: 'kule', f1: 'kobber', f2: 'titan' }, { form: 'stjerne', f1: 'natrium', f2: 'kobber' }], alle = [...K, ...fast], L = [], ny = (takt, slag, d, x, y, R) => L.push({ t: (4 * takt + slag) * SLAG, d, x, y, R }), d = i => alle[i % alle.length], din = K.findLast(q => q.form === 'egen') || K.at(-1) || fast[3], j = a => (r() - .5) * a;
  ny(0, 0, d(0), j(8), 104, 40); ny(0, 2, d(1), -34 + j(6), 86, 27); ny(0, 3, d(1), 34 + j(6), 92, 27);
  ny(1, 0, d(2), 26 + j(6), 108, 36); ny(1, 1, d(3), -40 + j(6), 78, 22); ny(1, 2, d(4), -20 + j(6), 116, 34); ny(1, 3, d(5), 44 + j(5), 80, 22);
  ny(2, 0, { form: 'palme', f1: 'jern', f2: 'titan' }, -38, 88, 34); ny(2, 1, { form: 'palme', f1: 'jern', f2: 'titan' }, 38, 88, 34); ny(2, 2, din, 0, 106, 44);
  for (let i = 0; i < 8; i++) ny(3, i / 2, { form: i % 2 ? 'ring' : 'kule', f1: ['strontium', 'kalsium', 'natrium', 'barium', 'kobber', 'lilla', 'titan', 'jern'][i], f2: 'titan' }, -56 + 16 * i, 74 + 34 * Math.sin((i + .5) / 8 * Math.PI), 17);
  ny(4, 0, d(0), -30, 112, 34); ny(4, .5, d(2), 32, 106, 34); ny(4, 1, d(1), 0, 82, 30); ny(4, 1.5, d(3), -50, 78, 22); ny(4, 2, d(4), 50, 82, 22); ny(4, 2.5, din, 0, 112, 46); ny(4, 3, { form: 'pil', f1: 'jern' }, -36, 108, 36); ny(4, 3.33, { form: 'pil', f1: 'jern' }, 36, 108, 36);
  const h = vask(hilsen).trim(); if (h) ny(5, 3, { form: 'ord', f1: 'titan', tekst: h }, 0, 96, 50); else ny(5, 3, { form: 'pil', f1: 'jern' }, 0, 112, 54); for (const v of [-1, 1]) { ny(5, 3.5, { form: 'kule', f1: 'jern', f2: 'strontium' }, 64 * v, 50, 14); ny(6, 0, { form: 'kule', f1: 'jern', f2: 'barium' }, 46 * v, 40, 11); }
  return L.sort((a, b) => a.t - b.t);
}
export const SHOWTID = 28 * SLAG; // sju takter

// ---------- hvor langt unna? ----------
export const RUNDER = 5, poeng = (gjett, ekte) => Math.max(0, Math.round(100 - 130 * Math.abs(gjett - ekte) / ekte));
export const nyAvstand = r => Math.round(400 * 6.5 ** r() / 10) * 10; // fra 400 meter til 2,6 kilometer

// ---------- nyttår ----------
export const nesteAar = (d = new Date()) => d.getFullYear() + (d.getMonth() === 11 ? 1 : 0), fyrtid = (d = new Date()) => (d.getMonth() === 11 && d.getDate() > 26) || (d.getMonth() === 0 && d.getDate() === 1);
// Sekunder igjen til midnatt på nyttårsaften, ellers null
export const tilMidnatt = (d = new Date()) => d.getMonth() === 11 && d.getDate() === 31 ? (new Date(d.getFullYear() + 1, 0, 1) - d) / 1e3 : null;
