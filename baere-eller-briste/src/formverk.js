// Verktøyene som lager hele former for deg: bue, fri form, fagverk, skrift, runde hjørner og mønster.
// Hvert verktøy har ned, flytt, opp og tegn, og låner magneten og målene av Verktoy (v). Geometrien ligger i lag.js.
import { klokkeform } from './kjede.js';
import { omriss as mannomriss, gulv } from './mann.js';
import * as G from './geom.js';
import * as L from './lag.js';
import { stabel, vederlag, kasse, hengebru } from './stable.js';
import * as MG from './magnet.js';
import * as BL from './ballong.js';
import { lengde, grader, vekt, prosent, tall, kraft } from './tall.js';
export const stivhet = k => (k < 950 ? `${tall(k, 2)}\u00a0N/m` : k < 9.5e5 ? `${tall(k / 1e3, 2)}\u00a0N/mm` : `${tall(k / 1e6, 2)}\u00a0kN/mm`);

let FONT = null, henter = null; export const hentFont = () => FONT ? Promise.resolve(FONT) : (henter ||= import('./bokstaver.js').then(m => { if (globalThis.app) globalThis.app.font = m.BOKSTAVER; return (FONT = m.BOKSTAVER); }));
const X = (v, p) => v.app.sk(p[0], p[1]);
const vei = (v, x, f) => { for (const r of f) { r.forEach((p, i) => { const q = X(v, p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); } };
// Det som er i ferd med å bli til: fylt med materialet, rødt når det blir for tungt
function visForm(v, x, T, flater, areal, tekst, midt = []) {
  const { app } = v, C = app.matfarge(), over = app.overVekt(areal), S = app.speiler && v.v !== 'skriv' ? app.speilX : null, alle = S === null ? flater : [...flater, ...flater.map(f => L.speil(f, S))], A = S === null || flater.some(f => { const b = G.bounds(f); return b[0] < S && b[2] > S; }) ? areal : 2 * areal;
  x.beginPath(); for (const f of alle) vei(v, x, f); x.fillStyle = over ? T.bruddsvak : C.fyll; x.fill(midt.length ? 'nonzero' : 'evenodd'); if (!midt.length) { x.strokeStyle = over ? T.brudd : C.strek; x.lineWidth = 1.5; x.stroke(); }
  else { x.setLineDash([9, 4, 2, 4]); x.strokeStyle = over ? T.brudd : C.strek; x.lineWidth = 1; x.beginPath(); for (const [a, b] of midt) { x.moveTo(...X(v, a)); x.lineTo(...X(v, b)); } x.stroke(); x.setLineDash([]); }
  app.lapp(v.p, [...tekst, vekt(app.vektAv(A))], over); app.anslag = app.vektAv(A);
}
function ring(x, u, w, r, farge, h = 1.5) { x.strokeStyle = farge; x.lineWidth = h; x.beginPath(); x.arc(u, w, r, 0, 7); x.stroke(); }
const pil = (v, x, T, q, slag) => { const [u, w] = X(v, [q.x, q.y]); ring(x, u, w, Math.max(2, v.br * v.k / 2), v.app.matfarge().strek, 1.2); x.strokeStyle = T.na; x.lineWidth = 1.5; x.beginPath(); if (slag === 'hjorne') x.rect(u - 5, w - 5, 10, 10); else { x.moveTo(u - 6, w); x.lineTo(u + 6, w); x.moveTo(u, w - 6); x.lineTo(u, w + 6); } x.stroke(); };
// Hvor langt kan enden forlenges ned i det den står på, så den ikke blir stående på et hjørne?
const nedI = (v, p, ux, uy, maks) => { const t = v.w.ting.filter(t => t.type === 'fast'); let e = 0; for (let i = 1; i <= 8; i++) { const s = maks * i / 8, q = [p[0] + ux * s, p[1] + uy * s]; if (!t.some(t => v.w._i(t, ...q))) { if (i > 2 && !e) return 0; if (e) break; } else e = s; } return e; };

export const NYE = {
  // Et mykt bånd av korte biter
  baand: {
    ned(v, p) { v.a = v.magnet(p); v.pts = [[v.a.x, v.a.y]]; v.b = { ...v.a }; return true; },
    flytt(v, p) { const l = v.pts[v.pts.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) * v.k > 3) v.pts.push([p.x, p.y]); v.b = v.magnet(p); },
    form(v) {
      let P = [...v.pts]; const B = v.w.bredde, br = v.br, L = P.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0); if (L * v.k < 24) return null; const rundt = Math.hypot(P.at(-1)[0] - P[0][0], P.at(-1)[1] - P[0][1]) < Math.max(.04 * B, 16 / v.k) && L > .2 * B; if (rundt) P.push([...P[0]]); else if (v.b.slag) P.push([v.b.x, v.b.y]);
      for (let r = 0; r < 3; r++) P = P.map((p, i) => (i && i < P.length - 1 ? [(P[i - 1][0] + 2 * p[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * p[1] + P[i + 1][1]) / 4] : p)); const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = S.at(-1), n = Math.max(2, Math.min(44, Math.round(T / Math.max(.024 * B, 2.6 * br)))), Q = []; for (let i = 0, j = 1; i <= n; i++) { const s = T * i / n; while (j < S.length - 1 && S[j] < s) j++; const u = (s - S[j - 1]) / (S[j] - S[j - 1] || 1); Q.push([P[j - 1][0] + (P[j][0] - P[j - 1][0]) * u, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * u]); } if (rundt) Q[n] = Q[0];
      const F = [], hengsler = [], ender = []; for (let i = 0; i < n; i++) { F.push(G.bit(Q[i], Q[i + 1], br)); if (i) hengsler.push({ i: i - 1, j: i, p: Q[i] }); } if (rundt) hengsler.push({ i: n - 1, j: 0, p: Q[0] }); else for (const [i, p] of [[0, Q[0]], [n - 1, Q[n]]]) { const naer = [[0, 0], ...Array.from({ length: 8 }, (_, k) => [1.1 * br * Math.cos(k * Math.PI / 4), 1.1 * br * Math.sin(k * Math.PI / 4)])], t = v.w.ting.filter(t => (t.type === 'del' || t.type === 'fast') && naer.some(d => v.w._b(t, p[0] + d[0], p[1] + d[1]))).pop(); if (t) ender.push({ i, p, t }); } // like ved er godt nok
      return { F, hengsler, ender, L: T, rundt };
    },
    opp(v) { const f = this.form(v); if (f) v.app.byggBaand(f); return null; },
    tegn(v, x, T) { const m = v.snapp || v.svev; if (!v.a) { if (m) pil(v, x, T, m, m.slag); return; } const f = this.form(v); if (!f) return; visForm(v, x, T, f.F, f.F.reduce((s, q) => s + G.area(q), 0), [f.rundt ? 'Rem' : 'Bånd', lengde(f.L)]); for (const e of f.ender) ring(x, ...X(v, e.p), 7, T.na, 2); },
  },
  // Tegn omtrent, så blir buen perfekt. Går du helt rundt, blir det en ring.
  bue: {
    ned(v, p) { v.a = v.magnet(p); v.b = { ...v.a }; v.pts = [[v.a.x, v.a.y]]; v.B = null; return true; },
    flytt(v, p) {
      const l = v.pts[v.pts.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) * v.k > 3) v.pts.push([p.x, p.y]); const P = v.pts; let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (s * v.k < 14) { v.B = null; return; }
      const e = v.magnet(p); if (!p.alt && v.app.magnet && Math.abs(e.y - v.a.y) * v.k < 9) e.y = v.a.y; v.b = e; const fra = v.B?.v; v.B = L.finnBue(P, [v.a.x, v.a.y], [e.x, e.y]); if (v.B && fra !== v.B.v && [Math.PI, Math.PI / 2].includes(v.B.v)) v.app.lyd.klikk('tegn');
    },
    flate(v) { const B = v.B; if (!B) return null; let f = [0, 0]; if (!B.ring) { const s = B.side, t = a => [-s * -Math.sin(a), -s * Math.cos(a)], a1 = B.a0 + s * B.v, u = t(B.a0), w = t(a1), m = v.br * .9; f = [nedI(v, B.a, u[0], u[1], m), nedI(v, B.b, -w[0], -w[1], m)]; } return L.bueflate(B, v.br, Math.max(v.w.tol * .4, .15 / v.k), f); },
    opp(v) { const f = this.flate(v); if (v.B && !v.B.ring && v.B.v < .06) v.app.ui.si('Den ble rett. Dra i en bue, så retter den seg etter hånda di.', 3600); return f ? [f] : null; },
    tegn(v, x, T) {
      const { B, a } = v, m = v.snapp || v.svev; if (!a) { if (m) pil(v, x, T, m, m.slag); return; } if (!B) return; const f = this.flate(v), A = B.R * B.v * v.br; if (!f) return; visForm(v, x, T, [f], A, B.ring ? [`Ø ${lengde(2 * B.R)}`] : [`R ${lengde(B.R)}`, grader(B.v)]);
      const [u, w] = X(v, [B.x, B.y]); x.strokeStyle = T.dempet; x.lineWidth = 1; x.beginPath(); x.moveTo(u - 5, w); x.lineTo(u + 5, w); x.moveTo(u, w - 5); x.lineTo(u, w + 5); if (!B.ring) { x.setLineDash([3, 4]); x.moveTo(...X(v, B.a)); x.lineTo(u, w); x.lineTo(...X(v, B.b)); } x.stroke(); x.setLineDash([]);
    },
  },
  // Trykk punkt for punkt. Formen lukkes når du kommer tilbake til det første.
  form: {
    ned(v, p) { v.F ||= []; const l = v.F[v.F.length - 1]; v.a = this._pkt(v, p, l); v.b = v.a; return true; },
    _pkt(v, p, l) { const f = v.F?.[0], r = (p.beroring ? 22 : 12) / v.k; if (v.F?.length > 2 && Math.hypot(f.x - p.x, f.y - p.y) < r) return { ...f, lukk: true }; return v.magnet(p, l || null); },
    flytt(v, p) { v.a = v.b = this._pkt(v, p, v.F[v.F.length - 1]); },
    opp(v) {
      const { F, a, app } = v, l = F[F.length - 1]; if (a.lukk || (F.length > 2 && l && Math.hypot(l.x - a.x, l.y - a.y) * v.k < 5)) return this.lukk(v); if (l && Math.hypot(l.x - a.x, l.y - a.y) * v.k < 5) return null; F.push({ x: a.x, y: a.y }); app.lyd.klikk('tegn'); app.ui._valg(); return null;
    },
    lukk(v) { const F = v.F || []; v.F = null; v.app.ui._valg(); if (F.length < 3) return null; let r = F.map(p => [p.x, p.y]); const deler = G.union([r], [[r]], v.w.tol).filter(f => G.area(f) > (v.w.bredde * .004) ** 2); return deler.length ? deler : null; },
    angre(v) { if (!v.F?.length) return false; v.F.pop(); if (!v.F.length) v.F = null; v.app.ui._valg(); v.app.rordBilde(); return true; },
    tegn(v, x, T) {
      const F = v.F || [], s = v.svev, m = v.a || (s ? this._pkt(v, s, F[F.length - 1]) : null), C = v.app.matfarge(); if (!F.length) { if (m) pil({ ...v, br: 0, k: v.k, app: v.app }, x, T, m, m.slag); return; }
      const P = [...F.map(p => [p.x, p.y]), ...(m && !m.lukk ? [[m.x, m.y]] : [])], S = v.app.speiler ? v.app.speilX : null; for (const Q of S === null ? [P] : [P, P.map(p => [2 * S - p[0], p[1]])]) { x.beginPath(); Q.forEach((p, i) => (i ? x.lineTo(...X(v, p)) : x.moveTo(...X(v, p)))); x.closePath(); x.fillStyle = C.fyll; x.fill(); x.strokeStyle = C.strek; x.lineWidth = 1.5; x.beginPath(); Q.forEach((p, i) => (i ? x.lineTo(...X(v, p)) : x.moveTo(...X(v, p)))); x.stroke(); }
      F.forEach((p, i) => { const [u, w] = X(v, [p.x, p.y]); x.fillStyle = T.bak; x.strokeStyle = T.na; x.lineWidth = 1.5; x.beginPath(); i ? x.rect(u - 3.5, w - 3.5, 7, 7) : x.arc(u, w, m?.lukk ? 9 : 5.5, 0, 7); x.fill(); x.stroke(); }); const l = F[F.length - 1], A = P.length > 2 ? Math.abs(G.ringArea(P)) * (S === null ? 1 : 2) : 0; if (m) v.app.lapp(v.a ? v.p : s, m.lukk ? ['Lukk formen', vekt(v.app.vektAv(A))] : [lengde(Math.hypot(m.x - l.x, m.y - l.y)), ...(A ? [vekt(v.app.vektAv(A))] : [])], A && v.app.overVekt(A)); if (A) v.app.anslag = v.app.vektAv(A);
    },
  },
  // Dra ut en ramme, og fagverket fyller den
  fagverk: {
    ned(v, p) { v.a = v.magnet(p); v.b = { ...v.a }; return true; }, flytt(v, p) { v.b = v.magnet(p, v.a, 'boks'); },
    F(v) { const { a, b, app } = v; return Math.min(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * v.k < 12 ? null : L.fagverk(a.x, a.y, b.x, b.y, v.br, app.fagtype, app.felt); },
    opp(v) { const F = this.F(v); if (!F && Math.hypot(v.b.x - v.a.x, v.b.y - v.a.y) * v.k > 40) v.app.ui.si('Dra på skrå, så får fagverket både lengde og høyde.', 3600); return F ? [L.fagverkflate(F, v.w.tol)] : null; },
    tegn(v, x, T) { const { a, b } = v, m = v.snapp || v.svev; if (!a) { if (m) pil({ app: v.app, k: v.k, br: 0 }, x, T, m, m.slag); return; } const F = this.F(v), [p, q] = [X(v, [a.x, a.y]), X(v, [b.x, b.y])]; x.setLineDash([2, 5]); x.strokeStyle = T.dempet; x.lineWidth = 1; x.strokeRect(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])); x.setLineDash([]); if (!F) return; const l = F.staver.reduce((s, [c, d]) => s + Math.hypot(c[0] - d[0], c[1] - d[1]), 0); visForm(v, x, T, F.staver.map(s => G.stroke(s, v.br, v.w.tol)[0]), l * v.br * .97, [`${lengde(Math.abs(b.x - a.x))} × ${lengde(Math.abs(b.y - a.y))}`, `${F.n} felt`], F.staver); },
  },
  // Dra ut en ramme, og den fylles med løse deler: mur, steinbue, domino, pyramide eller en haug med kuler
  stable: {
    ned(v, p) { v.a = v.magnet(p); v.b = { ...v.a }; return true; }, flytt(v, p) { v.b = v.magnet(p, v.a, 'boks'); },
    // Det høyeste som bærer under [x0, x1], og som ikke er over y. Det må bære det meste av bredden, eller midten
    bunn(v, x0, x1, y) { let b = null; const m = (x0 + x1) / 2; for (const { ringer } of v.app.kanter()) for (const { q } of ringer) for (let i = 0; i < q.length; i++) { const c = q[i], d = q[(i + 1) % q.length]; if (c[0] <= d[0] || Math.abs(c[1] - d[1]) > Math.abs(c[0] - d[0]) * .02 || Math.min(c[0], d[0]) > x1 || Math.max(c[0], d[0]) < x0) continue; const bredt = Math.min(x1, Math.max(c[0], d[0])) - Math.max(x0, Math.min(c[0], d[0])); if (bredt < .5 * (x1 - x0) && !(Math.min(c[0], d[0]) < m - .3 * (x1 - x0) && Math.max(c[0], d[0]) > m + .3 * (x1 - x0))) continue; const h = Math.max(c[1], d[1]); if (h <= y + 9 / v.k && (b === null || h > b)) b = h; } return b; },
    F(v, a = v.a, b = v.b) {
      if (v.app.stabelslag === 'hengebru') { const B = v.w.bredde, l = Math.hypot(b.x - a.x, b.y - a.y) * v.k > 14; return hengebru(l ? [a.x, a.y] : [a.x - .3 * B, a.y], l ? [b.x, b.y] : [a.x + .3 * B, a.y], B * .03 * v.app.stabelstr); }
      const { app } = v, B = v.w.bredde, slag = app.stabelslag, dra = Math.hypot(b.x - a.x, b.y - a.y) * v.k > 14, W = dra ? Math.abs(b.x - a.x) : B * { domino: .62, steinbue: .5, kuler: .3 }[slag] || B * .36; let x0 = dra ? Math.min(a.x, b.x) : a.x - W / 2, y0 = dra ? Math.min(a.y, b.y) : a.y, H = dra ? Math.abs(b.y - a.y) : B * ({ domino: .09, steinbue: .16, kuler: .22 }[slag] || .24); const g = this.bunn(v, x0, x0 + W, y0); if (g !== null && (!dra || Math.abs(g - y0) * v.k < 18)) y0 = g; if (slag === 'domino' && dra && H < B * .05) H = B * .09;
      const s = B * .03 * app.stabelstr, r = [x0, y0, x0 + W, y0 + H, s]; return { F: stabel(slag, ...r), fast: slag === 'steinbue' ? vederlag(...r) : slag === 'kuler' ? kasse(...r) : [], r };
    },
    opp(v) { const q = this.F(v); if (!q.F.length) { v.app.ui.si('Dra ut en større ramme, eller velg mindre deler.', 3600); return null; } v.satt = v.p && { x: v.p.x, y: v.p.y }; v.app.byggStabel(q); return null; },
    tegn(v, x, T) { const m = v.a || v.snapp || v.svev; if (!m || (!v.a && v.app.modus !== 'bygger')) return; if (!v.a && v.satt) { if (Math.hypot(m.x - v.satt.x, m.y - v.satt.y) * v.k < 60) return; v.satt = null; } /* ikke legg skyggen av den neste oppå den du nettopp satte */ const q = v.a ? this.F(v) : this.F(v, m, m); if (!q.F.length) return; x.save(); if (!v.a) x.globalAlpha = .5; if (q.fast?.length) { x.beginPath(); for (const f of q.fast) vei(v, x, f); x.fillStyle = T.dempet; x.fill(); } visForm(v, x, T, q.F, q.F.reduce((s, f) => s + G.area(f), 0), [q.F.length + (q.bolter ? ' planker' : ' deler')]); if (q.bolter) { x.fillStyle = T.na; for (const l of q.bolter) { const [u, w] = X(v, [l.x, l.y]); x.beginPath(); x.arc(u, w, 2.5, 0, 7); x.fill(); } } x.restore(); },
  },
  // Ta tak i noe og dra dit den neste skal stå, eller dit ringen skal ha midten
  gjenta: {
    ned(v, p) { const t = v.w.pick(p.x, p.y); if (!t || t.laast || t.type === 'fast' || t.type === 'presse' || t.type === 'kasse' || t.type === 'hjul') { v.app.lyd.klikk('feil'); v.app.ui.si('Ta tak i noe du har laget, og dra.', 3000); return false; } v.a = { x: p.x, y: p.y }; v.b = { ...v.a }; v.T = [...v.S.sammen(t)]; const B = v.T.map(t => G.bounds(v.w.verdensflate(t))); v.B = [Math.min(...B.map(b => b[0])), Math.min(...B.map(b => b[1])), Math.max(...B.map(b => b[2])), Math.max(...B.map(b => b[3]))]; return true; },
    flytt(v, p) {
      const { a, app } = v; let x = p.x, y = p.y; if (app.magnet && !p.alt) { if (app.gjentaRing) { const m = v.magnet(p); x = m.x; y = m.y; if (Math.abs(x - (v.B[0] + v.B[2]) / 2) * v.k < 9) x = (v.B[0] + v.B[2]) / 2; } else { const l = v.w.bredde * 2e-4, s = app.rute() / 2, naer = (d, w) => { const q = Math.sign(d) * (w + l); return Math.abs(d - q) * v.k < 8 ? q : Math.abs(d) * v.k < 7 ? 0 : Math.round(d / s) * s; }; x = a.x + naer(x - a.x, v.B[2] - v.B[0]); y = a.y + naer(y - a.y, v.B[3] - v.B[1]); } } v.b = { x, y };
    },
    plasser(v) { const { a, b, app } = v, n = app.gjentaN; if (Math.hypot(b.x - a.x, b.y - a.y) * v.k < 10) return []; return Array.from({ length: n - 1 }, (_, i) => (app.gjentaRing ? { dx: 0, dy: 0, da: 2 * Math.PI * (i + 1) / n } : { dx: (b.x - a.x) * (i + 1), dy: (b.y - a.y) * (i + 1), da: 0 })); },
    opp(v) { const P = this.plasser(v); if (P.length) v.app.gjentaDette(v.T, P, [v.b.x, v.b.y]); return null; },
    tegn(v, x, T) {
      if (!v.a) { const s = v.svev, t = s && v.w.pick(s.x, s.y); if (t && !t.laast && t.type !== 'fast' && t.type !== 'presse') { x.beginPath(); vei(v, x, v.w.verdensflate(t)); x.strokeStyle = T.na; x.lineWidth = 2; x.stroke(); } return; }
      const { app, a, b } = v, P = this.plasser(v), F = v.T.map(t => v.w.verdensflate(t)), C = app.matfarge(), S = [b.x, b.y]; x.beginPath(); for (const q of P) for (const f of F) vei(v, x, G.translate(G.rotate(f, q.da, S[0], S[1]), q.dx, q.dy)); x.fillStyle = C.fyll; x.fill(); x.strokeStyle = C.strek; x.lineWidth = 1.5; x.stroke(); const [u, w] = X(v, S), [p, q] = X(v, [a.x, a.y]); x.strokeStyle = T.na; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(p, q); x.lineTo(u, w); x.stroke(); x.setLineDash([]); ring(x, u, w, app.gjentaRing ? 6 : 4, T.na, 2);
      if (P.length) app.lapp(v.p, [app.gjentaRing ? `${P.length + 1} i ring` : `${P.length + 1} på rad`, app.gjentaRing ? `R ${lengde(Math.hypot(b.x - a.x, b.y - a.y))}` : lengde(Math.hypot(b.x - a.x, b.y - a.y))]);
    },
  },
  // Dra ut fra midten. Hjulet får tenner som passer til alle andre hjul, og smetter på plass når det kommer inntil et annet
  tannhjul: {
    modul: v => v.w.bredde * .0092, ned(v, p) { v.a = v.magnet(p); v.b = { ...v.a, r: 0 }; return true; }, flytt(v, p) { v.b = { x: p.x, y: p.y, r: Math.hypot(p.x - v.a.x, p.y - v.a.y) }; },
    hjul(v, a = v.a, r = v.b?.r || 0) {
      const m = this.modul(v), z = Math.max(9, Math.min(72, Math.round(2 * Math.max(r, m * 8) / m))), o = { x: a.x, y: a.y, z, m, f: Math.PI / 2 }; let best = null; for (const t of v.w.ting) { if (!t.tann || Math.abs(t.tann.m - m) > m * .01) continue; const d = (z + t.tann.z) * m / 2, dx = a.x - t.x, dy = a.y - t.y, l = Math.hypot(dx, dy) || 1e-9, e = Math.abs(l - d); if (e < (best?.e ?? Math.max(m * 2.2, 14 / v.k))) best = { t, e, d, dx: dx / l, dy: dy / l }; }
      if (best) { const { t, d } = best; o.x = t.x + best.dx * d; o.y = t.y + best.dy * d; o.f = L.inngrep({ x: t.x, y: t.y, z: t.tann.z, f: t.tann.f + t.a }, o); o.med = t; } return o;
    },
    opp(v) { v.app.byggTannhjul(this.hjul(v)); return null; },
    tegn(v, x, T) { const m = v.a || v.snapp || v.svev; if (!m || (!v.a && v.app.modus !== 'bygger')) return; const o = this.hjul(v, m, v.a ? v.b.r : 0), f = G.translate(L.tannhjul(o.z, o.m, o.f), o.x, o.y); visForm(v, x, T, [f], G.area(f), [`${o.z} tenner`, o.med ? `${tall(o.z / o.med.tann.z, 2)} : 1` : `Ø ${lengde(o.z * o.m)}`]); if (o.med) { x.strokeStyle = T.na; x.lineWidth = 1; x.setLineDash([9, 4, 2, 4]); x.beginPath(); x.moveTo(...X(v, [o.med.x, o.med.y])); x.lineTo(...X(v, [o.x, o.y])); x.stroke(); x.setLineDash([]); } },
  },
  // En rund magnet, felt inn i en del eller løs
  magnet: {
    ned(v, p) { v.a = this._pkt(v, p); v.b = v.a; v.vri = null; return true; },
    flytt(v, p) { const d = Math.hypot(p.x - v.a.x, p.y - v.a.y) * v.k; if (d > 14) { let a = Math.atan2(p.y - v.a.y, p.x - v.a.x); const s = Math.PI / 12; if (!p.alt && v.app.magnet) a = Math.round(a / s) * s; v.vri = a; } },
    _pkt(v, p) { const q = v.magnet(p), n = v.w._i ? v._inni(p, q.slag === 'hjorne' ? { x: p.x, y: p.y } : q) : q; return { x: n.x, y: n.y }; }, // midt i delen, ikke ytterst i et hjørne
    form(v, q) { const { w, app } = v, r = w.bredde * app.magnetstr, t = w.ting.filter(t => t.type === 'del' || t.type === 'fast').reverse().find(t => w._i(t, q.x, q.y)), a = v.vri ?? app.magnetvri; return { t, r, o: { type: 'kule', mag: 1, x: q.x, y: t ? q.y : Math.max(q.y, v.underlag({ x: q.x, y: q.y }, r * .8) + r), a, str: r, kg: MG.magnetkg(r, w.t) } }; },
    opp(v) { const f = this.form(v, v.a); v.app.magnetvri = f.o.a; v.vri = null; v.app.settMagnet(f.o, f.t); return null; },
    tegn(v, x, T) {
      const s = v.a || (v.svev && this._pkt(v, v.svev)); if (!s || (!v.a && v.app.modus !== 'bygger')) return; const { o, r, t } = this.form(v, s), [u, w] = X(v, [o.x, o.y]), R = r * v.k; x.save(); x.translate(u, w); x.rotate(-o.a); x.globalAlpha = .82; for (const [f, a] of [['#d8352a', -Math.PI / 2], ['#c9d2da', Math.PI / 2]]) { x.fillStyle = f; x.beginPath(); x.arc(0, 0, R, a, a + Math.PI); x.fill(); } x.globalAlpha = 1; x.strokeStyle = T.na; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, R, 0, 7); x.moveTo(R + 4, 0); x.lineTo(R + 20, 0); x.moveTo(R + 14, -5); x.lineTo(R + 20, 0); x.lineTo(R + 14, 5); x.stroke(); x.restore();
      v.app.lapp({ sx: u + R + 8, sy: w, beroring: s.beroring }, [t ? 'Felles inn' : 'Løs magnet', vekt(o.kg)], false, true);
    },
  },
  egg: {
    ned(v, p) { v.a = v.b = p; return true; }, flytt(v, p) { v.a = v.b = p; },
    _pos(v, p) { return [p.x, Math.max(p.y, v.underlag({ x: p.x, y: p.y - .029, alt: p.alt }) + .0292)]; },
    opp(v) { v.app.settEgg(...this._pos(v, v.a)); return null; },
    tegn(v, x, T) { const p = v.a || v.svev; if (!p || (!v.a && v.app.modus !== 'bygger')) return; const [X0, Y0] = this._pos(v, p); x.beginPath(); vei(v, x, G.egg(X0, Y0)); x.fillStyle = 'rgba(246,220,192,.8)'; x.fill(); x.strokeStyle = T.na; x.lineWidth = 1.5; x.stroke(); const [u, w] = X(v, [X0 + .03, Y0]); v.app.lapp({ sx: u, sy: w, beroring: p.beroring }, ['60 g'], false, true); },
  },
  // Han stilles på det som er under
  mann: {
    ned(v, p) { v.a = v.b = p; return true; }, flytt(v, p) { v.a = v.b = p; },
    _pos(v, p) { const h = v.app.mannhoyde; const y = p.y - h * .5, u = p.alt ? -1e9 : gulv(v.w, p.x, p.y) + v.w.bredde * 2e-4; return [p.x, y < u + h * .55 ? u : y, h]; }, // nær nok bordet stiller han seg på det
    opp(v) { v.app.settMann(...this._pos(v, v.a)); return null; },
    tegn(v, x, T) { const p = v.a || v.svev; if (!p || (!v.a && v.app.modus !== 'bygger')) return; for (const f of mannomriss(...this._pos(v, p))) { x.beginPath(); vei(v, x, f); x.fillStyle = 'rgba(214,92,70,.55)'; x.fill(); x.strokeStyle = T.na; x.lineWidth = 1.25; x.stroke(); } },
  },
  // Noe å sikte på
  klokke: {
    ned(v, p) { v.a = v.b = p; return true; }, flytt(v, p) { v.a = v.b = p; }, opp(v) { v.app.settKlokke(v.a.x, v.a.y); return null; },
    tegn(v, x, T) { const p = v.a || v.svev; if (!p || (!v.a && v.app.modus !== 'bygger')) return; const s = v.app.klokkestr; x.beginPath(); vei(v, x, klokkeform(p.x, p.y - .046 * s, s)); x.fillStyle = 'rgba(190,200,206,.7)'; x.fill(); x.strokeStyle = T.na; x.lineWidth = 1.5; x.stroke(); },
  },
  // Løfter det den er knyttet til
  ballong: {
    _bal: (v, p) => v.w.ting.filter(t => t.loft && Math.hypot(t.x - p.x, t.y - p.y) < t.str * 1.05).pop(),
    ned(v, p) { const b = this._bal(v, p); v.a = b ? { x: p.x, y: p.y, bal: b } : v.magnet(p); v.b = { ...v.a }; v.drar = false; return true; },
    flytt(v, p) { v.b = { x: p.x, y: p.y }; if (Math.hypot(p.x - v.a.x, p.y - v.a.y) * v.k > 12) v.drar = true; },
    // Hvor den nye skal stå: der du slapp, eller et ledig sted over festet
    form(v, a, b, drar) {
      const { w, app } = v, r = w.bredde * app.ballongstr, L = a.bal && w.ledd.find(l => l.type === 'tau' && (l.a === a.bal || l.b === a.bal)); let fest = L ? w._ver(...(L.a === a.bal ? [L.b, L.lb] : [L.a, L.la])) : [a.x, a.y]; const T = L ? (L.a === a.bal ? L.b : L.a) : a.bal ? null : w.pick(a.x, a.y), hold = !!(L ? T || L : T && T.type !== 'presse'); if (T?.loft) return null;
      if (drar) return { r, fest, T, hold, x: b.x, y: b.y }; const D = w.ting.filter(t => t.str).map(t => [t.x, t.y, t.str]), K = w.ting.filter(t => t.flate && !t.str && t !== T).map(t => { const f = w.verdensflate(t); return [f, G.bounds(f)]; }), ledig = (x, y) => D.every(d => Math.hypot(d[0] - x, d[1] - y) > (d[2] + r) * .96) && K.every(([f, q]) => x < q[0] - r || x > q[2] + r || y < q[1] - r || y > q[3] + r || (!G.inside(f, x, y) && G.boundaryDist(f, x, y) > r)), tak = w.bredde * .16 + r; if (!hold && ledig(...fest)) return { r, fest, T, hold, x: fest[0], y: fest[1] }; // i tom luft står den der du peker
      for (let ring = 0; ring < 26; ring++) for (const s of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) { const v2 = Math.PI / 2 + s * .24 / (1 + ring * .12), l = tak + ring * r * 1.05, x = fest[0] + l * Math.cos(v2), y = fest[1] + l * Math.sin(v2); if (y > fest[1] && ledig(x, y)) return { r, fest, T, hold, x, y }; } return { r, fest, T, hold, x: fest[0], y: fest[1] + tak };
    },
    opp(v) { const f = this.form(v, v.a, v.b, v.drar); if (f) v.app.settBallong(f); return null; },
    tegn(v, x, T) {
      const s = v.a || (v.svev && (b => b ? { x: v.svev.x, y: v.svev.y, bal: b } : v.snapp || v.svev)(this._bal(v, v.svev))); if (!s || (!v.a && v.app.modus !== 'bygger')) return; const f = this.form(v, s, v.b || s, v.a && v.drar); if (!f) return; const [u, w] = X(v, [f.x, f.y]), R = f.r * v.k, p = X(v, f.fest); x.strokeStyle = T.na; x.lineWidth = 1.5; if (f.hold) { x.beginPath(); x.moveTo(...p); x.lineTo(u, w + R); x.stroke(); ring(x, ...p, 4, T.na); } x.save(); x.fillStyle = BL.FARGER[v.app.ballongnr % BL.FARGER.length]; x.globalAlpha = .5; x.beginPath(); x.arc(u, w, R, 0, 7); x.fill(); x.restore(); ring(x, u, w, R, T.na);
      const g = f.T?.dyn ? v.app.behov(f.T) : null, l = BL.loft(f.r); v.app.lapp({ sx: p[0] + 8, sy: p[1], beroring: s.beroring }, [!f.hold ? 'Flyr av gårde' : g && g.kg > 0 ? (l >= g.kg ? `Løfter ${vekt(l)}. Det er nok` : `Løfter ${vekt(l)} av ${vekt(g.kg)}`) : `Løfter ${vekt(l)}`], false, true);
    },
  },
  // En bolt som går rundt av seg selv
  motor: {
    ned(v, p) { v.a = v.b = this._pkt(v, p); return true; }, flytt(v, p) { v.a = v.b = this._pkt(v, p); },
    _pkt(v, p) { const r = (p.beroring ? 26 : 15) / v.k; let b = null, bd = r; for (const l of v.w.ledd) if (l.type === 'bolt' && !l.laast) { const d = Math.hypot(l.x - p.x, l.y - p.y); if (d < bd) { bd = d; b = l; } } return b ? { x: b.x, y: b.y, ledd: b, slag: 'hjorne' } : v._inni(p); },
    opp(v) { const { a, app } = v; if (a.ledd) app.endreLedd(a.ledd, { fart: app.motorfart }); else app.ledd({ type: 'bolt', x: a.x, y: a.y, fart: app.motorfart }); return null; },
    tegn(v, x, T) {
      const s = v.svev, q = v.a || (s ? this._pkt(v, s) : null); if (!q) return; const [u, w] = X(v, [q.x, q.y]), mot = v.app.motorfart > 0, kan = q.ledd || v.w.ting.some(t => t.type === 'del' && v.w._b(t, q.x, q.y)), f = kan ? T.na : T.dempet; ring(x, u, w, 11, f, 2); x.lineWidth = 3; x.beginPath(); x.arc(u, w, 18, -.4, 4.1); x.stroke();
      const e = mot ? -.4 : 4.1, d = mot ? -1 : 1, ex = u + 18 * Math.cos(e), ey = w + 18 * Math.sin(e), tx = -Math.sin(e) * d, ty = Math.cos(e) * d; x.fillStyle = f; x.beginPath(); x.moveTo(ex + tx * 9, ey + ty * 9); x.lineTo(ex + Math.cos(e) * 6, ey + Math.sin(e) * 6); x.lineTo(ex - Math.cos(e) * 6, ey - Math.sin(e) * 6); x.closePath(); x.fill();
      const D = q.ledd ? [] : v.w.ting.filter(t => (t.type === 'del' || t.type === 'fast') && v.w._b(t, q.x, q.y)), S = D.length === 1 && D[0].dyn ? v.app.skilles(D[0], q) : null; if (S) { x.lineWidth = 1.4; for (const f of [...S.b, ...S.a]) { x.beginPath(); for (const r of f) { r.forEach((p, i) => (i ? x.lineTo(...X(v, p)) : x.moveTo(...X(v, p)))); x.closePath(); } x.stroke(); } } v.app.lapp({ sx: u + 10, sy: w, beroring: q.beroring }, [!kan ? 'Motoren må sitte i en del' : q.ledd ? (q.ledd.fart ? 'Trykk for å bytte fart' : 'Bolten blir motor') : S?.nav ? 'Løsner hjulet, og driver det rundt' : S || D.length > 1 ? 'Den minste går rundt' : 'Går rundt på veggen bak'], !kan, true);
    },
  },
  // Trykker når den klemmes og drar når den strekkes
  fjaer: {
    ned(v, p) { v.a = v.magnet(p); v.b = { ...v.a }; return true; }, flytt(v, p) { v.b = v.magnet(p, v.a); },
    opp(v) { const { a, b, app } = v; if (Math.hypot(b.x - a.x, b.y - a.y) * v.k > 14) { const S = app.speiler ? app.speilX : null, k = app.fjaerk(), lengde = Math.hypot(b.x - a.x, b.y - a.y) * app.spenn; app.ledd({ type: 'tau', a: [a.x, a.y], b: [b.x, b.y], k, lengde }, S !== null && Math.abs(a.x - S) + Math.abs(b.x - S) > 1e-6 ? { type: 'tau', a: [2 * S - a.x, a.y], b: [2 * S - b.x, b.y], k, lengde } : null); } return null; },
    tegn(v, x, T) { const { a, b } = v, m = v.snapp || v.svev; if (!a) { if (m) pil({ app: v.app, k: v.k, br: 0 }, x, T, m, m.slag); return; } const p = X(v, [a.x, a.y]), q = X(v, [b.x, b.y]), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l, R = Math.min(9, l * .16), n = Math.max(3, Math.min(16, Math.round(l / 13))); x.strokeStyle = T.na; x.lineWidth = 2; x.beginPath(); x.moveTo(...p); for (let i = 0; i <= n * 8; i++) { const t = i / n / 8, y = R * Math.sin(t * n * 6.283), s = l * (.1 + .8 * t); x.lineTo(p[0] + ux * s - uy * y, p[1] + uy * s + ux * y); } x.lineTo(...q); x.stroke(); const D = Math.hypot(b.x - a.x, b.y - a.y), k = v.app.fjaerk(), e = D * (1 - v.app.spenn), F = k * Math.abs(e); v.app.lapp(v.p, [lengde(D), ...(e ? [`${e > 0 ? 'trekker' : 'dytter'} ${kraft(F)}`, `${tall(.5 * k * e * e)}\u00a0J`] : [stivhet(k)]), ...v.arm(a.y > b.y ? a : b)]); },
  },
  // Tegner veien et punkt går
  penn: {
    _finn(v, p) { const r = (p.beroring ? 22 : 11) / v.k; return v.w.penner.find(q => { const s = v.w._ver(q.t, q.l); return Math.hypot(s[0] - p.x, s[1] - p.y) < r; }); },
    ned(v, p) { v.a = p; v.b = p; return true; }, flytt(v, p) { v.b = p; }, opp(v, p) { v.app.settPenn(p, this._finn(v, p)); return null; },
    tegn(v, x, T) { const p = v.a ? v.p : v.svev; if (!p) return; const g = this._finn(v, p), t = v.w.pick(p.x, p.y), kan = g || (t?.dyn && t.type !== 'presse'); ring(x, p.sx, p.sy, 6, kan ? T.na : T.dempet, 2); v.app.lapp(p, [g ? 'Ta bort pennen' : kan ? 'Penn' : 'Sett den på noe som rører seg'], false, !v.a); },
  },
  // Ord som blir til stoff
  skriv: {
    ned(v, p) { v.a = v.magnet(p); v.b = { ...v.a }; return true; }, flytt(v, p) { v.b = v.magnet(p, v.a, 'boks'); },
    ord(v) { const { app } = v; if (!FONT) { hentFont().then(() => app.rordBilde()); return null; } const n = app.ord + '|' + app.ordHelt; if (this.n !== n) { this.n = n; try { this.f = L.skrift(app.ord, 1, FONT, { sammen: app.ordHelt }); } catch { this.f = []; } this.b = this.f.length ? this.f.map(G.bounds).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]) : null; } return this.b && this; },
    flater(v, a = v.a, b = v.b) { const O = this.ord(v); if (!O) return null; const W = Math.abs(b.x - a.x), H = Math.abs(b.y - a.y), dra = Math.hypot(W, H) * v.k > 14, B = O.b[2] - O.b[0]; let s = dra ? Math.max(W / B, H / (O.b[3] - O.b[1])) : .55 * v.w.bredde / B; if (!dra) s = Math.min(s, .22 * v.w.bredde); const x = dra ? (b.x >= a.x ? a.x : a.x - B * s) : a.x - B * s / 2, y = dra ? Math.min(a.y, b.y) : a.y; return O.f.map(f => G.translate(G.scale(f, s), x - O.b[0] * s, y - O.b[1] * s)); },
    opp(v) { const f = this.flater(v); if (!f) v.app.ui.si(v.app.ord.trim() ? 'De tegnene finnes ikke i skriften. Prøv bokstaver og tall.' : 'Skriv noe i feltet først.'); return f; },
    tegn(v, x, T) { const m = v.a || v.snapp || v.svev; if (!m || (!v.a && v.app.modus !== 'bygger')) return; const f = this.flater(v, m, v.a ? v.b : m); if (!f) return; if (v.a) { const b = f.map(G.bounds); visForm(v, x, T, f, f.reduce((s, q) => s + G.area(q), 0), [lengde(Math.max(...b.map(q => q[2])) - Math.min(...b.map(q => q[0])))]); return; } x.beginPath(); for (const q of f) vei(v, x, q); x.fillStyle = v.app.matfarge().fyll; x.globalAlpha = .6; x.fill('evenodd'); x.globalAlpha = 1; x.strokeStyle = v.app.matfarge().strek; x.lineWidth = 1; x.stroke(); },
  },
  // Et hjørne blir rundt. Innvendige hjørner er der ting ryker, så dette er det billigste som finnes av styrke.
  rund: {
    _finn(v, p) { const r = (p.beroring ? 34 : 20) / v.k; let best = null, bd = r; for (const t of v.w.ting) { if ((t.type !== 'del' && t.type !== 'fast') || t.laast) continue; const f = this._flate(v, t), b = f.b; if (p.x < b[0] - r || p.x > b[2] + r || p.y < b[1] - r || p.y > b[3] + r) continue; const inni = v.w._i(t, p.x, p.y) ? .27 * Math.min(b[2] - b[0], b[3] - b[1]) : Infinity; /* midt på en liten del betyr alle, også med en bred finger */ for (const h of f.H) { const e = Math.hypot(h.x - p.x, h.y - p.y), d = e * (h.v < 0 ? .75 : 1); if (e < inni && d < bd) { bd = d; best = { t, f: f.f, h }; } } } return best; },
    _flate(v, t) { const n = `${t.x}|${t.y}|${t.a}`, m = (this.m ||= new WeakMap()); let q = m.get(t); if (!q || q.n !== n || q.fl !== t.flate) { const f = v.w.verdensflate(t); m.set(t, q = { n, fl: t.flate, f, b: G.bounds(f), H: L.hjorner(f) }); } return q; },
    ned(v, p) { v.a = p; v.H = this._finn(v, p); v.R = null; if (!v.H) { const t = v.w.pick(p.x, p.y); v.H = t && !t.laast && (t.type === 'del' || t.type === 'fast') ? { t, f: this._flate(v, t).f, alle: true } : null; } if (!v.H) { v.a = null; return false; } return true; },
    flytt(v, p) { const d = Math.hypot(p.sx - v.a.sx, p.sy - v.a.sy); if (d > 7 && !v.H.alle) { v.R = Math.hypot(p.x - v.H.h.x, p.y - v.H.h.y); const s = v.app.rute() / 2; if (v.app.magnet && !p.alt) v.R = Math.max(s, Math.round(v.R / s) * s); } },
    _ny(v, H = v.H, R = v.R || v.br) { return H.alle ? L.rundAlle(H.f, R, v.w.tol * .4) : L.rundInntil(H.f, H.h, R, v.w.tol * .4); },
    opp(v) { const o = this._ny(v); if (!o || (v.H.alle && !o.n)) { v.app.lyd.klikk('feil'); v.app.ui.si(v.H.alle ? 'Ingen skarpe hjørner her.' : 'Det er ikke plass til å runde dette hjørnet.'); return null; } v.app.byttForm(v.H.t, [o.flate]); return null; },
    tegn(v, x, T) {
      const s = v.a ? null : v.svev, p = v.a ? v.p : s; if (!p) return; const near = v.a ? v.H : this._finn(v, p) || (t => (t && !t.laast && (t.type === 'del' || t.type === 'fast') ? { t, f: this._flate(v, t).f, alle: true } : null))(v.w.pick(p.x, p.y)); if (!near) return;
      for (const h of this._flate(v, near.t).H) { const [u, w] = X(v, [h.x, h.y]); ring(x, u, w, 4, h.v < 0 ? T.brudd : T.dempet, 1.5); } if (near.alle) { v.app.lapp(p, [`Alle hjørnene, R ${lengde(v.br)}`], false, true); return; }
      const o = this._ny(v, near); if (!o) { v.app.lapp(p, ['Ikke plass'], true); return; } x.beginPath(); o.bue.forEach((q, i) => (i ? x.lineTo(...X(v, q)) : x.moveTo(...X(v, q)))); x.strokeStyle = T.bak; x.lineWidth = 5; x.stroke(); x.strokeStyle = T.na; x.lineWidth = 2.5; x.stroke(); v.app.lapp(p, [`R ${lengde(o.R)}`, near.h.v < 0 ? 'innvendig' : 'utvendig'], false, !v.a);
    },
  },
  // Hull i et mønster, som inni et 3D-print eller et bein. Randen blir hel, og boltene får beholde stoffet rundt seg.
  monster: {
    _under(v, p) { const t = v.w.pick(p.x, p.y, 'del') || v.w.ting.find(t => t.type === 'del' && !t.laast && v.app.helForm(t) && G.inRing(t.flate[0], ...v.w._lok(t, [p.x, p.y]))); return t && !t.laast ? t : null; },
    ned(v, p) { const t = this._under(v, p); if (!t) return false; v.a = p; v.b = p; v.M = t; return true; }, flytt(v, p) { v.b = p; },
    hull(v, t) {
      const { app, w } = v, hel = app.helForm(t) || w.verdensflate(t), n = [t.id, t.x, t.y, t.a, t.areal, app.monster, app.stoff, v.br, app.utgave].join('|'); if (this.n === n) return this.H; this.n = n; const spar = w.ledd.filter(l => l.a === t || l.b === t).map(l => { const p = l.type === 'tau' ? w._ver(t, l.a === t ? l.la : l.lb) : [l.x, l.y]; return { x: p[0], y: p[1], r: w.boltR * 2.1 }; }); for (const l of t._ml || []) { const p = w._ver(t, [l.x, l.y]); spar.push({ x: p[0], y: p[1], r: Math.max(l.w, v.br * .3) }); }
      let last = null; if (app.monster === 'bein') { last = lastkart(t, w); if (!last) return (this.H = { hel, H: [], uten: true }); } const A = G.area(hel), lag = s => L.monster(hel, { type: app.monster, rute: v.br, stoff: s, last, spar, tol: Math.max(w.tol * .4, v.br * .008) }), andel = H => 1 - H.reduce((s, h) => s + G.area(h), 0) / A; let s = app.stoff, H = lag(s); if (!H.length) return (this.H = { hel, H, trangt: true }); if (H.length > 190) return (this.H = { hel, H: [], mange: H.length }); // skallet rundt teller også med, så veggene blir litt tynnere til summen stemmer
      for (let i = 0; i < 3; i++) { const d = andel(H) - app.stoff; if (Math.abs(d) < .012) break; const ny = Math.max(.08, Math.min(.9, s - d * 1.05)); if (Math.abs(ny - s) < .004) break; s = ny; const h = lag(s); if (!h.length) break; H = h; } return (this.H = { hel, H, andel: andel(H) });
    },
    opp(v) { const t = v.M, { app } = v; if (!app.w.ting.includes(t)) return null; const q = this.hull(v, t); if (q.uten || !q.H.length) { app.lyd.klikk('feil'); app.ui.si(q.mange ? `Det blir ${q.mange} hull, og det er for mange å regne på. Gjør rutene større.` : q.uten ? 'Slipp den med last på først. Da vet mønsteret hvor det trengs mest.' : 'Rutene er for store for denne delen. Gjør dem mindre.', 4500); return null; } app.leggMonster(t, q.hel, q.H); return null; },
    tegn(v, x, T) { const p = v.a ? v.b : v.svev; if (!p) return; const t = v.a ? v.M : this._under(v, p); if (!t || !v.w.ting.includes(t)) return; const q = this.hull(v, t); x.beginPath(); vei(v, x, q.hel); x.strokeStyle = T.na; x.lineWidth = 1.5; x.stroke(); if (q.H.length) { x.beginPath(); for (const h of q.H) vei(v, x, h); x.fillStyle = T.bruddsvak; x.fill(); x.lineWidth = 1; x.strokeStyle = T.brudd; x.stroke(); } v.app.lapp(p, q.uten ? ['Slipp den med last først'] : q.trangt ? ['For store ruter'] : q.mange ? [`${q.mange} hull. Gjør rutene større`] : [`${prosent(q.andel)} igjen`, vekt(G.area(q.hel) * q.andel * t.t * t.mat.rho)], !!(q.uten || q.trangt || q.mange), !v.a); },
  },
};
// Hvor hardt stoffet jobbet sist, som et tall fra 0 til 1 i hvert punkt. null når den aldri har båret noe.
export function lastkart(t, w) {
  const f = t.fem, s = t._s; if (!f || !s) return null; const n = f.n, V = new Float32Array(n); let m = 0; for (let i = 0; i < n; i++) { const a = s[3 * i], b = s[3 * i + 1], c = s[3 * i + 2]; V[i] = Math.sqrt(a * a - a * b + b * b + 3 * c * c); m = Math.max(m, V[i]); } if (!(m > 1e3)) return null;
  const topp = Float32Array.from(V).sort()[Math.floor(n * .9)] || m; return (x, y) => { const [a, b] = w._lok(t, [x, y]), e = f.sample(V, 1, a, b); if (!e) return .5; return Math.sqrt(Math.min(1, Math.max(0, e[0]) / topp)); };
}
