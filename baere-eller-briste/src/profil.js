// Tverrsnitt som ikke er rektangler: IPE, HEA og HEB med målene fra EN 10365, og rør. Alt regnes ut fra målene, også rundingene inne i hjørnene.
// Bordet er flatt og like tykt overalt. Derfor får bjelken høyden til profilet og den tykkelsen som gir samme I. Da blir både
// spenningen ytterst og nedbøyningen som i profilet.
import * as TV from './tverrsnitt.js';
const MM = 1e-3, IPE = { 80: [80, 46, 3.8, 5.2, 5], 100: [100, 55, 4.1, 5.7, 7], 120: [120, 64, 4.4, 6.3, 7], 140: [140, 73, 4.7, 6.9, 7], 160: [160, 82, 5, 7.4, 9], 180: [180, 91, 5.3, 8, 9], 200: [200, 100, 5.6, 8.5, 12], 220: [220, 110, 5.9, 9.2, 12], 240: [240, 120, 6.2, 9.8, 15], 270: [270, 135, 6.6, 10.2, 15], 300: [300, 150, 7.1, 10.7, 15], 330: [330, 160, 7.5, 11.5, 18], 360: [360, 170, 8, 12.7, 18], 400: [400, 180, 8.6, 13.5, 21], 450: [450, 190, 9.4, 14.6, 21], 500: [500, 200, 10.2, 16, 21], 550: [550, 210, 11.1, 17.2, 24], 600: [600, 220, 12, 19, 24] };
const HEB = { 100: [100, 100, 6, 10, 12], 120: [120, 120, 6.5, 11, 12], 140: [140, 140, 7, 12, 12], 160: [160, 160, 8, 13, 15], 180: [180, 180, 8.5, 14, 15], 200: [200, 200, 9, 15, 18], 220: [220, 220, 9.5, 16, 18], 240: [240, 240, 10, 17, 21], 260: [260, 260, 10, 17.5, 24], 280: [280, 280, 10.5, 18, 24], 300: [300, 300, 11, 19, 27] };
const HEA = { 100: [96, 100, 5, 8, 12], 120: [114, 120, 5, 8, 12], 140: [133, 140, 5.5, 8.5, 12], 160: [152, 160, 6, 9, 15], 180: [171, 180, 6, 9.5, 15], 200: [190, 200, 6.5, 10, 18], 220: [210, 220, 7, 11, 18], 240: [230, 240, 7.5, 12, 21], 260: [250, 260, 7.5, 12.5, 24], 280: [270, 280, 8, 13, 24], 300: [290, 300, 8.5, 14, 27] }, TABELL = { ipe: IPE, hea: HEA, heb: HEB };
export const SLAG = [['rekt', 'Rektangel'], ['ipe', 'IPE'], ['hea', 'HEA'], ['heb', 'HEB'], ['ror', 'Rør'], ['snitt', 'Eget snitt']], STORRELSER = { ipe: Object.keys(IPE).map(Number), hea: Object.keys(HEA).map(Number), heb: Object.keys(HEB).map(Number) };

// { slag: 'ipe'|'hea'|'heb', n } eller { slag: 'ror', D, t } i meter → { navn, h, A, I, W, b (den like stive tykkelsen), … }
export function profil(p) {
  if (!p) return null; if (p.slag === 'snitt') { const d = TV.vask(p), r = d && TV.regn(d); if (!r || r.biter !== 1) return null; const h = r.h * MM, I = r.I * MM ** 4; return { ...p, navn: 'Snittet ditt', h, A: r.A * MM ** 2, I, W: r.W * MM ** 3, c: r.c * MM, o: r.o * MM, u: r.u * MM, b: 12 * I / h ** 3, ytterst: 2 * r.c / r.h /* hvor mye lenger ut den ytterste kanten ligger enn i en bjelke som er lik oppe og nede */, B: r.bredde * MM }; }
  let A, I, h, x = {}, navn; if (p.slag === 'ror') { const d = p.D - 2 * p.t; if (!(p.D > 0 && p.t > 0 && d >= 0)) return null; h = p.D; A = Math.PI / 4 * (p.D ** 2 - d ** 2); I = Math.PI / 64 * (p.D ** 4 - d ** 4); navn = 'Røret'; x = { d, D: p.D, t: p.t }; }
  else { const T = TABELL[p.slag]?.[p.n]; if (!T) return null; const [H, B, tw, tf, r] = T.map(v => v * MM), y = H / 2 - tf - r * (10 - 3 * Math.PI) / (12 - 3 * Math.PI); h = H; A = 2 * B * tf + (H - 2 * tf) * tw + (4 - Math.PI) * r * r; I = (B * H ** 3 - (B - tw) * (H - 2 * tf) ** 3) / 12 + 4 * ((1 - Math.PI / 4) * r * r * y * y + .00755 * r ** 4); navn = `${p.slag.toUpperCase()} ${p.n}`; x = { B, tw, tf, r }; }
  return { ...p, ...x, navn, h, A, I, W: 2 * I / h, b: 12 * I / h ** 3 };
}
// Høyden og tykkelsen bjelken får på bordet
export const medProfil = o => { const P = profil(o.prof); return P ? { ...o, h: P.h, b: P.b } : o; };
// Det minste profilet som passer lengden, når man bytter fra noe annet
export const foreslaa = (slag, L) => (slag === 'snitt' ? { slag, R: TV.MALER[1].lag({ b: L * 25, tf: L * 4, h: L * 40, tw: L * 3 }).map(q => q.map((v, i) => (i ? +v.toFixed(1) : v))) } : slag === 'ror' ? { slag, D: +(L / 30).toPrecision(2), t: +(L / 500).toPrecision(1) } : { slag, n: STORRELSER[slag].find(n => n * MM >= L / 25) || STORRELSER[slag].at(-1) });

// Tverrsnittet som en bane, midt i (0, 0), i meter
export function omriss(p, o) {
  const P = profil(p); if (P?.slag === 'snitt') { const r = TV.regn({ R: P.R }), my = (r.topp + r.bunn) / 2, mx = (r.x0 + r.x1) / 2, t = ([x, y]) => [(x - mx) * MM, (y - my) * MM]; return TV.omrisset(P.R).map(L => L.map(t)); } if (!P) { const { b, h } = o; return [[[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, h / 2], [-b / 2, h / 2]]]; } if (P.slag === 'ror') return [P.D / 2, P.d / 2].map(r => Array.from({ length: 48 }, (_, i) => [r * Math.cos(i * Math.PI / 24), r * Math.sin(i * Math.PI / 24)]));
  const { B, tw, tf, r, h } = P, bue = (y, a) => Array.from({ length: 7 }, (_, i) => { const v = a + i * Math.PI / 12; return [tw / 2 + r + r * Math.cos(v), y + r * Math.sin(v)]; }), R = [[B / 2, h / 2], [B / 2, h / 2 - tf], ...bue(h / 2 - tf - r, Math.PI / 2), ...bue(-h / 2 + tf + r, Math.PI), [B / 2, -h / 2 + tf], [B / 2, -h / 2]]; return [[...R, ...R.map(([x, y]) => [-x, -y])]];
}
