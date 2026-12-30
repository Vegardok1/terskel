// Tverrsnittet: enden av en bjelke, tegnet med rektangler. Finner areal, tyngdepunkt og annet arealmoment slik du gjør det på papir.
// Et snitt er { R: [[s, x0, y0, x1, y1], …] } i millimeter, y oppover. s er 1 for stoff og 0 for hull, og det siste gjelder der de dekker hverandre.
const sum = (L, f) => L.reduce((q, l) => q + f(l), 0), NB = '\u00a0', rund = v => +v.toFixed(3);
export const MIN = 1; // mm

// Snittet delt i ruter langs alle kantene
export function felt(R) {
  const X = [...new Set(R.flatMap(r => [r[1], r[3]]))].sort((a, b) => a - b), Y = [...new Set(R.flatMap(r => [r[2], r[4]]))].sort((a, b) => a - b), F = Array.from({ length: Math.max(0, Y.length - 1) }, () => new Uint8Array(Math.max(0, X.length - 1)));
  for (const [s, x0, y0, x1, y1] of R) for (let j = Y.indexOf(y0); j < Y.indexOf(y1); j++) for (let i = X.indexOf(x0); i < X.indexOf(x1); i++) F[j][i] = s; return { X, Y, F };
}
// Vannrette bånd nedenfra: { y0, y1, seg: [[x0, x1], …], b }. Like bånd oppå hverandre slås sammen, så et T-snitt blir to deler
export function baand(R) {
  const { X, Y, F } = felt(R), ut = []; for (let j = 0; j < F.length; j++) { const seg = []; for (let i = 0; i < F[j].length; i++) if (F[j][i]) { if (seg.length && seg.at(-1)[1] === X[i]) seg.at(-1)[1] = X[i + 1]; else seg.push([X[i], X[i + 1]]); } if (!seg.length) continue; const l = ut.at(-1); if (l && l.y1 === Y[j] && JSON.stringify(l.seg) === JSON.stringify(seg)) l.y1 = Y[j + 1]; else ut.push({ y0: Y[j], y1: Y[j + 1], seg, b: rund(sum(seg, s => s[1] - s[0])) }); }
  return ut;
}
// Hvor mange løse biter det er. To hjørner som bare møtes i et punkt, henger ikke sammen
export function biter(B) { const N = B.flatMap((b, j) => b.seg.map((s, i) => ({ j, i, s, m: null }))); let n = 0; for (const a of N) { if (a.m !== null) continue; const K = [a]; a.m = n++; while (K.length) { const q = K.pop(); for (const p of N) if (p.m === null && Math.abs(p.j - q.j) === 1 && (p.j > q.j ? B[p.j].y0 === B[q.j].y1 : B[q.j].y0 === B[p.j].y1) && Math.min(p.s[1], q.s[1]) > Math.max(p.s[0], q.s[0])) { p.m = q.m; K.push(p); } } } return n; }

export function regn(d) {
  const B = baand(d.R); if (!B.length) return { tom: true, B, A: 0 }; const D = B.map(b => { const h = rund(b.y1 - b.y0); return { ...b, h, A: b.b * h, y: (b.y0 + b.y1) / 2 }; }), A = sum(D, b => b.A), yT = sum(D, b => b.A * b.y) / A, xT = sum(D, b => b.h * sum(b.seg, s => (s[1] ** 2 - s[0] ** 2) / 2)) / A;
  for (const b of D) { b.a = b.y - yT; b.I0 = b.b * b.h ** 3 / 12; b.I = b.I0 + b.A * b.a ** 2; } const I = sum(D, b => b.I), Iy = sum(D, b => b.h * sum(b.seg, s => ((s[1] - xT) ** 3 - (s[0] - xT) ** 3) / 3)), Ixy = sum(D, b => b.a * b.h * sum(b.seg, s => ((s[1] - xT) ** 2 - (s[0] - xT) ** 2) / 2));
  const bunn = D[0].y0, topp = D.at(-1).y1, x0 = Math.min(...D.map(b => b.seg[0][0])), x1 = Math.max(...D.map(b => b.seg.at(-1)[1])), o = topp - yT, u = yT - bunn, c = Math.max(o, u);
  return { B: D, A, yT, xT, I, Iy, Ixy, bunn, topp, x0, x1, h: topp - bunn, bredde: x1 - x0, o, u, c, W: I / c, Wo: I / o, Wu: I / u, biter: biter(D), skjev: Math.abs(Ixy) > 1e-4 * Math.sqrt(I * Iy), stiv: 12 * I / A ** 2 };
}
// Fire hjørner per rektangel, samlet til kanter rundt stoffet: [x0, y0, x1, y1], der stoffet alltid ligger til venstre
export function kanter(R) {
  const { X, Y, F } = felt(R), K = [], paa = (j, i) => !!F[j]?.[i]; for (let j = 0; j <= F.length; j++) for (let i = 0; i < X.length - 1; i++) { const o = paa(j, i), u = paa(j - 1, i); if (o !== u) K.push(o ? [X[i], Y[j], X[i + 1], Y[j]] : [X[i + 1], Y[j], X[i], Y[j]]); } for (let j = 0; j < F.length; j++) for (let i = 0; i < X.length; i++) { const h = paa(j, i), v = paa(j, i - 1); if (h !== v) K.push(h ? [X[i], Y[j + 1], X[i], Y[j]] : [X[i], Y[j], X[i], Y[j + 1]]); } return K;
}

// De samme kantene hektet sammen til ringer, uten unødige punkter på de rette strekkene
export function omrisset(R) {
  const K = kanter(R), F = new Map(), n = (x, y) => `${x},${y}`, ut = []; for (const k of K) { const s = n(k[0], k[1]); (F.get(s) || F.set(s, []).get(s)).push(k); }
  for (const k0 of K) { if (k0.b) continue; let k = k0; const P = []; while (k && !k.b) { k.b = 1; P.push([k[0], k[1]]); const L = (F.get(n(k[2], k[3])) || []).filter(q => !q.b), d = [Math.sign(k[2] - k[0]), Math.sign(k[3] - k[1])]; k = L.find(q => Math.sign(q[2] - q[0]) === -d[1] && Math.sign(q[3] - q[1]) === d[0]) || L[0]; } ut.push(P.filter((p, i) => { const a = P.at(i - 1), b = P[(i + 1) % P.length]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); })); }
  return ut;
}

// ---------- ferdige former ----------
const midt = (b, y0, y1, s = 1) => [s, -b / 2, y0, b / 2, y1];
export const MALER = [
  { id: 'rekt', navn: 'Firkant', felt: [['b', 'Bredde b', 60], ['h', 'Høyde h', 120]], lag: ({ b, h }) => [midt(b, 0, h)], feil: () => null },
  { id: 't', navn: 'T', felt: [['b', 'Flens b', 120], ['tf', 'Flens t', 20], ['h', 'Høyde h', 120], ['tw', 'Steg t', 15]], lag: ({ b, tf, h, tw }) => [midt(tw, 0, h - tf), midt(b, h - tf, h)], feil: v => v.tf >= v.h ? 'Flensen er tykkere enn hele høyden.' : v.tw > v.b ? 'Steget er bredere enn flensen.' : null },
  { id: 'i', navn: 'I', felt: [['b', 'Flens b', 100], ['tf', 'Flens t', 12], ['h', 'Høyde h', 160], ['tw', 'Steg t', 8]], lag: ({ b, tf, h, tw }) => [midt(b, 0, tf), midt(tw, tf, h - tf), midt(b, h - tf, h)], feil: v => 2 * v.tf >= v.h ? 'De to flensene er tykkere enn hele høyden.' : v.tw > v.b ? 'Steget er bredere enn flensen.' : null },
  { id: 'u', navn: 'U', felt: [['b', 'Bredde b', 120], ['h', 'Høyde h', 80], ['t', 'Tykk t', 12]], lag: ({ b, h, t }) => [midt(b, 0, h), midt(b - 2 * t, t, h, 0)], feil: v => 2 * v.t >= v.b || v.t >= v.h ? 'Veggene er for tykke.' : null },
  { id: 'boks', navn: 'Hult', felt: [['b', 'Bredde b', 80], ['h', 'Høyde h', 120], ['t', 'Vegg t', 8]], lag: ({ b, h, t }) => [midt(b, 0, h), midt(b - 2 * t, t, h - t, 0)], feil: v => 2 * v.t >= Math.min(v.b, v.h) ? 'Veggene er for tykke.' : null },
  { id: 'l', navn: 'L', felt: [['b', 'Bredde b', 100], ['h', 'Høyde h', 100], ['t', 'Tykk t', 12]], lag: ({ b, h, t }) => [[1, -b / 2, 0, b / 2, t], [1, -b / 2, t, -b / 2 + t, h]], feil: v => v.t >= Math.min(v.b, v.h) ? 'Veggene er for tykke.' : null },
];
export const mal = id => MALER.find(m => m.id === id), standard = id => Object.fromEntries(mal(id).felt.map(([k, , v]) => [k, v]));
export const fraMal = (id, v, snudd = false) => { const d = { R: mal(id).lag(v).map(r => r.map(rund)), mal: id, v: { ...v } }; return snudd ? snu(d) : d; };
export const snu = d => { const r = regn(d); return r.tom ? d : { R: d.R.map(([s, x0, y0, x1, y1]) => [s, x0, rund(r.topp + r.bunn - y1), x1, rund(r.topp + r.bunn - y0)]), ...(d.mal && { mal: d.mal, v: d.v, ...(!d.snudd && { snudd: 1 }) }) }; };
// Legg til eller ta bort et rektangel. Rektangler som er helt dekket, glemmes
export const legg = (d, s, a, b) => { const q = [s, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; if (q[3] - q[1] < MIN || q[4] - q[2] < MIN) return d; const R = d.R.filter(r => !(r[1] >= q[1] && r[2] >= q[2] && r[3] <= q[3] && r[4] <= q[4])); if (s || R.some(r => r[0])) R.push(q); while (R.length && !R[0][0]) R.shift(); return ren({ R }); };
// Mange strøk etter hverandre skrives om til få rektangler
export const ren = d => (d.R.length < 12 ? d : { R: baand(d.R).flatMap(b => b.seg.map(s => [1, s[0], b.y0, s[1], b.y1])) });
export function vask(d) { const R = Array.isArray(d?.R) ? d.R.slice(0, 200).filter(r => Array.isArray(r) && r.length === 5 && r.every(Number.isFinite) && Math.max(...r.map(Math.abs)) <= 5000 && r[3] - r[1] >= MIN && r[4] - r[2] >= MIN).map(r => [r[0] ? 1 : 0, ...r.slice(1).map(rund)]) : []; if (!R.some(r => r[0])) return null; const m = mal(d.mal), v = m && m.felt.every(([k]) => d.v?.[k] > 0 && d.v[k] <= 5000) && !m.feil(d.v) ? Object.fromEntries(m.felt.map(([k]) => [k, +d.v[k]])) : null; return { R, ...(v && { mal: d.mal, v, ...(d.snudd && { snudd: 1 }) }) }; }

// Strekk og trykk hver for seg når M gir trykk øverst. m er { ft, fc, fy } i Pa. kap er momentet som bruker opp alt, i Nmm
export function styrke(r, M, m) {
  const topp = M * r.o / r.I, bunn = M * r.u / r.I, ft = (m.fy || m.ft) / 1e6, fc = (m.fy || m.fc) / 1e6, bt = topp / fc, bs = bunn / ft; return { topp, bunn, ft, fc, trykk: bt, strekk: bs, bruk: Math.max(bt, bs), iTrykk: bt > bs, kap: 1 / Math.max(r.o / r.I / fc, r.u / r.I / ft) };
}

// ---------- utregningen ----------
const tusen = s => s.replace(/^(−?)(\d{5,})/, (_, m, q) => m + q.replace(/\B(?=(\d{3})+$)/g, NB)), nn = (v, n = 5) => { if (Math.abs(v) < 1e-9) return '0'; const a = Math.abs(v), s = a >= 10 ** (n - 1) ? String(Math.round(+v.toPrecision(Math.max(n, 1)))) : String(+v.toPrecision(n)); return tusen(s.replace('.', ',').replace('-', '−')); }, SENK = '₁₂₃₄₅₆₇₈₉'; export const nr = i => (i < 9 ? SENK[i] : `₍${i + 1}₎`);
// Hver del er [overskrift, linjer]. M i Nmm når du vil ha spenningen også
export function steg(d, M = 0) {
  const r = regn(d); if (r.tom) return []; const { B } = r, en = B.length === 1 && B[0].seg.length === 1, n4 = v => nn(v, 4), fra = r.bunn, y = b => b.y - fra, yT = r.yT - fra, ut = [], bred = b => (b.seg.length > 1 ? `(${b.seg.map(s => nn(s[1] - s[0])).join(' + ')})` : nn(b.b));
  if (en) { const b = B[0]; return [['Tyngdepunktet', ['Et rektangel er likt på begge sider, så det ligger midt i.', `y = h / 2 = ${nn(b.h)} / 2 = ${nn(yT)} mm`]], ['Annet arealmoment', [`I = b · h³ / 12 = ${nn(b.b)} · ${nn(b.h)}³ / 12 = ${nn(r.I)} mm⁴`]], ...motstand(r, M, n4)]; }
  ut.push([B.length === 1 ? 'Arealet' : `Del det i ${B.length} deler`, B.map((b, i) => `A${nr(i)} = ${bred(b)} · ${nn(b.h)} = ${nn(b.A)} mm², med midten ${nn(y(b))} mm over bunnen`)]);
  ut.push(['Tyngdepunktet', ['Hver del trekker mot sin egen midte, etter hvor stor den er:', `y = (${B.map((_, i) => `A${nr(i)} · y${nr(i)}`).join(' + ')}) / A`, `y = (${B.map(b => `${nn(b.A)} · ${nn(y(b))}`).join(' + ')}) / ${nn(r.A)} = ${nn(yT)} mm over bunnen`]]);
  ut.push(['Annet arealmoment', ['Hver del har sitt eget, og så et tillegg for hvor langt den ligger fra tyngdepunktet (Steiners setning). a er den avstanden:', ...B.map((b, i) => (Math.abs(b.a) < 1e-6 * r.h ? `I${nr(i)} = b · h³ / 12 = ${bred(b)} · ${nn(b.h)}³ / 12 = ${nn(b.I)} mm⁴, for den ligger midt i` : `I${nr(i)} = b · h³ / 12 + A · a² = ${bred(b)} · ${nn(b.h)}³ / 12 + ${nn(b.A)} · ${nn(Math.abs(b.a))}² = ${nn(b.I)} mm⁴`)), `I = ${B.map(b => nn(b.I)).join(' + ')} = ${nn(r.I)} mm⁴`]]);
  return [...ut, ...motstand(r, M, n4)];
}
function motstand(r, M, n4) {
  const lik = Math.abs(r.o - r.u) < 1e-6 * r.h, L = [lik ? `Fra tyngdepunktet er det like langt til toppen og bunnen: c = ${nn(r.c)} mm` : `Det er lengst til ${r.u > r.o ? 'bunnen' : 'toppen'}: c = ${nn(r.c)} mm${r.u > r.o ? '' : `, for ${nn(r.h)} − ${nn(r.u)} = ${nn(r.o)}`}`, `W = I / c = ${nn(r.I)} / ${nn(r.c)} = ${nn(r.W)} mm³`], ut = [['Motstandsmomentet', L]];
  if (M) { const s = [`σ = M / W = ${nn(M)} / ${nn(r.W)} = ${n4(M / r.W)} MPa${lik ? '' : ` ${r.u > r.o ? 'nederst' : 'øverst'}`}`]; if (!lik) { const c = Math.min(r.o, r.u); s.push(`I den andre kanten er det M · c / I = ${nn(M)} · ${nn(c)} / ${nn(r.I)} = ${n4(M * c / r.I)} MPa`); } ut.push(['Spenningen', s]); } return ut;
}
export const somTekst = (d, M) => { const r = regn(d); return ['Tverrsnitt i millimeter', `Areal A = ${nn(r.A)} mm²`, '', ...steg(d, M).flatMap(([t, L]) => [t, ...L, '']), 'Regnet ut i Bære eller briste'].join('\n'); };

// ---------- utfordringen ----------
// Like mye stoff hver gang, og ei ramme å holde seg innenfor. Hvor mange ganger så stiv som en firkant blir den?
export const RAMME = 120, STOFF = 3600, TYNNEST = 5, MEDALJER = [4, 6, 7.8];
export function dom(d) {
  const r = regn(d); if (r.tom) return { r, ok: false, hvorfor: 'Tegn noe først.' }; const tynn = Math.min(...r.B.map(b => b.h), ...r.B.flatMap(b => b.seg.map(s => s[1] - s[0]))), hvorfor = r.A > STOFF + .5 ? `Den bruker ${nn(r.A - STOFF)} mm² for mye.` : r.biter > 1 ? `Den er i ${r.biter} løse biter, og da jobber de ikke sammen.` : r.h > RAMME || r.bredde > RAMME ? `Den må få plass i ${RAMME} × ${RAMME} mm.` : tynn < TYNNEST ? `Ingen del kan være tynnere enn ${TYNNEST} mm. Da buler den ut før den bærer.` : null;
  const stiv = 12 * r.I / STOFF ** 2; return { r, ok: !hvorfor, hvorfor, stiv, stjerner: hvorfor ? 0 : MEDALJER.filter(m => stiv >= m).length };
}

// ---------- øving ----------
// Et tilfeldig snitt og tre spørsmål. Samme frø gir samme oppgave
export function oppgave(fro, tving = null) {
  let f = (fro * 48271 + 11) % 2147483647; const R = () => (f = f * 16807 % 2147483647) / 2147483647, v = L => L[Math.floor(R() * L.length)], slag0 = v(['t', 't', 'nedt', 'i2', 'i2', 'u', 'u', 'boks', 'i']), slag = tving || slag0, b = v([80, 100, 120, 150, 160, 200]), t = v([10, 12, 15, 20]), hs = v([80, 90, 100, 120, 150, 160, 180]), tw = v([6, 8, 10, 12]); let d, tekst;
  if (slag === 't' || slag === 'nedt') { d = slag === 't' ? { R: [midt(tw, 0, hs), midt(b, hs, hs + t)] } : { R: [midt(b, 0, t), midt(tw, t, t + hs)] }; tekst = `Et T-snitt har flens ${b} × ${t} mm ${slag === 't' ? 'øverst' : 'nederst'} og steg ${tw} × ${hs} mm.`; }
  else if (slag === 'i2') { let b2 = v([60, 80, 100, 120, 160, 200]); if (b2 === b) b2 += 40; d = { R: [midt(b2, 0, t), midt(tw, t, t + hs), midt(b, t + hs, 2 * t + hs)] }; tekst = `Et I-snitt har øvre flens ${b} × ${t} mm, nedre flens ${b2} × ${t} mm og steg ${tw} × ${hs} mm.`; }
  else if (slag === 'i') { d = { R: [midt(b, 0, t), midt(tw, t, t + hs), midt(b, t + hs, 2 * t + hs)] }; tekst = `Et I-snitt har to like flenser på ${b} × ${t} mm og steg ${tw} × ${hs} mm.`; }
  else if (slag === 'u') { const h = v([60, 80, 100]); d = fraMal('u', { b, h, t }); tekst = `Et U-snitt er ${b} mm bredt og ${h} mm høyt. Det er ${t} mm tykt overalt, med åpningen opp.`; }
  else { const h = hs + 20; d = fraMal('boks', { b, h, t: v([5, 8, 10]) }); tekst = `Et hult snitt er ${b} mm bredt og ${h} mm høyt, med ${d.v.t} mm tykke vegger.`; }
  const r = regn(d), M = +(r.W * (60 + 120 * R())).toPrecision(2); return { fro, d: { R: d.R }, M, mat: 'staal', r, tekst: `${tekst} Momentet er ${nn(M / 1e6)} kNm.`.replace(/ (×|mm|kNm)/g, `${NB}$1`).replace(/× /g, `×${NB}`), S: [{ id: 'y', navn: 'Hvor høyt over bunnen ligger tyngdepunktet?', enhet: 'mm', svar: r.yT - r.bunn }, { id: 'I', navn: 'Hvor stort er arealmomentet I?', enhet: 'mm⁴', svar: r.I }, { id: 's', navn: 'Hvor stor er den største spenningen?', enhet: 'MPa', svar: M / r.W }] };
}
// «158,97», «17,4 · 10^6», «17,4e6 mm4», «1741 cm⁴», «0,17 GPa» → tallet i enheten det er spurt om, eller null
export function lesSvar(tekst, enhet) {
  const OPP = '⁰¹²³⁴⁵⁶⁷⁸⁹', t = String(tekst).toLowerCase().replace(/[\s\u00a0\u202f]/g, '').replace(/,/g, '.').replace(/−/g, '-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, q => '^' + [...q].map(c => OPP.indexOf(c)).join('')), m = t.match(/^(\d*\.?\d+)(?:(?:[·*x×]10\^?|e)\+?(\d+))?([a-zμ/]*\^?\d?)$/); if (!m) return null; const v = parseFloat(m[1]) * 10 ** +(m[2] || 0), e = m[3].replace('^', ''), K = { mm: { '': 1, mm: 1, cm: 10, m: 1e3 }, 'mm⁴': { '': 1, mm4: 1, cm4: 1e4, m4: 1e12 }, MPa: { '': 1, mpa: 1, 'n/mm2': 1, 'n/mm': NaN, kpa: 1e-3, gpa: 1e3, pa: 1e-6 } }[enhet][e]; return K > 0 && Number.isFinite(v) ? v * K : null;
}
export const riktig = (q, v) => v !== null && Math.abs(v / q.svar - 1) < .015;
// Kjente feil gir et kjent tall. Da kan vi si hva som gikk galt, og ikke bare at det gikk galt
export function tips(o, q, v) {
  const { r, M } = o, { B } = r, er = x => x > 0 && Math.abs(v / x - 1) < .015, potens = [1, 2, 3, 4, 6, 9].some(n => er(q.svar * 10 ** n) || er(q.svar / 10 ** n)), y = b => b.y - r.bunn;
  if (q.id === 'y') return er(r.h - q.svar) ? 'Det er målt fra toppen. Her er det spurt om høyden over bunnen.' : er(sum(B, y) / B.length) ? 'Det er midt mellom midtpunktene. Den største delen skal telle mest: gang hver høyde med arealet.' : er(r.h / 2) ? 'Det er midt i høyden. Tyngdepunktet ligger nærmere den delen som har mest stoff.' : potens ? 'Riktige siffer, men se på enheten. Svaret skal være i mm.' : 'Finn arealet og midten av hver del. y = (A₁ · y₁ + A₂ · y₂ + …) / A.';
  if (q.id === 'I') return er(sum(B, b => b.I0)) ? 'Det er bare b · h³ / 12 for hver del. Du mangler tillegget A · a² for delene som ikke ligger midt i.' : er(sum(B, b => b.A * b.a ** 2)) ? 'Det er bare tilleggene A · a². Hver del har b · h³ / 12 for seg selv også.' : er(sum(B, b => b.I0 + b.A * y(b) ** 2)) ? 'Her er avstandene målt fra bunnen. De skal måles fra tyngdepunktet.' : er(r.Iy) ? 'Det er om den loddrette aksen. Her bøyes den opp og ned.' : er(r.bredde * r.h ** 3 / 12) ? 'Det er for en massiv firkant. Hullrommet skal ikke være med.' : potens ? 'Riktige siffer, men feil tierpotens. 1 cm⁴ er 10 000 mm⁴.' : 'For hver del: b · h³ / 12 + A · a², der a er avstanden fra delens midte til tyngdepunktet. Legg dem sammen.';
  const c = Math.min(r.o, r.u); return er(M * c / r.I) ? 'Det er spenningen i den andre kanten. Den er størst lengst fra tyngdepunktet.' : er(M / r.A) ? 'Momentet skal deles på W, ikke på arealet.' : er(M * r.h / r.I) ? 'Her er hele høyden brukt. Bruk avstanden fra tyngdepunktet til den ytterste kanten.' : er(M * r.h / 2 / r.I) ? 'Her er halve høyden brukt. Tyngdepunktet ligger ikke midt i, så bruk den lengste avstanden.' : potens ? 'Riktige siffer, men feil tierpotens. 1 kNm er 1 000 000 Nmm, og 1 N/mm² er 1 MPa.' : 'σ = M · c / I, der c er avstanden fra tyngdepunktet til den kanten som er lengst unna.';
}
