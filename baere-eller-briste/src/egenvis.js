// Panelet for din egen bjelke: feltene står stille mens du skriver, og bare tallene under byttes ut.
import { h } from './ui.js';
import * as E from './egenbjelke.js';
import { MATERIALER, STOFFER } from './materials.js';
import { lesLengde, vekt, tall } from './tall.js';

const fyll = (e, ...b) => { e.replaceChildren(...b.flat(3).filter(Boolean)); return e; }, mm = v => (v < 1 ? `${String(+(v * 1e3).toPrecision(5)).replace('.', ',')} mm` : `${String(+v.toPrecision(5)).replace('.', ',')} m`), nb = s => s.replace(/ ([·/+−=]) /g, '\u00a0$1 ');

const STOTTER = [{ id: 'to', navn: 'på to støtter' }, { id: 'fast', navn: 'fast i veggen' }];

export class Egenpanel {
  constructor(app, valg) {
    this.app = app; this.valg = valg; this.o = null; this.ut = h('tbody'); this.dom = h('p.dom', { 'aria-live': 'polite' }); this.galt = h('p.galtegen', { role: 'alert', hidden: true }); this.steg = h('div.stegegen'); this.laster = h('div.lastliste'); this.rot = null;
    this.slippB = h('button.hoved', { onclick: () => { const O = app.regnO; if (!O) return; if (O.slapp) { app.spol(); O.slapp = false; app.diagramId = null; app.ui.visRegn(O); } else app.regnSlipp(); } }, 'Slipp og se');
  }
  // Endret noe: regn på nytt med en gang, og bygg bordet på nytt når du tar en pause
  endre(n = {}, straks = false) { Object.assign(this.o, n); const f = E.feil(this.o); this.galt.hidden = !f; this.galt.textContent = f || ''; this.slippB.disabled = !!f; this.tabell.classList.toggle('gammel', !!f); clearTimeout(this._t); if (!f) { this.tall(E.regn(this.o)); this._t = setTimeout(() => this.app.regnEgen(this.o, true), straks ? 0 : 260); } }
  felt(navn, verdi, les, sett) { const i = h('input', { type: 'text', autocomplete: 'off', value: verdi, 'aria-label': navn, onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }, oninput: () => { const v = les(i.value); i.setAttribute('aria-invalid', String(v === null)); if (v !== null) sett(v, i.value); } }); return h('label.maalfelt', {}, h('span', {}, navn), i); }
  bygg() {
    const { app, o } = this, null0 = s => (/^\s*0+([.,]0+)?\s*(mm|cm|m)?\s*$/.test(s) ? 0 : lesLengde(s)); this.stott = h('div.par', {}); const st = () => fyll(this.stott, o.stotte === 'to' && [this.felt('Støtte A', mm(o.a), null0, a => this.endre({ a })), this.felt('Støtte B', mm(o.c), lesLengde, c => this.endre({ c }))]);
    let F0 = null; const L = this.felt('Lengde', mm(o.L), lesLengde, v => { const f = F0 || o, bak = Math.abs(f.c - f.L) < 1e-9; this.endre({ L: v, laster: f.laster.map(l => ({ ...l, x: Math.min(v, l.x) })), a: f.a < v * .9 ? f.a : 0, c: bak || f.c > v ? v : f.c }); st(); this.lastene(); }); L.lastChild.onfocus = () => { F0 = { ...o, laster: o.laster.map(l => ({ ...l })) }; }; /* mens du skriver «800» er lengden innom 8 og 80, og da skal ikke lastene flytte seg for godt */
    st(); this.lastene(); this.egenT = h('span'); const q = this.felt('Jevnt fordelt last', o.q ? `${tall(o.q, 4)} N/m` : '0 N/m', E.lesLast, v => this.endre({ q: v })), egen = h('label.brytegen', {}, h('input', { type: 'checkbox', checked: o.egen, onchange: e => this.endre({ egen: e.target.checked }, true) }), this.egenT);
    this.tabell = h('table.papir', {}, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Papiret'), h('th', {}, 'Bordet'))), this.ut);
    return [this.valg(), h('p.svak', {}, 'Skriv inn målene, så regnes den ut med en gang. Slipp den etterpå, og se om bordet er enig med papiret.'),
      app.ui._valgrad('Bjelken er', STOTTER, STOTTER.find(x => x.id === o.stotte), v => { this.endre({ stotte: v.id, ...(v.id === 'to' && !(o.c > o.a) ? { a: 0, c: o.L } : {}) }, true); st(); }),
      h('div.par', {}, L, h('label.maalfelt', {}, h('span', {}, 'Materiale'), h('select', { 'aria-label': 'Materiale', onchange: e => this.endre({ mat: e.target.value }, true) }, ...STOFFER.map(m => h('option', { value: m, selected: m === o.mat }, MATERIALER[m].navn)))), this.felt('Høyde h', mm(o.h), lesLengde, v => this.endre({ h: v })), this.felt('Tykkelse b', mm(o.b), lesLengde, v => this.endre({ b: v }))), this.stott,
      h('div.lastdel', {}, h('h3', {}, 'Laster'), this.laster, h('div.par', {}, q)), egen, this.galt, this.tabell, h('details', {}, h('summary', {}, 'Vis utregningen'), this.steg), h('div.knapper', {}, this.dom, this.kop = h('button.vanlig', { onclick: () => this.kopier() }, 'Kopier'), this.slippB)];
  }
  lastene() {
    const { o } = this, R = o.laster.map((l, i) => h('div.lastrad', {}, this.felt(`Last ${i + 1}`, l.s || `${tall(l.F, 4)} N`, E.lesKraft, (F, s) => { l.F = F; l.s = s; this.endre(); }), this.felt('Fra venstre ende', mm(l.x), s => (/^\s*0+\s*(mm|cm|m)?\s*$/.test(s) ? 0 : lesLengde(s)), x => { l.x = x; this.endre(); }), h('button.ikknapp', { 'aria-label': `Fjern last ${i + 1}`, title: 'Fjern lasten', onclick: () => { o.laster.splice(i, 1); this.lastene(); this.endre({}, true); } }, '×')));
    fyll(this.laster, R, o.laster.length < E.MAKS && h('button.lenke', { onclick: () => { o.laster.push({ F: 98.1, s: '10 kg', x: +(o.L * [.5, .75, .25, 1][o.laster.length % 4]).toPrecision(3) }); this.lastene(); this.endre({}, true); } }, 'Legg til en last'));
  }
  // O er oppgaven appen har på bordet
  vis(O, e) {
    this.O = O; if (!this.rot || this.rot !== e || e.dataset.egen !== '1') { this.o = O.egen; fyll(e, this.bygg()); e.dataset.egen = '1'; this.rot = e; e.scrollTop = 0; } this.tall(O.r); this.slippB.textContent = O.slapp ? 'Spol tilbake' : 'Slipp og se';
  }
  tall(r) {
    const O = this.O, W = E.tyngde({ ...r.o, egen: true }) * r.o.L, maalt = O && O.r === r; this.r = r; this.app.ui._maalt = []; const rader = maalt ? O.sporsmal : E.bord(r.o).rader;
    fyll(this.ut, rader.map((q, i) => { const c = h('td', {}, h('b', {}, maalt && q.maalt || (q.maaling ? '–' : ''))); if (maalt) this.app.ui._maalt[i] = c; return h('tr', {}, h('th', {}, q.navn), h('td', {}, q.papir), c); }));
    this.egenT.textContent = `Ta med egenvekta (${vekt(W / 9.81)})`; const vesentlig = !r.o.egen && W > .04 * (r.S || 1), u = r.bruk; this.dom.className = 'dom' + (u >= 1 ? ' ryker' : u > .5 ? ' naer' : '');
    fyll(this.dom, r.tipper ? 'Den tipper. Støtten i den ene enden måtte ha holdt igjen.' : u >= 1 ? h('b', {}, `Den ${r.m.fy ? 'gir etter' : 'ryker'}. `) : null, r.tipper ? null : u >= 1 ? `Spenningen er ${tall(u, 2)} ganger det ${r.m.navn.toLowerCase()} tåler.` : [h('b', {}, `Bruker ${Math.max(1, Math.round(u * 100))} % `), `av det ${r.m.navn.toLowerCase()} tåler.`], vesentlig ? ' Bordet har alltid med egenvekta, og her betyr den noe.' : '');
    fyll(this.steg, E.steg(r).map(([t, L]) => [h('h4', {}, t), h('div.steg', {}, L.map(s => h('p', {}, nb(s))))]));
  }
  async kopier() { const s = E.somTekst(this.r); let ok = false; try { await navigator.clipboard.writeText(s); ok = true; } catch { const t = h('textarea', { value: s }); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* da får du lese den */ } t.remove(); } this.kop.textContent = ok ? 'Kopiert' : 'Fikk ikke kopiert'; setTimeout(() => { this.kop.textContent = 'Kopier'; }, 1800); }
}
