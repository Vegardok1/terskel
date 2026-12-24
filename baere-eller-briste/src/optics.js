// Ekte fotoelastisk optikk. Klar plast under spenning får to brytningsindekser, én for hver hovedretning.
// Lyset deler seg i to bølger som kommer ut litt i utakt, og et filter til gjør utakten synlig som farge.
// N = hvor mange hele bølger de er i utakt (for gult lys). N = orden · (σ1 − σ2) / bruddgrensen.
// Polariskop der det siste filteret er vridd β fra kryssede filtre:
//   I(λ) = ½[1 − cos2β·cosδ − sin2β·sinδ·sin2θ],  δ = 2πN·λ0/λ,  θ = retningen til den største hovedspenningen.
// Summen over alle bølgelengder regnes ut på forhånd til to tabeller, C(N) og S(N), i lineær sRGB.
export const L0 = 570, NATRIUM = 589, NMAX = 12, PROVER = 1024;

// Øyets tre fargekurver (CIE 1931) som summer av klokkekurver: Wyman, Sloan og Shirley 2013
const klokke = (l, m, a, b) => Math.exp(-.5 * ((l - m) / (l < m ? a : b)) ** 2);
export const cie = l => [
  1.056 * klokke(l, 599.8, 37.9, 31) + .362 * klokke(l, 442, 16, 26.7) - .065 * klokke(l, 501.1, 20.4, 26.2),
  .821 * klokke(l, 568.8, 46.9, 40.5) + .286 * klokke(l, 530.9, 16.3, 31.1),
  1.217 * klokke(l, 437, 11.8, 36) + .681 * klokke(l, 459, 26, 13.8)];
// Hvitt dagslys (D65) fra 380 til 780 nm, hver tiende
const D65 = [50, 54.6, 82.8, 91.5, 93.4, 86.7, 104.9, 117, 117.8, 114.9, 115.9, 108.8, 109.4, 107.8, 104.8, 107.7, 104.4, 104, 100, 96.3, 95.8, 88.7, 90, 89.6, 87.7, 83.3, 83.7, 80, 80.2, 82.3, 78.3, 69.7, 71.6, 74.3, 61.6, 69.9, 75.1, 63.6, 46.4, 66.8, 63.4];
const dagslys = l => { const q = (l - 380) / 10, i = Math.min(39, Math.floor(q)), t = q - i; return D65[i] * (1 - t) + D65[i + 1] * t; };
// Lysbordet er hvitt, men lampa har tre topper (blå, grønn, rød) slik ekte lysrør og lysdioder har. Derfor holder
// fargene seg tydelige litt lenger enn i rent dagslys: de blekner først rundt fjerde til femte orden.
const topp = (l, m, b) => Math.exp(-.5 * ((l - m) / b) ** 2);
export const lampe = l => dagslys(l) * .004 + .96 * (topp(l, 452, 13) + .95 * topp(l, 543, 15) + topp(l, 611, 13));
const rgb = ([x, y, z]) => [3.2406 * x - 1.5372 * y - .4986 * z, -.9689 * x + 1.8758 * y + .0415 * z, .0557 * x - .204 * y + 1.057 * z];

// Vektene per bølgelengde, i lineær sRGB, slik at hvitt lys summerer seg til nøyaktig [1, 1, 1]
const VEKT = (() => { const v = [], s = [0, 0, 0]; for (let l = 380; l <= 780; l += 2) { const c = rgb(cie(l).map(q => q * lampe(l))); v.push([l, ...c]); for (let k = 0; k < 3; k++) s[k] += c[k]; } return v.map(q => [q[0], q[1] / s[0], q[2] / s[1], q[3] / s[2]]); })();
export function spektrum(N) { const C = [0, 0, 0], S = [0, 0, 0]; for (const [l, r, g, b] of VEKT) { const d = 6.283185307 * N * L0 / l, c = Math.cos(d), s = Math.sin(d); C[0] += c * r; C[1] += c * g; C[2] += c * b; S[0] += s * r; S[1] += s * g; S[2] += s * b; } return [C, S]; }

export const lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
export const srgb = v => (v <= .0031308 ? 12.92 * Math.max(0, v) : 1.055 * Math.min(1, v) ** (1 / 2.4) - .055);
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const hexLin = h => hex(h).map(lin);
export const NAFARGE = hexLin('#ffb21a'); // natriumlampa

// Fargeskalaene for de to andre visningene, som [andel, farge]. «m» er mot svart bord, «l» mot lyst bord.
const SKALA = {
  strekkM: [[-1, '#d6f1ff'], [-.72, '#6cc4ff'], [-.4, '#2487ee'], [-.16, '#1b4d8c'], [0, '#2a2825'], [.16, '#8a3416'], [.4, '#ee5a1c'], [.72, '#ff9d52'], [1, '#ffe9cf']],
  strekkL: [[-1, '#052a66'], [-.72, '#0f4fb0'], [-.4, '#3b8be0'], [-.16, '#a5c9ea'], [0, '#ebe6db'], [.16, '#f2bf9f'], [.4, '#ec7440'], [.72, '#c93a10'], [1, '#7c1a02']],
  brukM: [[0, '#1b1917'], [.08, '#2c2419'], [.25, '#664210'], [.5, '#bd7a0c'], [.72, '#ffb21a'], [.87, '#ffd06a'], [1, '#fffdf6']],
  brukL: [[0, '#45413b'], [.08, '#51493d'], [.25, '#7e5a22'], [.5, '#c9851a'], [.72, '#ffb21a'], [.87, '#ffd275'], [1, '#fffef9']],
};
const jevn = (s, v) => { let i = 0; while (i < s.length - 2 && v > s[i + 1][0]) i++; const [a, p] = s[i], [b, q] = s[i + 1], t = Math.max(0, Math.min(1, (v - a) / (b - a))), A = hex(p), B = hex(q); return A.map((c, k) => c + (B[k] - c) * t); };
export const KURVE = .62; // små spenninger skal også synes i «strekk»: fargen følger andel^KURVE

// Alt samlet i én tabell for skjermkortet: rad 0 C(N), rad 1 S(N), 2–3 strekk (mørk, lys), 4–5 bruk (mørk, lys)
export const RADER = 6;
export function tabell() {
  const d = new Float32Array(PROVER * RADER * 4), sett = (rad, i, c) => { const o = (rad * PROVER + i) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 1; };
  for (let i = 0; i < PROVER; i++) { const f = i / (PROVER - 1), [C, S] = spektrum(f * NMAX); sett(0, i, C); sett(1, i, S); sett(2, i, jevn(SKALA.strekkM, f * 2 - 1)); sett(3, i, jevn(SKALA.strekkL, f * 2 - 1)); sett(4, i, jevn(SKALA.brukM, f)); sett(5, i, jevn(SKALA.brukL, f)); }
  return d;
}
let _t; const T = () => _t || (_t = tabell());
const slaaOpp = (rad, f) => { const q = Math.max(0, Math.min(1, f)) * (PROVER - 1), i = Math.min(PROVER - 2, Math.floor(q)), t = q - i, o = (rad * PROVER + i) * 4, d = T(); return [0, 1, 2].map(k => d[o + k] * (1 - t) + d[o + 4 + k] * t); };

// Noen rene spektralfarger finnes ikke på en skjerm. Trekk dem mot grått til de gjør det, så fargetonen holder.
export function innenfor(c) { const y = Math.max(0, .2126 * c[0] + .7152 * c[1] + .0722 * c[2]), m = Math.min(...c); return m < 0 ? c.map(v => y + (v - y) * y / (y - m + 1e-6)) : c; }

// Bakgrunnslyset gjennom to filtre uten noe imellom: 0 (kryssede) til 1 (parallelle)
export const slipper = filter => Math.sin(filter * Math.PI / 2) ** 2;
// Fargen i lineær sRGB for N bølger. s2 = sin 2θ. Samme regnestykke som i GLSL under.
export function farge(N, filter, natrium = false, s2 = 1) {
  const b = filter * Math.PI, c2 = Math.cos(b), n2 = Math.sin(b);
  if (natrium) { const d = 6.283185307 * N * L0 / NATRIUM, I = .5 * (1 - c2 * Math.cos(d) - n2 * Math.sin(d) * s2); return NAFARGE.map(v => v * I); }
  const C = slaaOpp(0, N / NMAX), S = slaaOpp(1, N / NMAX); return innenfor(C.map((c, k) => .5 * (1 - c2 * c - n2 * S[k] * s2)));
}
// Farge i sRGB (0–1) for en andel av bruddgrensen, slik fargestripa viser den. v går fra −1 til 1 i «strekk», ellers 0–1.
export function skala(v, o = {}, orden = 6) {
  const f = o.filter ?? (o.tema === 'lys' ? 1 : 0), l = slipper(f), st = o.styrke ?? 1;
  if (o.visning === 'strekk' || o.visning === 'bruk') { const u = Math.min(1, Math.abs(v)), m = Math.min(1, u / .04), q = o.visning === 'strekk' ? .5 + .5 * Math.sign(v) * u ** KURVE * m * m * (3 - 2 * m) : u ** KURVE, r = o.visning === 'strekk' ? 2 : 4, a = slaaOpp(r, q), b = slaaOpp(r + 1, q); return a.map((c, k) => c + (b[k] - c) * l); }
  return farge(v * orden * st, f, o.natrium).map(srgb);
}

// Det samme for skjermkortet. Krever tabellen som uLut og uLys = [cos2β, sin2β, sin²β, natrium].
export const GLSL = `
const vec3 LUM = vec3(.2126, .7152, .0722), NA = vec3(${NAFARGE.map(v => v.toFixed(5)).join(', ')});
vec3 tabell(float rad, float f) { return texture(uLut, vec2((clamp(f, 0., 1.) * ${PROVER - 1}. + .5) / ${PROVER}., (rad + .5) / ${RADER}.)).rgb; }
vec3 innenfor(vec3 c) { float y = max(0., dot(c, LUM)), m = min(c.r, min(c.g, c.b)); return m < 0. ? y + (c - y) * y / (y - m + 1e-5) : c; }
// w: hvor mye N endrer seg over én piksel. Er stripene tettere enn pikslene, ser også et kamera bare snittet.
vec3 polariskop(float N, float s2, float w) {
  float q = min(w * 3.14159, 3.14159), demp = q < .01 ? 1. : sin(q) / q;
  if (uLys.w > .5) { float d = 6.2831853 * N * ${(L0 / NATRIUM).toFixed(6)}; return NA * .5 * (1. - demp * (uLys.x * cos(d) + uLys.y * sin(d) * s2)); }
  return innenfor(.5 * (1. - demp * (uLys.x * tabell(0., N / ${NMAX}.) + uLys.y * s2 * tabell(1., N / ${NMAX}.))));
}
vec3 tilLin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 tilSrgb(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
