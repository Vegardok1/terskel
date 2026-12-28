// Tall som tekst, på norsk
const komma = (v, d) => v.toFixed(d).replace('.', ',').replace('-', '−'), kutt = s => (s.includes(',') ? s.replace(/,?0+$/, '') : s), sif = (v, n = 3) => { const a = Math.abs(v); return a < 1e-12 ? 0 : Math.max(0, n - 1 - Math.floor(Math.log10(a * (1 + 1e-9)))); };
export const tall = (v, n = 3) => (Math.abs(v) >= 10 ** n ? String(Math.round(v)).replace('-', '−') : komma(v, Math.min(4, sif(v, n))));
const NB = '\u00a0';
export const lengde = m => { const a = Math.abs(m); return a < .0995 ? `${kutt(komma(m * 1e3, a < .00995 ? 1 : 0))}${NB}mm` : a < .9995 ? `${komma(m * 1e2, 1)}${NB}cm` : `${komma(m, a < 9.995 ? 2 : 1)}${NB}m`; };
export const vekt = kg => (kg >= 999.5 ? `${kutt(komma(kg / 1e3, kg < 1e4 ? 2 : 1))}${NB}t` : kg >= .9995 ? `${kutt(komma(kg, kg < 10 ? 2 : kg < 100 ? 1 : 0))}${NB}kg` : `${kg < .00995 ? kutt(komma(kg * 1e3, 1)) : Math.round(kg * 1e3)}${NB}g`);
export const kraft = F => { const a = Math.abs(F); return a < 999.5 ? `${tall(F, a < 9.95 ? 2 : 3)}${NB}N` : a < 999500 ? `${tall(F / 1e3)}${NB}kN` : `${tall(F / 1e6)}${NB}MN`; };
export const moment = M => { const a = Math.abs(M); return a < 999.5 ? `${tall(M)}${NB}Nm` : a < 999500 ? `${tall(M / 1e3)}${NB}kNm` : `${tall(M / 1e6)}${NB}MNm`; };
export const mpa = (s, enhet = true) => { const a = Math.abs(s) / 1e6; if (enhet && a > 0 && a < .05) return a < 5e-5 ? `0${NB}MPa` : `${tall(s / 1e3)}${NB}kPa`; return `${a < 5e-3 ? '0' : a >= 99.5 ? tall(s / 1e6) : a >= 9.95 ? kutt(komma(s / 1e6, enhet ? 1 : 0)) : komma(s / 1e6, a < .945 ? 2 : 1)}${enhet ? NB + 'MPa' : ''}`; };
export const prosent = v => `${Math.round(v * 100)}${NB}%`;
export const grader = r => `${Math.round(r * 57.29578)}°`.replace('-', '−');
export const med = (v, f) => { const t = f(v); return v > 0 && !/^0\D*$/.test(t) ? '+' + t : t; }; // fortegn alltid med
// «1,5 t», «250 g», «12» → kilo
export function lesKg(s) { const m = String(s).toLowerCase().replace(',', '.').replace('−', '-').match(/([\d.]+)\s*(t|kg|g)?/); if (!m) return null; const v = parseFloat(m[1]) * (m[2] === 't' ? 1e3 : m[2] === 'g' ? 1e-3 : 1); return v > 0 && v < 1e7 ? v : null; }
// «6», «6 mm», «1,2 cm», «0,3 m» → meter. Uten enhet er det millimeter
export function lesLengde(s) { if (/^\s*[-−]/.test(s)) return null; const m = String(s).toLowerCase().replace(',', '.').match(/([\d.]+)\s*(mm|cm|m)?/); if (!m) return null; const v = parseFloat(m[1]) * { mm: 1e-3, cm: 1e-2, m: 1 }[m[2] || 'mm']; return v > 0 && v < 100 ? v : null; }
// Et bart tall i et lengdefelt: «3,5» i en bjelke på 4 m er 3,5 m, ikke 3,5 mm. foer: det som sto i feltet. L: hvor lang bjelken er. slag: 'snitt' for høyde og tykkelse, 'lengde' for selve lengden
export function medEnhet(s, foer = '', L = 0, slag = '') {
  const m = String(s).match(/^\s*(\d+(?:[.,]\d*)?|[.,]\d+)\s*$/); if (!m) return s; const n = parseFloat(m[1].replace(',', '.')), im = /\dm\s*$|\d\s+m\s*$/.test(foer);
  const meter = slag === 'snitt' ? n < 1 || (im && n < 10) : (im && n < 100) || n < (slag === 'lengde' ? 10 : 1) || (slag !== 'lengde' && n <= L); return `${m[1]} ${meter ? 'm' : 'mm'}`;
}
