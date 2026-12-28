// Lag en låt: fem ting du har tegnet, seksten steg i takten, og et komp bak. Tonen til hver ting er regnet av formen og stoffet (tone.js).
// Her er alt som ikke tegnes: formene, tonene, mønstrene, takten og lydfila. Skjermen ligger i laatvis.js.
import * as G from './geom.js';
import { World } from './world.js';
import { midi } from './tone.js';
import { staver, HENG } from './orkester.js';

const prov = f => { try { return f(); } catch { return null; } };
const klem = (v, a, b) => Math.max(a, Math.min(b, v)), hz = m => 440 * 2 ** ((m - 69) / 12);
export const RADER = 5, STEG = 16, TAKTER = 2, RUTE = .3, STOFF = ['glass', 'staal', 'is', 'gran', 'akryl', 'betong', 'pepperkake', 'gummi'], TEMPO = [60, 120];
// Kompet går i ring på åtte takter, og alle akkordene passer til de fem tonene tingene stemmes i
export const KOMP = ['D', 'Bm', 'G', 'Asus', 'D', 'Fm', 'G', 'As'], TONER = [2, 4, 6, 9, 11]; // D, E, Fiss, A og H

const bue = (cx, cy, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const v = a + (b - a) * i / n; return [cx + r * Math.cos(v), cy + r * Math.sin(v)]; });
export const FORMER = {
  gaffel: () => [[-.007, -.1], [.007, -.1], [.007, -.052], ...bue(0, 0, .052, -Math.PI / 2 + .14, 0, 9), [.052, .1], [.038, .1], ...bue(0, 0, .038, 0, -Math.PI, 14), [-.038, .1], [-.052, .1], ...bue(0, 0, .052, Math.PI, 1.5 * Math.PI - .14, 9), [-.007, -.052]],
  stav: (L = .24, h = .03) => [...bue(L / 2 - h / 2, 0, h / 2, -Math.PI / 2, Math.PI / 2, 6), ...bue(-L / 2 + h / 2, 0, h / 2, Math.PI / 2, 1.5 * Math.PI, 6)],
  planke: (L = .25, h = .045, d = .02) => [[-L / 2, -h / 2], [-L * .3, -h / 2], ...Array.from({ length: 9 }, (_, i) => { const u = (i + 1) / 10; return [-L * .3 + L * .6 * u, -h / 2 + d * Math.sin(Math.PI * u)]; }), [L * .3, -h / 2], [L / 2, -h / 2], [L / 2, h / 2], [-L / 2, h / 2]],
  stjerne: (R = .1, r = .05) => Array.from({ length: 12 }, (_, i) => { const v = Math.PI / 2 + i * Math.PI / 6, q = i % 2 ? r : R; return [q * Math.cos(v), q * Math.sin(v)]; }),
  hjerte: (s = .0062) => Array.from({ length: 40 }, (_, i) => { const t = i / 40 * 2 * Math.PI; return [16 * s * Math.sin(t) ** 3, s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) + .012]; }),
};
const bit = L => L.reduce((s, i) => s | 1 << i, 0);
// Låta som ligger der fra start: en liten melodi på glasstaven, isstjerna høyt oppe, stemmegaffelen, planken lavt og hjertet på toeren og fireren
export const FORSTE = () => ({ v: 2, tempo: 78, trommer: 1, bass: 1, akkorder: 1, stemt: 1, t: [
  { mat: 'glass', form: 'stav', trinn: 0 }, { mat: 'is', form: 'stjerne', trinn: 0 }, { mat: 'staal', form: 'gaffel', trinn: 0 }, { mat: 'gran', form: 'planke', trinn: -5 }, { mat: 'pepperkake', form: 'hjerte', trinn: -6 }].map(q => ({ ...q, p: [FORMER[q.form]()] })),
  s: [[bit([0, 3, 6, 10]), bit([0, 3, 8])], [bit([13]), bit([13])], [bit([8]), bit([6, 11])], [bit([2, 8, 11]), bit([2, 8])], [bit([4, 12]), bit([4, 12, 15])]],
  o: [{ 3: 1, 6: -1, 10: -2, 16: -1, 24: -3 }, { 29: -2 }, { 27: 1 }, { 8: 1, 24: 1 }, { 31: 1 }] });

// ---------- tonene ----------
// Det folk kan høre, er ti oktaver, og det tingene her gir, ligger i de øverste. Så avstanden til kammertonen trykkes sammen til tre tideler, og så går den til nærmeste av de fem tonene.
// Lysere hertz gir derfor alltid lysere tone, og en stemmegaffel på 440 Hz blir akkurat A4.
const trapp = i => { const o = Math.floor(i / 5); return 60 + 12 * o + TONER[i - 5 * o]; }, naermest = m => { let b = 0, d = 1e9; for (let i = -10; i < 20; i++) { const q = Math.abs(trapp(i) - m); if (q < d - 1e-9) { d = q; b = i; } } return b; };
export const TETT = .3; export const FLYTT = 10, SPRANG = 7; // så mange trinn en ting, og ett enkelt slag, kan flyttes
export function stem(f, trinn = 0, stemt = true) { const m = klem(69 + TETT * (midi(f) - 69), 50, 90); return stemt ? trapp(naermest(m) + trinn) : m + 2.4 * trinn; }
// Låter fra første utgave brettet tonene i oktaver. De skal låte som før
export function omregn(f, trinn = 0) { let m = midi(f); while (m > 80.5) m -= 12; while (m < 56.5) m += 12; return klem(naermest(m) + trinn - naermest(klem(69 + TETT * (midi(f) - 69), 50, 90)), -FLYTT, FLYTT); }

// ---------- tingene ----------
// En strek du har tegnet, blir til en form: går den nesten rundt, fylles den. Ellers blir den en stav med samme bredde hele veien
export function form(pts, br = .022) {
  if (!pts || pts.length < 2) return null; let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (l < .035) return null; const a = pts[0], b = pts.at(-1), gap = Math.hypot(a[0] - b[0], a[1] - b[1]), A = Math.abs(G.ringArea(pts)); let L;
  if (gap < Math.max(.03, .24 * l) && A > .022 * l * l) L = G.union([pts], [[pts]], 1e-4); else L = G.stroke(pts, br, 4e-4); const f = L.filter(Boolean).sort((p, q) => G.area(q) - G.area(p))[0]; return f && G.area(f) > 1.2e-4 ? pass(f) : null;
}
// Midt i ruta, og ikke større enn at den får plass
export function pass(f) { const b = G.bounds(f), s = Math.min(1, .26 / (b[2] - b[0]), .22 / (b[3] - b[1])); return G.scale(G.translate(f, -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2), s); }
// Saga: det største som er igjen, blir værende der det ligger
export function sag(f, pts, br = .007) { const k = G.stroke(pts, br, 3e-4); if (!k?.length) return null; const L = G.difference(f, k, 1e-4).sort((a, b) => G.area(b) - G.area(a)); return L.length && G.area(L[0]) > 1.2e-4 && G.area(L[0]) < G.area(f) - 1e-7 ? L[0] : null; }
export const plass = (i, smal) => (smal ? (i < 3 ? [(i - 1) * RUTE, .15] : [(i - 3.5) * RUTE, -.15]) : [(i - 2) * RUTE, 0]);
export function verden(d, smal) { const w = new World({ bredde: 1.5, t: .012, mat: 'glass' }); w.lett = false; d.t.forEach((q, i) => leggInn(w, q, i, smal)); return w; }
export function leggInn(w, q, i, smal) { const [x, y] = plass(i, smal), t = w.add({ type: 'del', flate: G.translate(q.p, x, y), mat: q.mat }); t.rad = i; return t; }
// Det som trengs for å spille på tingen. null: for liten eller for myk til å gi en tone
export function klangen(w, t) { const s = staver({ ...w, ting: [t], ledd: w.ledd, bredde: w.bredde, boltR: w.boltR, _lok: w._lok?.bind(w) }, 1)[0]; return s || null; }

// ---------- mønstrene ----------
export const paa = (d, r, n) => !!(d.s[r][Math.floor(n / STEG) % TAKTER] >> n % STEG & 1);
export function sett(d, r, n, v) { const k = Math.floor(n / STEG), b = 1 << n % STEG; d.s[r][k] = v ? d.s[r][k] | b : d.s[r][k] & ~b; if (!v) delete d.o[r][n]; }
// Ett slag kan ha en annen tone enn tingen: så mange trinn opp eller ned
export const sprang = (d, r, n) => d.o[r][n % (STEG * TAKTER)] || 0; export function settSprang(d, r, n, v) { v = klem(Math.round(v), -SPRANG, SPRANG); if (v) d.o[r][n] = v; else delete d.o[r][n]; }
// Et nytt mønster: slagene spres så jevnt som mulig (slik mange rytmer fra hele verden er bygd), og forskyves litt mellom takt en og to
export function terning(r = Math.random) { const e = (k, rot) => { let s = 0; for (let i = 0; i < k; i++) s |= 1 << (Math.floor(i * 16 / k) + rot) % 16; return s; }, v = L => L[Math.floor(r() * L.length)], ut = [[[1, 2, 3], [0, 0, 6, 10]], [[2, 3], [3, 6, 2]], [[1, 2, 3, 5], [6, 4, 10]], [[3, 4, 5], [0, 2, 3]]].map(([K, R]) => { const k = v(K), rot = v(R); return [e(k, rot), r() < .45 ? e(k, rot) : e(klem(k + (r() < .5 ? 1 : -1), 1, 6), v(R))]; }); ut.push([bit([4, 12]), bit(v([[4, 12, 15], [4, 11, 12], [4, 12], [4, 7, 12]]))]); return ut; }
// En hel ny låt: takten, en melodi som går i små skritt og lander der den begynte, og nye ting. Det du har tegnet eller saget selv, får være i fred
export function overrask(d, r = Math.random) {
  const v = L => L[Math.floor(r() * L.length)], s = terning(r), o = Array.from({ length: RADER }, () => ({})), t = d.t.map((q, i) => { if (q.egen) return q; const form = v(Object.keys(FORMER).filter(f => f !== q.form)); return { mat: v(STOFF.filter(m => m !== q.mat && !(i < 3 && m === 'gummi'))), form, p: [FORMER[form]()], trinn: [0, 0, -2, -5, -7][i] }; });
  const M = [[0, 3, 6, 10], [0, 2, 6, 11], [0, 6, 8, 14], [2, 5, 8, 12], [0, 4, 7, 10]], a = v(M), b = r() < .5 ? a : v(M); s[0] = [bit(a), bit(b.slice(0, 3))]; let h = 0; [...a, ...b.slice(0, 3).map(n => n + STEG)].forEach((n, i, A) => { if (i && i < A.length - 1) { h = klem(h + v([-2, -1, -1, 1, 1, 2]), -3, 3); if (h) o[0][n] = h; } }); for (const i of [1, 2, 3]) for (let n = 0; n < STEG * TAKTER; n++) if (s[i][Math.floor(n / STEG)] >> n % STEG & 1 && r() < .35) o[i][n] = v([-1, 1, 2]); return { ...d, s, o, t };
}

// ---------- takten ----------
export const sekund = d => 60 / d.tempo / 4, svingt = (d, n) => (n % 2 ? .17 * sekund(d) : 0); // annethvert steg kommer litt sent, som i lofi
// Legger inn alt som hører til steg n ved tiden t. S: klangen til hver rad. Gir radene som slo
export function steg(M, d, S, n, t, r = Math.random) {
  const s16 = sekund(d), i = n % STEG, takt = Math.floor(n / STEG), a = M.akkorder[KOMP[takt % KOMP.length]], ts = t + svingt(d, n), slo = [];
  if (d.akkorder && !i) { M._flate(a.f, t, STEG * s16, .034); M.rhodes(a.f, t, .034, 6 * s16); } if (d.akkorder && (i === 6 || (i === 14 && takt % 2))) M.rhodes(a.f.slice(1), ts, .022, 4 * s16);
  if (d.bass) { if (!i) M._bass(a.b < 35 ? a.b + 12 : a.b, t, 5 * s16, .19); if (i === 10) M._bass(a.b < 35 ? a.b + 12 : a.b, t, 3 * s16, .14); if (i === 7 && takt % 4 === 3) M._bass((a.b < 35 ? a.b + 12 : a.b) + 7, ts, 2 * s16, .1); }
  if (d.trommer) { if (!i || i === 10 || (i === 7 && takt % 2)) M._dunk(ts, i ? .17 : .26); if (i === 4 || i === 12) M.kant(t + .008, .075); if (i % 2 === 0 || r() < .16) M._rist(ts, i % 4 === 2 ? .042 : .02, i % 8 === 6 ? .1 : .04); }
  for (let q = 0; q < RADER; q++) if (S[q] && paa(d, q, n)) { slaa(M, S[q], stem(S[q].k.hz[0], d.t[q].trinn + sprang(d, q, n), d.stemt), ts + r() * .004, (i % 4 ? .072 : .09) * (.88 + r() * .24), (q - 2) * .28); slo.push(q); } return slo;
}
export function slaa(M, s, m, t, a, pan = 0) { const f = hz(m), id = s.t.mat.id, T = (440 / f) ** .4 * 1.15; M.modal(f, s.del.map(([r, k, tau]) => [r, k, klem(tau * T, .05, 4)]), t, a, pan); if ((HENG[id] ?? .4) < .7) M.klakk(f, t, a * .55, pan); }

// ---------- i dalen ----------
// Låta slik byggverkene i dalen skal spille den. takt(k): slagene i takt k, som { r: raden, u: sekunder inn i takten, m: tonen }. Null når ingen ruter er tent
export function forDalen(raa) {
  const d = vask(raa); if (!d) return null; const w = verden(d), S = w.ting.filter(t => t.rad !== undefined).reduce((s, t) => (s[t.rad] = prov(() => klangen(w, t)), s), []), T = [0, 1].map(b => Array.from({ length: STEG }, (_, i) => b * STEG + i).flatMap(n => Array.from({ length: RADER }, (_, r) => r).filter(r => S[r] && paa(d, r, n)).map(r => ({ r, u: (n % STEG) * sekund(d) + svingt(d, n), m: stem(S[r].k.hz[0], d.t[r].trinn + sprang(d, r, n), d.stemt), tung: n % 4 === 0 }))));
  if (!T[0].length && !T[1].length) return null; const rader = [0, 1, 2, 3, 4].filter(r => T.some(t => t.some(q => q.r === r))); return { tempo: d.tempo, rader, bass: d.bass, akkord: k => KOMP[k % KOMP.length], takt: k => T[k % 2].filter(q => rader.indexOf(q.r) < (k < 2 ? 1 : k < 4 ? 3 : 5)) };
}

// ---------- lagre og dele ----------
const obj = x => x && typeof x === 'object' && !Array.isArray(x), tallet = (v, a, b, std) => (Number.isFinite(+v) ? klem(+v, a, b) : std);
// Det som kommer utenfra, vaskes: bare det vi kjenner, og bare så mye som får plass
export function vask(d) {
  if (Array.isArray(d)) d = prov(() => ut_(d)); if (!obj(d) || !Array.isArray(d.t) || !Array.isArray(d.s)) return null; const F = FORSTE(), gml = d.v !== 2; const t = Array.from({ length: RADER }, (_, i) => { const q = d.t[i], G1 = gml || q?.gml ? { gml: 1 } : {}, kjent = obj(q) && typeof q.form === 'string' && Object.hasOwn(FORMER, q.form) ? q.form : null, resten = { mat: STOFF.includes(q?.mat) ? q.mat : 'glass', trinn: Math.round(tallet(q?.trinn, -FLYTT, FLYTT, 0)), ...G1 }; if (kjent) return { ...resten, form: kjent, p: [FORMER[kjent]()] }; if (!obj(q) || !Array.isArray(q.p) || !q.p.length) return F.t[i]; const p = q.p.slice(0, 8).map(r => (Array.isArray(r) ? r.slice(0, 220) : []).filter(v => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])).map(v => [klem(v[0], -.2, .2), klem(v[1], -.2, .2)])).filter(r => r.length > 2); if (!p.length || G.area(p) < 1e-4) return F.t[i]; return { ...resten, p, egen: 1 }; });
  const S = Array.from({ length: RADER }, (_, i) => Array.from({ length: TAKTER }, (_, k) => tallet(d.s[i]?.[k], 0, 65535, 0) & 65535)), o = Array.from({ length: RADER }, (_, i) => { const u = {}; if (obj(d.o?.[i])) for (const [n, v] of Object.entries(d.o[i]).slice(0, STEG * TAKTER)) if (+n >= 0 && +n < STEG * TAKTER && Number.isInteger(+n) && S[i][Math.floor(n / STEG)] >> n % STEG & 1 && Number.isFinite(+v) && Math.round(+v)) u[+n] = klem(Math.round(+v), -SPRANG, SPRANG); return u; });
  return { v: 2, tempo: Math.round(tallet(d.tempo, ...TEMPO, 78)), trommer: d.trommer ? 1 : 0, bass: d.bass ? 1 : 0, akkorder: d.akkorder ? 1 : 0, stemt: d.stemt === 0 ? 0 : 1, t, s: S, o };
}
export const pakket = d => ({ ...d, t: d.t.map(({ p, ...q }) => (q.form ? q : { ...q, p: p.map(r => r.map(p => p.map(v => +v.toFixed(4)))) })) });
// Kort form, til koden som sendes: en kjent form er bare et navn, og en tegnet er skritt på en halv millimeter
const HALV = 5e-4, NAVN = Object.keys(FORMER);
export const kort = d => [2, d.tempo, d.trommer | d.bass << 1 | d.akkorder << 2 | d.stemt << 3, d.t.map(q => [STOFF.indexOf(q.mat), q.trinn + (q.gml ? 100 : 0), q.form ? NAVN.indexOf(q.form) : q.p.map(R => { let a = [0, 0]; return (G.cleanRing(R, 6e-4) || R).flatMap(p => { const b = p.map(v => Math.round(v / HALV)), u = [b[0] - a[0], b[1] - a[1]]; a = b; return u; }); })]), d.s.flat(), d.o.flatMap((o, r) => Object.entries(o).flatMap(([n, v]) => [r * 32 + +n, v]))];
const ut_ = ([v, tempo, f, t, s, o]) => ({ v: 2, tempo, trommer: f & 1, bass: f >> 1 & 1, akkorder: f >> 2 & 1, stemt: f >> 3 & 1, t: t.map(([m, tr, p]) => ({ mat: STOFF[m], trinn: tr > 50 ? tr - 100 : tr, ...(tr > 50 ? { gml: 1 } : {}), ...(typeof p === 'number' ? { form: NAVN[p] } : { p: p.map(R => { const u = []; let x = 0, y = 0; for (let i = 0; i + 1 < R.length; i += 2) { x += R[i]; y += R[i + 1]; u.push([x * HALV, y * HALV]); } return u; }) }) })), s: Array.from({ length: RADER }, (_, i) => s.slice(i * TAKTER, i * TAKTER + TAKTER)), o: Array.from({ length: RADER }, (_, r) => { const u = {}; for (let i = 0; i + 1 < o.length; i += 2) if (Math.floor(o[i] / 32) === r) u[o[i] % 32] = o[i + 1]; return u; }) });
// Halen etter siste takt legges oppå begynnelsen, så lyden går i ring uten at noe blir kuttet eller at det blir et hull. N er lengden på runden
export function ring(B, N) { const K = Array.from({ length: B.numberOfChannels }, (_, c) => { const inn = B.getChannelData(c), ut = inn.slice(0, N); for (let i = N; i < inn.length; i++) ut[(i - N) % N] += inn[i]; return ut; }); return { length: N, duration: N / B.sampleRate, numberOfChannels: K.length, sampleRate: B.sampleRate, getChannelData: c => K[c] }; }
// 16 bits stereo, den vanligste lydfila
export function wav(B) {
  const n = B.length, L = B.getChannelData(0), R = B.numberOfChannels > 1 ? B.getChannelData(1) : L, D = new DataView(new ArrayBuffer(44 + 4 * n)), s = (o, t) => [...t].forEach((c, i) => D.setUint8(o + i, c.charCodeAt(0))); let topp = 0; for (let i = 0; i < n; i++) topp = Math.max(topp, Math.abs(L[i]), Math.abs(R[i])); const g = topp > 0 ? .89 / topp : 1;
  s(0, 'RIFF'); D.setUint32(4, 36 + 4 * n, true); s(8, 'WAVEfmt '); D.setUint32(16, 16, true); D.setUint16(20, 1, true); D.setUint16(22, 2, true); D.setUint32(24, B.sampleRate, true); D.setUint32(28, B.sampleRate * 4, true); D.setUint16(32, 4, true); D.setUint16(34, 16, true); s(36, 'data'); D.setUint32(40, 4 * n, true); for (let i = 0; i < n; i++) { D.setInt16(44 + 4 * i, klem(L[i] * g, -1, 1) * 32767, true); D.setInt16(46 + 4 * i, klem(R[i] * g, -1, 1) * 32767, true); } return new Blob([D.buffer], { type: 'audio/wav' });
}
