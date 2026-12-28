// Lag en låt på skjermen: fem ting på lysbordet, og et rutenett under. Alt som regnes, ligger i laat.js.
import * as L from './laat.js';
import { Musikk } from './musikk.js';
import { MATERIALER } from './materials.js';
import { skjelv } from './orkester.js';
import { note } from './tone.js';
import { tall } from './tall.js';
import { h } from './ui.js';
import { ikon } from './ikoner.js';
import { opptak } from './byggefilm.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), myk = u => (u = klem(u, 0, 1)) * u * (3 - 2 * u), hz = m => 440 * 2 ** ((m - 69) / 12), NB = '\u00a0';
const prov = (f, ellers = null) => { try { return f(); } catch (e) { console.warn(e?.message || e); return ellers; } }, ik = n => { const e = document.createElement('span'); e.className = 'ikon'; e.innerHTML = ikon(n, 18); return e; };
const fyll = (e, ...b) => { e.replaceChildren(...b.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return e; };
export const FARGE = ['#f2b33d', '#a9cf4b', '#2fb79a', '#4b8df0', '#e2557a'];
const liggende = () => innerHeight <= 480 && innerWidth >= 560; // telefon på siden: panelet til høyre, og tingene i to rader
const navn = m => note(hz(m)).navn, kort = m => navn(m).replace(/-?\d+$/, '');

export class Laat {
  constructor(app, d = null) { Object.assign(this, { app, laat: true, bane: true, mat: 'glass', smal: app.smal, to: app.smal || liggende(), venn: !!d, d: L.vask(d) || L.vask(app.innst?.laat) || L.FORSTE(), S: [], slag: [], fram: [], folg: true, skilt: null, valgt: null, hand: 'spill', strek: null, spor: [], ko: [], gaar: false, n: 0, naa: -1, side: 0, opptak: false, hopp: new Set(), tid: 0, over: null, drar: null }); if (d) this._lagre(); }
  ramme() { return this.to ? [-.46, -.32, .46, .32] : [-.76, -.17, .76, .17]; }
  kanter(w, h) { if (this.filmer) { const s = Math.min(w, h), x = (w - s) / 2, y = (h - s) / 2; return [x + .03 * s, y + .08 * s, x + .03 * s, y + .2 * s]; } const e = this.el; if (h <= 480 && w >= 560) return [10, 54, (e?.offsetWidth || w * .56) + 10, 10]; return [12, 62, 12, (e?.offsetHeight || 300) + 14]; }
  verden() { const w = L.verden(this.d, this.to); this.w = w; this.S = []; this.slag = []; return w; }
  get w0() { return this.app.S.w; }
  get enTakt() { return this.smal || liggende(); } // på telefon vises én takt om gangen, så rutene blir store nok til en finger
  // Tonen regnes ut én ting om gangen, så siden aldri henger
  _regn() { const i = [0, 1, 2, 3, 4].find(i => this.S[i] === undefined); if (i === undefined) return false; const t = this.w0.ting.find(t => t.rad === i); const s = this.S[i] = (t && prov(() => L.klangen(this.w0, t))) || null, q = this.d.t[i]; if (q.gml) { if (s) q.trinn = L.omregn(s.k.hz[0], q.trinn); delete q.gml; } this._rad(i); if (this.S.length === 5 && !this.S.includes(undefined)) this.verktoy(); return true; }
  midi(i, sprang = 0) { const s = this.S[i]; return s ? L.stem(s.k.hz[0], this.d.t[i].trinn + sprang, this.d.stemt) : null; }

  // ---------- lyden ----------
  _band() { const { lyd } = this.app; lyd.start(); if (!lyd.ctx) return null; if (!this.M) { this.M = new Musikk(lyd, { stil: 'hjem' }); this.M._koble(); this.M.ut.gain.value = .85; } return this.M; }
  kjor() { this.gaar ? this.stopp() : this.spill(); }
  spill() { const M = this._band(); if (!M) { this.app.ui.si('Lyden er av. Skru den på under Innstillinger.'); return; } const g = M.ut.gain, naa = M.c.currentTime; g.cancelScheduledValues(naa); g.setTargetAtTime(.85, naa, .02); if (this.app.innst?.lyd === false) this.app.ui.si('Lyden er av. Skru den på under Innstillinger.', 4000); this.gaar = true; this.folg = true; this.n = 0; this.nt = naa + .09; this.ko = []; this.hopp.clear(); clearInterval(this.klokke); this.klokke = setInterval(() => prov(() => this._tikk()), 40); this._tikk(); this.topp(); this.app.rordBilde(400); }
  _tikk() { if (document.hidden) { this.stopp(); return; } const M = this.M, c = M.c; if (this.nt < c.currentTime - .4) this.nt = c.currentTime + .05; while (this.nt < c.currentTime + .17) { const S = this.hopp.size ? this.S.map((s, i) => (this.hopp.delete(`${i}:${this.n}`) ? null : s)) : this.S, slo = L.steg(M, this.d, S, this.n, this.nt); this.ko.push({ t: this.nt + L.svingt(this.d, this.n), n: this.n, slo }); this.n++; this.nt += L.sekund(this.d); } }
  stopp() { if (!this.gaar) return; this.gaar = false; const tok = this.opptak; this.opptak = false; clearInterval(this.klokke); this.M.ut.gain.setTargetAtTime(0, this.M.c.currentTime, .12); this.ko = []; this._kolonne(-1); this.topp(); if (tok) this.verktoy(); if (this.enTakt && this.folg && this.side) { this.side = 0; this._nett(); } }
  // Spill inn: slagene dine legger seg i nærmeste rute, mens takten går rundt
  ta() { if (this.opptak) { this.opptak = false; this.topp(); this.verktoy(); return; } if (!this.gaar) this.spill(); if (!this.gaar) return; this._husk(); this.opptak = true; this.valgt = null; this.hand = 'spill'; this._merkRad(); this.topp(); this.verktoy(); }
  // Hvilket steg som er nærmest det du hører akkurat nå
  _naerest() { const c = this.M.c, s16 = L.sekund(this.d), naa = c.currentTime - Math.min(.2, c.outputLatency || c.baseLatency || 0), g = Math.round(this.n - (this.nt - naa) / s16), av = n => Math.abs(this.nt - (this.n - n) * s16 + L.svingt(this.d, n) - naa); return Math.max(0, [g - 1, g, g + 1].reduce((a, b) => (av(b) < av(a) ? b : a))); }
  trommer(i) { if (!this.S[i]) return; this.slaa(i); if (!this.opptak || !this.gaar) return; const n = this._naerest(); if (n >= this.n) this.hopp.add(`${i}:${n}`); /* den har alt klunget, så takten skal ikke slå den en gang til */ this._sett(i, n % (L.STEG * L.TAKTER), true); }
  tast(k) { const i = '12345'.indexOf(k); if (i < 0 || k.length !== 1) return false; this.trommer(i); return true; }
  // Esc går ett skritt tilbake om gangen: opptaket, saga, valget, og først da ut
  escape() { if (this.filmer) { this.gaar = false; return true; } if (this.opptak) { this.ta(); return true; } if (this.strek || this.hand !== 'spill') { this.avbryt(); this.hand = 'spill'; this.verktoy(); this.app.rordBilde(200); return true; } if (this.valgt !== null) { this.velg(null); return true; } return false; }
  get slagverk() { return this.hand === 'spill'; } // flere fingre er flere slag, ikke klyp
  // Ett slag med fingeren
  slaa(i, a = .1, sprang = 0) { const s = this.S[i], M = s && this._band(); if (!M) return; if (!this.gaar) { M.ut.gain.cancelScheduledValues(M.c.currentTime); M.ut.gain.setTargetAtTime(.85, M.c.currentTime, .01); } L.slaa(M, s, this.midi(i, sprang), M.c.currentTime + .005, a, (i - 2) * .28); this._traff(i, sprang); }
  _traff(i, sprang = 0) { this.slag[i] = this.tid; (this.hoyde ||= [])[i] = sprang; this.el?.querySelector(`.lrad[data-r="${i}"] .lnavn i`)?.animate?.([{ transform: 'scale(1.7)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' }); this.app.rordBilde(1300); }
  // Hele låta som lydfil: åtte takter, og litt til så siste tone får klinge ut
  get tomt() { return !this.d.s.flat().some(Boolean); }
  async lagre() {
    if (this.tomt && !this.d.trommer && !this.d.bass && !this.d.akkorder) { this.app.ui.si('Låta er tom. Tenn noen ruter først.'); return; } const d = this.d, S = this.S, n = L.STEG * 8, T = n * L.sekund(d) + 2.6, C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; if (!C) { this.app.ui.si('Nettleseren kan ikke lage lydfil.'); return; } const c = new C(2, Math.ceil(44100 * T), 44100), m = c.createGain(); m.connect(c.destination); const M = new Musikk({ ctx: c, master: m }, { stil: 'hjem' }); M._koble(); M.ut.gain.value = .85; for (let i = 0; i < n; i++) L.steg(M, d, S, i, .05 + i * L.sekund(d)); const B = L.ring(await c.startRendering(), Math.round(44100 * n * L.sekund(d))), ok = await this.app.lastNed(L.wav(B), 'laat.wav'); this.app.ui.si(ok ? 'Lagret laat.wav. Åtte takter som går i ring uten hull.' : 'Fikk ikke lagret fila.', 5000); return B;
  }
  async del() {
    const { app } = this, X = await import('./share.js').catch(() => null); if (!X) return; let k; try { k = await X.tilKode({ laat: this.d }); } catch (e) { app.ui.si(e.message, 5000); return; } const f = h('textarea', { readonly: true, rows: 5, 'aria-label': 'Koden til låta', onfocus: e => e.target.select() }), kan = !!globalThis.MediaRecorder && !!HTMLCanvasElement.prototype.captureStream; f.value = `Hør låta mi. Jeg har tegnet instrumentene selv.\nÅpne Bære eller briste, velg Del (på telefon «Lim inn kode»), og lim inn dette:\n${k}`;
    app.ui._skuff('Del låta', h('div.innhold.ldel', {}, kan && h('h3', {}, 'Som film'), kan && h('p', {}, `Tingene lyser og skjelver i takt, med lyd. ${Math.round(L.STEG * 4 * L.sekund(this.d) + 1.6)} sekunder.`), kan && h('button.hoved', { onclick: () => { app.ui.lukk(); this.film(); } }, 'Lag film'), h('h3', {}, 'Som lyd'), h('p', {}, 'Åtte takter som lydfil. Den går i ring uten hull, så du kan bruke den som bakgrunn.'), h('button.vanlig', { onclick: () => app.trygt(() => this.lagre()) }, 'Lagre lyden'), h('h3', {}, 'Til en venn som vil bygge videre'), h('p', {}, 'Tingene dine og takten ligger klare hos den som limer inn dette.'), f, app.ui._kopier(f)));
  }
  // Fire takter som film: bare tingene, i to rader, med lyden på
  async film() {
    const { app } = this; if (this.tomt) { app.ui.si('Låta er tom. Tenn noen ruter først.'); return; } const M = this._band(); if (!M || this.filmer) return; this.stopp(); this.opptak = false; this.valgt = null; this.hand = 'spill'; this.filmer = true; const vent = ms => new Promise(r => setTimeout(r, ms)); document.body.classList.add('filmer'); app.ui.visKort({ slag: 'info', tekst: 'Lager filmen. Den spilles inn mens du hører på.', tid: 60000, knapper: [['Avbryt', () => this.escape()]] }); this.toF = true; this._still(); this.verktoy(); this._merkRad(); await vent(700); let ute = null, O = null, D = null, G = null;
    try { D = M.c.createMediaStreamDestination(); G = M.c.createGain(); G.gain.value = 1.5; M.ut.connect(G); G.connect(D); O = opptak(app, '', { lyd: D.stream, navn: 'laat', utsnitt: () => this._utsnitt(), tegn: (x, b, h) => this._filmruter(x, b, h) }); if (!O) { app.ui.si('Nettleseren kan ikke lage film. Ta opp skjermen i stedet.', 5000); return; } this.spill(); const slutt = L.STEG * 4; while (this.gaar && !this.borte && this.n < slutt) await vent(30); const helt = this.n >= slutt; clearInterval(this.klokke); if (helt) await vent(1500); ute = await O.stopp(); O = null; if (!helt) ute = null; }
    catch (e) { console.warn(e); } finally { if (O) O.stopp(); try { M.ut.disconnect(G); G.disconnect(); } catch { /* aldri koblet */ } this.filmer = false; this.toF = false; document.body.classList.remove('filmer'); app.ui.visKort(null); if (!this.borte) { this.gaar = true; this.stopp(); this._still(); this.verktoy(); } }
    if (ute && !this.borte) app.ui.si(await app.lastNed(ute.blob, ute.navn) ? `Lagret ${ute.navn}.` : 'Filmen ble ikke lagret.', 5000);
  }
  // Et kvadrat midt på skjermen: x, y, bredde, høyde
  _utsnitt() { const { w, h } = this.app.view, s = Math.min(w, h); return [(w - s) / 2, (h - s) / 2, s, s]; }
  // Rutene nederst i filmen, så den som ser på, skjønner hvordan den er laget
  _filmruter(x, b, h) { const n = L.STEG * L.TAKTER, q = (b - 48) / (n + .5), N = this.sistN >= 0 ? this.sistN % n : -1; for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) { const p = L.paa(this.d, r, i), X = 24 + q * (i + (i >= L.STEG ? .5 : 0)), Y = h - 26 - (5 - r) * 15; x.globalAlpha = p ? 1 : i === N ? .3 : i % 4 ? .1 : .18; x.fillStyle = p ? (i === N ? '#fff' : FARGE[r]) : '#8a8478'; x.fillRect(X, Y, q - 3, 12); } }
  // Skjermen har fått en ny form: tingene flyttes, og panelet bygges på nytt
  _still() { this.smal = this.app.smal; this.to = this.toF || this.smal || liggende(); for (let i = 0; i < 5; i++) this._bytt(i, true); this.app.ramme = this.ramme(); this.panel(); this.app.tilpass(true); }

  // ---------- endre ----------
  _husk() { this.spor.push(JSON.stringify(this.d)); this.fram = []; if (this.spor.length > 60) this.spor.shift(); this._piler(); }
  _piler() { const { ui } = this.app; for (const [b, L] of [[this.b1, this.spor], [ui.a1, this.spor], [this.b2, this.fram], [ui.a2, this.fram]]) if (b) b.disabled = !L.length; }
  _skriv() { clearTimeout(this._lt); this._lt = 0; this.app.settInnst({ [this.venn ? 'laatVenn' : 'laat']: L.pakket(this.d) }); } // låta til en venn ligger for seg, så din egen aldri blir borte
  _lagre() { clearTimeout(this._lt); this._lt = setTimeout(() => this._skriv(), 500); }
  _til(ny) { const f = this.d; this.d = ny; f.t.forEach((q, i) => { if (JSON.stringify([q.p, q.mat]) !== JSON.stringify([ny.t[i].p, ny.t[i].mat])) this._bytt(i); }); this._alt(); this._merkRad(); this._lagre(); this._piler(); }
  angre() { const s = this.spor.pop(); if (!s) { this.app.ui.si('Det er ikke noe mer å angre.'); return; } this.fram.push(JSON.stringify(this.d)); this._til(JSON.parse(s)); }
  gjorom() { const s = this.fram.pop(); if (!s) return; this.spor.push(JSON.stringify(this.d)); this._til(JSON.parse(s)); }
  // Fram og tilbake mellom din egen låt og den du har fått
  bytt(venn) { this._skriv(); this.stopp(); this.venn = venn; this.spor = []; this.valgt = null; this.hand = 'spill'; this._til(L.vask(this.app.innst?.[venn ? 'laatVenn' : 'laat']) || L.FORSTE()); this.fram = []; this._piler(); }
  behold() { this.venn = false; this._skriv(); this.verktoy(); this.app.ui.si('Nå er den din.'); }
  _bytt(i, stille = false) { const w = this.w0, t = w.ting.find(t => t.rad === i); if (t) w.remove(t); prov(() => L.leggInn(w, this.d.t[i], i, this.to)); this.slag[i] = undefined; if (stille && this.S[i]) { const t2 = w.ting.find(t => t.rad === i); if (t2) { this.S[i] = undefined; } } else this.S[i] = undefined; this._regn(); this.app.rordBilde(400); }
  sett(i, q) { this._husk(); Object.assign(this.d.t[i], q); if (q.p) { delete this.d.t[i].form; this.d.t[i].egen = 1; } if (q.p || q.mat) { this._bytt(i); if (!this.gaar) this.slaa(i); } else { this._rad(i); this.slaa(i); } this.verktoy(); this._lagre(); }
  flytt_(i, v) { const t = klem(this.d.t[i].trinn + v, -L.FLYTT, L.FLYTT); if (t !== this.d.t[i].trinn) this.sett(i, { trinn: t }); }
  terning() { this._husk(); this.fram = []; const ny = L.vask(L.pakket(L.overrask(this.d))); this._til(ny); if (!this.gaar) { const vent = () => { if (this.borte || this.gaar) return; if (this.S.includes(undefined)) setTimeout(vent, 60); else this.spill(); }; vent(); } }
  tom() { this._husk(); this.d.s = this.d.s.map(r => r.map(() => 0)); this.d.o = this.d.o.map(() => ({})); this._ruter(); this._lagre(); }
  forfra() { this._husk(); this.d = L.FORSTE(); for (let i = 0; i < 5; i++) this._bytt(i); this._alt(); this._lagre(); }
  velg(i) { if (this.opptak) { this.opptak = false; this.topp(); } this.valgt = i; if (this.valgt === null) this.hand = 'spill'; this.verktoy(); this._merkRad(); this.app.rordBilde(200); }

  // ---------- hånda ----------
  _rute(x, y) { let b = null, bd = L.RUTE * .56; for (let i = 0; i < 5; i++) { const [a, c] = L.plass(i, this.to), d = Math.max(Math.abs(x - a), Math.abs(y - c) * (this.to ? 1 : .9)); if (d < bd) { bd = d; b = i; } } return b; }
  ned(x, y) { const i = this._rute(x, y); this.p = [x, y]; if (this.filmer) return; if (i === null && this.hand === 'spill') { if (this.valgt !== null) this.velg(null); return; } if (this.opptak) { this.trommer(i); return; } if (this.hand !== 'spill' && this.valgt !== null) { this.strek = [[x, y]]; this.drar = this.valgt; this.app.rordBilde(200); return; } if (i !== this.valgt) { this.hand = 'spill'; this.valgt = i; this.verktoy(); this._merkRad(); } this.slaa(i); }
  flytt(x, y) { this.p = [x, y]; this.over = this._rute(x, y); if (this.strek) { const b = this.strek.at(-1); if (Math.hypot(x - b[0], y - b[1]) * this.app.view.k > 3) this.strek.push([x, y]); this.app.rordBilde(200); } }
  opp() {
    const s = this.strek, i = this.valgt; this.strek = null; this.drar = null; if (!s || i === null) return 'slapp';
    if (s.length < 4 && s.every(p => Math.hypot(p[0] - s[0][0], p[1] - s[0][1]) * this.app.view.k < 12)) { const o = this._rute(...s[0]); if (o !== i) { this.hand = 'spill'; this.velg(o); if (o !== null) this.slaa(o); return 'slapp'; } } // et trykk ved siden av velger noe annet
    const [a, b] = L.plass(i, this.to), P = s.map(p => [p[0] - a, p[1] - b]);
    if (this.hand === 'tegn') { if (P.filter(p => Math.max(Math.abs(p[0]), Math.abs(p[1])) > L.RUTE * .56).length > P.length / 2) { this.app.ui.si('Tegn inni ruta som lyser.', 4000); return 'slapp'; } const f = prov(() => L.form(P)); if (!f) { this.app.ui.si('Tegn litt større, så den kan klinge.'); return 'slapp'; } this.hand = 'spill'; this.sett(i, { p: f, trinn: 0 }); }
    else {
      const f0 = this.S[i]?.k.hz[0], m0 = this.midi(i), f = prov(() => L.sag(this.d.t[i].p, P)); if (!f) { this.app.ui.si('Dra saga tvers gjennom tingen, fra den ene siden til den andre.', 4000); return 'slapp'; } const stille = this.gaar; this.gaar = true; this.sett(i, { p: f }); this.gaar = stille; const f1 = this.S[i]?.k.hz[0];
      if (f0 && f1) { const opp = f1 > f0, q = this.d.t[i]; if (Math.abs(f1 / f0 - 1) > .03) for (let n = 0; n < 4 && (this.midi(i) - m0) * (opp ? 1 : -1) <= 0 && Math.abs(q.trinn) < L.FLYTT; n++) q.trinn += opp ? 1 : -1; /* minst ett trinn, så det du hører, følger det du gjør */ this._rad(i); this.verktoy(); const m1 = this.midi(i); if (m1 !== m0) this.skilt = { i, t: this.tid, tekst: `${navn(m0)} → ${navn(m1)}` }; if (!stille) this.slaa(i); this.app.ui.si(`Fra ${tall(f0, 3)} til ${tall(f1, 3)}${NB}Hz. ${opp ? 'Mindre å svinge på gir en lysere tone.' : 'Tynnere og mykere gir en dypere tone.'}`, 4500); }
    } return 'slapp';
  }
  avbryt() { this.strek = null; this.drar = null; } treff(x, y) { return this._rute(x, y) === null ? null : 'ting'; } sveve(x, y) { this.over = this._rute(x, y); } av() { this.borte = true; clearInterval(this.klokke); clearTimeout(this._lt); if (this.M) { const u = this.M.ut; u.gain.setTargetAtTime(0, this.M.c.currentTime, .15); const E = this.M.evig || []; setTimeout(() => { u.disconnect(); for (const n of E) try { n.stop(); } catch { /* alt stoppet */ } }, 1200); } this._skriv(); this.app.ui.oppdater?.(); this.el?.remove(); this.el = null; document.body.classList.remove('laater', 'henger', 'filmer'); }

  // ---------- bildet ----------
  steg(dt) {
    this.tid += dt; if (this.app.smal !== this.smal || (this.toF || this.app.smal || liggende()) !== this.to) this._still(); const regner = this._regn();
    if (this.M && this.ko.length) { const c = this.M.c, naa = c.currentTime - Math.min(.2, c.outputLatency || c.baseLatency || 0); while (this.ko.length && this.ko[0].t <= naa) { const e = this.ko.shift(); this._kolonne(e.n); for (const i of e.slo) this._traff(i, L.sprang(this.d, i, e.n)); } } return this.gaar || this.filmer || regner || (this.skilt && this.tid - this.skilt.t < 2.6) || this.slag.some(t => this.tid - t < 1.3);
  }
  // Verdenen slik den ser ut nå, med skjelvingen i det som nettopp ble slått
  svinger(w) { if (this.app.ro) return w; const B = new Map(); this.S.forEach((s, i) => { const T = this.tid - this.slag[i]; if (s && T < 1.3 && w.ting.includes(s.t)) B.set(s.t, skjelv(s, T, 1.15, .034, .55, 9)); }); return B.size ? Object.assign(Object.create(w), { ting: w.ting.map(t => B.get(t) || t) }) : w; }
  tegn(x, S, k, T, farge, lys) {
    x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; const bak = T.bak; for (let i = 0; i < 5; i++) {
      const [a, b] = L.plass(i, this.to), [X, Y] = S(a, b), r = L.RUTE * k / 2, f = FARGE[i], valgt = i === this.valgt, u = this.tid - (this.slag[i] ?? -9), s = this.S[i], q = this.d.t[i];
      if (u < 1) { const R = r * (.95 + .25 * u), g = x.createRadialGradient(X, Y, r * .1, X, Y, R); g.addColorStop(0, f + (lys ? '55' : '50')); g.addColorStop(1, f + '00'); x.globalCompositeOperation = lys ? 'multiply' : 'lighter'; x.globalAlpha = (1 - myk(u)) * .9; x.fillStyle = g; x.fillRect(X - R, Y - R, 2 * R, 2 * R); x.globalCompositeOperation = 'source-over'; if (!this.app.ro) { x.strokeStyle = f; x.globalAlpha = (1 - u) ** 2 * .8; x.lineWidth = Math.max(1, 2.4 * (1 - u)); x.beginPath(); x.arc(X, Y, r * (.35 + .6 * (1 - (1 - u) ** 2)), 0, 7); x.stroke(); } x.globalAlpha = 1; }
      if (valgt) { const l = r * .94, m = Math.min(16, r * .2); x.strokeStyle = f; x.lineWidth = 2; x.beginPath(); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.moveTo(X + p * l, Y + q * (l - m)); x.lineTo(X + p * l, Y + q * l); x.lineTo(X + p * (l - m), Y + q * l); } x.stroke(); }
      const yt = Y + r * (this.to ? .8 : .84), st = klem(r * .14, 11, 15); x.font = `600 ${st}px "Martian Mono", ui-monospace, monospace`; const m = this.midi(i, this.hoyde?.[i] || 0), t1 = s === undefined ? '…' : s ? `${tall(s.k.hz[0], 3)}${NB}Hz` : 'ingen tone', br = x.measureText(t1).width + 12; if (this.skilt?.i === i && this.tid - this.skilt.t < 2.6) { const v = this.tid - this.skilt.t, st2 = klem(r * .24, 15, 30); x.font = `800 ${st2}px "Schibsted Grotesk", sans-serif`; x.globalAlpha = 1 - myk((v - 2) / .6); const b2 = x.measureText(this.skilt.tekst).width + 18; x.fillStyle = bak; x.fillRect(X - b2 / 2, Y - r * .86 - st2 * .75, b2, st2 * 1.5); x.fillStyle = f; x.fillText(this.skilt.tekst, X, Y - r * .86); x.font = `600 ${st}px "Martian Mono", ui-monospace, monospace`; } x.globalAlpha = .8; x.fillStyle = bak; x.fillRect(X - br / 2, yt - st * .8, br, st * 1.6); x.globalAlpha = 1; x.fillStyle = valgt ? T.tekst : T.dempet; x.fillText(t1, X, yt + .5);
      if (m !== null && u < 1.4 && !this.app.ro && !(this.skilt?.i === i && this.tid - this.skilt.t < 2.6)) { x.globalAlpha = 1 - myk((u - .5) / .9); x.font = `800 ${klem(r * .26, 16, 30)}px "Schibsted Grotesk", sans-serif`; x.fillStyle = f; x.fillText(kort(m), X, Y - r * (.72 + .22 * myk(u / 1.2))); x.globalAlpha = 1; } void q;
    }
    if (this.strek?.length > 1) { const sag = this.hand === 'sag'; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = sag ? T.na : FARGE[this.valgt]; x.lineWidth = sag ? 2.5 : Math.max(2, .022 * k); x.globalAlpha = sag ? 1 : .6; x.beginPath(); this.strek.forEach((p, i) => { const q = S(...p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.stroke(); } x.restore();
  }

  // ---------- panelet ----------
  panel() {
    if (this.borte) return; if (!this.el) { this.el = h('section#laatpanel', { 'aria-label': 'Lag en låt' }); document.body.append(this.el); document.body.classList.add('laater', 'henger'); }
    this.toppE = h('div.ltopp', {}); this.rutenett = h('div.lnett', { onpointerdown: e => this._male(e), onpointermove: e => this._maleMer(e), onpointerup: () => this._maleSlutt(), onpointercancel: () => { this.mal = null; this._merke(); }, onkeydown: e => this._pil(e) }); this.verkE = h('div.lverk', { 'aria-live': 'polite' }); fyll(this.el, this.toppE, this.rutenett, this.verkE); this._alt();
  }
  _tempo() { const { d } = this; return h('label.ltempo', {}, h('span', {}, 'Tempo'), h('input', { type: 'range', min: L.TEMPO[0], max: L.TEMPO[1], step: 1, value: String(d.tempo), 'aria-label': 'Tempo i slag i minuttet', oninput: e => { const n = performance.now(); if (!(n - this._tt < 900)) this._husk(); this._tt = n; this.d.tempo = +e.target.value; e.target.nextSibling.textContent = this.d.tempo; this._lagre(); } }), h('output', {}, String(d.tempo))); }
  _alt() { this.topp(); this._nett(); this.verktoy(); this._piler(); }
  topp() {
    const { d, app } = this, br = (id, n) => h('button.lbryter', { 'aria-pressed': String(!!d[id]), onclick: () => { this._husk(); d[id] = d[id] ? 0 : 1; this._lagre(); this.topp(); if (id === 'stemt') { for (let i = 0; i < 5; i++) this._rad(i); this.verktoy(); } } }, n); if (!this.toppE) return; this.oppE ||= h('button.lbryter.lopp', { onclick: () => this.ta() }, h('i', {}), 'Spill inn'); this.oppE.setAttribute('aria-pressed', String(this.opptak)); const fok = this.toppE.contains(document.activeElement) ? [...this.toppE.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    fyll(this.toppE, h('button.hoved.lspill', { onclick: () => this.kjor(), 'aria-pressed': String(this.gaar) }, this.gaar ? 'Stopp' : 'Spill'), !this.smal && this.oppE, h('div.lbrytere', { role: 'group', 'aria-label': 'Kompet' }, br('trommer', 'Trommer'), br('bass', 'Bass'), br('akkorder', 'Akkorder')), !this.enTakt && this._tempo(), h('div.lvalg', {}, !this.smal && h('span.lpiler', {}, this.b1 = h('button.ikknapp', { 'aria-label': 'Angre', title: 'Angre (Ctrl+Z)', onclick: () => this.angre() }, ik('angre')), this.b2 = h('button.ikknapp', { 'aria-label': 'Gjør om', title: 'Gjør om (Ctrl+Y)', onclick: () => this.gjorom() }, ik('gjorom'))), h('button.lenke', { onclick: () => this.terning() }, 'Overrask meg'), h('button.lenke', { onclick: () => this.tom() }, 'Tøm'), h('button.lenke', { onclick: () => this.forfra() }, 'Begynn forfra'), h('button.lenke.idalen', { onclick: () => { if (this.d.s.flat().every(v => !v)) { app.ui.si('Låta er tom. Tenn noen ruter først.'); return; } this._skriv(); app.dalkonsert(L.pakket(this.d)); } }, this.smal ? 'I dalen' : 'Spill den i dalen'), h('button.lenke', { onclick: () => app.trygt(() => this.del()) }, 'Del låta'))); if (fok >= 0) this.toppE.querySelectorAll('button')[fok]?.focus({ preventScroll: true });
  }
  _nett() {
    const en = this.enTakt, T = en ? [this.side] : [0, 1]; fyll(this.rutenett, en && h('div.ltakter', { role: 'group', 'aria-label': 'Hvilken takt du ser' }, ...[0, 1].map(k => h('button.lbryter', { 'aria-pressed': String(k === this.side), 'data-k': k, onclick: () => { this.side = k; this.folg = false; this._nett(); } }, `Takt ${k + 1}`)), this.smal && this.oppE, this._tempo()),
      ...Array.from({ length: 5 }, (_, r) => h('div.lrad', { 'data-r': r }, h('button.lnavn', { onpointerdown: e => { if (this.opptak) { e.preventDefault(); this.trommer(r); } }, onclick: e => { if (this.opptak) { if (!e.detail) this.trommer(r); return; } if (this.valgt !== r) this.velg(r); this.slaa(r); } }, h('i', {}), h('b', {}, '')), ...T.flatMap(k => [k > 0 && !en && h('span', {}), ...Array.from({ length: L.STEG }, (_, i) => { const n = k * L.STEG + i; return h('button.lc', { 'data-n': n, 'aria-pressed': 'false', class: i % 4 === 0 ? 'slag' : '', onclick: e => { if (!e.detail) this._sett(r, n, !L.paa(this.d, r, n)); } }); })].filter(Boolean))))); for (const e of this.rutenett.querySelectorAll('.lrad')) e.style.setProperty('--f', FARGE[+e.dataset.r]); this._ruter(); for (let i = 0; i < 5; i++) this._rad(i); this._merkRad(); this._kolonne(this.gaar ? this.sistN ?? -1 : -1);
  }
  _ruter() { for (const c of this.rutenett?.querySelectorAll('.lc') || []) { const r = +c.parentElement.dataset.r, n = +c.dataset.n; c.setAttribute('aria-pressed', String(L.paa(this.d, r, n))); this._rute1(c, r, n); } }
  // Ruta viser tonen sin når den er en annen enn den tingen har
  _rute1(c, r, n) { const v = L.paa(this.d, r, n) ? L.sprang(this.d, r, n) : 0, m = v ? this.midi(r, v) : null; c.textContent = m === null ? '' : kort(m); c.style.setProperty('--h', v); c.setAttribute('aria-label', `Rad ${r + 1}, takt ${Math.floor(n / 16) + 1}, steg ${n % 16 + 1}${m === null ? '' : `, ${navn(m)}`}`); }
  _rad(i) { const e = this.rutenett?.querySelector(`.lrad[data-r="${i}"] .lnavn`); if (!e) return; const m = this.midi(i), n = m === null ? '–' : kort(m); e.querySelector('b').textContent = n; e.setAttribute('aria-label', `${MATERIALER[this.d.t[i].mat].navn}, ${m === null ? 'ingen tone' : navn(m)}`); for (const c of this.rutenett.querySelectorAll(`.lrad[data-r="${i}"] .lc`)) if (L.sprang(this.d, i, +c.dataset.n)) this._rute1(c, i, +c.dataset.n); }
  _merkRad() { for (const e of this.rutenett?.querySelectorAll('.lrad') || []) e.classList.toggle('paa', +e.dataset.r === this.valgt); }
  _kolonne(n) {
    this.sistN = n; const N = n < 0 ? -1 : n % (L.STEG * L.TAKTER); for (const c of this.rutenett?.querySelectorAll('.lc.naa') || []) c.classList.remove('naa'); if (N < 0) return; if (this.enTakt && (this.opptak || this.folg) && this.gaar && !this.mal && Math.floor(N / 16) !== this.side) { this.side = Math.floor(N / 16); this._nett(); return; } if (this.enTakt && this.rutenett) for (const b of this.rutenett.querySelectorAll('.ltakter button')) b.classList.toggle('her', +b.dataset.k === Math.floor(N / 16));
    for (const c of this.rutenett?.querySelectorAll(`.lc[data-n="${N}"]`) || []) { c.classList.add('naa'); if (c.getAttribute('aria-pressed') === 'true' && !this.app.ro) c.animate?.([{ transform: 'scale(1.28)', filter: 'brightness(1.5)' }, { transform: 'none', filter: 'none' }], { duration: 260, easing: 'ease-out' }); }
  }
  _celle(r, n) { return this.rutenett?.querySelector(`.lrad[data-r="${r}"] .lc[data-n="${n}"]`); }
  _sett(r, n, v) { if (L.paa(this.d, r, n) === v) return; L.sett(this.d, r, n, v); const c = this._celle(r, n); if (c) { c.setAttribute('aria-pressed', String(v)); this._rute1(c, r, n); } this._lagre(); if (v && !this.gaar) this.slaa(r, .08); }
  _tone(r, n, v) { const f = L.sprang(this.d, r, n); L.settSprang(this.d, r, n, v); const nå = L.sprang(this.d, r, n); if (nå === f) return; const c = this._celle(r, n); if (c) this._rute1(c, r, n); this._merke(r, n); this._lagre(); this.slaa(r, .08, nå); }
  // Merkelappen over ruta mens tonen dras
  _merke(r, n) { this.lapp?.remove(); this.lapp = null; if (r === undefined) return; const c = this._celle(r, n), b = c?.getBoundingClientRect(), m = this.midi(r, L.sprang(this.d, r, n)); if (!b || m === null) return; this.lapp = h('div.llapp', { 'aria-hidden': 'true' }, navn(m)); this.lapp.style.cssText = `left:${klem(b.left + b.width / 2, 30, innerWidth - 30)}px;top:${b.top - 8}px;--f:${FARGE[r]}`; document.body.append(this.lapp); }
  // Trykk tenner og slukker. Dra bortover, og flere følger med. Dra en tent rute opp eller ned, og den får en annen tone
  _male(e) { const c = e.target.closest?.('.lc'); if (!c || e.button > 0) return; const r = +c.parentElement.dataset.r, n = +c.dataset.n, tent = L.paa(this.d, r, n); this.folg = false; this.mal = { r, n, x: e.clientX, y: e.clientY, tent, slag: null, br: c.offsetWidth, fra: L.sprang(this.d, r, n) }; try { this.rutenett.setPointerCapture(e.pointerId); } catch { /* borte alt */ } if (!tent) { this._husk(); this._sett(r, n, true); } }
  _maleMer(e) {
    const q = this.mal; if (!q || !e.buttons) return; const dx = e.clientX - q.x, dy = q.y - e.clientY;
    if (!q.slag) { if (Math.abs(dy) > 9 && Math.abs(dy) > 1.2 * Math.abs(dx) && this.S[q.r]) q.slag = 'tone'; else if (Math.abs(dx) > Math.max(8, .7 * q.br)) q.slag = 'mal'; else return; if (q.tent) { this._husk(); if (q.slag === 'mal') this._sett(q.r, q.n, false); } }
    if (q.slag === 'tone') { this._tone(q.r, q.n, q.fra + Math.round((dy - Math.sign(dy) * 4) / 11)); return; }
    const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.lc'); if (c && +c.parentElement.dataset.r === q.r) this._sett(q.r, +c.dataset.n, !q.tent);
  }
  _maleSlutt() { const q = this.mal; this.mal = null; this._merke(); if (q?.tent && !q.slag) { this._husk(); this._sett(q.r, q.n, false); } }
  _pil(e) { const c = e.target.closest?.('.lc'), v = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!c || !v) return; const r = +c.parentElement.dataset.r, n = +c.dataset.n; if (!L.paa(this.d, r, n)) return; e.preventDefault(); e.stopPropagation(); this._husk(); this._tone(r, n, L.sprang(this.d, r, n) + v); this._merke(); }
  verktoy() {
    const e = this.verkE, i = this.valgt; if (!e) return; if (this.opptak) { fyll(e, h('p', {}, this.to ? 'Trykk på tingene i takt. Slagene legger seg i rutene.' : 'Trykk på tingene i takt, eller bruk 1 til 5 på tastaturet. Slagene legger seg i rutene.')); return; } if (i === null) {
      const har = !this.venn && this.app.innst?.laatVenn; fyll(e, h('p', {}, this.venn ? 'Dette er låta til en venn. Din egen ligger trygt. Prøv å endre på denne, eller ta over der den slapp.' : 'Trykk i rutene for å lage takten. Dra en tent rute opp eller ned, så får den en annen tone. Trykk på en ting for å tegne den på nytt eller sage i den.'),
        (this.venn || har) && h('div.lvalg', {}, ...(this.venn ? [h('button.lenke', { onclick: () => this.behold() }, 'Bruk den som min'), h('button.lenke', { onclick: () => this.bytt(false) }, 'Til min egen låt')] : [h('button.lenke', { onclick: () => this.bytt(true) }, 'Låta fra en venn')]))); return;
    }
    const q = this.d.t[i], m = this.midi(i), s = this.S[i], kn = (id, ikn, t) => h('button.vanlig', { 'aria-pressed': String(this.hand === id), onclick: () => { this.hand = this.hand === id ? 'spill' : id; this.verktoy(); this.app.rordBilde(200); } }, ik(ikn), t);
    fyll(e, h('div.lstoff', { role: 'group', 'aria-label': 'Stoff' }, ...L.STOFF.map(id => h('button.lbryter', { 'aria-pressed': String(q.mat === id), onclick: () => { if (q.mat !== id) this.sett(i, { mat: id }); } }, MATERIALER[id].navn))), h('div.lhand', {}, kn('tegn', 'frihand', 'Tegn ny'), kn('sag', 'visk', 'Sag'), h('span.ltone', {}, h('button.vanlig', { 'aria-label': 'En tone ned', onclick: () => this.flytt_(i, -1) }, '−'), h('b', {}, m === null ? '–' : navn(m)), h('button.vanlig', { 'aria-label': 'En tone opp', onclick: () => this.flytt_(i, 1) }, '+'))),
      h('p', {}, this.hand === 'tegn' ? 'Tegn en form i ruta over. Går streken rundt, blir den fylt.' : this.hand === 'sag' ? 'Dra saga tvers gjennom tingen. Den største biten blir igjen.' : s ? `Klinger i ${tall(s.k.hz[0], 3)}${NB}Hz (${note(s.k.hz[0]).navn}), regnet av formen og stoffet.${m === Math.round(12 * Math.log2(s.k.hz[0] / 440) + 69) ? ' Det er akkurat den tonen den har i låta.' : ` I låta er den flyttet til ${navn(m)}.`}` : 'Denne er for liten eller for myk til å klinge.'));
  }
}
