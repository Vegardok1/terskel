// Din egen bjelke: skriv inn målene og lastene, så regnes den ut på papiret og bygges på bordet i samme mål.
// Papiret er vanlig bjelketeori. Bordet er den samme verdenen som resten av appen, så de to vet ikke om hverandre.
import { World } from './world.js';
import * as G from './geom.js';
import { diagram } from './diagram.js';
import { MATERIALER } from './materials.js';
import { kraft, moment, vekt, mpa } from './tall.js';

const g = 9.81, n3 = v => { const s = String(+v.toPrecision(3)); return (/e/.test(s) ? v.toExponential(2) : s).replace('.', ',').replace('-', '−').replace(/^(−?)(\d{5,})$/, (_, t, d) => t + d.replace(/\B(?=(\d{3})+$)/g, '\u00a0')); }, m3 = v => `${n3(v)} m`, SENKET = '₁₂₃₄₅';
export const START = { stotte: 'to', L: .6, a: 0, c: .6, h: .04, b: .01, mat: 'akryl', laster: [{ F: 294.3, x: .2 }], q: 0, egen: false };
export const MAKS = 4, tyngde = o => (o.egen ? MATERIALER[o.mat].rho * g * o.b * o.h : 0);
// «30 kg», «300 N», «2 kN», «1,5 t» → newton. Uten enhet er det newton
export function lesKraft(s) { const m = String(s).toLowerCase().replace(/\s/g, '').replace(',', '.').match(/^([\d.]+)(kn|n|kg|t|g)?$/); if (!m) return null; const v = parseFloat(m[1]) * { kn: 1e3, n: 1, kg: g, t: 1e3 * g, g: g / 1e3 }[m[2] || 'n']; return v > 0 && v < 1e8 ? v : null; }
export function lesLast(s) { const m = String(s).toLowerCase().replace(/\s/g, '').replace(',', '.').match(/^([\d.]+)(kn|n|kg)?(\/m)?$/); if (!m) return null; const v = parseFloat(m[1]) * { kn: 1e3, n: 1, kg: g }[m[2] || 'n']; return v >= 0 && v < 1e8 ? v : null; }

// Hva som er galt med tallene, eller null
export function feil(o) {
  if (!(o.L >= .02 && o.L <= 60)) return 'Lengden må være mellom 20 mm og 60 m.'; if (!(o.h >= o.L / 400 && o.h <= o.L / 3)) return `Høyden må være mellom ${n3(o.L / 400 * 1e3)} og ${n3(o.L / 3 * 1e3)} mm. Ellers er det ikke en bjelke.`; if (!(o.b > 0 && o.b <= o.L)) return 'Tykkelsen må være større enn null, og ikke mer enn lengden.';
  if (o.stotte === 'to' && !(o.a >= 0 && o.c <= o.L + 1e-9 && o.c - o.a >= o.L * .1)) return 'Støttene må stå under bjelken, med litt avstand.'; for (const [i, l] of o.laster.entries()) if (!(l.x >= 0 && l.x <= o.L + 1e-9)) return `Last ${i + 1} er utenfor bjelken.`; if (!o.laster.length && !(o.q > 0) && !o.egen) return 'Legg til en last.'; return null;
}

// ---------- papiret ----------
export function regn(o) {
  const m = MATERIALER[o.mat], fast = o.stotte === 'fast', q = o.q + tyngde(o), P = o.laster.filter(l => l.F > 0).map(l => ({ F: l.F, x: Math.min(o.L, l.x) })).sort((p, r) => p.x - r.x), S = P.reduce((s, l) => s + l.F, 0) + q * o.L, I = o.b * o.h ** 3 / 12, W = o.b * o.h ** 2 / 6; let A, B = 0, M0 = 0;
  if (fast) { A = S; M0 = P.reduce((s, l) => s + l.F * l.x, 0) + q * o.L ** 2 / 2; } else { B = (P.reduce((s, l) => s + l.F * (l.x - o.a), 0) + q * o.L * (o.L / 2 - o.a)) / (o.c - o.a); A = S - B; }
  // krefter opp, fra venstre: støttene. Momentet er positivt når undersiden strekkes
  const R = fast ? [[0, A]] : [[o.a, A], [o.c, B]], V = (x, for_) => R.reduce((s, [u, f]) => s + (u < x || (!for_ && u === x) ? f : 0), 0) - P.reduce((s, l) => s + (l.x < x || (!for_ && l.x === x) ? l.F : 0), 0) - q * x, M = x => -M0 + R.reduce((s, [u, f]) => s + (u < x ? f * (x - u) : 0), 0) - P.reduce((s, l) => s + (l.x < x ? l.F * (x - l.x) : 0), 0) - q * x * x / 2;
  const K = [...new Set([0, o.L, ...R.map(r => r[0]), ...P.map(l => l.x)])].sort((a, b) => a - b), kand = [...K]; if (q > 0) for (let i = 1; i < K.length; i++) { const v0 = V(K[i - 1], false), v1 = V(K[i], true); if (v0 * v1 < 0) kand.push(K[i - 1] + v0 / q); } // der skjærkraften går gjennom null
  let xM = 0, Mm = 0, xV = 0, Vm = 0; for (const x of kand) if (Math.abs(M(x)) > Math.abs(Mm) * 1.0001 + 1e-9) { Mm = M(x); xM = x; } for (const x of K) for (const f of [true, false]) { const v = V(x, f); if (Math.abs(v) > Math.abs(Vm) * 1.0001 + 1e-9 && !(x === 0 && f) && !(x === o.L && !f)) { Vm = v; xV = x; } }
  // bøyelinja: krumningen M / EI lagt sammen to ganger, og så flyttet så den passer på støttene
  const n = 1200, dx = o.L / n, w = [0], t = [0]; for (let i = 1; i <= n; i++) { const k = M((i - .5) * dx) / (m.E * I); t.push(t[i - 1] + k * dx); w.push(w[i - 1] + t[i - 1] * dx + k * dx * dx / 2); } const ved = x => { const u = Math.min(n - 1e-9, x / dx), i = Math.floor(u); return w[i] + (w[i + 1] - w[i]) * (u - i); }; let c0 = 0, c1 = 0; if (!fast) { c1 = -(ved(o.c) - ved(o.a)) / (o.c - o.a); c0 = -ved(o.a) - c1 * o.a; } let d = 0, xd = 0; for (let i = 0; i <= n; i++) { const v = w[i] + c0 + c1 * i * dx; if (Math.abs(v) > Math.abs(d)) { d = v; xd = i * dx; } }
  const sigma = Math.abs(Mm) / W, tak = m.fy || Math.min(m.ft, m.fc); return { o, m, fast, q, P, S, I, W, A, B, M0, V, M, Mm, xM, Vm, xV, d, xd, sigma, tak, bruk: sigma / tak, tipper: !fast && (A < -1e-6 * S || B < -1e-6 * S), linje: x => ved(x) + c0 + c1 * x };
}

// Utregningen, linje for linje. Hver del er [overskrift, linjer]
export function steg(r) {
  const { o, m, P, q, fast } = r, N = v => kraft(v), U = [], ut = [], ledd = (L, null_ = '0') => (L.length ? L.map(([v, s], i) => (i ? (v < 0 ? ' − ' : ' + ') : v < 0 ? '−' : '') + s).join('') : null_), ab = x => n3(x);
  o.laster.filter(l => l.F > 0).length && U.push(...P.map((l, i) => `F${SENKET[i]} = ${N(l.F)}, ${m3(l.x)} fra venstre ende`)); if (o.egen) U.push(`Egenvekt: ρ · g · b · h = ${Math.round(m.rho)} · 9,81 · ${n3(o.b)} · ${n3(o.h)} = ${n3(tyngde(o))} N/m`); if (q > 0) U.push(`q = ${n3(q)} N/m, til sammen q · L = ${N(q * o.L)}`); ut.push(['Kreftene', U]);
  if (fast) ut.push(['Ved veggen', [`Kraften opp: V = ${ledd([...P.map(l => [1, n3(l.F)]), ...(q > 0 ? [[1, n3(q * o.L)]] : [])])} = ${N(r.A)}`, `Momentet: M = ${ledd([...P.map(l => [1, `${n3(l.F)} · ${ab(l.x)}`]), ...(q > 0 ? [[1, `${n3(q)} · ${ab(o.L)}² / 2`]] : [])])} = ${moment(r.M0)}`]]);
  else ut.push(['Støttene', [`Summen av momentene om A er null: B · ${ab(o.c - o.a)} = ${ledd([...P.filter(l => l.x !== o.a).map(l => [l.x - o.a, `${n3(l.F)} · ${ab(Math.abs(l.x - o.a))}`]), ...(q > 0 && Math.abs(o.L / 2 - o.a) > 1e-9 ? [[o.L / 2 - o.a, `${n3(q * o.L)} · ${ab(Math.abs(o.L / 2 - o.a))}`]] : [])])}`, `B = ${N(r.B)}`, `Alt som drar ned, må bæres opp: A = ${n3(r.S)} − ${r.B < 0 ? `(${n3(r.B)})` : n3(r.B)} = ${N(r.A)}`]], ['Det største momentet', [`Momentet er størst ${m3(r.xM)} fra venstre ende, der skjærkraften skifter fortegn.${r.Mm < 0 ? ' Det er negativt, så her er det oversiden som strekkes.' : ''}`, `M = ${ledd([...(o.a < r.xM ? [[r.A, `${n3(Math.abs(r.A))} · ${ab(r.xM - o.a)}`]] : []), ...(o.c < r.xM ? [[r.B, `${n3(Math.abs(r.B))} · ${ab(r.xM - o.c)}`]] : []), ...P.filter(l => l.x < r.xM).map(l => [-1, `${n3(l.F)} · ${ab(r.xM - l.x)}`]), ...(q > 0 ? [[-1, `${n3(q)} · ${ab(r.xM)}² / 2`]] : [])])} = ${moment(r.Mm)}`]]);
  const mmh = n3(o.h * 1e3), mmb = n3(o.b * 1e3); ut.push(['Spenningen', [`W = b · h² / 6 = ${mmb} · ${mmh}² / 6 = ${n3(r.W * 1e9)} mm³`, `σ = M / W = ${n3(Math.abs(r.Mm) * 1e3)} Nmm / ${n3(r.W * 1e9)} mm³ = ${mpa(r.sigma)}`, `${m.navn} ${m.fy ? 'flyter' : 'ryker'} ved ${mpa(r.tak)}, så den bruker ${Math.round(r.bruk * 100)} % av det den tåler.`]]);
  const L = fast ? o.L : o.c - o.a, midt = P.length === 1 && !(q > 0) && !fast && o.a === 0 && Math.abs(o.c - o.L) < 1e-9 && Math.abs(P[0].x - o.L / 2) < 1e-6, ende = P.length === 1 && !(q > 0) && fast && Math.abs(P[0].x - o.L) < 1e-6, jevn = !P.length && q > 0 && (fast || (o.a === 0 && Math.abs(o.c - o.L) < 1e-9)), E = m.E, f = midt ? ['F · L³ / (48 · E · I)', P[0].F * L ** 3 / 48 / E / r.I] : ende ? ['F · L³ / (3 · E · I)', P[0].F * L ** 3 / 3 / E / r.I] : jevn ? (fast ? ['q · L⁴ / (8 · E · I)', q * L ** 4 / 8 / E / r.I] : ['5 · q · L⁴ / (384 · E · I)', 5 * q * L ** 4 / 384 / E / r.I]) : null;
  ut.push(['Nedbøyningen', [`I = b · h³ / 12 = ${mmb} · ${mmh}³ / 12 = ${n3(r.I * 1e12)} mm⁴, og E = ${n3(E / 1e6)} MPa`, f ? `δ = ${f[0]} = ${mm(f[1])}` : `δ = ${mm(Math.abs(r.d))}, ${m3(r.xd)} fra venstre ende. Det er M / (E · I) lagt sammen to ganger langs bjelken.`]]); return ut;
}
const mm = v => `${n3(v * 1e3)} mm`;
export const somTekst = r => { const { o } = r; return [`Bjelke, ${o.stotte === 'fast' ? 'fast i veggen' : 'på to støtter'}`, `L = ${m3(o.L)}, h = ${mm(o.h)}, b = ${mm(o.b)}, ${r.m.navn.toLowerCase()}${o.stotte === 'to' ? `, støtter ${m3(o.a)} og ${m3(o.c)} fra venstre ende` : ''}`, '', ...steg(r).flatMap(([t, L]) => [t, ...L, '']), 'Regnet ut i Bære eller briste'].join('\n'); };

// ---------- bordet ----------
export function bord(o) {
  const r = regn(o), u = o.L * 1.5 / 1.2, y = .55 * u, x0 = -o.L / 2, X = x => x0 + x, m = o.mat, fast = o.stotte === 'fast', under = y - o.h / 2, r0 = .036 * u, sok = .1 * u, vekter = [], ytt = Math.max(...r.P.map(l => l.F), 1);
  const lag = () => {
    const w = new World({ bredde: o.L * 1.5, t: o.b, mat: m, g }), del = f => w.add({ type: 'del', flate: f, mat: m }); let b;
    if (fast) { const v = w.add({ type: 'fast', flate: G.rect(x0 - .07 * u, y - .05 * u, .14 * u, .5 * u) }); b = del(G.rect(x0 + (o.L - .04 * u) / 2, y, o.L + .04 * u, o.h)); w.join({ type: 'feste', x: x0, y, ting: [b, v] }); }
    else { b = del(G.rect(0, y, o.L + .04 * u, o.h)); for (const [i, x] of [o.a, o.c].entries()) { w.add({ type: 'fast', flate: G.rect(X(x), under - r0 - sok / 2, .07 * u, sok) }); w.add({ type: 'fast', flate: G.circle(X(x), under - r0 / 2, r0 / 2, 32), mu: i ? 0 : .8 }); } }
    r.P.forEach((l, i) => { const s = .045 * u * Math.max(.6, Math.cbrt(l.F / ytt)), yl = ned(i) - s, t = w.add({ type: 'lodd', x: X(l.x), y: yl, kg: l.F / g, str: s }); w.join({ type: 'tau', a: [X(l.x), y], b: [X(l.x), t.y + t.str * .8], A: b, B: t }); });
    if (o.q > 0) { const n = 12, d = o.L / n; for (let i = 0; i < n; i++) w.add({ type: 'lodd', x: X((i + .5) * d), y: y + o.h / 2, kg: o.q * d / g, str: d * .4 }); } return w;
  }, ned = i => under - r0 - sok - (.05 + (i % 2) * .12) * u - .03 * u;
  const topp = y + o.h / 2, bunn = Math.min(under - r0 - sok, ...r.P.map((l, i) => ned(i) - .11 * u)), maal = [], K = [...new Set(r.P.map(l => l.x))].filter(x => x > 0).slice(0, 3); K.forEach((x, i) => maal.push([[X(0), topp + (o.q > 0 ? .06 * u : 0)], [X(x), topp + (o.q > 0 ? .06 * u : 0)], 24 + i * 24, enkel(x)])); if (!K.includes(o.L)) maal.push([[X(0), topp + (o.q > 0 ? .06 * u : 0)], [X(o.L), topp + (o.q > 0 ? .06 * u : 0)], 24 + K.length * 24, enkel(o.L)]);
  const t = w => w.ting.find(q => q.type === 'del'), i0 = x => X(x), kont = (w, x) => w.kontakter.filter(k => Math.abs(k.x - i0(x)) < .03 * u && (k.a === t(w) || k.b === t(w)) && k.y < y).reduce((s, k) => s + Math.abs(k.fy), 0), kant = (w, x, over) => { const q = t(w), b = G.bounds(q.flate), p = i0(x) - q.x, h = b[3] - b[1], s = q.fem.sample(q._s, 3, Math.max(b[0] + h * .1, Math.min(b[2] - h * .1, p)), over ? b[3] - h * .004 : b[1] + h * .004); return s ? Math.abs(s[0]) : 0; };
  const boy = w => { const q = t(w), U = q._u || q.u, s = x => q.fem.sample(U, 2, i0(x) - q.x, q.fem.cy)?.[1]; const a = s(o.a), c = s(o.c), d = s(r.xd); return [a, c, d].some(v => v === undefined) ? 0 : Math.abs(d - a - (c - a) * (r.xd - o.a) / (o.c - o.a)); };
  // tallene som vises: [navn, papiret, målingen]
  const rader = [...(fast ? [['Kraften ved veggen', kraft(r.A), w => diagram(t(w))?.maksV.v, kraft]] : [['Støtte A', kraft(r.A), r.tipper ? null : w => kont(w, o.a), kraft], ['Støtte B', kraft(r.B), r.tipper ? null : w => kont(w, o.c), kraft], ['Største skjærkraft', kraft(Math.abs(r.Vm)), w => diagram(t(w))?.maksV.v, kraft]]), ['Største moment', moment(Math.abs(r.Mm)), w => diagram(t(w))?.maksM.v, moment], ['Største spenning', mpa(r.sigma), w => (fast ? Math.abs(diagram(t(w))?.maksM.v || 0) / r.W : kant(w, r.xM, r.Mm < 0)), mpa], ['Nedbøyning', mm(Math.abs(r.d)), fast ? null : boy, mm]].map(([navn, papir, maaling, vis]) => ({ navn, papir, maaling, vis, maalt: null }));
  return { r, verden: lag, ramme: [-o.L / 2 - .13 * u, bunn, o.L / 2 + .13 * u, topp + .14 * u], maal, merker: fast ? [] : [[X(o.a), under, 'A'], [X(o.c), under, 'B']], rader };
}
const enkel = x => (x < 1 ? `${n3(x * 1e3)} mm` : `${n3(x)} m`);
