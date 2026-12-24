// Alt rundt lerretet: skinnen, valgene, transporten, fargestripa, filteret, kortene og panelene.
// UI kjenner bare til `app`. Det som endrer seg ofte, går gjennom bilde(). Resten bygges på nytt når noe er valgt.
import { ikon } from './ikoner.js';
import { GRUPPER, NAVN, HJELP, gruppeFor, harBredde } from './tools.js';
import { MATERIALER } from './materials.js';
import { STORRELSER, TYNGDE, TYKKELSER, FORSOK, storrelseFor } from './benk.js';
import { lengde, vekt, kraft, moment, mpa, prosent, med, lesKg, tall } from './tall.js';

// h('button.klasse', { onclick }, 'tekst', node …). Tekst blir alltid tekst, aldri HTML. Ikoner lages med ik().
export function h(sel, o = {}, ...barn) {
  if (typeof o !== 'object' || o === null || o.nodeType || Array.isArray(o)) { barn.unshift(o); o = {}; } const [t, ...k] = sel.split('.'), [tag, id] = t.split('#'), e = document.createElement(tag || 'div'); if (id) e.id = id; if (k.length) e.className = k.join(' '); if (tag === 'button') e.type = 'button';
  for (const [n, v] of Object.entries(o)) if (n.startsWith('aria-') && v !== null && v !== undefined) e.setAttribute(n, String(v)); else if (v === null || v === undefined || v === false) continue; else if (n.startsWith('on')) e.addEventListener(n.slice(2), v); else if (n === 'style') for (const [p, q] of Object.entries(v)) e.style.setProperty(p, q); else if (n === 'class') { if (v) e.classList.add(...v.split(' ').filter(Boolean)); } else if (n in e && typeof v !== 'string' && n !== 'width' && n !== 'height') e[n] = v; else e.setAttribute(n, v === true ? '' : v);
  for (const b of barn.flat(3)) if (b !== null && b !== undefined && b !== false) e.append(b.nodeType ? b : String(b)); return e;
}
// Bytter ut innholdet, og hopper over det som mangler
const fyll = (e, ...b) => e.replaceChildren(...b.flat(3).filter(x => x !== null && x !== undefined && x !== false));
const ik = (n, s) => { const e = document.createElement('span'); e.className = 'ikon'; e.innerHTML = ikon(n, s); return e; };
const knapp = (navn, ikn, fn, o = {}) => h('button.ikknapp', { 'aria-label': navn, title: o.tips || navn, onclick: fn, ...o.o, class: o.class }, ik(ikn, o.str), o.tekst && h('span', {}, o.tekst));
export const ordmerke = () => h('span.ordmerke', {}, 'Bære eller ', h('span.brist', { 'data-t': 'briste' }, 'briste'));
const NS = 'http://www.w3.org/2000/svg', s = (t, a = {}, ...b) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...b); return e; };
const sett = (e, t) => { if (e.textContent !== t) e.textContent = t; };

export class Ui {
  constructor(app) {
    this.app = app; const rot = document.getElementById('grensesnitt'); this.rot = rot;
    rot.append(this._topp(), this._skinne(), this.valg = h('div#valg', { role: 'toolbar', 'aria-label': 'Innstillinger for verktøyet' }), this._transport(), this._stripe(), this._filter(), this.snittboks = h('aside#snitt', { hidden: true, 'aria-label': 'Kreftene i snittet' }),
      this.kort = h('div#kort', { role: 'status', 'aria-live': 'polite', hidden: true }), this.slutt = h('section#slutt', { hidden: true, 'aria-label': 'Oppdraget er klart' }), this.skuff = h('aside#skuff', { hidden: true }), this.kart = h('section#kart', { hidden: true, 'aria-label': 'Oppdrag' }));
    document.getElementById('begynn').addEventListener('click', () => app.begynn()); document.getElementById('tilbenk').addEventListener('click', () => { app.lukkAapning(); app.nyBenk(); });
  }

  // ---------- øverst ----------
  _topp() {
    const a = this.app; this.nav = h('nav', { 'aria-label': 'Hovedmeny' }, ...[['Oppdrag', () => this.visKart()], ['Fri benk', () => this.visBenk()], ['Byggverk', () => this.visByggverk()], ['Del', () => this.visDel()], ['Innstillinger', () => this.visInnst()]].map(([n, f]) => h('button', { onclick: f }, n)));
    this.opp = h('div#oppdrag', { hidden: true }); return h('header#topp', {}, h('button#hjem', { 'aria-label': 'Bære eller briste. Til åpningsbildet', onclick: () => a.visAapning() }, ordmerke()), this.opp, this.nav,
      h('div.smaa', {}, this.a1 = knapp('Angre', 'angre', () => a.angre()), this.a2 = knapp('Gjør om', 'gjorom', () => a.gjorom()), knapp('Meny', 'meny', () => this.visMeny())));
  }
  visMeny() { this._skuff('Meny', h('div.menyliste', {}, ...[['oppdrag', 'Oppdrag', () => this.visKart()], ['benk', 'Fri benk', () => this.visBenk()], ['lagre', 'Byggverk', () => this.visByggverk()], ['del', 'Del og eksporter', () => this.visDel()], ['juster', 'Innstillinger', () => this.visInnst()], ['hjelp', 'Slik virker det', () => this.visSlik()]].map(([i, n, f]) => h('button', { onclick: f }, ik(i), n)))); }

  // Oppdragslinja: hva du skal, og vekten din som en målestrek
  oppdater() { this._oppdrag(); this._verktoy(); this._valg(); this._knapper(); }
  _oppdrag() {
    const { app } = this, O = app.oppdrag; document.body.dataset.modus = app.modus; document.body.classList.toggle('harOppdrag', !!O); this.opp.hidden = !O; if (!O) { this.oppN = null; this.maalestrek = null; return; } const o = O.o;
    if (this.oppN !== o) { this.oppN = o; const maks = o.maksKg || o.mal.find(m => m.type === 'under')?.kg || null; this.maksKg = maks; const m = this.maalestrek = h('div.maalestrek', { role: 'img' }, h('i.brukt'), h('i.anslag'));
      const kg0 = app.S.w.masse(), topp = this.toppKg = maks ? Math.max(maks, kg0) : Math.max(kg0 * 1.1, (o.stjerner?.[0] || 1) * 1.6); if (maks && topp > maks * 1.01) m.append(h('s', { style: { left: `${maks / topp * 100}%` } })); if (o.stjerner) o.stjerner.forEach((kg, i) => m.append(h('b', { style: { left: `${Math.min(100, kg / topp * 100)}%` }, title: `${i ? 'Tre' : 'To'} stjerner under ${vekt(kg)}` }, ik('stjernef', 9), i ? ik('stjernef', 9) : null, i ? ik('stjernef', 9) : null, i ? null : ik('stjernef', 9))));
      fyll(this.opp, h('button.tilbake', { 'aria-label': 'Alle oppdrag', title: 'Alle oppdrag', onclick: () => this.visKart() }, ik('oppdrag', 20)), h('div.hva', {}, h('strong', {}, o.navn), h('p', {}, o.tekst), h('ul.delmal', {})), h('div.budsjett', {}, this.vektT = h('output'), m), h('button.hint', { onclick: () => app.hint() }, 'Hint')); this.delmal = this.opp.querySelector('.delmal'); this.delN = ''; }
    this.vekten();
  }
  vekten() {
    const { app } = this; if (!this.maalestrek) return; const kg = app.S.w.masse(), til = app.anslag && app.modus !== 'gar' ? app.anslag : 0, m = this.maksKg, t = `${vekt(kg + til)}${m ? ' av ' + vekt(m) : ''}`; if (this._vt === t + kg) return; this._vt = t + kg; sett(this.vektT, t); const over = m && kg + til > m * 1.0005;
    this.maalestrek.style.setProperty('--brukt', Math.min(1, kg / this.toppKg)); this.maalestrek.style.setProperty('--anslag', Math.min(1, (kg + til) / this.toppKg)); this.opp.classList.toggle('over', !!over); this.maalestrek.setAttribute('aria-label', `Brukt ${t}`);
  }
  visDelmal(d) { if (!this.delmal) return; const n = JSON.stringify(d?.map(q => [q.tekst, q.ok, q.verdi]) || ''); if (n === this.delN) return; this.delN = n; this.opp.classList.toggle('gaar', !!d?.length); fyll(this.delmal, ...(d || []).map(q => h('li', { class: q.ok ? 'ok' : '' }, ik(q.ok ? 'klar' : 'sirkel', 14), h('span', {}, q.tekst), q.verdi && h('output', {}, q.verdi)))); }

  // ---------- verktøyskinnen ----------
  _skinne() { const { app } = this; this.gr = {}; return h('div#skinne', { role: 'toolbar', 'aria-label': 'Verktøy', 'aria-orientation': 'vertical' }, ...GRUPPER.map((g, i) => (this.gr[g.id] = h('button', { 'aria-label': `${g.navn} (${i + 1})`, title: `${g.navn}  ${i + 1}`, onclick: () => app.velgGruppe(g.id) }, ik(g.id), h('span', {}, g.navn), h('kbd', {}, String(i + 1)))))); }
  _verktoy() { const { app } = this, g = gruppeFor(app.verktoy); for (const q of GRUPPER) { const b = this.gr[q.id], v = app.sist[q.id], lov = q.v.some(x => app.lov(x)); b.hidden = !lov; b.setAttribute('aria-pressed', q === g); const n = q.id === 'hand' ? 'hand' : v; if (b.dataset.i !== n) { b.dataset.i = n; b.querySelector('.ikon').innerHTML = ikon(n); } } }

  // Undervalg og innstillinger for verktøyet som er i hånda
  _valg() {
    const { app } = this, v = app.verktoy, g = gruppeFor(v), D = [], valgt = v === 'hand' && app.modus !== 'gar' && app.valgt; if (this._drar) return;
    if (g.v.length > 1) D.push(h('div.under', { role: 'group', 'aria-label': g.navn }, ...g.v.filter(x => app.lov(x)).map(x => h('button.ikknapp', { 'aria-pressed': x === v, 'aria-label': NAVN[x], title: `${NAVN[x]}. ${HJELP[x]}`, onclick: () => app.velgVerktoy(x) }, ik(x), h('span', {}, NAVN[x])))));
    if (g.id === 'tegn') D.push(this._matknapp(), app.lov('egen') && h('button.ikknapp.egen', { 'aria-pressed': app.egen, 'aria-label': 'Egen del', title: app.egen ? 'Det du tegner, blir en egen del' : 'Det du tegner, smelter sammen med det samme materialet', onclick: () => { app.egen = !app.egen; this._valg(); } }, ik(app.egen ? 'egen' : 'smelt')));
    if (harBredde(v)) D.push(this._bredde(v));
    if (v === 'lodd' || v === 'kule' || v === 'bil') D.push(this._kg()); if (v === 'bil') D.push(h('button.ikknapp', { 'aria-label': 'Snu bilen', title: 'Snu bilen', onclick: () => { app.bilfart *= -1; this._valg(); app.rordBilde(); } }, ik(app.bilfart > 0 ? 'fram' : 'tilbake')));
    if (v === 'presse') D.push(this._presse());
    if (v === 'hand') { if (valgt) D.push(this._valgt()); else D.push(h('p.tips', {}, app.modus === 'gar' ? 'Ta tak i noe og dra.' : 'Trykk på noe for å velge det. Dra for å flytte.')); } else if (g.id === 'fest' || g.id === 'maal') D.push(h('p.tips', {}, v === 'foler' && app.folere.length ? h('button.lenke', { onclick: () => { app.folere = []; app.rordBilde(); this._valg(); } }, 'Fjern målepunktene') : HJELP[v]));
    fyll(this.valg, ...D.filter(Boolean)); this.valg.dataset.g = g.id;
  }
  _matknapp() {
    const { app } = this, liste = app.materialer(), n = app.mat === 'fast' ? { navn: 'Fast grunn', farge: '#6b665e' } : MATERIALER[app.mat]; if (liste.length < 2) return h('span.matvis', {}, h('i.prove', { style: { '--f': n.farge } }), n.navn);
    return h('button.matvis', { 'aria-haspopup': 'true', onclick: e => this._sprett(e.currentTarget, h('div.matliste', { role: 'listbox', 'aria-label': 'Materiale' }, ...liste.map(m => { const q = m === 'fast' ? { navn: 'Fast grunn', farge: '#6b665e' } : MATERIALER[m]; return h('button', { role: 'option', 'aria-selected': m === app.mat, onclick: () => { app.velgMat(m); this._sprettLukk(); } }, h('i.prove', { style: { '--f': q.farge } }), h('span', {}, q.navn), h('small', {}, m === 'fast' ? 'rører seg ikke' : `tåler ${mpa(q.fy || q.ft)}`)); }))) }, h('i.prove', { style: { '--f': n.farge } }), h('span', {}, n.navn), ik('ned', 14));
  }
  _bredde(v) {
    const { app } = this, [a, b] = app.breddeGrenser(v), til = x => a * (b / a) ** x, fra = y => Math.log(y / a) / Math.log(b / a), ut = h('output', {}, lengde(app.bredde(v))), i = h('input', { type: 'range', min: 0, max: 1, step: .01, value: String(fra(app.bredde(v))), 'aria-label': v === 'hull' ? 'Diameter' : 'Bredde', oninput: e => { app.settBredde(v, til(+e.target.value)); sett(ut, lengde(app.bredde(v))); } }); this.breddeUt = { v, ut, i, fra }; return h('label.bredde', {}, h('span', {}, v === 'hull' ? 'Ø' : 'Bredde'), i, ut);
  }
  breddeEndret(v) { const b = this.breddeUt; if (b?.v === v && b.ut.isConnected) { sett(b.ut, lengde(this.app.bredde(v))); b.i.value = b.fra(this.app.bredde(v)); } }
  _kg() {
    const { app } = this, L = app.kgliste(), egen = !L.includes(app.kg), inn = h('input.kgfelt', { type: 'text', inputmode: 'decimal', 'aria-label': 'Egen vekt', placeholder: 'fritt', value: egen ? vekt(app.kg) : '', onchange: e => { const k = lesKg(e.target.value); if (k) { app.kg = k; this._valg(); app.rordBilde(); } else e.target.value = ''; }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); e.stopPropagation(); } });
    return h('div.kgvalg', { role: 'group', 'aria-label': 'Vekt' }, ...L.map(k => h('button', { 'aria-pressed': k === app.kg, onclick: () => { app.kg = k; this._valg(); app.rordBilde(); } }, vekt(k))), inn);
  }
  _presse() { const { app } = this, H = app.S.w.handkraft, L = [1, 4, 20, 100].map(m => +(H * m).toPrecision(1)); if (!L.includes(app.pressekraft)) app.pressekraft = L[1]; return h('div.kgvalg', { role: 'group', 'aria-label': 'Største kraft' }, h('span.til', {}, 'Opp til'), ...L.map(k => h('button', { 'aria-pressed': k === app.pressekraft, onclick: () => { app.pressekraft = k; this._valg(); } }, kraft(k).replace(',00', '').replace(/,0(?=\D)/, '')))); }
  _valgt() {
    const { app } = this, T = app.valgteTing(), t = T[0]; if (app.valgt.ledd !== undefined) { const l = app.S.w.ledd[app.valgt.ledd]; return l ? h('div.valgt', {}, h('strong', {}, NAVN[l.type]), knapp('Fjern', 'slett', () => app.slettValgt())) : null; } if (!t) return null; const del = t.type === 'del';
    const navn = del ? t.mat.navn : { fast: 'Fast grunn', lodd: 'Lodd', kule: 'Kule', presse: 'Presse', kasse: 'Lastebil' }[t.type] || 'Ting', kg = t.bilkg || t.kg;
    return h('div.valgt', {}, h('strong', {}, navn), t.type !== 'fast' && t.type !== 'presse' && h('output', {}, vekt(kg)), del && h('small', {}, `${lengde(t.t)} tykk`), knapp('Drei mot klokka (Q)', 'dreiv', () => app.dreiValgt(1)), knapp('Drei med klokka (E)', 'dreih', () => app.dreiValgt(-1)), app.lov('kopi') && knapp('Lag en kopi (Ctrl+D)', 'kopi', () => app.kopierValgt()), del && knapp('Lag fil av delen', 'fil', () => this.visDel(t)), knapp('Fjern (Delete)', 'slett', () => app.slettValgt()));
  }
  _sprett(ved, innhold) { if (this.sprettet) { const samme = this.sprettVed === ved; this._sprettLukk(); if (samme) return; } this.sprettVed = ved; const r = ved.getBoundingClientRect(), e = this.sprettet = h('div#sprett', {}, innhold); this.rot.append(e); const b = e.getBoundingClientRect(), x = Math.max(8, Math.min(innerWidth - b.width - 8, r.left)), oppe = r.top > innerHeight / 2; e.style.left = x + 'px'; if (oppe) e.style.bottom = innerHeight - r.top + 6 + 'px'; else e.style.top = r.bottom + 6 + 'px'; setTimeout(() => (e.querySelector('[aria-selected=true]') || e.querySelector('button'))?.focus({ preventScroll: true }), 0); }
  _sprettLukk() { this.sprettet?.remove(); this.sprettet = null; }

  // ---------- transporten ----------
  _transport() {
    const { app } = this; return h('div#transport', { role: 'toolbar', 'aria-label': 'Tid' }, h('div.angre', {}, this.b1 = knapp('Angre (Ctrl+Z)', 'angre', () => app.angre()), this.b2 = knapp('Gjør om (Ctrl+Y)', 'gjorom', () => app.gjorom())),
      this.bSpol = knapp('Spol tilbake (R)', 'spol', () => app.spol()), this.bSlipp = h('button#slipp', { onclick: () => app.slippEllerPause(), title: 'Mellomrom' }, ik('slipp', 18), h('span', {}, 'Slipp')), this.bSakte = h('button.ikknapp.sakte', { 'aria-pressed': 'false', 'aria-label': 'Sakte film', title: 'Sakte film', onclick: () => app.sakteFilm() }, h('span', {}, '¼×')));
  }
  _knapper() {
    const { app } = this, g = app.modus === 'gar', S = app.S; if (this._gk !== g) { this._gk = g; this.bSlipp.querySelector('.ikon').innerHTML = ikon(g ? 'pause' : 'slipp', 18); sett(this.bSlipp.lastChild, g ? 'Pause' : 'Slipp'); } const f = app.modus === 'pause'; if (!g) sett(this.bSlipp.lastChild, f ? 'Fortsett' : 'Slipp');
    this.bSpol.disabled = app.modus === 'bygger'; this.bSlipp.classList.toggle('puls', app.modus === 'bygger' && !!app.oppdrag && !Object.keys(app.framgang).length && S.fortid.length > 0); this.bSakte.setAttribute('aria-pressed', app.sakte); for (const b of [this.b1, this.a1]) b.disabled = !S.fortid.length; for (const b of [this.b2, this.a2]) b.disabled = !S.framtid.length;
  }

  // ---------- fargestripa ----------
  _stripe() {
    this.str = { c: h('canvas', { width: 1, height: 256 }), merker: h('div.merker'), m: h('div.markor', { hidden: true }, h('output'), h('small')) };
    return h('div#stripe', {}, this.bVis = h('button#visknapp', { 'aria-haspopup': 'true', 'aria-label': 'Visning', title: 'Visning', onclick: () => this.visVisning() }, ik('oye'), h('span', {}, 'Farger')), h('div.stripe', { role: 'img', 'aria-label': 'Fargeskala fra ingen spenning til brudd' }, this.str.merker, this.str.c, this.str.m));
  }
  visStripe(mest) { // mest: { t, s, bruk } eller null
    const { app } = this, st = this.str, o = app.o, strekk = o.visning === 'strekk', mat = mest?.t.mat || app.S.w.ting.find(t => t.type === 'del')?.mat || MATERIALER[app.mat] || MATERIALER.akryl, key = [o.filter.toFixed(3), o.natrium, o.visning, mat.id, o.tema, st.c.clientHeight].join();
    if (key !== this._sk) {
      const H = Math.max(64, Math.round(st.c.clientHeight * Math.min(2, devicePixelRatio || 1))); if (st.c.height !== H) st.c.height = H; if (st.c.width !== 4) st.c.width = 4; try { app.r?.legend(st.c, { ...o, orden: mat.orden, mat }); } catch { /* stripa er ikke viktig nok til å stoppe */ } const k2 = [o.visning, mat.id].join(); this._sk = key;
      if (k2 !== this._sk2) { this._sk2 = k2; const top = mat.fy || mat.ft, rent = v => String(+(v / 1e6).toPrecision(3)).replace('.', ','), st1 = [1, 2, 2.5, 5, 10].map(q => q * 10 ** Math.floor(Math.log10(top / 4))).find(q => top / q < 4.6), L = strekk ? [[1, rent(mat.ft), 'strekk'], [.75, ''], [.5, '0'], [.25, ''], [0, '−' + rent(mat.fc), 'trykk']] : [[1, rent(top), 'MPa'], ...[4, 3, 2, 1].filter(i => i * st1 < top * .93).map(i => [i * st1 / top, rent(i * st1)]), [0, '0']]; fyll(st.merker, ...L.map(([p, t, u]) => h('span', { style: { bottom: `${p * 100}%` }, class: u ? 'ende' : '' }, h('b', {}, t), u && h('small', {}, u)))); sett(this.bVis.lastChild, { lys: 'Farger', strekk: 'Strekk', bruk: 'Bruk' }[o.visning]); }
    }
    if (!mest || !(mest.bruk > .004)) { if (!st.m.hidden) { st.m.hidden = true; for (const e of st.merker.children) e.style.opacity = 1; } return; } st.m.hidden = false; const p = strekk ? .5 + .5 * Math.max(-1, Math.min(1, mest.sig > 0 ? mest.sig / mat.ft : mest.sig / mat.fc)) : Math.min(1, mest.bruk); st.m.style.transform = `translateY(${-p * st.c.clientHeight}px)`;
    const naa = performance.now(); if (naa - (this._st || 0) > 90) { this._st = naa; sett(st.m.firstChild, prosent(Math.min(9.99, mest.bruk))); sett(st.m.lastChild, mpa(Math.abs(mest.sig))); for (const e of st.merker.children) e.style.opacity = Math.abs(parseFloat(e.style.bottom) / 100 - p) * st.c.clientHeight < 27 ? 0 : 1; st.m.classList.toggle('fare', mest.bruk > .85); }
  }
  visVisning() {
    const { app } = this, o = app.o, V = [['lys', 'Farger', 'Som i et ekte polariskop'], ['strekk', 'Strekk og trykk', 'Varmt er strekk, kaldt er trykk'], ['bruk', 'Utnyttelse', 'Hvor nær brudd hvert sted er']];
    const br = (n, v, fn) => h('label.bryter', {}, h('span', {}, n), h('input', { type: 'checkbox', role: 'switch', checked: v, onchange: e => fn(e.target.checked) })), ut = h('output', {}, app.ganger()), g = this.gangerUt = ut;
    this._sprett(this.bVis, h('div.visvalg', {}, h('div', { role: 'radiogroup', 'aria-label': 'Visning' }, ...V.map(([id, n, t]) => h('button.radio', { role: 'radio', 'aria-checked': o.visning === id, onclick: e => { app.settO({ visning: id }); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-checked', b === e.currentTarget); } }, h('strong', {}, n), h('small', {}, t)))),
      br('Kraftlinjer', o.kraftlinjer, v => app.settO({ kraftlinjer: v })), br('Krefter', app.krefter, v => { app.krefter = v; app.rordBilde(); }), h('label.glid', {}, h('span', {}, 'Bøyning'), h('input', { type: 'range', min: 0, max: 3, step: .05, value: String(app.forstorr), 'aria-label': 'Hvor mye bøyningen overdrives', oninput: e => app.settForstorr(+e.target.value) }), g)));
  }

  // ---------- filteret ----------
  _filter() {
    const { app } = this, R = 108, C = 112, P = (r, v) => { const a = v * Math.PI / 180; return [C - r * Math.cos(a), C - r * Math.sin(a)]; }, svg = s('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }), kv = r => `M${C - r} 120V${C}A${r} ${r} 0 0 1 ${C} ${C - r}H120V120z`; let t = '', T = ''; for (let v = 0; v <= 90; v += 3) { const lang = v % 15 === 0, [a, b] = P(R - 5, v), [c, d] = P(lang ? R - 15 : R - 10, v); (lang ? (T += `M${a} ${b}L${c} ${d}`) : (t += `M${a} ${b}L${c} ${d}`)); }
    const klipp = s('clipPath', { id: 'fk' }, s('path', { d: kv(R - 22) })); let l = ''; for (let i = -16; i <= 16; i++) l += `M${C + i * 7} ${C - 130}V${C + 130}`;
    this.fi = { svg, skive: s('path', { d: kv(R - 22), class: 'skive' }), linjer: s('path', { d: l, class: 'linjer' }), viser: s('path', { d: `M${C - R + 34} ${C}H${C - R + 12}`, class: 'viser' }), grep: s('path', { d: `M${C - R + 14} ${C}l-13 -6.5v13z`, class: 'grep' }) };
    const g = s('g', { 'clip-path': 'url(#fk)' }, this.fi.skive, this.fi.linjer); this.fi.vis = s('g', {}, this.fi.viser, this.fi.grep); svg.append(s('defs', {}, klipp), s('path', { d: kv(R), class: 'plate' }), s('path', { d: t, class: 'fin' }), s('path', { d: T, class: 'grov' }), g, s('path', { d: `M${C - R + 22} 120V${C}A${R - 22} ${R - 22} 0 0 1 ${C} ${C - R + 22}H120`, class: 'ring' }), this.fi.vis);
    const e = this.filt = h('div#filter', { tabindex: 0, role: 'slider', 'aria-label': 'Polarisasjonsfilter', 'aria-valuemin': 0, 'aria-valuemax': 90, title: 'Vri filteret. Dobbelttrykk bytter mellom mørkt og lyst.' }); e.append(svg, this.fi.tall = h('output'), h('span.navn', {}, 'Filter'));
    this.lampe = h('button#lampe', { 'aria-pressed': 'false', 'aria-label': 'Natriumlampe', title: 'Natriumlampe: ett gult lys i stedet for hvitt', onclick: () => app.settO({ natrium: !app.o.natrium }) }, ik('lampe', 20));
    const v = p => { const b = e.getBoundingClientRect(); return Math.atan2(b.bottom - b.height / 15 - p.clientY, b.right - b.width / 15 - p.clientX) * 57.29578; }; let d = null, sist = 0;
    e.addEventListener('pointerdown', p => { if (p.button) return; e.setPointerCapture(p.pointerId); e.classList.add('drar'); const naa = performance.now(); if (naa - sist < 320) { sist = 0; d = null; app.vriTil(app.vinkel > 45 ? 0 : 90); return; } sist = naa; d = { v: v(p), start: app.vinkel, t: naa, f: 0, x: p.clientX, y: p.clientY }; app.vriStopp(); p.preventDefault(); });
    e.addEventListener('pointermove', p => { if (!d) return; const q = v(p), naa = performance.now(), dv = q - d.v, dt = Math.max(1, naa - d.t); if (Math.hypot(p.clientX - d.x, p.clientY - d.y) > 4) sist = 0; d.f = d.f * .7 + dv / dt * .3; d.v = q; d.t = naa; app.vri(app.vinkel + dv); });
    const ferdig = () => { e.classList.remove('drar'); if (d) app.vriSlipp(performance.now() - d.t > 60 ? 0 : d.f * 1000); d = null; }; e.addEventListener('pointerup', ferdig); e.addEventListener('pointercancel', ferdig);
    e.addEventListener('keydown', p => { const q = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 15, PageDown: -15 }[p.key]; if (q) { app.vriTil(Math.max(0, Math.min(90, Math.round(app.vinkel / 5) * 5 + q))); p.preventDefault(); p.stopPropagation(); } if (p.key === 'Enter') { app.vriTil(app.vinkel > 45 ? 0 : 90); p.stopPropagation(); } });
    return h('div#filterplass', {}, e, this.lampe);
  }
  visFilter(v, L, natrium) { const n = [v.toFixed(2), natrium].join(); if (n === this._fv) return; this._fv = n; const f = this.fi, a = [16, 14, 12], b = natrium ? [255, 186, 48] : [247, 240, 224]; f.vis.setAttribute('transform', `rotate(${v} 112 112)`); f.linjer.setAttribute('transform', `rotate(${v} 112 112)`); f.skive.style.fill = `rgb(${a.map((q, i) => Math.round(q + (b[i] - q) * Math.min(1, .06 + .94 * L))).join()})`; f.linjer.style.stroke = L > .45 ? 'rgba(30,20,5,.34)' : 'rgba(255,232,190,.26)'; sett(f.tall, `${Math.round(v)}°`); f.tall.classList.toggle('lys', L > .45); this.filt.setAttribute('aria-valuenow', Math.round(v)); this.lampe.setAttribute('aria-pressed', natrium); }

  // ---------- snittet ----------
  visSnitt(r, info) { // r: { N, V, M, s0, s1, side } i pascal og newton
    const e = this.snittboks; if (!r) { if (!e.hidden) e.hidden = true; return; } if (e.hidden || !this.sn) { e.hidden = false; const rad = (b, n) => { const v = h('output'), t = h('small'); return [h('div.rad3', {}, h('b', {}, b), v, t), v, t]; }; this.sn = { N: rad('N'), V: rad('V'), M: rad('M'), t: h('p'), s: h('p.s'), g: h('canvas', { width: 520, height: 216, role: 'img', 'aria-label': 'Spenningen over snittet' }) }; fyll(e, h('header', {}, h('strong', {}, 'Snitt'), this.sn.t, knapp('Lukk snittet', 'lukk', () => { this.app.snitt = null; this.app.rordBilde(); this.visSnitt(null); }, { str: 18 })), this.sn.N[0], this.sn.V[0], this.sn.M[0], this.sn.g, this.sn.s); }
    const naa = performance.now(); if (naa - (this._snt || 0) < 90) return; this._snt = naa; const q = this.sn; sett(q.t, info); if (r.tom) { for (const k of 'NVM') { sett(q[k][1], '–'); sett(q[k][2], ''); } sett(q.s, 'Slipp, så får du tallene.'); q.g.hidden = true; return; } q.g.hidden = false; this._kurve(q.g, r);
    sett(q.N[1], med(r.N, kraft)); sett(q.N[2], Math.abs(r.N) < r.liten ? '' : r.N > 0 ? 'strekk' : 'trykk'); sett(q.V[1], med(r.V, kraft)); sett(q.V[2], Math.abs(r.V) < r.liten ? '' : r.V > 0 ? 'dreier med klokka' : 'dreier mot klokka'); sett(q.M[1], med(r.M, moment)); sett(q.M[2], Math.abs(r.M) < r.litenM ? '' : `strekk ${r.M > 0 ? r.side[0] : r.side[1]}`); sett(q.s, 'Hel linje: strekk og trykk på tvers av snittet. Stiplet: skjær langs det. MPa.');
  }

  // Spenningen over snittet, stort og rolig: snittet står loddrett, normalspenningen går ut til siden, skjærspenningen er stiplet
  _kurve(c, r) {
    const x = c.getContext('2d'), s = getComputedStyle(c), B = c.width, H = c.height, lys = this.app.o.tema === 'lys', F = lys ? ['#c8380c', '#0c4da2'] : ['#ff8a3c', '#7cc4ff'], P = r.pts; if (this._ks !== undefined) { let m = 0; for (const p of P) m = Math.max(m, Math.abs(p.sn), Math.abs(p.st)); this._ks += (m - this._ks) * .3; } else this._ks = Math.max(...P.map(p => Math.abs(p.sn)), 1); const k = (B / 2 - 84) / (this._ks || 1), X = v => B / 2 + v * k, Y = q => 14 + (q - r.q0) / (r.q1 - r.q0) * (H - 28); x.clearRect(0, 0, B, H);
    for (const [i, f] of F.entries()) { x.fillStyle = f; x.globalAlpha = .22; x.beginPath(); x.moveTo(X(0), Y(P[0].q)); for (const p of P) x.lineTo(X(i ? Math.min(0, p.sn) : Math.max(0, p.sn)), Y(p.q)); x.lineTo(X(0), Y(P[P.length - 1].q)); x.fill(); x.globalAlpha = 1; x.strokeStyle = f; x.lineWidth = 3; x.beginPath(); let paa = false; for (const p of P) if ((p.sn > 0) === !i) { paa ? x.lineTo(X(p.sn), Y(p.q)) : x.moveTo(X(p.sn), Y(p.q)); paa = true; } else paa = false; x.stroke(); }
    x.strokeStyle = s.color; x.lineWidth = 2; x.beginPath(); x.moveTo(X(0), 8); x.lineTo(X(0), H - 8); x.stroke(); x.setLineDash([5, 6]); x.lineWidth = 2; x.globalAlpha = .7; x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(X(-p.st), Y(p.q)) : x.moveTo(X(-p.st), Y(p.q)))); x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
    x.font = '500 21px "Martian Mono", monospace'; x.textBaseline = 'middle'; const e = [P.reduce((a, b) => (b.sn > a.sn ? b : a)), P.reduce((a, b) => (b.sn < a.sn ? b : a))]; for (const [i, p] of e.entries()) if (Math.abs(p.sn) > this._ks * .08) { x.fillStyle = F[p.sn > 0 ? 0 : 1]; x.textAlign = p.sn > 0 ? 'left' : 'right'; const y = Math.max(18, Math.min(H - 18, Y(p.q))); x.fillText(mpa(p.sn, false), X(p.sn) + (p.sn > 0 ? 10 : -10), y); void i; }
  }

  // ---------- korte beskjeder ----------
  visKort(o) { // { slag, tittel, tekst, knapper: [[navn, fn, hoved]], tid }
    const e = this.kort; clearTimeout(this._kt); if (!o) { e.hidden = true; this._kid = null; return; } e.hidden = false; e.className = o.slag || ''; this._kid = o.id || null; this.kortT = h('span', {}, o.tekst || ''); fyll(e, h('div', {}, o.tittel && h('strong', {}, o.tittel), o.tittel && ' ', this.kortT, this.mer = h('p.mer', { hidden: true })), h('div.knapper', {}, ...(o.knapper || []).map(([n, f, k]) => h('button', { class: k || '', onclick: f }, n)), !o.tid && knapp('Lukk', 'lukk', () => this.visKort(null), { str: 18 }))); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; if (o.tid) this._kt = setTimeout(() => this.visKort(null), o.tid);
  }
  si(tekst, tid = 2600) { this.visKort({ slag: 'info', tekst, tid }); }
  visMer(t) { if (!this.mer) return; this.mer.hidden = !t; sett(this.mer, t || ''); this.kort.classList.toggle('utvidet', !!t); const k = [...this.kort.querySelectorAll('.knapper button')].find(b => b.textContent === 'Hvorfor?'); if (k) k.hidden = !!t; }

  // ---------- skuffen til høyre ----------
  _skuff(tittel, ...inn) { this._sprettLukk(); this.kart.hidden = true; const e = this.skuff; this._foer ||= document.activeElement; e.hidden = false; e.setAttribute('aria-label', tittel); fyll(e, h('header', {}, h('h2', {}, tittel), knapp('Lukk', 'lukk', () => this.lukk())), h('div.inn', {}, ...inn)); e.scrollTop = 0; e.querySelector('header button').focus({ preventScroll: true }); this.app.pauseFor('skuff'); return e; }
  lukk() { const aapen = !this.skuff.hidden || !this.kart.hidden || this.sprettet; this._sprettLukk(); this.skuff.hidden = true; this.kart.hidden = true; document.body.classList.remove('iKart'); if (this._foer?.isConnected) this._foer.focus?.({ preventScroll: true }); this._foer = null; this.app.fortsettFra(); return !!aapen; }
  get opptatt() { return !this.skuff.hidden || !this.kart.hidden; }
  _valgrad(navn, liste, valgt, fn, tekst = x => x.navn, under) { const e = h('div.valgrad', { role: 'radiogroup', 'aria-label': navn }), lag = v => fyll(e, ...liste.map(x => h('button', { role: 'radio', 'aria-checked': x === v, onclick: () => { fn(x); lag(x); } }, h('span', {}, tekst(x)), under && h('small', {}, under(x))))); lag(valgt); return h('div.felt', {}, h('span.navn', {}, navn), e); }

  visBenk() {
    const { app } = this, b = app.benk, n = { st: STORRELSER.find(s => s.id === b?.st.id) || STORRELSER[1], t: b?.t || .01, ty: TYNGDE.find(t => t.id === b?.ty.id) || TYNGDE[0] }, tyk = h('div'), oppTyk = () => fyll(tyk, this._valgrad('Tykkelse', TYKKELSER[n.st.id], n.t, v => { n.t = v; }, lengde)); oppTyk();
    this._skuff('Fri benk', h('h3', {}, 'Tom benk'), this._valgrad('Størrelse', STORRELSER, n.st, v => { n.st = v; n.t = v.t; oppTyk(); }, x => x.navn, x => x.maal), tyk, this._valgrad('Tyngdekraft', TYNGDE, n.ty, v => { n.ty = v; }), h('button.hoved', { onclick: () => { this.lukk(); app.nyBenk(n); } }, 'Åpne tom benk'),
      h('h3', {}, 'Prøvebenk'), h('p.svak', {}, 'Ferdige forsøk. Slipp, se, og kutt i dem.'), h('div.forsok', {}, ...FORSOK.map(f => { const c = h('canvas', { width: 200, height: 132 }); app.mini(c, () => f.lag(), { ramme: f.ramme, id: 'f:' + f.id }); return h('button', { onclick: () => { this.lukk(); app.forsok(f); } }, c, h('strong', {}, f.navn), h('small', {}, f.tekst)); })),
      !app.oppdrag && h('div', {}, h('h3', {}, 'Lag oppdrag'), h('p.svak', {}, 'Gjør det du har på benken, om til en oppgave andre kan prøve.'), h('button.vanlig', { onclick: () => this.visLag() }, 'Lag oppdrag av scenen')));
  }

  async visByggverk() {
    const { app } = this, liste = h('div.byggliste', {}, h('p.svak', {}, 'Henter …')), felt = h('input', { type: 'text', maxlength: 40, placeholder: 'Navn', 'aria-label': 'Navn på byggverket', value: app.byggnavn || '' }), lagre = async () => { await app.lagreBygg(felt.value.trim() || 'Uten navn'); vis(); };
    this._skuff('Byggverk', h('form.linje', { onsubmit: e => { e.preventDefault(); lagre(); } }, felt, h('button.hoved', { type: 'submit', onclick: e => { e.preventDefault(); lagre(); } }, 'Lagre')), liste);
    const vis = async () => { const L = await app.trygt(() => app.L.byggverk(), []); fyll(liste, ...(L.length ? L.map(b => h('div.bygg', {}, h('button', { onclick: () => app.aapneBygg(b.id) }, bilde(b.bilde) ? h('img', { src: b.bilde, alt: '', loading: 'lazy' }) : h('i.tomt'), h('strong', {}, b.navn), h('small', {}, dato(b.tid))), slettknapp(b.navn, async () => { await app.trygt(() => app.L.slettBygg(b.id)); vis(); }))) : [h('p.svak', {}, 'Ingenting lagret ennå. Gi byggverket et navn og trykk Lagre.')])); }; vis();
  }

  visDel(del) {
    const { app } = this, deler = app.S.w.ting.filter(t => t.type === 'del' && !t.laast), T = del || app.valgteTing().find(t => t.type === 'del') || deler.sort((a, b) => b.areal - a.areal)[0], kode = h('textarea', { rows: 3, readonly: true, 'aria-label': 'Kode' }), lim = h('textarea', { rows: 2, placeholder: 'Lim inn en kode som begynner med BEB1.', 'aria-label': 'Lim inn kode' }); app.kode().then(k => { kode.value = k || 'Fikk ikke laget koden.'; });
    this._skuff('Del og eksporter', h('div.knapperad', {}, h('button.hoved', { onclick: () => app.lagreBilde() }, ik('bilde', 18), 'Lagre bilde')),
      h('h3', {}, 'Kode'), h('p.svak', {}, 'Hele scenen som tekst. Send den til hvem som helst, så limer de den inn her.'), kode, h('button.vanlig', { onclick: async e => { const b = e.currentTarget; kode.select(); let ok = false; try { await navigator.clipboard.writeText(kode.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { /* merket, så den kan kopieres for hånd */ } } sett(b, ok ? 'Kopiert' : 'Merket. Kopier med Ctrl+C.'); setTimeout(() => sett(b, 'Kopier koden'), 1800); } }, 'Kopier koden'), lim, h('button.vanlig', { onclick: () => app.fraKode(lim.value) }, 'Åpne koden'),
      T ? h('div', {}, h('h3', {}, 'Lag delen på ordentlig'), this._delbilde(T), h('p.svak', {}, `${T.mat.navn}, ${lengde(T.t)} tykk, ${vekt(T.kg)}. ${deler.length > 1 ? 'Velg en annen del med Hånd. ' : ''}Enhet: mm.`), h('div.knapperad', {}, ...[['STL', 'til 3D-printer'], ['SVG', 'til laserkutter'], ['DXF', 'til CAD, enhet: mm']].map(([f, t]) => h('button.vanlig', { onclick: () => app.eksporter(f.toLowerCase(), T) }, h('strong', {}, f), h('small', {}, t))))) : h('p.svak', {}, 'Tegn noe først, så kan du lage filer til 3D-printer og laserkutter av det.'));
  }
  _delbilde(T) { const c = h('canvas.delbilde', { width: 600, height: 300, role: 'img', 'aria-label': 'Delen med mål' }); requestAnimationFrame(() => this.app.tegnDel(c, T)); return c; }

  visInnst() {
    const { app } = this, I = app.innst, br = (n, v, fn) => h('label.bryter', {}, h('span', {}, n), h('input', { type: 'checkbox', role: 'switch', checked: v, onchange: e => fn(e.target.checked) })), TT = [{ id: 'auto', navn: 'Som enheten' }, { id: 'mork', navn: 'Mørkt' }, { id: 'lys', navn: 'Lyst' }];
    this._skuff('Innstillinger', br('Lyd', I.lyd, v => app.settInnst({ lyd: v })), h('label.glid', {}, h('span', {}, 'Styrke'), h('input', { type: 'range', min: 0, max: 1, step: .05, value: String(I.volum), 'aria-label': 'Lydstyrke', oninput: e => app.settInnst({ volum: +e.target.value }), onchange: () => app.lyd.klikk('sett') })), this._valgrad('Tema', TT, TT.find(t => t.id === I.tema) || TT[0], v => app.settInnst({ tema: v.id })), br('Magnet mot rutenett, vinkler og kanter', I.magnet, v => app.settInnst({ magnet: v })), h('p.svak', {}, 'Hold Alt nede for å slå av magneten et øyeblikk.'),
      h('h3', {}, 'Taster'), h('dl.taster', {}, ...[['1–6', 'Verktøy. Trykk igjen for neste i gruppa'], ['Mellomrom', 'Slipp og pause. Hold nede og dra for å flytte bildet'], ['R', 'Spol tilbake'], ['F', 'Sakte film'], ['[ og ]', 'Bredde'], ['Ctrl+Z, Ctrl+Y', 'Angre, gjør om'], ['Q, E', 'Drei det du har valgt'], ['Delete', 'Fjern det du har valgt'], ['0', 'Vis alt']].flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])), h('button.vanlig', { onclick: () => this.visSlik() }, 'Slik virker det'));
  }
  visSlik() {
    this._skuff('Slik virker det', h('p', {}, 'Når du slipper, regner appen ut hva som skjer inni alt du har tegnet, 60 ganger i sekundet. Hver ting deles i noen hundre trekanter, og for hver av dem finner den ut hvor hardt stoffet blir dratt og klemt.'),
      h('h3', {}, 'Fargene'), h('p', {}, 'Klar plast under spenning vrir lyset. Mellom to polarisasjonsfiltre blir vridningen til farger. Tette striper betyr at spenningen endrer seg fort. Fargene her er regnet ut fra bølgelengdene, så de er de samme som i et ekte polariskop. Treverk, stål og betong er ikke gjennomsiktige, men her får du se inn i dem likevel.'),
      h('h3', {}, 'Dette er ekte'), h('ul', {}, ...['Tyngde, friksjon, støt og hvordan lasten fordeler seg mellom støttene.', 'Strekk, trykk og bøyning i hvert punkt, også rundt hull og i hjørner.', 'Hvor sprekken starter og hvilken vei den går.', 'Slanke staver knekker ut i trykk nær lasten Euler regnet seg fram til.', 'Styrke, stivhet og vekt er vanlige håndbokverdier.'].map(t => h('li', {}, t))),
      h('h3', {}, 'Dette er forenklet'), h('ul', {}, ...['Alt er tynne plater i ett plan. Ingenting kan velte ut av skjermen.', 'Bøyningene regnes som små. Det du ser, er ofte overdrevet, og hvor mye står under Visning.', 'Stål ryker når det når flytegrensen. Ekte stål bøyer seg først.', 'Tre er like sterkt i alle retninger her. I virkeligheten er det mye svakere på tvers av årene.', 'Materialet er feilfritt. Ekte glass og betong varierer mye.'].map(t => h('li', {}, t))), h('p', {}, 'Bruk det til å forstå og til å leke. Ikke til å dimensjonere noe folk skal stå på.'),
      h('details', {}, h('summary', {}, 'Tallene for materialene'), h('table', {}, h('thead', {}, h('tr', {}, ...['', 'Strekk', 'Trykk', 'E'].map(t => h('th', {}, t)))), h('tbody', {}, ...Object.values(MATERIALER).map(m => h('tr', { title: m.kilde }, h('th', {}, m.navn), h('td', {}, tall((m.fy || m.ft) / 1e6)), h('td', {}, tall((m.fy || m.fc) / 1e6)), h('td', {}, tall(m.E / 1e9)))))), h('p.svak', {}, 'Strekk og trykk i MPa, E i GPa.')));
  }

  // ---------- lage oppdrag ----------
  visLag() {
    const { app } = this, S = app.S.w, last = S.ting.filter(t => ['lodd', 'kule', 'presse', 'kasse'].includes(t.type)), d = app.utkast || (app.utkast = {}), kg = S.masse(), felt = (n, i) => h('label.felt', {}, h('span.navn', {}, n), i), V = [];
    for (const t of last) { if (t.type === 'presse') V.push({ id: 'last' + t.id, navn: `Pressa skal nå ${kraft(t.maks)}`, mal: m => ({ type: 'last', merke: m, N: t.maks }), t }); else if (t.type === 'kasse') V.push({ id: 'fram' + t.id, navn: 'Lastebilen skal over', mal: m => ({ type: 'fram', merke: m, x: +(Math.sign(t.fart) * S.bredde * .42).toPrecision(3) }), t }); else V.push({ id: 'hold' + t.id, navn: `${t.type === 'kule' ? 'Kula' : 'Loddet'} på ${vekt(t.kg)} skal holdes oppe`, mal: m => ({ type: 'hold', merke: m, sek: 4 }), t }); }
    const navn = h('input', { type: 'text', maxlength: 40, value: d.navn || '', placeholder: 'Broa over bekken' }), tekst = h('textarea', { rows: 2, maxlength: 160, placeholder: 'Få loddet til å stå på den andre siden.' }, d.tekst || ''), budsjett = h('input', { type: 'text', inputmode: 'decimal', value: vekt(d.kg || Math.max(kg * 1.6, .01)) }), ut = h('p.svak'); let valgt = V[0];
    this._skuff('Lag oppdrag', !V.length ? h('p', {}, 'Sett inn et lodd, en kule, en presse eller en lastebil først. Målet må ha noe å bære.') : !(kg > 0) ? h('p', {}, 'Tegn en løsning først. Du må klare oppdraget selv før andre får det.') : h('div', {}, h('p', {}, 'Lastene og grunnen blir med i oppgaven. Det du har tegnet, er din løsning og vises ikke for andre.'), felt('Navn', navn), felt('Hva skal man gjøre?', tekst), this._valgrad('Mål', V, valgt, v => { valgt = v; }), felt('Vektbudsjett', budsjett), ut,
      h('button.hoved', { onclick: () => { d.navn = navn.value.trim(); d.tekst = tekst.value.trim(); d.kg = lesKg(budsjett.value) || kg * 1.6; if (!d.navn) { sett(ut, 'Gi oppdraget et navn.'); navn.focus(); return; } const f = app.provUtkast(d, valgt); if (f) sett(ut, f); } }, 'Prøv det')), h('div.claude', { hidden: !app.C?.klar }, h('h3', {}, 'Be Claude lage et'), this._claude()));
  }
  _claude() { const { app } = this, f = h('input', { type: 'text', maxlength: 120, placeholder: 'En kran som løfter en hval', 'aria-label': 'Hva skal det handle om?' }), b = h('button.vanlig', { onclick: async () => { b.disabled = true; sett(b, 'Lager og prøver …'); const o = await app.trygt(() => app.C.lagOppdrag(f.value.trim(), t => sett(b, t + ' …'))); b.disabled = false; sett(b, 'Lag det'); if (o) { this.lukk(); app.startOppdrag(o, { fra: 'claude' }); } } }, 'Lag det'); return h('div.linje', {}, f, b); }

  // ---------- oppdragene ----------
  async visKart() {
    const { app } = this; this._sprettLukk(); this.skuff.hidden = true; this._foer ||= document.activeElement; const K = this.kart; K.hidden = false; document.body.classList.add('iKart'); app.pauseFor('skuff'); const OP = app.oppdragene, F = app.framgang, kap = new Map(); for (const o of OP) { const k = o.kapittel || 'Oppdrag'; (kap.get(k) || kap.set(k, []).get(k)).push(o); } const neste = app.nesteOppdrag();
    const glass = (o, x = {}) => { const c = h('canvas', { width: 280, height: 186 }), f = F[o.id]; app.miniOppdrag(c, o); return h('button.glass', { class: o === neste ? 'neste' : f ? 'klart' : '', 'aria-label': `${o.navn}${f ? `, ${f.stjerner} av 3 stjerner` : ''}`, onclick: () => { this.lukk(); app.startOppdrag(o, x); } }, c, h('span.navn', {}, o.navn), f ? h('span.st', {}, ...[1, 2, 3].map(i => ik(i <= f.stjerner ? 'stjernef' : 'stjerne', 13))) : x.under ? h('small', {}, x.under) : null); };
    const D = app.dagens, delte = h('div.rutenett', {}, h('p.svak', {}, 'Henter …')), sum = OP.reduce((a, o) => a + (F[o.id]?.stjerner || 0), 0);
    fyll(K, h('header', {}, h('h2', {}, 'Oppdrag'), OP.length ? h('p.sum', {}, `${sum} av ${OP.length * 3}`, ik('stjernef', 14)) : null, knapp('Lukk', 'lukk', () => this.lukk())), h('div.inn', {},
      D && h('section.dagens', {}, h('div', {}, h('h3', {}, 'Dagens'), h('p', {}, D.tekst), h('p.svak', {}, 'Likt for alle i dag.')), glass(D, { fra: 'dagens' })), ...[...kap].map(([k, l]) => h('section', {}, h('h3', {}, k), h('div.rutenett', {}, ...l.map(o => glass(o))))), !OP.length && h('p.svak', {}, 'Oppdragene er ikke på plass ennå. Prøv benken så lenge.'),
      h('section', {}, h('h3', {}, 'Delte'), delte), h('section', {}, h('h3', {}, 'Lag ditt eget'), h('p.svak', {}, 'Bygg noe på benken, sett et mål, klar det selv, og del det.'), h('div.knapperad', {}, h('button.vanlig', { onclick: () => { this.lukk(); if (app.oppdrag || app.side === 'aapning') { app.nyBenk(); this.si('Bygg noe med et lodd, og velg så «Lag oppdrag» under Fri benk.', 5000); } else this.visLag(); } }, 'Lag oppdrag')), app.C?.klar && h('div', {}, h('p.svak', {}, 'Eller be Claude lage et:'), this._claude()))));
    K.querySelector('header button').focus({ preventScroll: true }); const N = K.querySelector('.neste'); if (N && N.getBoundingClientRect().bottom > innerHeight) N.scrollIntoView({ block: 'center' });
    const visDelte = async () => { const L = await app.trygt(() => app.L.oppdrag(), []); fyll(delte, ...(L?.length ? L.map(o => h('div.delt', {}, h('button.glass', { onclick: async () => { const q = await app.trygt(() => app.L.hentOppdrag(o.id)); if (!q) return this.si('Fikk ikke hentet oppdraget.'); this.lukk(); app.startOppdrag(q.oppdrag || q, { fra: 'delt', id: o.id }); } }, bilde(o.bilde) ? h('img', { src: o.bilde, alt: '', loading: 'lazy' }) : h('i.tomt'), h('span.navn', {}, o.navn), h('small', {}, o.venter ? 'Sendes når du er på nett' : o.meg ? 'Delt av deg' : o.av ? `av ${o.av}` : dato(o.tid))), o.meg && slettknapp(o.navn, async () => { await app.trygt(() => app.L.slettOppdrag(o.id)); visDelte(); }))) : [h('p.svak', {}, app.L.delt ? 'Ingen har delt noe ennå. Bli den første.' : 'Oppdrag du deler med kode, åpnes under Del.')])); }; await visDelte();
  }

  // ---------- slutten på et oppdrag ----------
  visSlutt(o) { // null eller { navn, stjerner, kg, grenser, laer, rekord, liste, neste, egen }
    const e = this.slutt, { app } = this; if (!o) { e.hidden = true; return; } e.hidden = false; const topp = Math.max(o.kg, o.grenser?.[0] || 0, o.maks || 0) * 1.12 || 1;
    const maal = h('div.vekt', {}, h('output', {}, ...delt(vekt(o.kg))), h('div.skala', { style: { '--p': Math.min(1, o.kg / topp) } }, h('i'), ...(o.grenser || []).map((g, i) => h('b', { style: { left: `${g / topp * 100}%` } }, h('small', {}, `${i ? '3' : '2'}`), ik('stjernef', 10))), h('u')));
    this.topplista = h('ol.toppliste', { hidden: true }); const neste3 = o.stjerner < 3 && o.grenser?.[o.stjerner - 1];
    fyll(e, h('div.stjerner', { role: 'img', 'aria-label': `${o.stjerner} av 3 stjerner` }, ...[1, 2, 3].map(i => h('span', { class: i <= o.stjerner ? 'faatt' : '', style: { '--i': i } }, ik('stjernef', 52), ik('stjerne', 52)))), h('h2', {}, 'Det bærer.'), maal, o.rekord && h('p.rekord', {}, 'Din letteste til nå.'), neste3 && h('p.svak', {}, `Under ${vekt(neste3)} gir ${o.stjerner + 1} stjerner.`), o.laer && h('p.laer', {}, o.laer), this.topplista,
      h('div.knapper', {}, o.del && h('button.hoved', { onclick: o.del }, 'Del oppdraget'), h('button', { class: o.del ? 'vanlig' : o.neste ? 'vanlig' : 'hoved', onclick: () => app.lettere() }, 'Lettere?'), o.neste && h('button.hoved', { onclick: () => app.startOppdrag(o.neste) }, 'Neste'), !o.neste && !o.del && h('button.vanlig', { onclick: () => this.visKart() }, 'Flere oppdrag')));
    e.querySelector('.knapper .hoved')?.focus({ preventScroll: true });
  }
  visToppliste(L) { const e = this.topplista; if (!e || !L?.length) return; e.hidden = false; fyll(e, ...L.slice(0, 5).map(r => h('li', { class: r.meg ? 'meg' : '' }, h('span', {}, r.navn || 'Uten navn'), h('output', {}, vekt(r.kg))))); }
}
// Sletting spør på selve knappen: første trykk viser «Slett?», det andre gjør det
const slettknapp = (navn, fn) => knapp(`Slett ${navn}`, 'slett', async e => { const k = e.currentTarget; if (k.classList.contains('sikker')) { k.disabled = true; await fn(); return; } k.classList.add('sikker'); k.append(h('span', {}, 'Slett?')); setTimeout(() => { if (k.isConnected && !k.disabled) { k.classList.remove('sikker'); k.lastChild.remove(); } }, 2500); }, { str: 18, class: 'slett' });
const delt = t => { const [v, e] = t.split('\u00a0'); return [v, h('small', {}, e)]; };
const bilde = b => typeof b === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(b); // aldri en adresse ut på nettet
const dato = t => { try { return new Date(t).toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' }); } catch { return ''; } };

