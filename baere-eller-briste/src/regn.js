// Regn først: oppgaver i eksamensstil med tilfeldige tall. Du svarer, slipper lasten, og verdenen måler det samme.
import { World } from './world.js';
import * as G from './geom.js';
import { diagram } from './diagram.js';
import { MATERIALER } from './materials.js';
import { kraft, moment, vekt } from './tall.js';

const g = 9.81, AKRYL = MATERIALER.akryl, T = .01, mm = m => `${Math.round(m * 1000)} mm`, n3 = v => String(+v.toPrecision(3)).replace('.', ','), N = v => `${n3(v)} N`;
const terning = fro => { let s = (fro * 2654435761 >>> 0) || 1; const r = () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 1831565813 | 0) >>> 0) / 4294967296; r(); r(); return { velg: l => l[Math.floor(r() * l.length)], r }; };
const verden = () => new World({ bredde: 1.2, t: T, mat: 'akryl' }), del = (w, flate, o) => w.add({ type: 'del', flate, mat: 'akryl', ...o }), rull = (w, x, y, mu = 0) => w.add({ type: 'fast', flate: G.circle(x, y - .018, .018, 32), mu }), sokkel = (w, x, y0, y1) => w.add({ type: 'fast', flate: G.rect(x, (y0 + y1) / 2, .07, y1 - y0) });
const heng = (w, x, y, kg, ned = .2) => { const l = w.add({ type: 'lodd', x, y: y - ned - .09, kg, str: .045 }); w.join({ type: 'tau', a: [x, y], b: [x, l.y + l.str * .8] }); return l; };
const bjelken = w => w.ting.find(t => t.type === 'del'), nedre = (t, x) => { const f = t.fem, p = t.x, b = G.bounds(t.flate), s = f.sample(t._s, 3, x - p, b[1] + (b[3] - b[1]) * .004); return s ? Math.abs(s[0]) : 0; };
const spenning = (M, h) => 6 * M / (T * h * h), sLinjer = (M, h) => [`W = b · h² / 6 = 10 · ${Math.round(h * 1e3)}² / 6 = ${n3(T * h * h / 6 * 1e9)} mm³`, `σ = M / W = ${n3(M * 1e3)} Nmm / ${n3(T * h * h / 6 * 1e9)} mm³`, `σ = ${n3(spenning(M, h) / 1e6)} MPa`];

export const TYPER = [
  { id: 'bjelke', navn: 'Bjelke på to støtter', lag(R) {
    const L = R.velg([.5, .6, .7, .8]), a = R.velg([.1, .15, .2, .25, .3].filter(v => v < L * .55)), m = R.velg([15, 20, 25, 30]), h = R.velg([.04, .05]), F = m * g, A = F * (L - a) / L, M = A * a, y = .55, x0 = -L / 2;
    return { tekst: `Bjelken ligger på to støtter med ${mm(L)} mellom. Den er ${mm(h)} høy og 10 mm tykk. Loddet på ${m} kg henger ${mm(a)} fra A.`, ramme: [-L / 2 - .1, .14, L / 2 + .1, .7],
      verden() { const w = verden(); sokkel(w, x0, .2, y - h / 2 - .036); sokkel(w, -x0, .2, y - h / 2 - .036); rull(w, x0, y - h / 2, .8); rull(w, -x0, y - h / 2); /* A holder igjen sidelengs, B ruller */ del(w, G.rect(0, y, L + .1, h)); heng(w, x0 + a, y, m); return w; },
      maal: [[[x0, y + h / 2], [x0 + a, y + h / 2], 26, mm(a)], [[x0, y + h / 2], [-x0, y + h / 2], 54, mm(L)]], merker: [[x0, y - h / 2, 'A'], [-x0, y - h / 2, 'B']], diagram: true,
      sporsmal: [{ tekst: 'Støttekraften i A', enhet: 'N', svar: A, vis: kraft, maaling: w => w.kontakter.filter(k => Math.abs(k.x - x0) < .03 && (k.a === bjelken(w) || k.b === bjelken(w))).reduce((s, k) => s + Math.abs(k.fy), 0), steg: ['Summen av momentene om B er null.', `A · ${mm(L)} = ${N(F)} · ${mm(L - a)}`, `A = ${N(A)}`] },
        { tekst: 'Det største bøyemomentet', enhet: 'Nm', svar: M, vis: moment, maaling: w => diagram(bjelken(w))?.maksM.v, steg: ['Momentet er størst rett over loddet.', 'M = A · a', `M = ${N(A)} · ${n3(a)} m = ${n3(M)} Nm`] },
        { tekst: 'Den største bøyespenningen', enhet: 'MPa', svar: spenning(M, h) / 1e6, vis: v => `${n3(v)} MPa`, tol: .09, maaling: w => nedre(bjelken(w), x0 + a) / 1e6, steg: sLinjer(M, h) }] }; } },
  { id: 'utkraget', navn: 'Bjelke fast i veggen', lag(R) {
    const L = R.velg([.25, .3, .35, .4, .45]), m = R.velg([3, 4, 5, 6, 8]), h = R.velg([.03, .04, .05]), F = m * g, M = F * L, y = .5, x0 = -.22, maks = AKRYL.ft * T * h * h / 6 / g / L;
    return { tekst: `Bjelken stikker ${mm(L)} ut fra veggen, der den sitter helt fast. Den er ${mm(h)} høy og 10 mm tykk. Loddet på ${m} kg henger ytterst.`, ramme: [x0 - .16, .12, x0 + L + .14, .66],
      verden() { const w = verden(), v = w.add({ type: 'fast', flate: G.rect(x0 - .07, .45, .14, .5) }), b = del(w, G.rect(x0 + (L - .02) / 2, y, L + .06, h)); w.join({ type: 'feste', x: x0, y, ting: [b, v] }); heng(w, x0 + L, y, m, .16); return w; },
      maal: [[[x0, y + h / 2], [x0 + L, y + h / 2], 28, mm(L)]], merker: [], diagram: true,
      sporsmal: [{ tekst: 'Momentet ved veggen', enhet: 'Nm', svar: M, vis: moment, maaling: w => Math.abs(diagram(bjelken(w))?.maksM.v || 0), steg: ['Armen er hele lengden på bjelken.', `M = F · L = ${N(F)} · ${n3(L)} m`, `M = ${n3(M)} Nm`] },
        { tekst: 'Bøyespenningen ved veggen', enhet: 'MPa', svar: spenning(M, h) / 1e6, vis: v => `${n3(v)} MPa`, maaling: w => { const t = bjelken(w), d = diagram(t); return d ? spenning(Math.abs(d.maksM.v), h) / 1e6 : 0; }, steg: sLinjer(M, h) },
        { tekst: 'Hvor mange kilo tåler den? Akryl ryker ved 70 MPa', enhet: 'kg', svar: maks, vis: v => vekt(v), steg: ['Snu formelen, og finn momentet ved 70 MPa.', `M = σ · W = 70 · ${n3(T * h * h / 6 * 1e9)} = ${n3(maks * g * L * 1e3)} Nmm`, `m = M / (g · L) = ${n3(maks)} kg`] }] }; } },
  { id: 'tau', navn: 'Lodd i to tau', lag(R) {
    const [a, b] = R.velg([[30, 60], [45, 45], [30, 45], [60, 45], [40, 60], [30, 30], [50, 35]]), m = R.velg([5, 8, 10, 12, 20]), F = m * g, r = Math.PI / 180, S1 = F * Math.cos(b * r) / Math.sin((a + b) * r), S2 = F * Math.cos(a * r) / Math.sin((a + b) * r), yT = .75, h = .26, y = yT - h, x = (h / Math.tan(a * r) - h / Math.tan(b * r)) / 2, xA = x - h / Math.tan(a * r), xB = x + h / Math.tan(b * r);
    return { tekst: `Kula på ${m} kg henger i to tau. Det venstre danner ${a}° med taket, det høyre ${b}°.`, ramme: [Math.min(xA, -.3) - .08, y - .16, Math.max(xB, .3) + .08, yT + .09],
      verden() { const w = verden(); w.add({ type: 'fast', flate: G.rect((xA + xB) / 2, yT + .025, xB - xA + .14, .05) }); w.add({ type: 'kule', x, y, kg: m, str: .035 }); w.join({ type: 'tau', a: [xA, yT + .004], b: [x, y] }); w.join({ type: 'tau', a: [xB, yT + .004], b: [x, y] }); return w; },
      maal: [], merker: [[xA + .07, yT - .012, `${a}°`], [xB - .07, yT - .012, `${b}°`]],
      sporsmal: [{ tekst: 'Kraften i det venstre tauet', enhet: 'N', svar: S1, vis: kraft, maaling: w => w.ledd[0]?.F, steg: [`Sidelengs: S₁ · cos ${a}° = S₂ · cos ${b}°`, `Loddrett: S₁ · sin ${a}° + S₂ · sin ${b}° = ${N(F)}`, `S₁ = ${N(F)} · cos ${b}° / sin ${a + b}° = ${N(S1)}`] },
        { tekst: 'Kraften i det høyre tauet', enhet: 'N', svar: S2, vis: kraft, maaling: w => w.ledd[1]?.F, steg: [`S₂ = S₁ · cos ${a}° / cos ${b}°`, `S₂ = ${N(S2)}`] }] }; } },
  { id: 'fagverk', navn: 'Et enkelt fagverk', lag(R) {
    const L = R.velg([.4, .48, .6]), h = R.velg([.15, .2, .25, .3]), m = R.velg([10, 15, 20, 25, 30]), F = m * g, v = Math.atan2(h, L / 2), S = F / 2 / Math.sin(v), U = F / 2 / Math.tan(v), y = .42, P = [[-L / 2, y], [L / 2, y], [0, y + h]];
    return { tekst: `Tre staver er boltet sammen til en trekant. Den er ${mm(L)} bred og ${mm(h)} høy. Loddet på ${m} kg henger i toppen, og støttene kan bare dytte oppover.`, ramme: [-L / 2 - .1, .02, L / 2 + .1, y + h + .06],
      verden() { const w = verden(), b = .022; for (const q of [-1, 1]) { sokkel(w, q * L / 2, .06, y - .036 - b / 2); rull(w, q * L / 2, y - b / 2, q < 0 ? .8 : 0); } const s = [[0, 2], [1, 2]].map(([i, j]) => del(w, G.stroke([P[i], P[j]], b * .8, 2e-4)[0])); s.push(del(w, G.rect(0, y, L + .06, b))); w.join({ type: 'bolt', x: P[0][0], y: P[0][1], ting: [s[0], s[2]] }); w.join({ type: 'bolt', x: P[1][0], y: P[1][1], ting: [s[1], s[2]] }); w.join({ type: 'bolt', x: P[2][0], y: P[2][1], ting: [s[0], s[1]] }); const l = w.add({ type: 'lodd', x: 0, y: .1, kg: m, str: .045 }); w.join({ type: 'tau', a: P[2], b: [0, l.y + l.str * .8], A: s[0], B: l }); return w; },
      maal: [[P[0], P[1], -30, mm(L)], [[L / 2 + .035, y], [L / 2 + .035, y + h], -14, mm(h)]], merker: [],
      sporsmal: [{ tekst: 'Trykket i hver av de skrå stavene', enhet: 'N', svar: S, vis: kraft, maaling: w => { const t = w.ting.filter(t => t.type === 'del')[1]; return Math.abs(diagram(t)?.maksN.v || 0); }, steg: [`Vinkelen er tan v = ${mm(h)} / ${mm(L / 2)}, så v = ${n3(v / r2)}°`, `I toppen: 2 · S · sin v = ${N(F)}`, `S = ${N(S)}`] },
        { tekst: 'Strekket i den vannrette staven', enhet: 'N', svar: U, vis: kraft, maaling: w => Math.abs(diagram(w.ting.filter(t => t.type === 'del')[2])?.maksN.v || 0), steg: ['I hjørnet må den vannrette staven holde igjen den skrå.', `U = S · cos v = ${N(U)}`] }] }; } },
  { id: 'soyle', navn: 'Søyle som knekker', lag(R) {
    const L = R.velg([.3, .35, .4, .45]), h = R.velg([.006, .008, .01]), I = T * h ** 3 / 12, P = Math.PI ** 2 * AKRYL.E * I / L ** 2;
    return { tekst: `En rett stav av akryl er ${mm(L)} lang, ${mm(h)} bred og 10 mm tykk. Den er leddet i begge ender. E = 3100 MPa.`, ramme: [-.3, -.03, .3, L + .1], sakte: true,
      verden() { const w = verden(); w.add({ type: 'fast', flate: G.rect(0, -.03, .8, .06) }); del(w, G.rect(0, L / 2, h, L)); w.add({ type: 'presse', x: 0, y: L + .01, bredde: .06, rate: P / 5 }); return w; },
      maal: [[[.05, 0], [.05, L], -14, mm(L)]], merker: [],
      sporsmal: [{ tekst: 'Annet arealmoment I om den svake aksen', enhet: 'mm⁴', svar: I * 1e12, vis: v => `${n3(v)} mm⁴`, steg: ['I = b · h³ / 12, der h er den tynne siden.', `I = 10 · ${Math.round(h * 1e3)}³ / 12 = ${n3(I * 1e12)} mm⁴`] },
        { tekst: 'Knekklasten', enhet: 'N', svar: P, vis: kraft, tol: .16, maaling: w => { const p = w.ting.find(t => t.type === 'presse'); return p?.brakk || (w._pk = Math.max(w._pk || 0, p?.F || 0)); }, tekstOm: w => { const p = w.ting.find(t => t.type === 'presse'); return p?.brakk ? `${kraft(p.brakk)}, da knakk den. Endene er flate, så den tåler litt mer enn formelen.` : `${kraft(p?.F || 0)}, og trykket øker`; }, steg: ['Eulers formel: P = π² · E · I / L²', `P = π² · 3100 · ${n3(I * 1e12)} / ${Math.round(L * 1e3)}²`, `P = ${N(P)}`] }] }; } },
  { id: 'to-laster', navn: 'To laster på én bjelke', lag(R) {
    const L = R.velg([.6, .7, .8]), a = R.velg([.1, .15, .2]), b = R.velg([.4, .45, .5].filter(v => v < L - .08)), m1 = R.velg([10, 15, 20]), m2 = R.velg([10, 20, 25]), F1 = m1 * g, F2 = m2 * g, B = (F1 * a + F2 * b) / L, A = F1 + F2 - B, M1 = A * a, M2 = B * (L - b), M = Math.max(M1, M2), h = .05, y = .55, x0 = -L / 2;
    return { tekst: `Bjelken har ${mm(L)} mellom støttene. Loddet på ${m1} kg henger ${mm(a)} fra A, og loddet på ${m2} kg henger ${mm(b)} fra A.`, ramme: [-L / 2 - .1, .12, L / 2 + .1, .72],
      verden() { const w = verden(); for (const q of [-1, 1]) { sokkel(w, q * L / 2, .18, y - h / 2 - .036); rull(w, q * L / 2, y - h / 2, q < 0 ? .8 : 0); } del(w, G.rect(0, y, L + .1, h)); heng(w, x0 + a, y, m1); heng(w, x0 + b, y, m2, .22); return w; },
      maal: [[[x0, y + h / 2], [x0 + a, y + h / 2], 24, mm(a)], [[x0, y + h / 2], [x0 + b, y + h / 2], 48, mm(b)], [[x0, y + h / 2], [-x0, y + h / 2], 72, mm(L)]], merker: [[x0, y - h / 2, 'A'], [-x0, y - h / 2, 'B']], diagram: true,
      sporsmal: [{ tekst: 'Støttekraften i B', enhet: 'N', svar: B, vis: kraft, maaling: w => w.kontakter.filter(k => Math.abs(k.x + x0) < .03 && (k.a === bjelken(w) || k.b === bjelken(w))).reduce((s, k) => s + Math.abs(k.fy), 0), steg: ['Summen av momentene om A er null.', `B · ${mm(L)} = ${N(F1)} · ${mm(a)} + ${N(F2)} · ${mm(b)}`, `B = ${N(B)}`] },
        { tekst: 'Støttekraften i A', enhet: 'N', svar: A, vis: kraft, maaling: w => w.kontakter.filter(k => Math.abs(k.x - x0) < .03 && (k.a === bjelken(w) || k.b === bjelken(w))).reduce((s, k) => s + Math.abs(k.fy), 0), steg: ['Alt som drar ned, må bæres opp.', `A = ${N(F1)} + ${N(F2)} − ${N(B)} = ${N(A)}`] },
        { tekst: 'Det største bøyemomentet', enhet: 'Nm', svar: M, vis: moment, maaling: w => diagram(bjelken(w))?.maksM.v, steg: ['Det største momentet er alltid under en av lastene. Regn ut begge.', `Under den første: A · ${n3(a)} m = ${n3(M1)} Nm`, `Under den andre: B · ${n3(L - b)} m = ${n3(M2)} Nm`, `Størst: ${n3(M)} Nm`] }] }; } },
];
const r2 = Math.PI / 180;
export const oppgave = (type, fro) => { const t = TYPER.find(t => t.id === type) || TYPER[0]; return { type: t.id, navn: t.navn, fro, ...t.lag(terning(fro)) }; };
// «131», «131,2 N», «1,3e2» → tall
export const lesSvar = s => { const m = String(s).replace(/\s/g, '').replace(',', '.').replace('−', '-').match(/^-?\d*\.?\d+(?:e-?\d+)?/i); return m ? Math.abs(parseFloat(m[0])) : null; };
export const riktig = (q, v) => v !== null && Math.abs(v / q.svar - 1) <= .026;
// Hva som sannsynligvis gikk galt, ut fra forholdet mellom svaret og fasiten
export const tips = (q, v) => {
  if (v === null || !(v > 0)) return 'Skriv et tall.'; const f = v / q.svar, naer = (a, t = .03) => Math.abs(f / a - 1) < t; for (let k = 1; k <= 6; k++) if (naer(10 ** k) || naer(10 ** -k)) return 'Rette sifre, men kommaet står feil. Sjekk enheten.';
  if (naer(g) || naer(1 / g)) return 'Husk g = 9,81.'; if (naer(2) || naer(.5)) return 'Du er en faktor 2 unna.'; if (naer(4) || naer(.25)) return 'Du er en faktor 4 unna.'; if (naer(1, .08)) return 'Veldig nær. Er noe rundet av for tidlig?'; return f > 1 ? 'For mye.' : 'For lite.';
};
