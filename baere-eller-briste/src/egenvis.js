// Panelet for din egen bjelke: feltene står stille mens du skriver, og bare tallene under byttes ut.
import { h } from './ui.js';
import * as E from './egenbjelke.js';
import { MATERIALER, STOFFER, KVALITETER, TREKLASSER } from './materials.js';
import { SLAG, STORRELSER, foreslaa, omriss, profil } from './profil.js';
import { lesLengde, vekt, tall, moment } from './tall.js';

const fyll = (e, ...b) => { e.replaceChildren(...b.flat(3).filter(Boolean)); return e; }, mm = v => (v < 1 ? `${String(+(v * 1e3).toPrecision(5)).replace('.', ',')} mm` : `${String(+v.toPrecision(5)).replace('.', ',')} m`), nb = s => s.replace(/ ([·/+−=]) /g, '\u00a0$1 ');

const STOTTER = [{ id: 'to', navn: 'på to støtter' }, { id: 'fast', navn: 'fast i veggen' }];

// En farge fra temaet, ferdig regnet ut, så et lerret kan bruke den
export const temafarge = (e, navn) => { const f = e.style.color; e.style.color = `var(${navn})`; const v = getComputedStyle(e).color; e.style.color = f; return v; };

export class Egenpanel {
  constructor(app, valg) {
    this.app = app; this.valg = valg; this.o = null; this.ugyldig = new Map(); this.ut = h('tbody'); this.dom = h('p.dom', { 'aria-live': 'polite' }); this.galt = h('p.galtegen', { role: 'alert', hidden: true }); this.steg = h('div.stegegen'); this.laster = h('div.lastliste'); this.rot = null;
    this.slippB = h('button.hoved', { onclick: () => { const O = app.regnO; if (!O) return; if (O.slapp) { app.spol(); O.slapp = false; app.ui.visRegn(O); } else app.regnSlipp(); } }, 'Slipp og se');
  }
  // Endret noe: regn på nytt med en gang, og bygg bordet på nytt når du tar en pause
  endre(n = {}, straks = false) { Object.assign(this.o, n); const f = this._sjekk(); clearTimeout(this._t); if (!f) { this.tall(E.regn(this.o)); this._t = setTimeout(() => this.app.regnEgen(this.o, true), straks ? 0 : 260); } }
  // Det som ikke er et tall, får en setning, og så lenge gjelder ikke svaret under
  _sjekk() { const G = this.ugyldig; for (const i of [...G.keys()]) if (!i.isConnected) G.delete(i); const f = [...G.values()][0] || (this.o && E.feil(this.o)) || null; this.galt.hidden = !f; this.galt.textContent = f || ''; this.slippB.disabled = !!f; this.tabell?.classList.toggle('gammel', !!f); if (f) { this.dom.className = 'dom ryker'; this.dom.textContent = f; clearTimeout(this._t); } return f; }
  felt(navn, verdi, les, sett) { const rett = les === E.lesKraft ? 'skriv for eksempel 300 N, 2 kN eller 30 kg. Kreftene går alltid nedover' : les === E.lesLast ? 'skriv for eksempel 500 N/m eller 2 kN/m' : les === E.lesMoment ? 'skriv for eksempel 20 Nm eller 5 kNm' : 'skriv for eksempel 600 mm eller 4 m'; const i = h('input', { type: 'text', autocomplete: 'off', value: verdi, 'aria-label': navn, onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }, oninput: () => { const v = les(i.value); i.setAttribute('aria-invalid', String(v === null)); if (v === null) { this.ugyldig.set(i, `${navn}: ${rett}.`); this._sjekk(); } else { this.ugyldig.delete(i); sett(v, i.value); } } }); return h('label.maalfelt', {}, h('span', {}, navn), i); }
  bygg() {
    const { app, o } = this, null0 = s => (/^\s*0+([.,]0+)?\s*(mm|cm|m)?\s*$/.test(s) ? 0 : lesLengde(s)); this.stott = h('div.par', {}); const st = () => fyll(this.stott, o.stotte === 'to' && [this.felt('Støtte A', mm(o.a), null0, a => this.endre({ a })), this.felt('Støtte B', mm(o.c), lesLengde, c => this.endre({ c }))]);
    let F0 = null; const L = this.felt('Lengde', mm(o.L), lesLengde, v => { const f = F0 || o, bak = Math.abs(f.c - f.L) < 1e-9; this.endre({ L: v, laster: f.laster.map(l => ({ ...l, x: Math.min(v, l.x) })), a: f.a < v * .9 ? f.a : 0, c: bak || f.c > v ? v : f.c }); st(); this.lastene(); }); L.lastChild.onfocus = () => { F0 = { ...o, laster: o.laster.map(l => ({ ...l })) }; }; /* mens du skriver «800» er lengden innom 8 og 80, og da skal ikke lastene flytte seg for godt */
    this.snittet = h('div.snittegen'); st(); this.lastene(); this._snitt(); this.egenT = h('span'); const q = this.felt('Jevnt fordelt last', o.q ? `${tall(o.q, 4)} N/m` : '0 N/m', E.lesLast, v => this.endre({ q: v })), egen = h('label.brytegen', {}, h('input', { type: 'checkbox', checked: o.egen, onchange: e => this.endre({ egen: e.target.checked }, true) }), this.egenT);
    this.tabell = h('table.papir', {}, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Papiret'), h('th', {}, 'Bordet'))), this.ut);
    const inn = !!this.notat; /* kom den fra en oppgave, vil du se svarene først */ return [this.valg(), inn ? [h('div.notat', {}, this.notat), this.tabell] : h('p.svak', {}, 'Skriv inn målene, så regnes den ut med en gang. Slipp den etterpå, og se om bordet er enig med papiret.'),
      app.ui._valgrad('Bjelken er', STOTTER, STOTTER.find(x => x.id === o.stotte), v => { this.endre({ stotte: v.id, ...(v.id === 'to' && !(o.c > o.a) ? { a: 0, c: o.L } : {}) }, true); st(); }),
      h('div.par', {}, L, h('label.maalfelt', {}, h('span', {}, 'Materiale'), h('select', { 'aria-label': 'Materiale', onchange: e => this.endre({ mat: e.target.value }, true) }, ...STOFFER.flatMap(m => (m === 'staal' ? [m, ...KVALITETER] : m === 'gran' ? [m, ...TREKLASSER] : [m])).map(m => h('option', { value: m, selected: m === o.mat }, m === 'staal' ? 'Stål S235' : MATERIALER[m].navn)))), ), this.snittet, this.stott,
      h('div.lastdel', {}, h('h3', {}, 'Laster'), this.laster, h('div.par', {}, q)), egen, this.galt, !inn && this.tabell, h('details', {}, h('summary', {}, 'Vis utregningen'), this.steg), this.tegnB = h('button.lenke.tegnmoment', { onclick: () => { const o = this.o; if (!E.feil(o)) app.aapneMoment({ egen: { stotte: o.stotte, L: o.L, a: o.a, c: o.c, q: o.q + E.tyngde(o), laster: o.laster.map(l => ({ ...l })) } }); } }, 'Tegn momentet selv'), h('div.knapper', {}, this.dom, this.kop = h('button.vanlig', { onclick: () => this.kopier() }, 'Kopier'), this.slippB)];
  }
  // Tverrsnittet: et rektangel med mål, et profil fra tabellen eller et rør, og en tegning av det
  _snitt() {
    const { o } = this, p = o.prof, slag = p?.slag || 'rekt', bytt = s => { if (s === 'rekt') { delete o.prof; this.endre({ prof: undefined, h: +(o.L / 20).toPrecision(2), b: +(o.L / 60).toPrecision(2) }, true); } else { const n = {}; if (o.L < 1.2) { const k = 4 / o.L; Object.assign(n, { L: 4, a: +(o.a * k).toPrecision(3), c: +(o.c * k).toPrecision(3), laster: o.laster.map(l => ({ F: 1e4, s: '10 kN', x: +(l.x * k).toPrecision(3) })) }); } this.endre({ ...n, mat: /^staal/.test(o.mat) ? o.mat : 'staal', prof: foreslaa(s, n.L || o.L) }, true); } fyll(this.rot, this.bygg()); this.rot.dataset.egen = '1'; this.tall(E.regn(this.o)); };
    const mal = () => (slag === 'rekt' ? [this.felt('Høyde h', mm(o.h), lesLengde, v => this.endre({ h: v })), this.felt('Tykkelse b', mm(o.b), lesLengde, v => this.endre({ b: v }))] : slag === 'ror' ? [this.felt('Diameter D', mm(p.D), lesLengde, v => this.endre({ prof: { ...this.o.prof, D: v } })), this.felt('Veggen t', mm(p.t), lesLengde, v => this.endre({ prof: { ...this.o.prof, t: v } }))] : [h('label.maalfelt', {}, h('span', {}, 'Størrelse'), h('select', { 'aria-label': 'Størrelse', onchange: e => this.endre({ prof: { slag, n: +e.target.value } }, true) }, ...STORRELSER[slag].map(n => h('option', { value: String(n), selected: n === p.n }, `${slag.toUpperCase()} ${n}`)))), this.snittall = h('p.svak.snittall')]);
    this.figur = h('canvas.snittfigur', { 'aria-hidden': 'true' }); fyll(this.snittet, h('div.par', {}, h('label.maalfelt', {}, h('span', {}, 'Tverrsnitt'), h('select', { 'aria-label': 'Tverrsnitt', onchange: e => bytt(e.target.value) }, ...SLAG.map(([id, n]) => h('option', { value: id, selected: id === slag }, n)))), this.figur, ...mal()));
  }
  _figur(r) {
    const c = this.figur; if (!c) return; const f = Math.min(2, devicePixelRatio || 1), B = c.offsetWidth || 150, H = 64, x = c.getContext('2d'); c.width = B * f; c.height = H * f; x.setTransform(f, 0, 0, f, 0, 0); const O = omriss(r.o.prof, r.o), b = Math.max(...O[0].map(p => p[0])) * 2, h_ = Math.max(...O[0].map(p => p[1])) * 2, k = Math.min((H - 6) / h_, (B - 6) / b); x.beginPath(); for (const R of O) { R.forEach((p, i) => { const q = [B / 2 + p[0] * k, H / 2 - p[1] * k]; i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); } x.fillStyle = temafarge(c, '--flate2'); x.fill('evenodd'); x.strokeStyle = temafarge(c, '--tekst'); x.lineWidth = 1.5; x.stroke(); if (this.snittall && r.Pr) this.snittall.textContent = `I = ${tall(r.I * 1e8, 4)} cm⁴, ${tall(r.Pr.A * MATERIALER[r.o.mat].rho, 3)} kg/m`;
  }
  lastene() {
    const { o } = this, null0 = s => (/^\s*0+([.,]0+)?\s*(mm|cm|m)?\s*$/.test(s) ? 0 : lesLengde(s)), bort = i => h('button.ikknapp', { 'aria-label': `Fjern last ${i + 1}`, title: 'Fjern lasten', onclick: () => { o.laster.splice(i, 1); this.lastene(); this.endre({}, true); } }, '×'), sett = (l, n) => { Object.assign(l, n); this.endre(); }, sted = (l, navn = 'Fra venstre ende', k = 'x') => this.felt(navn, mm(l[k]), null0, x => sett(l, { [k]: x }));
    const R = o.laster.map((l, i) => { const slag = E.slagAv(l), n = `Last ${i + 1}`;
      if (slag === 'q') return h('div.lastrad.fordelt', {}, this.felt(`${n}, fordelt`, l.s || `${tall(l.q, 4)} N/m`, E.lesLast, (q, s) => sett(l, { q, s })), sted(l, 'Fra'), sted(l, 'Til', 'x2'), bort(i));
      if (slag === 'M') return h('div.lastrad.vri', {}, this.felt(`${n}, moment`, l.s || moment(Math.abs(l.M)), E.lesMoment, (M, s) => sett(l, { M: M * Math.sign(l.M), s })), h('button.vanlig.vrivei', { 'aria-label': `${n} dreier ${l.M > 0 ? 'mot' : 'med'} klokka. Trykk for å snu`, title: l.M > 0 ? 'Mot klokka' : 'Med klokka', onclick: () => { l.M = -l.M; this.lastene(); this.endre({}, true); } }, l.M > 0 ? '↺' : '↻'), sted(l), bort(i));
      return h('div.lastrad', {}, this.felt(n, l.s || `${tall(l.F, 4)} N`, E.lesKraft, (F, s) => sett(l, { F, s })), sted(l), bort(i)); });
    const ny = (navn, lag) => h('button.lenke', { onclick: () => { o.laster.push(lag()); this.lastene(); this.endre({}, true); } }, navn), g = v => +v.toPrecision(3), S = Math.max(o.laster.reduce((s, l) => s + (l.F || 0) + (l.q || 0) * Math.abs((l.x2 ?? 0) - l.x || 0), 0) || o.q * o.L, 98.1), x = g(o.L * [.5, .75, .25, 1][o.laster.length % 4]);
    fyll(this.laster, R, o.laster.length < E.MAKS && h('div.nylast', {}, h('span', {}, 'Legg til'), ny('en kraft', () => ({ F: 98.1, s: '10 kg', x })), ny('en fordelt last', () => ({ q: +(S / o.L).toPrecision(2), s: `${String(+(S / o.L).toPrecision(2)).replace('.', ',')} N/m`, x: g(o.L * .5), x2: o.L })), ny('et moment', () => ({ M: +(S * o.L * .1).toPrecision(2), s: moment(+(S * o.L * .1).toPrecision(2)), x }))));
  }
  // O er oppgaven appen har på bordet
  vis(O, e) {
    this.O = O; if (!this.rot || this.rot !== e || e.dataset.egen !== '1') { this.o = O.egen; fyll(e, this.bygg()); e.dataset.egen = '1'; this.rot = e; e.scrollTop = 0; } this.tall(O.r); this.slippB.textContent = O.slapp ? 'Spol tilbake' : 'Slipp og se';
  }
  tall(r) {
    const O = this.O, W = E.tyngde({ ...r.o, egen: true }) * r.o.L, maalt = O && O.r === r; this.r = r; this.app.ui._maalt = []; const rader = maalt ? O.sporsmal : E.bord(r.o).rader;
    fyll(this.ut, rader.map((q, i) => { const c = h('td', {}, h('b', {}, maalt && q.maalt || (q.maaling ? '–' : ''))); if (maalt) this.app.ui._maalt[i] = c; return h('tr', {}, h('th', {}, q.navn), h('td', {}, q.papir), c); }));
    this.tegnB.hidden = !!r.opp || !(Math.abs(r.Mm) > 0); this._figur(r); this.egenT.textContent = `Ta med egenvekta (${vekt(W / 9.81)})`; const vesentlig = !r.o.egen && r.S > 0 && W > .04 * r.S, u = r.bruk; this.dom.className = 'dom' + (u >= 1 ? ' ryker' : u > .5 ? ' naer' : '');
    fyll(this.dom, r.tipper ? [O?.slapp ? `Den tippet, for støtte ${r.A < 0 ? 'A' : 'B'} kan bare dytte opp. ` : `Støtte ${r.A < 0 ? 'A' : 'B'} må dra nedover, ellers tipper den. `, h('button.lenke', { onclick: () => this.endre({ holder: 1 }, true) }, 'La støttene holde igjen')] : r.opp ? ['Støtte ', r.A < 0 ? 'A' : 'B', ' holder igjen. ', h('button.lenke', { onclick: () => this.endre({ holder: undefined }, true) }, 'La den ligge løst')] : u >= 1 ? h('b', {}, `Den ${r.m.fy ? 'gir etter' : 'ryker'}. `) : null, r.tipper ? null : r.opp && u < 1 ? ` Bruker ${Math.max(1, Math.round(u * 100))} % av det ${r.m.navn.replace(/^./, c => c.toLowerCase())} tåler.` : u >= 1 ? `Spenningen er ${tall(u, 2)} ganger det ${r.m.navn.replace(/^./, c => c.toLowerCase())} tåler.` : [h('b', {}, `Bruker ${Math.max(1, Math.round(u * 100))} % `), `av det ${r.m.navn.replace(/^./, c => c.toLowerCase())} tåler.`], vesentlig ? ` Egenvekta er ikke med, og den er ${Math.round(W / (r.S || 1) * 100)} % av lasten. Kryss av for å ta den med.` : '');
    fyll(this.steg, E.steg(r).map(([t, L]) => [h('h4', {}, t), h('div.steg', {}, L.map(s => h('p', {}, nb(s))))]));
  }
  async kopier() { const s = E.somTekst(this.r); let ok = false; try { await navigator.clipboard.writeText(s); ok = true; } catch { const t = h('textarea', { value: s }); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* da får du lese den */ } t.remove(); } this.kop.textContent = ok ? 'Kopiert' : 'Fikk ikke kopiert'; setTimeout(() => { this.kop.textContent = 'Kopier'; }, 1800); }
}

// Et ytre moment på bordet: en buet pil rundt punktet, og hvor stort det er
export function tegnMoment(x, S, T, r, t) {
  if (!t || !t.vri) return; const c = Math.cos(t.a), s = Math.sin(t.a); r.Y.forEach((l, i) => { const v = t.vri[i]; if (!v) return; const [X, Y] = S([t.x + c * v.x - s * v.y, t.y + s * v.x + c * v.y]), k = Math.abs(S([1, 0])[0] - S([0, 0])[0]) * r.o.L, R = Math.max(14, Math.min(26, k * .05)), p_ = R / 26 * 3 + 6, vei = l.M > 0 ? -1 : 1, a0 = -Math.PI / 2 - vei * 2, a1 = -Math.PI / 2 + vei * 2; x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; for (const [b, f] of [[7, T.bak], [3, T.na]]) { x.strokeStyle = f; x.lineWidth = b; x.beginPath(); x.arc(X, Y, R, a0, a1, vei < 0); const p = [X + R * Math.cos(a1), Y + R * Math.sin(a1)], d = a1 + vei * Math.PI / 2; for (const u of [-1, 1]) { x.moveTo(...p); x.lineTo(p[0] - p_ * Math.cos(d + u * .55), p[1] - p_ * Math.sin(d + u * .55)); } x.stroke(); } x.font = `600 13px ${T.mono}`; x.textAlign = 'center'; const tekst = moment(Math.abs(l.M)), y = Y - R - 12; x.lineWidth = 5; x.lineJoin = 'round'; x.strokeStyle = T.bak; x.strokeText(tekst, X, y); x.fillStyle = T.tekst; x.fillText(tekst, X, y); x.restore(); });
}

// Flensene og veggen i røret, tegnet som to streker langs bjelken på bordet
export function tegnProfil(x, S, T, r, t) {
  if (!r.Pr || !t) return; const e = r.Pr.tf || r.Pr.t, h_ = r.o.h / 2 - e, L = t.bbox, c = Math.cos(t.a), s = Math.sin(t.a), P = (u, v) => S([t.x + c * u - s * v, t.y + s * u + c * v]), b = Math.max(...t.flate[0].map(p => p[0])); x.save(); x.strokeStyle = T.tekst; x.globalAlpha = .4; x.lineWidth = 1.2; for (const v of [-h_, h_]) { x.beginPath(); x.moveTo(...P(-b, v)); x.lineTo(...P(b, v)); x.stroke(); } x.restore();
}
