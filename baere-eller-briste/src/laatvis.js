// Lag en låt på skjermen: fem ting på lysbordet, og et rutenett under. Alt som regnes, ligger i laat.js.
import * as L from './laat.js';
import { Musikk } from './musikk.js';
import { MATERIALER } from './materials.js';
import { skjelv } from './orkester.js';
import { note } from './tone.js';
import { tall } from './tall.js';
import { h } from './ui.js';
import { ikon } from './ikoner.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), myk = u => (u = klem(u, 0, 1)) * u * (3 - 2 * u), hz = m => 440 * 2 ** ((m - 69) / 12), NB = '\u00a0';
const prov = (f, ellers = null) => { try { return f(); } catch (e) { console.warn(e?.message || e); return ellers; } }, ik = n => { const e = document.createElement('span'); e.className = 'ikon'; e.innerHTML = ikon(n, 18); return e; };
const fyll = (e, ...b) => { e.replaceChildren(...b.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return e; };
export const FARGE = ['#f2b33d', '#a9cf4b', '#2fb79a', '#4b8df0', '#e2557a'];
const navn = m => note(hz(m)).navn, kort = m => navn(m).replace(/-?\d+$/, '');

export class Laat {
  constructor(app, d = null) { Object.assign(this, { app, laat: true, bane: true, mat: 'glass', smal: app.smal, d: L.vask(d) || L.vask(app.innst?.laat) || L.FORSTE(), S: [], slag: [], valgt: null, hand: 'spill', strek: null, spor: [], ko: [], gaar: false, n: 0, naa: -1, side: 0, tid: 0, over: null, drar: null, fraVenn: !!d }); }
  ramme() { return this.smal ? [-.46, -.32, .46, .32] : [-.76, -.17, .76, .17]; }
  kanter(w, h) { const e = this.el, liggende = h <= 480 && w >= 560; if (liggende) return [10, 54, (e?.offsetWidth || w * .56) + 10, 10]; return [12, 62, 12, (e?.offsetHeight || 300) + 14]; }
  verden() { const w = L.verden(this.d, this.smal); this.w = w; this.S = []; this.slag = []; return w; }
  get w0() { return this.app.S.w; }
  // Tonen regnes ut én ting om gangen, så siden aldri henger
  _regn() { const i = [0, 1, 2, 3, 4].find(i => this.S[i] === undefined); if (i === undefined) return false; const t = this.w0.ting.find(t => t.rad === i); this.S[i] = (t && prov(() => L.klangen(this.w0, t))) || null; this._rad(i); if (this.S.length === 5 && !this.S.includes(undefined)) this.verktoy(); return true; }
  midi(i) { const s = this.S[i]; return s ? L.stem(s.k.hz[0], this.d.t[i].trinn, this.d.stemt) : null; }

  // ---------- lyden ----------
  _band() { const { lyd } = this.app; lyd.start(); if (!lyd.ctx) return null; if (!this.M) { this.M = new Musikk(lyd, { stil: 'hjem' }); this.M._koble(); this.M.ut.gain.value = .85; } return this.M; }
  kjor() { this.gaar ? this.stopp() : this.spill(); }
  spill() { const M = this._band(); if (!M) { this.app.ui.si('Lyden er av. Skru den på under Innstillinger.'); return; } const g = M.ut.gain, naa = M.c.currentTime; g.cancelScheduledValues(naa); g.setTargetAtTime(.85, naa, .02); this.gaar = true; this.n = 0; this.nt = naa + .09; this.ko = []; clearInterval(this.klokke); this.klokke = setInterval(() => prov(() => this._tikk()), 40); this._tikk(); this.topp(); this.app.rordBilde(400); }
  _tikk() { if (document.hidden) { this.stopp(); return; } const M = this.M, c = M.c; if (this.nt < c.currentTime - .4) this.nt = c.currentTime + .05; while (this.nt < c.currentTime + .17) { const slo = L.steg(M, this.d, this.S, this.n, this.nt); this.ko.push({ t: this.nt + L.svingt(this.d, this.n), n: this.n, slo }); this.n++; this.nt += L.sekund(this.d); } }
  stopp() { if (!this.gaar) return; this.gaar = false; clearInterval(this.klokke); this.M.ut.gain.setTargetAtTime(0, this.M.c.currentTime, .12); this.ko = []; this._kolonne(-1); this.topp(); }
  // Ett slag med fingeren
  slaa(i, a = .1) { const s = this.S[i], M = s && this._band(); if (!M) return; if (!this.gaar) { M.ut.gain.cancelScheduledValues(M.c.currentTime); M.ut.gain.setTargetAtTime(.85, M.c.currentTime, .01); } L.slaa(M, s, this.midi(i), M.c.currentTime + .005, a, (i - 2) * .28); this._traff(i); }
  _traff(i) { this.slag[i] = this.tid; this.el?.querySelector(`.lrad[data-r="${i}"] .lnavn i`)?.animate?.([{ transform: 'scale(1.7)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' }); this.app.rordBilde(1300); }
  // Hele låta som lydfil: åtte takter, og litt til så siste tone får klinge ut
  async lagre() {
    const d = this.d, S = this.S, n = L.STEG * 8, T = n * L.sekund(d) + 2.6, C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; if (!C) { this.app.ui.si('Nettleseren kan ikke lage lydfil.'); return; } const c = new C(2, Math.ceil(44100 * T), 44100), m = c.createGain(); m.connect(c.destination); const M = new Musikk({ ctx: c, master: m }, { stil: 'hjem' }); M._koble(); M.ut.gain.value = .85; for (let i = 0; i < n; i++) L.steg(M, d, S, i, .05 + i * L.sekund(d)); const B = await c.startRendering(), ok = await this.app.lastNed(L.wav(B), 'laat.wav'); this.app.ui.si(ok ? 'Lagret laat.wav. Åtte takter, klare til å gå i ring.' : 'Fikk ikke lagret fila.', 5000); return B;
  }
  async del() { const { app } = this, X = await import('./share.js').catch(() => null); if (!X) return; let k; try { k = await X.tilKode({ laat: this.d }); } catch (e) { app.ui.si(e.message, 5000); return; } const f = h('textarea', { readonly: true, rows: 5, 'aria-label': 'Koden til låta', onfocus: e => e.target.select() }); f.value = k; app.ui._skuff('Del låta', h('div.innhold', {}, h('p', {}, 'Send koden til en venn. Den limes inn under «Del», og da ligger tingene dine og takten klare hos dem.'), f, app.ui._kopier(f))); }

  // ---------- endre ----------
  _husk() { this.spor.push(JSON.stringify(this.d)); if (this.spor.length > 60) this.spor.shift(); }
  _lagre() { clearTimeout(this._lt); this._lt = setTimeout(() => this.app.settInnst({ laat: L.pakket(this.d) }), 500); }
  angre() { const s = this.spor.pop(); if (!s) { this.app.ui.si('Det er ikke noe mer å angre.'); return; } const f = this.d; this.d = JSON.parse(s); f.t.forEach((q, i) => { if (JSON.stringify([q.p, q.mat]) !== JSON.stringify([this.d.t[i].p, this.d.t[i].mat])) this._bytt(i); }); this._alt(); this._lagre(); }
  _bytt(i) { const w = this.w0, t = w.ting.find(t => t.rad === i); if (t) w.remove(t); prov(() => L.leggInn(w, this.d.t[i], i, this.smal)); this.S[i] = undefined; this.slag[i] = undefined; this._regn(); this.app.rordBilde(400); }
  sett(i, q) { this._husk(); Object.assign(this.d.t[i], q); if (q.p || q.mat) { this._bytt(i); if (!this.gaar) this.slaa(i); } else { this._rad(i); this.slaa(i); } this.verktoy(); this._lagre(); }
  flytt_(i, v) { const t = klem(this.d.t[i].trinn + v, -7, 7); if (t !== this.d.t[i].trinn) this.sett(i, { trinn: t }); }
  terning() { this._husk(); this.d.s = L.terning(); this._ruter(); this._lagre(); if (!this.gaar) this.spill(); }
  tom() { this._husk(); this.d.s = this.d.s.map(r => r.map(() => 0)); this._ruter(); this._lagre(); }
  forfra() { this._husk(); this.d = L.FORSTE(); for (let i = 0; i < 5; i++) this._bytt(i); this._alt(); this._lagre(); }
  velg(i) { this.valgt = this.valgt === i && this.hand === 'spill' ? null : i; if (this.valgt === null) this.hand = 'spill'; this.verktoy(); this._merkRad(); this.app.rordBilde(200); }

  // ---------- hånda ----------
  _rute(x, y) { let b = null, bd = L.RUTE * .56; for (let i = 0; i < 5; i++) { const [a, c] = L.plass(i, this.smal), d = Math.max(Math.abs(x - a), Math.abs(y - c) * (this.smal ? 1 : .9)); if (d < bd) { bd = d; b = i; } } return b; }
  ned(x, y) { const i = this._rute(x, y); this.p = [x, y]; if (i === null) return; if (this.hand !== 'spill' && i === this.valgt) { this.strek = [[x, y]]; this.drar = i; this.app.rordBilde(200); return; } if (i !== this.valgt) { this.hand = 'spill'; this.valgt = i; this.verktoy(); this._merkRad(); } this.slaa(i); }
  flytt(x, y) { this.p = [x, y]; this.over = this._rute(x, y); if (this.strek) { const b = this.strek.at(-1); if (Math.hypot(x - b[0], y - b[1]) * this.app.view.k > 3) this.strek.push([x, y]); this.app.rordBilde(200); } }
  opp() {
    const s = this.strek, i = this.valgt; this.strek = null; this.drar = null; if (!s || i === null) return 'slapp'; const [a, b] = L.plass(i, this.smal), P = s.map(p => [p[0] - a, p[1] - b]);
    if (this.hand === 'tegn') { const f = prov(() => L.form(P)); if (!f) { this.app.ui.si('Tegn litt større, så den kan klinge.'); return 'slapp'; } this.hand = 'spill'; this.sett(i, { p: f, trinn: 0 }); }
    else { const f0 = this.S[i]?.k.hz[0], f = prov(() => L.sag(this.d.t[i].p, P)); if (!f) { this.app.ui.si('Dra saga tvers gjennom tingen.'); return 'slapp'; } this.sett(i, { p: f }); const f1 = this.S[i]?.k.hz[0]; if (f0 && f1) this.app.ui.si(`Fra ${tall(f0, 3)} til ${tall(f1, 3)}${NB}Hz. ${f1 > f0 ? 'Mindre å svinge på gir en lysere tone.' : 'Tynnere og mykere gir en dypere tone.'}`, 4500); } return 'slapp';
  }
  avbryt() { this.strek = null; this.drar = null; } treff(x, y) { return this._rute(x, y) === null ? null : 'ting'; } sveve(x, y) { this.over = this._rute(x, y); } av() { this.borte = true; clearInterval(this.klokke); clearTimeout(this._lt); if (this.M) { const u = this.M.ut; u.gain.setTargetAtTime(0, this.M.c.currentTime, .15); const E = this.M.evig || []; setTimeout(() => { u.disconnect(); for (const n of E) try { n.stop(); } catch { /* alt stoppet */ } }, 1200); } this.app.settInnst({ laat: L.pakket(this.d) }); this.el?.remove(); this.el = null; document.body.classList.remove('laater', 'henger'); }

  // ---------- bildet ----------
  steg(dt) {
    this.tid += dt; if (this.app.smal !== this.smal) { this.smal = this.app.smal; const V = this.w0; for (let i = 0; i < 5; i++) this._bytt(i); this.app.ramme = this.ramme(); this.panel(); this.app.tilpass(true); void V; } const regner = this._regn();
    if (this.M && this.ko.length) { const c = this.M.c, naa = c.currentTime - Math.min(.2, c.outputLatency || c.baseLatency || 0); while (this.ko.length && this.ko[0].t <= naa) { const e = this.ko.shift(); this._kolonne(e.n); for (const i of e.slo) this._traff(i); } } return this.gaar || regner || this.slag.some(t => this.tid - t < 1.3);
  }
  // Verdenen slik den ser ut nå, med skjelvingen i det som nettopp ble slått
  svinger(w) { if (this.app.ro) return w; const B = new Map(); this.S.forEach((s, i) => { const T = this.tid - this.slag[i]; if (s && T < 1.3 && w.ting.includes(s.t)) B.set(s.t, skjelv(s, T, 1.15, .034, .55, 9)); }); return B.size ? Object.assign(Object.create(w), { ting: w.ting.map(t => B.get(t) || t) }) : w; }
  tegn(x, S, k, T, farge, lys) {
    x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; const bak = T.bak; for (let i = 0; i < 5; i++) {
      const [a, b] = L.plass(i, this.smal), [X, Y] = S(a, b), r = L.RUTE * k / 2, f = FARGE[i], valgt = i === this.valgt, u = this.tid - (this.slag[i] ?? -9), s = this.S[i], q = this.d.t[i];
      if (u < 1) { const R = r * (.95 + .25 * u), g = x.createRadialGradient(X, Y, r * .1, X, Y, R); g.addColorStop(0, f + (lys ? '55' : '50')); g.addColorStop(1, f + '00'); x.globalCompositeOperation = lys ? 'multiply' : 'lighter'; x.globalAlpha = (1 - myk(u)) * .9; x.fillStyle = g; x.fillRect(X - R, Y - R, 2 * R, 2 * R); x.globalCompositeOperation = 'source-over'; if (!this.app.ro) { x.strokeStyle = f; x.globalAlpha = (1 - u) ** 2 * .8; x.lineWidth = Math.max(1, 2.4 * (1 - u)); x.beginPath(); x.arc(X, Y, r * (.35 + .6 * (1 - (1 - u) ** 2)), 0, 7); x.stroke(); } x.globalAlpha = 1; }
      if (valgt) { const l = r * .94, m = Math.min(16, r * .2); x.strokeStyle = f; x.lineWidth = 2; x.beginPath(); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.moveTo(X + p * l, Y + q * (l - m)); x.lineTo(X + p * l, Y + q * l); x.lineTo(X + p * (l - m), Y + q * l); } x.stroke(); }
      const yt = Y + r * (this.smal ? .8 : .84), st = klem(r * .14, 11, 15); x.font = `600 ${st}px "Martian Mono", ui-monospace, monospace`; const m = this.midi(i), t1 = s === undefined ? '…' : s ? `${tall(s.k.hz[0], 3)}${NB}Hz` : 'ingen tone', br = x.measureText(t1).width + 12; x.globalAlpha = .8; x.fillStyle = bak; x.fillRect(X - br / 2, yt - st * .8, br, st * 1.6); x.globalAlpha = 1; x.fillStyle = valgt ? T.tekst : T.dempet; x.fillText(t1, X, yt + .5);
      if (m !== null && u < 1.4 && !this.app.ro) { x.globalAlpha = 1 - myk((u - .5) / .9); x.font = `800 ${klem(r * .26, 16, 30)}px "Schibsted Grotesk", sans-serif`; x.fillStyle = f; x.fillText(kort(m), X, Y - r * (.72 + .22 * myk(u / 1.2))); x.globalAlpha = 1; } void q;
    }
    if (this.strek?.length > 1) { const sag = this.hand === 'sag'; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = sag ? T.na : FARGE[this.valgt]; x.lineWidth = sag ? 2.5 : Math.max(2, .022 * k); x.globalAlpha = sag ? 1 : .6; x.beginPath(); this.strek.forEach((p, i) => { const q = S(...p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.stroke(); } x.restore();
  }

  // ---------- panelet ----------
  panel() {
    if (this.borte) return; if (!this.el) { this.el = h('section#laatpanel', { 'aria-label': 'Lag en låt' }); document.body.append(this.el); document.body.classList.add('laater', 'henger'); }
    this.toppE = h('div.ltopp', {}); this.rutenett = h('div.lnett', { onpointerdown: e => this._male(e), onpointermove: e => this._maleMer(e), onpointerup: () => { this.mal = null; }, onpointercancel: () => { this.mal = null; } }); this.verkE = h('div.lverk', { 'aria-live': 'polite' }); fyll(this.el, this.toppE, this.rutenett, this.verkE); this._alt();
  }
  _alt() { this.topp(); this._nett(); this.verktoy(); }
  topp() {
    const { d, app } = this, br = (id, n) => h('button.lbryter', { 'aria-pressed': String(!!d[id]), onclick: () => { this._husk(); d[id] = d[id] ? 0 : 1; this._lagre(); this.topp(); if (id === 'stemt') { for (let i = 0; i < 5; i++) this._rad(i); this.verktoy(); } } }, n); if (!this.toppE) return; const fok = this.toppE.contains(document.activeElement) ? [...this.toppE.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    fyll(this.toppE, h('button.hoved.lspill', { onclick: () => this.kjor(), 'aria-pressed': String(this.gaar) }, this.gaar ? 'Stopp' : 'Spill'), h('div.lbrytere', { role: 'group', 'aria-label': 'Kompet' }, br('trommer', 'Trommer'), br('bass', 'Bass'), br('akkorder', 'Akkorder')), h('label.ltempo', {}, h('span', {}, 'Tempo'), h('input', { type: 'range', min: L.TEMPO[0], max: L.TEMPO[1], step: 1, value: String(d.tempo), 'aria-label': 'Tempo i slag i minuttet', oninput: e => { d.tempo = +e.target.value; this._lagre(); } })), h('div.lvalg', {}, h('button.lenke', { onclick: () => this.terning() }, 'Overrask meg'), h('button.lenke', { onclick: () => this.tom() }, 'Tøm'), h('button.lenke', { onclick: () => this.del() }, 'Del'), h('button.lenke', { onclick: () => app.trygt(() => this.lagre()) }, 'Lagre lyden'))); if (fok >= 0) this.toppE.querySelectorAll('button')[fok]?.focus({ preventScroll: true });
  }
  _nett() {
    const en = this.smal, T = en ? [this.side] : [0, 1]; fyll(this.rutenett, en && h('div.ltakter', { role: 'group', 'aria-label': 'Hvilken takt du ser' }, ...[0, 1].map(k => h('button.lbryter', { 'aria-pressed': String(k === this.side), 'data-k': k, onclick: () => { this.side = k; this._nett(); } }, `Takt ${k + 1}`))),
      ...Array.from({ length: 5 }, (_, r) => h('div.lrad', { 'data-r': r }, h('button.lnavn', { onclick: () => { if (this.valgt !== r) this.velg(r); this.slaa(r); } }, h('i', {}), h('b', {}, '')), ...T.flatMap(k => [k > 0 && !en && h('span', {}), ...Array.from({ length: L.STEG }, (_, i) => { const n = k * L.STEG + i; return h('button.lc', { 'data-n': n, 'aria-pressed': 'false', class: i % 4 === 0 ? 'slag' : '', onclick: e => { if (!e.detail) this._sett(r, n, !L.paa(this.d, r, n)); } }); })].filter(Boolean))))); for (const e of this.rutenett.querySelectorAll('.lrad')) e.style.setProperty('--f', FARGE[+e.dataset.r]); this._ruter(); for (let i = 0; i < 5; i++) this._rad(i); this._merkRad(); this._kolonne(this.gaar ? this.sistN ?? -1 : -1);
  }
  _ruter() { for (const c of this.rutenett?.querySelectorAll('.lc') || []) { const r = +c.parentElement.dataset.r, n = +c.dataset.n; c.setAttribute('aria-pressed', String(L.paa(this.d, r, n))); c.setAttribute('aria-label', `Rad ${r + 1}, takt ${Math.floor(n / 16) + 1}, steg ${n % 16 + 1}`); } }
  _rad(i) { const e = this.rutenett?.querySelector(`.lrad[data-r="${i}"] .lnavn`); if (!e) return; const m = this.midi(i), n = m === null ? '–' : kort(m); e.querySelector('b').textContent = n; e.setAttribute('aria-label', `${MATERIALER[this.d.t[i].mat].navn}, ${m === null ? 'ingen tone' : navn(m)}`); }
  _merkRad() { for (const e of this.rutenett?.querySelectorAll('.lrad') || []) e.classList.toggle('paa', +e.dataset.r === this.valgt); }
  _kolonne(n) {
    this.sistN = n; const N = n < 0 ? -1 : n % (L.STEG * L.TAKTER); for (const c of this.rutenett?.querySelectorAll('.lc.naa') || []) c.classList.remove('naa'); if (N < 0) return; if (this.smal && this.rutenett) for (const b of this.rutenett.querySelectorAll('.ltakter button')) b.classList.toggle('her', +b.dataset.k === Math.floor(N / 16));
    for (const c of this.rutenett?.querySelectorAll(`.lc[data-n="${N}"]`) || []) { c.classList.add('naa'); if (c.getAttribute('aria-pressed') === 'true' && !this.app.ro) c.animate?.([{ transform: 'scale(1.28)', filter: 'brightness(1.5)' }, { transform: 'none', filter: 'none' }], { duration: 260, easing: 'ease-out' }); }
  }
  _sett(r, n, v) { if (L.paa(this.d, r, n) === v) return; L.sett(this.d, r, n, v); this.rutenett.querySelector(`.lrad[data-r="${r}"] .lc[data-n="${n}"]`)?.setAttribute('aria-pressed', String(v)); this._lagre(); if (v && !this.gaar) this.slaa(r, .08); }
  // Trykk eller dra bortover rutene: den første bestemmer om du tenner eller slukker
  _male(e) { const c = e.target.closest?.('.lc'); if (!c) return; const r = +c.parentElement.dataset.r, n = +c.dataset.n; this._husk(); this.mal = { v: !L.paa(this.d, r, n), r }; try { e.target.releasePointerCapture?.(e.pointerId); } catch { /* hadde den ikke */ } this._sett(r, n, this.mal.v); }
  _maleMer(e) { if (!this.mal || !e.buttons) return; const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.lc'); if (c && +c.parentElement.dataset.r === this.mal.r) this._sett(this.mal.r, +c.dataset.n, this.mal.v); }
  verktoy() {
    const e = this.verkE, i = this.valgt; if (!e) return; if (i === null) { fyll(e, h('p', {}, this.fraVenn ? 'Dette er låta til en venn. Trykk Spill, og gjør den gjerne til din egen.' : 'Trykk i rutene for å lage takten. Trykk på en ting for å tegne den på nytt, eller sage den til en annen tone.'), h('div.lvalg', {}, h('button.lenke', { onclick: () => this.forfra() }, 'Begynn forfra'))); return; }
    const q = this.d.t[i], m = this.midi(i), s = this.S[i], kn = (id, ikn, t) => h('button.vanlig', { 'aria-pressed': String(this.hand === id), onclick: () => { this.hand = this.hand === id ? 'spill' : id; this.verktoy(); this.app.rordBilde(200); } }, ik(ikn), t);
    fyll(e, h('div.lstoff', { role: 'group', 'aria-label': 'Stoff' }, ...L.STOFF.map(id => h('button.lbryter', { 'aria-pressed': String(q.mat === id), onclick: () => { if (q.mat !== id) this.sett(i, { mat: id }); } }, MATERIALER[id].navn))), h('div.lhand', {}, kn('tegn', 'frihand', 'Tegn ny'), kn('sag', 'visk', 'Sag'), h('span.ltone', {}, h('button.vanlig', { 'aria-label': 'En tone ned', onclick: () => this.flytt_(i, -1) }, '−'), h('b', {}, m === null ? '–' : navn(m)), h('button.vanlig', { 'aria-label': 'En tone opp', onclick: () => this.flytt_(i, 1) }, '+'))),
      h('p', {}, this.hand === 'tegn' ? 'Tegn en form i ruta over. Går streken rundt, blir den fylt.' : this.hand === 'sag' ? 'Dra saga tvers gjennom tingen. Den største biten blir igjen.' : s ? `Klinger i ${tall(s.k.hz[0], 3)}${NB}Hz (${note(s.k.hz[0]).navn}), regnet av formen og stoffet.${m === Math.round(12 * Math.log2(s.k.hz[0] / 440) + 69) ? ' Det er akkurat den tonen den har i låta.' : ` I låta er den flyttet til ${navn(m)}.`}` : 'Denne er for liten eller for myk til å klinge.'));
  }
}
