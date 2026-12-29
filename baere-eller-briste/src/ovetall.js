// Småting som øvingene deler: terninger som alltid gir det samme for det samme frøet, og tall som ser ut som i en lærebok
export const NB = '\u00a0', terning = fro => { let s = (fro * 2654435761 >>> 0) || 1; const r = () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 1831565813 | 0) >>> 0) / 4294967296; r(); r(); return { velg: l => l[Math.floor(r() * l.length)], r }; };
export const n = (v, s = 6) => String(+v.toPrecision(s)).replace('.', ',').replace('-', '−'), lik = (a, b, t = 1e-7) => Math.abs(a - b) <= t * Math.max(1, Math.abs(a), Math.abs(b));
const PENE = [1, 1.2, 1.5, 1.8, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 7.5, 8, 9];
export const pent = (v, R, lo = .6, hi = 1.7) => { const e = 10 ** Math.floor(Math.log10(v) + 1e-9), K = [e / 10, e, e * 10].flatMap(q => PENE.map(p => +(p * q).toPrecision(4))).filter(q => q >= v * lo && q <= v * hi && !lik(q, v, 1e-6)); return K.length ? R.velg(K) : v; };
