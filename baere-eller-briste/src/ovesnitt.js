// Tverrsnitt som øvinger: et snitt med mål, og spørsmål om tyngdepunktet, arealmomentet og spenningen. Brukes av ove.js.
// Oppgaven er { tverr: 1, slag, fro }: formen er den samme hver gang, og frøet gir målene. Tyngdepunktet prøves på ordentlig: snittet legges ned på en smal søyle.
import * as S from './tverrsnitt.js';
import * as G from './geom.js';
import { World } from './world.js';
import { NB } from './ovetall.js';

export const SLAG = { t: 'T-snitt', nedt: 'T-snitt opp ned', i2: 'I-snitt med ulike flenser', u: 'U-snitt', boks: 'Hult snitt', i: 'I-snitt' }, FLYT = 235, SKJEVT = ['t', 'nedt', 'i2', 'u'];
export const kan = o => o?.tverr === 1 && Object.hasOwn(SLAG, o.slag) && Number.isInteger(o.fro) && o.fro > 0;
const skille = r => Math.min(...r.B.slice(0, -1).map(b => Math.abs(b.y1 - r.yT)), Infinity) / r.h; // hvor nær tyngdepunktet er en skjøt mellom to deler
// Samme slag, nye mål. Tyngdepunktet skal ikke ligge akkurat i skjøten, for da kan det ikke veies
export function nyeTall(o, fro) { for (let k = 0; k < 40; k++) { const ny = { tverr: 1, slag: o.slag, fro: (fro * 31 + k * 977) % 999983 + 1 }, r = hent(ny).r; if (skille(r) > .035 && (!SKJEVT.includes(o.slag) || Math.abs(r.yT - r.bunn - r.h / 2) > .05 * r.h)) return ny; } return { tverr: 1, slag: o.slag, fro: fro % 999983 + 1 }; }
export const hent = o => S.oppgave(o.fro, o.slag);
export const navnPaa = o => SLAG[o.slag];
// Andre spørsmål når den kommer igjen: spenningen i den andre kanten, eller momentet stålet tåler
export const utgave = (o, nr) => (nr % 3 === 1 ? (SKJEVT.includes(o.slag) ? 'kant' : 'W') : nr % 3 === 2 ? 'taal' : null);
export function tekst(o, { utg = null } = {}) { const q = hent(o), t = q.tekst.replace(/ Momentet er .*$/, ''), M = q.tekst.match(/Momentet er .*$/)[0]; return utg === 'taal' ? `${t} Det er av stål som flyter ved ${FLYT}${NB}MPa.` : `${t} ${M.replace('Momentet er', 'Bøyemomentet er').replace(/\.$/, '')} og gir trykk på oversiden.`; }
export function sporsmal(o, { utg = null } = {}) {
  const { d, M, r } = hent(o), L = S.steg(d, M), finn = re => L.find(([t]) => re.test(t))?.[1] || [], n = v => (v >= 1e4 ? String(Math.round(+v.toPrecision(5))).replace(/\B(?=(\d{3})+$)/g, NB) : String(+v.toPrecision(4)).replace('.', ',')), lik = Math.abs(r.o - r.u) < 1e-6 * r.h, opp = r.o > r.u, c2 = Math.min(r.o, r.u), W = finn(/^Motstand/), Q = [];
  Q.push({ id: 'y', tekst: 'Høyden fra bunnen opp til tyngdepunktet', enhet: 'mm', svar: r.yT - r.bunn, steg: [lik ? 'Se om snittet er likt oppe og nede.' : 'Del snittet i rektangler. Finn arealet og midten av hvert.', ...(lik ? [`Det er det, så tyngdepunktet ligger midt i: ${n(r.h)} / 2 = ${n(r.h / 2)} mm.`] : [...finn(/^Del|^Arealet/), ...finn(/^Tyngdepunktet/)])] });
  Q.push({ id: 'I', tekst: 'Arealmomentet I om den vannrette aksen', enhet: 'mm⁴', svar: r.I, steg: [r.B.length > 1 ? 'I for hele snittet er summen av I for hver del, pluss A · a² for delene som ikke ligger midt i.' : 'I = b · h³ / 12.', ...finn(/^Annet/)] });
  if (utg === 'W') Q.push({ id: 'W', tekst: 'Motstandsmomentet W', enhet: 'mm³', svar: r.W, steg: ['Del I på avstanden fra tyngdepunktet til den ytterste kanten.', ...W] });
  if (utg === 'taal') Q.push({ id: 'T', tekst: 'Det største momentet stålet tåler før det flyter', enhet: 'kNm', svar: FLYT * r.W / 1e6, steg: ['Spenningen er størst i den kanten som er lengst fra tyngdepunktet. Sett den lik flytegrensen: M = σ · W.', ...W, `M = ${FLYT} N/mm² · ${n(r.W)} mm³ = ${n(+(FLYT * r.W).toPrecision(4))} Nmm = ${n(FLYT * r.W / 1e6)} kNm`] });
  else { Q.push({ id: 's', tekst: 'Den største bøyespenningen', enhet: 'MPa', svar: M / r.W, steg: ['σ = M · c / I, der c er avstanden fra tyngdepunktet til den kanten som er lengst unna. Regn med Nmm og mm.', ...W, ...finn(/^Spenningen/).slice(0, 1)] }); if (utg === 'kant') Q.push({ id: 'k', tekst: `Spenningen i ${opp ? 'underkanten' : 'overkanten'}`, enhet: 'MPa', svar: M * c2 / r.I, steg: [`Samme formel, men med avstanden til ${opp ? 'bunnen' : 'toppen'}.`, `c = ${n(c2)} mm`, `σ = ${n(M)} · ${n(c2)} / ${n(r.I)} = ${n(M * c2 / r.I)} MPa`] }); }
  return { tverr: true, o, r, d, M, utg, snitt: false, Q, tegn: false, merk: 'Målene står på tegningen.' };
}
export function vurder(sp, q, v, alle = {}, TOL = .015) {
  const { r, M } = sp, s = q.svar, a = Math.abs(v), er = (x, t = .008) => x > 0 && Math.abs(a / x - 1) < t, feil = (tips, folge = false) => ({ rett: false, kjent: true, tips, ...(folge && { folge: true }) }); if (Math.abs(a / s - 1) <= TOL) return v < 0 && q.id === 'y' ? feil('Høyden over bunnen er aldri minus.') : { rett: true, tips: '' };
  // følgefeil: samme regnestykke, men med det du fikk lenger oppe
  const gal = i => { const p = sp.Q.find(p => p.id === i), w = alle[i]; return p && w !== undefined && w !== null && Math.abs(Math.abs(w) / p.svar - 1) > TOL ? Math.abs(w) : null; }, y0 = r.yT - r.bunn, yg = gal('y'), Ig = gal('I'), Wg = gal('W'), Iy = yg === null ? null : r.B.reduce((k, b) => k + b.I0 + b.A * (b.y - r.bunn - yg) ** 2, 0), cc = (y, liten) => (liten ? Math.min : Math.max)(Math.abs(r.h - y), Math.abs(y));
  if (q.id === 'I' && Iy && er(Iy)) return feil('Riktig regnet videre fra tyngdepunktet ditt, men det er feil.', true);
  if (q.id !== 'y' && q.id !== 'I') { const f = (I, y) => (q.id === 'W' ? I / cc(y) : q.id === 'T' ? FLYT * I / cc(y) / 1e6 : q.id === 'k' ? M * cc(y, true) / I : M * cc(y) / I); if (Ig !== null && (er(f(Ig, y0)) || (yg !== null && er(f(Ig, yg))))) return feil('Riktig regnet videre fra I, men den er feil.', true); if (yg !== null && (er(f(r.I, yg)) || (Iy && er(f(Iy, yg))))) return feil('Riktig regnet videre fra tyngdepunktet ditt, men det er feil.', true); if (Wg !== null && q.id === 's' && er(M / Wg)) return feil('Riktig regnet videre fra W, men den er feil.', true); }
  const c = Math.min(r.o, r.u), ti = [1, 2, 3, 4, 5, 6, 9].some(k => er(s * 10 ** k) || er(s / 10 ** k));
  if (q.id === 'k') return feil(er(M / r.W) ? 'Det er spenningen i den andre kanten, der den er størst.' : ti ? 'Riktige siffer, men feil tierpotens. 1 kNm er 1 000 000 Nmm, og 1 N/mm² er 1 MPa.' : 'σ = M · c / I, der c er avstanden fra tyngdepunktet til akkurat denne kanten.');
  if (q.id === 'W' || q.id === 'T') { const k = q.id === 'W' ? 1 : FLYT / 1e6; return feil(er(r.I / c * k) ? 'Her er avstanden til den nærmeste kanten brukt. Bruk den lengste.' : er(r.I / r.h * k) ? 'Her er hele høyden brukt. Bruk avstanden fra tyngdepunktet til den ytterste kanten.' : er(r.I / (r.h / 2) * k) ? 'Her er halve høyden brukt. Tyngdepunktet ligger ikke midt i, så bruk den lengste avstanden.' : ti ? 'Riktige siffer, men feil tierpotens. 1 kNm er 1 000 000 Nmm.' : q.id === 'W' ? 'W = I / c, der c er avstanden fra tyngdepunktet til den ytterste kanten.' : 'M = σ · I / c, der c er avstanden til den ytterste kanten.'); }
  return feil(S.tips({ r, M }, q, a));
}
// Formen på spennet i brua: hvor bredt snittet er fra bunnen til toppen
export function momentform(o, N = 12) { const { r } = hent(o), b = y => r.B.find(q => y >= q.y0 && y < q.y1 + 1e-9)?.b || 0, V = Array.from({ length: N + 1 }, (_, i) => b(r.bunn + r.h * Math.min(.999, Math.max(.001, i / N)))), t = Math.max(...V); return V.map(v => +(.15 + .85 * v / t).toFixed(3)); }

const malO = slag => ({ tverr: 1, slag, fro: 1 });
export const MALER = [{ id: 's-t', navn: 'T-snitt', o: nyeTall(malO('t'), 12) }, { id: 's-i2', navn: 'Ulike flenser', o: nyeTall(malO('i2'), 5) }, { id: 's-u', navn: 'U-snitt', o: nyeTall(malO('u'), 3) }, { id: 's-boks', navn: 'Hult snitt', o: nyeTall(malO('boks'), 8) }];

// ---------- på bordet ----------
// Snittet i akryl, så stort at det fyller bildet. vei(y) legger det ned med toppen mot høyre, på en søyle y millimeter fra bunnen
export function bord(sp) {
  const { r, d } = sp, k = .3 / Math.max(r.h, r.bredde), ring = S.omrisset(d.R), xm = (r.x0 + r.x1) / 2, P = (x, y) => [(x - xm) * k, (y - r.bunn) * k - r.h * k / 2], flate = ring.map(R => R.map(p => P(...p))), GULV = -.205, b2 = r.bredde * k / 2;
  const lag = () => new World({ bredde: .6, t: .02, mat: 'akryl' }), plate = (w, dreid) => w.add({ type: 'del', mat: 'akryl', uknuselig: 1, flate: (dreid ? flate.map(R => R.map(([x, y]) => [y, -x])) : flate) }); // en kvart omdreining med klokka: opp blir høyre
  // undersiden når den ligger: hvor langt ned den går ved høyden y, og hvor langt den samme kanten varer
  const under = y => { const i = r.B.findIndex((b, j) => y < b.y1 - r.bunn || j === r.B.length - 1), b = r.B[i], w = q => Math.max(...q.seg.map(s => Math.max(Math.abs(s[0] - xm), Math.abs(s[1] - xm)))), v = w(b); let a = b.y0 - r.bunn, c = b.y1 - r.bunn; for (let j = i - 1; j >= 0 && w(r.B[j]) === v; j--) a = r.B[j].y0 - r.bunn; for (let j = i + 1; j < r.B.length && w(r.B[j]) === v; j++) c = r.B[j].y1 - r.bunn; return [v, a, c]; };
  return { k, P, r, rader: [], merker: [], maal: [], ramme: [-Math.max(.24, b2 + .12), GULV - .015, Math.max(.27, b2 + .17), r.h * k / 2 + .055],
    verden: () => { const w = lag(); plate(w, false); return w; },
    vei: y => { const w = lag(); w.uknuselig = true; const [v, a, c] = under(Math.max(.01 * r.h, Math.min(.99 * r.h, y))), hb = .024 * r.h, fri = .004 * r.h, x0 = Math.max(y - hb, a + (a > 0 ? fri : 0)), x1 = Math.min(y + hb, c - (c < r.h ? fri : 0)), X = u => u * k - r.h * k / 2, topp = -v * k - .0012; w.add({ type: 'fast', flate: [[[X(x0), GULV], [X(x1), GULV], [X(x1), topp], [X(x0), topp]]] }).laast = 1; w.add({ type: 'fast', flate: [[[-.5, GULV - .03], [.5, GULV - .03], [.5, GULV], [-.5, GULV]]] }).laast = 1; plate(w, true); return w; } };
}
// Har den tippet? Gir 0 så lenge den ligger, og 1 eller −1 for hvilken vei den gikk først (1 er mot toppen). Spør for hvert bilde
export const tippet = w => (w._tippet ||= (a => (Math.abs(a) < .09 ? 0 : a < 0 ? 1 : -1))(w.ting.find(t => t.type === 'del')?.a || 0));

// Snittet som en liten tegning til lista
export function skisse(o) {
  const NS = 'http://www.w3.org/2000/svg', { r, d } = hent(o), k = Math.min(64 / r.h, 120 / r.bredde), xm = (r.x0 + r.x1) / 2, P = ([x, y]) => `${(120 + (x - xm) * k).toFixed(1)} ${(78 - (y - r.bunn) * k).toFixed(1)}`, el = (n, a) => { const e = document.createElementNS(NS, n); for (const [q, v] of Object.entries(a)) e.setAttribute(q, v); return e; }, s = el('svg', { viewBox: '0 0 240 92', class: 'skisse snittskisse', 'aria-hidden': 'true' }), y = 78 - (r.yT - r.bunn) * k;
  s.append(el('path', { d: S.omrisset(d.R).map(R => `M${R.map(P).join('L')}Z`).join(''), class: 'snittflate', 'fill-rule': 'evenodd' }), el('path', { d: `M${120 - r.bredde * k / 2 - 14} ${y}H${120 + r.bredde * k / 2 + 14}`, class: 'akse' })); return s;
}
