// Verktøyene: hva som skjer mellom du setter ned og løfter fingeren, og forhåndsvisningen underveis.
// Hvert verktøy har ned, flytt, opp, avbryt og tegn. Punktene som kommer inn, er {x, y} i meter, {sx, sy} i piksler, alt, shift og beroring.
import * as G from './geom.js';
import { lengde, vekt, grader, tall } from './tall.js';
import { NYE } from './formverk.js';
import { speil } from './lag.js';

export const GRUPPER = [
  { id: 'hand', navn: 'Hånd', v: ['hand'] }, { id: 'tegn', navn: 'Tegn', v: ['strek', 'frihand', 'bue', 'boks', 'sirkel', 'form', 'fagverk', 'baand', 'stable', 'gjenta', 'tannhjul', 'skriv'] }, { id: 'kutt', navn: 'Kutt', v: ['visk', 'snitt', 'hull', 'rund', 'monster'] },
  { id: 'fest', navn: 'Fest', v: ['bolt', 'motor', 'feste', 'tau', 'fjaer', 'magnet'] }, { id: 'last', navn: 'Last', v: ['lodd', 'kule', 'ballong', 'egg', 'mann', 'klokke', 'presse', 'bil'] }, { id: 'maal', navn: 'Mål', v: ['foler', 'maalsnitt', 'diagram', 'penn', 'bank'] },
];
export const NAVN = { hand: 'Hånd', strek: 'Strek', frihand: 'Frihånd', boks: 'Boks', sirkel: 'Sirkel', visk: 'Sag', snitt: 'Rett snitt', hull: 'Hull', bolt: 'Bolt', feste: 'Stiv bolt', tau: 'Tau', lodd: 'Lodd', kule: 'Kule', presse: 'Presse', bil: 'Lastebil', foler: 'Føler', maalsnitt: 'Snittkrefter', diagram: 'Diagram', bank: 'Bank på', bue: 'Bue', form: 'Fri form', fagverk: 'Fagverk', stable: 'Stable', gjenta: 'Gjenta', skriv: 'Skrift', tannhjul: 'Tannhjul', motor: 'Motor', fjaer: 'Fjær', penn: 'Spor', rund: 'Rund hjørnet', monster: 'Hullmønster', magnet: 'Magnet', ballong: 'Ballong', egg: 'Egg', mann: 'Sprellemann', klokke: 'Klokke', baand: 'Bånd' };
export const HJELP = {
  hand: 'Dra for å flytte. Når tiden går, drar du med kraft.', strek: 'Dra fra ende til ende.', frihand: 'Tegn formen fritt.', boks: 'Dra fra hjørne til hjørne.', sirkel: 'Dra ut fra midten.',
  bue: 'Tegn en bue omtrent, så blir den perfekt. Helt rundt gir en ring.', form: 'Trykk punkt for punkt, og lukk ved det første.', fagverk: 'Dra ut en ramme, så fylles den med staver, som i en jernbanebru.', stable: 'Dra ut en ramme, så fylles den med mange løse deler. Et trykk er også nok.', gjenta: 'Ta tak i noe og dra dit den neste skal stå.', skriv: 'Dra ut ordet der det skal stå.', tannhjul: 'Dra ut fra midten. Sett det neste inntil, så griper de i hverandre.', motor: 'Trykk der et hjul ligger oppå noe, så går det rundt av seg selv.', fjaer: 'Dra fra det ene festet til det andre.', penn: 'Trykk på noe som skal bevege seg, så tegner det veien det går.',
  magnet: 'Trykk på en del, så settes magneten inn i den. Dra for å velge hvor nordsida (rød) peker.', ballong: 'Trykk på noe, så knytes ballongen fast der. Trykk på en ballong for å få én til.',
  baand: 'Tegn et bånd som kan bøye seg. Tegn helt rundt to hjul for å lage en rem.',
  klokke: 'Henger der du trykker, og ringer når noe treffer den. Fin å sikte på.',
  mann: 'En trefigur med ledd. Han sier hvor hardt han ble stoppet, i g. 1 g er å stå stille.',
  egg: 'Et rått egg. Det tåler å falle noen centimeter, ikke mer.',
  rund: 'Trykk på et hjørne, eller dra for å velge radius. Trykk midt på delen for å runde alle.', monster: 'Trykk på en del, så får den mange hull i et mønster. Lettere, og nesten like sterk.',
  visk: 'Dra over det du vil ha bort. Trykk på et lodd eller en bolt for å fjerne det.', snitt: 'Dra en strek, så deles tingen der.', hull: 'Trykk der hullet skal være, eller dra for størrelsen.',
  bolt: 'Trykk der to deler ligger oppå hverandre. Med én bolt kan de svinge, med to står de fast. Treffer du bare én del, festes den til veggen bak.', feste: 'Som en bolt, men delene kan ikke svinge.', tau: 'Dra fra det ene festet til det andre.',
  lodd: 'Trykk der loddet skal stå.', kule: 'Trykk der kula skal ligge.', presse: 'Trykk der pressa skal treffe, og dra for retning.', bil: 'Trykk der bilen skal starte.', foler: 'Hold over et punkt. Trykk for å sette den fast.', maalsnitt: 'Dra tvers over noe for å se kreftene i snittet.', diagram: 'Trykk på noe avlangt, så ser du skjærkraften V og momentet M langs hele.', bank: 'Trykk på noe du har tegnet, så hører du tonen det har.',
};
const TEGNER = new Set(['strek', 'frihand', 'boks', 'sirkel']), KUTTER = new Set(['visk', 'snitt', 'hull']);
const MAALES = new Set(['strek', 'boks', 'sirkel', 'fagverk']);
export const gruppeFor = v => GRUPPER.find(g => g.v.includes(v)), harBredde = v => BREDDER.has(v), BREDDER = new Set(['strek', 'baand', 'frihand', 'visk', 'hull', 'bue', 'fagverk', 'rund', 'monster']);
// Det speilet gjelder for
export const speiles = v => TEGNER.has(v) || v === 'bue' || v === 'form' || v === 'fagverk' || KUTTER.has(v) || v === 'bolt' || v === 'feste' || v === 'tau' || v === 'fjaer';

export class Verktoy {
  constructor(app) { this.app = app; this.a = null; this.p = null; this.pts = null; this.sveiv = null; this.merke = []; this.ender = []; }
  get S() { return this.app.S; } get w() { return this.app.S.w; } get k() { return this.app.view.k; } get v() { return this.app.verktoy; }
  get br() { return this.app.bredde(this.v); }
  mat() { return this.app.mat; }

  // ---------- magneten ----------
  // Hjørner og kanter først, så runde vinkler, så ruter. Alt sammen svakt, og Alt slår det av.
  magnet(p, fra = null, bare) { const q = this._magnet(p, fra, bare), S = this.app.speilX; if (this.app.speiler && speiles(this.v) && fra && q.slag === 'vinkel' && Math.abs(q.x - S) * this.k < 12 && Math.abs(q.x - fra.x) > 1e-9) { const t = (S - fra.x) / (q.x - fra.x); if (t > .5) { q.y = fra.y + (q.y - fra.y) * t; q.x = S; } } if (this.app.speiler && speiles(this.v) && Math.abs(q.x - this.app.speilX) * this.k < .5) { q.x = this.app.speilX; q.knute = true; } return q; } // på midten møter streken speilbildet sitt
  _magnet(p, fra, bare) {
    const { k, w } = this, r = (p.beroring ? 13 : 8) / k; let x = p.x, y = p.y; if (p.alt || !this.app.magnet) return { x, y }; const akse = this.app.speiler && speiles(this.v) && Math.abs(x - this.app.speilX) < r ? this.app.speilX : null; if (akse !== null) { x = akse; p = { ...p, x }; }
    const e = this._ende(x, y, r * (fra ? 1.7 : 1.25)); if (e && !(fra && Math.hypot(e.x - fra.x, e.y - fra.y) * k < 6)) return { ...e, slag: 'hjorne', knute: true };
    let best = null, bd = r, kant = null, kd = Infinity;
    for (const { b, ringer, t: ting } of this.app.kanter()) { if (ting?.tann || (ting?.type === 'kule' && harBredde(this.v)) || (ting?.type === 'lodd' && w.hav && harBredde(this.v))) continue; /* tenner og hull i et tannhjul er ikke noe å sikte på, og ei kule eller noe som skal om bord, skal ikke dra streken til seg */
      const re = ting?.type === 'del' ? r * .75 : r * 1.6; /* det som står fast, og loddet, drar litt hardere enn det du har tegnet selv */ if (x < b[0] - re || x > b[2] + re || y < b[1] - re || y > b[3] + re) continue;
      for (const { q, hjorner } of ringer) { for (const h of hjorner) { const d = Math.hypot(h[0] - x, h[1] - y); if (d < bd) { bd = d; best = h; } } if (!best) for (let i = 0; i < q.length; i++) { const a = q[i], c = q[(i + 1) % q.length], dx = c[0] - a[0], dy = c[1] - a[1], l = dx * dx + dy * dy; if (!l) continue; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)), e = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(e[0] - x, e[1] - y); if (d < re && d < kd) { kd = d; kant = e; } } }
    }
    const rb = Math.max(5 / k, w.boltR * 1.2); /* bolten drar bare når du er ved den, også med en bred finger */ for (const l of w.ledd) if (l.type !== 'tau') { const d = Math.hypot(l.x - x, l.y - y); if (d < bd && d < rb) { bd = d; best = [l.x, l.y]; } }
    if (best && !(fra && Math.hypot(best[0] - fra.x, best[1] - fra.y) * k < 6)) return { x: best[0], y: best[1], slag: 'hjorne' };
    if ((this.v === 'tau' || this.v === 'fjaer') && !kant && w.pick(x, y, 'del')?.tann) return { x, y, slag: 'fritt' }; // på et hjul er det armen fra akselen som teller, ikke rutenettet
    const s = this.app.rute(), paa = (v, m) => { const n = Math.round(v / s) * s; return Math.abs(n - v) < m ? n : v; };
    if (fra) {
      let L = Math.hypot(x - fra.x, y - fra.y); if (L * k < 4) return { x, y }; const v = Math.atan2(y - fra.y, x - fra.x), V = [0, 15, 30, 45, 60, 75, 90]; let bv = null, bvd = Math.min((p.beroring ? 4 : 3) / 57.3, (p.beroring ? 12 : 7) / (L * k)); /* på en lang strek er tre grader langt. Enden skal ikke havne et annet sted enn der du slapp */
      for (let q = -2; q < 2; q++) for (const g of V) { const m = q * Math.PI / 2 + g / 57.29578, d = Math.abs(Math.atan2(Math.sin(m - v), Math.cos(m - v))); if (d < bvd) { bvd = d; bv = m; } }
      if (bare === 'boks') { x = paa(x, 5 / k); y = paa(y, 5 / k); return { x, y }; }
      if (bv !== null) { const til = kant && this._treffLangs(fra, bv, L, r * 1.6); if (til) return { x: fra.x + til * Math.cos(bv), y: fra.y + til * Math.sin(bv), slag: 'vinkel', vinkel: bv }; L = paa(L, 5 / k); return { x: fra.x + L * Math.cos(bv), y: fra.y + L * Math.sin(bv), slag: 'vinkel', vinkel: bv }; }
    }
    if (kant) return { x: kant[0], y: kant[1], slag: 'kant' };
    return { x: akse ?? paa(x, 4 / k), y: paa(y, 4 / k), slag: 'rute' };
  }
  // Endene på strekene du har tegnet. Neste strek kan fortsette akkurat der, og da blir skjøten rund og hel
  _ende(x, y, r) {
    let best = null, bd = r; for (const e of this.ender) { const d = Math.hypot(e.x - x, e.y - y); if (d >= bd) continue; if (!this.w.ting.some(t => { if (t.type !== 'del') return false; const f = this.w.verdensflate(t); return G.inside(f, e.x, e.y) || G.boundaryDist(f, e.x, e.y) < this.w.bredde * 2e-3; })) continue; bd = d; best = e; } return best;
  }
  // En rett strek som nesten når fram til en flate, går helt fram
  _treffLangs(a, v, L, tol) {
    const ux = Math.cos(v), uy = Math.sin(v); let best = null, bd = tol; for (const { ringer } of this.app.kanter()) for (const { q } of ringer) for (let i = 0; i < q.length; i++) { const p = q[i], c = q[(i + 1) % q.length], dx = c[0] - p[0], dy = c[1] - p[1], n = ux * dy - uy * dx; if (Math.abs(n) < 1e-12) continue; const s = ((p[0] - a.x) * dy - (p[1] - a.y) * dx) / n, t = ((p[0] - a.x) * uy - (p[1] - a.y) * ux) / n; if (t < 0 || t > 1 || s < tol) continue; const d = Math.abs(s - L); if (d < bd) { bd = d; best = s; } } return best;
  }
  // En frihåndsstrek som slutter like over gulvet eller loddet, går helt fram, i begge ender. Ellers står den på en rund tupp med luft under
  _naaFram(p) {
    const P = this.pts, tol = this.br * .6 + 12 / this.k; if (!P || P.length < 3) return; if (Math.hypot(p.x - P[P.length - 1][0], p.y - P[P.length - 1][1]) * this.k > 1) P.push([p.x, p.y]);
    for (const slutt of [true, false]) { const e = slutt ? P[P.length - 1] : P[0]; let i = null; for (let j = 0, l = 0; j < P.length - 1; j++) { const a = slutt ? P[P.length - 1 - j] : P[j], b = slutt ? P[P.length - 2 - j] : P[j + 1]; l += Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > tol * 1.4) { i = b; break; } } if (!i) return; const L = Math.hypot(e[0] - i[0], e[1] - i[1]); if (L < tol * 1.05) continue; const v = Math.atan2(e[1] - i[1], e[0] - i[0]), s = this._treffLangs({ x: i[0], y: i[1] }, v, L, tol); if (s !== null && s > L) { const q = [i[0] + s * Math.cos(v), i[1] + s * Math.sin(v)]; slutt ? P.push(q) : P.unshift(q); } } const z = P[P.length - 1]; this.p = { ...this.p, x: z[0], y: z[1] };
  }
  // En vannrett bjelke legger seg helt inntil det den skal hvile på
  hvil(a, b, h, p) {
    if (p.alt || !this.app.magnet || Math.abs(a.y - b.y) * this.k > 1.2) return 0; const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x); let best = 0, bd = 14 / this.k;
    for (const { ringer } of this.app.kanter()) for (const { q } of ringer) for (let i = 0; i < q.length; i++) { const c = q[i], d = q[(i + 1) % q.length]; if (Math.abs(c[1] - d[1]) > Math.abs(c[0] - d[0]) * 1e-3 || Math.min(c[0], d[0]) > x1 || Math.max(c[0], d[0]) < x0) continue; for (const s of [-1, 1]) if ((c[0] > d[0]) === (s < 0)) { const e = c[1] - (a.y + s * h / 2); if (Math.abs(e) < bd) { bd = Math.abs(e); best = e; } } }
    return best;
  }
  // Nærmeste flate rett under punktet, så lodd og biler står på noe
  underlag(p, halv = 0) {
    const { w, k } = this, st = 1.5 / k, inni = (x, y) => w.ting.some(t => t.type !== 'presse' && w._i(t, x, y)); if (p.alt) return p.y; let y = p.y;
    if (inni(p.x, y)) { for (let i = 0; i < 40; i++) if (!inni(p.x, y + i * st)) { let a = y + (i - 1) * st, b = y + i * st; for (let j = 0; j < 12; j++) { const m = (a + b) / 2; inni(p.x, m) ? (a = m) : (b = m); } return b; } return y; }
    for (let i = 1; i < 34; i++) for (const x of halv ? [p.x, p.x - halv, p.x + halv] : [p.x]) if (inni(x, y - i * st)) { let a = y - i * st, b = y - (i - 1) * st; for (let j = 0; j < 12; j++) { const m = (a + b) / 2; inni(x, m) ? (a = m) : (b = m); } return b; } return y;
  }
  loddstr(kg) { const { w } = this; return w.bredde * Math.min(.075, Math.max(.022, .03 * Math.cbrt(kg / (w.refKg || w._refKg())))); }

  // ---------- tall mens du drar ----------
  // Skriv «25» mens du drar en strek, så blir den 25 av den enheten som står der. «40x5» for en boks. Ta med mm, cm eller m om du vil.
  tast(k) {
    if (!this.a || !MAALES.has(this.v)) return false; const n = this.skrevet || ''; if (k === 'Backspace') { if (!n) return false; this.skrevet = n.slice(0, -1); } else if (k === 'Enter') { if (!n) return false; this.tastet(); return true; } else if (/^[\d.,x× mc]$/i.test(k)) { if (!n && /[ .,xmc]/i.test(k)) return false; this.skrevet = (n + k).replace('.', ',').replace(/x/i, '×').slice(0, 14); } else return false;
    this._maalSett(); this.app.rordBilde(); return true;
  }
  _enhet(m) { return m < .0995 ? 'mm' : m < .9995 ? 'cm' : 'm'; }
  _maalSett() {
    const { a, b, v } = this, D = (this.skrevet || '').split('×').map(d => { const q = d.trim().replace(',', '.').match(/^([\d.]+)\s*(mm|cm|m)?/i); if (!q) return null; const e = (q[2] || this._enhet(v === 'boks' || v === 'fagverk' ? Math.abs(b.x - a.x) : v === 'sirkel' ? 2 * (b.r || 0) : Math.hypot(b.x - a.x, b.y - a.y))).toLowerCase(); return parseFloat(q[1]) * { mm: 1e-3, cm: 1e-2, m: 1 }[(this._e ||= e)]; }); if (!D[0]) return;
    if (v === 'boks' || v === 'fagverk') { const sx = Math.sign(b.x - a.x) || 1, sy = Math.sign(b.y - a.y) || 1; this.b = { ...b, x: a.x + sx * D[0], y: D[1] ? a.y + sy * D[1] : b.y }; } else if (v === 'sirkel') this.b = { x: a.x + D[0] / 2, y: a.y, r: D[0] / 2 }; else { const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; this.b = { ...b, x: a.x + (b.x - a.x) / d * D[0], y: a.y + (b.y - a.y) / d * D[0] }; }
  }
  tastet() { const p = this.p; this.opp(p); this.app.ui._valg(); this.app.rordBilde(); }

  // ---------- pekeren ----------
  sveve(p) { this.svev = p; if (!this.a) this.snapp = this.v === 'hand' || this.v === 'visk' || this.v === 'foler' || this.v === 'diagram' || this.v === 'bank' || this.v === 'penn' ? p : this.magnet(p); }
  borte() { this.svev = null; this.snapp = null; }
  ned(p) {
    const { app, v } = this; this.p = p; this.feil = null; this.svev = p.beroring ? null : p; this.bekreft = false;
    if (v === 'hand') return this._handNed(p); if (v === 'diagram') { app.settDiagram(p.x, p.y); return false; } if (v === 'bank') { app.bankPaa(p.x, p.y); return false; } if (v === 'foler') { this.a = p; app.foler = { x: p.x, y: p.y, beroring: p.beroring }; return true; }
    if (NYE[v]) return NYE[v].ned(this, p);
    if (v === 'visk') { app.S.husk(); this.idFor = new Set(app.S.w.ting.map(t => t.id)); this.n = 0; this.a = p; this.pts = [[p.x, p.y]]; this.ferdig = 0; this.sist = 0; return true; }
    this.a = this.v === 'frihand' ? { x: p.x, y: p.y } : v === 'bolt' || v === 'feste' ? this._inni(p) : this.magnet(p); this.b = { ...this.a }; if (v === 'frihand') { this.pts = [[p.x, p.y]]; this.glatt = [p.x, p.y]; } this.snapp = this.a; return true;
  }
  flytt(p) { this._flytt(p); if (this.skrevet && this.a) this._maalSett(); }
  _flytt(p) {
    const { app, v } = this; this.p = p; this.svev = p.beroring ? null : p; if (!this.a) return; if (NYE[v]) return NYE[v].flytt(this, p); if (v === 'hand') return this._handFlytt(p); if (v === 'foler') { app.foler = { x: p.x, y: p.y, beroring: p.beroring }; return; }
    if (v === 'visk') { const l = this.pts[this.pts.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) * this.k > 2.5) { this.pts.push([p.x, p.y]); this._sag(); } return; }
    if (v === 'frihand') { const g = this.glatt; g[0] += (p.x - g[0]) * .55; g[1] += (p.y - g[1]) * .55; const l = this.pts[this.pts.length - 1]; if (Math.hypot(g[0] - l[0], g[1] - l[1]) * this.k > 3) { this.pts.push([g[0], g[1]]); app.lyd.klikk('tegn'); } return; }
    if (v === 'bolt' || v === 'feste' || v === 'lodd' || v === 'kule' || v === 'bil') { this.a = this.b = v === 'bolt' || v === 'feste' ? this._inni(p) : this.magnet(p); return; }
    const foer = this.b?.slag === 'vinkel' && this.b.vinkel; this.b = v === 'sirkel' || v === 'hull' ? this._radius(p) : this.magnet(p, this.a, v === 'boks' ? 'boks' : ''); if (v === 'boks' && p.shift) { const d = Math.max(Math.abs(this.b.x - this.a.x), Math.abs(this.b.y - this.a.y)); this.b = { x: this.a.x + d * Math.sign(this.b.x - this.a.x || 1), y: this.a.y + d * Math.sign(this.b.y - this.a.y || 1) }; }
    if (this.b.slag === 'vinkel' && this.b.vinkel !== foer) app.lyd.klikk('tegn');
  }
  // En bolt trenger stoff rundt seg. Havnet den på kanten, flyttes den inn, og er delen tynn, midt i den
  _inni(p, q = this.magnet(p)) {
    const { w, k } = this; const n = w.ting.filter(t => (t.type === 'del' || t.type === 'fast') && w._b(t, q.x, q.y)).length; if (p.alt || n > 1 || (n && q.slag !== 'kant')) return q; const r = (p.beroring ? 20 : 11) / k, T = w.boltR * 4, e = w.bredde * 1e-5; let best = null, bd = r;
    for (const { t, b, ringer } of this.app.kanter()) { if (t.type !== 'del' || p.x < b[0] - r || p.x > b[2] + r || p.y < b[1] - r || p.y > b[3] + r) continue; const inn = (x, y) => w._i(t, x, y); for (const { q: R } of ringer) for (let i = 0; i < R.length; i++) {
      const a = R[i], c = R[(i + 1) % R.length], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); if (l < e) continue; const u = Math.max(.02, Math.min(.98, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / l / l)), x = a[0] + u * dx, y = a[1] + u * dy, d = Math.hypot(x - p.x, y - p.y); if (d >= bd) continue; const s = inn(x - dy / l * e, y + dx / l * e) ? 1 : -1, nx = -dy / l * s, ny = dx / l * s; let h = T / 40; while (h < T && inn(x + nx * h, y + ny * h)) h += T / 40; if (h <= T / 40) continue; bd = d; const m = h < T ? h / 2 : w.boltR; best = { x: x + nx * m, y: y + ny * m, slag: 'midt' };
    } } return best || q;
  }
  _radius(p) { let r = Math.hypot(p.x - this.a.x, p.y - this.a.y); const s = this.app.rute(); if (!p.alt && this.app.magnet) { const n = Math.round(2 * r / s) * s / 2; if (Math.abs(n - r) * this.k < 4) r = n; } return { x: this.a.x + r, y: this.a.y, r }; }
  avbryt() {
    const { app } = this; if (app.S.w.sjo) app.S.w.sjo.hand = null; if (this.drar?.slag === 'vann' || this.drar?.slag === 'bolge') this.drar = null; if (this.v === 'hand' && this.drar) this._slippFlytt(true); if (this.v === 'visk' && this.a && !this.n) app.S.glem(); if (this.v === 'foler') app.foler = null; app.S.w.release(); this._nullstill(); }
  _nullstill() { this.a = this.b = this.pts = this.B = this.H = this.M = null; this.drar = null; this.snapp = null; this.skrevet = ''; this._e = null; }
  // Med speilet på kommer alt på begge sider av midten
  _speilet(F) { const { app } = this; return app.speiler && speiles(this.v) ? [...F, ...F.map(f => speil(f, app.speilX))] : F; }
  // Hvor langt fra akselen man fester noe. Det er armen kraften får
  arm(q) { const t = this.w.pick(q.x, q.y, 'del'), l = t && this.w.ledd.find(l => l.type === 'bolt' && (l.a === t || l.b === t)), d = l ? Math.hypot(l.x - q.x, l.y - q.y) : 0; return d > 1e-4 ? [`${lengde(d)} fra bolten`] : []; }
  _spx(p) { return [2 * this.app.speilX - p[0], p[1]]; }

  opp(p) {
    const { app, v } = this; if (!this.a) return; this.p = p; if (v === 'hand') { this._handOpp(p); this._nullstill(); return; }
    if (NYE[v]) { const f = NYE[v].opp(this, p); this._nullstill(); if (f) app.byggFlater(this._speilet(f)); return; }
    if (v === 'foler') { const kort = Math.hypot(p.sx - this.a.sx, p.sy - this.a.sy) < 8; if (kort) app.settFoler(p.x, p.y); if (p.beroring && !kort) app.foler = null; if (kort) app.foler = null; this._nullstill(); return; }
    if (v === 'visk') { this._sag(true); if (!this.n) { const x = this.pts.length < 3 && app.treffAlt(p); if (x) { x.ting?.loft ? app.S.smell(x.ting) : app.S.fjern(x.ledd || x.ting); app.endret('kutt'); } else app.S.glem(); } else { app.endret(); app.avkapp(this.idFor); } this._nullstill(); return; }
    if (v === 'frihand' && app.magnet && !p.alt) this._naaFram(p); const f = this.form(), a = this.a, b = this.b, dra = Math.hypot(b.x - a.x, b.y - a.y) * this.k, vei = v === 'strek' ? [[a.x, a.y], [b.x, b.y]] : v === 'frihand' ? this.pts.slice() : null; this._nullstill();
    if (TEGNER.has(v)) { if (f && f.areal > 0) { app.byggFlater(this._speilet([f.flate()]), vei?.length > 1 ? w => this._speilet([G.stroke(vei, w, app.S.w.bredde * 2e-4)[0]]) : null); if (v === 'strek') this.ender = [...this.ender.slice(-60), { x: f.p[0], y: f.p[1] }, { x: f.q[0], y: f.q[1] }]; } return; }
    if (v === 'snitt') { if (dra > 5) app.kutt(this._speilet([G.beam([a.x, a.y], [b.x, b.y], this._tynn())]), [[[a.x, a.y], [b.x, b.y]]]); return; }
    if (v === 'hull') { app.kutt(this._speilet([G.circle(a.x, a.y, dra > 6 ? b.r : app.bredde('hull') / 2, 40)])); return; }
    const S = app.speiler && speiles(v) ? app.speilX : null; if (v === 'bolt' || v === 'feste') return app.ledd({ type: v, x: a.x, y: a.y }, S !== null && Math.abs(a.x - S) * this.k > 3 ? { type: v, x: 2 * S - a.x, y: a.y } : null);
    if (v === 'tau') { if (dra > 8) app.ledd({ type: 'tau', a: [a.x, a.y], b: [b.x, b.y] }, S !== null ? { type: 'tau', a: this._spx([a.x, a.y]), b: this._spx([b.x, b.y]) } : null); return; }
    if (v === 'maalsnitt') { if (dra > 8) app.settSnitt([a.x, a.y], [b.x, b.y]); else app.snitt = null; return; }
    const o = this.lastform(a, b, dra); if (o) app.last(o);
  }
  _tynn() { return Math.max(this.w.bredde * .0016, 2.2 / this.k * .4); }
  _sag(slutt) {
    const { app } = this, naa = performance.now(); if (!slutt && naa - this.sist < 45) return; const p = this.pts.slice(Math.max(0, this.ferdig - 1)); if (slutt && this.pts.length < 2) { return; } if (p.length < 2) return;
    this.sist = naa; this.ferdig = this.pts.length; const r = app.S.kutt(this._speilet(G.stroke(p, this.br, this.w.tol)), [p]); if (r.truffet) { this.n++; app.endret('kutt', true); }
  }
  // Formen slik den er akkurat nå: { areal, flate(), tekst }
  form() {
    const { v, a, b, br } = this; if (!a || !TEGNER.has(v)) return null;
    if (v === 'strek') { const L = Math.hypot(b.x - a.x, b.y - a.y); if (L * this.k < 4) return null; const dy = a.knute || b.knute ? 0 : this.hvil(a, b, br, this.p), p = [a.x, a.y + dy], q = [b.x, (Math.abs(a.y - b.y) * this.k < 1.2 ? a.y : b.y) + dy]; return { areal: L * br, p, q, dy, flate: () => { const f = G.beam(p, q, br), K = [a.knute && p, b.knute && q].filter(Boolean); return K.length && !dy ? G.union(f, K.map(c => G.circle(c[0], c[1], br / 2, 28)), this.w.bredde * 1e-4).reduce((m, o) => (G.area(o) > G.area(m) ? o : m)) : f; }, tekst: [lengde(L), grader(vannrett(Math.atan2(b.y - a.y, b.x - a.x)))] }; }
    if (v === 'boks') { const B = Math.abs(b.x - a.x), H = Math.abs(b.y - a.y); if (Math.min(B, H) * this.k < 3) return null; return { areal: B * H, B, H, flate: () => G.rect((a.x + b.x) / 2, (a.y + b.y) / 2, B, H), tekst: [`${lengde(B)} × ${lengde(H)}`] }; }
    if (v === 'sirkel') { const r = b.r || 0; if (r * this.k < 3) return null; return { areal: Math.PI * r * r, r, flate: () => G.circle(a.x, a.y, r, Math.max(24, Math.min(64, Math.round(r * this.k * .5) + 20))), tekst: [`Ø ${lengde(2 * r)}`] }; }
    const P = this.pts; if (P.length < 2) return { areal: Math.PI * br * br / 4, flate: () => G.circle(P[0][0], P[0][1], br / 2, 28), tekst: [`Ø ${lengde(br)}`] }; let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    return { areal: L * br + Math.PI * br * br / 4, flate: () => { let q = [...P, [this.p?.x ?? P[P.length - 1][0], this.p?.y ?? P[P.length - 1][1]]]; const e = q[q.length - 1]; if (L > br * 4 && Math.hypot(e[0] - q[0][0], e[1] - q[0][1]) < Math.max(br * .8, 12 / this.k)) q[q.length - 1] = q[0]; for (let i = 0; i < 2; i++) q = glatt(q); return G.stroke(q, br, Math.max(this.w.tol, .6 / this.k)).reduce((a, b) => (G.area(b) > G.area(a) ? b : a)); }, tekst: [lengde(L)] };
  }
  lastform(a, b, dra) {
    const { app, v } = this, kg = app.kg, t = this.magnet({ ...a, alt: this.p?.alt }); if (v === 'lodd' || v === 'kule') { const r = this.loddstr(kg), y = this.underlag({ ...a, alt: this.p?.alt }, r * .8); return v === 'lodd' ? { type: 'lodd', x: a.x, y, kg } : { type: 'kule', x: a.x, y: y + r, kg }; }
    if (v === 'bil') return { type: 'bil', x: a.x, y: this.underlag({ ...a, alt: this.p?.alt }, this.w.bredde * .06), kg: app.kg, fart: app.bilfart * this.w.bredde * .12 };
    if (v === 'presse') { let d = [0, -1]; if (dra > 14) { const q = Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 12)) * Math.PI / 12; d = [Math.cos(q), Math.sin(q)]; } return { type: 'presse', x: t.x - d[0] * 2 / this.k, y: t.y - d[1] * 2 / this.k, retning: d, bredde: this.w.bredde * .04, maks: app.pressekraft, rate: app.pressekraft / 10 }; }
    return null;
  }

  // ---------- hånda ----------
  _handNed(p) {
    const { app } = this; const gaar = app.modus === 'gar', nær = (p.beroring ? 18 : 7) / this.k;
    if (gaar) { let t = null; for (const [dx, dy] of RUNDT) if ((t = app.S.w.grab(p.x + dx * nær, p.y + dy * nær))) break; if (!t) { const s = app.S.w.sjo; if (s && p.y < s.hoydeVed(p.x) + 14 / this.k) { this.a = p; this.drar = { slag: 'bolge' }; s.hand = { x: p.x, y: s.hoydeVed(p.x) }; return true; } return false; } app.S.w.pull(p.x, p.y); this.a = p; app.tok(t); return true; }
    if (app.valgt && this._haandtak && Math.hypot(p.sx - this._haandtak[0], p.sy - this._haandtak[1]) < (p.beroring ? 24 : 14)) { const T = app.valgteTing(); this.a = p; this.drar = { slag: 'dreie', ting: [...T], med: [...app.S.sammen(T[0])], p: this._midt, v0: Math.atan2(p.y - this._midt[1], p.x - this._midt[0]), da: 0, dx: 0, dy: 0 }; this._husk(); return true; }
    const x = app.treffAlt(p) || app.iHullet(p); if (x?.ledd) { app.velg({ ledd: app.S.w.ledd.indexOf(x.ledd) }); return true; } if (!x?.ting) { app.velg(null); const h = app.S.w.hav; if (h && !app.oppdrag && Math.abs(p.y - h.y) * this.k < (p.beroring ? 22 : 11)) { app.S.husk(); this.a = p; this.drar = { slag: 'vann', y0: h.y, ting: [], med: [] }; return true; } return false; }
    app.velg({ ting: x.ting.gruppe || x.ting.id }); this.a = p; this.drar = { slag: 'flytt', ting: [x.ting], med: [...app.S.sammen(x.ting)], dx: 0, dy: 0, da: 0, p: [0, 0] }; this._husk(); return true;
  }
  _husk() { const d = this.drar; d.plass = d.med.map(t => [t, t.x, t.y, t.a]); d.ledd = this.w.ledd.map(l => [l, l.x, l.y]); d.bb = d.med.map(t => G.bounds(this.w.verdensflate(t))).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]); }
  _handFlytt(p) {
    if (this.drar?.slag === 'bolge') { const s = this.app.S.w.sjo; if (s) s.hand = { x: p.x, y: p.y }; return; }
    if (this.drar?.slag === 'vann') { const { app } = this, B = app.S.w.bredde, y = +Math.max(.05 * B, Math.min(.9 * B, this.drar.y0 + p.y - this.a.y)).toPrecision(3); app.S.w.hav = { ...app.S.w.hav, y }; if (app.S.bygg) app.S.bygg.hav = { ...app.S.w.hav }; app.lapp({ sx: p.sx + 14, sy: p.sy - 14 }, [`vannet står ${lengde(y)} høyt`], false, true); app.rordBilde(); return; }
    const { app } = this; if (app.modus === 'gar') { app.S.w.pull(p.x, p.y); return; } const d = this.drar; if (!d) return; let dx = p.x - this.a.x, dy = p.y - this.a.y; if (!d.i && Math.hypot(p.sx - this.a.sx, p.sy - this.a.sy) < 5) return; d.i = true;
    if (d.slag === 'dreie') { let v = Math.atan2(p.y - d.p[1], p.x - d.p[0]) - d.v0; const n = Math.round(v / (Math.PI / 12)) * Math.PI / 12; if (!p.alt && Math.abs(n - v) < .07) v = n; d.da = v; d.dx = d.dy = 0; }
    else { this.linjer = []; if (!p.alt && app.magnet) { const m = 7 / this.k, b = d.bb, med = new Set(d.med); let bx = m, by = m, ex = 0, ey = 0, lx = null, ly = null; for (const { b: q, t } of app.kanter()) { if (med.has(t)) continue; for (const [s, k] of [[0, 0], [0, 2], [2, 0], [2, 2]]) { const e = q[k] - (b[s] + dx); if (Math.abs(e) < bx && dy + b[3] > q[1] - 40 * m && dy + b[1] < q[3] + 40 * m) { bx = Math.abs(e); ex = e; lx = q[k]; } const f = q[k + 1] - (b[s + 1] + dy); if (Math.abs(f) < by && dx + b[2] > q[0] && dx + b[0] < q[2]) { by = Math.abs(f); ey = f; ly = q[k + 1]; } } } const c = (b[0] + b[2]) / 2 + dx; if (Math.abs(c) < bx) { ex = -c; lx = 0; } dx += ex; dy += ey; this.linjer = [lx, ly]; } d.dx = dx; d.dy = dy; }
    const c = Math.cos(d.da), s = Math.sin(d.da), fl = (x, y) => [d.p[0] + c * (x - d.p[0]) - s * (y - d.p[1]) + d.dx, d.p[1] + s * (x - d.p[0]) + c * (y - d.p[1]) + d.dy]; for (const [t, x, y, a] of d.plass) { [t.x, t.y] = fl(x, y); t.a = a + d.da; } const M = new Set(d.med); for (const [l, x, y] of d.ledd) if (l.type === 'tau') { l.p = this.w._ver(l.a, l.la); l.q = this.w._ver(l.b, l.lb); } else if (M.has(l.a) || M.has(l.b)) [l.x, l.y] = fl(x, y); app.rordBilde();
  }
  _slippFlytt(av) { const d = this.drar; if (!d?.i) return; for (const [t, x, y, a] of d.plass) { t.x = x; t.y = y; t.a = a; } for (const [l, x, y] of d.ledd) if (l.type !== 'tau') { l.x = x; l.y = y; } else { l.p = this.w._ver(l.a, l.la); l.q = this.w._ver(l.b, l.lb); } this.linjer = null; if (!av) this.app.flyttTing(d.med, d.dx, d.dy, d.da, d.p); }
  _handOpp() { const { app } = this; if (this.drar?.slag === 'bolge') { if (app.S.w.sjo) app.S.w.sjo.hand = null; this.drar = null; return; } if (this.drar?.slag === 'vann') { this.drar = null; app.endret(); return; } if (app.modus === 'gar' || app.S.w.grip) { app.S.w.release(); app.slapp(); return; } this._slippFlytt(false); }

  // ---------- forhåndsvisningen ----------
  tegn(x, T) {
    const { app, v, k } = this, X = q => app.sk(q[0], q[1]), a = this.a, b = this.b, s = this.svev, na = T.na, m = this.snapp; x.lineJoin = 'round';
    const omriss = (f, fyll, strek, h = 1.5) => { x.beginPath(); for (const r of f) { r.forEach((p, i) => { const q = X(p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); } if (fyll) { x.fillStyle = fyll; x.fill('evenodd'); } if (strek) { x.strokeStyle = strek; x.lineWidth = h; x.stroke(); } };
    const krok = (p, slag) => { const [u, w] = X([p.x, p.y]); x.strokeStyle = na; x.lineWidth = 1.5; x.beginPath(); if (slag === 'hjorne') x.rect(u - 5, w - 5, 10, 10); else if (slag === 'kant') { x.moveTo(u - 5, w - 5); x.lineTo(u + 5, w + 5); x.moveTo(u + 5, w - 5); x.lineTo(u - 5, w + 5); } else { x.moveTo(u - 6, w); x.lineTo(u + 6, w); x.moveTo(u, w - 6); x.lineTo(u, w + 6); } x.stroke(); };
    const S = app.speiler && speiles(v) ? app.speilX : null; if (S !== null) { const u = X([S, 0])[0]; x.strokeStyle = na; x.globalAlpha = .55; x.lineWidth = 1; x.setLineDash([14, 5, 3, 5]); x.beginPath(); x.moveTo(u, 0); x.lineTo(u, app.view.h); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
    if (NYE[v]) { NYE[v].tegn(this, x, T); return; }
    if (v === 'hand') { this._tegnValgt(x, T, X, omriss); return; }
    if (TEGNER.has(v)) {
      const f = this.form(), C = app.matfarge(), over = f && app.overVekt(f.areal), farge = over ? T.brudd : C.strek, fyll = over ? T.bruddsvak : C.fyll;
      if (f) {
        if (v === 'frihand') { x.lineCap = 'round'; x.strokeStyle = farge; x.lineWidth = Math.max(2, this.br * k); x.globalAlpha = .3; x.beginPath(); this.pts.forEach((p, i) => (i ? x.lineTo(...X(p)) : x.moveTo(...X(p)))); if (this.p) x.lineTo(...X([this.p.x, this.p.y])); x.stroke(); x.globalAlpha = 1; x.lineWidth = 1.2; x.stroke(); x.lineCap = 'butt'; }
        else { const q = f.flate(); omriss(q, fyll, farge); if (S !== null) omriss(speil(q, S), fyll, farge); }
        if (v === 'strek') { const [p, q] = [X(f.p), X(f.q)]; x.setLineDash([9, 4, 2, 4]); x.strokeStyle = T.dempet; x.lineWidth = 1; x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke(); x.setLineDash([]); if (b.slag === 'vinkel') this._vinkel(x, T, p, Math.atan2(q[1] - p[1], q[0] - p[0])); }
        const n = [...f.tekst, vekt(app.vektAv(f.areal))]; app.lapp(this.p, n, over); app.anslag = app.vektAv(f.areal);
      } else if (!a && (s || m)) { const q = m || s; if (v === 'strek' || v === 'frihand') { const [u, w] = X([q.x, q.y]); x.strokeStyle = C.strek; x.lineWidth = 1.2; x.beginPath(); x.arc(u, w, Math.max(2, this.br * k / 2), 0, 7); x.stroke(); } if (v !== 'frihand') krok(q, q.slag); }
      return;
    }
    if (KUTTER.has(v)) {
      x.strokeStyle = T.brudd; x.lineWidth = 1.5; if (v === 'snitt' && a) { x.beginPath(); x.moveTo(...X([a.x, a.y])); x.lineTo(...X([b.x, b.y])); x.stroke(); app.lapp(this.p, [lengde(Math.hypot(b.x - a.x, b.y - a.y))]); return; }
      const q = v === 'visk' ? (a ? this.p : s) : a || m || s; if (!q) return; const r = v === 'hull' ? (a && b?.r * k > 6 ? b.r : this.br / 2) : this.br / 2, [u, w] = X([q.x, q.y]); x.beginPath(); x.arc(u, w, Math.max(2, r * k), 0, 7); if (v === 'hull') { x.fillStyle = T.bruddsvak; x.fill(); } x.stroke(); if (v === 'hull' || !a) app.lapp({ ...(this.p || q), ...(s || {}), sx: u + r * k * .7, sy: w }, [`Ø ${lengde(2 * r)}`], false, true); return;
    }
    if (v === 'bolt' || v === 'feste') { const q = a || (s ? this._inni(s) : m); if (!q) return; const n = app.S.w.ting.filter(t => t.type !== 'kasse' && t.type !== 'hjul' && t.type !== 'presse' && app.S.w._b(t, q.x, q.y)), d = n.filter(t => t.dyn), [u, w] = X([q.x, q.y]); x.strokeStyle = d.length ? na : T.dempet; x.lineWidth = 2; x.beginPath(); x.arc(u, w, 9, 0, 7); if (v === 'feste') x.rect(u - 13, w - 13, 26, 26); x.stroke(); const V_ = n.length === 1 && d.length ? app.somVed(q, v) : null, S_ = !V_ && v === 'bolt' && n.length === 1 && d.length ? app.skilles(d[0], q) : null; if (V_) { omriss(app.S.w.verdensflate(V_.a), null, na, 1.4); omriss(app.S.w.verdensflate(V_.b), null, na, 1.4); } else if (S_) { for (const f of [...S_.b, ...S_.a]) omriss(f, null, na, 1.4); } else if (d.length) for (const t of n.slice(-2)) omriss(app.S.w.verdensflate(t), null, na, 1); app.lapp({ sx: u, sy: w, beroring: q.beroring }, [!d.length ? 'Ingenting å feste her' : n.length > 1 || V_ ? 'Holder to ting sammen' : S_ ? (S_.nav ? 'Løsner hjulet, så det går rundt her' : 'Skiller dem her, så de kan svinge') : app.forLangtUnna(d[0], q) ? 'For langt fra noe som står fast' : 'Fester til veggen bak'], d.length === 1 && n.length === 1 && !S_ && !V_ && app.forLangtUnna(d[0], q), true); return; }
    if (v === 'tau') { const q = m || s; if (a) { x.strokeStyle = na; x.lineWidth = 2; x.beginPath(); x.moveTo(...X([a.x, a.y])); x.lineTo(...X([b.x, b.y])); x.stroke(); krok(a, a.slag); krok(b, b.slag); app.lapp(this.p, [lengde(Math.hypot(b.x - a.x, b.y - a.y)), ...this.arm(a.y > b.y ? a : b)]); } else if (q) { krok(q, q.slag); const t = this.arm(q); if (t.length) app.lapp({ ...(s || q), beroring: s?.beroring }, t, false, true); } return; }
    if (v === 'maalsnitt') { if (a) { x.strokeStyle = na; x.lineWidth = 1.5; x.beginPath(); x.moveTo(...X([a.x, a.y])); x.lineTo(...X([b.x, b.y])); x.stroke(); } else if (m || s) krok(m || s); return; }
    if (v === 'foler' || v === 'diagram' || v === 'bank') return;
    const q = a || m || s; if (!q) return; const o = this.lastform(q, b || q, a && b ? Math.hypot(b.x - a.x, b.y - a.y) * k : 0); if (!o) return; const r = this.loddstr(app.kg), kant = T.messing, svak = T.messingsvak;
    if (o.type === 'lodd') { omriss(G.translate([LODD.map(p => [p[0] * r, p[1] * r])], o.x, o.y + r), svak, kant); app.lapp({ sx: X([o.x, o.y + 2 * r])[0], sy: X([o.x, o.y + 2 * r])[1] }, [vekt(o.kg)], false, true); }
    else if (o.type === 'kule') { omriss(G.circle(o.x, o.y, r, 40), svak, kant); app.lapp({ sx: X([o.x, o.y + r])[0], sy: X([o.x, o.y + r])[1] }, [vekt(o.kg)], false, true); }
    else if (o.type === 'presse') { const n = [-o.retning[1], o.retning[0]], B = o.bredde / 2, h = this.w.bredde * .05, d = o.retning, P = (i, j) => [o.x + n[0] * i - d[0] * j, o.y + n[1] * i - d[1] * j]; omriss([[P(-B, 0), P(B, 0), P(B, h), P(-B, h)]], svak, kant); const [p, z] = [X(P(0, h * 3)), X(P(0, h))]; x.beginPath(); x.moveTo(...p); x.lineTo(...z); x.stroke(); }
    else { const l = this.w.bredde * .15, f = Math.sign(o.fart), c = l * .15, y0 = o.y + c * .55 + l * .2; omriss([[[-.5, -.2], [.5, -.2], [.5, .02], [.43, .22], [.27, .22], [.27, .1], [-.5, .1]].map(p => [o.x + p[0] * l * f, y0 + p[1] * l])], svak, kant); for (const e of [-1, 1]) omriss(G.circle(o.x + e * l * .32, o.y + c, c, 24), svak, kant); }
  }
  _vinkel(x, T, p, v) { const n = Math.round(-v * 57.29578); if (n % 90 === 0) return; x.strokeStyle = T.na; x.lineWidth = 1; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + (Math.abs(v) > Math.PI / 2 ? -44 : 44), p[1]); const a0 = Math.abs(v) > Math.PI / 2 ? Math.PI : 0; x.moveTo(p[0] + 30 * Math.cos(a0), p[1]); x.arc(p[0], p[1], 30, a0, v, a0 ? v > 0 : v < 0); x.stroke(); }
  _tegnValgt(x, T, X, omriss) {
    const { app } = this; this._haandtak = null; if (app.modus === 'gar' || !app.valgt) return; const L = app.valgt.ledd !== undefined && this.w.ledd[app.valgt.ledd]; if (L) { const p = L.type === 'tau' ? null : X([L.x, L.y]); x.strokeStyle = T.na; x.lineWidth = 2; x.beginPath(); if (p) x.arc(p[0], p[1], 16, 0, 7); else if (L.p) { x.moveTo(...X(L.p)); x.lineTo(...X(L.q)); } x.stroke(); return; }
    const V = app.valgteTing(); if (!V.length) return; let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const t of V) { const f = this.w.verdensflate(t), q = G.bounds(f); omriss(f, null, T.na, 1.5); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }
    if (this.linjer) { x.strokeStyle = T.na; x.lineWidth = 1; x.setLineDash([4, 4]); x.beginPath(); const [lx, ly] = this.linjer; if (lx !== null && lx !== undefined) { const u = X([lx, 0])[0]; x.moveTo(u, 0); x.lineTo(u, app.view.h); } if (ly !== null && ly !== undefined) { const u = X([0, ly])[1]; x.moveTo(0, u); x.lineTo(app.view.w, u); } x.stroke(); x.setLineDash([]); }
    const [x0, y1] = X([b[0], b[1]]), [x1, y0] = X([b[2], b[3]]); if (V[0].type === 'del' || V[0].type === 'fast') { mallinje(x, T, x0, y1 + 16, x1, y1 + 16, lengde(b[2] - b[0])); mallinje(x, T, x1 + 16, y1, x1 + 16, y0, lengde(b[3] - b[1])); }
    if (V[0].type !== 'kasse' && V[0].type !== 'hjul') { const d = this.drar; if (d?.slag !== 'dreie') this._midt = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; const c = (x0 + x1) / 2, y = Math.max(y0 - 30, 74); this._haandtak = [c, y]; x.strokeStyle = T.na; x.lineWidth = 1.5; x.beginPath(); x.moveTo(c, y0); x.lineTo(c, y + 6); x.moveTo(c + 6, y); x.arc(c, y, 6, 0, 7); x.stroke(); if (d?.slag === 'dreie') app.lapp({ sx: c, sy: y }, [grader(d.da)], false, true); }
  }
}
// Målelinje med haker, som på en arbeidstegning
export function mallinje(x, T, ax, ay, bx, by, tekst) { const L = Math.hypot(bx - ax, by - ay); if (L < 18) return; const dx = (bx - ax) / L, dy = (by - ay) / L; x.strokeStyle = T.dempet; x.lineWidth = 1; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); for (const [p, q] of [[ax, ay], [bx, by]]) { x.moveTo(p - dy * 5, q + dx * 5); x.lineTo(p + dy * 5, q - dx * 5); } x.stroke(); x.save(); x.translate((ax + bx) / 2, (ay + by) / 2); if (Math.abs(dy) > .7) x.rotate(-Math.PI / 2); x.font = T.mono(11); x.textAlign = 'center'; x.textBaseline = 'middle'; const b = x.measureText(tekst).width + 10; x.fillStyle = T.bak; x.fillRect(-b / 2, -8, b, 16); x.fillStyle = T.tekst; x.fillText(tekst, 0, .5); x.restore(); }

const RUNDT = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7], [.5, 0], [-.5, 0], [0, .5], [0, -.5]];
const vannrett = v => { let g = Math.abs(v); if (g > Math.PI / 2) g = Math.PI - g; return g; };
const glatt = p => { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); return o; };
const LODD = [[-.86, -1], [.86, -1], [.92, -.93], [.92, .2], [.84, .38], [.42, .5], [.3, .6], [.34, .72], [.36, .85], [.26, .97], [.1, 1], [-.1, 1], [-.26, .97], [-.36, .85], [-.34, .72], [-.3, .6], [-.42, .5], [-.84, .38], [-.92, .2], [-.92, -.93]];
export { TEGNER, RUNDT, tall };
