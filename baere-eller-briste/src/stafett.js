// Stafetten: ei kule går gjennom en maskin som blir en meter lengre for hver som bygger. Hver meter er sitt eget bord med samme
// mål. Slik kula gikk ut av den forrige, kommer den inn i den neste. Farten er skrevet ned, så kjeden henger sammen på alle maskiner.
import { World } from './world.js';
import * as G from './geom.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v));
export const BREDDE = 1, STR = .0234, KG = .05, STREK = .1, TAK = .6, VENT = .55, FRIST = 14, MAKSDELER = 60;
export const START = { y: .5, vx: .5, vy: 0, w: 0 };
const X0 = -.5, X1 = .5, HYLLE = .108;
// Det som kommer utenfra eller ut av en runde, holdes innenfor det neste bord tåler
export const inngang = u => ({ y: +klem(+u?.y || 0, STREK, TAK).toFixed(4), vx: +klem(+u?.vx || 0, .2, 4).toFixed(3), vy: +klem(+u?.vy || 0, -3, 3).toFixed(3), w: +klem(+u?.w || 0, -200, 200).toFixed(2) });
const flyr = e => Math.abs(e.vy) > .37; // kommer den gjennom lufta, er det ingen hylle under den
export function oppdrag(inn, nr = 1) {
  const e = inngang(inn), ting = [{ type: 'fast', flate: G.rect(0, -.05, BREDDE, .1) }]; if (!flyr(e)) ting.push({ type: 'fast', flate: G.rect(X0 + HYLLE / 2 - .02, e.y - STR - .008, HYLLE + .04, .016) });
  ting.push({ type: 'kule', x: X0 + .01, y: e.y, kg: KG, str: STR, merke: 'stafett', navn: 'Kula' });
  return { id: 'stafett', navn: `Meter ${nr}`, kapittel: 'Stafetten', fri: 1, stafett: 1, tekst: `Kula kommer inn i ${Math.hypot(e.vx, e.vy).toFixed(1).replace('.', ',')} m/s. Få den ut til høyre, over streken.`, seier: 'Videre!', laer: '',
    hint: ['Tegn en strek fra hylla og ned mot høyre. Det du tegner, sitter fast i veggen til du setter en bolt i det.', 'Farten holder seg gjennom en jevn bue, men et brått hjørne tar den.', 'Trenger kula mer fart, kan et hjul med motor sende den videre.'],
    scene: { bredde: BREDDE, g: 9.81, t: .02, mat: 'akryl', ting, ledd: [] }, mat: ['akryl', 'gran', 'gummi', 'staal', 'isopor', 'spagetti'], maksKg: null, strek: .014, verktoy: ['strek', 'frihand', 'boks', 'sirkel', 'kutt', 'bolt', 'feste', 'tau', 'fjaer', 'motor', 'tannhjul', 'magnet', 'ballong', 'baand', 'lodd', 'kule', 'klokke', 'mann'], sone: null, start: null, bilde: [-.55, -.075, .55, .7],
    mal: [{ type: 'ut', merke: 'stafett', x: X1, y: STREK, inn: e }], stjerner: null };
}

// Der en del uten bolter skrus fast i veggen: nær hver ende, midt i stoffet
export function festepunkter(f) {
  const b = G.bounds(f), i = b[2] - b[0] >= b[3] - b[1] ? 0 : 1, n0 = b[i], n1 = b[i + 2], P = []; if (n1 - n0 < .025) return [G.centroid(f)].filter(p => G.inside(f, ...p));
  for (const u of [.1, .9]) { const s = n0 + (n1 - n0) * u, K = []; for (const r of f) r.forEach((p, k) => { const q = r[(k + 1) % r.length]; if ((p[i] - s) * (q[i] - s) < 0) K.push(p[1 - i] + (q[1 - i] - p[1 - i]) * (s - p[i]) / (q[i] - p[i])); }); K.sort((x, y) => x - y); let best = null; for (let k = 0; k + 1 < K.length; k += 2) if (!best || K[k + 1] - K[k] > best[1] - best[0]) best = [K[k], K[k + 1]]; if (best) P.push(i ? [(best[0] + best[1]) / 2, s] : [s, (best[0] + best[1]) / 2]); }
  return P;
}
export const festes = l => l.type === 'feste' && l.lite && !l.b; // skrudd fast av seg selv

// Målet «ut»: holder kula til den slippes, og ser når den er ute
export function ut(q, tid, w) {
  const t = w.ting.find(t => t.merke === 'stafett'), { m } = q, e = m.inn, S = w.S; if (!t) return { borte: true };
  if (tid < VENT) { t.pb.setGravityScale(0); t.pb.setLinearVelocity({ x: 0, y: 0 }); t.pb.setAngularVelocity(0); return { venter: true }; }
  if (!q.sluppet) { q.sluppet = true; t.pb.setGravityScale(1); t.pb.setAwake(true); t.pb.setLinearVelocity({ x: e.vx * S, y: e.vy * S }); t.pb.setAngularVelocity(e.w || -e.vx / STR * (flyr(e) ? 0 : 1)); q.rot = tid; q.maks = t.x; }
  const v = t.pb.getLinearVelocity(); q.fart = Math.hypot(v.x, v.y) / S; if (t.x > q.maks + .003) { q.maks = t.x; q.rot = tid; } else if (q.fart > .25) q.rot = Math.max(q.rot, tid - 1.5);
  if (!q.ut && t.x >= m.x && t.y >= m.y) q.ut = { ...inngang({ y: t.y, vx: v.x / S, vy: v.y / S, w: t.pb.getAngularVelocity() }), sek: +(tid - VENT).toFixed(2) };
  return { ute: q.ut, x: t.x, y: t.y, fart: q.fart, stille: tid - q.rot, under: t.x >= m.x && t.y < m.y };
}

// ---------- maskinen bygger en meter ----------
const terning = fro => { let s = (Math.imul(fro | 0, 2654435761) >>> 0) || 1; const r = () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 1831565813 | 0) >>> 0) / 4294967296; r(); r(); return r; };
// En myk vei gjennom punktene (Catmull–Rom)
function vei(P, n = 9) { const ut = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, u = t * t, w = u * t; ut.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * w))); } } ut.push(P.at(-1)); return ut; }
const skinne = (P, b = .014) => G.stroke(vei(P), b, 4e-4)[0], fast = f => ({ f, fast: 1 });
// Knepene er tegnet på et bord som er 1,2 meter, og krympes til én meter til slutt. Farten følger roten av størrelsen
const M = 1 / 1.2, MV = Math.sqrt(M), STR_ = STR / M, STREK_ = STREK / M, TAK_ = TAK / M, stor = e => ({ y: e.y / M, vx: e.vx / MV, vy: e.vy / MV, w: e.w * MV });
const SLAG = {
  // En berg- og dalbane
  bakke(e, r) { const y0 = e.y - STR_ - .007, y1 = klem(e.y - STR_ - .05 - .22 * r() + .12 * r(), STREK_ - .005, .6), n = 2 + (r() * 3 | 0), P = [[-.5, y0], [-.42, y0 - .006]]; for (let i = 1; i <= n; i++) { const u = i / (n + 1), y = y0 + (y1 - y0) * u; P.push([-.42 + .9 * u, klem(y - (i % 2 ? .05 + .16 * r() : -.02 - .05 * r()), .02, .62)]); } P.push([.5, y1 - .012 - .03 * r()], [.62, y1]); return { d: [fast(skinne(P))], l: [], navn: 'Berg-og-dal-banen' }; },
  // Ned en bakke, ut i lufta, og ned på en ny bane
  hopp(e, r) { const y0 = e.y - STR_ - .007, lav = klem(y0 - .16 - .14 * r(), .1, .5), x = -.16 + .12 * r(), opp = .02 + .05 * r(), gap = .1 + .2 * r(), y1 = klem(lav - .01 - .1 * r(), .08, .4), ut = klem(y1 + .06 * r(), STREK_ - .02, .4); return { d: [fast(skinne([[-.5, y0], [-.42, y0 - .01], [(x - .42) / 2 - .02, (y0 + lav) / 2], [x - .08, lav], [x, lav + opp * .3], [x + .06, lav + opp]])), fast(skinne([[x + .06 + gap, y1 + .03], [x + gap + .16, y1 + .004], [.5, ut - .006], [.62, ut]]))], l: [], navn: 'Hoppet' }; },
  // Ned på en trampoline av gummi, og opp på banen igjen
  trampoline(e, r) { const y0 = e.y - STR_ - .007, x = -.3 + .1 * r(), y = klem(y0 - .25 - .2 * r(), .03, .3), v = .06 + .16 * r(), c = [x + .16, y], y1 = klem(y + .08 + .1 * r(), STREK_ - .01, .4); return { d: [fast(skinne([[-.5, y0], [-.44, y0 - .004], [x, y0 - .012]])), { f: G.rect(c[0], c[1], .2, .03, -v), mat: 'gummi', fast: 1 }, fast(skinne([[x + .34, y1 + .03], [x + .44, y1 + .004], [.52, y1], [.62, y1 + .006]]))], l: [], navn: 'Trampolinen' }; },
  // To gummihjul som går hver sin vei, griper kula og skyter den videre, som en maskin for tennisballer
  kanon(e, r) { const y0 = e.y - STR_ - .007, lav = klem(y0 - .004 - .06 * r(), .07, .5), x = -.2 + .06 * r(), R = klem(lav - .012, .045, .058), v = 2.1 + 1.4 * r(), y1 = klem(lav + .06 + (v * v / 28) * (.2 + .45 * r()), STREK_, .62), hy = lav + .007 - R, hopp = r() < .35; return { d: [fast(skinne([[-.5, y0], [-.42, y0 - .002], [-.34, lav + .004], [x - R * .62 - .008, lav]])), { f: G.circle(x, hy, R, 40), mat: 'gummi' }, { f: G.circle(x + .004, hy + 2 * R + 2 * STR_ - .0016, R, 40), mat: 'gummi' }, ...(hopp ? [fast(skinne([[x + R * .62 + .008, lav - .002], [x + .13, lav + .004], [x + .24, lav + .05]])), fast(skinne([[.3 + .1 * r(), y1 + .03], [.5, y1], [.62, y1 + .004]]))] : [fast(skinne([[x + R * .62 + .008, lav - .002], [x + .13, lav - .002], [x + .36, lav + (y1 - lav) * .4], [.5, y1 - .012], [.62, y1]]))])], l: [{ type: 'bolt', x, y: hy, i: 1, fart: -v / R }, { type: 'bolt', x: x + .004, y: hy + 2 * R + 2 * STR_ - .0016, i: 2, fart: v / R }], navn: 'Ballkanonen' }; },
  // En vippe som tar imot kula og heller den av på den andre siden
  vippe(e, r) { const y0 = e.y - STR_ - .007, x = -.16 + .06 * r(), y = klem(y0 - .1 - .08 * r(), .1, .5), L = .2, v = .16, y1 = klem(y - .12 - .08 * r(), STREK_ - .012, .4), P = a => [x + a * Math.cos(v), y + a * Math.sin(v)]; return { d: [fast(skinne([[-.5, y0], [-.44, y0 - .006], [x - L - .02, Math.min(y0 - .02, y + .06)]])), { f: G.beam(P(-L * 1.05), P(L * .95), .014) }, fast(skinne([[x + L - .05, y1 + .03], [x + L + .07, y1 + .008], [.5, y1], [.62, y1 + .004]])), fast(G.rect(x - L * .8, y - .075, .03, .02))], l: [{ type: 'bolt', x, y, i: 1 }], navn: 'Vippa' }; },
  // Ned mellom pinnene, som i et flipperspill, og ut nederst
  pinner(e, r) { const y0 = e.y - STR_ - .007, y1 = klem(y0 - .3 - .06 * r(), STREK_ - .012, .24), xa = -.18 + .05 * r(), D = []; if (y0 - y1 < .24) return null; const rad = 3, dy = (y0 - y1 - .1) / rad; for (let j = 0; j < rad; j++) for (let i = 0; i < 4; i++) D.push(fast(G.circle(xa + .02 + (i + (j % 2 ? .5 : 0)) * .115 + (r() - .5) * .014, y0 - .055 - j * dy, .0125, 18))); return { d: [fast(skinne([[-.5, y0], [-.42, y0 - .004], [xa - .05, y0 - .014]])), ...D, fast(skinne([[xa - .1, y1 + .17], [xa - .08, y1 + .07], [xa + .04, y1 + .03], [.3, y1 + .008], [.62, y1]]))], l: [], navn: 'Pinnene' }; },
  // Fram, tilbake og fram igjen
  sikksakk(e, r) { const y0 = e.y - STR_ - .007, y1 = klem(y0 - .34 - .04 * r(), STREK_ - .012, .3), h = y0 - y1; if (h < .3) return null; const a = .3 + .05 * r(), b = -.32, ym = y0 - h * .36, yl = y0 - h * .68; return { d: [fast(skinne([[-.5, y0], [-.42, y0 - .004], [a - .06, y0 - .05]])), fast(skinne([[a + .05, y0 + .02], [a + .056, ym + .05], [a + .02, ym + .012], [a - .05, ym], [b + .13, yl + .055]])), fast(skinne([[b, ym], [b + .004, yl + .02], [b + .05, yl - .02], [b + .14, yl - .035], [.4, y1 + .006], [.62, y1]]))], l: [], navn: 'Sikksakken' }; },
  // Kula ruller under et skovlhjul og setter det i gang
  molle(e, r) { const y0 = e.y - STR_ - .007, y1 = klem(y0 - .1 - .18 * r(), STREK_ - .012, .45), x = .02 + .1 * r(), R = .15, yb = y1 + .02, y = yb + .007 + R + .012; let f = G.circle(x, y, .03, 24); const a0 = r() * 1.2; for (let i = 0; i < 5; i++) { const a = a0 + i * 1.2566; f = G.union(f, [G.beam([x, y], [x + R * Math.cos(a), y + R * Math.sin(a)], .013)], 3e-4)[0]; } return { d: [fast(skinne([[-.5, y0], [-.42, y0 - .01], [-.24, (y0 + yb) / 2], [x - .1, yb], [x + .1, yb - .004], [.5, y1], [.62, y1 + .003]])), { f }], l: [{ type: 'bolt', x, y, i: 1 }], navn: 'Mølla' }; },
  // Opp en bakke til kula nesten står, og så ned en trapp av stålstaver. Hver stav er kortere enn den forrige, og boltene sitter der staven
  // står stille når den svinger, så den klinger
  klang(e, r) {
    const y0 = e.y - STR_ - .007, vm = .5 + .3 * r(), opp = Math.max(-.02, .072 * e.vx * e.vx - .076 * vm * vm), topp = y0 + opp; if (opp > .3 || topp > .78 || topp < .3) return null;
    const xk = -.37 + Math.max(0, opp) * (1.3 + r()), er = .3 + .35 * r(), dy = .035 + .025 * r(), g = 9.81, D = [], B = [], TON = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2]; let d = .03 + .03 * r(), x = xk + .012 + vm * Math.sqrt(2 * d / g), y = topp - d;
    while (x < .42 && y > STREK_ + .04 && D.length < 8) { const l = .1 / TON[D.length] ** .53, v = -.03 * r(); D.push({ f: G.rect(x, y - .004, l, .008, v), mat: 'staal' }); for (const s of [-.276, .276]) B.push({ type: 'bolt', lite: 1, x: x + s * l * Math.cos(v), y: y - .004 + s * l * Math.sin(v), i: D.length }); const u = er * Math.sqrt(2 * g * d); x += vm * (u + Math.sqrt(u * u + 2 * g * dy)) / g; d = dy + u * u / 2 / g; y -= dy; }
    if (D.length < 3) return null; const y1 = klem(y - .03, STREK_ - .012, .5); return { d: [fast(skinne([[-.5, y0], [-.45, y0 + opp * .04], [(xk - .45) / 2, y0 + opp * .55], [xk - .03, topp - .002], [xk, topp]])), ...D, ...(x < .5 ? [fast(skinne([[x - .05, y1 + .04], [x + .02, y1 + .012], [Math.max(.5, x + .08), y1], [.64, y1]]))] : [])], l: B, navn: 'Klangtrappa' };
  },
  // Kula triller ned i ei grop og venter på en kølle som går rundt og rundt
  kolle(e, r) {
    const y0 = e.y - STR_ - .007, lav = klem(y0 - .05 - .12 * r(), .02, .36), x = -.2 + .08 * r(), L = .15 + .04 * r(), py = lav + .02 + L, a = r() * 6.28, v = 1.5 + 1.5 * r(), c = Math.cos(a), s = Math.sin(a), R = L + .02, fi = .6 + .4 * r(), bue = u => [x + R * Math.sin(u), py - R * Math.cos(u)];
    const f = G.union(G.beam([x - .02 * c, py - .02 * s], [x + (L - .01) * c, py + (L - .01) * s], .013), [G.beam([x + (L - .032) * c, py + (L - .032) * s], [x + L * c, py + L * s], .034)], 3e-4)[0];
    // Utslaget: hvor høyt og hvor langt kula flyr, gir hvor banen skal ta imot
    const g = 9.81, vl = v * (.95 + .25 * r()), vy = vl * Math.sin(fi), vx = vl * Math.cos(fi), [lx, ly] = bue(fi), y1 = klem(ly + (.1 + .75 * r()) * vy * vy / 2 / g - .03, STREK_ - .01, .58), xl = lx + vx * (vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * (y1 - ly)))) / g; if (xl < x + L + .06) return null;
    return { d: [fast(skinne([[-.5, y0], [-.43, y0 - .006], [x - .13, lav + .03], [x - .04, lav + .003], bue(0), bue(fi * .35), bue(fi * .7), bue(fi)])), { f, mat: 'gran' }, ...(xl < .5 ? [fast(skinne([[xl - .07, y1 + .035], [xl + .03, y1 + .004], [Math.max(.5, xl + .12), y1], [.64, y1 + .004]]))] : [])], l: [{ type: 'bolt', x, y: py, i: 1, fart: v / L }], navn: 'Golfkølla' };
  },
};
export const KNEP = Object.keys(SLAG);
// Kommer kula gjennom lufta, må banen begynne der den kommer ned
const mottak = (e0, e = stor(e0)) => { if (!flyr(e0)) return e; const t = .2 / e.vx; return { ...e, y: klem(e.y + e.vy * t - 4.9 * t * t - .012, STREK_ - .02, TAK_) }; };
// Forslaget som ting og ledd, slik et oppdrag vil ha det
const tegn = q => { const D = q.d.map(d => ({ ...d, f: G.scale(d.f, M) })); return { ting: D.map((d, i) => ({ type: 'del', id: 100 + i, flate: d.f, mat: d.mat || 'akryl' })), ledd: [...D.flatMap((d, i) => (d.fast ? festepunkter(d.f).map(([x, y]) => ({ type: 'feste', lite: 1, x, y, i })) : [])), ...q.l.map(l => ({ ...l, x: l.x * M, y: l.y * M, ...(l.fart && { fart: klem(l.fart / MV, -58, 58) }) }))] }; };
export function verden(o, egne, lett) {
  const w = new World({ bredde: BREDDE, g: 9.81, t: .02, mat: 'akryl', lett }); for (const s of o.scene.ting) { const t = w.add(s); if (!t) return null; t.laast = 1; if (s.merke) t.merke = s.merke; }
  const T = egne.ting.map(s => w.add(s)); if (T.some(t => !t)) return null; for (const l of egne.ledd) { const n = w.join({ ...l, i: undefined, ting: [T[l.i]] }); if (!n) return null; if (l.fart) n.maks = l.maks || w.motorkraft; } return w;
}
export function kjor(o, egne, { lett = false, sek = FRIST } = {}) {
  const w = verden(o, egne, lett); if (!w) return null; w.budsjett = 1e9; const q = { m: o.mal[0] }; let brudd = 0; for (let n = 0; n < sek * 60; n++) { const r = ut(q, n / 60, w); if (r.ute) return { ...r.ute, brudd }; if (r.borte || r.stille > 1.6 || r.under) return null; w.step(1 / 60); for (const h of w.drain()) if (h.type === 'brudd') brudd++; if (brudd) return null; } return null;
}
// Prøver knep etter knep, lett først og så på ordentlig, til kula kommer ut med nok høyde og fart til den neste
export function* finn(inn, fro, brukt = []) {
  const o = oppdrag(inn), r = terning(fro), e = inngang(inn), kraft = e.y + e.vx * e.vx / 19.6, trenger = kraft < .35; let reserve = null;
  for (let n = 0; n < 160; n++) {
    let k = KNEP[r() * KNEP.length | 0]; if (trenger && r() < .75) k = 'kanon'; if (brukt.at(-1) === k && KNEP.length > 1 && r() < .85) { yield null; continue; } const q = SLAG[k](mottak(e), r); if (!q) continue; const g = tegn(q), a = kjor(o, g, { lett: true }); yield null; if (!a) continue; const b = kjor(o, g); yield null; if (!b) continue; const svar = { ...g, knep: k, navn: q.navn, ut: b }; if (b.y + b.vx * b.vx / 19.6 > (trenger ? kraft + .03 : .25)) return svar; reserve ||= svar;
  } return reserve;
}
export const _prov = (k, e, fro, lett = true) => { const o = oppdrag(e), q = SLAG[k](mottak(inngang(e)), terning(fro)); return q && kjor(o, tegn(q), { lett }); };
export const _tegn = (k, e, fro) => { const q = SLAG[k](mottak(inngang(e)), terning(fro)); return q && tegn(q); };
export const finnNaa = (...a) => { const g = finn(...a); for (;;) { const { done, value } = g.next(); if (done) return value; } };
