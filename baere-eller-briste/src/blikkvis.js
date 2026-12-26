// Hvor ryker den? på skjermen: trykk der du tror det går, tipp hvor mye den tåler, og se. Bruddet er det samme som i «Til den ryker».
import * as B from './blikk.js';
import * as G from './geom.js';
import { MATERIALER } from './materials.js';
import { h } from './ui.js';
import { tall, vekt } from './tall.js';
import { temafarge } from './egenvis.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), NB = '\u00a0', fyll = (e, ...b) => { e.replaceChildren(...b.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return e; };
export const SOM = [[.18, 'et eple'], [1, 'en liter melk'], [2.5, 'en murstein'], [4.5, 'en katt'], [10, 'ei bøtte vann'], [23, 'en full koffert'], [75, 'en voksen'], [150, 'to voksne'], [250, 'et piano'], [500, 'en hest'], [1400, 'en bil'], [5000, 'en elefant'], [12000, 'en buss']];
const LAV = .2, TIER = 5, fraU = u => { const v = LAV * 10 ** (TIER * u / 1000); return +v.toPrecision(2); }, tilU = kg => klem(Math.log10(kg / LAV) / TIER * 1000, 0, 1000), som = kg => SOM.reduce((a, q) => (Math.abs(Math.log(q[0] / kg)) < Math.abs(Math.log(a[0] / kg)) ? q : a))[1];

export class Blikk {
  constructor(app, dagens = true) { this.app = app; const l = app.innst?.blikk || {}; this.dager = { ...(l.d || {}) }; this.dag = B.dagnr(); this.dagens = dagens && !(this.dag in this.dager); this.valg = this.dagens ? B.dagens(this.dag) : B.tilfeldige(); this.res = this.dagens && l.naa?.dag === this.dag ? l.naa.res.slice(0, 2) : []; }
  lagre() { const d = Object.fromEntries(Object.entries(this.dager).sort((a, b) => b[0] - a[0]).slice(0, 400)); this.app.settInnst({ blikk: { d, naa: this.dagens && this.res.length < 3 ? { dag: this.dag, res: this.res } : null } }); }
  rekke() { let n = 0, d = this.dag; if (!(d in this.dager)) d--; while (d in this.dager) { n++; d--; } return n; }
  // ---------- en runde ----------
  neste() {
    const { app } = this; if (this.res.length >= 3) { this.slutt(); return; } const [id, fro] = this.valg[this.res.length], b = this.b = B.bygg(id, fro); this.pin = null; this.kg = null; this.fasit = null; this.status = 'pek'; const d = b.w.ting.find(t => t.type === 'del' && !t.uknuselig), f = b.w.verdensflate(d), q = G.bounds(f); this.flate = f; this.L = Math.hypot(q[2] - q[0], q[3] - q[1]); this.p0 = [d.x, d.y, d.a];
    app.ui.lukk(); app._nyScene(b.w, { ramme: b.ramme }); app.regnType = 'blikk'; app.regnO = { type: 'blikk', slapp: false, ramme: b.ramme, maal: [], merker: [], sporsmal: [], panel: this, hand: this, tegn: (x, S, T, V) => this.tegn(x, S, T, V), brudd: (e, kg) => this.brudd(e, kg) }; app.velgVerktoy('hand', true); app.ui.visRegn(app.regnO); app.tilpass(true); app.rordBilde(900);
  }
  slipp() { if (this.status !== 'pek' || !this.pin || this.kg === null) return; this.status = 'gar'; this.app.ui.visRegn(this.app.regnO); this.app.tilRyker(); this.app.tilpass(); }
  brudd(e, kg) {
    if (this.status !== 'gar') return; this.status = 'rok'; const { app } = this; const der = e && this._foer(e); this.fasit = e ? { x: der[0], y: der[1], kg, e } : { x: null, kg, e: null }; app.siste = e; const O = app.regnO; setTimeout(() => { if (app.regnO !== O || this.status !== 'rok') return; app.spol({ selv: 1 }); this.dom(); }, app.ro ? 500 : 2100);
  }
  // Der den røk, slik formen lå før den begynte å svinge
  _foer(e) { const t = e.del, c = Math.cos(t.a), s = Math.sin(t.a), dx = e.x - t.x, dy = e.y - t.y, lx = c * dx + s * dy, ly = -s * dx + c * dy, [x, y, a] = this.p0; return [x + Math.cos(a) * lx - Math.sin(a) * ly, y + Math.sin(a) * lx + Math.cos(a) * ly]; }
  get tekst() { return this.kg === null ? '' : `du tippet ${vekt(this.kg)}`; }
  dom() { const p = this.poeng = this.fasit.x === null ? { sted: 0, last: 0, sum: 0, d: 0 } : B.poeng(this.pin, this.kg, this.fasit, this.L); this.res.push(p.sum); this.status = 'dom'; if (this.dagens && this.res.length === 3) this.dager[this.dag] = this.res.reduce((a, b) => a + b, 0); this.lagre(); this.app.lyd.klikk(p.sum >= 80 ? 'stjerne' : p.sum >= 40 ? 'klar' : 'sett'); this.t0 = performance.now(); this.app.ui.visRegn(this.app.regnO); this.app.tilpass(); this.app.rordBilde(1600); }
  slutt() { this.status = 'slutt'; this.app.ui.visRegn(this.app.regnO); this.app.tilpass(); this.app.rordBilde(300); }
  igjen() { this.dagens = false; this.valg = B.tilfeldige(); this.res = []; this.neste(); }

  // ---------- hånda ----------
  ned(p) { if (this.status !== 'pek') return false; this._trykk(p); } flytt(p) { if (this.status === 'pek') this._trykk(p); } opp() { if (this.status === 'pek' && this.pin) this.app.lyd.klikk('sett'); } avbryt() {} sveve(p) { this.over = p; } borte() { this.over = null; }
  _trykk(p) { // like utenfor er godt nok: nåla setter seg på kanten
    const f = this.flate, v = this.app.view; let q = [p.x, p.y]; if (!G.inside(f, ...q)) { let b = null, bd = 34 / v.k; for (const r of f) for (let i = 0; i < r.length; i++) { const [a, c] = [r[i], r[(i + 1) % r.length]], l2 = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2, t = klem(((q[0] - a[0]) * (c[0] - a[0]) + (q[1] - a[1]) * (c[1] - a[1])) / (l2 || 1), 0, 1), e = [a[0] + t * (c[0] - a[0]), a[1] + t * (c[1] - a[1])], d = Math.hypot(e[0] - q[0], e[1] - q[1]); if (d < bd) { bd = d; b = e; } } if (!b) return; q = b; } const ny = !this.pin; this.pin = q; if (ny && this.kg === null) this.kg = 30; if (ny) this.app.ui.visRegn(this.app.regnO); this.app.rordBilde(200);
  }

  // ---------- bildet ----------
  tegn(x, S, T, V) {
    const na = performance.now(), nal = ([X, Y], f, r = 9) => { x.strokeStyle = T.bak; x.lineWidth = 5; x.beginPath(); x.arc(X, Y, r, 0, 7); x.stroke(); x.strokeStyle = f; x.lineWidth = 2.5; x.beginPath(); x.arc(X, Y, r, 0, 7); x.moveTo(X - r - 6, Y); x.lineTo(X - r + 4, Y); x.moveTo(X + r - 4, Y); x.lineTo(X + r + 6, Y); x.moveTo(X, Y - r - 6); x.lineTo(X, Y - r + 4); x.moveTo(X, Y + r - 4); x.lineTo(X, Y + r + 6); x.stroke(); }, lapp = (t, X, Y, f, p = 12) => { x.font = `600 ${p}px ${T.mono}`; const b = x.measureText(t).width + 12; X = klem(X, b / 2 + 4, V.w - b / 2 - 4); x.globalAlpha = .92; x.fillStyle = T.bak; x.fillRect(X - b / 2, Y - p, b, p * 2); x.globalAlpha = 1; x.fillStyle = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X, Y + .5); };
    x.save(); if (this.status === 'pek' || this.status === 'dom') { const [a, b] = this.b.ramme, A = S([a + .03, b + .025]), C = S([a + .13, b + .025]); x.strokeStyle = T.dempet; x.lineWidth = 1.5; x.beginPath(); x.moveTo(A[0], A[1] - 5); x.lineTo(A[0], A[1]); x.lineTo(C[0], C[1]); x.lineTo(C[0], C[1] - 5); x.stroke(); lapp(`10${NB}cm`, (A[0] + C[0]) / 2, A[1] - 14, T.dempet, 11); }
    if (this.status === 'dom' && this.fasit.x !== null) { // den gamle formen, streken mellom de to stedene, og ringen der den røk
      const u = this.app.ro ? 1 : klem((na - this.t0) / 700, 0, 1), P = S(this.pin), Q = S([this.fasit.x, this.fasit.y]); if (u < 1) this.app.rordBilde(60); const e = 1 - (1 - u) ** 3, M = [P[0] + (Q[0] - P[0]) * e, P[1] + (Q[1] - P[1]) * e], l = Math.hypot(Q[0] - P[0], Q[1] - P[1]); if (l > 24) { x.setLineDash([5, 5]); x.strokeStyle = T.tekst; x.lineWidth = 1.6; x.beginPath(); x.moveTo(...P); x.lineTo(...M); x.stroke(); x.setLineDash([]); } nal(P, T.na); if (u > .7) { nal(Q, T.brudd, 12 + 26 * (1 - (u - .7) / .3)); const opp = Q[1] < P[1] || l < 24; lapp('her røk den', Q[0], Q[1] + (opp ? -32 : 32), T.brudd); if (l > 44) lapp('du', P[0], P[1] + (opp ? 30 : -30), T.na); } }
    else if (this.pin && this.status !== 'slutt') { x.globalAlpha = this.status === 'rok' ? .35 : 1; nal(S(this.pin), T.na); x.globalAlpha = 1; } else if (this.status === 'pek' && this.over && !this.app._sistBeroring) { const p = [this.over.x, this.over.y]; if (G.inside(this.flate, ...p)) { x.globalAlpha = .55; nal(S(p), T.na); } }
    x.restore();
  }

  // ---------- panelet ----------
  vis(O, e) {
    const { app } = this, ui = app.ui, s = this.status, b = this.b, m = MATERIALER[b.mat], nr = this.res.length + (s === 'dom' || s === 'slutt' ? 0 : 1), sum = this.res.reduce((a, r) => a + r, 0); delete e.dataset.egen; ui._maalt = [];
    const topp = [h('div.ut', {}, h('button.lenke', { onclick: () => ui.visKart() }, 'Til oppdragene'), h('button.lenke', { onclick: () => app.tilBenken() }, 'Til benken')), h('header.blikktopp', {}, h('h2', {}, 'Hvor ryker den?'), h('ol.blikkpoeng', { 'aria-label': 'Poeng' }, ...[0, 1, 2].map(i => h('li', { class: i === nr - 1 && s !== 'slutt' ? 'naa' : '' }, this.res[i] === undefined ? '·' : String(this.res[i])))))];
    if (s === 'slutt') { fyll(e, topp, this._slutt(sum)); return; }
    const kort = h('p.svak', {}, `${m.navn}, ${tall(b.t * 1000, 2)} mm tykk. Tåler ${m.fy ? `${Math.round(m.fy / 1e6)} MPa før det flyter` : `${tall(m.ft / 1e6, 2)} MPa i strekk og ${tall(m.fc / 1e6, 2)} i trykk`}.`);
    if (s === 'pek') { const ut = h('output'), so = h('span.svak'), r = h('input', { type: 'range', min: 0, max: 1000, step: 1, value: String(tilU(this.kg ?? 30)), 'aria-label': 'Hvor mange kilo den tåler', disabled: !this.pin, oninput: () => { this.kg = fraU(+r.value); tekst(); } }), tekst = () => { ut.textContent = vekt(this.kg ?? 30); so.textContent = `omtrent som ${som(this.kg ?? 30)}`; }; tekst(); fyll(e, topp, h('h3', {}, b.navn), kort, h('ol.blikksteg', {}, h('li', { class: this.pin ? 'gjort' : 'naa' }, 'Trykk der du tror den ryker.'), h('li', { class: this.pin ? 'naa' : '' }, 'Hvor tungt kan loddet bli?', h('div.blikktipp', {}, r, h('div', {}, ut, so)))), h('div.knapper', {}, h('button.hoved', { disabled: !this.pin, onclick: () => this.slipp() }, 'Slipp'))); return; }
    if (s === 'gar' || s === 'rok') { fyll(e, topp, h('h3', {}, b.navn), h('p.oppg', {}, s === 'gar' ? 'Loddet blir tyngre til den ryker.' : 'Der!'), h('p.svak', {}, `Du tippet ${vekt(this.kg)}.`), h('div.knapper', {})); return; }
    const p = this.poeng, F = this.fasit, treff = p.d < .04 * this.L ? 'Midt i blinken.' : p.d < .1 * this.L ? 'Nesten.' : 'Den røk et annet sted.', q = this.kg / F.kg, t = F.e ? app.bruddtekst(F.e) : { tittel: 'Loddet falt av.', tekst: '' };
    fyll(e, topp, h('h3', {}, F.x === null ? t.tittel : treff), F.x !== null && h('dl.blikkdom', {}, h('div', {}, h('dt', {}, 'Stedet'), h('dd', {}, p.d < .012 ? 'under 1 cm unna' : `${Math.round(p.d * 100)} cm unna`), h('dd.p', {}, `${p.sted} av 60`)), h('div', {}, h('dt', {}, 'Lasten'), h('dd', {}, `${vekt(F.kg)}, du sa ${vekt(this.kg)}`), h('dd.p', {}, `${p.last} av 40`))), h('p.oppg', {}, h('b', {}, `${t.tittel} `), B.MALER[b.id].laer), q > 2.5 || q < .4 ? h('p.svak', {}, q > 1 ? 'Den tålte mye mindre enn du trodde.' : 'Den tålte mye mer enn du trodde.') : null, h('p.svak', {}, 'Fargene viser kreftene rett før den røk. Tette striper er mest.'), h('div.knapper', {}, app.opptak.klar ? null : null, h('button.hoved', { onclick: () => this.neste() }, this.res.length < 3 ? 'Neste' : 'Se resultatet')));
  }
  _slutt(sum) {
    const D = this.dager, dager = Array.from({ length: 14 }, (_, i) => this.dag - 13 + i), n = this.rekke(), brukt = Object.values(D), snitt = brukt.length ? Math.round(brukt.reduce((a, b) => a + b, 0) / brukt.length) : 0, kop = h('button.vanlig', { onclick: async () => { const t = `Hvor ryker den? ${new Date().toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}: ${sum} av 300\n${this.res.map((r, i) => `${B.navnPaa(...this.valg[i])} ${r}`).join(' · ')}${n > 1 ? `\n${n} dager på rad` : ''}`; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const q = h('textarea', { value: t }); document.body.append(q); q.select(); try { ok = document.execCommand('copy'); } catch { /* da får det være */ } q.remove(); } kop.textContent = ok ? 'Kopiert' : 'Fikk ikke kopiert'; setTimeout(() => { kop.textContent = 'Kopier'; }, 1800); } }, 'Kopier');
    return [h('h3', {}, `${sum} av 300.`), h('p.oppg', {}, sum >= 240 ? 'Du ser kreftene uten at de er tegnet.' : sum >= 160 ? 'Et godt blikk. Det blir skarpere av å se etter det tynneste stedet langt fra lasten.' : 'Se etter to ting: hvor er den tynn, og hvor lang er armen fra lasten?'), h('ul.blikkliste', {}, ...this.res.map((r, i) => h('li', {}, h('span', {}, B.navnPaa(...this.valg[i])), h('b', {}, String(r))))), brukt.length ? h('div.blikkgraf', { role: 'img', 'aria-label': `De siste fjorten dagene. Snittet ditt er ${snitt} av 300.` }, ...dager.map(d => h('i', { class: d === this.dag ? 'naa' : '', style: { height: `${Math.max(2, (D[d] || 0) / 3)}%` }, title: D[d] !== undefined ? `${D[d]} poeng` : '' }))) : null, brukt.length ? h('p.svak', {}, `${this.dagens ? 'Dagens tre er like for alle. ' : 'Øving teller ikke i kurven. '}${n > 1 ? `${n} dager på rad. ` : ''}Snittet ditt er ${snitt}. Nye i morgen.`) : null, h('div.knapper', {}, kop, h('button.hoved', { onclick: () => this.igjen() }, 'Øv på tre til'))];
  }
}
